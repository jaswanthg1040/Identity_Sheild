const STEGO_MAGIC = 'ISAI1:';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image data.'));
    img.src = src;
  });
}

function bytesToBits(bytes: Uint8Array): number[] {
  const bits: number[] = [];
  for (let i = 0; i < bytes.length; i++) {
    for (let b = 7; b >= 0; b--) {
      bits.push((bytes[i] >> b) & 1);
    }
  }
  return bits;
}

function bitsToBytes(bits: number[]): Uint8Array {
  const byteLen = Math.floor(bits.length / 8);
  const out = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i++) {
    let val = 0;
    for (let b = 0; b < 8; b++) {
      val = (val << 1) | bits[i * 8 + b];
    }
    out[i] = val;
  }
  return out;
}

export async function sha256Hex(input: string | Uint8Array): Promise<string> {
  const bytes =
    typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

/**
 * Computes a 64-bit difference hash (dHash) from an image source for visual similarity matching.
 */
export async function computePerceptualHash(src: string): Promise<string> {
  const img = await loadImage(src);
  const canvas = document.createElement('canvas');
  canvas.width = 9;
  canvas.height = 8;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '0000000000000000';

  ctx.drawImage(img, 0, 0, 9, 8);
  const { data } = ctx.getImageData(0, 0, 9, 8);
  const gray = (x: number, y: number) => {
    const idx = (y * 9 + x) * 4;
    return 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
  };

  let bits = '';
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      bits += gray(x, y) > gray(x + 1, y) ? '1' : '0';
    }
  }

  let hex = '';
  for (let i = 0; i < 64; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16).toUpperCase();
  }
  return hex;
}

export function computeHashSimilarity(hashA: string, hashB: string): number {
  if (!hashA || !hashB || hashA.length !== hashB.length) return 0;
  let totalBits = 0;
  let matchingBits = 0;
  for (let i = 0; i < hashA.length; i++) {
    const a = parseInt(hashA[i], 16);
    const b = parseInt(hashB[i], 16);
    if (Number.isNaN(a) || Number.isNaN(b)) continue;
    const xor = a ^ b;
    for (let bit = 0; bit < 4; bit++) {
      totalBits++;
      if (((xor >> bit) & 1) === 0) matchingBits++;
    }
  }
  if (totalBits === 0) return 0;
  return Math.round((matchingBits / totalBits) * 100);
}

/**
 * Embeds a UTF-8 secret code into the least-significant bit of RGB channels in a lossless PNG.
 */
export async function embedHiddenCodeInPhoto(
  imageSrc: string,
  hiddenPayload: string
): Promise<{
  protectedDataUrl: string;
  fingerprintId: string;
  perceptualHash: string;
  width: number;
  height: number;
}> {
  const img = await loadImage(imageSrc);
  const maxDim = 960;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const width = Math.max(64, Math.round(img.width * scale));
  const height = Math.max(64, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  ctx.drawImage(img, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const pixels = imageData.data;

  const fullText = `${STEGO_MAGIC}${hiddenPayload}`;
  const textBytes = new TextEncoder().encode(fullText);
  const header = new Uint8Array(4);
  const view = new DataView(header.buffer);
  view.setUint32(0, textBytes.length, false);

  const combined = new Uint8Array(4 + textBytes.length);
  combined.set(header, 0);
  combined.set(textBytes, 4);

  const bits = bytesToBits(combined);
  const maxBits = width * height * 3;
  if (bits.length > maxBits) {
    throw new Error('Image resolution is too small for the hidden code payload.');
  }

  let bitIdx = 0;
  for (let i = 0; i < pixels.length && bitIdx < bits.length; i += 4) {
    for (let c = 0; c < 3 && bitIdx < bits.length; c++) {
      pixels[i + c] = (pixels[i + c] & 0xfe) | bits[bitIdx];
      bitIdx++;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  const protectedDataUrl = canvas.toDataURL('image/png');
  const perceptualHash = await computePerceptualHash(protectedDataUrl);
  const digest = await sha256Hex(`${perceptualHash}:${hiddenPayload}`);
  const fingerprintId = `FP-${digest.slice(0, 4)}-${digest.slice(4, 8)}`;

  return {
    protectedDataUrl,
    fingerprintId,
    perceptualHash,
    width,
    height,
  };
}

/**
 * Extracts an embedded secret code from a PNG image if present.
 */
export async function extractHiddenCodeFromPhoto(imageSrc: string): Promise<string | null> {
  const img = await loadImage(imageSrc);
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0, 0, img.width, img.height).data;

  // Read first 32 bits for payload length
  const lengthBits: number[] = [];
  for (let i = 0; i < pixels.length && lengthBits.length < 32; i += 4) {
    for (let c = 0; c < 3 && lengthBits.length < 32; c++) {
      lengthBits.push(pixels[i + c] & 1);
    }
  }
  const lengthBytes = bitsToBytes(lengthBits);
  if (lengthBytes.length < 4) return null;
  const payloadByteLen = new DataView(lengthBytes.buffer).getUint32(0, false);

  if (payloadByteLen <= 0 || payloadByteLen > 2048) {
    return null;
  }

  const totalBitsNeeded = (4 + payloadByteLen) * 8;
  const allBits: number[] = [];
  for (let i = 0; i < pixels.length && allBits.length < totalBitsNeeded; i += 4) {
    for (let c = 0; c < 3 && allBits.length < totalBitsNeeded; c++) {
      allBits.push(pixels[i + c] & 1);
    }
  }

  const payloadBytes = bitsToBytes(allBits.slice(32));
  const decoded = new TextDecoder().decode(payloadBytes);
  if (!decoded.startsWith(STEGO_MAGIC)) return null;
  return decoded.slice(STEGO_MAGIC.length);
}

// IndexedDB local cache for full-resolution protected photos (never bloat Firestore with base64 blobs)
const DB_NAME = 'identityshield_media_v1';
const STORE_NAME = 'photos';

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalPhotoData(photoId: string, dataUrl: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(dataUrl, photoId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IDB quota/private-browsing failures silently; session memory still works
  }
}

export async function getLocalPhotoData(photoId: string): Promise<string | null> {
  try {
    const db = await openMediaDb();
    return await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(photoId);
      req.onsuccess = () => resolve((req.result as string | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
