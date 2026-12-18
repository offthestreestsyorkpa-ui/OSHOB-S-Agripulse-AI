/**
 * Payload-First Security TDD specification verifying adversarial attacks
 * must fail with PERMISSION_DENIED under firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  { id: 1, name: 'Unauthenticated list on /farmers', collection: '/farmers', operation: 'list', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email create on /farmers', collection: '/farmers/f1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Spoofed ownerId on /bookings create', collection: '/bookings/b1', operation: 'create', expected: 'PERMISSION_DENIED', payload: { ownerId: 'other-agent-uid' } },
  { id: 4, name: 'Ghost field injection (isVerifiedAdmin)', collection: '/farmers/f1', operation: 'create', expected: 'PERMISSION_DENIED', payload: { isVerifiedAdmin: true } },
  { id: 5, name: 'Self-assigned role credit_officer or admin in /users', collection: '/users/agent1', operation: 'create', expected: 'PERMISSION_DENIED', payload: { role: 'credit_officer' } },
  { id: 6, name: 'ID poisoning (>128 chars or spaces)', collection: '/farmers/invalid id!', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Client-forged createdAt timestamp', collection: '/fieldLogs/l1', operation: 'create', expected: 'PERMISSION_DENIED', payload: { createdAt: '2020-01-01T00:00:00Z' } },
  { id: 8, name: 'Non-officer snooping /farmers/{id}/private/contact', collection: '/farmers/other_farmer/private/contact', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Field agent self-approving a loan in /loans', collection: '/loans/ln1', operation: 'update', expected: 'PERMISSION_DENIED', payload: { status: 'Approved' } },
  { id: 10, name: 'Field agent confirming booking without coop_manager role', collection: '/bookings/b1', operation: 'update', expected: 'PERMISSION_DENIED', payload: { status: 'Confirmed' } },
  { id: 11, name: 'Mutating terminal Repaid loan status', collection: '/loans/ln_repaid', operation: 'update', expected: 'PERMISSION_DENIED', payload: { status: 'Disbursed' } },
  { id: 12, name: 'Mutating append-only /fieldLogs record', collection: '/fieldLogs/l1', operation: 'update', expected: 'PERMISSION_DENIED', payload: { summary: 'tampered' } },
];
