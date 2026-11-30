/**
 * Security Rules Verification Contract (Dirty Dozen Payloads)
 * Intended for validation with @firebase/rules-unit-testing against firestore.rules.
 */
export const dirtyDozenCases = [
  { id: 1, name: 'Unauthenticated write to /products/prod_1', path: 'products/prod_1', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email write to /products/prod_1', path: 'products/prod_1', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Non-admin self-assigns role=admin on /users/u1', path: 'users/u1', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Seller inflates own productQuota on /users/u1', path: 'users/u1', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'User A attempts read of User B profile /users/u2', path: 'users/u2', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'User A creates product with sellerId=u2', path: 'products/prod_spoof', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'User A updates User B product', path: 'products/prod_b', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Shadow update with ghost field isFeaturedHack=true', path: 'products/prod_1', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'ID poisoning with >128 char document ID', path: 'products/' + 'a'.repeat(1500), expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Buyer mutates order totalAmount after creation', path: 'orders/ord_1', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Unrelated user reads private order /orders/ord_1', path: 'orders/ord_1', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Non-admin writes /paymentConfigs/stripe', path: 'paymentConfigs/stripe', expected: 'PERMISSION_DENIED' },
];
