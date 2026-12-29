# DREAVIQUE Security Specification (Phase 0)

## Data Invariants
1. Every document in `/users/{userId}` can only be read, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` and `email_verified == true`.
2. Private vision boards (`/boards/{boardId}`) and their elements (`/boards/{boardId}/elements/{elementId}`) are accessible only to their `ownerId`. Only boards with `isPublic == true` permit direct `get` and element `list` reads for share links.
3. Board elements cannot be created unless the parent `/boards/{boardId}` document exists and belongs to `request.auth.uid`.
4. Milestones (`/goals/{goalId}/milestones/{milestoneId}`) cannot be created unless the parent `/goals/{goalId}` document exists and belongs to `request.auth.uid`.
5. All `ownerId` and `createdAt` fields are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. Every collection enforces strict allowed keys (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), type guards, numeric bounds, and string `.size()` limits.
7. Every `allow list` query rule enforces `resource.data.ownerId == request.auth.uid` (or parent `isPublic == true` for shared board elements).
8. Document ID path variables are validated with `isValidId(id)` matching `^[a-zA-Z0-9_\-]+$` (max 128 chars) on single-document operations.

## Dirty Dozen Adversarial Payloads
1. Cross-user profile read (`GET /users/other_uid`) -> `PERMISSION_DENIED`.
2. Identity spoofing on goal creation (`ownerId: "victim_uid"`) -> `PERMISSION_DENIED`.
3. Shadow field injection on profile create (`isAdmin: true`) -> `PERMISSION_DENIED`.
4. Unverified email write attempt (`email_verified: false`) -> `PERMISSION_DENIED`.
5. Oversized title string poisoning (`title: "a".repeat(2000)`) -> `PERMISSION_DENIED`.
6. Invalid ID path variable (`boardId: "../evil"`) -> `PERMISSION_DENIED`.
7. Out-of-range progress value (`progress: 999`) -> `PERMISSION_DENIED`.
8. Client-forged `createdAt` timestamp on create -> `PERMISSION_DENIED`.
9. Mutating immutable `ownerId` on board update -> `PERMISSION_DENIED`.
10. Blanket list query without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`.
11. Reading elements of a private board owned by another user -> `PERMISSION_DENIED`.
12. Creating a milestone under a non-existent or unowned goal -> `PERMISSION_DENIED`.
