export interface ShebaTechAdminConfig {
  list: Array<{ uid: string; name: string }>;
}

export type WorkerRole = 'technician' | 'helper';

export interface ShebaTechUser {
  userId: string; // e.g. "u_8801712345678"
  name: string;
  phone: string;
  role: WorkerRole;
  pinHash: string;
  photoUrl?: string;
  phoneVerified: boolean;
  active: boolean;
  baseSalary: number;
  createdAt: any;
  updatedAt: any;
}

export interface ShebaTechLiveLocation {
  userId: string;
  name: string;
  phone: string;
  role: WorkerRole;
  lat: number;
  lng: number;
  acc?: number;
  bat?: number; // 0-100
  ts: any;
  onDuty: boolean;
  trackingEnabled?: boolean;
  trackerUid?: string;
  deviceModel?: string;
  totalUploads?: number;
  networkType?: string;
  provider?: string;
  speedMps?: number;
  altitudeMeters?: number;
  bearingDeg?: number;
  deviceTimeMs?: number;
  sourceSystem?: 'str-tech' | 'primary';
}

export interface StrTechSyncStatus {
  loading: boolean;
  connected: boolean;
  error: string | null;
  lastSyncedAt: number | null;
}

export type JobStatus =
  | 'pending_approval'
  | 'assigned'
  | 'in_progress'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export type ServiceType = 'ac' | 'fridge' | 'other';
export type JobSource = 'admin' | 'worker';

export interface ShebaTechJob {
  id?: string;
  jobId?: string;
  assignedTo: string;
  assignedToName: string;
  createdBy: string;
  createdByName: string;
  source: JobSource;
  toAdminId?: string;
  toAdminName?: string;
  status: JobStatus;
  serviceType: ServiceType;
  customerName: string;
  customerPhone: string;
  address: string;
  googleMapUrl?: string;
  geo?: { lat: number; lng: number };
  scheduledDate: string; // "YYYY-MM-DD"
  note?: string;
  rejectionReason?: string;
  createdAt: any;
  updatedAt: any;
  completedAt?: any;
  completedGeo?: { lat: number; lng: number };
}

export type AccountType = 'expense' | 'income';
export type AccountCategory = 'transport' | 'snacks' | 'material' | 'other';
export type AccountStatus = 'pending' | 'accepted' | 'rejected';

export interface ShebaTechAccount {
  id?: string;
  userId: string;
  userName: string;
  date: string; // "YYYY-MM-DD"
  month: string; // "YYYY-MM"
  time?: string; // e.g. "08:20 PM"
  type: AccountType;
  category: AccountCategory;
  amount: number;
  note?: string;
  status: AccountStatus;
  rejectionReason?: string;
  toAdminId?: string;
  toAdminName?: string;
  createdAt: any;
}

export interface ShebaTechHelperAssignment {
  date: string; // "YYYY-MM-DD" (Doc ID)
  pairs: Record<string, string>; // { [technicianUid]: helperUid }
  names: Record<string, string>; // { [uid]: displayName }
}

export interface ShebaTechSalary {
  id?: string; // `${userId}_${YYYY-MM}`
  userId: string;
  month: string; // "YYYY-MM"
  base: number;
  paid: number;
  due: number; // Math.max(0, base - paid)
}

export interface ShebaTechDuty {
  id?: string; // `${userId}_${YYYY-MM-DD}`
  userId: string;
  date: string; // "YYYY-MM-DD"
  startAt: any;
  endAt?: any;
  updatedAt: any;
}

export interface ShebaTechTrackPoint {
  lat: number;
  lng: number;
  t: number; // epoch ms
  acc?: number;
}

export interface ShebaTechTrackDoc {
  id?: string; // `${userId}_${YYYY-MM-DD}_${HH}`
  userId: string;
  date: string; // "YYYY-MM-DD"
  hour: string; // "00"-"23"
  points: ShebaTechTrackPoint[];
  expireAt?: any;
  updatedAt: any;
}

export type AdminApprovalStatus = 'pending' | 'approved' | 'blocked';

export interface ShebaTechUserAdmin {
  id?: string;
  name: string;
  userNumber: string;
  phone?: string;
  role: 'admin';
  isApproved?: boolean;
  status?: AdminApprovalStatus;
  loginCount: number;
  createdAt?: any;
  lastLoginAt?: any;
  updatedAt?: any;
}

export type ProductRequestStatus = 'pending' | 'accepted' | 'rejected';

export interface ShebaTechProductDetail {
  id?: string;
  collectionName?: string;
  productName: string;
  category?: string;
  brand?: string;
  model?: string;
  productCode?: string;
  quantity: number;
  unit?: string;
  unitPrice?: number;
  amount: number;
  userId: string;
  userName: string;
  customerName?: string;
  jobId?: string;
  address?: string;
  date: string; // "YYYY-MM-DD"
  month: string; // "YYYY-MM"
  year: string; // "YYYY"
  time?: string;
  note?: string;
  imageUrl?: string;
  userPhotoUrl?: string;
  status: ProductRequestStatus;
  rejectionReason?: string;
  acceptedBy?: string;
  acceptedByName?: string;
  createdAt?: any;
  updatedAt?: any;
  acceptedAt?: any;
  rawData?: Record<string, unknown>;
}

export type NeedJobStatus = 'pending' | 'assigned' | 'resolved' | 'dismissed';

export interface ShebaTechNeedJobRequest {
  id?: string;
  collectionName?: string;
  userId: string;
  userName: string;
  userPhone?: string;
  userPhotoUrl?: string;
  role?: string;
  title?: string;
  message?: string;
  locationName?: string;
  lat?: number;
  lng?: number;
  date: string; // "YYYY-MM-DD"
  time?: string;
  status: NeedJobStatus;
  isRead?: boolean;
  assignedJobId?: string;
  handledBy?: string;
  handledByName?: string;
  serialNo?: number;
  createdAt?: any;
  updatedAt?: any;
  rawData?: Record<string, unknown>;
}

