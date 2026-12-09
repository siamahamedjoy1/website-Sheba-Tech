import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  limit,
  increment,
} from 'firebase/firestore';
import {
  db,
  trackerDb,
  OperationType,
  handleFirestoreError,
  isFirestoreQuotaExceededError,
  isFirestoreOfflineError,
} from './client';
import {
  ShebaTechAdminConfig,
  ShebaTechUser,
  ShebaTechLiveLocation,
  StrTechSyncStatus,
  ShebaTechJob,
  ShebaTechAccount,
  ShebaTechHelperAssignment,
  ShebaTechSalary,
  ShebaTechDuty,
  ShebaTechTrackDoc,
  ShebaTechUserAdmin,
  ShebaTechProductDetail,
  ProductRequestStatus,
  ShebaTechNeedJobRequest,
  NeedJobStatus,
  JobStatus,
  AccountStatus,
  WorkerRole,
  ServiceType,
  JobSource,
  AccountType,
  AccountCategory,
} from '../types/shebatech';

// 1. Admin Config
export async function getAdminConfig(): Promise<ShebaTechAdminConfig> {
  const ref = doc(db, 'config', 'admins');
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return snap.data() as ShebaTechAdminConfig;
  }
  return { list: [{ uid: 'admin_master', name: 'Master Admin' }] };
}

export async function saveAdminConfig(config: ShebaTechAdminConfig): Promise<void> {
  const ref = doc(db, 'config', 'admins');
  await setDoc(ref, config, { merge: true });
}

// 1b. Admin Users Collection (`user_admin`) with Signup + Manual Firebase Approval Gate
export type AdminAuthErrorCode =
  | 'ACCOUNT_EXISTS'
  | 'ACCOUNT_NOT_FOUND'
  | 'INVALID_CREDENTIALS'
  | 'PENDING_APPROVAL'
  | 'BLOCKED'
  | 'MISSING_PASSWORD_SETUP'
  | 'VALIDATION_ERROR'
  | 'QUOTA_EXCEEDED'
  | 'SERVICE_UNAVAILABLE';

export class AdminAuthError extends Error {
  code: AdminAuthErrorCode;
  constructor(code: AdminAuthErrorCode, message: string) {
    super(message);
    this.name = 'AdminAuthError';
    this.code = code;
  }
}

function normalizeAdminPhone(raw: string): { display: string; digits: string; altDigits: string[] } {
  const display = raw.trim().replace(/\s+/g, '').slice(0, 40);
  const digits = display.replace(/[^a-zA-Z0-9]/g, '');
  const altDigits: string[] = [];
  if (digits.startsWith('880') && digits.length >= 11) {
    altDigits.push(`0${digits.slice(3)}`);
  } else if (digits.startsWith('0') && digits.length === 11) {
    altDigits.push(`88${digits}`);
  }
  return { display, digits, altDigits };
}

async function getDocWithRetry(ref: ReturnType<typeof doc>) {
  try {
    return await getDoc(ref);
  } catch (err) {
    if (!isFirestoreOfflineError(err)) {
      throw err;
    }
    await new Promise((r) => setTimeout(r, 450));
    try {
      return await getDocFromServer(ref);
    } catch {
      return await getDoc(ref);
    }
  }
}

async function safeJsonResponse<T>(res: Response): Promise<T | null> {
  const ct = res.headers.get('content-type') || '';
  if (!ct.toLowerCase().includes('application/json')) {
    return null;
  }
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function findAdminDocSnapshot(mobileNumber: string) {
  const { display, digits, altDigits } = normalizeAdminPhone(mobileNumber);
  const candidateIds = [digits, ...altDigits].filter(Boolean).map((d) => `admin_${d}`.slice(0, 128));

  let lastOfflineErr: unknown = null;
  for (const id of candidateIds) {
    try {
      const ref = doc(db, 'user_admin', id);
      const snap = await getDocWithRetry(ref);
      if (snap.exists()) {
        return snap;
      }
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        lastOfflineErr = err;
      } else {
        throw err;
      }
    }
  }

  try {
    const byUserNumber = await getDocs(
      query(collection(db, 'user_admin'), where('userNumber', '==', display), limit(1))
    );
    if (!byUserNumber.empty) {
      return byUserNumber.docs[0];
    }

    const byPhone = await getDocs(
      query(collection(db, 'user_admin'), where('phone', '==', display), limit(1))
    );
    if (!byPhone.empty) {
      return byPhone.docs[0];
    }
  } catch (err) {
    if (lastOfflineErr || isFirestoreOfflineError(err)) {
      throw lastOfflineErr || err;
    }
    // Ignore permission errors on collection query fallback if direct ID lookup didn't match
    console.warn('Admin lookup fallback query failed:', err);
  }

  if (lastOfflineErr) {
    throw lastOfflineErr;
  }

  return null;
}

export async function registerAdminAccount(params: {
  name: string;
  mobileNumber: string;
  password: string;
}): Promise<ShebaTechUserAdmin> {
  const cleanName = params.name.trim().slice(0, 120);
  const { display: cleanNumber, digits } = normalizeAdminPhone(params.mobileNumber);
  const password = params.password;

  if (cleanName.length < 2) {
    throw new AdminAuthError('VALIDATION_ERROR', 'অনুগ্রহ করে কমপক্ষে ২ অক্ষরের পূর্ণ নাম লিখুন।');
  }
  if (digits.length < 6) {
    throw new AdminAuthError('VALIDATION_ERROR', 'অনুগ্রহ করে সঠিক মোবাইল নাম্বার দিন।');
  }
  if (password.length < 6 || password.length > 128) {
    throw new AdminAuthError('VALIDATION_ERROR', 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
  }

  const docId = `admin_${digits}`.slice(0, 128);
  const path = `user_admin/${docId}`;

  let existingSnap = null;
  try {
    existingSnap = await findAdminDocSnapshot(cleanNumber);
  } catch (err) {
    if (isFirestoreOfflineError(err)) {
      throw new AdminAuthError(
        'SERVICE_UNAVAILABLE',
        'ডাটাবেজের সাথে সংযোগ স্থাপন করা যাচ্ছে না। অনুগ্রহ করে ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।'
      );
    }
    handleFirestoreError(err, OperationType.GET, path);
  }

  const existingData = existingSnap?.data() as Record<string, unknown> | undefined;
  if (existingSnap && typeof existingData?.passwordHash === 'string' && existingData.passwordHash.length > 0) {
    throw new AdminAuthError(
      'ACCOUNT_EXISTS',
      'এই মোবাইল নাম্বারে ইতিমধ্যে অ্যাকাউন্ট তৈরি করা আছে। অনুগ্রহ করে লগইন পেজ থেকে লগইন করুন।'
    );
  }

  // Hash password securely on the server using salted scrypt
  let hashRes: Response;
  try {
    hashRes = await fetch('/api/auth/hash-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
  } catch {
    throw new AdminAuthError(
      'SERVICE_UNAVAILABLE',
      'অথেনটিকেশন সার্ভারের সাথে সংযোগ করা যাচ্ছে না। কিছুক্ষণ পর আবার চেষ্টা করুন।'
    );
  }
  const hashData = await safeJsonResponse<{ passwordHash?: string; error?: string }>(hashRes);
  if (!hashRes.ok || !hashData?.passwordHash) {
    throw new AdminAuthError(
      hashRes.status === 404 || hashRes.status >= 500 ? 'SERVICE_UNAVAILABLE' : 'VALIDATION_ERROR',
      hashData?.error || 'সার্ভার থেকে পাসওয়ার্ড এনক্রিপ্ট করা যায়নি। Render বা অ্যাক্টিভ সার্ভার থেকে চেষ্টা করুন।'
    );
  }

  const targetId = existingSnap?.id || docId;
  const targetPath = `user_admin/${targetId}`;
  const ref = doc(db, 'user_admin', targetId);
  const now = serverTimestamp();

  try {
    await setDoc(
      ref,
      {
        name: cleanName,
        userNumber: cleanNumber,
        phone: cleanNumber,
        role: 'admin',
        passwordHash: hashData.passwordHash,
        isApproved: false,
        status: 'pending',
        loginCount: typeof existingData?.loginCount === 'number' ? existingData.loginCount : 0,
        createdAt: existingData?.createdAt || now,
        updatedAt: now,
      },
      { merge: true }
    );

    return {
      id: targetId,
      name: cleanName,
      userNumber: cleanNumber,
      phone: cleanNumber,
      role: 'admin',
      isApproved: false,
      status: 'pending',
      loginCount: typeof existingData?.loginCount === 'number' ? existingData.loginCount : 0,
    };
  } catch (err) {
    if (isFirestoreQuotaExceededError(err)) {
      throw new AdminAuthError(
        'QUOTA_EXCEEDED',
        'ডাটাবেজের আজকের ফ্রি রাইট লিমিট (২০,০০০ Write/দিন) শেষ হয়ে গেছে। বাংলাদেশ সময় দুপুর ১–২টার পর কোটা রিসেট হলে নতুন অ্যাকাউন্ট সাইনআপ করা যাবে।'
      );
    }
    if (isFirestoreOfflineError(err)) {
      throw new AdminAuthError(
        'SERVICE_UNAVAILABLE',
        'ইন্টারনেট বা ডাটাবেজ সংযোগ বিচ্ছিন্ন। একটু পর আবার চেষ্টা করুন।'
      );
    }
    handleFirestoreError(err, OperationType.WRITE, targetPath);
  }
}

export async function loginAdminAccount(params: {
  mobileNumber: string;
  password: string;
}): Promise<{ admin: ShebaTechUserAdmin; sessionToken: string }> {
  const { display: cleanNumber, digits } = normalizeAdminPhone(params.mobileNumber);
  const password = params.password;

  if (digits.length < 6 || !password) {
    throw new AdminAuthError('VALIDATION_ERROR', 'মোবাইল নাম্বার এবং পাসওয়ার্ড উভয়ই দিন।');
  }

  let snap = null;
  try {
    snap = await findAdminDocSnapshot(cleanNumber);
  } catch (err) {
    if (isFirestoreOfflineError(err)) {
      throw new AdminAuthError(
        'SERVICE_UNAVAILABLE',
        'ডাটাবেজের সাথে সংযোগ পাওয়া যাচ্ছে না (অফলাইন)। অনুগ্রহ করে ইন্টারনেট চেক করে আবার চেষ্টা করুন।'
      );
    }
    handleFirestoreError(err, OperationType.GET, `user_admin/admin_${digits}`);
  }

  if (!snap || !snap.exists()) {
    throw new AdminAuthError(
      'ACCOUNT_NOT_FOUND',
      'এই মোবাইল নাম্বারে কোনো অ্যাডমিন অ্যাকাউন্ট পাওয়া যায়নি। প্রথমে সাইনআপ পেজ থেকে অ্যাকাউন্ট তৈরি করুন।'
    );
  }

  const data = snap.data() as Record<string, unknown>;
  const storedHash = typeof data.passwordHash === 'string' ? data.passwordHash : '';

  if (!storedHash) {
    throw new AdminAuthError(
      'MISSING_PASSWORD_SETUP',
      'এই অ্যাকাউন্টে পাসওয়ার্ড সেট করা নেই। অনুগ্রহ করে সাইনআপ পেজ থেকে পাসওয়ার্ডসহ অ্যাকাউন্ট সেট করুন।'
    );
  }

  // Constant-time server verification BEFORE checking approval status to prevent enumeration
  let verifyRes: Response;
  try {
    verifyRes = await fetch('/api/auth/verify-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        password,
        passwordHash: storedHash,
        userId: snap.id,
        userNumber: typeof data.userNumber === 'string' ? data.userNumber : cleanNumber,
      }),
    });
  } catch {
    throw new AdminAuthError(
      'SERVICE_UNAVAILABLE',
      'অথেনটিকেশন সার্ভারের সাথে সংযোগ করা যাচ্ছে না। কিছুক্ষণ পর আবার চেষ্টা করুন।'
    );
  }
  const verifyJson = await safeJsonResponse<{
    valid?: boolean;
    sessionToken?: string;
    error?: string;
  }>(verifyRes);

  if (!verifyJson) {
    throw new AdminAuthError(
      'SERVICE_UNAVAILABLE',
      'লগইন যাচাই সার্ভার (/api/auth) সাড়া দিচ্ছে না। Render বা পূর্ণ সার্ভার মোড থেকে ওয়েবসাইটটি ব্যবহার করুন।'
    );
  }

  if (!verifyRes.ok || !verifyJson.valid || !verifyJson.sessionToken) {
    throw new AdminAuthError(
      'INVALID_CREDENTIALS',
      verifyJson.error || 'মোবাইল নাম্বার বা পাসওয়ার্ড সঠিক নয়।'
    );
  }

  if (data.status === 'blocked') {
    throw new AdminAuthError(
      'BLOCKED',
      'এই অ্যাডমিন অ্যাকাউন্টটি ব্লক করা হয়েছে। অ্যাডমিনিস্ট্রেটরের সাথে যোগাযোগ করুন।'
    );
  }

  if (data.isApproved !== true) {
    throw new AdminAuthError(
      'PENDING_APPROVAL',
      'আপনার অ্যাকাউন্টটি এখনো অনুমোদিত নয়। অনুগ্রহ করে জয় এজেন্ট থেকে অ্যাকাউন্ট অনুমোদন করার পর লগইন করুন।'
    );
  }

  // Non-blocking audit update so quota limits or transient write failures never lock out approved admins
  const now = serverTimestamp();
  try {
    await updateDoc(doc(db, 'user_admin', snap.id), {
      loginCount: increment(1),
      lastLoginAt: now,
      updatedAt: now,
      status: 'approved',
    });
  } catch (updateErr) {
    console.warn('Non-critical loginCount update skipped:', updateErr);
  }

  // Persist verified session in 30-day HttpOnly cookie so page refresh keeps admin logged in
  try {
    await fetch('/api/auth/session', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'CrewSync',
      },
      body: JSON.stringify({ sessionToken: verifyJson.sessionToken }),
    });
  } catch (cookieErr) {
    console.warn('Could not persist HttpOnly session cookie:', cookieErr);
  }

  const prevCount = typeof data.loginCount === 'number' ? data.loginCount : 0;
  return {
    admin: {
      id: snap.id,
      name: typeof data.name === 'string' ? data.name : 'Admin',
      userNumber: typeof data.userNumber === 'string' ? data.userNumber : cleanNumber,
      phone: typeof data.phone === 'string' ? data.phone : cleanNumber,
      role: 'admin',
      isApproved: true,
      status: 'approved',
      loginCount: prevCount + 1,
    },
    sessionToken: verifyJson.sessionToken,
  };
}

export async function logoutAdminSession(): Promise<void> {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'X-Requested-With': 'CrewSync',
      },
    });
  } catch (err) {
    console.warn('Logout cookie clear failed:', err);
  }
}

export async function restoreAdminSession(): Promise<{
  admin: ShebaTechUserAdmin;
  sessionToken: string;
} | null> {
  try {
    const res = await fetch('/api/auth/session', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const sessionData = await safeJsonResponse<{
      authenticated?: boolean;
      userId?: string;
      userNumber?: string;
      sessionToken?: string;
    }>(res);

    if (!sessionData || !sessionData.authenticated || !sessionData.sessionToken) {
      return null;
    }

    let snap = null;
    if (sessionData.userId) {
      const directSnap = await getDocWithRetry(doc(db, 'user_admin', sessionData.userId));
      if (directSnap.exists()) {
        snap = directSnap;
      }
    }
    if (!snap && sessionData.userNumber) {
      snap = await findAdminDocSnapshot(sessionData.userNumber);
    }

    if (!snap || !snap.exists()) {
      await logoutAdminSession();
      return null;
    }

    const data = snap.data() as Record<string, unknown>;
    if (data.status === 'blocked' || data.isApproved !== true) {
      await logoutAdminSession();
      return null;
    }

    return {
      admin: {
        id: snap.id,
        name: typeof data.name === 'string' ? data.name : 'Admin',
        userNumber:
          typeof data.userNumber === 'string'
            ? data.userNumber
            : sessionData.userNumber || '',
        phone: typeof data.phone === 'string' ? data.phone : sessionData.userNumber,
        role: 'admin',
        isApproved: true,
        status: 'approved',
        loginCount: typeof data.loginCount === 'number' ? data.loginCount : 0,
      },
      sessionToken: sessionData.sessionToken,
    };
  } catch (err) {
    console.warn('Session restore failed:', err);
    return null;
  }
}

export function subscribeUserAdmins(
  onData: (admins: ShebaTechUserAdmin[]) => void
): () => void {
  const path = 'user_admin';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: ShebaTechUserAdmin[] = snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          name: typeof raw.name === 'string' ? raw.name : 'Admin',
          userNumber: typeof raw.userNumber === 'string' ? raw.userNumber : '',
          phone: typeof raw.phone === 'string' ? raw.phone : undefined,
          role: 'admin',
          isApproved: raw.isApproved === true,
          status:
            raw.status === 'approved' || raw.status === 'blocked' || raw.status === 'pending'
              ? raw.status
              : raw.isApproved === true
                ? 'approved'
                : 'pending',
          loginCount: typeof raw.loginCount === 'number' ? raw.loginCount : 0,
          createdAt: raw.createdAt,
          lastLoginAt: raw.lastLoginAt,
          updatedAt: raw.updatedAt,
        };
      });
      list.sort((a, b) => {
        const msA = a.lastLoginAt?.toMillis ? a.lastLoginAt.toMillis() : 0;
        const msB = b.lastLoginAt?.toMillis ? b.lastLoginAt.toMillis() : 0;
        return msB - msA;
      });
      onData(list);
    },
    (err) => {
      console.error('Failed to subscribe to user_admin:', err);
    }
  );
}

export function normalizePhone11(raw?: string | null): string {
  if (!raw) return '';
  const cleaned = String(raw).trim().replace(/^u_/i, '');
  const digits = cleaned.replace(/[^0-9]/g, '');
  if (digits.startsWith('880') && digits.length >= 13) {
    return `0${digits.slice(3)}`;
  }
  return digits;
}

export function toEpochMs(val: any): number {
  if (!val) return 0;
  try {
    if (typeof val?.toMillis === 'function') return val.toMillis();
    if (typeof val?.toDate === 'function') {
      const d = val.toDate();
      if (d instanceof Date && !isNaN(d.getTime())) return d.getTime();
    }
    if (val instanceof Date && !isNaN(val.getTime())) return val.getTime();
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val > 1e11 ? val : val * 1000;
    }
    if (typeof val?.seconds === 'number') {
      return val.seconds * 1000 + Math.floor((val.nanoseconds || 0) / 1e6);
    }
    if (typeof val === 'string' && val.trim()) {
      const parsed = Date.parse(val.trim());
      if (!isNaN(parsed)) return parsed;
    }
  } catch {
    return 0;
  }
  return 0;
}

export function parseDocTimestamp(item: any): number {
  if (!item) return 0;
  const candidate =
    toEpochMs(item.recordedAt) ||
    toEpochMs(item.lastSeenAt) ||
    toEpochMs(item.createdAt) ||
    toEpochMs(item.updatedAt) ||
    toEpochMs(item.ts) ||
    toEpochMs(item.timestamp);
  if (candidate) return candidate;
  const dateStr = item.createdAtMs || item.date || item.scheduledDate;
  if (typeof dateStr === 'string' && dateStr.trim()) {
    const parsed = Date.parse(dateStr.trim());
    if (!isNaN(parsed)) return parsed;
  }
  return 0;
}

export function sortByNewest<T>(arr: T[]): T[] {
  return [...arr].sort((a: any, b: any) => {
    const timeA = parseDocTimestamp(a);
    const timeB = parseDocTimestamp(b);
    if (timeA !== timeB) {
      return timeB - timeA; // descending (newest first)
    }
    const idA = String(a.id || a.userId || a.serialNo || '');
    const idB = String(b.id || b.userId || b.serialNo || '');
    return idB.localeCompare(idA);
  });
}

// 2. Users / Workers
export function subscribeUsers(onData: (users: ShebaTechUser[]) => void): () => void {
  const colRef = collection(db, 'users');
  return onSnapshot(
    colRef,
    (snap) => {
      const list: ShebaTechUser[] = snap.docs.map((d) => ({
        userId: d.id,
        ...(d.data() as Omit<ShebaTechUser, 'userId'>),
      }));
      onData(sortByNewest(list));
    },
    (err) => {
      console.error('Failed to subscribe to users:', err);
    }
  );
}

export async function saveUser(user: ShebaTechUser): Promise<void> {
  const ref = doc(db, 'users', user.userId);
  const snap = await getDoc(ref);
  const now = serverTimestamp();
  if (snap.exists()) {
    await updateDoc(ref, {
      ...user,
      updatedAt: now,
    });
  } else {
    await setDoc(ref, {
      ...user,
      createdAt: now,
      updatedAt: now,
    });
  }
}

export async function deleteUserDoc(userId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', userId));
}

function pickFiniteNum(...vals: unknown[]): number | undefined {
  for (const v of vals) {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '') {
      const n = Number(v.trim());
      if (Number.isFinite(n)) return n;
    }
  }
  return undefined;
}

function pickNonEmptyStr(...vals: unknown[]): string | undefined {
  for (const v of vals) {
    if (typeof v === 'string' && v.trim() !== '') return v.trim();
  }
  return undefined;
}

export function mapStrTechDocToLiveLocation(
  docId: string,
  raw: Record<string, unknown>,
  ping?: Record<string, unknown>
): ShebaTechLiveLocation {
  const docSeenMs = toEpochMs(raw.lastSeenAt || raw.updatedAt || raw.createdAt);
  const pingSeenMs = toEpochMs(ping?.recordedAt || ping?.deviceTimeMs);
  const preferPing = ping !== undefined && pingSeenMs >= docSeenMs;

  const pingLat = pickFiniteNum(ping?.latitude, ping?.lat);
  const pingLng = pickFiniteNum(ping?.longitude, ping?.lng);
  const docLat = pickFiniteNum(raw.lastLatitude, raw.lat);
  const docLng = pickFiniteNum(raw.lastLongitude, raw.lng);

  const hasValidPingGeo =
    pingLat !== undefined && pingLng !== undefined && !(pingLat === 0 && pingLng === 0);
  const hasValidDocGeo =
    docLat !== undefined && docLng !== undefined && !(docLat === 0 && docLng === 0);

  const usePingGeo = hasValidPingGeo && (preferPing || !hasValidDocGeo);

  const latNum = usePingGeo ? pingLat! : hasValidDocGeo ? docLat! : NaN;
  const lngNum = usePingGeo ? pingLng! : hasValidDocGeo ? docLng! : NaN;

  const accNum = usePingGeo
    ? pickFiniteNum(ping?.accuracyMeters, raw.lastAccuracyMeters)
    : pickFiniteNum(raw.lastAccuracyMeters, ping?.accuracyMeters);

  const batNum = preferPing
    ? pickFiniteNum(ping?.batteryPercent, raw.batteryPercent)
    : pickFiniteNum(raw.batteryPercent, ping?.batteryPercent);

  const networkType = preferPing
    ? pickNonEmptyStr(ping?.networkType, raw.networkType)
    : pickNonEmptyStr(raw.networkType, ping?.networkType);

  const provider = preferPing
    ? pickNonEmptyStr(ping?.provider, raw.provider)
    : pickNonEmptyStr(raw.provider, ping?.provider);

  const speedMps = preferPing
    ? pickFiniteNum(ping?.speedMps, raw.lastSpeedMps)
    : pickFiniteNum(raw.lastSpeedMps, ping?.speedMps);

  const altitudeMeters = preferPing
    ? pickFiniteNum(ping?.altitudeMeters, raw.lastAltitudeMeters)
    : pickFiniteNum(raw.lastAltitudeMeters, ping?.altitudeMeters);

  const bearingDeg = preferPing
    ? pickFiniteNum(ping?.bearingDeg, raw.lastBearingDeg)
    : pickFiniteNum(raw.lastBearingDeg, ping?.bearingDeg);

  const deviceTimeMs = pickFiniteNum(ping?.deviceTimeMs);

  const tsValue =
    pingSeenMs > docSeenMs
      ? ping?.recordedAt || pingSeenMs
      : raw.lastSeenAt || raw.updatedAt || raw.createdAt || ping?.recordedAt;

  const trackingEnabled = raw.trackingEnabled === true;
  const phoneStr = pickNonEmptyStr(raw.mobileNumber, raw.phone) || '';
  const nameStr = pickNonEmptyStr(raw.fullName, raw.name, phoneStr, docId) || docId;

  return {
    userId: pickNonEmptyStr(raw.userId, docId) || docId,
    name: nameStr,
    phone: phoneStr,
    role: raw.role === 'helper' ? 'helper' : 'technician',
    lat: Number.isFinite(latNum) ? latNum : NaN,
    lng: Number.isFinite(lngNum) ? lngNum : NaN,
    acc: accNum,
    bat: batNum,
    ts: tsValue,
    onDuty: trackingEnabled,
    trackingEnabled,
    trackerUid: pickNonEmptyStr(raw.trackerUid, ping?.trackerUid),
    deviceModel: pickNonEmptyStr(raw.deviceModel),
    totalUploads: pickFiniteNum(raw.totalUploads),
    networkType,
    provider,
    speedMps,
    altitudeMeters,
    bearingDeg,
    deviceTimeMs,
    sourceSystem: 'str-tech',
  };
}

export function sortStrTechLocations(list: ShebaTechLiveLocation[]): ShebaTechLiveLocation[] {
  return [...list].sort((a, b) => {
    const activeA = isTrackerActive(a) ? 1 : 0;
    const activeB = isTrackerActive(b) ? 1 : 0;
    if (activeA !== activeB) return activeB - activeA;
    const msA = toEpochMs(a.ts);
    const msB = toEpochMs(b.ts);
    if (msA !== msB) return msB - msA;
    return (a.name || a.userId).localeCompare(b.name || b.userId);
  });
}

// 3. Live Locations (Connected directly to Str Tech Tracker Firestore `str-tech`)
export function subscribeLiveLocations(
  onData: (locs: ShebaTechLiveLocation[]) => void,
  onStatus?: (status: StrTechSyncStatus) => void
): () => void {
  const usersQuery = query(collection(trackerDb, 'users'), limit(200));
  const latestUserDocs = new Map<string, Record<string, unknown>>();
  const latestPingDocs = new Map<string, Record<string, unknown>>();
  const pingUnsubs = new Map<string, () => void>();
  let disposed = false;

  onStatus?.({ loading: true, connected: false, error: null, lastSyncedAt: null });

  const emitMerged = () => {
    if (disposed) return;
    const list: ShebaTechLiveLocation[] = [];
    for (const [docId, raw] of latestUserDocs.entries()) {
      list.push(mapStrTechDocToLiveLocation(docId, raw, latestPingDocs.get(docId)));
    }
    onData(sortStrTechLocations(list));
    onStatus?.({ loading: false, connected: true, error: null, lastSyncedAt: Date.now() });
  };

  const unsubUsers = onSnapshot(
    usersQuery,
    (snap) => {
      const activeDocIds = new Set<string>();
      snap.docs.forEach((d) => {
        activeDocIds.add(d.id);
        latestUserDocs.set(d.id, d.data() as Record<string, unknown>);

        if (!pingUnsubs.has(d.id)) {
          const pingQuery = query(
            collection(trackerDb, 'users', d.id, 'locations'),
            orderBy('recordedAt', 'desc'),
            limit(1)
          );
          const pingUnsub = onSnapshot(
            pingQuery,
            (pingSnap) => {
              if (!pingSnap.empty) {
                latestPingDocs.set(d.id, pingSnap.docs[0].data() as Record<string, unknown>);
              }
              emitMerged();
            },
            (pingErr) => {
              console.warn(`Str Tech ping listener warning (${d.id}):`, pingErr);
            }
          );
          pingUnsubs.set(d.id, pingUnsub);
        }
      });

      // Remove deleted users & clean up their subcollection listeners
      for (const oldId of Array.from(latestUserDocs.keys())) {
        if (!activeDocIds.has(oldId)) {
          latestUserDocs.delete(oldId);
          latestPingDocs.delete(oldId);
          const u = pingUnsubs.get(oldId);
          if (u) u();
          pingUnsubs.delete(oldId);
        }
      }

      emitMerged();
    },
    (err) => {
      console.error('Failed to subscribe to Str Tech tracker locations:', err);
      onStatus?.({
        loading: false,
        connected: false,
        error: err instanceof Error ? err.message : 'Str Tech database connection failed.',
        lastSyncedAt: null,
      });
    }
  );

  return () => {
    disposed = true;
    unsubUsers();
    for (const u of pingUnsubs.values()) {
      u();
    }
    pingUnsubs.clear();
  };
}

export async function fetchStrTechLiveLocationsOnce(): Promise<ShebaTechLiveLocation[]> {
  const usersQuery = query(collection(trackerDb, 'users'), limit(200));
  let snap;
  try {
    snap = await getDocsFromServer(usersQuery);
  } catch {
    snap = await getDocs(usersQuery);
  }

  const results = await Promise.all(
    snap.docs.map(async (d) => {
      const raw = d.data() as Record<string, unknown>;
      let ping: Record<string, unknown> | undefined;
      try {
        const pingQuery = query(
          collection(trackerDb, 'users', d.id, 'locations'),
          orderBy('recordedAt', 'desc'),
          limit(1)
        );
        const pingSnap = await getDocsFromServer(pingQuery).catch(() => getDocs(pingQuery));
        if (!pingSnap.empty) {
          ping = pingSnap.docs[0].data() as Record<string, unknown>;
        }
      } catch {
        // Fallback smoothly to root user doc fields if subcollection is empty or unavailable
      }
      return mapStrTechDocToLiveLocation(d.id, raw, ping);
    })
  );

  return sortStrTechLocations(results);
}

export async function fetchStrTechLocationTrail(
  userId: string,
  maxPoints = 30
): Promise<Array<{ lat: number; lng: number; tsMs: number }>> {
  if (!userId) return [];
  try {
    const trailQuery = query(
      collection(trackerDb, 'users', userId, 'locations'),
      orderBy('recordedAt', 'desc'),
      limit(maxPoints)
    );
    const snap = await getDocs(trailQuery);
    const points: Array<{ lat: number; lng: number; tsMs: number }> = [];
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      const lat = pickFiniteNum(data.latitude, data.lat);
      const lng = pickFiniteNum(data.longitude, data.lng);
      if (lat === undefined || lng === undefined || (lat === 0 && lng === 0)) continue;
      points.push({
        lat,
        lng,
        tsMs: toEpochMs(data.recordedAt || data.deviceTimeMs),
      });
    }
    return points.reverse();
  } catch (err) {
    console.warn('Could not load Str Tech location trail:', err);
    return [];
  }
}

// 4. Jobs
export function subscribeJobs(onData: (jobs: ShebaTechJob[]) => void): () => void {
  const colRef = collection(db, 'jobs');
  return onSnapshot(
    colRef,
    (snap) => {
      const list: ShebaTechJob[] = snap.docs.map((d) => {
        const data = d.data() as Omit<ShebaTechJob, 'id'> & Record<string, unknown>;
        const resolvedJobId =
          typeof data.jobId === 'string' && data.jobId.trim()
            ? data.jobId.trim()
            : typeof data.jobCode === 'string' && data.jobCode.trim()
              ? data.jobCode.trim()
              : undefined;
        return {
          id: d.id,
          ...data,
          jobId: resolvedJobId,
        };
      });
      onData(sortByNewest(list));
    },
    (err) => {
      console.error('Failed to subscribe to jobs:', err);
    }
  );
}

export async function createJob(jobData: Omit<ShebaTechJob, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const cleanJobId = typeof jobData.jobId === 'string' ? jobData.jobId.trim() : '';
  if (!cleanJobId) {
    throw new Error('জব আইডি (Job ID) দেওয়া বাধ্যতামূলক — জব আইডি ছাড়া ডাটা পাঠানো যাবে না।');
  }
  const now = serverTimestamp();
  const payload: Record<string, unknown> = {
    createdAt: now,
    updatedAt: now,
  };
  for (const [key, value] of Object.entries(jobData)) {
    if (value !== undefined && value !== '') {
      payload[key] = typeof value === 'string' ? value.trim() : value;
    }
  }
  payload.jobId = cleanJobId;
  if (typeof payload.customerPhone !== 'string') {
    payload.customerPhone = '';
  }
  try {
    const ref = await addDoc(collection(db, 'jobs'), payload);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'jobs');
  }
}

export async function updateJob(id: string, patch: Partial<ShebaTechJob>): Promise<void> {
  const path = `jobs/${id}`;
  const ref = doc(db, 'jobs', id);
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
    ...(patch.status === 'completed' ? { completedAt: serverTimestamp() } : {}),
  };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) {
      cleanPatch[key] = value;
    }
  }
  try {
    await updateDoc(ref, cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteJobDoc(id: string): Promise<void> {
  const path = `jobs/${id}`;
  try {
    await deleteDoc(doc(db, 'jobs', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// 5. Accounts / Ledger
export function subscribeAccounts(onData: (accs: ShebaTechAccount[]) => void): () => void {
  const colRef = collection(db, 'accounts');
  return onSnapshot(
    colRef,
    (snap) => {
      const list: ShebaTechAccount[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ShebaTechAccount, 'id'>),
      }));
      onData(sortByNewest(list));
    },
    (err) => {
      console.error('Failed to subscribe to accounts:', err);
    }
  );
}

export async function updateAccount(id: string, patch: Partial<ShebaTechAccount>): Promise<void> {
  const ref = doc(db, 'accounts', id);
  await updateDoc(ref, patch);
}

export async function deleteAccountDoc(id: string): Promise<void> {
  await deleteDoc(doc(db, 'accounts', id));
}

// 6. Helper Assignments
export async function getHelperAssignment(dateStr: string): Promise<ShebaTechHelperAssignment> {
  const ref = doc(db, 'helperAssignments', dateStr);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return snap.data() as ShebaTechHelperAssignment;
  }
  return { date: dateStr, pairs: {}, names: {} };
}

export async function saveHelperAssignment(assignment: ShebaTechHelperAssignment): Promise<void> {
  const ref = doc(db, 'helperAssignments', assignment.date);
  await setDoc(ref, assignment, { merge: true });
}

// 7. Salaries
export function subscribeSalaries(onData: (sals: ShebaTechSalary[]) => void): () => void {
  const colRef = collection(db, 'salaries');
  return onSnapshot(
    colRef,
    (snap) => {
      const list: ShebaTechSalary[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ShebaTechSalary, 'id'>),
      }));
      onData(sortByNewest(list));
    },
    (err) => {
      console.error('Failed to subscribe to salaries:', err);
    }
  );
}

export async function saveSalaryRecord(salary: ShebaTechSalary): Promise<void> {
  const docId = salary.id || `${salary.userId}_${salary.month}`;
  const ref = doc(db, 'salaries', docId);
  const due = Math.max(0, Number(salary.base) - Number(salary.paid));
  await setDoc(
    ref,
    {
      userId: salary.userId,
      month: salary.month,
      base: Number(salary.base),
      paid: Number(salary.paid),
      due,
    },
    { merge: true }
  );
}

export async function deleteSalaryDoc(id: string): Promise<void> {
  await deleteDoc(doc(db, 'salaries', id));
}

// 8. Duty Attendance
export function subscribeDuty(onData: (duties: ShebaTechDuty[]) => void): () => void {
  const colRef = collection(db, 'duty');
  return onSnapshot(
    colRef,
    (snap) => {
      const list: ShebaTechDuty[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ShebaTechDuty, 'id'>),
      }));
      onData(sortByNewest(list));
    },
    (err) => {
      console.error('Failed to subscribe to duty:', err);
    }
  );
}

// 9. Tracks (Hourly GPS history)
export async function getTrackDoc(userId: string, dateStr: string, hourStr: string): Promise<ShebaTechTrackDoc | null> {
  const docId = `${userId}_${dateStr}_${hourStr}`;
  const ref = doc(db, 'tracks', docId);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return { id: snap.id, ...(snap.data() as Omit<ShebaTechTrackDoc, 'id'>) };
  }
  return null;
}

export function isLiveNow(l: ShebaTechLiveLocation): boolean {
  if (!l || !l.ts) return false;
  if (l.trackingEnabled === false) return false;
  const ms = toEpochMs(l.ts);
  if (!ms) return false;
  const diffMinutes = (Date.now() - ms) / (1000 * 60);
  return diffMinutes <= 5 && diffMinutes >= -5; // Active/Live if updated within last 5 minutes
}

export function isTrackerActive(l: ShebaTechLiveLocation): boolean {
  return isLiveNow(l);
}

export function isTrulyActive(l: ShebaTechLiveLocation): boolean {
  return isTrackerActive(l);
}

export function formatTimeAgo(ts: any): string {
  if (!ts) return 'Unknown';
  const ms = toEpochMs(ts);
  if (!ms) return 'Unknown';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay}d ago`;
}

// 10. Product Details (`product_details` / `productDetails` and candidate collections)
export const PRODUCT_DETAIL_CANDIDATE_COLLECTIONS = [
  'product_details',
  'productDetails',
  'ProductDetails',
  'product_detail',
  'productDetail',
  'product_requests',
  'productRequests',
  'products',
  'product',
  'parts_requests',
  'partsRequests',
  'inventory',
];

function parseAnyMs(val: unknown): number {
  if (!val) return 0;
  try {
    if (typeof (val as any)?.toMillis === 'function') return (val as any).toMillis();
    if (typeof (val as any)?.toDate === 'function') {
      const d = (val as any).toDate();
      if (d instanceof Date && !isNaN(d.getTime())) return d.getTime();
    }
    if (val instanceof Date && !isNaN(val.getTime())) return val.getTime();
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val < 10000000000 ? val * 1000 : val;
    }
    if (typeof (val as any)?.seconds === 'number') {
      return (val as any).seconds * 1000 + Math.floor(((val as any).nanoseconds || 0) / 1000000);
    }
    if (typeof (val as any)?._seconds === 'number') {
      return (val as any)._seconds * 1000 + Math.floor(((val as any)._nanoseconds || 0) / 1000000);
    }
    if (typeof val === 'string' && val.trim() !== '') {
      const num = Number(val);
      if (!Number.isNaN(num) && num > 0) return num < 10000000000 ? num * 1000 : num;
      const parsed = Date.parse(val);
      if (!Number.isNaN(parsed)) return parsed;
    }
  } catch {
    return 0;
  }
  return 0;
}

function toLocalYmd(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function pickFirstString(raw: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const v = raw[k];
    if (typeof v === 'string' && v.trim() !== '') return v.trim();
  }
  return '';
}

function normalizeProductStatus(rawStatus: string): ProductRequestStatus {
  const s = rawStatus.toLowerCase().trim();
  if (['accepted', 'approved', 'accept', 'approve', 'done', 'completed', 'delivered', 'confirmed'].includes(s)) {
    return 'accepted';
  }
  if (['rejected', 'reject', 'declined', 'cancelled', 'canceled', 'denied'].includes(s)) {
    return 'rejected';
  }
  return 'pending';
}

export function normalizeProductDetail(
  id: string,
  collectionName: string,
  raw: Record<string, unknown>
): ShebaTechProductDetail {
  const rawTs =
    raw.createdAt ??
    raw.requestedAt ??
    raw.timestamp ??
    raw.ts ??
    raw.updatedAt;
  const ms = parseAnyMs(rawTs);

  const rawDate = pickFirstString(raw, ['date', 'requestDate', 'scheduledDate']);
  const dateStr = rawDate || (ms > 0 ? toLocalYmd(ms) : '');
  const monthStr =
    pickFirstString(raw, ['month']) ||
    (dateStr.length >= 7 ? dateStr.slice(0, 7) : '');
  const yearStr =
    pickFirstString(raw, ['year']) ||
    (dateStr.length >= 4 ? dateStr.slice(0, 4) : String(new Date().getFullYear()));
  const timeStr = pickFirstString(raw, ['time', 'requestTime']);

  const userName = pickFirstString(raw, [
    'userName',
    'workerName',
    'requestedByName',
    'technicianName',
    'techName',
    'createdByName',
    'employeeName',
    'requesterName',
  ]);
  const userId = pickFirstString(raw, [
    'userId',
    'uid',
    'workerId',
    'requestedBy',
    'technicianId',
    'techId',
    'createdBy',
    'employeeId',
  ]);

  const productName =
    pickFirstString(raw, [
      'productName',
      'product_name',
      'itemName',
      'item_name',
      'partName',
      'partsName',
      'productTitle',
      'title',
      'product',
      'item',
      'name',
    ]) || `Product #${id.slice(0, 6)}`;

  const qtyRaw = Number(raw.quantity ?? raw.qty ?? raw.count ?? raw.pcs ?? 1);
  const quantity = Number.isFinite(qtyRaw) && qtyRaw > 0 ? qtyRaw : 1;

  const unitPriceRaw = Number(raw.unitPrice ?? raw.unit_price ?? raw.rate ?? 0);
  const unitPrice = Number.isFinite(unitPriceRaw) && unitPriceRaw >= 0 ? unitPriceRaw : 0;

  const amountRaw = Number(
    raw.amount ??
      raw.totalPrice ??
      raw.total_price ??
      raw.totalAmount ??
      raw.total ??
      raw.price ??
      raw.cost ??
      0
  );
  const amount =
    Number.isFinite(amountRaw) && amountRaw > 0
      ? amountRaw
      : unitPrice > 0
        ? unitPrice * quantity
        : 0;

  const userPhotoUrl =
    pickFirstString(raw, [
      'userPhotoUrl',
      'userPhoto',
      'userImage',
      'workerPhoto',
      'technicianPhoto',
      'avatarUrl',
      'photoUrl',
      'user_photo',
    ]) || undefined;

  const rawProductImage = pickFirstString(raw, [
    'productImage',
    'productImageUrl',
    'product_image',
    'itemImage',
    'item_image',
    'productPhoto',
    'thumbUrl',
    'imageUrl',
    'image',
  ]);
  const productImageUrl =
    rawProductImage && rawProductImage !== userPhotoUrl ? rawProductImage : undefined;

  const rawStatus = pickFirstString(raw, ['status', 'requestStatus', 'approvalStatus', 'state']);

  return {
    id,
    collectionName,
    productName,
    category: pickFirstString(raw, ['category', 'productCategory', 'type', 'productType', 'serviceType', 'department']) || undefined,
    brand: pickFirstString(raw, ['brand', 'company', 'manufacturer']) || undefined,
    model: pickFirstString(raw, ['model', 'modelNo', 'modelNumber', 'variant']) || undefined,
    productCode: pickFirstString(raw, ['productCode', 'sku', 'code', 'serialNo', 'serialNumber']) || undefined,
    quantity,
    unit: pickFirstString(raw, ['unit', 'unitName', 'uom']) || 'pcs',
    unitPrice: unitPrice > 0 ? unitPrice : undefined,
    amount,
    userId,
    userName,
    customerName: pickFirstString(raw, ['customerName', 'clientName', 'customer']) || undefined,
    jobId: pickFirstString(raw, ['jobId', 'taskId', 'orderId']) || undefined,
    address: pickFirstString(raw, ['address', 'location', 'site']) || undefined,
    date: dateStr,
    month: monthStr,
    year: yearStr,
    time: timeStr || undefined,
    note:
      pickFirstString(raw, [
        'note',
        'notes',
        'description',
        'productDescription',
        'productDetails',
        'details',
        'desc',
        'summary',
        'message',
        'reason',
        'purpose',
        'remark',
      ]) || undefined,
    imageUrl: productImageUrl,
    userPhotoUrl,
    status: normalizeProductStatus(rawStatus),
    rejectionReason: pickFirstString(raw, ['rejectionReason', 'rejectReason']) || undefined,
    acceptedBy: pickFirstString(raw, ['acceptedBy', 'approvedBy']) || undefined,
    acceptedByName: pickFirstString(raw, ['acceptedByName', 'approvedByName']) || undefined,
    createdAt: rawTs,
    updatedAt: raw.updatedAt,
    acceptedAt: raw.acceptedAt ?? raw.approvedAt,
    rawData: raw,
  };
}

export function subscribeProductDetails(
  onData: (items: ShebaTechProductDetail[], activeCollections: string[]) => void,
  customCollection?: string
): () => void {
  let cancelled = false;
  const unsubs: Array<() => void> = [];
  const bucketMap = new Map<string, ShebaTechProductDetail[]>();

  const emitMerged = () => {
    const merged: ShebaTechProductDetail[] = [];
    const activeCols: string[] = [];
    bucketMap.forEach((docs, colName) => {
      if (docs.length > 0) {
        activeCols.push(colName);
      }
      merged.push(...docs);
    });
    if (activeCols.length === 0) {
      activeCols.push(customCollection?.trim() || 'product_details');
    }
    onData(merged, activeCols);
  };

  const candidates = Array.from(
    new Set(
      [
        customCollection?.trim(),
        ...PRODUCT_DETAIL_CANDIDATE_COLLECTIONS,
      ].filter((c): c is string => Boolean(c))
    )
  );

  (async () => {
    const discoveredCols = new Set<string>(['product_details', 'productDetails']);
    if (customCollection?.trim()) {
      discoveredCols.add(customCollection.trim());
    }

    await Promise.all(
      candidates.map(async (colName) => {
        try {
          const probeSnap = await getDocs(query(collection(db, colName), limit(1)));
          if (!probeSnap.empty) {
            discoveredCols.add(colName);
          }
        } catch {
          // Ignore collections not readable or non-existent
        }
      })
    );

    if (cancelled) return;

    Array.from(discoveredCols).forEach((colName) => {
      const q = query(collection(db, colName), limit(300));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const rows = snap.docs.map((d) =>
            normalizeProductDetail(d.id, colName, (d.data() || {}) as Record<string, unknown>)
          );
          bucketMap.set(colName, rows);
          emitMerged();
        },
        (err) => {
          console.warn(`Product details listener warning for "${colName}":`, err);
        }
      );
      unsubs.push(unsub);
    });
  })();

  return () => {
    cancelled = true;
    unsubs.forEach((u) => u());
  };
}

export async function createProductDetail(
  data: Omit<ShebaTechProductDetail, 'id' | 'createdAt' | 'updatedAt' | 'rawData'> & {
    extraFields?: Record<string, string>;
  },
  collectionName = 'product_details'
): Promise<string> {
  const targetCol = collectionName.trim() || 'product_details';
  const now = serverTimestamp();
  const payload: Record<string, unknown> = {
    createdAt: now,
    updatedAt: now,
  };

  const { extraFields, collectionName: _colIgnore, ...rest } = data;
  for (const [k, v] of Object.entries(rest)) {
    if (v !== undefined && v !== '') {
      payload[k] = v;
    }
  }
  if (extraFields) {
    for (const [ek, ev] of Object.entries(extraFields)) {
      const cleanKey = ek.trim();
      const cleanVal = ev.trim();
      if (cleanKey && cleanVal && !(cleanKey in payload)) {
        payload[cleanKey] = cleanVal;
      }
    }
  }
  if (payload.status === 'accepted') {
    payload.acceptedAt = now;
  }

  try {
    const ref = await addDoc(collection(db, targetCol), payload);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, targetCol);
  }
}

export async function updateProductDetail(
  id: string,
  patch: Partial<ShebaTechProductDetail> & { extraFields?: Record<string, string> },
  collectionName = 'product_details'
): Promise<void> {
  const targetCol = collectionName.trim() || 'product_details';
  const path = `${targetCol}/${id}`;
  const ref = doc(db, targetCol, id);
  const { extraFields, collectionName: _colIgnore, rawData: _rawIgnore, id: _idIgnore, ...rest } = patch;
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  for (const [k, v] of Object.entries(rest)) {
    if (v !== undefined) {
      cleanPatch[k] = v;
    }
  }
  if (patch.status === 'accepted') {
    cleanPatch.acceptedAt = serverTimestamp();
  }
  if (extraFields) {
    for (const [ek, ev] of Object.entries(extraFields)) {
      const cleanKey = ek.trim();
      if (cleanKey) {
        cleanPatch[cleanKey] = ev.trim();
      }
    }
  }

  try {
    await updateDoc(ref, cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteProductDetail(
  id: string,
  collectionName = 'product_details'
): Promise<void> {
  const targetCol = collectionName.trim() || 'product_details';
  const path = `${targetCol}/${id}`;
  try {
    await deleteDoc(doc(db, targetCol, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// 11. Need a Job / Job Needed Notifications (`job_needed` / `jobNeeded` / `need_a_job` / `needAJob` / etc.)
export const NEED_A_JOB_CANDIDATE_COLLECTIONS = [
  'job_needed',
  'jobNeeded',
  'JobNeeded',
  'jobs_needed',
  'jobsNeeded',
  'job_need',
  'jobNeed',
  'need_a_job',
  'needAJob',
  'need_job',
  'needJob',
  'NeedAJob',
  'NeedJob',
  'need_jobs',
  'needJobs',
  'job_requests',
  'jobRequests',
  'free_workers',
  'freeWorkers',
  'idle_notifications',
  'idleNotifications',
];

function normalizeNeedJobStatus(rawStatus: string): NeedJobStatus {
  const s = rawStatus.toLowerCase().trim();
  if (['assigned', 'accepted', 'approved', 'job_assigned', 'dispatched'].includes(s)) {
    return 'assigned';
  }
  if (['resolved', 'done', 'completed', 'seen', 'read', 'handled'].includes(s)) {
    return 'resolved';
  }
  if (['dismissed', 'rejected', 'cancelled', 'canceled', 'declined', 'ignored'].includes(s)) {
    return 'dismissed';
  }
  return 'pending';
}

export function normalizeNeedJobRequest(
  id: string,
  collectionName: string,
  raw: Record<string, unknown>
): ShebaTechNeedJobRequest {
  const rawTs =
    raw.createdAt ??
    raw.sentAt ??
    raw.requestedAt ??
    raw.timestamp ??
    raw.ts ??
    raw.timeMs ??
    raw.updatedAt;
  const ms = parseAnyMs(rawTs);

  const rawDate = pickFirstString(raw, ['date', 'requestDate', 'sentDate', 'scheduledDate']);
  const dateStr = rawDate || (ms > 0 ? toLocalYmd(ms) : '');
  const timeStr = pickFirstString(raw, ['time', 'requestTime', 'sentTime']);

  const userId = pickFirstString(raw, [
    'userId',
    'uid',
    'workerId',
    'technicianId',
    'techId',
    'employeeId',
    'senderId',
    'createdBy',
  ]);

  const userName = pickFirstString(raw, [
    'userName',
    'workerName',
    'name',
    'fullName',
    'technicianName',
    'techName',
    'employeeName',
    'senderName',
    'requestedByName',
  ]);

  const userPhone =
    pickFirstString(raw, ['userPhone', 'phone', 'mobile', 'phoneNumber', 'contact', 'workerPhone']) ||
    undefined;

  const userPhotoUrl =
    pickFirstString(raw, [
      'userPhotoUrl',
      'userPhoto',
      'photoUrl',
      'workerPhoto',
      'technicianPhoto',
      'avatarUrl',
      'photo',
      'imageUrl',
      'image',
    ]) || undefined;

  const role =
    pickFirstString(raw, ['role', 'workerRole', 'designation', 'userRole', 'type']) || undefined;

  const title =
    pickFirstString(raw, ['title', 'subject', 'headline', 'header', 'reason']) || undefined;

  const message =
    pickFirstString(raw, [
      'message',
      'note',
      'notes',
      'description',
      'details',
      'body',
      'text',
      'comment',
      'summary',
      'msg',
    ]) || undefined;

  const locationName =
    pickFirstString(raw, ['locationName', 'location', 'area', 'address', 'zone', 'site', 'place']) ||
    undefined;

  const geo = raw.geo && typeof raw.geo === 'object' ? (raw.geo as Record<string, unknown>) : undefined;
  const latRaw = Number(raw.lat ?? raw.latitude ?? geo?.lat ?? geo?.latitude);
  const lngRaw = Number(raw.lng ?? raw.lon ?? raw.longitude ?? geo?.lng ?? geo?.longitude);
  const lat = Number.isFinite(latRaw) && latRaw !== 0 ? latRaw : undefined;
  const lng = Number.isFinite(lngRaw) && lngRaw !== 0 ? lngRaw : undefined;

  const rawSerial = Number(
    raw.serialNo ?? raw.serial ?? raw.serialNumber ?? raw.order ?? raw.seq
  );
  const serialNo = Number.isFinite(rawSerial) && rawSerial > 0 ? rawSerial : undefined;

  const rawStatus = pickFirstString(raw, ['status', 'requestStatus', 'state', 'notificationStatus']);
  const status = normalizeNeedJobStatus(rawStatus);
  const isReadRaw = raw.isRead ?? raw.read ?? raw.seen;
  const isRead = typeof isReadRaw === 'boolean' ? isReadRaw : status !== 'pending';

  return {
    id,
    collectionName,
    userId,
    userName,
    userPhone,
    userPhotoUrl,
    role,
    title,
    message,
    locationName,
    lat,
    lng,
    date: dateStr,
    time: timeStr || undefined,
    status,
    isRead,
    assignedJobId: pickFirstString(raw, ['assignedJobId', 'jobId']) || undefined,
    handledBy: pickFirstString(raw, ['handledBy', 'acceptedBy', 'approvedBy']) || undefined,
    handledByName:
      pickFirstString(raw, ['handledByName', 'acceptedByName', 'approvedByName']) || undefined,
    serialNo,
    createdAt: rawTs,
    updatedAt: raw.updatedAt,
    rawData: raw,
  };
}

export function subscribeNeedJobRequests(
  onData: (items: ShebaTechNeedJobRequest[], activeCollections: string[]) => void,
  customCollection?: string,
  onStateChange?: (state: { loading: boolean; error: string | null }) => void
): () => void {
  let cancelled = false;
  const unsubs: Array<() => void> = [];
  const bucketMap = new Map<string, ShebaTechNeedJobRequest[]>();
  const resolvedCols = new Set<string>();
  const errorCols = new Map<string, string>();

  onStateChange?.({ loading: true, error: null });

  const emitMerged = () => {
    const merged: ShebaTechNeedJobRequest[] = [];
    const activeCols: string[] = [];
    bucketMap.forEach((docs, colName) => {
      if (docs.length > 0) {
        activeCols.push(colName);
      }
      merged.push(...docs);
    });
    if (activeCols.length === 0) {
      activeCols.push(customCollection?.trim() || 'job_needed');
    }
    onData(sortByNewest(merged), activeCols);
  };

  const candidates = Array.from(
    new Set(
      [
        customCollection?.trim(),
        ...NEED_A_JOB_CANDIDATE_COLLECTIONS,
      ].filter((c): c is string => Boolean(c))
    )
  );

  (async () => {
    const discoveredCols = new Set<string>(['job_needed', 'jobNeeded', 'need_a_job', 'needAJob']);
    if (customCollection?.trim()) {
      discoveredCols.add(customCollection.trim());
    }

    await Promise.all(
      candidates.map(async (colName) => {
        try {
          const probeSnap = await getDocs(query(collection(db, colName), limit(1)));
          if (!probeSnap.empty) {
            discoveredCols.add(colName);
          }
        } catch {
          // Ignore collections not readable or non-existent during discovery
        }
      })
    );

    if (cancelled) return;

    const colList = Array.from(discoveredCols);
    colList.forEach((colName) => {
      const q = query(collection(db, colName), limit(300));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const rows = snap.docs.map((d) =>
            normalizeNeedJobRequest(d.id, colName, (d.data() || {}) as Record<string, unknown>)
          );
          bucketMap.set(colName, rows);
          resolvedCols.add(colName);
          errorCols.delete(colName);
          emitMerged();
          onStateChange?.({ loading: false, error: null });
        },
        (err) => {
          const msg = err instanceof Error ? err.message : String(err);
          console.warn(`Need a Job listener warning for "${colName}":`, err);
          errorCols.set(colName, msg);
          if (resolvedCols.size === 0 && errorCols.size >= colList.length) {
            onStateChange?.({ loading: false, error: msg });
          }
        }
      );
      unsubs.push(unsub);
    });
  })();

  return () => {
    cancelled = true;
    unsubs.forEach((u) => u());
  };
}

export async function updateNeedJobRequest(
  id: string,
  patch: Partial<ShebaTechNeedJobRequest>,
  collectionName = 'need_a_job'
): Promise<void> {
  const targetCol = collectionName.trim() || 'need_a_job';
  const path = `${targetCol}/${id}`;
  const ref = doc(db, targetCol, id);
  const { collectionName: _colIgnore, rawData: _rawIgnore, id: _idIgnore, ...rest } = patch;
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  for (const [k, v] of Object.entries(rest)) {
    if (v !== undefined) {
      cleanPatch[k] = v;
    }
  }

  try {
    await updateDoc(ref, cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteNeedJobRequest(
  id: string,
  collectionName = 'need_a_job'
): Promise<void> {
  const targetCol = collectionName.trim() || 'need_a_job';
  const path = `${targetCol}/${id}`;
  try {
    await deleteDoc(doc(db, targetCol, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
