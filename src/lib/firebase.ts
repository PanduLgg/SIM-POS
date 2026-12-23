import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getAuth, Auth } from 'firebase/auth';

// Helper to sanitize env strings (trim whitespace and strip enclosing quotes)
function cleanEnv(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val.trim().replace(/^["']|["']$/g, '').trim();
}

// Read environment variables (VITE_FIREBASE_*)
const envApiKey = cleanEnv(import.meta.env.VITE_FIREBASE_API_KEY);
const envProjectId = cleanEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID);
const envAuthDomain = cleanEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN);
const envStorageBucket = cleanEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET);
const envMessagingSenderId = cleanEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID);
const envAppId = cleanEnv(import.meta.env.VITE_FIREBASE_APP_ID);
const envDatabaseId = cleanEnv(import.meta.env.VITE_FIREBASE_DATABASE_ID);

// Determine if valid environment variables were provided
const isConfiguredFromEnv = Boolean(
  envApiKey &&
  envProjectId &&
  envApiKey.length > 0 &&
  envProjectId.length > 0 &&
  !envApiKey.startsWith('MY_')
);

// Determine active Firebase configuration and target databaseId
const activeApiKey = isConfiguredFromEnv ? envApiKey : '';
const activeProjectId = isConfiguredFromEnv ? envProjectId : '';
const activeAuthDomain = isConfiguredFromEnv
  ? envAuthDomain || `${envProjectId}.firebaseapp.com`
  : '';
const activeStorageBucket = isConfiguredFromEnv
  ? envStorageBucket || `${envProjectId}.firebasestorage.app`
  : '';
const activeMessagingSenderId = isConfiguredFromEnv ? envMessagingSenderId : '';
const activeAppId = isConfiguredFromEnv ? envAppId : '';

// Only use databaseId if explicitly set to a non-default custom database ID
const activeDatabaseId: string | undefined =
  isConfiguredFromEnv &&
  envDatabaseId &&
  envDatabaseId !== '(default)' &&
  envDatabaseId !== 'default'
    ? envDatabaseId
    : undefined;

export const firebaseConfig = {
  apiKey: activeApiKey,
  authDomain: activeAuthDomain,
  projectId: activeProjectId,
  storageBucket: activeStorageBucket,
  messagingSenderId: activeMessagingSenderId,
  appId: activeAppId,
};

// Check if Firebase is properly configured
export const isFirebaseConfigured: boolean = isConfiguredFromEnv;

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;

if (isFirebaseConfigured) {
  try {
    appInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

    // If activeDatabaseId is defined, use it; otherwise connect to '(default)' via getFirestore(appInstance)
    dbInstance = activeDatabaseId
      ? getFirestore(appInstance, activeDatabaseId)
      : getFirestore(appInstance);

    authInstance = getAuth(appInstance);

    // Safe diagnostic log for browser console
    console.info('[Firebase]', {
      projectId: firebaseConfig.projectId,
      databaseId: activeDatabaseId || '(default)',
      source: 'environment_variables',
    });
  } catch (err) {
    console.warn('[Firebase] Initialization error:', err);
    appInstance = null;
    dbInstance = null;
    authInstance = null;
  }
}

export const app = appInstance;
export const db = dbInstance;
export const auth = authInstance;
export { activeDatabaseId };
