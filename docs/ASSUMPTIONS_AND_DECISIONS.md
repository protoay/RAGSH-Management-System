# Assumptions and Decisions

1. **Local-First Primary Store**: IndexedDB via Dexie (`SchoolManagementSystemDB`) is the primary offline database so every core module works without network access after loading.
2. **Optional Cloud Sync**: Firebase Authentication (Google Sign-In) and Cloud Firestore are integrated strictly behind repository/sync adapters (`src/data/firebase/`) so local offline mode never blocks on cloud connectivity.
3. **No Machine ID / License / Locked ZIP**: As mandated, the application does not collect hardware identifiers, enforce vendor activation keys, or lock exported backups with fixed passwords.
4. **Authentication**:
   - Local offline mode uses a first-run administrator account setup hashed with Web Crypto PBKDF2-SHA256 (100,000 iterations + random salt). No permanent default PIN exists.
   - Online cloud mode uses Firebase Google Sign-In (`signInWithPopup`) with strict Firestore security rules.
5. **Paired Subjects (Bangla / English)**: Explicit `pairedSubjectGroup` configuration (`BANGLA`, `ENGLISH`, or custom) is authoritative. Name-based pattern detection (`detectPairedGroupByName`) is offered only as a creation convenience.
6. **CA Pass Rule**: `caPass` is stored and editable on every subject, but defaults to informational only (`gradingPolicy.enforceCaPass = false`) matching reference parity.
7. **Classes 9–10 Min D Compatibility**: Enabled by default (`seniorMinPassGradeD = true`) so passing every required component yields at least grade `D` (GP `1.00`).
8. **Fourth Subject Policy**: Surplus marks above `40` add to total marks; GPA bonus is `max(GP - 2, 0)` divided by compulsory unit count, capped at `5.00`. Missing optional subject sets `optionalPending` flag for review by default (`requireOptionalForComplete = false`).
9. **Public Result Safety**: Public lookups only read the minimized `PublicResultProjection` (school, exam/year, student name, class, section, roll, subject marks, total, GPA, grade, status, optional position). Private fields (guardian names, DOB, mobile, address, internal IDs) are excluded from the projection.
10. **Timezone**: Timestamps are stored as ISO UTC strings and displayed in `Asia/Dhaka` by default (configurable in Settings).
