# Security Specification for Marcaí (Salon App)

## 1. Data Invariants
- Anyone (public client) can create appointments in `/appointments` (public booking page for salon customers).
- Public clients can read active `/services`, `/professionals`, `/config` to display the booking flow and salon details.
- Staff / Salon Admin manage `/products`, `/stockTransactions`, `/financial`, `/clients`, `/appointments`, `/services`, `/professionals`, `/config`.

## 2. Dirty Dozen Payloads
1. Injecting oversized string (>500 chars) in appointment clientName.
2. Writing negative prices or negative appointment duration.
3. Updating appointment status to illegal arbitrary string.
4. Writing financial records with unknown transaction types.
5. Modifying config without valid permissions.
6. Injecting malicious non-alphanumeric IDs.
7. Unauthenticated wipe of salon configuration.
8. Injecting extra shadow fields in products.
9. Writing stock transaction with negative quantity or invalid type.
10. Creating client profile with corrupted numeric counters.
11. Modifying immutable createdAt fields.
12. Attempting unauthorized batch deletes.

## 3. Test Runner
Verified via security rules assertions and structure checks in `DRAFT_firestore.rules`.
