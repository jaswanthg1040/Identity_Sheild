import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BellRing,
  CheckCircle2,
  Eye,
  Fingerprint,
  LayoutDashboard,
  LogIn,
  LogOut,
  ScanSearch,
  Shield,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  auth,
  db,
  getGoogleRedirectResultSafely,
  getGoogleSignInErrorMessage,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import type { AppTab, EvidenceLog, ProtectedPhoto } from './types';
import { ProtectFlow, SAMPLE_PHOTO_PATH } from './components/ProtectFlow';
import { ProtectedViewer } from './components/ProtectedViewer';
import { ScannerView } from './components/ScannerView';
import { DashboardView } from './components/DashboardView';
import { HomeView } from './components/HomeView';
import { LoginView } from './components/LoginView';
import { computePerceptualHash, sha256Hex } from './utils/steganography';

function sortByUpdatedDesc<T extends { updatedAt?: unknown; createdAt?: unknown }>(
  items: T[]
): T[] {
  const toMillis = (ts: unknown): number => {
    if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
      return (ts as { toMillis: () => number }).toMillis();
    }
    return 0;
  };
  return [...items].sort(
    (a, b) =>
      (toMillis(b.updatedAt) || toMillis(b.createdAt)) -
      (toMillis(a.updatedAt) || toMillis(a.createdAt))
  );
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [photos, setPhotos] = useState<ProtectedPhoto[]>([]);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string>('');
  const [evidenceLogs, setEvidenceLogs] = useState<EvidenceLog[]>([]);
  const [seedingSample, setSeedingSample] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);

  // Sync Firebase Auth state & upsert user profile in Firestore
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      if (currentUser) {
        setAuthError(null);
        setActiveTab('protect');
        const userPath = `users/${currentUser.uid}`;
        try {
          const userRef = doc(db, 'users', currentUser.uid);
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            await setDoc(userRef, {
              uid: currentUser.uid,
              displayName: (currentUser.displayName || 'Shield User').slice(0, 100),
              email: (currentUser.email || 'user@example.com').slice(0, 200),
              photoURL: (currentUser.photoURL || '').slice(0, 500),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await updateDoc(userRef, {
              displayName: (currentUser.displayName || 'Shield User').slice(0, 100),
              photoURL: (currentUser.photoURL || '').slice(0, 500),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, userPath);
        }
      } else {
        setPhotos([]);
        setEvidenceLogs([]);
        setSelectedPhotoId('');
      }
    });
    void getGoogleRedirectResultSafely().catch((err: unknown) => {
      if (!active || auth.currentUser) return;
      setAuthError(getGoogleSignInErrorMessage(err));
      setActiveTab('login');
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Subscribe to owner's protected photos when authenticated
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    const photosPath = 'protected_photos';
    const q = query(
      collection(db, photosPath),
      where('ownerId', '==', uid),
      limit(25)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data() as ProtectedPhoto);
        const sorted = sortByUpdatedDesc(items);
        setPhotos(sorted);
        setSelectedPhotoId((prev) =>
          sorted.some((p) => p.id === prev) ? prev : sorted[0]?.id || ''
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, photosPath);
      }
    );
    return unsubscribe;
  }, [authReady, uid]);

  // Subscribe to evidence logs for the currently selected photo
  useEffect(() => {
    if (!authReady || !uid || !selectedPhotoId) {
      setEvidenceLogs([]);
      return;
    }
    const logsPath = `protected_photos/${selectedPhotoId}/evidence_logs`;
    const q = query(
      collection(db, 'protected_photos', selectedPhotoId, 'evidence_logs'),
      where('ownerId', '==', uid),
      limit(25)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const logs = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<EvidenceLog, 'id'>),
        }));
        setEvidenceLogs(sortByUpdatedDesc(logs));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, logsPath);
      }
    );
    return unsubscribe;
  }, [authReady, uid, selectedPhotoId]);

  const selectedPhoto = useMemo(
    () => photos.find((p) => p.id === selectedPhotoId) ?? photos[0] ?? null,
    [photos, selectedPhotoId]
  );

  const handleSignIn = useCallback(() => {
    setAuthError(null);
    try {
      // Start popup sign-in in the click stack so browsers retain user activation.
      void signInWithGoogle().catch((err: unknown) => {
        setAuthError(getGoogleSignInErrorMessage(err));
      });
    } catch (err) {
      setAuthError(getGoogleSignInErrorMessage(err));
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
  }, []);

  const handleSaveProtectedPhoto = useCallback(
    async (photoData: Omit<ProtectedPhoto, 'createdAt' | 'updatedAt'>) => {
      if (!user?.uid) return;
      const docPath = `protected_photos/${photoData.id}`;
      try {
        await setDoc(doc(db, 'protected_photos', photoData.id), {
          ...photoData,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSelectedPhotoId(photoData.id);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, docPath);
      }
    },
    [user?.uid]
  );

  const handleSeedSamplePhoto = useCallback(async () => {
    if (!user?.uid) {
      await handleSignIn();
      return;
    }
    setSeedingSample(true);
    try {
      const pHash = await computePerceptualHash(SAMPLE_PHOTO_PATH);
      const digest = await sha256Hex(`${pHash}:1234`);
      const sampleId = `ph_sample_${Date.now().toString(36)}`;
      const sender = (user.displayName || 'Jagadesh').slice(0, 80);

      await setDoc(doc(db, 'protected_photos', sampleId), {
        id: sampleId,
        ownerId: user.uid,
        senderName: sender,
        receiverName: 'Person A',
        receiverEmail: '',
        photoName: 'my_photo.jpg',
        fileSizeLabel: '2.4 MB',
        shortCode: '1234',
        hiddenCode: `Sender: ${sender} | Receiver: Person A | Time: 10:24 AM | ID: 1234`.slice(0, 240),
        fingerprintId: `FP-${digest.slice(0, 4)}-${digest.slice(4, 8)}`,
        perceptualHash: pHash,
        status: 'active',
        matchScore: 90,
        googlePhotosRisk: 90,
        googleDriveRisk: 40,
        gmailRisk: 85,
        evidenceCount: 1,
        sourceApp: 'Unknown App',
        expiryMode: '10m',
        viewsUsed: 0,
        shareChain: [sender, 'Person A'],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await addDoc(
        collection(db, 'protected_photos', sampleId, 'evidence_logs'),
        {
          photoId: sampleId,
          ownerId: user.uid,
          eventType: 'screenshot_attempt',
          actorLabel: 'Person A',
          sourceApp: 'Unknown App',
          matchPercentage: 90,
          details: 'Screenshot Alert detected in Protected Viewer',
          createdAt: serverTimestamp(),
        }
      );
      setSelectedPhotoId(sampleId);
      setActiveTab('dashboard');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'protected_photos');
    } finally {
      setSeedingSample(false);
    }
  }, [user, handleSignIn]);

  const handleScreenshotDetected = useCallback(
    async (photo: ProtectedPhoto, actorLabel: string) => {
      if (!user?.uid || photo.status === 'revoked') return;
      const logPath = `protected_photos/${photo.id}/evidence_logs`;
      try {
        await addDoc(
          collection(db, 'protected_photos', photo.id, 'evidence_logs'),
          {
            photoId: photo.id,
            ownerId: user.uid,
            eventType: 'screenshot_attempt',
            actorLabel: actorLabel.slice(0, 80),
            sourceApp: 'Protected Viewer',
            matchPercentage: 100,
            details: 'Screenshot attempt blocked & logged as forensic evidence',
            createdAt: serverTimestamp(),
          }
        );

        await updateDoc(doc(db, 'protected_photos', photo.id), {
          evidenceCount: Math.min(10000, (photo.evidenceCount || 0) + 1),
          sourceApp: 'Unknown App',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, logPath);
      }
    },
    [user?.uid]
  );

  const handleCopyMatchDetected = useCallback(
    async (
      photo: ProtectedPhoto,
      matchPercentage: number,
      extractedCode: string | null
    ) => {
      if (!user?.uid || photo.status === 'revoked') return;
      const clampedMatch = Math.max(0, Math.min(100, Math.round(matchPercentage)));
      const path = `protected_photos/${photo.id}/evidence_logs`;
      try {
        await addDoc(
          collection(db, 'protected_photos', photo.id, 'evidence_logs'),
          {
            photoId: photo.id,
            ownerId: user.uid,
            eventType: 'copied_photo_match',
            actorLabel: photo.receiverName,
            sourceApp: 'Forensic Scanner',
            matchPercentage: clampedMatch,
            details: extractedCode
              ? `Watermark verified (${extractedCode.slice(0, 80)})`
              : `Visual fingerprint match: ${clampedMatch}%`,
            createdAt: serverTimestamp(),
          }
        );

        await updateDoc(doc(db, 'protected_photos', photo.id), {
          matchScore: clampedMatch,
          evidenceCount: Math.min(10000, (photo.evidenceCount || 0) + 1),
          sourceApp: 'Forensic Scanner',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user?.uid]
  );

  const handleRunRiskScan = useCallback(
    async (photo: ProtectedPhoto) => {
      if (!user?.uid || photo.status === 'revoked') return;
      const path = `protected_photos/${photo.id}`;
      try {
        const penalty = Math.min(25, (photo.evidenceCount || 0) * 5);
        await updateDoc(doc(db, 'protected_photos', photo.id), {
          googlePhotosRisk: Math.max(55, 92 - Math.floor(penalty / 2)),
          googleDriveRisk: Math.max(20, 48 - penalty),
          gmailRisk: Math.max(60, 88 - Math.floor(penalty / 3)),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user?.uid]
  );

  const handleRevokeSingle = useCallback(
    async (photo: ProtectedPhoto) => {
      if (!user?.uid || photo.status === 'revoked') return;
      const path = `protected_photos/${photo.id}`;
      try {
        await updateDoc(doc(db, 'protected_photos', photo.id), {
          status: 'revoked',
          updatedAt: serverTimestamp(),
        });
        await addDoc(
          collection(db, 'protected_photos', photo.id, 'evidence_logs'),
          {
            photoId: photo.id,
            ownerId: user.uid,
            eventType: 'access_revoked',
            actorLabel: photo.senderName,
            sourceApp: 'IdentityShield Dashboard',
            matchPercentage: photo.matchScore,
            details: `Access permanently revoked for ${photo.receiverName}`,
            createdAt: serverTimestamp(),
          }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user?.uid]
  );

  const handleForwardPhoto = useCallback(
    async (
      photo: ProtectedPhoto,
      nextReceiver: string,
      newHiddenCode: string
    ) => {
      if (!user?.uid || photo.status === 'revoked') return;
      const path = `protected_photos/${photo.id}`;
      const existingChain = photo.shareChain?.length
        ? photo.shareChain
        : [photo.senderName, photo.receiverName];
      if (existingChain.length >= 10) return;

      try {
        await updateDoc(doc(db, 'protected_photos', photo.id), {
          shareChain: [...existingChain, nextReceiver.slice(0, 80)],
          receiverName: nextReceiver.slice(0, 80),
          hiddenCode: newHiddenCode.slice(0, 240),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user?.uid]
  );

  const handleRevokeAll = useCallback(async () => {
    if (!user?.uid) return;
    const activePhotos = photos.filter((p) => p.status === 'active');
    if (activePhotos.length === 0) return;

    try {
      const batch = writeBatch(db);
      for (const p of activePhotos) {
        batch.update(doc(db, 'protected_photos', p.id), {
          status: 'revoked',
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'protected_photos');
    }
  }, [user?.uid, photos]);

  const handleSaveDeletionRequest = useCallback(
    async (
      photo: ProtectedPhoto,
      provider: 'gemini' | 'chatgpt',
      targetPlatform: string,
      messageText: string
    ) => {
      if (!user?.uid) return;
      const reqId = `del_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      const path = `deletion_requests/${reqId}`;
      try {
        await setDoc(doc(db, 'deletion_requests', reqId), {
          id: reqId,
          ownerId: user.uid,
          photoId: photo.id,
          provider,
          targetPlatform: targetPlatform.slice(0, 80),
          messageText: messageText.slice(0, 2000),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user?.uid]
  );

  const allNavItems: { id: AppTab; label: string; shortLabel: string; icon: typeof Shield }[] = [
    { id: 'protect', label: 'Protect Photo', shortLabel: 'Protect', icon: Shield },
    { id: 'viewer', label: 'Secure Viewer', shortLabel: 'Viewer', icon: Eye },
    { id: 'scanner', label: 'Photo Scanner', shortLabel: 'Scanner', icon: ScanSearch },
    { id: 'dashboard', label: 'Evidence Dashboard', shortLabel: 'Evidence', icon: LayoutDashboard },
  ];
  const navItems = user ? allNavItems : [];
  const publicNavItems = [
    { id: 'features', label: 'Protection features', shortLabel: 'Features', icon: ShieldCheck },
    { id: 'how-it-works', label: 'How it works', shortLabel: 'How it works', icon: Fingerprint },
    { id: 'response', label: 'Detect and respond', shortLabel: 'Response', icon: BellRing },
    { id: 'faq', label: 'Frequently asked questions', shortLabel: 'FAQ', icon: CheckCircle2 },
  ];

  return (
    <div className="min-h-screen bg-[#fffdfa] text-slate-900 flex flex-col pb-20 lg:pb-0">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 h-16 bg-[#fffdfa]/95 backdrop-blur-md border-b border-[#eadfd2] px-4 sm:px-6 no-print">
        <div className="max-w-6xl mx-auto h-full flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('home');
            }}
            className="font-display text-base sm:text-lg font-extrabold tracking-tight text-slate-900 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-5 h-5 text-[#e85d25]" />
            <span>
              IdentityShield <span className="text-blue-700">AI</span>
            </span>
          </a>

          {/* Navigation changes from public page sections to signed-in photo tools. */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
            {(user ? navItems : activeTab === 'home' ? publicNavItems : []).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (user) {
                    setActiveTab(item.id as AppTab);
                  } else {
                    document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  user && activeTab === item.id
                    ? 'border-blue-700 text-blue-700 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => setShowAccountModal(true)}
                className="min-h-[36px] lg:min-h-[40px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>{user.displayName?.split(' ')[0] || 'Account'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('login')}
                className="min-h-[40px] lg:min-h-[42px] px-4 rounded-xl bg-[#e85d25] hover:bg-[#cf4d1b] text-white text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-[0_8px_20px_-12px_rgba(232,93,37,.9)] transition-all hover:-translate-y-0.5"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6">
        {/* Clean Contextual Intro + Auth / Sample Strip */}
        {activeTab !== 'home' && activeTab !== 'login' && (
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="space-y-1 max-w-2xl">
            <p className="text-xs font-semibold text-blue-700">
              Privacy-First Photo Protection
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 text-balance">
              Hide ownership inside every photo you share
            </h1>
            <p className="text-sm text-slate-600">
              Embed invisible steganographic codes, create tamper-proof fingerprints, detect screenshots, and generate AI takedown requests.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {authReady && user && photos.length === 0 && (
              <button
                type="button"
                onClick={handleSeedSamplePhoto}
                disabled={seedingSample}
                className="min-h-[44px] px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4 text-blue-700" />
                {seedingSample ? 'Loading Sample...' : 'Load Sample Demo'}
              </button>
            )}
            {authReady && !user && (
              <button
                type="button"
                onClick={handleSignIn}
                className="min-h-[44px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-4 h-4" />
                Connect Google Account
              </button>
            )}
          </div>
        </section>
        )}

        {authError && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
          >
            {authError}
          </div>
        )}

        {/* Active Workspace View */}
        {activeTab === 'home' && (
          <HomeView
            isSignedIn={Boolean(user)}
            onProtect={() => setActiveTab(user ? 'protect' : 'login')}
            onScan={() => setActiveTab(user ? 'scanner' : 'login')}
            onViewer={() => setActiveTab(user ? 'viewer' : 'login')}
            onSignIn={() => setActiveTab('login')}
          />
        )}

        {activeTab === 'login' && (
          <LoginView
            error={authError}
            onSignIn={handleSignIn}
            onBack={() => setActiveTab('home')}
          />
        )}

        {activeTab === 'protect' && (
          <ProtectFlow
            senderDefaultName={user?.displayName || 'Jagadesh'}
            isSignedIn={Boolean(user)}
            onRequireSignIn={handleSignIn}
            onSaveProtectedPhoto={handleSaveProtectedPhoto}
            onOpenViewer={(id) => {
              if (id) setSelectedPhotoId(id);
              setActiveTab('viewer');
            }}
            activePhoto={selectedPhoto}
          />
        )}

        {activeTab === 'viewer' && (
          <ProtectedViewer
            photo={selectedPhoto}
            onScreenshotDetected={handleScreenshotDetected}
            onCopyMatchDetected={handleCopyMatchDetected}
            onForwardPhoto={handleForwardPhoto}
            onRevokeSingle={handleRevokeSingle}
            onGoToDashboard={() => setActiveTab('dashboard')}
          />
        )}

        {activeTab === 'scanner' && (
          <ScannerView
            photos={photos}
            isSignedIn={Boolean(user)}
            onRequireSignIn={handleSignIn}
            onLogMatchEvidence={handleCopyMatchDetected}
            onOpenDashboard={(id) => {
              setSelectedPhotoId(id);
              setActiveTab('dashboard');
            }}
          />
        )}

        {activeTab === 'dashboard' && (
          <DashboardView
            photos={photos}
            selectedPhoto={selectedPhoto}
            onSelectPhoto={setSelectedPhotoId}
            evidenceLogs={evidenceLogs}
            onRunRiskScan={handleRunRiskScan}
            onRevokeSingle={handleRevokeSingle}
            onRevokeAll={handleRevokeAll}
            onSaveDeletionRequest={handleSaveDeletionRequest}
          />
        )}
      </main>

      {/* Google Account Modal */}
      {showAccountModal && user && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 no-print"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-sm w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center gap-3">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Google user'}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-blue-700 text-white font-bold flex items-center justify-center shrink-0">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-slate-900 truncate">
                  {user.displayName || 'Verified User'}
                </h3>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs text-slate-600">
              <div className="flex items-center justify-between">
                <span>Google Verification</span>
                <span className="font-semibold text-emerald-700 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Verified
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Protected Photos</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {photos.length}
                </span>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  await handleSignOut();
                  setShowAccountModal(false);
                }}
                className="flex-1 min-h-[44px] rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
              <button
                type="button"
                onClick={() => setShowAccountModal(false)}
                className="min-h-[44px] px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clean 4-Pillar Privacy Footer matching reference */}
      <footer className="hidden lg:block border-t border-slate-200 bg-white mt-8 no-print">
        <div className="max-w-6xl mx-auto px-6 py-4 grid grid-cols-4 gap-4 text-xs font-semibold text-slate-600">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-700" />
            <span>Hide. Protect.</span>
          </div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-700" />
            <span>Verify Ownership</span>
          </div>
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 text-blue-700" />
            <span>Detect Misuse</span>
          </div>
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-700" />
            <span>Take Control</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Thumb Navigation Bar */}
      {(user || activeTab === 'home') && (
        <nav
          aria-label={user ? 'Photo tools' : 'Explore public page sections'}
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 no-print"
        >
          <div className="grid grid-cols-4 items-center h-14 pb-safe">
            {(user ? navItems : publicNavItems).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (user) {
                      setActiveTab(item.id as AppTab);
                    } else {
                      document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                  className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    isActive ? 'text-[#d96832]' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
