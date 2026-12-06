import {
  collection,
  getDocs,
  limit,
  query,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  setDoc,
  serverTimestamp,
  Firestore,
} from 'firebase/firestore';
import { ref, get, onValue, push, set, update } from 'firebase/database';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import {
  db,
  defaultDb,
  getRtdbInstance,
  storage,
  auth,
  FIREBASE_PROJECT_INFO,
  handleFirestoreError,
  OperationType,
} from './client';
import {
  CollectionBindings,
  DatabaseSourceType,
  DiscoveredSource,
  DiscoveryRole,
  HisabRecord,
  JobNormalizedStatus,
  JobRecord,
  WorkerRecord,
} from '../types/ops';

const BINDINGS_STORAGE_KEY = 'fieldpulse_collection_bindings_v1';

export const CANDIDATE_COLLECTIONS: Record<Exclude<DiscoveryRole, 'unassigned'>, string[]> = {
  workers: [
    'users',
    'user',
    'workers',
    'worker',
    'technicians',
    'technician',
    'employees',
    'staff',
    'members',
    'profiles',
    'drivers',
    'field_workers',
    'repairo_users',
    'agents',
  ],
  locations: [
    'locations',
    'location',
    'location_pings',
    'live_locations',
    'gps',
    'tracking',
    'track',
    'worker_locations',
    'pings',
    'presence',
    'live_tracking',
  ],
  jobs: [
    'jobs',
    'job',
    'tasks',
    'work_orders',
    'orders',
    'order',
    'service_requests',
    'repairs',
    'repair',
    'tickets',
    'assignments',
    'bookings',
    'booking',
    'posts',
    'job_posts',
    'repairo_jobs',
  ],
  hisab: [
    'hisab',
    'hisab_book',
    'hisab_entries',
    'ledger',
    'transactions',
    'expenses',
    'income',
    'payments',
    'accounts',
    'finances',
    'cashbook',
    'wallet',
  ],
};

export function loadBindings(): CollectionBindings {
  try {
    const raw = localStorage.getItem(BINDINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CollectionBindings>;
      return {
        workers: parsed.workers ?? [],
        locations: parsed.locations ?? [],
        jobs: parsed.jobs ?? [],
        hisab: parsed.hisab ?? [],
        customPaths: parsed.customPaths ?? [],
        scanDefaultFirestore: parsed.scanDefaultFirestore ?? true,
        scanRtdb: parsed.scanRtdb ?? true,
        rtdbUrl: parsed.rtdbUrl ?? FIREBASE_PROJECT_INFO.defaultRtdbUrl,
      };
    }
  } catch {
    // ignore storage parse failure
  }
  return {
    workers: [],
    locations: [],
    jobs: [],
    hisab: [],
    customPaths: [],
    scanDefaultFirestore: true,
    scanRtdb: true,
    rtdbUrl: FIREBASE_PROJECT_INFO.defaultRtdbUrl,
  };
}

export function saveBindings(bindings: CollectionBindings) {
  try {
    localStorage.setItem(BINDINGS_STORAGE_KEY, JSON.stringify(bindings));
  } catch {
    // ignore storage quota errors
  }
}

function getFirestoreBySource(sourceDb: DatabaseSourceType): Firestore {
  return sourceDb === 'firestore-default' ? defaultDb : db;
}

export function parseTimestampMs(val: unknown): number | null {
  if (val == null) return null;
  if (typeof val === 'number') {
    return val < 1e12 ? val * 1000 : val;
  }
  if (typeof val === 'string') {
    const num = Number(val);
    if (!Number.isNaN(num) && val.trim() !== '') {
      return num < 1e12 ? num * 1000 : num;
    }
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (typeof val === 'object') {
    const obj = val as { toMillis?: () => number; seconds?: number; _seconds?: number };
    if (typeof obj.toMillis === 'function') return obj.toMillis();
    if (typeof obj.seconds === 'number') return obj.seconds * 1000;
    if (typeof obj._seconds === 'number') return obj._seconds * 1000;
  }
  return null;
}

export function extractCoords(raw: Record<string, unknown>): { lat: number | null; lng: number | null } {
  const tryNum = (v: unknown): number | null => {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '') {
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    }
    return null;
  };

  const tryObj = (obj: unknown): { lat: number | null; lng: number | null } => {
    if (!obj || typeof obj !== 'object') return { lat: null, lng: null };
    const rec = obj as Record<string, unknown>;
    const lat =
      tryNum(rec.lat) ??
      tryNum(rec.latitude) ??
      tryNum(rec._latitude) ??
      tryNum(rec.Lat) ??
      tryNum(rec.y);
    const lng =
      tryNum(rec.lng) ??
      tryNum(rec.lon) ??
      tryNum(rec.long) ??
      tryNum(rec.longitude) ??
      tryNum(rec._longitude) ??
      tryNum(rec.Lng) ??
      tryNum(rec.x);
    if (lat !== null && lng !== null && (Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) {
      return { lat, lng };
    }
    return { lat: null, lng: null };
  };

  const tryStrPair = (val: unknown): { lat: number | null; lng: number | null } => {
    if (typeof val !== 'string') return { lat: null, lng: null };
    const parts = val.split(',').map((s) => Number(s.trim()));
    if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      if (Math.abs(parts[0]) <= 90 && Math.abs(parts[1]) <= 180) {
        return { lat: parts[0], lng: parts[1] };
      }
    }
    return { lat: null, lng: null };
  };

  const direct = tryObj(raw);
  if (direct.lat !== null && direct.lng !== null) return direct;

  const nestedKeys = [
    'location',
    'currentLocation',
    'userLocation',
    'workerLocation',
    'lastKnownLocation',
    'coords',
    'coordinates',
    'geo',
    'geoPoint',
    'geopoint',
    'point',
    'position',
    'gps',
    'lastLocation',
    'liveLocation',
    'latLng',
  ];
  for (const key of nestedKeys) {
    if (raw[key]) {
      const nested = tryObj(raw[key]);
      if (nested.lat !== null && nested.lng !== null) return nested;
      const fromStr = tryStrPair(raw[key]);
      if (fromStr.lat !== null && fromStr.lng !== null) return fromStr;
    }
  }
  return { lat: null, lng: null };
}

function pickStr(raw: Record<string, unknown>, keys: string[], fallback = ''): string {
  for (const k of keys) {
    const v = raw[k];
    if (typeof v === 'string' && v.trim() !== '') return v.trim();
  }
  return fallback;
}

function pickBoolActive(raw: Record<string, unknown>, lastSeenMs: number | null): boolean {
  const boolKeys = ['isActive', 'active', 'isOnline', 'online', 'isAvailable', 'available', 'trackingEnabled', 'status_active', 'online_status'];
  for (const k of boolKeys) {
    const val = raw[k];
    if (typeof val === 'boolean') return val;
    if (typeof val === 'string') {
      const lower = val.toLowerCase();
      if (['true', '1', 'active', 'online', 'yes', 'available'].includes(lower)) return true;
      if (['false', '0', 'inactive', 'offline', 'no', 'unavailable'].includes(lower)) return false;
    }
  }
  const statusStr = pickStr(raw, ['status', 'state', 'availability', 'presence', 'role_status']).toLowerCase();
  if (['active', 'online', 'available', 'working', 'busy', 'on_duty', 'live', 'true', '1'].includes(statusStr)) {
    return true;
  }
  if (['inactive', 'offline', 'unavailable', 'off_duty', 'disabled', 'idle', 'false', '0'].includes(statusStr)) {
    return false;
  }
  // Default to true if worker has valid coordinates or recent ping
  const hasCoords = extractCoords(raw).lat !== null;
  if (hasCoords) return true;
  if (lastSeenMs && Date.now() - lastSeenMs < 12 * 60 * 60 * 1000) {
    return true;
  }
  return false;
}

export function classifySchema(path: string, sampleKeys: string[]): DiscoveryRole {
  const lowerPath = path.toLowerCase();
  const keys = new Set(sampleKeys.map((k) => k.toLowerCase()));

  if (CANDIDATE_COLLECTIONS.hisab.some((c) => lowerPath.includes(c))) return 'hisab';
  if (CANDIDATE_COLLECTIONS.locations.some((c) => lowerPath.includes(c))) return 'locations';
  if (CANDIDATE_COLLECTIONS.jobs.some((c) => lowerPath.includes(c))) return 'jobs';
  if (CANDIDATE_COLLECTIONS.workers.some((c) => lowerPath.includes(c))) return 'workers';

  // Heuristic by field names
  if (keys.has('assignedto') || keys.has('postedby') || keys.has('jobtitle') || keys.has('customername') || keys.has('workerid')) {
    return 'jobs';
  }
  if (keys.has('amount') && (keys.has('type') || keys.has('debit') || keys.has('credit') || keys.has('expense'))) {
    return 'hisab';
  }
  if ((keys.has('lat') || keys.has('latitude')) && !keys.has('email') && !keys.has('title')) {
    return 'locations';
  }
  if (keys.has('email') || keys.has('phone') || keys.has('photourl') || keys.has('fullname') || keys.has('displayname')) {
    return 'workers';
  }
  return 'unassigned';
}

export function normalizeWorker(
  id: string,
  raw: Record<string, unknown>,
  sourceDb: DatabaseSourceType,
  sourcePath: string
): WorkerRecord {
  const name = pickStr(raw, ['name', 'fullName', 'displayName', 'userName', 'workerName', 'technicianName', 'title', 'email'], `Worker ${id.slice(0, 6)}`);
  const email = pickStr(raw, ['email', 'userEmail', 'mail']);
  const phone = pickStr(raw, ['phone', 'phoneNumber', 'mobile', 'contact', 'tel']);
  const role = pickStr(raw, ['role', 'specialty', 'skill', 'category', 'designation', 'department'], 'Field Technician');
  const photoUrl = pickStr(raw, ['photoUrl', 'photoURL', 'avatar', 'avatarUrl', 'profileImage', 'profilePic', 'image', 'imageUrl', 'picture']);
  const lastSeenMs =
    parseTimestampMs(raw.lastSeen) ??
    parseTimestampMs(raw.lastPing) ??
    parseTimestampMs(raw.updatedAt) ??
    parseTimestampMs(raw.timestamp) ??
    parseTimestampMs(raw.lastActive);
  const { lat, lng } = extractCoords(raw);
  const isActive = pickBoolActive(raw, lastSeenMs);
  const statusLabel = pickStr(raw, ['status', 'state', 'availability'], isActive ? 'Active' : 'Inactive');

  return {
    id,
    name,
    email: email || undefined,
    phone: phone || undefined,
    role,
    photoUrl: photoUrl || undefined,
    isActive,
    statusLabel,
    lat,
    lng,
    lastSeenMs,
    sourceDb,
    sourcePath,
    raw,
  };
}

export function normalizeJobStatus(rawStatus: string): JobNormalizedStatus {
  const s = rawStatus.toLowerCase().trim();
  if (['completed', 'done', 'finished', 'complete', 'closed', 'resolved', 'paid'].includes(s)) {
    return 'completed';
  }
  if (['in_progress', 'in-progress', 'ongoing', 'active', 'working', 'assigned', 'accepted', 'started', 'en_route'].includes(s)) {
    return 'in_progress';
  }
  if (['cancelled', 'canceled', 'rejected', 'failed'].includes(s)) {
    return 'cancelled';
  }
  return 'pending';
}

export function normalizeJob(
  id: string,
  raw: Record<string, unknown>,
  sourceDb: DatabaseSourceType,
  sourcePath: string
): JobRecord {
  const title = pickStr(raw, ['title', 'jobTitle', 'serviceName', 'subject', 'issue', 'taskName', 'name', 'category'], `Job #${id.slice(0, 6)}`);
  const description = pickStr(raw, ['description', 'details', 'notes', 'note', 'instructions', 'problem']);
  const customerName = pickStr(raw, ['customerName', 'clientName', 'customer', 'client', 'requesterName'], 'Walk-in / Client');
  const address = pickStr(raw, ['address', 'locationName', 'area', 'place', 'street', 'destination'], '');
  const rawStatus = pickStr(raw, ['status', 'jobStatus', 'state'], 'pending');
  const status = normalizeJobStatus(rawStatus);
  const assignedToId = pickStr(raw, ['assignedTo', 'assignedToId', 'assigneeId', 'workerId', 'technicianId', 'driverId', 'assignedWorkerId']);
  const assignedToName = pickStr(raw, ['assignedToName', 'assigneeName', 'workerName', 'technicianName', 'driverName']);
  const postedById = pickStr(raw, ['postedById', 'postedBy', 'createdById', 'createdBy', 'authorId', 'ownerId', 'uid', 'userId']);
  const postedByName = pickStr(
    raw,
    ['postedByName', 'createdByName', 'posterName', 'authorName', 'ownerName', 'creatorName', 'postedBy', 'createdBy', 'adminName', 'userName'],
    postedById ? `User ${postedById.slice(0, 6)}` : 'Dispatch Admin'
  );
  const amountVal = Number(raw.amount ?? raw.price ?? raw.fee ?? raw.cost ?? raw.budget ?? raw.total ?? raw.payment ?? 0);
  const amount = Number.isFinite(amountVal) ? amountVal : 0;
  const { lat, lng } = extractCoords(raw);
  const createdAtMs = parseTimestampMs(raw.createdAt) ?? parseTimestampMs(raw.postedAt) ?? parseTimestampMs(raw.timestamp) ?? parseTimestampMs(raw.date);
  const updatedAtMs = parseTimestampMs(raw.updatedAt) ?? createdAtMs;

  return {
    id,
    title,
    description,
    customerName,
    address,
    status,
    rawStatus,
    assignedToId,
    assignedToName,
    postedById,
    postedByName,
    amount,
    lat,
    lng,
    createdAtMs,
    updatedAtMs,
    sourceDb,
    sourcePath,
    raw,
  };
}

export function normalizeHisab(
  id: string,
  raw: Record<string, unknown>,
  sourceDb: DatabaseSourceType,
  sourcePath: string
): HisabRecord {
  const title = pickStr(raw, ['title', 'particulars', 'description', 'note', 'remark', 'category', 'item'], `Entry #${id.slice(0, 6)}`);
  const rawAmount = Number(raw.amount ?? raw.value ?? raw.price ?? raw.cost ?? raw.total ?? raw.debit ?? raw.credit ?? 0);
  const rawType = pickStr(raw, ['type', 'entryType', 'transactionType', 'kind', 'flow']).toLowerCase();
  const isExpense =
    rawType === 'expense' ||
    rawType === 'debit' ||
    rawType === 'out' ||
    rawType === 'spent' ||
    rawType === 'cost' ||
    (raw.debit !== undefined && Number(raw.debit) > 0) ||
    rawAmount < 0;
  const amount = Math.abs(Number.isFinite(rawAmount) ? rawAmount : 0);
  const workerId = pickStr(raw, ['workerId', 'userId', 'memberId', 'uid', 'technicianId']);
  const workerName = pickStr(raw, ['workerName', 'userName', 'memberName', 'person', 'paidBy', 'receivedBy', 'createdByName'], 'Team Account');
  const note = pickStr(raw, ['note', 'remark', 'details', 'description']);
  const createdAtMs = parseTimestampMs(raw.date) ?? parseTimestampMs(raw.createdAt) ?? parseTimestampMs(raw.timestamp) ?? parseTimestampMs(raw.updatedAt);

  return {
    id,
    title,
    type: isExpense ? 'expense' : 'income',
    amount,
    workerId,
    workerName,
    note,
    createdAtMs,
    sourceDb,
    sourcePath,
    raw,
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function discoverAllSources(
  bindings: CollectionBindings,
  onProgress?: (sources: DiscoveredSource[]) => void
): Promise<DiscoveredSource[]> {
  const discovered: DiscoveredSource[] = [];
  const allCandidates = Array.from(
    new Set([
      ...CANDIDATE_COLLECTIONS.workers,
      ...CANDIDATE_COLLECTIONS.locations,
      ...CANDIDATE_COLLECTIONS.jobs,
      ...CANDIDATE_COLLECTIONS.hisab,
    ])
  );

  const probeFirestore = async (sourceDb: DatabaseSourceType, path: string, forcedRole?: DiscoveryRole) => {
    const cleanPath = path.replace(/^\/+|\/+$/g, '');
    if (!cleanPath) return;
    const key = `${sourceDb}:${cleanPath}`;
    if (discovered.some((d) => d.key === key)) return;

    const targetDb = getFirestoreBySource(sourceDb);
    try {
      const snap = await withTimeout(
        getDocs(query(collection(targetDb, cleanPath), limit(15))),
        sourceDb === 'firestore-primary' ? 6000 : 3500,
        `${sourceDb}:${cleanPath}`
      );
      if (!snap.empty) {
        const sampleFields = Array.from(
          new Set(snap.docs.flatMap((d) => Object.keys(d.data() || {})))
        ).slice(0, 12);
        const detectedRole = classifySchema(cleanPath, sampleFields);
        discovered.push({
          key,
          sourceDb,
          path: cleanPath,
          count: snap.size,
          sampleFields,
          detectedRole,
          assignedRole: forcedRole ?? detectedRole,
          status: 'synced',
        });
      } else if (forcedRole) {
        discovered.push({
          key,
          sourceDb,
          path: cleanPath,
          count: 0,
          sampleFields: [],
          detectedRole: forcedRole,
          assignedRole: forcedRole,
          status: 'empty',
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (forcedRole || msg.toLowerCase().includes('permission')) {
        discovered.push({
          key,
          sourceDb,
          path: cleanPath,
          count: 0,
          sampleFields: [],
          detectedRole: forcedRole ?? classifySchema(cleanPath, []),
          assignedRole: forcedRole ?? classifySchema(cleanPath, []),
          status: msg.toLowerCase().includes('permission') ? 'permission_denied' : 'error',
          errorMessage: msg,
        });
      }
    }
  };

  // Probe custom paths first so their explicit role overrides
  await Promise.all(
    bindings.customPaths.map((cp) => probeFirestore(cp.sourceDb, cp.path, cp.role))
  );
  onProgress?.([...discovered]);

  // Probe primary Firestore database (ai-studio-android-repairo-...)
  await Promise.all(allCandidates.map((col) => probeFirestore('firestore-primary', col)));
  onProgress?.([...discovered]);

  // Probe (default) Firestore database and RTDB in parallel with strict timeouts
  const secondaryTasks: Array<Promise<void>> = [];

  if (bindings.scanDefaultFirestore) {
    secondaryTasks.push(
      Promise.all(allCandidates.map((col) => probeFirestore('firestore-default', col))).then(() => {
        onProgress?.([...discovered]);
      })
    );
  }

  if (bindings.scanRtdb) {
    secondaryTasks.push(
      (async () => {
        try {
          const rtdbInstance = getRtdbInstance(bindings.rtdbUrl);
          const rootSnap = await withTimeout(get(ref(rtdbInstance, '/')), 3500, 'RTDB root scan');
          if (rootSnap.exists()) {
            const val = rootSnap.val();
            if (val && typeof val === 'object') {
              Object.entries(val as Record<string, unknown>).forEach(([nodeKey, nodeVal]) => {
                if (nodeVal && typeof nodeVal === 'object') {
                  const entries = Object.values(nodeVal as Record<string, unknown>);
                  const firstObj = entries.find((e) => e && typeof e === 'object') as Record<string, unknown> | undefined;
                  const sampleFields = firstObj ? Object.keys(firstObj).slice(0, 12) : [];
                  const detectedRole = classifySchema(nodeKey, sampleFields);
                  const customOverride = bindings.customPaths.find(
                    (cp) => cp.sourceDb === 'rtdb' && cp.path === nodeKey
                  );
                  discovered.push({
                    key: `rtdb:${nodeKey}`,
                    sourceDb: 'rtdb',
                    path: nodeKey,
                    count: entries.length,
                    sampleFields,
                    detectedRole,
                    assignedRole: customOverride?.role ?? detectedRole,
                    status: 'synced',
                  });
                }
              });
            }
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.toLowerCase().includes('permission')) {
            discovered.push({
              key: 'rtdb:/',
              sourceDb: 'rtdb',
              path: '/',
              count: 0,
              sampleFields: [],
              detectedRole: 'unassigned',
              assignedRole: 'unassigned',
              status: 'permission_denied',
              errorMessage: msg,
            });
          }
        }
        onProgress?.([...discovered]);
      })()
    );
  }

  await Promise.all(secondaryTasks);
  return discovered;
}

export function subscribeDiscoveredSource(
  source: DiscoveredSource,
  rtdbUrl: string,
  onData: (rows: Array<{ id: string; raw: Record<string, unknown> }>) => void,
  onError: (err: unknown) => void
): () => void {
  if (source.sourceDb === 'rtdb') {
    const rtdbInstance = getRtdbInstance(rtdbUrl);
    const nodeRef = ref(rtdbInstance, source.path);
    const unsub = onValue(
      nodeRef,
      (snap) => {
        if (!snap.exists()) {
          onData([]);
          return;
        }
        const val = snap.val();
        if (val && typeof val === 'object') {
          const rows = Object.entries(val as Record<string, unknown>)
            .filter(([, v]) => v && typeof v === 'object')
            .map(([id, v]) => ({ id, raw: v as Record<string, unknown> }));
          onData(rows);
        } else {
          onData([]);
        }
      },
      (error) => onError(error)
    );
    return () => unsub();
  }

  const targetDb = getFirestoreBySource(source.sourceDb);
  const colRef = collection(targetDb, source.path);
  return onSnapshot(
    colRef,
    (snap) => {
      const rows = snap.docs.map((d) => ({
        id: d.id,
        raw: d.data() as Record<string, unknown>,
      }));
      onData(rows);
    },
    (error) => {
      onError(error);
    }
  );
}

export async function assignJobToWorker(params: {
  mode: 'new' | 'existing';
  existingJob?: JobRecord;
  worker: WorkerRecord;
  title?: string;
  description?: string;
  customerName?: string;
  address?: string;
  amount?: number;
  targetJobsSource?: DiscoveredSource;
  rtdbUrl?: string;
}): Promise<void> {
  const targetDb = params.targetJobsSource
    ? getFirestoreBySource(params.targetJobsSource.sourceDb)
    : db;
  const targetPath = params.targetJobsSource?.path || 'jobs';
  const posterName = auth.currentUser?.displayName || auth.currentUser?.email || 'Dispatch Ops';
  const posterId = auth.currentUser?.uid || 'web-dispatch';

  const assignmentFields = {
    status: 'assigned',
    jobStatus: 'assigned',
    assignedTo: params.worker.id,
    assignedToId: params.worker.id,
    assigneeId: params.worker.id,
    workerId: params.worker.id,
    technicianId: params.worker.id,
    assignedToName: params.worker.name,
    assigneeName: params.worker.name,
    workerName: params.worker.name,
    technicianName: params.worker.name,
    updatedAt: serverTimestamp(),
  };

  if (params.mode === 'existing' && params.existingJob) {
    const jobSource = params.existingJob.sourceDb;
    const jobPath = params.existingJob.sourcePath;

    if (jobSource === 'rtdb') {
      const rtdbInstance = getRtdbInstance(params.rtdbUrl);
      await update(ref(rtdbInstance, `${jobPath}/${params.existingJob.id}`), {
        ...assignmentFields,
        updatedAt: Date.now(),
      });
      return;
    }

    const fsDb = getFirestoreBySource(jobSource);
    try {
      await updateDoc(doc(fsDb, jobPath, params.existingJob.id), assignmentFields);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${jobPath}/${params.existingJob.id}`);
    }
    return;
  }

  // Create new job and assign directly to worker
  if (params.targetJobsSource?.sourceDb === 'rtdb') {
    const rtdbInstance = getRtdbInstance(params.rtdbUrl);
    const newRef = push(ref(rtdbInstance, targetPath));
    await set(newRef, {
      title: params.title?.trim() || 'Field Service Assignment',
      description: params.description?.trim() || '',
      customerName: params.customerName?.trim() || 'Client',
      address: params.address?.trim() || '',
      amount: params.amount ?? 0,
      postedBy: posterId,
      postedById: posterId,
      postedByName: posterName,
      createdBy: posterId,
      createdByName: posterName,
      lat: params.worker.lat ?? null,
      lng: params.worker.lng ?? null,
      ...assignmentFields,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    return;
  }

  try {
    await addDoc(collection(targetDb, targetPath), {
      title: params.title?.trim() || 'Field Service Assignment',
      description: params.description?.trim() || '',
      customerName: params.customerName?.trim() || 'Client',
      address: params.address?.trim() || '',
      amount: params.amount ?? 0,
      postedBy: posterId,
      postedById: posterId,
      postedByName: posterName,
      createdBy: posterId,
      createdByName: posterName,
      lat: params.worker.lat ?? null,
      lng: params.worker.lng ?? null,
      ...assignmentFields,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, targetPath);
  }
}

export async function updateJobStatus(
  job: JobRecord,
  newStatus: 'pending' | 'in_progress' | 'completed' | 'cancelled',
  rtdbUrl?: string
): Promise<void> {
  if (job.sourceDb === 'rtdb') {
    const rtdbInstance = getRtdbInstance(rtdbUrl);
    await update(ref(rtdbInstance, `${job.sourcePath}/${job.id}`), {
      status: newStatus,
      jobStatus: newStatus,
      updatedAt: Date.now(),
    });
    return;
  }

  const targetDb = getFirestoreBySource(job.sourceDb);
  try {
    await updateDoc(doc(targetDb, job.sourcePath, job.id), {
      status: newStatus,
      jobStatus: newStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${job.sourcePath}/${job.id}`);
  }
}

export async function addHisabEntry(params: {
  title: string;
  type: 'income' | 'expense';
  amount: number;
  worker?: WorkerRecord;
  note?: string;
  targetHisabSource?: DiscoveredSource;
  rtdbUrl?: string;
}): Promise<void> {
  const targetDb = params.targetHisabSource
    ? getFirestoreBySource(params.targetHisabSource.sourceDb)
    : db;
  const targetPath = params.targetHisabSource?.path || 'hisab';

  const payload = {
    title: params.title.trim(),
    type: params.type,
    amount: Math.abs(params.amount),
    workerId: params.worker?.id || '',
    workerName: params.worker?.name || 'Team Account',
    note: params.note?.trim() || '',
    createdBy: auth.currentUser?.uid || 'web-dispatch',
    createdByName: auth.currentUser?.displayName || auth.currentUser?.email || 'Dispatch Ops',
  };

  if (params.targetHisabSource?.sourceDb === 'rtdb') {
    const rtdbInstance = getRtdbInstance(params.rtdbUrl);
    const newRef = push(ref(rtdbInstance, targetPath));
    await set(newRef, { ...payload, createdAt: Date.now() });
    return;
  }

  try {
    await addDoc(collection(targetDb, targetPath), {
      ...payload,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, targetPath);
  }
}

async function compressImageToBlob(file: File, maxDim = 480): Promise<{ blob: Blob; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        canvas.toBlob(
          (blob) => {
            if (!blob) return reject(new Error('Compression failed'));
            resolve({ blob, dataUrl });
          },
          'image/jpeg',
          0.82
        );
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export async function uploadWorkerAvatar(
  worker: WorkerRecord,
  file: File,
  rtdbUrl?: string
): Promise<string> {
  const { blob, dataUrl } = await compressImageToBlob(file, 480);
  let finalUrl = dataUrl;

  try {
    const path = `avatars/${worker.id}_${Date.now()}.jpg`;
    const fileRef = storageRef(storage, path);
    await uploadBytes(fileRef, blob, { contentType: 'image/jpeg' });
    finalUrl = await getDownloadURL(fileRef);
  } catch {
    // Fallback to compact JPEG data URL if existing Storage bucket rules block browser upload
    finalUrl = dataUrl;
  }

  if (worker.sourceDb === 'rtdb') {
    const rtdbInstance = getRtdbInstance(rtdbUrl);
    await update(ref(rtdbInstance, `${worker.sourcePath}/${worker.id}`), {
      photoUrl: finalUrl,
      photoURL: finalUrl,
      avatar: finalUrl,
      updatedAt: Date.now(),
    });
    return finalUrl;
  }

  const targetDb = getFirestoreBySource(worker.sourceDb);
  try {
    await setDoc(
      doc(targetDb, worker.sourcePath, worker.id),
      {
        photoUrl: finalUrl,
        photoURL: finalUrl,
        avatar: finalUrl,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${worker.sourcePath}/${worker.id}`);
  }
  return finalUrl;
}
