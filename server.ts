import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  BANGLADESH_BOUNDS,
  buildProgressiveSearchVariants,
  detectGazetteerMatch,
  deterministicExtractBangladeshAddress,
  extractDirectCoordinates,
  extractPhoneAnchorContext,
  geocodeBangladeshFallbackChain,
  isInsideBangladesh,
  resolveGoogleMapsUrlIfPresent,
  stripHouseAndFlatNumbers,
  transliterateBengaliAddressToEnglish,
  type ServerGeoResult,
} from './server/bdLocationEngine.ts';

const scryptAsync = promisify(scrypt);
const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || randomBytes(32).toString('hex');
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days persistent login
const SESSION_TTL_SEC = Math.floor(SESSION_TTL_MS / 1000);
const SESSION_COOKIE_NAME = 'crewsync_admin_session';

interface SignedSessionPayload {
  sub: string;
  num: string;
  role: string;
  iat: number;
  exp: number;
}

function signAdminSessionToken(userId: string, userNumber: string): string {
  const now = Date.now();
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      num: userNumber,
      role: 'admin',
      iat: now,
      exp: now + SESSION_TTL_MS,
    } satisfies SignedSessionPayload)
  ).toString('base64url');
  const signature = createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function verifyAdminSessionToken(token: string): SignedSessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, providedSig] = parts;
  if (!payload || !providedSig) return null;

  const expectedSig = createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Partial<SignedSessionPayload>;
    if (
      typeof decoded.sub !== 'string' ||
      typeof decoded.num !== 'string' ||
      decoded.role !== 'admin' ||
      typeof decoded.exp !== 'number' ||
      decoded.exp <= Date.now()
    ) {
      return null;
    }
    return decoded as SignedSessionPayload;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  const xfProto = req.get('x-forwarded-proto') || '';
  return req.secure || xfProto.split(',').some((p) => p.trim().toLowerCase() === 'https');
}

function buildSessionCookieHeader(token: string, maxAgeSeconds: number, isHttps: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

function isTrustedMutationRequest(req: Request): boolean {
  if (req.get('x-requested-with') === 'CrewSync') {
    return true;
  }
  const origin = req.get('origin');
  const host = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return false;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Collect primary + backup Gemini API keys configured via Settings > Secrets (GEMINI_API_KEY, GEMINI_API_KEYS, GEMINI_API_KEY_2..N)
function getConfiguredGeminiApiKeys(): string[] {
  const rawPool: string[] = [];

  if (process.env.GEMINI_API_KEY) {
    rawPool.push(process.env.GEMINI_API_KEY);
  }
  if (process.env.GEMINI_API_KEYS) {
    rawPool.push(...process.env.GEMINI_API_KEYS.split(/[\s,;]+/));
  }

  const numberedEntries = Object.entries(process.env)
    .filter(([envName, val]) => Boolean(val) && /^(?:BACKUP_)?GEMINI_API_KEY_\d+$/i.test(envName))
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));

  for (const [, val] of numberedEntries) {
    if (val) rawPool.push(val);
  }

  const uniqueKeys: string[] = [];
  const seen = new Set<string>();
  for (const candidate of rawPool) {
    const trimmed = candidate.trim().replace(/^["']|["']$/g, '');
    if (!trimmed || trimmed === 'MY_GEMINI_API_KEY' || seen.has(trimmed)) {
      continue;
    }
    seen.add(trimmed);
    uniqueKeys.push(trimmed);
  }
  return uniqueKeys;
}

const GEMINI_CLIENT_POOL = new Map<string, GoogleGenAI>();
function getGeminiClientForKey(apiKey: string): GoogleGenAI {
  let client = GEMINI_CLIENT_POOL.get(apiKey);
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    GEMINI_CLIENT_POOL.set(apiKey, client);
  }
  return client;
}

// Track per-(keyHash, model) quota/auth cooldowns so exhausted buckets are skipped immediately without wasting latency
const BUCKET_COOLDOWN_UNTIL = new Map<string, number>();

function getBucketId(apiKey: string, model: string): string {
  const fp = createHash('sha256').update(apiKey).digest('hex').slice(0, 12);
  return `${fp}:${model}`;
}

function isBucketCooledDown(apiKey: string, model: string): boolean {
  const until = BUCKET_COOLDOWN_UNTIL.get(getBucketId(apiKey, model));
  if (!until) return false;
  if (Date.now() >= until) {
    BUCKET_COOLDOWN_UNTIL.delete(getBucketId(apiKey, model));
    return false;
  }
  return true;
}

function markBucketCooldown(apiKey: string, model: string, err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err);
  const bucketId = getBucketId(apiKey, model);

  // If daily Free Tier quota exceeded, cool down this bucket for 30 minutes; RPM limit -> 75s; auth error -> 60 min
  if (/per\s*day|daily|free_tier/i.test(msg)) {
    BUCKET_COOLDOWN_UNTIL.set(bucketId, Date.now() + 30 * 60 * 1000);
    return;
  }
  if (/\b403\b|PERMISSION_DENIED|API_KEY_INVALID/i.test(msg)) {
    BUCKET_COOLDOWN_UNTIL.set(bucketId, Date.now() + 60 * 60 * 1000);
    return;
  }
  const delayMatch = /retryDelay["']?\s*[:=]\s*["']?(\d+)s/i.exec(msg);
  const delaySec = delayMatch ? Math.min(Math.max(Number(delayMatch[1]), 15), 300) : 75;
  BUCKET_COOLDOWN_UNTIL.set(bucketId, Date.now() + delaySec * 1000);
}

function getMapsApiKey(): string {
  return (
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.MAPS_API_KEY ||
    ''
  ).trim();
}

interface ExtractedAddressResult {
  cleanAddress: string;
  searchVariants?: string[];
  fallbackAddress?: string;
  fullAddress?: string;
  areaOrCity: string;
  removedDetailsSummary: string;
  detectedCustomerName?: string;
  detectedCustomerPhone?: string;
  isDhakaRegion?: boolean;
}

// Dhaka Metro / Uttara / Tongi / Gazipur bias (used ONLY when ticket targets Dhaka region)
const DHAKA_GAZIPUR_BIAS_RECT = {
  low: { latitude: 23.55, longitude: 90.15 },
  high: { latitude: 24.18, longitude: 90.62 },
};

// Nationwide Bangladesh bounding box (used for Chattogram, Sylhet, Cumilla, Bogura, Rajshahi, Khulna, & all 64 districts)
const BANGLADESH_BIAS_RECT = {
  low: { latitude: BANGLADESH_BOUNDS.minLat, longitude: BANGLADESH_BOUNDS.minLng },
  high: { latitude: BANGLADESH_BOUNDS.maxLat, longitude: BANGLADESH_BOUNDS.maxLng },
};

function buildGeocodeBiasQuery(isDhakaRegion: boolean): string {
  const rect = isDhakaRegion ? DHAKA_GAZIPUR_BIAS_RECT : BANGLADESH_BIAS_RECT;
  return (
    'regionCode=BD&languageCode=en' +
    `&locationBias.rectangle.low.latitude=${rect.low.latitude}` +
    `&locationBias.rectangle.low.longitude=${rect.low.longitude}` +
    `&locationBias.rectangle.high.latitude=${rect.high.latitude}` +
    `&locationBias.rectangle.high.longitude=${rect.high.longitude}`
  );
}

const AI_EXTRACT_CACHE = new Map<string, { value: ExtractedAddressResult; expiresAt: number }>();
const AI_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours to save repeat AI quota

function getCachedExtraction(key: string): ExtractedAddressResult | null {
  const hit = AI_EXTRACT_CACHE.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    AI_EXTRACT_CACHE.delete(key);
    return null;
  }
  return hit.value;
}

function setCachedExtraction(key: string, value: ExtractedAddressResult): void {
  if (AI_EXTRACT_CACHE.size >= 1000) {
    const oldestKey = AI_EXTRACT_CACHE.keys().next().value;
    if (oldestKey) AI_EXTRACT_CACHE.delete(oldestKey);
  }
  AI_EXTRACT_CACHE.set(key, { value, expiresAt: Date.now() + AI_CACHE_TTL_MS });
}

const EXTRACT_SYSTEM_INSTRUCTION =
  'You are an expert nationwide Bangladesh geospatial address extractor covering ALL 64 districts, divisions, upazilas, municipalities, Dhaka Metro, Uttara, Tongi, Gazipur, Savar, Narayanganj, Chattogram, Sylhet, Cumilla, Rajshahi, Khulna, Barishal, Rangpur, Mymensingh, and rural areas.\n' +
  'Tickets often mix customer name, phone number, address lines, and long Bengali/English service notes (e.g. water heater, AC, plumbing, billing).\n' +
  'KEY PATTERN FOR BANGLADESH TICKETS:\n' +
  '- First look for a Bangladeshi mobile number (starting with +8801..., 8801..., or without country code 01[3-9]...).\n' +
  '- In MOST tickets, the customer address/location appears immediately AFTER or on the line(s) right BELOW that mobile number (while the line right above is often the customer name).\n' +
  '- Verify whether that post-phone segment contains a place/area/road/upazila/district; if not, inspect the entire ticket to find the true location.\n' +
  'CRITICAL NATIONWIDE RULES:\n' +
  '1) NEVER blindly append "Dhaka" to locations outside Dhaka! If the ticket mentions Chattogram, Cox\'s Bazar, Sylhet, Cumilla, Bogura, Khulna, Rajshahi, Rangpur, Mymensingh, Tangail, Narsingdi, Munshiganj, Habiganj, Chandpur, Feni, Noakhali, Jessore, Dinajpur, Savar, Gazipur, etc., preserve the true Upazila & District and end with ", Bangladesh".\n' +
  '2) "cleanAddress": Preserve the exact neighborhood, housing project/landmark, road/avenue, sector/block, thana/upazila, and district in Bangladesh in clear standard English (transliterate Bengali place names cleanly, e.g., "আম্বরখানা, সিলেট" -> "Ambarkhana, Sylhet, Bangladesh", "সেক্টর ৭, উত্তরা" -> "Sector 7, Uttara, Dhaka, Bangladesh").\n' +
  '   - STRICTLY EXCLUDE house numbers, holding numbers, plot numbers, flat/apartment/floor numbers, customer names, phone numbers, prices, and technician/repair notes.\n' +
  '   - Always end with "Bangladesh".\n' +
  '3) "searchVariants": Provide 2-3 alternative Google Maps / OSM search spellings (e.g., standard English transliteration, landmark + district, or Bengali original area + district).\n' +
  '4) "fallbackAddress": Provide the broader Sector / Upazila / Thana / District anchor (e.g. "Ambarkhana, Sylhet, Bangladesh", "Bogura Sadar, Bogura, Bangladesh", "Uttara, Dhaka, Bangladesh").\n' +
  '5) "fullAddress": Complete customer address (keeping house/flat if given) without customer name, phone, or repair notes.\n' +
  '6) Extract "areaOrCity", "detectedCustomerName", "detectedCustomerPhone", and short Bengali "removedDetailsSummary".';

const EXTRACT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    cleanAddress: {
      type: Type.STRING,
      description: 'Primary nationwide Bangladesh Maps query in standard English (landmark/road/sector/area/upazila/district, Bangladesh) — NO house/flat/floor/name/phone/notes.',
    },
    searchVariants: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Up to 3 alternate spelling variants for nationwide Bangladesh Maps/OSM lookup.',
    },
    fallbackAddress: {
      type: Type.STRING,
      description: 'Broader Sector/Thana/Upazila/District anchor in Bangladesh for fallback.',
    },
    fullAddress: {
      type: Type.STRING,
      description: 'Customer address including house/flat if given, without name/phone/notes.',
    },
    areaOrCity: {
      type: Type.STRING,
      description: 'Primary neighborhood, upazila, or district (e.g. Uttara, Gazipur, Sylhet, Chattogram, Bogura).',
    },
    removedDetailsSummary: {
      type: Type.STRING,
      description: 'Short Bengali confirmation of removed details.',
    },
    detectedCustomerName: { type: Type.STRING },
    detectedCustomerPhone: { type: Type.STRING },
  },
  required: ['cleanAddress', 'areaOrCity', 'removedDetailsSummary'],
};

function isQuotaExhaustedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(msg);
}

function isAuthOrKeyError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b403\b|\b401\b|PERMISSION_DENIED|API_KEY_INVALID/i.test(msg);
}

// Fast direct path for already-clean single-line addresses anywhere in Bangladesh
function tryBuildCleanDirectAddress(rawText: string): ExtractedAddressResult | null {
  const trimmed = rawText.trim();
  if (!trimmed || trimmed.length > 95 || /[\r\n]/.test(trimmed)) return null;
  if (/https?:\/\//i.test(trimmed)) return null;
  if (extractPhoneAnchorContext(trimmed)) return null;
  if (extractDirectCoordinates(trimmed)) return null;

  // Skip direct bypass if ticket contains names, repair notes, brackets, billing, or house/flat tokens
  if (
    /[\[\]()|]|নাম|ফোন|টাকা|বিল|সমস্যা|প্লাম্বার|কাস্টমার|সার্ভিস|বাসা|বাড়ি|বাড়ি|ফ্ল্যাট|হোল্ডিং|তলা|\b(?:name|phone|mobile|cell|installation|service|ac|wh|geyser|bill|customer|repair|plumb|house|flat|apt|floor|holding|plot|h\.?no)\b/i.test(
      trimmed
    )
  ) {
    return null;
  }

  const clean = stripHouseAndFlatNumbers(trimmed);
  if (!clean || clean.length < 3) return null;

  const region = detectGazetteerMatch(clean);
  const eng = transliterateBengaliAddressToEnglish(clean);
  const built = buildProgressiveSearchVariants(
    eng || clean,
    clean !== eng ? clean : undefined,
    region.districtMatch,
    region.hubMatch,
    region.isDhakaRegion
  );

  return {
    cleanAddress: built.primary,
    searchVariants: built.variants,
    fallbackAddress: built.fallbackAddress,
    fullAddress: clean,
    areaOrCity: built.areaOrCity,
    removedDetailsSummary: 'Joy Agent সরাসরি বাংলাদেশ ঠিকানা শনাক্ত',
    isDhakaRegion: region.isDhakaRegion,
  };
}

async function runWithTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return await Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Gemini extraction timeout')), timeoutMs)
    ),
  ]);
}

async function runFastAiAddressExtract(rawText: string): Promise<ExtractedAddressResult> {
  const cacheKey = rawText.toLowerCase();
  const cached = getCachedExtraction(cacheKey);
  if (cached) return cached;

  // Compute deterministic nationwide parse upfront — guarantees 100% resilience if Gemini is unavailable or rate-limited
  const deterministic = deterministicExtractBangladeshAddress(rawText);
  const apiKeys = getConfiguredGeminiApiKeys();

  if (apiKeys.length === 0) {
    const fallbackResult: ExtractedAddressResult = {
      cleanAddress: deterministic.cleanAddress,
      searchVariants: deterministic.searchVariants,
      fallbackAddress: deterministic.fallbackAddress,
      fullAddress: deterministic.fullAddress,
      areaOrCity: deterministic.areaOrCity,
      removedDetailsSummary: deterministic.removedDetailsSummary,
      detectedCustomerName: deterministic.detectedCustomerName,
      detectedCustomerPhone: deterministic.detectedCustomerPhone,
      isDhakaRegion: deterministic.isDhakaRegion,
    };
    setCachedExtraction(cacheKey, fallbackResult);
    return fallbackResult;
  }

  const phoneAnchor = extractPhoneAnchorContext(rawText);
  const promptContents = phoneAnchor
    ? `Ticket text:\n${rawText}\n\n[Phone Anchor Hint]\nDetected BD mobile: ${phoneAnchor.detectedPhone}\nText immediately after mobile: ${phoneAnchor.postPhoneCandidate || '(none)'}\n(Check if that post-phone line is the customer address; if not, extract the true address from the full ticket above across any district in Bangladesh.)`
    : rawText;

  // High-quota order first: gemini-3.1-flash-lite (~200-500 RPD per key) across ALL keys, then gemini-4-hydrogen backup across ALL keys
  const modelTiers: Array<{ model: string; level: ThinkingLevel }> = [
    { model: 'gemini-3.1-flash-lite', level: ThinkingLevel.LOW },
    { model: 'gemini-4-hydrogen', level: ThinkingLevel.LOW },
  ];

  const attemptBuckets: Array<{ apiKey: string; model: string; level: ThinkingLevel }> = [];
  for (const tier of modelTiers) {
    for (const apiKey of apiKeys) {
      if (!isBucketCooledDown(apiKey, tier.model)) {
        attemptBuckets.push({ apiKey, model: tier.model, level: tier.level });
      }
    }
  }

  if (attemptBuckets.length === 0) {
    attemptBuckets.push({
      apiKey: apiKeys[0],
      model: modelTiers[0].model,
      level: modelTiers[0].level,
    });
  }

  let responseText = '';
  let lastError: unknown = null;

  for (let i = 0; i < attemptBuckets.length; i++) {
    const bucket = attemptBuckets[i];
    try {
      const ai = getGeminiClientForKey(bucket.apiKey);
      const response = await runWithTimeout(
        ai.models.generateContent({
          model: bucket.model,
          contents: promptContents,
          config: {
            thinkingConfig: { thinkingLevel: bucket.level },
            systemInstruction: EXTRACT_SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: EXTRACT_RESPONSE_SCHEMA,
          },
        }),
        6500
      );
      responseText = (response.text ?? '{}').trim();
      lastError = null;
      break;
    } catch (err: unknown) {
      lastError = err;
      if (isQuotaExhaustedError(err) || isAuthOrKeyError(err)) {
        markBucketCooldown(bucket.apiKey, bucket.model, err);
        if (i < attemptBuckets.length - 1) {
          continue;
        }
      }
      // Do not crash Joy Agent — break cleanly into deterministic nationwide parser fallback
      break;
    }
  }

  if (!lastError && responseText) {
    try {
      const parsed = JSON.parse(responseText) as ExtractedAddressResult;
      const sanitizedClean = stripHouseAndFlatNumbers(parsed.cleanAddress || '');
      if (sanitizedClean) {
        const region = detectGazetteerMatch(`${sanitizedClean} ${parsed.areaOrCity || ''} ${rawText}`);
        const englishClean = transliterateBengaliAddressToEnglish(sanitizedClean);
        const built = buildProgressiveSearchVariants(
          englishClean || sanitizedClean,
          sanitizedClean !== englishClean ? sanitizedClean : undefined,
          region.districtMatch,
          region.hubMatch,
          region.isDhakaRegion
        );

        const aiVariants = Array.isArray(parsed.searchVariants)
          ? parsed.searchVariants
              .map((v) => stripHouseAndFlatNumbers(String(v || '')))
              .filter(Boolean)
          : [];

        const mergedVariants: string[] = [];
        const seen = new Set<string>([built.primary.toLowerCase()]);
        for (const v of [...aiVariants, ...built.variants, ...deterministic.searchVariants, deterministic.cleanAddress]) {
          const t = v.trim();
          const low = t.toLowerCase();
          if (!t || seen.has(low)) continue;
          seen.add(low);
          mergedVariants.push(t);
        }

        const normalized: ExtractedAddressResult = {
          cleanAddress: built.primary,
          searchVariants: mergedVariants.slice(0, 6),
          fallbackAddress:
            stripHouseAndFlatNumbers(parsed.fallbackAddress || '') ||
            built.fallbackAddress ||
            deterministic.fallbackAddress,
          fullAddress: (parsed.fullAddress || deterministic.fullAddress || sanitizedClean).trim(),
          areaOrCity: (parsed.areaOrCity || built.areaOrCity || deterministic.areaOrCity).trim(),
          removedDetailsSummary: (
            parsed.removedDetailsSummary || deterministic.removedDetailsSummary
          ).trim(),
          detectedCustomerName: (parsed.detectedCustomerName || deterministic.detectedCustomerName || '').trim(),
          detectedCustomerPhone: (
            parsed.detectedCustomerPhone ||
            deterministic.detectedCustomerPhone ||
            phoneAnchor?.detectedPhone ||
            ''
          ).trim(),
          isDhakaRegion: region.isDhakaRegion,
        };

        setCachedExtraction(cacheKey, normalized);
        return normalized;
      }
    } catch {
      // Malformed JSON from Gemini falls straight through to deterministic parser
    }
  }

  if (lastError) {
    console.warn(
      'Gemini extraction unavailable, seamlessly using deterministic BD parser:',
      lastError instanceof Error ? lastError.message : lastError
    );
  }

  const fallbackResult: ExtractedAddressResult = {
    cleanAddress: deterministic.cleanAddress,
    searchVariants: deterministic.searchVariants,
    fallbackAddress: deterministic.fallbackAddress,
    fullAddress: deterministic.fullAddress,
    areaOrCity: deterministic.areaOrCity,
    removedDetailsSummary: deterministic.removedDetailsSummary,
    detectedCustomerName: deterministic.detectedCustomerName,
    detectedCustomerPhone: deterministic.detectedCustomerPhone,
    isDhakaRegion: deterministic.isDhakaRegion,
  };
  setCachedExtraction(cacheKey, fallbackResult);
  return fallbackResult;
}

type GeocodeCandidateResult = ServerGeoResult;

// Places API (New) Text Search on server — biases to Dhaka only for Dhaka tickets, otherwise searches nationwide across Bangladesh
async function searchPlacesTextCandidate(
  query: string,
  mapsKey: string,
  isDhakaRegion: boolean
): Promise<{ result: GeocodeCandidateResult | null; blockedStatus?: number }> {
  const upstream = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    signal: AbortSignal.timeout(4500),
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': mapsKey,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location',
      'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
    },
    body: JSON.stringify({
      textQuery: query,
      regionCode: 'BD',
      languageCode: 'en',
      pageSize: 4,
      locationBias: {
        rectangle: isDhakaRegion ? DHAKA_GAZIPUR_BIAS_RECT : BANGLADESH_BIAS_RECT,
      },
    }),
  });

  if (!upstream.ok) {
    return { result: null, blockedStatus: upstream.status };
  }

  const data = (await upstream.json()) as {
    places?: Array<{
      id?: string;
      displayName?: { text?: string };
      formattedAddress?: string;
      location?: { latitude?: number; longitude?: number };
    }>;
  };

  const match =
    data.places?.find(
      (p) =>
        p.location &&
        typeof p.location.latitude === 'number' &&
        typeof p.location.longitude === 'number' &&
        isInsideBangladesh(p.location.latitude, p.location.longitude)
    ) || data.places?.[0];

  if (
    !match?.location ||
    typeof match.location.latitude !== 'number' ||
    typeof match.location.longitude !== 'number' ||
    !isInsideBangladesh(match.location.latitude, match.location.longitude)
  ) {
    return { result: null };
  }

  return {
    result: {
      lat: match.location.latitude,
      lng: match.location.longitude,
      formattedAddress: match.formattedAddress || match.displayName?.text || query,
      placeId: match.id || '',
      source: 'places',
    },
  };
}

async function geocodeSingleCandidate(
  query: string,
  mapsKey: string,
  isDhakaRegion: boolean
): Promise<{ result: GeocodeCandidateResult | null; blockedStatus?: number }> {
  const encodedAddress = encodeURIComponent(query);
  const url = `https://geocode.googleapis.com/v4/geocode/address/${encodedAddress}?${buildGeocodeBiasQuery(isDhakaRegion)}`;
  const upstream = await fetch(url, {
    method: 'GET',
    signal: AbortSignal.timeout(4500),
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': mapsKey,
      'X-Goog-FieldMask': 'results.placeId,results.location,results.formattedAddress',
      'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
    },
  });

  if (!upstream.ok) {
    return { result: null, blockedStatus: upstream.status };
  }

  const data = (await upstream.json()) as {
    results?: Array<{
      placeId?: string;
      formattedAddress?: string;
      location?: { latitude?: number; longitude?: number };
    }>;
  };
  const first =
    data.results?.find(
      (r) =>
        r.location &&
        typeof r.location.latitude === 'number' &&
        typeof r.location.longitude === 'number' &&
        isInsideBangladesh(r.location.latitude, r.location.longitude)
    ) || data.results?.[0];

  if (
    !first?.location ||
    typeof first.location.latitude !== 'number' ||
    typeof first.location.longitude !== 'number' ||
    !isInsideBangladesh(first.location.latitude, first.location.longitude)
  ) {
    return { result: null };
  }

  return {
    result: {
      lat: first.location.latitude,
      lng: first.location.longitude,
      formattedAddress: first.formattedAddress || query,
      placeId: first.placeId || '',
      source: 'geocode',
    },
  };
}

async function locateWithPlacesAndGeocode(
  primaryAddress: string,
  searchVariants: string[] = [],
  fallbackAddress?: string,
  areaOrCity?: string,
  isDhakaRegion = false,
  rawContextText?: string
): Promise<{
  result: GeocodeCandidateResult | null;
  needsClientFallback: boolean;
  fallbackResult: GeocodeCandidateResult | null;
}> {
  const mapsKey = getMapsApiKey();
  const fallbackCandidates: string[] = [];
  if (fallbackAddress && fallbackAddress.toLowerCase() !== primaryAddress.toLowerCase()) {
    fallbackCandidates.push(fallbackAddress);
  }
  if (areaOrCity) {
    const region = detectGazetteerMatch(`${areaOrCity} ${primaryAddress} ${rawContextText || ''}`);
    const areaQuery = /bangladesh/i.test(areaOrCity)
      ? areaOrCity
      : region.districtMatch && !containsCaseInsensitive(areaOrCity, region.districtMatch.name)
        ? `${areaOrCity}, ${region.districtMatch.name}, Bangladesh`
        : isDhakaRegion && !/\bdhaka\b/i.test(areaOrCity)
          ? `${areaOrCity}, Dhaka, Bangladesh`
          : `${areaOrCity}, Bangladesh`;
    if (!fallbackCandidates.some((c) => c.toLowerCase() === areaQuery.toLowerCase())) {
      fallbackCandidates.push(areaQuery);
    }
  }

  const allQueries = [primaryAddress, ...searchVariants, ...fallbackCandidates].filter(Boolean);

  if (!mapsKey) {
    const osmFallback = await geocodeBangladeshFallbackChain(allQueries, rawContextText);
    return { result: null, needsClientFallback: true, fallbackResult: osmFallback };
  }

  // Exact queries first via Google Places (New) & Geocoding v4
  const exactQueries = [primaryAddress, ...searchVariants].filter(Boolean).slice(0, 4);
  const exactCalls = await Promise.allSettled([
    ...exactQueries.map((q) => searchPlacesTextCandidate(q, mapsKey, isDhakaRegion)),
    geocodeSingleCandidate(primaryAddress, mapsKey, isDhakaRegion),
  ]);

  let sawForbiddenOrClientRestricted = false;
  for (const res of exactCalls) {
    if (res.status === 'fulfilled') {
      if (res.value.result) {
        return { result: res.value.result, needsClientFallback: false, fallbackResult: null };
      }
      if (res.value.blockedStatus === 403 || res.value.blockedStatus === 401) {
        sawForbiddenOrClientRestricted = true;
      }
    }
  }

  if (sawForbiddenOrClientRestricted) {
    const osmFallback = await geocodeBangladeshFallbackChain(allQueries, rawContextText);
    return { result: null, needsClientFallback: true, fallbackResult: osmFallback };
  }

  if (fallbackCandidates.length > 0) {
    const fbCalls = await Promise.allSettled([
      ...fallbackCandidates.map((q) => searchPlacesTextCandidate(q, mapsKey, isDhakaRegion)),
      ...fallbackCandidates.map((q) => geocodeSingleCandidate(q, mapsKey, isDhakaRegion)),
    ]);
    for (const res of fbCalls) {
      if (res.status === 'fulfilled' && res.value.result) {
        return { result: res.value.result, needsClientFallback: false, fallbackResult: null };
      }
    }
  }

  const osmFallback = await geocodeBangladeshFallbackChain(allQueries, rawContextText);
  return { result: null, needsClientFallback: true, fallbackResult: osmFallback };
}

function containsCaseInsensitive(haystack: string, needle: string): boolean {
  return haystack.toLowerCase().includes(needle.toLowerCase());
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Server-side salted scrypt password hashing for admin signup
  app.post('/api/auth/hash-password', async (req: Request, res: Response) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        error: 'পাসওয়ার্ড কমপক্ষে ৬ থেকে ১২৮ অক্ষরের হতে হবে।',
      });
      return;
    }

    try {
      const salt = randomBytes(16).toString('hex');
      const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;
      res.json({
        passwordHash: `${salt}:${derivedKey.toString('hex')}`,
      });
    } catch (err: unknown) {
      console.error('Password hash error:', err);
      res.status(500).json({ error: 'পাসওয়ার্ড সুরক্ষিত করতে সমস্যা হয়েছে।' });
    }
  });

  // Server-side constant-time scrypt password verification & HMAC session token signing
  app.post('/api/auth/verify-password', async (req: Request, res: Response) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const passwordHash = typeof req.body?.passwordHash === 'string' ? req.body.passwordHash : '';
    const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
    const userNumber = typeof req.body?.userNumber === 'string' ? req.body.userNumber.trim() : '';

    if (!password || !passwordHash || !passwordHash.includes(':')) {
      res.status(400).json({ valid: false, error: 'অবৈধ লগইন তথ্য।' });
      return;
    }

    try {
      const [salt, storedHex] = passwordHash.split(':');
      if (!salt || !storedHex) {
        res.status(400).json({ valid: false, error: 'অবৈধ পাসওয়ার্ড ফরম্যাট।' });
        return;
      }

      const storedBuf = Buffer.from(storedHex, 'hex');
      const derivedBuf = (await scryptAsync(password, salt, 64)) as Buffer;

      if (storedBuf.length !== derivedBuf.length || !timingSafeEqual(storedBuf, derivedBuf)) {
        res.status(401).json({ valid: false, error: 'মোবাইল নাম্বার বা পাসওয়ার্ড সঠিক নয়।' });
        return;
      }

      const sessionToken = signAdminSessionToken(userId, userNumber);
      res.json({
        valid: true,
        sessionToken,
      });
    } catch (err: unknown) {
      console.error('Password verify error:', err);
      res.status(500).json({ valid: false, error: 'সার্ভার যাচাইকরণ ত্রুটি।' });
    }
  });

  // Persist verified admin session in a 30-day HttpOnly cookie (iframe-safe SameSite=None; Secure; Partitioned)
  app.post('/api/auth/session', (req: Request, res: Response) => {
    if (!isTrustedMutationRequest(req)) {
      res.status(403).json({ error: 'Forbidden origin.' });
      return;
    }
    const token = typeof req.body?.sessionToken === 'string' ? req.body.sessionToken.trim() : '';
    const verified = verifyAdminSessionToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Invalid session token.' });
      return;
    }
    const renewedToken = signAdminSessionToken(verified.sub, verified.num);
    res.setHeader('Set-Cookie', buildSessionCookieHeader(renewedToken, SESSION_TTL_SEC, isHttpsRequest(req)));
    res.json({ ok: true });
  });

  // Restore active admin session on browser reload via HttpOnly cookie
  app.get('/api/auth/session', (req: Request, res: Response) => {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE_NAME];
    if (!token) {
      res.json({ authenticated: false });
      return;
    }

    const verified = verifyAdminSessionToken(token);
    if (!verified) {
      res.setHeader('Set-Cookie', buildSessionCookieHeader('', 0, isHttpsRequest(req)));
      res.json({ authenticated: false });
      return;
    }

    // Slide expiry forward on active visit so admin stays signed in continuously
    const renewedToken = signAdminSessionToken(verified.sub, verified.num);
    res.setHeader('Set-Cookie', buildSessionCookieHeader(renewedToken, SESSION_TTL_SEC, isHttpsRequest(req)));
    res.json({
      authenticated: true,
      userId: verified.sub,
      userNumber: verified.num,
      sessionToken: renewedToken,
    });
  });

  // Clear persistent HttpOnly session cookie on explicit admin logout
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    if (!isTrustedMutationRequest(req)) {
      res.status(403).json({ error: 'Forbidden origin.' });
      return;
    }
    res.setHeader('Set-Cookie', buildSessionCookieHeader('', 0, isHttpsRequest(req)));
    res.json({ ok: true });
  });

  // Unified single-round-trip endpoint: direct GPS/Maps links, resilient AI + deterministic extraction, Google Maps + nationwide OSM/Gazetteer fallback
  app.post('/api/ai/locate-address', async (req: Request, res: Response) => {
    const rawText = typeof req.body?.rawText === 'string' ? req.body.rawText.trim() : '';
    if (!rawText) {
      res.status(400).json({ error: 'অনুগ্রহ করে ঠিকানাসহ টেক্সট লিখুন বা পেস্ট করুন।' });
      return;
    }
    if (rawText.length > 2500) {
      res.status(400).json({ error: 'ইনপুট টেক্সট অনেক বড় (সর্বোচ্চ ২৫০০ অক্ষর)।' });
      return;
    }

    try {
      const deterministicBase = deterministicExtractBangladeshAddress(rawText);

      // 1) Direct Bangladesh GPS Coordinates (instant hit)
      const directCoords = extractDirectCoordinates(rawText);
      if (directCoords) {
        res.json({
          cleanAddress: deterministicBase.cleanAddress,
          searchVariants: deterministicBase.searchVariants,
          fallbackAddress: deterministicBase.fallbackAddress,
          fullAddress: deterministicBase.fullAddress || `${directCoords.lat.toFixed(6)}, ${directCoords.lng.toFixed(6)}`,
          areaOrCity: deterministicBase.areaOrCity || 'Bangladesh',
          removedDetailsSummary: 'সরাসরি GPS কো-অর্ডিনেট থেকে লোকেশন শনাক্ত হয়েছে',
          detectedCustomerName: deterministicBase.detectedCustomerName,
          detectedCustomerPhone: deterministicBase.detectedCustomerPhone,
          isDhakaRegion: deterministicBase.isDhakaRegion,
          lat: directCoords.lat,
          lng: directCoords.lng,
          formattedAddress: `${directCoords.lat.toFixed(6)}, ${directCoords.lng.toFixed(6)} (Bangladesh)`,
          placeId: '',
          source: 'geocode',
        });
        return;
      }

      // 2) Google Maps Links (shortened maps.app.goo.gl or full URLs)
      const resolvedUrl = await resolveGoogleMapsUrlIfPresent(rawText);
      if (resolvedUrl.coords) {
        res.json({
          cleanAddress: deterministicBase.cleanAddress,
          searchVariants: deterministicBase.searchVariants,
          fallbackAddress: deterministicBase.fallbackAddress,
          fullAddress: deterministicBase.fullAddress,
          areaOrCity: deterministicBase.areaOrCity || 'Bangladesh',
          removedDetailsSummary: 'Google Maps লিংক থেকে সরাসরি লোকেশন শনাক্ত হয়েছে',
          detectedCustomerName: deterministicBase.detectedCustomerName,
          detectedCustomerPhone: deterministicBase.detectedCustomerPhone,
          isDhakaRegion: deterministicBase.isDhakaRegion,
          lat: resolvedUrl.coords.lat,
          lng: resolvedUrl.coords.lng,
          formattedAddress: deterministicBase.cleanAddress || `${resolvedUrl.coords.lat.toFixed(6)}, ${resolvedUrl.coords.lng.toFixed(6)}`,
          placeId: '',
          source: 'places',
        });
        return;
      }

      const effectiveText =
        resolvedUrl.placeHint && !rawText.toLowerCase().includes(resolvedUrl.placeHint.toLowerCase())
          ? `${resolvedUrl.placeHint}\n${rawText}`
          : rawText;

      // 3) Clean single-line fast path OR resilient Gemini+Deterministic extraction
      const extracted =
        tryBuildCleanDirectAddress(effectiveText) || (await runFastAiAddressExtract(effectiveText));

      const isDhakaRegion = Boolean(
        extracted.isDhakaRegion ??
          detectGazetteerMatch(`${extracted.cleanAddress} ${extracted.areaOrCity} ${effectiveText}`).isDhakaRegion
      );

      // 4) Server Google Places (New) & Geocoding v4 + nationwide OSM/Gazetteer fallback
      const { result, needsClientFallback, fallbackResult } = await locateWithPlacesAndGeocode(
        extracted.cleanAddress,
        extracted.searchVariants || [],
        extracted.fallbackAddress,
        extracted.areaOrCity,
        isDhakaRegion,
        effectiveText
      );

      if (result && isInsideBangladesh(result.lat, result.lng)) {
        res.json({
          ...extracted,
          isDhakaRegion,
          lat: result.lat,
          lng: result.lng,
          formattedAddress: result.formattedAddress,
          placeId: result.placeId,
          source: result.source,
        });
        return;
      }

      if (needsClientFallback || fallbackResult) {
        res.json({
          ...extracted,
          isDhakaRegion,
          needsClientGeocode: true,
          ...(fallbackResult
            ? {
                fallbackLat: fallbackResult.lat,
                fallbackLng: fallbackResult.lng,
                fallbackFormattedAddress: fallbackResult.formattedAddress,
                fallbackPlaceId: fallbackResult.placeId,
                fallbackSource: fallbackResult.source,
              }
            : {}),
        });
        return;
      }

      res.json({ ...extracted, isDhakaRegion, needsClientGeocode: true });
    } catch (err: unknown) {
      console.error('Fast locate-address unexpected error, trying emergency BD fallback:', err);
      const deterministic = deterministicExtractBangladeshAddress(rawText);
      const fallbackResult = await geocodeBangladeshFallbackChain(
        [deterministic.cleanAddress, ...deterministic.searchVariants, deterministic.fallbackAddress || ''].filter(Boolean),
        rawText
      );
      res.json({
        cleanAddress: deterministic.cleanAddress,
        searchVariants: deterministic.searchVariants,
        fallbackAddress: deterministic.fallbackAddress,
        fullAddress: deterministic.fullAddress,
        areaOrCity: deterministic.areaOrCity,
        removedDetailsSummary: deterministic.removedDetailsSummary,
        detectedCustomerName: deterministic.detectedCustomerName,
        detectedCustomerPhone: deterministic.detectedCustomerPhone,
        isDhakaRegion: deterministic.isDhakaRegion,
        needsClientGeocode: true,
        ...(fallbackResult
          ? {
              fallbackLat: fallbackResult.lat,
              fallbackLng: fallbackResult.lng,
              fallbackFormattedAddress: fallbackResult.formattedAddress,
              fallbackPlaceId: fallbackResult.placeId,
              fallbackSource: fallbackResult.source,
            }
          : {}),
      });
    }
  });

  // Resilient AI + deterministic Bangladesh address extractor endpoint
  app.post('/api/ai/extract-address', async (req: Request, res: Response) => {
    const rawText = typeof req.body?.rawText === 'string' ? req.body.rawText.trim() : '';
    if (!rawText) {
      res.status(400).json({ error: 'অনুগ্রহ করে ঠিকানাসহ টেক্সট লিখুন বা পেস্ট করুন।' });
      return;
    }
    if (rawText.length > 2500) {
      res.status(400).json({ error: 'ইনপুট টেক্সট অনেক বড় (সর্বোচ্চ ২৫০০ অক্ষর)।' });
      return;
    }

    try {
      const extracted = await runFastAiAddressExtract(rawText);
      res.json(extracted);
    } catch {
      const deterministic = deterministicExtractBangladeshAddress(rawText);
      res.json({
        cleanAddress: deterministic.cleanAddress,
        searchVariants: deterministic.searchVariants,
        fallbackAddress: deterministic.fallbackAddress,
        fullAddress: deterministic.fullAddress,
        areaOrCity: deterministic.areaOrCity,
        removedDetailsSummary: deterministic.removedDetailsSummary,
        detectedCustomerName: deterministic.detectedCustomerName,
        detectedCustomerPhone: deterministic.detectedCustomerPhone,
        isDhakaRegion: deterministic.isDhakaRegion,
      });
    }
  });

  // Server-side Places + Geocoding v4 + nationwide OSM fallback endpoint
  app.post('/api/maps/geocode', async (req: Request, res: Response) => {
    const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
    const searchVariants = Array.isArray(req.body?.searchVariants)
      ? req.body.searchVariants.filter((v: unknown): v is string => typeof v === 'string' && v.trim().length > 0)
      : [];
    const fallbackAddress =
      typeof req.body?.fallbackAddress === 'string' ? req.body.fallbackAddress.trim() : undefined;
    const areaOrCity =
      typeof req.body?.areaOrCity === 'string' ? req.body.areaOrCity.trim() : undefined;

    if (!address) {
      res.status(400).json({ error: 'Address is required.' });
      return;
    }

    try {
      const region = detectGazetteerMatch(`${address} ${areaOrCity || ''}`);
      const { result, fallbackResult } = await locateWithPlacesAndGeocode(
        address,
        searchVariants,
        fallbackAddress,
        areaOrCity,
        region.isDhakaRegion,
        address
      );
      const resolved = result || fallbackResult;
      if (!resolved) {
        res.status(404).json({
          error: `"${address}" ঠিকানার অবস্থান পাওয়া যায়নি।`,
        });
        return;
      }
      res.json(resolved);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Geocoding server error.';
      console.error('Geocode fallback error:', err);
      res.status(404).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sheba Tech server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
