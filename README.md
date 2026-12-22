# School Management System 2.1.0 (Offline-First PWA + Optional Firebase Sync)

A complete, maintainable School Management System built with React, TypeScript, Vite, Tailwind CSS v4, Dexie (IndexedDB), Firebase Auth/Firestore, and Express + Gemini API.

## Key Capabilities
- **Offline-first IndexedDB database** (`SchoolManagementSystemDB`) — all core workflows run without internet.
- **No Machine ID, no vendor license gate, no password-protected ZIP backups.**
- **Installable PWA** with service worker caching, icons, offline fallback, and in-app install prompt.
- **Exact C1–C8 academic calculation engine** in `src/domain/calculations.ts` with automated unit tests (`npm test`):
  - Monthly/CA ON (`Base × 0.80 + CA`) and OFF (`Base only`).
  - Classes 6–8 raw base `>= 33%` pass threshold (CA excluded).
  - Classes 9–10 component-wise pass marks with optional min-D compatibility rule.
  - Paired two-paper Bangla & English combination.
  - Fourth/optional subject surplus (`> 40`) and GP bonus (`max(GP - 2, 0)`), capped at `5.00`.
  - Competition ranking (`1, 1, 3`) for Results and tie-break (`total desc, GPA desc, roll asc`) for Promotion.
- **All 10 Core Modules**: Dashboard, Students (CSV import/export/print/history), Subjects, Marks Entry, All-Subject Marks Matrix, Results & A4 Marksheets, Guided Promotion & Archives/Alumni (atomic rollback), Privacy-Safe Public Result Lookup, Settings & Unencrypted JSON Backup/Restore, Bilingual BN/EN Help & About.
- **Optional Firebase Cloud Sync & Public Result Publication** with Google Sign-In, revision conflict detection, and hardened `firestore.rules`.
- **AI Assistant Tools** (server-side Express routes using `@google/genai` Interactions API):
  - Deep Academic Analysis (`gemini-4-carbon`, `thinking_level: "high"`).
  - Fast Notice & Workflow Drafting (`gemini-3.5-flash-lite`).
  - School Crest & Event Banner Generator (`gemini-nano-banana-3`) with 8 selectable aspect ratios (`1:1`, `2:3`, `3:2`, `3:4`, `4:3`, `9:16`, `16:9`, `21:9`).

## Commands
```bash
npm install
npm run dev      # Starts Express + Vite dev server on port 3000
npm test         # Runs academic calculation unit tests
npm run lint     # TypeScript type-check
npm run build    # Production Vite build + PWA service worker generation
npm start        # Runs production server
```
