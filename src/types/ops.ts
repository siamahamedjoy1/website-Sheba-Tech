export type Language = 'bn' | 'en';

export type DiscoveryRole = 'workers' | 'locations' | 'jobs' | 'hisab' | 'unassigned';

export type DatabaseSourceType = 'firestore-primary' | 'firestore-default' | 'rtdb';

export interface WorkerRecord {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  role?: string;
  photoUrl?: string;
  isActive: boolean;
  isLiveNow?: boolean;
  isTrackingActive?: boolean;
  statusLabel: string;
  lat: number | null;
  lng: number | null;
  lastSeenMs: number | null;
  acc?: number;
  bat?: number;
  trackerUid?: string;
  deviceModel?: string;
  totalUploads?: number;
  networkType?: string;
  provider?: string;
  speedMps?: number;
  sourceDb: DatabaseSourceType;
  sourcePath: string;
  raw: Record<string, unknown>;
}

export type JobNormalizedStatus = 'completed' | 'in_progress' | 'pending' | 'cancelled';

export interface JobRecord {
  id: string;
  title: string;
  description: string;
  customerName: string;
  address: string;
  status: JobNormalizedStatus;
  rawStatus: string;
  assignedToId: string;
  assignedToName: string;
  postedById: string;
  postedByName: string;
  amount: number;
  lat: number | null;
  lng: number | null;
  createdAtMs: number | null;
  updatedAtMs: number | null;
  sourceDb: DatabaseSourceType;
  sourcePath: string;
  raw: Record<string, unknown>;
}

export interface HisabRecord {
  id: string;
  title: string;
  type: 'income' | 'expense';
  amount: number;
  workerId: string;
  workerName: string;
  note: string;
  createdAtMs: number | null;
  sourceDb: DatabaseSourceType;
  sourcePath: string;
  raw: Record<string, unknown>;
}

export interface DiscoveredSource {
  key: string;
  sourceDb: DatabaseSourceType;
  path: string;
  count: number;
  sampleFields: string[];
  detectedRole: DiscoveryRole;
  assignedRole: DiscoveryRole;
  status: 'synced' | 'empty' | 'permission_denied' | 'error';
  errorMessage?: string;
}

export interface CollectionBindings {
  workers: string[];
  locations: string[];
  jobs: string[];
  hisab: string[];
  customPaths: Array<{
    sourceDb: DatabaseSourceType;
    path: string;
    role: DiscoveryRole;
  }>;
  scanDefaultFirestore: boolean;
  scanRtdb: boolean;
  rtdbUrl: string;
}
