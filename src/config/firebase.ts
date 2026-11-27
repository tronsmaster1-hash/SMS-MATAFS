import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, Firestore, getDocFromServer, getFirestore } from 'firebase/firestore';
import appletFirebaseConfig from '../../firebase-applet-config.json';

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

export interface FirebaseStatus {
  isConfigured: boolean;
  source: 'env' | 'applet-config' | 'unconfigured';
  projectId: string;
  databaseId: string;
  authDomain: string;
  errorMessage?: string;
}

const envConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '',
  databaseId: import.meta.env.VITE_FIREBASE_DATABASE_ID?.trim() || '',
};

const hasCompleteEnvConfig = Boolean(
  envConfig.apiKey && envConfig.authDomain && envConfig.projectId && envConfig.appId
);

const hasAppletConfig = Boolean(
  appletFirebaseConfig?.apiKey &&
    appletFirebaseConfig?.authDomain &&
    appletFirebaseConfig?.projectId &&
    appletFirebaseConfig?.appId &&
    appletFirebaseConfig.projectId !== 'remixed-project-id'
);

const resolvedConfig = hasCompleteEnvConfig
  ? {
      apiKey: envConfig.apiKey,
      authDomain: envConfig.authDomain,
      projectId: envConfig.projectId,
      storageBucket: envConfig.storageBucket || undefined,
      messagingSenderId: envConfig.messagingSenderId || undefined,
      appId: envConfig.appId,
      databaseId: envConfig.databaseId || appletFirebaseConfig.firestoreDatabaseId || '(default)',
    }
  : hasAppletConfig
    ? {
        apiKey: appletFirebaseConfig.apiKey,
        authDomain: appletFirebaseConfig.authDomain,
        projectId: appletFirebaseConfig.projectId,
        storageBucket: appletFirebaseConfig.storageBucket,
        messagingSenderId: appletFirebaseConfig.messagingSenderId,
        appId: appletFirebaseConfig.appId,
        databaseId: appletFirebaseConfig.firestoreDatabaseId || '(default)',
      }
    : null;

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let googleProvider: GoogleAuthProvider | null = null;

export const firebaseStatus: FirebaseStatus = resolvedConfig
  ? {
      isConfigured: true,
      source: hasCompleteEnvConfig ? 'env' : 'applet-config',
      projectId: resolvedConfig.projectId,
      databaseId: resolvedConfig.databaseId,
      authDomain: resolvedConfig.authDomain,
    }
  : {
      isConfigured: false,
      source: 'unconfigured',
      projectId: envConfig.projectId || 'not-configured',
      databaseId: 'not-configured',
      authDomain: '',
      errorMessage: 'Firebase configuration missing; running in local institutional fallback mode.',
    };

if (resolvedConfig) {
  try {
    app = getApps().length > 0 ? getApps()[0] : initializeApp(resolvedConfig);
    auth = getAuth(app);
    db =
      resolvedConfig.databaseId && resolvedConfig.databaseId !== '(default)'
        ? getFirestore(app, resolvedConfig.databaseId)
        : getFirestore(app);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });
  } catch (err) {
    firebaseStatus.isConfigured = false;
    firebaseStatus.errorMessage = err instanceof Error ? err.message : String(err);
    app = null;
    auth = null;
    db = null;
    googleProvider = null;
  }
}

export { app, auth, db, googleProvider };

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid ?? null,
      email: auth?.currentUser?.email ?? null,
      emailVerified: auth?.currentUser?.emailVerified ?? null,
      isAnonymous: auth?.currentUser?.isAnonymous ?? null,
      tenantId: auth?.currentUser?.tenantId ?? null,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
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

export async function testConnection(): Promise<boolean> {
  if (!db) return false;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (Firestore client is offline).');
      return false;
    }
    // Permission error on non-existent test doc still confirms server reachability
    return true;
  }
}

void testConnection();
