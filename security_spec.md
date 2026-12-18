# AgriPulse Firestore Security Specification (Multi-Role Cooperative Edition)

## 1. Data Invariants
1. **Verified Auth & Cooperative Account Invariant**: All writes require `request.auth != null && request.auth.token.email_verified == true`. Shared cooperative reads on `/farmers`, `/bookings`, `/loans`, and `/fieldLogs` require either record ownership or a verified `/users/{uid}` account (`hasCoopAccount()`) or `isAdmin()`.
2. **Role Escalation Guard**: Staff creating `/users/{userId}` can only self-register as `'field_agent'` (or `'admin'` strictly if `isAdmin()`). Promotion to `'coop_manager'`, `'credit_officer'`, or `'admin'` is restricted exclusively to `isAdmin()`.
3. **PII Isolation Invariant**: `/users/{userId}` restricts `get` to `owner || isAdmin()`. `/farmers/{farmerId}` carries only a masked phone preview for shared co-op staff, while full raw farmer phone numbers live in `/farmers/{farmerId}/private/contact` readable strictly by `ownerId == uid || isCreditOfficer() || isAdmin()`.
4. **Role-Gated State Machines & Temporal Integrity**:
   - `/bookings/{bookingId}` starts strictly at `status == 'Requested'`; only `isCoopManager()` / `isAdmin()` may transition bookings to `'Confirmed'` or `'Completed'` (`affectedKeys` allowlisted), and terminal statuses (`'Completed'`, `'Cancelled'`) are immutable.
   - `/loans/{loanId}` starts strictly at `status == 'Pending Review'`; only `isCreditOfficer()` / `isAdmin()` may approve, disburse, decline, or mark loans repaid (`affectedKeys` allowlisted), and terminal statuses (`'Repaid'`, `'Declined'`) are immutable.
   - All creates enforce `createdAt == request.time`, and updates enforce immutable `ownerId` and `createdAt`.

## 2. The "Dirty Dozen+" Adversarial Payloads
1. Unauthenticated read/list on `/farmers`, `/bookings`, or `/loans`.
2. Unverified email (`email_verified: false`) attempt to create `/farmers/{id}` or `/bookings/{id}`.
3. Spoofed `ownerId` on `/farmers/{id}`, `/bookings/{id}`, or `/loans/{id}` create.
4. Shadow field injection (`isVerifiedAdmin: true` ghost key) on `/farmers/{id}` create.
5. Role self-escalation (`role: 'credit_officer'` or `'admin'`) by a field agent in `/users/{uid}`.
6. Oversized document ID poisoning (`150+` chars or invalid chars like `$`/spaces).
7. Client-forged timestamp (`createdAt` not matching `request.time`) on `/fieldLogs/{id}`.
8. Direct read/snooping on `/farmers/{id}/private/contact` by a non-owner Field Agent without Credit Officer/Admin clearance.
9. Field agent attempting to approve their own `/loans/{id}` (`status: 'Approved'`) without `credit_officer` role.
10. Non-manager attempting to confirm another user's tractor booking on `/bookings/{id}`.
11. Terminal state mutation on a `'Completed'` booking or `'Repaid'` loan.
12. Mutating append-only `/fieldLogs/{id}` or `/cropScans/{id}`.
