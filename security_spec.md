# IdentityShield AI — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Isolation**: Every `users/{userId}` document is strictly private to `request.auth.uid == userId`. No blanket signed-in reads or list queries are allowed on `users`.
2. **Photo Ownership**: Every `protected_photos/{photoId}` document must have `ownerId == request.auth.uid`, valid `id == photoId`, verified Google email (`request.auth.token.email_verified == true`), and server-enforced `createdAt`/`updatedAt == request.time`.
3. **Terminal Revocation Lock**: Once a `protected_photos/{photoId}` reaches `status == 'revoked'`, the document cannot be modified back to `'active'` or altered further.
4. **Master Gate for Evidence Logs**: Subcollection `protected_photos/{photoId}/evidence_logs/{logId}` requires the parent `protected_photos/{photoId}` document to exist and belong to `request.auth.uid`, and evidence logs are immutable once written (`update: false`).
5. **Relational Integrity on Deletion Requests**: `deletion_requests/{requestId}` requires an existing parent `protected_photos/{photoId}` owned by `request.auth.uid`.
6. **Strict Bounds**: Every string field enforces `.size() <= max`, numbers enforce `0 <= val <= 100`, and all IDs enforce `^[a-zA-Z0-9_\-]+$` and `<= 128` chars.

## 2. The "Dirty Dozen" Attack Payloads
1. **Shadow Field Injection on User**: Creating `/users/u1` with `{ ...validUser, isAdmin: true }` -> `PERMISSION_DENIED` (`hasOnly` rejects extra key).
2. **Unverified Email Write**: Creating `/protected_photos/p1` when `email_verified == false` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Photo**: Creating `/protected_photos/p1` with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"` -> `PERMISSION_DENIED`.
4. **Client Timestamp Forgery**: Creating `/protected_photos/p1` with `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
5. **Path-ID Poisoning**: Writing `/protected_photos/bad$$id!` or 1.5KB path ID -> `PERMISSION_DENIED` (`isValidId` rejects).
6. **PII Snooping**: Reading `/users/victim_uid` as `"attacker_uid"` -> `PERMISSION_DENIED`.
7. **Blanket List Scraping**: Listing `/protected_photos` without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`.
8. **Revocation Bypass (Terminal State Lock)**: Updating `/protected_photos/p1` from `status: 'revoked'` back to `status: 'active'` -> `PERMISSION_DENIED`.
9. **Immutable Field Tampering**: Updating `/protected_photos/p1` to change `fingerprintId` or `createdAt` -> `PERMISSION_DENIED`.
10. **Orphaned Evidence Log**: Creating `/protected_photos/nonexistent/evidence_logs/l1` -> `PERMISSION_DENIED` (`exists()`/`get()` Master Gate rejects).
11. **Value Poisoning on Match Score**: Updating `matchScore: 999` or `matchScore: "high"` -> `PERMISSION_DENIED`.
12. **Orphaned Deletion Request**: Creating `/deletion_requests/d1` referencing a `photoId` owned by another user -> `PERMISSION_DENIED`.
