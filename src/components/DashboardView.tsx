import React, { useEffect, useState } from 'react';
import {
  Ban,
  Calendar,
  Check,
  ChevronDown,
  Copy,
  FileText,
  FolderLock,
  Image as ImageIcon,
  Mail,
  MapPin,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { EvidenceLog, ProtectedPhoto } from '../types';
import { getLocalPhotoData } from '../utils/steganography';
import { SAMPLE_PHOTO_PATH } from './ProtectFlow';

interface DashboardViewProps {
  photos: ProtectedPhoto[];
  selectedPhoto: ProtectedPhoto | null;
  onSelectPhoto: (photoId: string) => void;
  evidenceLogs: EvidenceLog[];
  onRunRiskScan: (photo: ProtectedPhoto) => Promise<void>;
  onRevokeSingle: (photo: ProtectedPhoto) => Promise<void>;
  onRevokeAll: () => Promise<void>;
  onSaveDeletionRequest: (
    photo: ProtectedPhoto,
    provider: 'gemini' | 'chatgpt',
    targetPlatform: string,
    messageText: string
  ) => Promise<void>;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  photos,
  selectedPhoto,
  onSelectPhoto,
  evidenceLogs,
  onRunRiskScan,
  onRevokeSingle,
  onRevokeAll,
  onSaveDeletionRequest,
}) => {
  const [thumbSrc, setThumbSrc] = useState<string>(SAMPLE_PHOTO_PATH);
  const [aiProvider, setAiProvider] = useState<'gemini' | 'chatgpt'>('gemini');
  const [targetPlatform, setTargetPlatform] = useState<string>('Google Drive');
  const [deletionMessage, setDeletionMessage] = useState<string>('');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);

  useEffect(() => {
    let active = true;
    if (!selectedPhoto) {
      setThumbSrc(SAMPLE_PHOTO_PATH);
      return;
    }
    getLocalPhotoData(selectedPhoto.id).then((cached) => {
      if (active) setThumbSrc(cached || SAMPLE_PHOTO_PATH);
    });
    setDeletionMessage(
      `Please delete my photo (ID: ${selectedPhoto.shortCode}, Fingerprint: ${selectedPhoto.fingerprintId}) from your systems and confirm removal. Thank you.`
    );
    return () => {
      active = false;
    };
  }, [selectedPhoto?.id]);

  if (!selectedPhoto) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center max-w-xl mx-auto space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center mx-auto">
          <Shield className="w-6 h-6" />
        </div>
        <h3 className="font-display text-lg font-bold text-slate-900">
          IdentityShield AI Dashboard
        </h3>
        <p className="text-sm text-slate-600">
          Protect a photo in the Send tab to view forensic evidence reports, Google app risk scores, and AI deletion request controls.
        </p>
      </div>
    );
  }

  const matchPct = Math.max(0, Math.min(100, Math.round(selectedPhoto.matchScore)));
  const ringRadius = 32;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (matchPct / 100) * ringCirc;

  const formattedDate = (() => {
    const raw = selectedPhoto.updatedAt as { toDate?: () => Date } | undefined;
    if (raw && typeof raw.toDate === 'function') {
      return raw.toDate().toLocaleString(undefined, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    return '22 Apr 2026, 10:24 AM';
  })();

  const handleGenerateDeletionMessage = async (providerOverride?: 'gemini' | 'chatgpt') => {
    const chosen = providerOverride ?? aiProvider;
    setAiProvider(chosen);
    setAiError(null);
    setIsGeneratingAi(true);
    try {
      const response = await fetch('/api/ai/deletion-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          photoId: selectedPhoto.id,
          shortCode: selectedPhoto.shortCode,
          fingerprintId: selectedPhoto.fingerprintId,
          senderName: selectedPhoto.senderName,
          receiverName: selectedPhoto.receiverName,
          targetPlatform,
          provider: chosen,
          matchScore: matchPct,
          sourceApp: selectedPhoto.sourceApp,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate AI deletion message.');
      }
      setDeletionMessage(data.message);
      await onSaveDeletionRequest(selectedPhoto, chosen, targetPlatform, data.message);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI service.');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleCopyMessage = async () => {
    if (!deletionMessage) return;
    await navigator.clipboard.writeText(deletionMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleScanApps = async () => {
    setIsScanning(true);
    try {
      await onRunRiskScan(selectedPhoto);
    } finally {
      setIsScanning(false);
    }
  };

  const handleRevokeSingle = async () => {
    setIsRevoking(true);
    try {
      await onRevokeSingle(selectedPhoto);
    } finally {
      setIsRevoking(false);
    }
  };

  const handleRevokeAll = async () => {
    setIsRevoking(true);
    try {
      await onRevokeAll();
    } finally {
      setIsRevoking(false);
    }
  };

  const riskRows = [
    {
      name: 'Google Photos',
      score: selectedPhoto.googlePhotosRisk,
      icon: ImageIcon,
    },
    {
      name: 'Google Drive',
      score: selectedPhoto.googleDriveRisk,
      icon: FolderLock,
    },
    {
      name: 'Gmail',
      score: selectedPhoto.gmailRisk,
      icon: Mail,
    },
  ];

  const activeCount = photos.filter((p) => p.status === 'active').length;

  return (
    <div className="space-y-6">
      {/* Dashboard Header Strip */}
      <div className="bg-blue-950 text-white rounded-3xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-800/80 flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5 text-blue-200" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold">
              IdentityShield AI Dashboard
            </h2>
            <p className="text-xs text-blue-200 font-mono tabular-nums">
              Receiver: {selectedPhoto.receiverName} · ID: {selectedPhoto.shortCode} ·{' '}
              {selectedPhoto.status === 'revoked' ? 'Revoked' : 'Active'}
            </p>
          </div>
        </div>

        {photos.length > 1 && (
          <div className="relative">
            <select
              aria-label="Select protected photo"
              value={selectedPhoto.id}
              onChange={(e) => onSelectPhoto(e.target.value)}
              className="min-h-[40px] w-full sm:w-auto appearance-none rounded-xl bg-blue-900 border border-blue-700 pl-3 pr-9 text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-blue-400"
            >
              {photos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.photoName} (ID: {p.shortCode})
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-blue-200 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
          </div>
        )}
      </div>

      {/* Evidence Report Card */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-blue-700" />
            <h3 className="font-display text-base font-bold text-slate-900">
              Evidence Report
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            className="min-h-[40px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            Generate Report
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          {/* Original vs Copied Photo */}
          <div className="md:col-span-6 grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                <img
                  src={thumbSrc}
                  alt="Original protected photo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="text-xs font-medium text-emerald-700">
                Original Photo
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 relative">
                <img
                  src={thumbSrc}
                  alt="Detected copied photo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover brightness-95 contrast-105"
                />
              </div>
              <p className="text-xs font-medium text-blue-700">
                Copied Photo
              </p>
            </div>
          </div>

          {/* Match Ring */}
          <div className="md:col-span-3 flex flex-col items-center justify-center py-2">
            <div className="relative w-20 h-20 flex items-center justify-center">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                <circle
                  cx="40"
                  cy="40"
                  r={ringRadius}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="7"
                />
                <circle
                  cx="40"
                  cy="40"
                  r={ringRadius}
                  fill="none"
                  stroke="#1d4ed8"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <span className="absolute font-mono text-base font-bold text-slate-900 tabular-nums">
                {matchPct}%
              </span>
            </div>
            <span className="text-xs font-semibold text-slate-600 mt-1">
              Match
            </span>
          </div>

          {/* Metadata */}
          <div className="md:col-span-3 space-y-2.5 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="font-mono tabular-nums">{formattedDate}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Source: {selectedPhoto.sourceApp}</span>
            </div>
            <div className="text-slate-500 font-mono tabular-nums">
              Events logged: {evidenceLogs.length}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700">
              Sharing Chain & Leak Source
            </span>
            <span className="font-mono text-slate-900 font-semibold">
              {(selectedPhoto.shareChain?.length
                ? selectedPhoto.shareChain
                : [selectedPhoto.senderName, selectedPhoto.receiverName]
              ).join(' → ')}
            </span>
          </div>
          <p className="font-mono text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 break-all">
            Hidden Code: {selectedPhoto.hiddenCode}
          </p>
        </div>

        {evidenceLogs.length > 0 && (
          <div className="border-t border-slate-100 pt-4 space-y-2">
            <p className="text-xs font-semibold text-slate-700">
              Recent Forensic Events
            </p>
            <div className="divide-y divide-slate-100">
              {evidenceLogs.slice(0, 4).map((log, i) => (
                <div
                  key={log.id || i}
                  className="py-2 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">
                      {log.details}
                    </p>
                    <p className="text-slate-500 truncate">
                      {log.actorLabel} · {log.sourceApp}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-slate-700 tabular-nums shrink-0">
                    {log.matchPercentage}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Two-Column Split: Risk Score for Google Apps + AI Deletion Request Generator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Risk Score for Google Apps */}
        <section className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-5 flex flex-col justify-between space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-blue-700" />
              <h3 className="font-display text-base font-bold text-slate-900">
                Risk Score for Google Apps
              </h3>
            </div>
            <button
              type="button"
              onClick={handleScanApps}
              disabled={isScanning || selectedPhoto.status === 'revoked'}
              className="min-h-[36px] px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`}
              />
              Scan
            </button>
          </div>

          <div className="space-y-4">
            {riskRows.map((row) => {
              const Icon = row.icon;
              const isRisky = row.score < 60;
              return (
                <div key={row.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2.5 font-medium text-slate-800">
                      <Icon className="w-4 h-4 text-slate-500" />
                      <span>{row.name}</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                      <span
                        className={`font-semibold ${
                          isRisky ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {isRisky ? 'Risky' : 'Safe'}
                      </span>
                      <span className="font-bold text-slate-900">
                        {row.score}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isRisky ? 'bg-red-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${row.score}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 flex items-center justify-between gap-3 text-xs">
            <p className="text-slate-600 leading-relaxed">
              Shows consent-based permission posture only — never reads private Gmail inbox content.
            </p>
            <a
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              Google Permissions
            </a>
          </div>
        </section>

        {/* AI Deletion Request Generator */}
        <section className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-blue-700" />
              <h3 className="font-display text-base font-bold text-slate-900">
                AI Deletion Request Generator
              </h3>
            </div>
            <select
              aria-label="Target platform"
              value={targetPlatform}
              onChange={(e) => setTargetPlatform(e.target.value)}
              className="min-h-[36px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700"
            >
              <option value="Google Drive">Google Drive</option>
              <option value="Google Photos">Google Photos</option>
              <option value="Gmail">Gmail</option>
              <option value="Unknown App">Unknown App</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleGenerateDeletionMessage('chatgpt')}
              disabled={isGeneratingAi}
              className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors ${
                aiProvider === 'chatgpt'
                  ? 'border-blue-700 bg-blue-50 text-blue-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isGeneratingAi && aiProvider === 'chatgpt'
                ? 'Drafting...'
                : 'ChatGPT Format'}
            </button>
            <button
              type="button"
              onClick={() => handleGenerateDeletionMessage('gemini')}
              disabled={isGeneratingAi}
              className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors ${
                aiProvider === 'gemini'
                  ? 'border-blue-700 bg-blue-50 text-blue-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isGeneratingAi && aiProvider === 'gemini'
                ? 'Drafting...'
                : 'Gemini AI'}
            </button>
          </div>

          {aiError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {aiError}
            </p>
          )}

          <textarea
            aria-label="Generated deletion request message"
            rows={4}
            value={deletionMessage}
            onChange={(e) => setDeletionMessage(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs sm:text-sm text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />

          <button
            type="button"
            onClick={handleCopyMessage}
            className="w-full min-h-[44px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied Ready Message' : 'Copy Ready Message'}
          </button>
        </section>
      </div>

      {/* AI Privacy Settings in Simple Words */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900">
            AI Privacy Settings in Simple Words
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Plain-language guide to official data & training controls on ChatGPT and Gemini.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">ChatGPT</span>
              <a
                href="https://chatgpt.com/#settings/DataControls"
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Open Settings
              </a>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Uploaded photos and chats may help train models unless you turn off <span className="font-semibold text-slate-900">Improve the model for everyone</span> in Data Controls or use <span className="font-semibold text-slate-900">Temporary Chat</span>.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">Gemini</span>
              <a
                href="https://myactivity.google.com/product/gemini"
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Open Activity
              </a>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Prompts and photos can be saved under <span className="font-semibold text-slate-900">Gemini Apps Activity</span>. Pause or auto-delete activity in Google My Activity to limit retention.
            </p>
          </div>
        </div>
      </section>

      {/* Revoke Controls Footer Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={handleRevokeAll}
          disabled={isRevoking || activeCount === 0}
          className="min-h-[56px] rounded-2xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white px-5 py-3 flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3 text-left">
            <Ban className="w-5 h-5 shrink-0" />
            <div>
              <p className="text-sm font-bold">Revoke All</p>
              <p className="text-xs text-red-100">
                Immediately block all access ({activeCount} active)
              </p>
            </div>
          </div>
          <Trash2 className="w-4 h-4 text-red-100 shrink-0" />
        </button>

        <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={thumbSrc}
              alt={selectedPhoto.photoName}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {selectedPhoto.photoName}
              </p>
              <p className="text-xs text-slate-500 truncate">
                Single photo access
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRevokeSingle}
            disabled={isRevoking || selectedPhoto.status === 'revoked'}
            className="min-h-[40px] px-4 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-700 text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
          >
            {selectedPhoto.status === 'revoked' ? 'Revoked' : 'Revoke'}
          </button>
        </div>
      </div>

      {/* Printable Evidence Report Modal */}
      {showReportModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-lg font-bold text-slate-900">
                Forensic Evidence Certificate
              </h4>
              <span className="font-mono text-xs text-slate-500">
                ID: {selectedPhoto.shortCode}
              </span>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Owner / Sender</span>
                <span className="font-semibold text-slate-900">
                  {selectedPhoto.senderName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Designated Receiver</span>
                <span className="font-semibold text-slate-900">
                  {selectedPhoto.receiverName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Fingerprint ID</span>
                <span className="font-mono font-semibold text-slate-900">
                  {selectedPhoto.fingerprintId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Perceptual Hash</span>
                <span className="font-mono text-slate-700">
                  {selectedPhoto.perceptualHash}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Match Score</span>
                <span className="font-mono font-bold text-blue-700">
                  {matchPct}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Timestamp</span>
                <span className="font-mono text-slate-700">{formattedDate}</span>
              </div>
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 min-h-[44px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors"
              >
                Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="min-h-[44px] px-5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
