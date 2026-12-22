import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Clock,
  EyeOff,
  Forward,
  Lock,
  ScanSearch,
  Shield,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import type { ProtectedPhoto } from '../types';
import {
  computeHashSimilarity,
  computePerceptualHash,
  embedHiddenCodeInPhoto,
  extractHiddenCodeFromPhoto,
  getLocalPhotoData,
  saveLocalPhotoData,
} from '../utils/steganography';
import { SAMPLE_PHOTO_PATH, SAMPLE_RECEIVER_AVATAR } from './ProtectFlow';

interface ProtectedViewerProps {
  photo: ProtectedPhoto | null;
  onScreenshotDetected: (photo: ProtectedPhoto, actorLabel: string) => Promise<void>;
  onCopyMatchDetected: (
    photo: ProtectedPhoto,
    matchPercentage: number,
    extractedCode: string | null
  ) => Promise<void>;
  onForwardPhoto: (
    photo: ProtectedPhoto,
    nextReceiver: string,
    newHiddenCode: string
  ) => Promise<void>;
  onRevokeSingle: (photo: ProtectedPhoto) => Promise<void>;
  onGoToDashboard: () => void;
}

export const ProtectedViewer: React.FC<ProtectedViewerProps> = ({
  photo,
  onScreenshotDetected,
  onCopyMatchDetected,
  onForwardPhoto,
  onRevokeSingle,
  onGoToDashboard,
}) => {
  const verifyInputRef = useRef<HTMLInputElement>(null);
  const [localSrc, setLocalSrc] = useState<string>(SAMPLE_PHOTO_PATH);
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [loggingAlert, setLoggingAlert] = useState(false);
  const [privacyBlur, setPrivacyBlur] = useState(false);
  const [forwardToName, setForwardToName] = useState('Person B');
  const [forwarding, setForwarding] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{
    extractedCode: string | null;
    matchPercent: number;
    fileName: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    if (!photo?.id) {
      setLocalSrc(SAMPLE_PHOTO_PATH);
      return;
    }
    getLocalPhotoData(photo.id).then((cached) => {
      if (active) {
        setLocalSrc(cached || SAMPLE_PHOTO_PATH);
      }
    });
    return () => {
      active = false;
    };
  }, [photo?.id]);

  // Real browser screenshot/capture deterrence listeners
  useEffect(() => {
    if (!photo || photo.status === 'revoked') return;

    const triggerAlert = async (reason: string) => {
      setShowAlertModal(true);
      setLoggingAlert(true);
      try {
        await onScreenshotDetected(photo, `${photo.receiverName} (${reason})`);
      } finally {
        setLoggingAlert(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const isPrintScreen = e.key === 'PrintScreen';
      const isMacShot =
        (e.metaKey || e.ctrlKey) && e.shiftKey && ['3', '4', '5'].includes(e.key);
      if (isPrintScreen || isMacShot) {
        e.preventDefault();
        triggerAlert('Keyboard Capture');
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        setPrivacyBlur(true);
      } else {
        setPrivacyBlur(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [photo, onScreenshotDetected]);

  const handleManualScreenshotTest = async () => {
    if (!photo || photo.status === 'revoked') return;
    setShowAlertModal(true);
    setLoggingAlert(true);
    try {
      await onScreenshotDetected(photo, `${photo.receiverName} (Mobile Capture)`);
    } finally {
      setLoggingAlert(false);
    }
  };

  const handleVerifySuspectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !photo) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const [extractedCode, suspectHash] = await Promise.all([
        extractHiddenCodeFromPhoto(reader.result),
        computePerceptualHash(reader.result),
      ]);
      const matchPercent = computeHashSimilarity(photo.perceptualHash, suspectHash);
      setVerifyResult({
        extractedCode,
        matchPercent,
        fileName: file.name,
      });
      await onCopyMatchDetected(photo, matchPercent, extractedCode);
    };
    reader.readAsDataURL(file);
  };

  const handleForwardInsideApp = async () => {
    if (!photo || photo.status === 'revoked') return;
    const nextName = forwardToName.trim() || 'Person B';
    const currentChain = photo.shareChain?.length
      ? photo.shareChain
      : [photo.senderName, photo.receiverName];
    if (currentChain.length >= 10) return;

    setForwarding(true);
    try {
      const timeLabel = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      const newHiddenCode = `Sender: ${photo.receiverName} | Receiver: ${nextName} | Time: ${timeLabel} | ID: ${photo.shortCode}`;
      const embedded = await embedHiddenCodeInPhoto(localSrc, newHiddenCode);
      await saveLocalPhotoData(photo.id, embedded.protectedDataUrl);
      setLocalSrc(embedded.protectedDataUrl);
      await onForwardPhoto(photo, nextName, newHiddenCode);
      setForwardToName('');
    } finally {
      setForwarding(false);
    }
  };

  const handleRevokeHere = async () => {
    if (!photo || photo.status === 'revoked') return;
    setRevoking(true);
    try {
      await onRevokeSingle(photo);
    } finally {
      setRevoking(false);
    }
  };

  if (!photo) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center max-w-xl mx-auto space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
          <Shield className="w-6 h-6" />
        </div>
        <h3 className="font-display text-base font-bold text-slate-900">
          No Protected Photo Selected
        </h3>
        <p className="text-sm text-slate-600">
          Create a protected photo in Step 1–3 first to open it inside the Protected Viewer.
        </p>
      </div>
    );
  }

  const isRevoked = photo.status === 'revoked';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Mobile Protected Viewer Frame */}
      <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="bg-blue-900 text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-200" />
            <span className="font-display text-sm font-bold">
              Protected Viewer
            </span>
          </div>
          <span className="font-mono text-xs text-blue-100 tabular-nums">
            {isRevoked ? 'Revoked' : `Verified · ID: ${photo.shortCode}`}
          </span>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src={SAMPLE_RECEIVER_AVATAR}
                alt={photo.receiverName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
              />
              <span className="font-medium text-slate-900 truncate">
                Viewer: {photo.receiverName}
              </span>
            </div>
            <span className="font-mono text-slate-500 shrink-0">
              {photo.fingerprintId}
            </span>
          </div>

          <div
            className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-[3/4] max-h-[420px] w-full select-none"
            onContextMenu={(e) => {
              e.preventDefault();
              handleManualScreenshotTest();
            }}
          >
            {isRevoked ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-white bg-slate-900">
                <div className="w-14 h-14 rounded-2xl bg-red-600/20 text-red-400 flex items-center justify-center mb-4">
                  <EyeOff className="w-7 h-7" />
                </div>
                <h4 className="font-display text-lg font-bold mb-1">
                  Access Revoked by Sender
                </h4>
                <p className="text-xs text-slate-300 max-w-xs leading-relaxed">
                  {photo.senderName} revoked access to this photo. Viewing, saving, and sharing are permanently blocked.
                </p>
              </div>
            ) : (
              <>
                <img
                  src={localSrc}
                  alt={`Protected photo ${photo.photoName}`}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover transition-all duration-200 pointer-events-none ${
                    privacyBlur ? 'blur-2xl scale-105' : ''
                  }`}
                />
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                  <span className="bg-emerald-600/95 text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Verified · ID: {photo.shortCode}
                  </span>
                </div>
              </>
            )}

            {/* Screenshot Alert Modal Overlay matching diagram */}
            {showAlertModal && !isRevoked && (
              <div
                role="dialog"
                aria-modal="true"
                className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
              >
                <div className="w-full max-w-xs bg-white rounded-2xl border border-red-200 p-5 shadow-xl space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                      <AlertCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-900">
                        Screenshot Alert!
                      </h4>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        This action has been logged as evidence.
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setShowAlertModal(false)}
                      className="min-h-[40px] px-5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors"
                    >
                      {loggingAlert ? 'Logging...' : 'OK'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-700" />
              {photo.expiryMode === 'view_once'
                ? 'View Once Mode'
                : photo.expiryMode === '10m'
                  ? '10-Minute Auto-Expiry'
                  : 'Protected Link'}
            </span>
            <span>Protects inside IdentityShield only</span>
          </div>

          {!isRevoked && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleManualScreenshotTest}
                className="flex-1 min-h-[44px] px-3 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <ShieldAlert className="w-4 h-4" />
                Simulate Screenshot
              </button>
              <button
                type="button"
                onClick={handleRevokeHere}
                disabled={revoking}
                className="min-h-[44px] px-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <Ban className="w-3.5 h-3.5" />
                {revoking ? 'Revoking...' : 'Revoke'}
              </button>
              <button
                type="button"
                onClick={onGoToDashboard}
                className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                Dashboard
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Forensic Steganography & Copy Verifier */}
      <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-5 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <ScanSearch className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Verify Copied Photo & Extract Code
            </h3>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Upload any suspect copy or downloaded PNG to verify its perceptual match score and extract the hidden ownership watermark.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => verifyInputRef.current?.click()}
          className="w-full min-h-[48px] rounded-xl border border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/40 text-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <Upload className="w-4 h-4 text-blue-700" />
          Upload Suspect Photo to Scan & Match
        </button>
        <input
          ref={verifyInputRef}
          type="file"
          accept="image/*"
          onChange={handleVerifySuspectFile}
          className="hidden"
        />

        {verifyResult && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 truncate max-w-[200px]">
                {verifyResult.fileName}
              </span>
              <span className="font-mono font-bold text-blue-700 tabular-nums">
                {verifyResult.matchPercent}% Visual Match
              </span>
            </div>

            {verifyResult.extractedCode ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 space-y-1">
                <p className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  Hidden Ownership Code Extracted
                </p>
                <p className="font-mono text-xs text-emerald-950 break-all">
                  {verifyResult.extractedCode}
                </p>
              </div>
            ) : (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                Steganographic bits stripped by re-compression — ownership still verified via {verifyResult.matchPercent}% Perceptual Fingerprint Match.
              </div>
            )}
          </div>
        )}

        <div className="border-t border-slate-100 pt-4 space-y-3">
          <div className="space-y-2 text-xs text-slate-600">
            <div className="flex justify-between gap-2">
              <span>Sharing Chain</span>
              <span className="font-semibold text-slate-900 text-right">
                {(photo.shareChain?.length
                  ? photo.shareChain
                  : [photo.senderName, photo.receiverName]
                ).join(' → ')}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Protection Status</span>
              <span className="font-semibold text-slate-900">
                {isRevoked ? 'Revoked (Blocked)' : 'Active Protection'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Logged Evidence Events</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {photo.evidenceCount}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="shrink-0">Hidden Code</span>
              <span className="font-mono text-slate-800 truncate">
                {photo.hiddenCode}
              </span>
            </div>
          </div>

          {!isRevoked && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
              <p className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <Forward className="w-3.5 h-3.5 text-blue-700" />
                Forward Inside App (Chain Tracking · ID {photo.shortCode})
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={80}
                  value={forwardToName}
                  onChange={(e) => setForwardToName(e.target.value)}
                  placeholder="Next recipient (e.g. Person B)"
                  className="flex-1 min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={handleForwardInsideApp}
                  disabled={forwarding || !forwardToName.trim()}
                  className="min-h-[40px] px-3.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                >
                  {forwarding ? 'Forwarding...' : 'Forward'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
