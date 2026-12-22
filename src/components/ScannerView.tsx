import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Fingerprint,
  Lock,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { ProtectedPhoto } from '../types';
import {
  computeHashSimilarity,
  computePerceptualHash,
  extractHiddenCodeFromPhoto,
  sha256Hex,
} from '../utils/steganography';
import { SAMPLE_PHOTO_PATH } from './ProtectFlow';

interface ScannerViewProps {
  photos: ProtectedPhoto[];
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onLogMatchEvidence: (
    photo: ProtectedPhoto,
    matchPercentage: number,
    extractedCode: string | null
  ) => Promise<void>;
  onOpenDashboard: (photoId: string) => void;
}

interface ScanOutput {
  imageSrc: string;
  fileName: string;
  extractedCode: string | null;
  perceptualHash: string;
  shaShort: string;
}

export const ScannerView: React.FC<ScannerViewProps> = ({
  photos,
  isSignedIn,
  onRequireSignIn,
  onLogMatchEvidence,
  onOpenDashboard,
}) => {
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanOutput | null>(null);
  const [loggingPhotoId, setLoggingPhotoId] = useState<string | null>(null);
  const [loggedPhotoId, setLoggedPhotoId] = useState<string | null>(null);

  const runScanOnSource = async (src: string, fileName: string) => {
    setScanError(null);
    setLoggedPhotoId(null);
    setScanning(true);
    try {
      const [extractedCode, perceptualHash, digest] = await Promise.all([
        extractHiddenCodeFromPhoto(src),
        computePerceptualHash(src),
        sha256Hex(src.slice(0, 4096)),
      ]);
      setScanResult({
        imageSrc: src,
        fileName,
        extractedCode,
        perceptualHash,
        shaShort: `FP-${digest.slice(0, 4)}-${digest.slice(4, 8)}`,
      });
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : 'Unable to scan this image.'
      );
    } finally {
      setScanning(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setScanError('Please select a valid image file to scan.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void runScanOnSource(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const rankedMatches = useMemo(() => {
    if (!scanResult) return [];
    return photos
      .map((photo) => {
        const similarity = computeHashSimilarity(
          photo.perceptualHash,
          scanResult.perceptualHash
        );
        const codeMatches = Boolean(
          scanResult.extractedCode &&
            scanResult.extractedCode.includes(photo.shortCode)
        );
        return {
          photo,
          similarity: codeMatches ? Math.max(similarity, 98) : similarity,
          codeMatches,
        };
      })
      .sort((a, b) => b.similarity - a.similarity);
  }, [photos, scanResult]);

  const handleLogCopy = async (
    photo: ProtectedPhoto,
    similarity: number
  ) => {
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    setLoggingPhotoId(photo.id);
    try {
      await onLogMatchEvidence(
        photo,
        similarity,
        scanResult?.extractedCode ?? null
      );
      setLoggedPhotoId(photo.id);
    } finally {
      setLoggingPhotoId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Scanner Input Card */}
      <section className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-5 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <ScanSearch className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Photo Ownership Scanner
            </h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Scan any photo or screenshot to extract hidden steganographic watermarks and match against your protected fingerprints.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            disabled={scanning}
            className="w-full min-h-[48px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            <Upload className="w-4 h-4" />
            {scanning ? 'Scanning Image...' : 'Upload Photo to Scan'}
          </button>

          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            disabled={scanning}
            className="w-full min-h-[44px] rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            <Camera className="w-4 h-4 text-blue-700" />
            Scan with Mobile Camera
          </button>

          <button
            type="button"
            onClick={() => runScanOnSource(SAMPLE_PHOTO_PATH, 'suspect_copy.jpg')}
            disabled={scanning}
            className="w-full min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4 text-blue-700" />
            Scan Sample Suspect Photo
          </button>
        </div>

        <input
          ref={uploadInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />

        {scanError && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
          >
            {scanError}
          </div>
        )}

        {scanResult && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
            <div className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-200">
              <img
                src={scanResult.imageSrc}
                alt={`Scanned photo ${scanResult.fileName}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="font-semibold text-slate-900 truncate max-w-[170px]">
                {scanResult.fileName}
              </span>
              <span className="font-mono text-slate-500 tabular-nums">
                {scanResult.perceptualHash}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Forensic Scan Results */}
      <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-5 space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <Fingerprint className="w-5 h-5 text-blue-700" />
            <h3 className="font-display text-base font-bold text-slate-900">
              Scan Results & Vault Matches
            </h3>
          </div>
          {scanResult && (
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {photos.length} vault records checked
            </span>
          )}
        </div>

        {!scanResult ? (
          <div className="py-12 text-center space-y-2.5">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <ScanSearch className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-900">
              Ready to scan a photo
            </p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              Upload a downloaded PNG, screenshot, or camera photo to decode any hidden ownership ID and compare against your protected photos.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Hidden Watermark Status */}
            {scanResult.extractedCode ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-800">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-4 h-4" />
                    Hidden Ownership Code Detected
                  </span>
                  {(() => {
                    const match = scanResult.extractedCode.match(/Receiver:\s*([^|]+)/i);
                    return match ? (
                      <span className="text-emerald-900">
                        Leaked via {match[1].trim()}
                      </span>
                    ) : null;
                  })()}
                </div>
                <p className="font-mono text-xs sm:text-sm text-emerald-950 break-all">
                  {scanResult.extractedCode}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                  <ShieldAlert className="w-4 h-4" />
                  No Lossless Pixel Code Found
                </div>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Re-saved JPEGs or screenshots can strip LSB pixel data. Perceptual fingerprint matching below checks visual similarity directly.
                </p>
              </div>
            )}

            {/* Vault Matches */}
            {!isSignedIn ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center space-y-3">
                <p className="text-xs text-slate-600">
                  Sign in with Google to compare scanned photos against your saved Firestore vault.
                </p>
                <button
                  type="button"
                  onClick={onRequireSignIn}
                  className="min-h-[40px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors"
                >
                  Sign in with Google
                </button>
              </div>
            ) : rankedMatches.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center text-xs text-slate-600">
                No protected photos in your vault yet. Protect a photo in the first tab to match against it.
              </div>
            ) : (
              <div className="space-y-3">
                {rankedMatches.map(({ photo, similarity, codeMatches }) => {
                  const isStrongMatch = similarity >= 75 || codeMatches;
                  const isLogged = loggedPhotoId === photo.id;
                  return (
                    <div
                      key={photo.id}
                      className="rounded-2xl border border-slate-200 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {photo.photoName}
                          </p>
                          <p className="text-xs text-slate-500 font-mono truncate">
                            ID: {photo.shortCode} · {photo.fingerprintId} · To {photo.receiverName}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p
                            className={`font-mono text-base font-bold tabular-nums ${
                              isStrongMatch
                                ? 'text-blue-700'
                                : 'text-slate-600'
                            }`}
                          >
                            {similarity}%
                          </p>
                          <p className="text-[11px] font-medium text-slate-500">
                            {codeMatches
                              ? 'Code + Visual Match'
                              : isStrongMatch
                                ? 'Strong Match'
                                : 'Low Similarity'}
                          </p>
                        </div>
                      </div>

                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isStrongMatch ? 'bg-blue-700' : 'bg-slate-400'
                          }`}
                          style={{ width: `${similarity}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleLogCopy(photo, similarity)}
                          disabled={
                            loggingPhotoId === photo.id ||
                            photo.status === 'revoked'
                          }
                          className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          {isLogged ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              Logged to Evidence
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" />
                              {loggingPhotoId === photo.id
                                ? 'Logging...'
                                : 'Log Match as Evidence'}
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenDashboard(photo.id)}
                          className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                        >
                          Open in Dashboard
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
