import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type UserCredential,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, import.meta.env.VITE_FIRESTORE_DATABASE_ID);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

const mobileUserAgent = /Android|iPhone|iPad|iPod|IEMobile|Windows Phone|Mobile/i;
const inAppUserAgent =
  /Instagram|FBAN|FBAV|FB_IAB|Line\/|TikTok|BytedanceWebview|WhatsApp|Telegram|TgWebView|Twitter|Snapchat|Pinterest|LinkedInApp|MicroMessenger|;\s*wv\)/i;
const redirectFallbackCodes = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
]);

let redirectResultPromise: Promise<UserCredential | null> | undefined;

export function isMobileOrEmbeddedBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const userAgent = navigator.userAgent || '';
  const isIPadDesktopMode =
    /Macintosh/i.test(userAgent) && navigator.maxTouchPoints > 1;
  const isIOSWebView =
    /iP(ad|hone|od).*AppleWebKit(?!.*Safari)/i.test(userAgent);

  return (
    mobileUserAgent.test(userAgent) ||
    inAppUserAgent.test(userAgent) ||
    isIPadDesktopMode ||
    isIOSWebView
  );
}

function getAuthErrorCode(error: unknown): string | undefined {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
  ) {
    return error.code;
  }
  return undefined;
}

export function getGoogleSignInErrorMessage(error: unknown): string {
  switch (getAuthErrorCode(error)) {
    case 'auth/unauthorized-domain':
      return 'This site is not authorized for Google sign-in. Check the Firebase Authentication authorized domains.';
    case 'auth/popup-closed-by-user':
      return 'The sign-in window was closed before sign-in finished. Please try again.';
    case 'auth/cancelled-popup-request':
      return 'A sign-in request is already in progress. Please wait a moment and try again.';
    case 'auth/popup-blocked':
    case 'auth/operation-not-supported-in-this-environment':
      return 'This browser could not complete Google sign-in. Open this site in Safari or Chrome and try again.';
    case 'auth/network-request-failed':
      return 'A network error interrupted sign-in. Check your connection and try again.';
    case 'auth/too-many-requests':
      return 'There have been too many sign-in attempts. Please wait a moment and try again.';
    case 'auth/web-storage-unsupported':
      return 'This browser is blocking the storage needed for sign-in. Open the site in a regular browser and allow site storage.';
    default:
      return 'Google sign-in could not be completed. Please try again.';
  }
}

export function getGoogleRedirectResultSafely(): Promise<UserCredential | null> {
  if (!redirectResultPromise) {
    redirectResultPromise = Promise.resolve().then(() => getRedirectResult(auth));
  }
  return redirectResultPromise;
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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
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

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration. Firestore client is offline.');
    }
  }
}

testConnection();

export function signInWithGoogle(): Promise<void> {
  if (isMobileOrEmbeddedBrowser()) {
    return signInWithRedirect(auth, googleProvider);
  }

  let popupResult: Promise<UserCredential>;
  try {
    popupResult = signInWithPopup(auth, googleProvider);
  } catch (error) {
    if (redirectFallbackCodes.has(getAuthErrorCode(error) || '')) {
      return signInWithRedirect(auth, googleProvider);
    }
    return Promise.reject(error);
  }

  return popupResult.then(() => undefined).catch((error: unknown) => {
    if (redirectFallbackCodes.has(getAuthErrorCode(error) || '')) {
      return signInWithRedirect(auth, googleProvider);
    }
    throw error;
  });
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}
