import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, getAuth, setPersistence } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyAlciOARSZY1bxc707M5jK3ya6efYmh6Yk',
  authDomain: 'skillplay-1ba46.firebaseapp.com',
  projectId: 'skillplay-1ba46',
  storageBucket: 'skillplay-1ba46.firebasestorage.app',
  messagingSenderId: '37848703795',
  appId: '1:37848703795:web:c7604ef265e6eb040f1446',
  measurementId: 'G-4CW7SK5LW0',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
    });
  } catch {
    return getFirestore(app);
  }
}

export const db: Firestore = createFirestoreInstance();

// Keep users persistently logged in across WebView / Capacitor Android APK restarts
export const authPersistenceReady: Promise<void> = setPersistence(
  auth,
  browserLocalPersistence
).catch((err) => {
  console.warn('Unable to set browserLocalPersistence:', err);
});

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
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function isNetworkOrOfflineError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    msg.includes('network-request-failed') ||
    msg.includes('client is offline') ||
    msg.includes('unavailable') ||
    msg.includes('failed to fetch') ||
    msg.includes('network error')
  );
}

async function delayMs(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function ensureAuthTokenReady(): Promise<boolean> {
  await authPersistenceReady;
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }
  const currentUser = auth.currentUser;
  if (!currentUser) return true;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await currentUser.getIdToken(false);
      return true;
    } catch (err) {
      if (attempt === 0 && isNetworkOrOfflineError(err)) {
        await delayMs(1200);
        continue;
      }
      return false;
    }
  }
  return false;
}

export async function testConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }

  const tokenOk = await ensureAuthTokenReady();
  if (!tokenOk) {
    // Device cannot reach Firebase Auth token endpoint right now; avoid triggering a doomed Firestore offline error.
    return false;
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await getDocFromServer(doc(db, 'app_config', 'connection_test'));
      return true;
    } catch (error) {
      if (attempt === 0 && isNetworkOrOfflineError(error)) {
        await delayMs(1500);
        continue;
      }
      if (isNetworkOrOfflineError(error)) {
        console.warn('Firestore temporarily unreachable (network/offline). Will reconnect automatically.');
      }
      return false;
    }
  }
  return false;
}

/**
 * Compresses an uploaded image file client-side via HTML <canvas> into a lightweight
 * JPEG Base64 data URL suitable for storing directly in Cloud Firestore (no Firebase Storage).
 */
export async function compressImageToBase64(
  file: File,
  maxWidth = 600,
  quality = 0.6
): Promise<string> {
  const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
  if (!allowed.includes(file.type.toLowerCase())) {
    throw new Error('Please select a PNG, JPG, or WebP image file.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Image file is too large (maximum 12 MB).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  return await new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      if (width > maxWidth) {
        const scale = maxWidth / width;
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const compressed = canvas.toDataURL('image/jpeg', quality);
      // Guard against exceeding Firestore 1MB doc limit
      if (compressed.length > 450_000) {
        resolve(canvas.toDataURL('image/jpeg', Math.max(0.35, quality - 0.2)));
        return;
      }
      resolve(compressed);
    };
    img.onerror = () => reject(new Error('Selected file is not a valid image.'));
    img.src = rawDataUrl;
  });
}
