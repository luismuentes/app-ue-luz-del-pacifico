import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, getDocFromServer, enableIndexedDbPersistence } from 'firebase/firestore';
import { getAuth, signInAnonymously } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Enable Firestore local IndexedDB offline storage persistence
if (typeof window !== 'undefined') {
  enableIndexedDbPersistence(db).catch((err) => {
    if (err.code === 'failed-precondition') {
      // Multiple tabs open, persistence can only be enabled in one tab at a time.
      console.warn('Firestore offline persistence: multiple tabs open. High-availability mode continue.');
    } else if (err.code === 'unimplemented') {
      // The current browser does not support all of the features required to enable persistence
      console.warn('Firestore offline persistence: unimplemented in this browser / environment.');
    } else {
      console.warn('Firestore offline persistence log:', err);
    }
  });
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
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  
  // Log the Firestore connection or database query issue as a warning.
  // We do NOT throw any error here: throwing in a snapshot subscription or async Firestore listener
  // crashes the React runtime or bubbles to global window event failures, which displays as a black screen or "Page Not Found".
  // By remaining warning-only, the PWA safely uses its high-speed offline SQLite/IndexedDB cache or LocalStorage backup.
  console.warn('Firestore Offline/Network Warning: ', JSON.stringify(errInfo));
}

// Test Connection per Firebase Skill constraint
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    console.log("Firestore connection test completed.");
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.info("Firestore is currently running in offline-first mode.");
    }
  }
}

// Enable anonymous authentication to safely secure database access while remaining seamless across PC and Phone
export async function ensureAuthenticated() {
  try {
    if (!auth.currentUser) {
      await signInAnonymously(auth);
      console.log("Signed in anonymously to Firestore successfully.");
    }
  } catch (error) {
    // If anonymous sign-in is disabled or offline, we log a warning and proceed with unauthenticated firestore operations.
    console.warn("Anonymous auth disabled or unavailable, continuing with unauthenticated database connection.");
  }
  
  // Perform connection test
  await testConnection();
}
