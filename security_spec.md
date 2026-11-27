# TaleemERP Firestore Security Specification

## 1. Data Invariants
1. Every document write requires a Google-authenticated user (`request.auth != null`) with a verified email (`request.auth.token.email_verified == true`).
2. Super Admin operations (creating/archiving schools, creating/updating Admin & Principal `loginGmail`, modifying RBAC policies) are strictly restricted to bootstrapped Super Admin (`tronsmaster1@gmail.com` / `superadmin.taleem@gmail.com`).
3. Admin and Principal accounts can only read their own `adminsPrincipals` binding (`loginGmail == request.auth.token.email`) unless the caller is Super Admin.
4. Teachers/Staff can only read their own `teachers` profile (`loginGmail == request.auth.token.email`) or their campus records via `principalGmail` / bounded `authorizedGmails` (`<= 25`).
5. Every document ID must match `^[a-zA-Z0-9_\\-:]+$` (`<= 128` chars), and every string and array field enforces explicit `.size()` bounds.
6. Audit log entries (`auditLogs`) are append-only (`allow update, delete: if false;`).
7. Timestamps (`createdAt`, `updatedAt`) on Firestore writes must match `request.time`, and `createdAt` is immutable on updates.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/students/8A-801` (`request.auth == null`).
2. Unverified email spoof write to `/schools/sch-ghs-1` (`email_verified: false`).
3. Teacher attempting to create a school in `/schools/sch-fake` (not Super Admin).
4. Teacher attempting to modify `/adminsPrincipals/adm-hm-1` `loginGmail` (privilege escalation).
5. Shadow update injecting ghost field `isVerified: true` into `/students/8A-801`.
6. Resource poisoning injecting 2000-character string into document ID `/students/<2000chars>`.
7. Oversized `authorizedGmails` array (> 25 items) on `/admissionForms/adm-form-999`.
8. Oversized base64 `photoUrl` (> 250,000 bytes) on `/admissionForms/adm-form-999`.
9. Attempting to mutate an existing `/auditLogs/AUD-9001` record (`update` or `delete`).
10. Client-forged `createdAt` timestamp not equal to `request.time` on `/students/new-stu`.
11. Attempting to alter immutable `createdAt` during an `update` on `/admissionForms/adm-form-001`.
12. Unlisted query (`list`) on `/adminsPrincipals` by an unrelated Gmail not matching `loginGmail`.
