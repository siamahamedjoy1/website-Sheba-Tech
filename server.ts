import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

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
}

// Primary Dhaka + Uttara + Tongi + Gazipur bias (45km circle & bounding box)
const DHAKA_GAZIPUR_BIAS_RECT = {
  low: { latitude: 23.55, longitude: 90.15 },
  high: { latitude: 24.18, longitude: 90.62 },
};

const DHAKA_GAZIPUR_BIAS_QUERY =
  'regionCode=BD&languageCode=en' +
  `&locationBias.rectangle.low.latitude=${DHAKA_GAZIPUR_BIAS_RECT.low.latitude}` +
  `&locationBias.rectangle.low.longitude=${DHAKA_GAZIPUR_BIAS_RECT.low.longitude}` +
  `&locationBias.rectangle.high.latitude=${DHAKA_GAZIPUR_BIAS_RECT.high.latitude}` +
  `&locationBias.rectangle.high.longitude=${DHAKA_GAZIPUR_BIAS_RECT.high.longitude}`;

function isInsideBangladesh(lat: number, lng: number): boolean {
  return lat >= 20.5 && lat <= 26.7 && lng >= 88.0 && lng <= 92.7;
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

// Deterministic safeguard to strip any stray house, holding, plot, floor, or flat/apt tokens
function stripHouseAndFlatNumbers(input: string): string {
  let cleaned = input
    .replace(
      /\b(?:house|h\.?\s*no|holding|plot|bldg|building|flat|fl|apt|apartment|suite|unit|floor|level)\b[\s.:#-]*[a-zA-Z0-9/\-–]+(?:\s*(?:st|nd|rd|th))?/gi,
      ' '
    )
    .replace(/\b\d+(?:st|nd|rd|th)\s+floor\b/gi, ' ')
    .replace(/\bH\s*[-#:]\s*[a-zA-Z0-9/\-]+\b/gi, ' ')
    .replace(
      /(?:বাসা|বাড়ি|বাড়ি|হোল্ডিং|প্লট|ফ্ল্যাট|ফ্লাট|এপার্টমেন্ট|অ্যাপার্টমেন্ট|ভবন|লিফটের)\s*(?:নং|নম্বর|নাম্বার)?\s*[:.#-]?\s*[\u09E6-\u09EF0-9a-zA-Z/\-–]+/gi,
      ' '
    )
    .replace(/[\u09E6-\u09EF0-9]+(?:য়|য়|র্থ|ষ্ঠ|ম|য়\s*তলা|তলা)\b/gi, ' ');

  cleaned = cleaned
    .replace(/\s*,\s*,+/g, ', ')
    .replace(/^[,\s.-]+|[,\s.-]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return cleaned;
}

const BENGALI_TO_ASCII_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

function toAsciiDigitsPreserveLength(text: string): string {
  return text.replace(/[০-৯]/g, (ch) => BENGALI_TO_ASCII_DIGITS[ch] ?? ch);
}

interface PhoneAnchorHint {
  detectedPhone: string;
  postPhoneCandidate: string;
}

// Detect Bangladeshi mobile numbers (+8801..., 8801..., or 01[3-9]...) and capture text immediately following them
function extractPhoneAnchorContext(rawText: string): PhoneAnchorHint | null {
  const normalizedDigitsText = toAsciiDigitsPreserveLength(rawText);
  const bdPhoneRegex = /(?:\+?88[-\s]?0|0)1[3-9](?:[-\s.]?\d){8}\b/;
  const match = bdPhoneRegex.exec(normalizedDigitsText);
  if (!match || match.index === undefined) {
    return null;
  }

  const detectedPhone = rawText.slice(match.index, match.index + match[0].length).trim();
  const afterMatch = rawText
    .slice(match.index + match[0].length)
    .replace(/^[\s,.:;\-–—|()]+/, '');

  const postLines = afterMatch
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 2);

  const postPhoneCandidate = postLines.join(', ').slice(0, 220).trim();
  return {
    detectedPhone,
    postPhoneCandidate,
  };
}

const EXTRACT_SYSTEM_INSTRUCTION =
  'You are an expert Bangladesh geospatial address extractor specializing in Dhaka, Uttara, Tongi, Gazipur, Savar, Narayanganj, and nationwide service tickets.\n' +
  'Tickets often mix customer name, phone number, address lines, and long Bengali/English service notes (e.g. water heater, AC, plumbing, billing).\n' +
  'KEY PATTERN FOR BANGLADESH TICKETS:\n' +
  '- First look for a Bangladeshi mobile number (starting with +8801..., 8801..., or without country code 01[3-9]...).\n' +
  '- In MOST tickets, the customer address/location appears immediately AFTER or on the line(s) right BELOW that mobile number (while the line right above is often the customer name).\n' +
  '- Check the text immediately following the mobile number FIRST! However, because this layout is NOT guaranteed 100% of the time, verify whether that post-phone segment actually contains a place/area/road/sector. If the address is NOT right after the mobile number, carefully read the entire ticket to find the true location.\n' +
  'Rules:\n' +
  '1) "cleanAddress": Preserve the exact neighborhood, housing project/landmark, road/avenue, sector/block, thana, and city in Bangladesh (e.g. "Dewancity, Uttara, Dhaka, Bangladesh", "Road 12, Sector 7, Uttara, Dhaka, Bangladesh", "Board Bazar, Gazipur, Bangladesh").\n' +
  '   - STRICTLY EXCLUDE house numbers, holding numbers, plot numbers, flat/apartment/floor numbers, customer names, phone numbers, prices, and technician/repair notes.\n' +
  '   - If only area/landmark + "Uttara" is given, append "Dhaka, Bangladesh". If city is Gazipur/Tongi/Savar/Narayanganj/etc., append ", Bangladesh". Always end with "Bangladesh".\n' +
  '2) "searchVariants": Provide 1-2 alternative Google Maps search spellings if helpful (e.g. if "Dewancity", include both "Dewancity, Uttara, Dhaka, Bangladesh" and "Dewan City, Uttara, Dhaka, Bangladesh"; if Bengali place name, include standard English spelling).\n' +
  '3) "fallbackAddress": Provide the broader Sector/Thana/City anchor (e.g. "Uttara, Dhaka, Bangladesh" or "Gazipur, Bangladesh") ONLY as last-resort fallback.\n' +
  '4) "fullAddress": Complete customer address (keeping house/flat if given) without customer name, phone, or repair notes.\n' +
  '5) Extract "areaOrCity", "detectedCustomerName", "detectedCustomerPhone", and short Bengali "removedDetailsSummary".';

const EXTRACT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    cleanAddress: {
      type: Type.STRING,
      description: 'Primary Bangladesh Maps query (landmark/housing/road/sector/area/city) — NO house/flat/floor/name/phone/notes.',
    },
    searchVariants: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Up to 2 alternate spelling variants for Maps lookup.',
    },
    fallbackAddress: {
      type: Type.STRING,
      description: 'Broader Sector/Thana/City anchor in Bangladesh for fallback.',
    },
    fullAddress: {
      type: Type.STRING,
      description: 'Customer address including house/flat if given, without name/phone/notes.',
    },
    areaOrCity: {
      type: Type.STRING,
      description: 'Primary neighborhood, sector, or city (e.g. Uttara, Gazipur, Mirpur).',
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

function formatGeminiApiError(err: unknown): { status: number; message: string } {
  const rawMsg = err instanceof Error ? err.message : String(err);

  if (/\b429\b|RESOURCE_EXHAUSTED|quota/i.test(rawMsg)) {
    return {
      status: 429,
      message:
        'Joy Agent লোকেশন সার্ভিসের দৈনিক লিমিট আপাতত শেষ হয়ে গেছে। আরও বেশি লিমিট পেতে Settings > Secrets প্যানেলে ব্যাকআপ সার্ভিস কী যোগ করুন।',
    };
  }
  if (/\b403\b|PERMISSION_DENIED|API_KEY_INVALID/i.test(rawMsg)) {
    return {
      status: 403,
      message:
        'Joy Agent লোকেশন সার্ভিস কী সঠিক নয় বা অনুমতি নেই। অনুগ্রহ করে সার্ভার সেটিংস যাচাই করুন।',
    };
  }
  return {
    status: 422,
    message: rawMsg.startsWith('{')
      ? 'Joy Agent ঠিকানাটি বিশ্লেষণ করতে পারেনি। অনুগ্রহ করে আবার চেষ্টা করুন।'
      : rawMsg,
  };
}

// Fast direct path for already-clean single-line addresses
function tryBuildCleanDirectAddress(rawText: string): ExtractedAddressResult | null {
  const trimmed = rawText.trim();
  if (!trimmed || trimmed.length > 85 || /[\r\n]/.test(trimmed)) return null;
  if (extractPhoneAnchorContext(trimmed)) return null;

  // Skip direct bypass if ticket contains names, repair notes, brackets, billing, or house/flat tokens
  if (
    /[\[\]()|]|নাম|ফোন|টাকা|বিল|সমস্যা|প্লাম্বার|কাস্টমার|সার্ভিস|বাসা|বাড়ি|বাড়ি|ফ্ল্যাট|হোল্ডিং|তলা|\b(?:name|phone|mobile|cell|installation|service|ac|wh|geyser|bill|customer|repair|plumb|house|flat|apt|floor|holding|plot|h\.?no)\b/i.test(
      trimmed
    )
  ) {
    return null;
  }

  const clean = stripHouseAndFlatNumbers(trimmed);
  if (!clean || clean.length < 4) return null;

  const withBd = /bangladesh/i.test(clean)
    ? clean
    : /dhaka|gazipur|uttara|tongi|savar|narayanganj|chattogram|sylhet|rajshahi|khulna/i.test(clean)
      ? `${clean}, Bangladesh`
      : `${clean}, Dhaka, Bangladesh`;

  return {
    cleanAddress: withBd,
    searchVariants: clean !== withBd ? [clean] : [],
    fallbackAddress: /uttara/i.test(clean) ? 'Uttara, Dhaka, Bangladesh' : 'Dhaka, Bangladesh',
    fullAddress: withBd,
    areaOrCity: clean.split(',')[0]?.trim() || clean,
    removedDetailsSummary: 'Joy Agent সরাসরি ঠিকানা শনাক্ত',
  };
}

async function runFastAiAddressExtract(rawText: string): Promise<ExtractedAddressResult> {
  const cacheKey = rawText.toLowerCase();
  const cached = getCachedExtraction(cacheKey);
  if (cached) return cached;

  const apiKeys = getConfiguredGeminiApiKeys();
  if (apiKeys.length === 0) {
    throw new Error(
      'Joy Agent সার্ভিস কী কনফিগার করা নেই। অনুগ্রহ করে সার্ভার সেটিংস যাচাই করুন।'
    );
  }

  const phoneAnchor = extractPhoneAnchorContext(rawText);
  const promptContents = phoneAnchor
    ? `Ticket text:\n${rawText}\n\n[Phone Anchor Hint]\nDetected BD mobile: ${phoneAnchor.detectedPhone}\nText immediately after mobile: ${phoneAnchor.postPhoneCandidate || '(none)'}\n(Check if that post-phone line is the customer address; if not, extract the true address from the full ticket above.)`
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

  // If every bucket is temporarily cooled down, try the freshest primary bucket once before surfacing quota error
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
      const response = await ai.models.generateContent({
        model: bucket.model,
        contents: promptContents,
        config: {
          thinkingConfig: { thinkingLevel: bucket.level },
          systemInstruction: EXTRACT_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: EXTRACT_RESPONSE_SCHEMA,
        },
      });
      responseText = (response.text ?? '{}').trim();
      lastError = null;
      break;
    } catch (err: unknown) {
      lastError = err;
      // On quota exhaustion or single-key auth failure, mark this bucket cooled down and rotate to next key/model
      if (isQuotaExhaustedError(err) || isAuthOrKeyError(err)) {
        markBucketCooldown(bucket.apiKey, bucket.model, err);
        if (i < attemptBuckets.length - 1) {
          continue;
        }
      }
      throw err;
    }
  }

  if (lastError) {
    throw lastError;
  }

  const parsed = JSON.parse(responseText || '{}') as ExtractedAddressResult;
  const sanitizedClean = stripHouseAndFlatNumbers(parsed.cleanAddress || '');
  const sanitizedFallback = stripHouseAndFlatNumbers(parsed.fallbackAddress || '');
  const sanitizedVariants = Array.isArray(parsed.searchVariants)
    ? parsed.searchVariants
        .map((v) => stripHouseAndFlatNumbers(String(v || '')))
        .filter((v) => v.length > 0 && v.toLowerCase() !== sanitizedClean.toLowerCase())
        .slice(0, 2)
    : [];

  if (!sanitizedClean) {
    throw new Error(
      'ইনপুট থেকে কোনো রোড, সেক্টর বা এলাকার নাম পাওয়া যায়নি। অনুগ্রহ করে রাস্তার নাম বা এলাকা উল্লেখ করুন।'
    );
  }

  const normalized: ExtractedAddressResult = {
    cleanAddress: sanitizedClean,
    searchVariants: sanitizedVariants,
    fallbackAddress: sanitizedFallback || undefined,
    fullAddress: (parsed.fullAddress || sanitizedClean).trim(),
    areaOrCity: (parsed.areaOrCity || '').trim(),
    removedDetailsSummary: (
      parsed.removedDetailsSummary || 'হাউস/ফ্ল্যাট নং, নাম ও ফোন বাদ দেওয়া হয়েছে'
    ).trim(),
    detectedCustomerName: (parsed.detectedCustomerName || '').trim(),
    detectedCustomerPhone: (parsed.detectedCustomerPhone || phoneAnchor?.detectedPhone || '').trim(),
  };

  setCachedExtraction(cacheKey, normalized);
  return normalized;
}

interface GeocodeCandidateResult {
  lat: number;
  lng: number;
  formattedAddress: string;
  placeId: string;
  source: 'places' | 'geocode';
}

// Places API (New) Text Search on server — finds housing estates, landmarks, sectors, & local BD areas like "Dewancity, Uttara"
async function searchPlacesTextCandidate(
  query: string,
  mapsKey: string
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
      pageSize: 3,
      locationBias: {
        rectangle: DHAKA_GAZIPUR_BIAS_RECT,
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
    typeof match.location.longitude !== 'number'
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
  mapsKey: string
): Promise<{ result: GeocodeCandidateResult | null; blockedStatus?: number }> {
  const encodedAddress = encodeURIComponent(query);
  const url = `https://geocode.googleapis.com/v4/geocode/address/${encodedAddress}?${DHAKA_GAZIPUR_BIAS_QUERY}`;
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
    typeof first.location.longitude !== 'number'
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
  areaOrCity?: string
): Promise<{ result: GeocodeCandidateResult | null; needsClientFallback: boolean }> {
  const mapsKey = getMapsApiKey();
  if (!mapsKey) {
    return { result: null, needsClientFallback: true };
  }

  // Exact queries first (Places finds housing/landmarks like Dewancity; Geocode finds formal roads/sectors)
  const exactQueries = [primaryAddress, ...searchVariants].filter(Boolean);
  const exactCalls = await Promise.allSettled([
    ...exactQueries.map((q) => searchPlacesTextCandidate(q, mapsKey)),
    geocodeSingleCandidate(primaryAddress, mapsKey),
  ]);

  let sawForbiddenOrClientRestricted = false;
  for (const res of exactCalls) {
    if (res.status === 'fulfilled') {
      if (res.value.result) {
        return { result: res.value.result, needsClientFallback: false };
      }
      if (res.value.blockedStatus === 403 || res.value.blockedStatus === 401) {
        sawForbiddenOrClientRestricted = true;
      }
    }
  }

  // If server key is HTTP-referrer-restricted (403 on server), hand off immediately to browser Maps SDK
  if (sawForbiddenOrClientRestricted) {
    return { result: null, needsClientFallback: true };
  }

  // Broader fallback tier (Sector / Thana / Area in Bangladesh)
  const fallbackCandidates: string[] = [];
  if (fallbackAddress && fallbackAddress.toLowerCase() !== primaryAddress.toLowerCase()) {
    fallbackCandidates.push(fallbackAddress);
  }
  if (areaOrCity) {
    const areaQuery = /bangladesh/i.test(areaOrCity)
      ? areaOrCity
      : /dhaka|gazipur|uttara|savar|tongi|narayanganj/i.test(areaOrCity)
        ? `${areaOrCity}, Bangladesh`
        : `${areaOrCity}, Dhaka, Bangladesh`;
    if (!fallbackCandidates.some((c) => c.toLowerCase() === areaQuery.toLowerCase())) {
      fallbackCandidates.push(areaQuery);
    }
  }

  if (fallbackCandidates.length > 0) {
    const fbCalls = await Promise.allSettled([
      ...fallbackCandidates.map((q) => searchPlacesTextCandidate(q, mapsKey)),
      ...fallbackCandidates.map((q) => geocodeSingleCandidate(q, mapsKey)),
    ]);
    for (const res of fbCalls) {
      if (res.status === 'fulfilled' && res.value.result) {
        return { result: res.value.result, needsClientFallback: false };
      }
    }
  }

  // Allow browser Place.searchByText a chance before returning not found
  return { result: null, needsClientFallback: true };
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

  // Unified single-round-trip endpoint: accurate Bangladesh AI extraction + parallel Places (New) & Geocode v4 lookup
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
      const directCandidate = tryBuildCleanDirectAddress(rawText);
      if (directCandidate) {
        const directLookup = await locateWithPlacesAndGeocode(
          directCandidate.cleanAddress,
          directCandidate.searchVariants || [],
          directCandidate.fallbackAddress,
          directCandidate.areaOrCity
        );
        if (directLookup.result && isInsideBangladesh(directLookup.result.lat, directLookup.result.lng)) {
          res.json({
            ...directCandidate,
            lat: directLookup.result.lat,
            lng: directLookup.result.lng,
            formattedAddress: directLookup.result.formattedAddress,
            placeId: directLookup.result.placeId,
            source: directLookup.result.source,
          });
          return;
        }
        if (directLookup.needsClientFallback) {
          res.json({ ...directCandidate, needsClientGeocode: true });
          return;
        }
      }

      const extracted = await runFastAiAddressExtract(rawText);
      const { result, needsClientFallback } = await locateWithPlacesAndGeocode(
        extracted.cleanAddress,
        extracted.searchVariants || [],
        extracted.fallbackAddress,
        extracted.areaOrCity
      );

      if (!result || needsClientFallback) {
        // Return extracted fields & search variants so browser Places SDK can locate immediately
        res.json({ ...extracted, needsClientGeocode: true });
        return;
      }

      res.json({
        ...extracted,
        lat: result.lat,
        lng: result.lng,
        formattedAddress: result.formattedAddress,
        placeId: result.placeId,
        source: result.source,
      });
    } catch (err: unknown) {
      const formatted = formatGeminiApiError(err);
      console.error('Fast locate-address error:', err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Fast Gemini AI address extractor endpoint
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
    } catch (err: unknown) {
      const formatted = formatGeminiApiError(err);
      console.error('Gemini extract-address error:', err);
      res.status(formatted.status === 422 ? 502 : formatted.status).json({ error: formatted.message });
    }
  });

  // Server-side Places + Geocoding v4 endpoint with Bangladesh biasing & parallel fallback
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
      const { result } = await locateWithPlacesAndGeocode(
        address,
        searchVariants,
        fallbackAddress,
        areaOrCity
      );
      if (!result) {
        res.status(404).json({
          error: `Google Maps-এ "${address}" ঠিকানার অবস্থান পাওয়া যায়নি।`,
        });
        return;
      }
      res.json(result);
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
    console.log(`CrewSync HQ server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
