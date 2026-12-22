export type AppTab = 'home' | 'login' | 'protect' | 'viewer' | 'scanner' | 'dashboard';

export type ProtectStep = 1 | 2 | 3;

export type PhotoStatus = 'active' | 'revoked';

export type EvidenceEventType =
  | 'screenshot_attempt'
  | 'download_blocked'
  | 'copied_photo_match'
  | 'ai_deletion_sent'
  | 'access_revoked';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ExpiryMode = 'unlimited' | '10m' | 'view_once';

export interface ProtectedPhoto {
  id: string;
  ownerId: string;
  senderName: string;
  receiverName: string;
  receiverEmail: string;
  photoName: string;
  fileSizeLabel: string;
  shortCode: string;
  hiddenCode: string;
  fingerprintId: string;
  perceptualHash: string;
  status: PhotoStatus;
  matchScore: number;
  googlePhotosRisk: number;
  googleDriveRisk: number;
  gmailRisk: number;
  evidenceCount: number;
  sourceApp: string;
  expiryMode: ExpiryMode;
  viewsUsed: number;
  shareChain: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EvidenceLog {
  id?: string;
  photoId: string;
  ownerId: string;
  eventType: EvidenceEventType;
  actorLabel: string;
  sourceApp: string;
  matchPercentage: number;
  details: string;
  createdAt?: unknown;
}

export interface DeletionRequestRecord {
  id: string;
  ownerId: string;
  photoId: string;
  provider: 'gemini' | 'chatgpt';
  targetPlatform: string;
  messageText: string;
  createdAt?: unknown;
}
