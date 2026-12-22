/**
 * Security Rule Verification Suite for IdentityShield AI
 * Verifies all 12 "Dirty Dozen" adversarial payloads against DRAFT_firestore.rules / firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update';
  expected: 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on User',
    path: '/users/u1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'keys().hasOnly() blocks shadow fields like isAdmin: true.',
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    path: '/protected_photos/p1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isVerifiedUser() mandates request.auth.token.email_verified == true.',
  },
  {
    id: 3,
    name: 'Identity Spoofing on Photo',
    path: '/protected_photos/p1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidProtectedPhoto enforces data.ownerId == request.auth.uid.',
  },
  {
    id: 4,
    name: 'Client Timestamp Forgery',
    path: '/protected_photos/p1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'createdAt == request.time blocks forged timestamps.',
  },
  {
    id: 5,
    name: 'Path-ID Poisoning',
    path: '/protected_photos/bad$$id!',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId enforces ^[a-zA-Z0-9_\\-]+$ and <= 128 chars.',
  },
  {
    id: 6,
    name: 'PII Snooping',
    path: '/users/victim_uid',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'isOwner(userId) restricts user profile reads strictly to owner.',
  },
  {
    id: 7,
    name: 'Blanket List Scraping',
    path: '/protected_photos',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow list enforces resource.data.ownerId == request.auth.uid.',
  },
  {
    id: 8,
    name: 'Revocation Bypass (Terminal State Lock)',
    path: '/protected_photos/p1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'existing().status == active prevents reactivation after revocation.',
  },
  {
    id: 9,
    name: 'Immutable Field Tampering',
    path: '/protected_photos/p1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'fingerprintId, hiddenCode, shortCode, createdAt are locked equal to existing().',
  },
  {
    id: 10,
    name: 'Orphaned Evidence Log',
    path: '/protected_photos/nonexistent/evidence_logs/l1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Master Gate exists() and get() verify parent photo ownership.',
  },
  {
    id: 11,
    name: 'Value Poisoning on Match Score',
    path: '/protected_photos/p1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidProtectedPhoto enforces matchScore is number in [0, 100].',
  },
  {
    id: 12,
    name: 'Orphaned Deletion Request',
    path: '/deletion_requests/d1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'exists() and get() verify referenced photoId belongs to request.auth.uid.',
  },
];
