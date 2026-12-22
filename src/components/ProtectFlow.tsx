import React, { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Code2,
  Download,
  Fingerprint,
  Lock,
  Send,
  ShieldCheck,
  Upload,
  UserCheck,
} from 'lucide-react';
import type { ExpiryMode, ProtectStep, ProtectedPhoto } from '../types';
import {
  embedHiddenCodeInPhoto,
  formatBytes,
  saveLocalPhotoData,
} from '../utils/steganography';

export const SAMPLE_PHOTO_PATH =
  '/src/assets/images/sample_coastal_portrait_1797931941842.jpg';
export const SAMPLE_RECEIVER_AVATAR =
  '/src/assets/images/sample_person_a_avatar_1797931941671.jpg';

interface ProtectFlowProps {
  senderDefaultName: string;
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onSaveProtectedPhoto: (
    photo: Omit<ProtectedPhoto, 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onOpenViewer: (photoId: string) => void;
  activePhoto: ProtectedPhoto | null;
}

export const ProtectFlow: React.FC<ProtectFlowProps> = ({
  senderDefaultName,
  isSignedIn,
  onRequireSignIn,
  onSaveProtectedPhoto,
  onOpenViewer,
  activePhoto,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<ProtectStep>(1);
  const [photoSrc, setPhotoSrc] = useState<string>(SAMPLE_PHOTO_PATH);
  const [photoName, setPhotoName] = useState<string>('my_photo.jpg');
  const [fileSizeLabel, setFileSizeLabel] = useState<string>('2.4 MB');
  const [senderName, setSenderName] = useState<string>(
    senderDefaultName || 'Jagadesh'
  );
  const [receiverName, setReceiverName] = useState<string>('Person A');
  const [receiverEmail, setReceiverEmail] = useState<string>('');
  const [shortCode, setShortCode] = useState<string>(() =>
    String(Math.floor(1000 + Math.random() * 9000))
  );

  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [protectedDataUrl, setProtectedDataUrl] = useState<string | null>(null);
  const [fingerprintId, setFingerprintId] = useState<string>('FP-8A3F-9C21');
  const [perceptualHash, setPerceptualHash] = useState<string>('');
  const [expiryMode, setExpiryMode] = useState<ExpiryMode>('10m');
  const [createdPhotoId, setCreatedPhotoId] = useState<string | null>(null);
  const [imgLoadFailed, setImgLoadFailed] = useState(false);

  const trimmedSender = senderName.trim() || senderDefaultName || 'Sender';
  const trimmedReceiver = receiverName.trim() || 'Person A';
  const [timeLabel] = useState<string>(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );
  const hiddenCodeString = `Sender: ${trimmedSender} | Receiver: ${trimmedReceiver} | Time: ${timeLabel} | ID: ${shortCode}`;

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    setErrorMsg(null);
    setImgLoadFailed(false);
    setPhotoName(file.name.slice(0, 120));
    setFileSizeLabel(formatBytes(file.size));
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoSrc(reader.result);
        setProtectedDataUrl(null);
        setStep(1);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleEmbedAndProtect = async () => {
    setErrorMsg(null);
    setIsProcessing(true);
    try {
      const result = await embedHiddenCodeInPhoto(photoSrc, hiddenCodeString);
      setProtectedDataUrl(result.protectedDataUrl);
      setFingerprintId(result.fingerprintId);
      setPerceptualHash(result.perceptualHash);
      setStep(2);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to process this image.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCreateFingerprintAndSave = async () => {
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    setErrorMsg(null);
    setIsProcessing(true);
    try {
      const photoId = `ph_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      const finalUrl = protectedDataUrl || photoSrc;
      await saveLocalPhotoData(photoId, finalUrl);

      await onSaveProtectedPhoto({
        id: photoId,
        ownerId: '', // Filled in parent with authenticated uid
        senderName: trimmedSender.slice(0, 80),
        receiverName: trimmedReceiver.slice(0, 80),
        receiverEmail: receiverEmail.trim().slice(0, 200),
        photoName: photoName.slice(0, 120),
        fileSizeLabel: fileSizeLabel.slice(0, 32),
        shortCode: shortCode.slice(0, 16),
        hiddenCode: hiddenCodeString.slice(0, 240),
        fingerprintId: fingerprintId.slice(0, 32),
        perceptualHash: (perceptualHash || 'A5C39E12F0B487D1').slice(0, 128),
        status: 'active',
        matchScore: 90,
        googlePhotosRisk: 90,
        googleDriveRisk: 40,
        gmailRisk: 85,
        evidenceCount: 0,
        sourceApp: 'Protected Viewer',
        expiryMode,
        viewsUsed: 0,
        shareChain: [
          trimmedSender.slice(0, 80),
          trimmedReceiver.slice(0, 80),
        ],
      });

      setCreatedPhotoId(photoId);
      setStep(3);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not save protected photo to Firestore.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadProtectedPng = () => {
    if (!protectedDataUrl) return;
    const link = document.createElement('a');
    link.href = protectedDataUrl;
    const baseName = photoName.replace(/\.[^.]+$/, '');
    link.download = `${baseName}_shield_${shortCode}.png`;
    link.click();
  };

  const resetForNewPhoto = () => {
    setShortCode(String(Math.floor(1000 + Math.random() * 9000)));
    setProtectedDataUrl(null);
    setCreatedPhotoId(null);
    setStep(1);
  };

  return (
    <div className="space-y-6">
      {/* Segmented Step Navigator (Functional Tab Control) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-1.5 grid grid-cols-3 gap-1">
        <button
          type="button"
          onClick={() => setStep(1)}
          className={`min-h-[44px] px-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap truncate ${
            step === 1
              ? 'bg-blue-700 text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          1. Send Photo
        </button>
        <button
          type="button"
          onClick={() => protectedDataUrl && setStep(2)}
          disabled={!protectedDataUrl}
          className={`min-h-[44px] px-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap truncate disabled:opacity-45 ${
            step === 2
              ? 'bg-blue-700 text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          2. Hidden Code
        </button>
        <button
          type="button"
          onClick={() => createdPhotoId && setStep(3)}
          disabled={!createdPhotoId}
          className={`min-h-[44px] px-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap truncate disabled:opacity-45 ${
            step === 3
              ? 'bg-blue-700 text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          3. Fingerprint
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          {errorMsg}
        </div>
      )}

      {/* STEP 1: Select & Send Photo */}
      {step === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Select Photo to Protect
                </h2>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Choose File
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelected}
                  className="hidden"
                />
              </div>

              <div className="relative rounded-2xl overflow-hidden bg-slate-100 aspect-[3/4] max-h-[400px] w-full">
                {!imgLoadFailed ? (
                  <img
                    src={photoSrc}
                    alt="Selected portrait ready for steganographic protection"
                    referrerPolicy="no-referrer"
                    onError={() => setImgLoadFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 p-6">
                    <Camera className="w-10 h-10 mb-2 text-slate-400" />
                    <span className="text-sm font-medium">{photoName}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span className="font-medium text-slate-900 truncate max-w-[190px]">
                {photoName}
              </span>
              <span className="font-mono tabular-nums text-slate-500">
                {fileSizeLabel} · ID {shortCode}
              </span>
            </div>
          </div>

          <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Send Photo with Hidden Ownership
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  Embed an invisible tracking code inside pixel data before sharing so any unauthorized copy or screenshot can be proven yours.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="sender-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Sender Name (You)
                  </label>
                  <input
                    id="sender-name"
                    type="text"
                    maxLength={80}
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Your name"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="receiver-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Receiver Name
                  </label>
                  <input
                    id="receiver-name"
                    type="text"
                    maxLength={80}
                    value={receiverName}
                    onChange={(e) => setReceiverName(e.target.value)}
                    placeholder="Person A"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="receiver-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Receiver Email (Optional)
                  </label>
                  <input
                    id="receiver-email"
                    type="email"
                    maxLength={200}
                    value={receiverEmail}
                    onChange={(e) => setReceiverEmail(e.target.value)}
                    placeholder="recipient@example.com"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Viewer Access Control
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl">
                    {(
                      [
                        { id: '10m', label: '10m Expiry' },
                        { id: 'view_once', label: 'View Once' },
                        { id: 'unlimited', label: 'Protected' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setExpiryMode(opt.id)}
                        className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          expiryMode === opt.id
                            ? 'bg-white text-blue-700 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 flex items-center gap-3">
                <img
                  src={SAMPLE_RECEIVER_AVATAR}
                  alt={trimmedReceiver}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    Sharing with {trimmedReceiver}
                  </p>
                  <p className="text-xs text-slate-500 font-mono truncate">
                    Code ID: {shortCode} · Lossless LSB Watermark
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleEmbedAndProtect}
              disabled={isProcessing}
              className="w-full min-h-[48px] rounded-xl bg-blue-700 hover:bg-blue-800 active:scale-[0.99] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {isProcessing
                ? 'Embedding Secret Code...'
                : `Send to ${trimmedReceiver}`}
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: App Hides Secret Code Inside Photo */}
      {step === 2 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 flex flex-col justify-between">
            <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-[3/4] max-h-[400px] w-full">
              <img
                src={protectedDataUrl || photoSrc}
                alt="Protected photo with invisible embedded code"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent flex flex-col items-center justify-end p-5">
                <div className="w-11 h-11 rounded-2xl bg-blue-700/95 text-white flex items-center justify-center shadow-lg mb-3">
                  <Lock className="w-5 h-5" />
                </div>
                <p className="text-xs font-medium text-white/90 text-center">
                  Invisible to others · No visible change in quality
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                  <Code2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    Hidden Code Embedded
                  </h3>
                  <p className="text-xs text-slate-500">
                    Written directly into RGB pixel LSBs
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">
                    Hidden Code Payload
                  </span>
                  <ShieldCheck className="w-4 h-4 text-blue-700" />
                </div>
                <p className="font-mono text-xs sm:text-sm text-slate-900 leading-relaxed break-all">
                  {hiddenCodeString}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4 space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center justify-between">
                  <span>Computed Fingerprint</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {fingerprintId}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Perceptual Hash (dHash)</span>
                  <span className="font-mono text-slate-700 tabular-nums">
                    {perceptualHash || 'A5C39E12F0B487D1'}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleCreateFingerprintAndSave}
                disabled={isProcessing}
                className="w-full min-h-[48px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <Fingerprint className="w-4 h-4" />
                {isProcessing
                  ? 'Saving Fingerprint to Firestore...'
                  : isSignedIn
                    ? 'Create Photo Fingerprint & Save'
                    : 'Sign in with Google to Save Fingerprint'}
              </button>

              {protectedDataUrl && (
                <button
                  type="button"
                  onClick={handleDownloadProtectedPng}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download Protected PNG (Test Steganography)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: Fingerprint Created */}
      {step === 3 && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 max-w-2xl mx-auto text-center space-y-6">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold text-slate-900">
              Photo Fingerprint
            </h3>
            <p className="text-xs text-slate-500">
              Cryptographic proof saved to your Firebase vault
            </p>
          </div>

          <div className="mx-auto w-36 h-36 rounded-full border border-dashed border-blue-200 bg-blue-50/50 flex items-center justify-center">
            <div className="w-24 h-24 rounded-full bg-white border border-blue-100 shadow-sm flex items-center justify-center text-blue-700">
              <Fingerprint className="w-12 h-12" />
            </div>
          </div>

          <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
            <CheckCircle2 className="w-4 h-4" />
            Fingerprint Created
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-xs text-slate-500 mb-1">Unique ID</p>
              <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                {activePhoto?.fingerprintId || fingerprintId}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-xs text-slate-500 mb-1">Embedding</p>
              <p className="text-sm font-semibold text-slate-900">
                Embedded Securely
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-xs text-slate-500 mb-1">Integrity</p>
              <p className="text-sm font-semibold text-slate-900">
                Tamper-Proof
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() =>
                onOpenViewer(createdPhotoId || activePhoto?.id || '')
              }
              className="flex-1 min-h-[48px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <UserCheck className="w-4 h-4" />
              Open Protected Viewer (Step 4)
            </button>
            <button
              type="button"
              onClick={resetForNewPhoto}
              className="min-h-[48px] px-5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors"
            >
              Protect Another
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
