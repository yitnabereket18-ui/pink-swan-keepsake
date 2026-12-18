# Security Specification: Pink Swan Keepsake (Dual-Admin Portal)

## 1. Authorized Accounts & Admin Privileges
Only two verified email accounts are permitted to sign in and access any data in this application:
- `yitnabereket18@gmail.com` (Creator & Admin)
- `bruktawitwoubshet@gmail.com` (Co-Admin)

Both accounts possess **identical, unrestricted Admin privileges** to read, create, update, and delete records across `/keepsakes/{keepsakeId}` and all subcollections (`/memories`, `/voiceNotes`, `/dateIdeas`, `/quizQuestions`, `/loveNotes`, `/videos`, `/songs`, `/quizStats`, `/preferences`). All other email addresses are denied.

## 2. Data Invariants
1. Every document ID must satisfy `^[a-zA-Z0-9_\-]+$` (`1..128` chars).
2. Every read and write operation requires `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.token.email.lower()` strictly equal to `yitnabereket18@gmail.com` or `bruktawitwoubshet@gmail.com`.
3. Every write enforces strict schema validation (`keys().hasAll(...)`, `keys().hasOnly(...)`, `.size()` bounds, type checks, and `request.time` timestamp integrity) so shadow fields and oversized payloads are rejected.
4. No third-party or anonymous account may read, list, create, update, or delete any document.

## 3. Adversarial Test Vectors ("Dirty Dozen")
1. Unauthenticated read or write on `/keepsakes/pink_swan_main` -> `PERMISSION_DENIED`.
2. Authenticated user with a non-authorized email (e.g., `stranger@gmail.com`) reading `/keepsakes/pink_swan_main` -> `PERMISSION_DENIED`.
3. Authenticated user with matching email string but `email_verified: false` -> `PERMISSION_DENIED`.
4. Non-authorized user attempting to list `/keepsakes` or `/keepsakes/pink_swan_main/memories` -> `PERMISSION_DENIED`.
5. Either admin attempting to inject a shadow field (`extraRole: true`) -> `PERMISSION_DENIED`.
6. Attempting to create a memory, voice note, date idea, or quiz question with `ownerUid` different from `request.auth.uid` -> `PERMISSION_DENIED`.
7. Attempting to mutate `createdAt` or `ownerUid` on update -> `PERMISSION_DENIED`.
8. Client-spoofed `updatedAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`.
9. Oversized string or invalid category outside the allowed enum -> `PERMISSION_DENIED`.
10. Invalid document ID containing slashes or `> 128` characters -> `PERMISSION_DENIED`.
11. Quiz question with fewer than 2 or more than 4 options -> `PERMISSION_DENIED`.
12. `bruktawitwoubshet@gmail.com` creating, editing, and deleting records created by `yitnabereket18@gmail.com` -> `ALLOWED` (identical full admin control).
