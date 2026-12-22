# AI STUDIO MASTER BUILD SPECIFICATION
## School Management System 2.1.0 — Functional-Parity Rebuild + Offline/Online Upgrade

**Document purpose:** This is the complete product, functional, data, UX, architecture, implementation, and acceptance specification to upload into Google AI Studio Build mode. It is intended to replace the unavailable original ZIP as the build brief. The coding agent must treat this document as the primary requirements source.

**Reference package analyzed:** `School Management System Setup 2.1.0n2.zip`  
**Reference product/version:** School Management System 2.1.0  
**Reference analysis method:** Static inspection of the packaged Electron/ASAR application source and UI markup; the installer was not executed.  
**Target rebuild:** A new, maintainable school-management application with the same core academic workflows, without the original archive password, machine-ID binding, or vendor license gate.  
**Target delivery:** Offline-first installable web app (PWA) that works on Windows desktop and Chrome; optional hosted online mode; later optional Windows `.exe` wrapper using Electron.  
**Document date:** 22 December 2026.

---

# PART A — START HERE: INSTRUCTIONS TO THE AI STUDIO AGENT

## A1. Your role

Act as a senior full-stack software architect, product engineer, database designer, UI/UX designer, QA engineer, and release engineer. Build a real, usable application—not a static mockup, screenshot, demo, or collection of non-working buttons.

Read this entire specification before writing code. Convert it into an implementation plan, then implement the application in working increments. Preserve every mandatory feature and the business rules described below. Do not silently omit a module because the project is large.

## A2. Product objective

Build a new School Management System that reproduces the important workflows and result behavior of the analyzed School Management System 2.1.0, while improving maintainability and adding the following requested capabilities:

1. **No password-protected ZIP:** project exports and backups must not be locked behind a fixed archive password.
2. **No Machine ID:** do not collect, calculate, store, or require a hardware/device Machine ID.
3. **No vendor license key / activation gate:** do not block core functions behind a vendor license. Provide ordinary institution/admin setup instead.
4. **Offline-first:** all core school operations must work without internet after the app has been loaded/installed and its data initialized.
5. **Online mode:** when configured and connected, allow authorized users to use the same institution data across devices and optionally publish results through a genuine hosted public-result page.
6. **Installable desktop experience:** deliver a PWA that can be installed from Chrome on Windows. Keep the codebase suitable for a later Electron wrapper and Windows installer.
7. **Customizable:** school name, logo, address, EIIN, academic years, classes, sections, exams, grading policy, print layout, and publication settings must be editable.
8. **GitHub-ready:** keep the project structured, documented, and suitable for two-way GitHub synchronization and deployment.

## A3. Mandatory build rules

- Do not return only a plan. Start building the working application after the plan is established.
- Do not create a fake dashboard with hard-coded numbers. Dashboard values must come from persisted records.
- Do not leave buttons, menus, filters, import/export actions, or form submissions as placeholders.
- Do not use mock data as the production data source. Demo data may exist only behind an explicit “Load sample data” action and must be removable.
- Do not silently change the grading, GPA, optional-subject, marksheet, or promotion rules in this document.
- Put all academic calculations in a tested domain/service layer, not inside React components.
- Keep UI components, business logic, data repositories, sync logic, and print templates separate.
- Implement form validation, loading states, empty states, error messages, confirmation dialogs, and success feedback.
- Use UUIDs for entity IDs. Never use student roll number as a database primary key.
- Use a schema version and explicit migrations. Never overwrite data during a schema upgrade without backup.
- For every destructive action, show what will be deleted/changed and require confirmation.
- Never expose private student/guardian data on a public result page.
- Use environment variables for secrets. Never commit API keys, service-account keys, passwords, or private signing keys to GitHub.
- Do not install unnecessary paid services. Use a provider adapter so the app can run locally without any cloud provider.
- Prefer a simple, reliable first release over complex enterprise architecture, but do not omit basic authentication, authorization, validation, backup, or student-data privacy.
- If something is ambiguous, follow the defaults in this document and record the assumption in `docs/ASSUMPTIONS_AND_DECISIONS.md`. Do not stop to ask many questions.

## A4. Required deliverables inside the generated project

Create and maintain at least these files/folders (adjust names if framework requires, but retain the separation):

```text
school-management-system/
  README.md
  docs/
    PRODUCT_REQUIREMENTS.md
    ARCHITECTURE.md
    DATA_DICTIONARY.md
    GRADING_AND_PROMOTION_RULES.md
    ASSUMPTIONS_AND_DECISIONS.md
    DEPLOYMENT.md
    USER_GUIDE.md
  src/
    app/                 # routes, app shell, navigation
    components/          # reusable UI components
    features/
      dashboard/
      students/
      subjects/
      marks-entry/
      marks-matrix/
      results/
      promotion/
      public-result/
      settings/
      help/
    domain/              # pure calculations and policies
    data/
      repositories/      # local and cloud adapters
      migrations/
      sync/
      validation/
    print/               # A4 marksheet, result sheet, merit sheet
    styles/
    tests/
  public/
    manifest.webmanifest
    icons/
    offline.html
  scripts/
  .env.example
```

Also provide:
- A working local-development command and production build command.
- A PWA manifest, service worker, icons/placeholders, offline fallback, and install instructions.
- Automated unit tests for the grade/GPA/ranking/promotion engine.
- Sample fixture data and expected result outputs used only for tests.
- A backup/export format and a documented restore procedure.
- Deployment and GitHub synchronization instructions.

## A5. Technology direction

Use the following unless the AI Studio runtime imposes a specific compatible alternative:

- Frontend: React + TypeScript.
- Build: Vite or the platform-supported equivalent.
- Styling: Tailwind CSS or a well-structured CSS design system.
- Routing: React Router or equivalent.
- Local offline persistence: IndexedDB using Dexie (preferred) or an equivalent robust browser database.
- Offline assets: service worker / PWA caching.
- Online backend: Firebase Authentication + Cloud Firestore is the simplest AI Studio-native option. Keep it behind repository/provider interfaces so it can be replaced later.
- Domain calculations: pure TypeScript functions with unit tests.
- Forms: schema-based validation (Zod or equivalent).
- IDs: `crypto.randomUUID()` with a safe fallback.
- Date/time: store UTC timestamps; display in `Asia/Dhaka` by default, with the institution timezone configurable.
- Desktop packaging later: Electron wrapper around the built PWA/web app. Do not make the first release dependent on Electron.

### A5.1 Local-first architecture

The local IndexedDB database must be the working data store for offline operations. The UI must not require a network request to open Dashboard, Students, Subjects, Marks Entry, Results, Promotion preview, Settings, or local backups.

Use a repository interface such as:

```ts
interface SchoolRepository {
  getSettings(): Promise<SchoolSettings>;
  saveSettings(value: SchoolSettings): Promise<void>;
  listStudents(filter?: StudentFilter): Promise<Student[]>;
  saveStudent(value: Student): Promise<void>;
  deleteStudent(id: string): Promise<void>;
  listSubjects(filter?: SubjectFilter): Promise<Subject[]>;
  saveSubject(value: Subject): Promise<void>;
  listMarks(filter: MarksFilter): Promise<MarkRecord[]>;
  saveMarks(values: MarkRecord[]): Promise<void>;
  getArchive(year: string): Promise<AcademicArchive | null>;
}
```

Create a `LocalIndexedDbRepository` and an optional `CloudRepository` or sync adapter. UI pages must depend on the interface, not directly on Firestore or IndexedDB.

### A5.2 Online/offline behavior

**Offline mode:**
- All core modules read/write local IndexedDB.
- App shell and static assets are cached so the installed PWA can reopen without internet.
- The user can export a complete JSON backup and restore it locally.
- Show a clear `Offline / Local data` status.
- Do not show a false “Synced” state.

**Online mode:**
- The user signs into an institution account.
- Authorized changes are saved locally first and added to a sync outbox.
- When online, the sync engine sends queued changes to the cloud backend and records acknowledgement.
- Show `Online`, `Pending sync`, `Synced`, or `Sync error` status accurately.
- Provide a manual “Sync now” action.
- Do not lose local changes if the network fails.
- Public result access must use a narrowly scoped, read-only published-result projection; never give the public page direct access to the full school database.

**Conflict policy for first release:**
- Every record has `id`, `createdAt`, `updatedAt`, `updatedBy`, and `revision`/version metadata.
- Use last-write-wins only for low-risk settings fields, and surface conflicts for marks, student identity, and promotion changes.
- Never silently overwrite a newer marks record from another device.
- Provide a conflict screen or safe manual resolution flow before accepting conflicting mark/promotion data.
- Keep an audit entry for online-synced changes.

### A5.3 Hosting and GitHub

- Connect the generated project to GitHub using AI Studio's GitHub integration when available.
- Commit a clean initial project and then make small, reviewable commits.
- GitHub is source control, not a database and not automatically a secure backend.
- For an online full-stack deployment, use the AI Studio-supported publish route (for example Cloud Run) or a separately configured host/backend. For a static-only PWA, a static host can serve the frontend, but cloud data/auth still requires a backend.
- Do not promise that hosting, database, or domain usage will remain free forever. Configure usage limits/budgets and verify the current provider quota/pricing before production use.
- Never deploy demo credentials or sample student PII.

## A6. Google AI Studio capability and delivery boundary

Use Google AI Studio **Build mode** to generate and maintain the web application. Current official documentation describes Build mode as creating web apps with a React frontend and Node.js server runtime, supporting GitHub import/two-way synchronization, downloadable project ZIP, and deployment to Cloud Run. Firebase integration can provision Authentication and Cloud Firestore for supported apps. Actual account availability, quotas, regions, and billing requirements can change; verify them in the user's own account before enabling a cloud service.

Important boundary: this project should first be built as a web/PWA application in AI Studio. A Windows `.exe` installer is a separate packaging step; the later Electron wrapper section is intentionally a follow-on task, not a claim that the AI Studio preview itself is a Windows installer. A GitHub repository is source control; it does not, by itself, provide a secure database, authentication, or online synchronization.

Official references for the agent to consult when needed:
- Google AI Studio Build mode: https://ai.google.dev/gemini-api/docs/aistudio-build-mode
- Firebase integration for AI Studio apps: https://firebase.google.com/docs/ai-assistance/ai-studio-integration
- Deploy from AI Studio to Cloud Run: https://codelabs.developers.google.com/deploy-from-aistudio-to-run

---

# PART B — PRODUCT REQUIREMENTS AND FEATURE PARITY

## B1. Product scope

This is an academic school-management application focused on:
- Institution and academic-year setup.
- Student records and student history.
- Subjects and mark distribution.
- Exam marks entry and all-subject marks matrix.
- Automated subject and overall results.
- GPA, grades, pass/fail, merit position, marksheets, tabulation and print/export.
- End-of-year promotion, retention, pass-out, TC/leave, alumni, and archive.
- Public result lookup with publication controls.
- Settings, backup/restore, help and about.

The reference package did **not** contain implemented modules for attendance, fee collection/accounts, payroll, library, transport, timetable, SMS/email gateway, or teacher HR. Do not pretend those modules are part of the reference parity scope. They may be added later as separate enhancements, but do not delay the parity release to build them.

## B2. User roles and access

Keep the first release simple:

1. **Institution Admin:** full management access, setup, student/subject/marks/result/promotion/settings/backup.
2. **Teacher (optional in first release):** assigned classes/subjects only; may enter marks if enabled by admin.
3. **Public Result Visitor:** read-only access to explicitly published result fields only; no login required only for the public query page.

If role management would delay the local-first first release, start with a single administrator account and implement the role-ready data model. Do not ship an unauthenticated online admin panel.

## B3. Main navigation and modules

Use a persistent left sidebar or compact responsive navigation plus top header. Each module must have a working route and breadcrumb/title. Required modules:

### 1. Dashboard

Display live summaries sourced from the database:
- Total active students.
- Total classes and sections.
- Current academic year and selected examination.
- Number of students with marks entered.
- Pass, fail and incomplete counts for selected exam/class/section.
- Class/section summary cards or chart.
- Quick actions: Add Student, Add Subject, Enter Marks, View Results, Backup.

Filters: academic year, exam, class, section where applicable. Empty state should guide the user to set up the school year/classes and add students.

### 2. Students

Required actions: add, view, edit, delete, search, filter, import CSV, export CSV, print student list, open student history.

Student fields:
- `id` (UUID, internal key)
- `academicYear`
- `class`
- `section`
- `roll` (string/numeric display, unique within class + section + academic year)
- `name` (required)
- `fatherName`
- `motherName`
- `dateOfBirth`
- `village`
- `postOffice`
- `upazila`
- `district`
- `mobile` (optional; if present validate Bangladesh format `01` + 9 digits)
- `status` (active, transferred, passed_out, archived)
- `history[]` (academic year, class, section, roll, exam/result summary, merit, action, timestamp)
- `createdAt`, `updatedAt`, `updatedBy`

Rules:
- Require class, section, roll and student name.
- Prevent duplicate roll in the same academic year + class + section.
- Student names and addresses must support Bangla and English Unicode.
- Normalize Bangla digits to Arabic/Latin digits for numeric processing, while preserving localized display where desired.
- CSV import must preview rows, validate all rows, show line-level errors, and ask before committing. No partial silent import.
- CSV export must include a stable documented column order: class, section, roll, name, father, mother, DOB, village, post, upazila, district, mobile, academic year.
- Deleting a student must explain what related marks/history are affected. Prefer soft-delete/archive; only allow permanent delete with an explicit confirmation and backup reminder.

### 3. Subjects

Subject fields:
- `id` UUID
- `class`
- `sectionScope` (all sections or one section)
- `name`
- `isFourthSubject` boolean
- `writtenMax`, `mcqMax`, `practicalMax`, `caMax`
- `writtenPass`, `mcqPass`, `practicalPass`, `caPass`
- `isCompulsory`
- `pairedSubjectGroup` (optional identifier for Bangla/English two-paper combination)
- `sortOrder`

Rules:
- Subject is configured for a class, and optionally for a specific section; an unscoped subject applies to all sections of that class.
- Prevent duplicate subject names within the same class and scope.
- Validate that max marks and pass marks are non-negative and pass marks do not exceed max marks.
- Allow a fourth/optional subject designation.
- Preserve `caPass` as a configurable field, but default it to informational only because the reference calculation did not enforce it. If the institution wants CA-pass enforcement, it must be a visible policy setting and tested explicitly.
- Deleting a subject must warn that marks/results linked to it will be archived or removed according to administrator choice.

### 4. Marks Entry

Workflow:
1. Select academic year.
2. Select examination.
3. Select class.
4. Select section.
5. Select subject.
6. Load the active student roster for that class/section.
7. Enter Written, MCQ, Practical, CA and Absent status for each student.
8. Show live converted marks, final total, percentage, grade and pass/fail preview.
9. Save batch with validation and a confirmation summary.

UI requirements:
- Compact editable table with sticky header.
- Roll and student name remain visible while horizontal scrolling.
- Keyboard-friendly entry (Tab/Enter movement), numeric input, bulk paste where practical.
- Invalid negative marks or marks above configured maximum must block save.
- Absent checkbox marks the subject as absent/fail and prevents an accidental positive result.
- Show unsaved-change indicator.
- If another device has modified the same student's marks, do not silently overwrite; show a conflict warning.

### 5. All Subject Marks Matrix

A matrix view for one selected exam, class and section:
- Rows = students.
- Columns = configured subjects (with readable multi-line headers).
- Roll and name columns frozen/sticky.
- Support horizontal and vertical scrolling, sticky headers and keyboard access.
- Allow authorized editing and batch save.
- Display subject totals/status where space permits.
- Provide CSV export and print-friendly view.

### 6. Results

Filters: academic year, exam, class, section.

Result table columns:
- position
- roll
- student name
- total marks
- GPA
- letter grade
- status (Passed / Failed / Incomplete)
- number/list of failed subjects and useful comment

Actions:
- Open individual marksheet.
- Print individual marksheet.
- Print all marksheets for the filtered class/section.
- Print class result/tabulation sheet.
- Print merit sheet.
- Export result CSV.
- View archived year results read-only.

Missing subject result behavior: show `Incomplete`; GPA = 0 until every required subject record exists. Never interpret a missing result as zero and silently mark the student failed unless the institution explicitly configures that policy.

### 7. Promotion / Year-End Processing

Provide a guided wizard, not a one-click hidden operation.

Step 1 — Select current year and next academic year.  
Step 2 — Select final examination.  
Step 3 — Calculate result and propose default actions.  
Step 4 — Allow admin to manually change action for each student.  
Step 5 — Choose roll assignment mode.  
Step 6 — Preview destination class, section, new roll, and action.  
Step 7 — Create an automatic backup.  
Step 8 — Show a full confirmation summary.  
Step 9 — Apply all actions atomically.  
Step 10 — Display a completion report and the archive link.

Default action rules:
- Passed student with a next class available -> promote to next class.
- Passed student in the final configured class (normally class 10) -> pass-out/alumni.
- Failed student -> retain in same class unless manually changed.
- Incomplete student -> retain in same class unless manually changed.
- Admin can manually choose promote, retain, pass-out, or TC/left school.

Roll modes:
- **Merit mode:** students moving into the same destination class/section are ordered with promoted students first by previous merit; retained students follow in previous roll order; assign new rolls starting at 1.
- **Keep mode:** preserve previous roll where possible; if a duplicate appears in the destination class/section, assign the next available roll number.

Merit scope:
- For classes 6–8, promotion merit may be calculated across all sections of the class.
- For classes 9–10, promotion merit is section-wise.
- Promotion tie-breaker: total marks descending, then GPA descending, then roll ascending.

Atomic year transition:
- Create immutable archive snapshot of the outgoing year (settings relevant to academics, students, subjects, marks/results).
- Append academic history for each student.
- Update promoted/retained students' class/section/roll and academic year.
- Move pass-out/TC students into Alumni with status and exit year.
- Clear only the active-year marks/results after the archive is safely saved.
- Update active academic year.
- If any step fails, roll back the entire transition or restore the pre-operation snapshot. Never leave half-promoted data.

### 8. Public Result

In the reference app, the “Public Result” screen was a local Electron page reading local JSON. It was **not** a genuine internet-hosted portal. The rebuilt app must preserve a local public-result preview and add a real online public route only in online mode.

Search fields:
- academic year
- examination
- class
- section (optional if institution wants)
- roll or student ID

Publication controls:
- `enabled` per academic year/exam.
- `releaseAt` scheduled release time.
- Before enabled/release time, public query must show “Result not published yet”.
- After release, show only approved fields: school name/logo, exam/year, student name, class, section, roll, subject marks, total, grade, GPA, status, position if enabled.
- Never expose guardian name, date of birth, mobile number, home address, internal IDs, audit metadata, or full database JSON.
- Public page is read-only and rate-limited in online mode.
- Local offline preview must clearly say it is local preview, not internet-public.

### 9. Settings

Sections:

**Institution profile:** school name, EIIN, address, email, website, phone (optional), logo, principal/head teacher display name, signature image/print placeholder, motto (optional).  
**Academic setup:** active academic year, classes, sections, exams, exam order, subject defaults.  
**Grading policy:** grade boundaries, class-wise pass rules, paired-subject groups, fourth subject policy, tie rules, CA pass setting.  
**Monthly/CA option:** ON/OFF as described in Part C. Default ON for reference parity.  
**Publication:** year/exam enable switch and scheduled release time.  
**User and access:** administrator account/password change; optional teacher accounts and permissions.  
**Data management:** backup now, export full backup, export blank template, import/restore backup, view backup history, archive browser, wipe/reset with strong confirmation.  
**Appearance:** Bangla/English UI, light/dark mode, logo and print layout preferences.

Do not include Machine ID, machine-bound license, vendor activation, or vendor license expiry screens.

### 10. About and Help

- About page: app name, version, build number, organization name, data mode, and contact/credits fields editable by the owner.
- Help overlay/page: explain each module and common workflows in simple Bengali; English can be optional.
- Include first-run setup wizard and empty-state guidance.

---

# PART C — EXACT ACADEMIC CALCULATION RULES

**These rules are critical. Implement them in a pure, independently tested calculation engine. Every screen, export, public result and marksheet must use the same calculation service.**

## C1. Marks components and full marks

Define:

- `baseMax = writtenMax + mcqMax + practicalMax`
- `baseObtained = written + mcq + practical`

When the Monthly/CA option is ON:

- `subjectFullMarks = baseMax * 0.80 + caMax`
- `subjectObtained = baseObtained * 0.80 + ca`

When the Monthly/CA option is OFF:

- `subjectFullMarks = baseMax`
- `subjectObtained = baseObtained`
- CA is excluded from both full marks and obtained marks.

Example: Written max 100, MCQ max 30, Practical max 20, CA max 20. Base max = 150. When ON, subject full marks = 150 × 0.80 + 20 = 140. If raw written+MCQ+practical obtained = 120 and CA obtained = 16, converted obtained = 120 × 0.80 + 16 = 112.

Important: CA is added as the full obtained CA mark in the reference formula; do not multiply CA by 0.20 again. Clearly label the formula on the setup screen and help page to avoid confusion.

## C2. Input validation

- Every component must be between 0 and its maximum.
- Empty input must be handled separately from zero.
- Absent means subject absent/fail, not simply “no marks entered”.
- The UI must clearly distinguish Not entered, Absent, and Entered with 0.
- If Monthly/CA is OFF, either hide or disable CA inputs and explain they are ignored.

## C3. Pass rules

**Classes 6–8:**
- Pass threshold is at least 33% of the raw base maximum (Written + MCQ + Practical).
- Compare raw base obtained marks with `baseMax * 0.33`.
- CA does not contribute to this pass threshold.

**Classes 9–10:**
- Each component with a configured maximum must meet its own pass mark.
- Written, MCQ, and Practical are checked separately when their maximum is greater than zero.
- CA pass criterion is not applied by default because it was not enforced by the reference core calculation. Retain it as an optional institution policy switch, default OFF.

**Absent:**
- An absent subject is failed regardless of numerical marks.

## C4. Letter grade and grade point

Use the percentage against the configured effective subject full marks:

| Percentage | Letter grade | Grade point |
|---|---|---:|
| 80% or above | A+ | 5.00 |
| 70% to below 80% | A | 4.00 |
| 60% to below 70% | A- | 3.50 |
| 50% to below 60% | B | 3.00 |
| 40% to below 50% | C | 2.00 |
| 33% to below 40% | D | 1.00 |
| Below 33% | F | 0.00 |

For classes 9–10, when every required component pass mark is achieved, the reference logic may assign at least D even if the calculated percentage falls below 33%. Preserve this as a class-wise compatibility rule and include a dedicated unit test.

Make grade boundaries editable in Settings, but default to the table above. Existing historical results must retain the grade policy version that was used when they were published/archived.

## C5. Bangla and English two-paper subjects

The reference recognizes Bangla first/second paper and English first/second paper by subject-name patterns and combines the papers for pass/grade calculation. Implement a better explicit configuration:
- Admin can set a `pairedSubjectGroup` such as `BANGLA` or `ENGLISH`.
- The combined group total/full marks and pass rule determine the group grade/status.
- Keep individual paper marks visible on the marksheet.
- Do not double-count the paired papers as two separate compulsory GPA subjects.
- Provide name-based defaults only as a convenience; the saved group configuration must be authoritative.

## C6. Fourth/optional subject

Default reference-compatible rules:
- The optional subject does not cause overall student failure if it fails.
- Optional subject grade point bonus: `max(optionalGradePoint - 2, 0)`.
- Add only marks above 40 from the optional subject to overall total marks: `optionalBonusMarks = max(optionalObtained - 40, 0)`.
- Do not include the optional subject in the compulsory-subject GPA denominator.
- Overall GPA = average of compulsory-subject grade points plus optional GPA bonus, capped at 5.00. Equivalent: `(sum(compulsoryGP) + optionalBonusGP) / numberOfCompulsorySubjects`, then cap at 5.00.
- If optional result is missing, mark the overall record incomplete if the configured policy requires all subject marks; otherwise record “Optional pending” separately. Default should flag it for review rather than silently awarding a bonus of zero.
- If any compulsory subject fails, overall status = Failed and GPA = 0.00.

## C7. Overall student result

- No configured subjects: no result / show setup-required state.
- Any required compulsory subject result missing: `Incomplete`, GPA = 0.00.
- Any compulsory subject failed: `Failed`, GPA = 0.00.
- All compulsory subjects pass and required records complete: `Passed`; calculate GPA using C6.
- Show failed subject names/count and missing subject names to help administrators identify the problem.

## C8. Total marks and ranking

- Overall total marks = sum of compulsory subject obtained marks + optional subject surplus marks above 40 (if optional subject exists and its result is available).
- Result list rank default: total marks descending; equal totals share the same position (competition ranking, e.g. 1, 1, 3). Preserve this reference behavior as the default Results module policy.
- Promotion merit default: total marks descending, then GPA descending, then roll ascending. Use classes 6–8 across sections and classes 9–10 within section.
- Put ranking in one tested service with explicit policy arguments; never duplicate slightly different sorting code inside pages.
- Display an explanation for tied positions if useful.

---

# PART D — DATA MODEL AND DATA LIFECYCLE

## D1. Required logical entities

Use a normalized local database (IndexedDB stores) rather than one unversioned giant object, but support complete JSON export/import as a portable backup.

### SchoolSettings

- `id` (single institution settings key)
- `schoolName`, `eiin`, `address`, `email`, `website`, `phone`, `logoDataUrlOrAssetRef`
- `academicYear`
- `classes[]`, `sections[]`, `exams[]`
- `gradingPolicy`
- `monthlyCaEnabled`
- `publicationSettingsByYearExam`
- `language`, `theme`, `timezone`
- `schemaVersion`, `createdAt`, `updatedAt`

### Student

Use fields from B3 Students. Add `institutionId` when online mode is enabled.

### Subject

Use fields from B3 Subjects. Add `institutionId`, `createdAt`, `updatedAt`.

### MarkRecord

- `id`
- `institutionId`
- `academicYear`
- `examId` or stable exam key
- `studentId`
- `subjectId`
- `written`, `mcq`, `practical`, `ca`
- `absent`
- `enteredBy`, `enteredAt`, `updatedAt`, `revision`
- unique logical constraint: academicYear + exam + studentId + subjectId

Saving the same logical record updates that record; it must not create duplicates.

### AcademicArchive

- `id`, `academicYear`, `archivedAt`, `archivedBy`
- frozen academic settings snapshot
- students snapshot
- subjects snapshot
- mark/result snapshot
- archive checksum/version metadata
- readOnly = true

### AlumniRecord

- former student identity and history
- `outYear`, `outStatus` (passed_out, transferred/TC, left)
- last class/section/roll
- history and summary results

### AuditEvent (recommended, lightweight)

- actor, action, entity type/id, timestamp
- summary and before/after values for sensitive academic changes
- offline events queue for later cloud sync

### SyncOutbox (online mode)

- operation id, entity, entity id, operation type, payload/version reference
- createdAt, retryCount, lastError, state (pending/synced/conflict/failed)

## D2. Data integrity rules

- Stable UUID primary IDs.
- Student roll unique by academic year + class + section.
- Subject duplicate rule by class + section scope + normalized name.
- One mark record per academic year + exam + student + subject.
- Deleting a student or subject should default to soft-delete/archive and preserve historical marks.
- Published/archived result snapshots are immutable; corrections require an authorized amendment record and re-publication.
- Every schema change increments `schemaVersion` and has a tested migration.

## D3. Backup and restore

Mandatory:
- Manual full backup JSON download.
- Automatic local recovery snapshot before destructive operations and before year promotion.
- “Latest backup” plus dated backups where the platform supports persistent local storage.
- Backup history and restore screen.
- Blank/import template export.
- CSV student import/export and result export.
- Restore preview: show institution, academic year, record counts, backup timestamp and schema version before replacing current data.
- Never automatically restore an older backup without explicit confirmation.
- Validate file format/schema before importing.
- Reject corrupt or unsupported backup and explain why.
- Preserve a safety snapshot of current data before restore.
- Provide “Reset all data” separately from “Restore backup”; require typing a confirmation phrase.

Platform note: browser/PWA file persistence varies. Implement “Download backup” as a reliable baseline. If File System Access API is supported, offer choosing a local backup folder; otherwise use browser downloads and provide clear steps. Do not claim a background backup succeeded if the browser blocked it.

---

# PART E — UI/UX AND PRINT DESIGN

## E1. Visual direction

Recreate the reference app's professional school-admin feel without copying vendor artwork:
- Primary teal: `#0E5A61`
- Dark teal: `#0A4349`
- Text/ink: `#16313A`
- Background: `#E9EEF0`
- Surface: white
- Success: `#1D7A4D`
- Error/fail: `#B3342F`
- Warning: `#E0A22A`
- Rounded panels approximately 8px.
- Sticky global header/navigation.
- Centered content max width around 1460px.
- Main desktop padding around 22–28px.
- Dense data tables with sticky headers, compact actions, clear filters.
- Responsive layout for laptop screens and smaller windows.

## E2. Typography and localization

- Bengali-first or bilingual interface.
- Use a Bengali-capable system font stack such as Noto Sans Bengali, Nirmala UI, Kalpurush, Siyam Rupali, then sans-serif fallbacks.
- Every label, error, empty state and help explanation must be translatable.
- Support Bangla and English digits; normalize input for calculations.
- Default timezone `Asia/Dhaka`; show date/time clearly and never misinterpret release time.

## E3. Global shell

- School logo and institution name in header.
- Current academic year indicator.
- Current data mode: Offline/Local or Online/Cloud.
- Sync status only when online mode is configured.
- Navigation to all required modules.
- Admin profile/settings and logout.
- Responsive sidebar/menu.

## E4. Marksheet print layout

Use a dedicated A4 portrait print template separate from screen CSS. Include:
- School logo at upper left.
- Institution name and address centered.
- Compact grade scale table at upper right.
- Exam name and academic year.
- Student name, class, section and roll.
- Subject table: subject, written, MCQ, practical, raw/base total, converted 80% mark, CA, final total, grade, GPA/status as configured.
- Student overall total, GPA, grade, status and position.
- Failed/missing subject note where relevant.
- Signature placeholders for class teacher, head teacher/principal and institution seal.
- A4 print CSS with sensible page margins; prevent table clipping and split rows where possible.
- Bengali font rendering must be tested in exported/printed PDF.

Also provide:
- Class result/tabulation sheet.
- Merit list.
- Student list.
- All-subject matrix print/export.

---

# PART F — SECURITY BASELINE (PRACTICAL, NOT OVER-ENGINEERED)

The user does not require complex enterprise security in the first release. However, school records contain personal information and marks, so basic safeguards are mandatory.

1. No fixed shared password in source code.
2. First-run setup asks the institution admin to create a password/PIN; never use `1234` as a permanent hard-coded credential.
3. Store passwords using a reputable password hash (Argon2id or scrypt) when server-side; never store plaintext.
4. Online mode must require authentication for admin/teacher functions.
5. Enforce authorization in backend/database rules, not only by hiding buttons in the UI.
6. Public result route exposes only published result fields.
7. Validate every input and uploaded backup on the client and server where applicable.
8. Protect API keys and service secrets with server-side environment variables.
9. Keep a lightweight change history for marks, publication and promotion.
10. Provide logout and session expiry.
11. Use HTTPS for online deployment.
12. Do not collect Machine ID, hardware fingerprint, Windows MachineGuid, MAC address or CPU model.
13. Do not create vendor-specific license signatures or activation dependencies.
14. Do not rely on a local PIN as the only protection for online multi-user data.

---

# PART G — TESTING AND ACCEPTANCE CHECKLIST

The application is not complete until these tests pass. Create automated unit tests for all calculation rules and practical integration tests for key workflows.

## G1. Authentication and first run

- AUTH-01: Fresh local install opens first-run institution/admin setup; no machine ID or license key is requested.
- AUTH-02: Admin can set a new password/PIN; app does not retain a permanent default credential.
- AUTH-03: Logout returns to login/setup screen.
- AUTH-04: Online admin routes reject unauthenticated users.

## G2. Students and subjects

- STU-01: Duplicate roll in same year/class/section is blocked.
- STU-02: Same roll in a different section is permitted.
- STU-03: Bangla names/digits and English names import/export correctly.
- STU-04: Invalid Bangladesh mobile format is rejected when mobile is supplied.
- STU-05: Student archive/delete preserves historical results.
- SUB-01: Duplicate subject name in the same class/scope is blocked.
- SUB-02: Pass mark greater than full mark is rejected.

## G3. Marks and calculations

- MARK-01: Negative or over-maximum marks cannot be saved.
- MARK-02: Monthly/CA ON formula matches C1 exactly.
- MARK-03: Monthly/CA OFF excludes CA exactly.
- MARK-04: Absent subject fails even if numeric fields contain values.
- GRADE-01: 80, 70, 60, 50, 40, 33 boundaries produce A+, A, A-, B, C, D.
- GRADE-02: 6–8 pass rule uses raw base marks >= 33% and ignores CA for threshold.
- GRADE-03: 9–10 checks each non-zero component against its pass mark.
- GRADE-04: Bangla paired papers combine for grade/pass but display as separate rows.
- GRADE-05: English paired papers combine for grade/pass but display as separate rows.
- GRADE-06: Fourth-subject marks above 40 add only the surplus to total.
- GRADE-07: Fourth-subject GPA bonus is max(GP - 2, 0); GPA is capped at 5.00.
- GRADE-08: Compulsory fail makes overall status Failed and GPA 0.
- GRADE-09: Missing required result makes overall status Incomplete and GPA 0.

## G4. Results and ranking

- RESULT-01: Result filters correctly isolate year/exam/class/section.
- RESULT-02: Same total gets a shared position in Results module by default.
- RESULT-03: Promotion tie-break is total, GPA, roll.
- RESULT-04: CSV export totals match on-screen calculation.
- PRINT-01: A4 marksheet has no clipped columns or split signature areas.
- PRINT-02: Bengali fonts render in PDF.

## G5. Promotion and archive

- PROMO-01: Passed student promotes to next class.
- PROMO-02: Passed student in final class becomes pass-out/alumni.
- PROMO-03: Failed/incomplete student defaults to retain.
- PROMO-04: Admin can manually set TC/left or pass-out.
- PROMO-05: Merit roll mode places promoted students before retained students and assigns sequential rolls.
- PROMO-06: Keep roll mode preserves roll unless destination conflict exists.
- ARCH-01: Year-end archive contains old settings, students, subjects and marks.
- ARCH-02: Archived data is read-only.
- ARCH-03: Promotion failure leaves original year data intact (atomic rollback).

## G6. Backup and restore

- BK-01: Full backup JSON exports and can be downloaded.
- BK-02: Restore preview shows record counts and date.
- BK-03: Invalid/corrupt backup is rejected without replacing live data.
- BK-04: Valid restore round-trip reproduces settings, students, subjects, marks, archives and alumni.
- BK-05: Current data safety snapshot exists before restore.

## G7. Offline and online

- OFF-01: After first load/install, disconnect internet and reopen app; cached app shell loads.
- OFF-02: Create/edit student, subject and marks while offline; data persists after app close/reopen.
- OFF-03: Public result preview labels itself local when offline.
- ON-01: Sign in online and sync local queued changes.
- ON-02: Network failure does not discard queued changes.
- ON-03: Same-record marks conflict from two devices is detected and surfaced.
- ON-04: Public online result is inaccessible before publication time.
- ON-05: Public page does not reveal guardian/mobile/DOB/address/internal IDs.

## G8. Release

- REL-01: Fresh browser profile can install/use the PWA.
- REL-02: Production build has no console-breaking error.
- REL-03: GitHub repository has no secrets or real student data.
- REL-04: README explains install, run, backup, restore, offline mode and deployment.
- REL-05: Later Electron wrapper can package the same built app without rewriting domain logic.

---

# PART H — IMPLEMENTATION ORDER (DO NOT SKIP MODULES)

Build in phases. After each phase, run the app and verify the feature before moving on. Keep all prior modules working.

**Phase 0 — Project foundation**
- Inspect current AI Studio workspace/runtime.
- Create React + TypeScript project structure, design tokens, route shell, PWA scaffolding.
- Create docs and assumptions file.
- Confirm local app opens and PWA assets build.

**Phase 1 — Data foundation**
- IndexedDB schema, repositories, seed only empty initial setup, migrations, export/restore.
- Settings and first-run admin creation.

**Phase 2 — Institution setup and navigation**
- Dashboard shell, school profile, academic year, class, section, exam, grading config.

**Phase 3 — Student module**
- CRUD, search/filter, history, CSV import/export/print.

**Phase 4 — Subject module**
- Subject CRUD, mark distribution, optional/paired subject settings.

**Phase 5 — Calculation engine**
- Implement C1–C8 as pure functions; add comprehensive tests before connecting to UI.

**Phase 6 — Marks entry and matrix**
- Single-subject mark entry, live preview, validation, batch save, matrix editing.

**Phase 7 — Results and print**
- Results filters, student marksheet, all marksheets, tabulation, merit list, CSV, A4 PDF.

**Phase 8 — Promotion and archive**
- Promotion preview, roll modes, history, alumni, atomic year transition, rollback tests.

**Phase 9 — Public result and settings completion**
- Local public-result preview, release scheduling, public-safe result projection, data tools.

**Phase 10 — Online sync and deployment**
- Add authentication/cloud adapter only after offline functionality works.
- Sync queue, conflict handling, online public result route.
- GitHub sync, environment config, deployment guide.

**Phase 11 — Release QA**
- Run all tests in Part G.
- Fix bugs and re-test; do not declare complete while critical tests fail.
- Provide user guide and final feature completion matrix.

---

# PART I — REQUIRED BUILD AGENT RESPONSE AND WORKFLOW

When this file is attached, do the following:

1. Confirm that you have read the full specification.
2. Produce a concise requirement checklist and architecture map based on this file, not generic assumptions.
3. Create `docs/ASSUMPTIONS_AND_DECISIONS.md` and record any platform limitation.
4. Start implementation immediately with Phase 0 and Phase 1; do not stop after describing a plan.
5. Show a working preview after each phase.
6. At the end of each phase, list implemented modules, files changed, tests run, failures remaining, and next phase.
7. If context or token limits prevent completing all phases in one session, preserve progress in the repository and provide the exact continuation prompt. Never claim unfinished modules are complete.
8. Keep a feature checklist in `docs/IMPLEMENTATION_STATUS.md` and update it whenever a feature is completed.
9. Do not replace existing working code with a new scaffold when continuing. Inspect the current project first and make targeted changes.
10. Before publishing, verify security rules, environment variables, build output, PWA offline behavior and all Part G tests.

---

# PART J — COPY-AND-PASTE KICKOFF PROMPT FOR GOOGLE AI STUDIO

Paste this short message in the Build prompt box **after attaching this document**:

> Read the attached file `AI_STUDIO_MASTER_BUILD_SPECIFICATION.pdf` from beginning to end. It is the authoritative specification for the project. Build the School Management System described in it. Do not give me only a plan or mockup: create a working React + TypeScript application with a Bengali-friendly interface, offline-first IndexedDB storage, installable PWA behavior, and an architecture that can later support optional Firebase/online sync and an Electron Windows wrapper. Implement every mandatory module and the exact marks, pass, grade, GPA, optional-subject, ranking, promotion, archive, backup/restore, and public-result rules in the document. Do not implement Machine ID collection, machine-bound license activation, vendor license keys, or a password-protected ZIP. Start with Phase 0 and Phase 1, run the app, and continue phase by phase while maintaining `docs/IMPLEMENTATION_STATUS.md`. If the entire project cannot fit in one run, preserve the repository and tell me the exact next prompt to continue without rebuilding completed work.

## J1. Continuation prompts

After AI Studio completes a phase, use one of these prompts:

**Continue:**
> Read `docs/IMPLEMENTATION_STATUS.md` and inspect the current repository before changing anything. Continue with the next incomplete phase in the attached master specification. Preserve all working features. Implement the feature completely, run its tests, fix regressions, and update the status document. Do not recreate the project from scratch.

**Audit missing features:**
> Compare the current repository against every requirement and acceptance test in `AI_STUDIO_MASTER_BUILD_SPECIFICATION.pdf`. Create a gap report with PASS / PARTIAL / MISSING / FAILED status and exact file references. Then implement the highest-priority missing requirement without breaking completed work.

**Prepare deployment:**
> Inspect the current project and deployment configuration. Prepare GitHub synchronization and an online deployment using the selected supported provider. Keep local offline mode working. Check that no secrets, test credentials, or real student data are committed. Document any costs or quotas that may apply before publishing.

**Build Windows installer later:**
> Keep the current PWA/web application unchanged. Add an Electron wrapper that loads the same production build, uses the existing domain and repository layers, supports local offline data, native print and file backup, and creates a Windows installer. Do not add Machine ID or vendor-license activation. Document build commands and test a clean Windows installation.

---

# PART K — SOURCE-BASED FINDINGS VS NEW REQUIREMENTS

This distinction prevents the coding agent from confusing the reference application's actual behavior with requested upgrades.

## K1. Confirmed from the inspected reference package (static source review)

- Windows installer contains an Electron/Chromium application.
- Renderer uses HTML, CSS and JavaScript pages; shared calculation and data logic is in a common core module.
- The application stores its main school data in a local `school-data.json` file.
- Separate auth and license records exist in the reference app.
- Main modules include Dashboard, Students, Subjects, Marks Entry, All Subject Marks, Results, Promotion, Public Result, Settings, About and Help.
- Results use the 80%-converted base marks plus CA formula when the monthly/CA option is enabled.
- Class 6–8 and class 9–10 have different pass rules.
- Fourth-subject surplus and GPA bonus rules exist.
- Promotion creates year archives, updates student history, assigns new rolls, and moves pass-out/TC records to alumni.
- Backup/export/restore functions exist.
- The reference Public Result screen reads local app data; the inspected package did not provide an online hosted public-result service.
- The reference app has a machine-bound license and a default PIN behavior; the rebuild must deliberately remove machine ID and vendor license mechanisms as requested.

## K2. New requested upgrades (not claims about the reference app)

- Offline-first installable PWA/web application.
- Optional true online multi-device mode with cloud sync.
- True hosted public-result route when online and explicitly published.
- GitHub-ready source workflow and deployment.
- No password-protected ZIP, no Machine ID, no vendor license/activation.
- Improved conflict handling, schema migrations, role-ready model, public data minimization, and maintainable repository adapters.
- Later optional Electron Windows installer.

## K3. Reference limitations and uncertainty

The reference analysis is static inspection of packaged source and markup. The installer was not executed. Therefore, exact runtime appearance, every first-run dialog, actual hardware-specific behavior, and deployment behavior were not verified. This specification intentionally translates the source findings into functional requirements and recommends improvements where the reference code had limitations. It does not claim pixel-perfect screenshot reproduction. If the owner later supplies screenshots or approved visual references, use them to refine styling without changing the defined academic logic.

---

# FINAL ACCEPTANCE STATEMENT

The rebuilt system is acceptable only when:

1. All ten core modules in Part B are implemented and persist real data.
2. All calculations in Part C pass automated tests.
3. Promotion and archive operations are atomic and recoverable.
4. Backup and restore work end-to-end.
5. The application can reopen and perform core tasks while offline.
6. Online sync is optional and does not break local mode.
7. Public result reveals only explicitly published result data.
8. The PWA can be installed and used on a Windows laptop through Chrome.
9. The project is synchronized to GitHub without secrets or real student data.
10. There is no Machine ID, vendor license activation, or fixed archive password.
11. README, user guide, deployment guide, implementation status and test results are delivered.

**Do not declare completion just because the preview looks attractive. Functional behavior, persistence, calculation accuracy, offline operation, backup/restore, and the acceptance tests determine completion.**
