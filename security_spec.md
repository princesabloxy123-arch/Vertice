# Security Specification (Phase 0 TDD)

## 1. Data Invariants
- A `UserProfile` document at `/users/{userId}` can only be read by its owner (`request.auth.uid == userId`) or a verified admin (`pricianeoliveira85@gmail.com` or `/admins/{uid}`). Users cannot self-assign `role: "admin"` or inflate their own `productQuota`, `serviceQuota`, or `partnerStoreQuota`.
- A `Product` or `ServiceItem` can only be created by a verified signed-in user where `sellerId == request.auth.uid`, and can only be updated/deleted by that `sellerId` or an admin.
- An `Order` can only be read by its `buyerId`, its `sellerId`, or an admin. A buyer can only create orders with `buyerId == request.auth.uid`. Only the `sellerId` or an admin can mark the order as `dispatched` / update GPS coordinates (`currentLat`, `currentLng`, `dispatchedAt`).
- Once an `Order` reaches `deliveryStatus == "delivered"`, non-admin updates are blocked (terminal state lock).
- `PaymentConfig` documents contain NO secret keys and can only be modified by an admin.

## 2. Dirty Dozen Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated write to `/products/prod_1`.
2. Unverified email write to `/products/prod_1`.
3. User creating `/users/{uid}` with `role: "admin"` when not bootstrapped admin.
4. User updating `/users/{uid}` to increase their own `productQuota` from 5 to 999.
5. User A reading `/users/{userB}` PII/profile.
6. User A creating a product with `sellerId: "userB"` (identity spoofing).
7. User A updating User B's product `/products/prod_B`.
8. User injecting a ghost field `isFeaturedHack: true` on `/products/prod_1` (Shadow Update).
9. User injecting a 1.5KB junk document ID into `/products/{1500_char_id}` (ID poisoning).
10. Buyer updating their own order's `totalAmount` from `1000` to `1` after creation.
11. Uninvolved User C reading `/orders/order_A_B` belonging to Buyer A and Seller B.
12. Non-admin modifying `/paymentConfigs/stripe`.
