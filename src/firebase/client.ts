import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut as fbSignOut } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  Firestore,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import { getDatabase, Database } from 'firebase/database';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

export const app =
  getApps().find((a) => a.name === '[DEFAULT]') || initializeApp(firebaseConfig);

const strTechTrackerConfig = {
  apiKey: 'AIzaSyBqGEqHwfvGNqqn2G3IJMJfg2gXkYFIozg',
  authDomain: 'str-tech.firebaseapp.com',
  projectId: 'str-tech',
  storageBucket: 'str-tech.firebasestorage.app',
  messagingSenderId: '80673378409',
  appId: '1:80673378409:android:aaa26cfcf30f0cdc4b92f8',
};

export const trackerApp: FirebaseApp =
  getApps().find((a) => a.name === 'str-tech-tracker') ||
  initializeApp(strTechTrackerConfig, 'str-tech-tracker');

function createResilientFirestore(databaseId?: string, targetApp: FirebaseApp = app): Firestore {
  try {
    return databaseId
      ? initializeFirestore(targetApp, { experimentalAutoDetectLongPolling: true }, databaseId)
      : initializeFirestore(targetApp, { experimentalAutoDetectLongPolling: true });
  } catch {
    return databaseId ? getFirestore(targetApp, databaseId) : getFirestore(targetApp);
  }
}

// Primary existing Firestore database specified by the user
export const db = createResilientFirestore(firebaseConfig.firestoreDatabaseId);

// Secondary (default) Firestore database instance for multi-database auto-discovery
export const defaultDb = createResilientFirestore();

// Dedicated Firestore database for Str Tech Android Live & Fleet Tracker (`str-tech`)
export const trackerDb = createResilientFirestore(undefined, trackerApp);

// Existing Firebase Storage bucket (no new storage created)
export const storage = getStorage(app);

// Auth with Google Sign-In
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const FIREBASE_PROJECT_INFO = {
  projectId: firebaseConfig.projectId,
  firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
  storageBucket: firebaseConfig.storageBucket,
  defaultRtdbUrl: `https://${firebaseConfig.projectId}-default-rtdb.firebaseio.com`,
  trackerProjectId: strTechTrackerConfig.projectId,
};

export function getRtdbInstance(customUrl?: string): Database {
  const url = customUrl?.trim() || FIREBASE_PROJECT_INFO.defaultRtdbUrl;
  return getDatabase(app, url);
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return fbSignOut(auth);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function isFirestoreQuotaExceededError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  const msg = (error instanceof Error ? error.message : String(error || '')).toLowerCase();
  return (
    code.includes('resource-exhausted') ||
    msg.includes('resource_exhausted') ||
    msg.includes('resource-exhausted') ||
    msg.includes('quota limit exceeded') ||
    msg.includes('quota exceeded')
  );
}

export function isFirestoreOfflineError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  const msg = (error instanceof Error ? error.message : String(error || '')).toLowerCase();
  return (
    code === 'unavailable' ||
    msg.includes('client is offline') ||
    msg.includes('network-request-failed') ||
    msg.includes('failed to get document because the client is offline')
  );
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  if (isFirestoreQuotaExceededError(error)) {
    console.error('Firestore Quota Exceeded on', operationType, path, error);
    throw new Error(
      'ডাটাবেজের আজকের ফ্রি দৈনিক রাইট লিমিট (২০,০০০ Write/দিন) শেষ হয়ে গেছে। বাংলাদেশ সময় দুপুর ১–২টার পর কোটা রিসেট হলে আবার নতুন ডাটা সেভ ও আপডেট করা যাবে।'
    );
  }
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<{ ok: boolean; offline: boolean; message?: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true, offline: false };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const offline = msg.includes('the client is offline');
    if (offline) {
      console.error('Please check your Firebase configuration.');
    }
    return { ok: !offline, offline, message: msg };
  }
}
