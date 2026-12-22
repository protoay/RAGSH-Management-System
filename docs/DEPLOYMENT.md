# Deployment & GitHub Sync Guide

## Local Development
1. Copy `.env.example` to `.env` and supply `GEMINI_API_KEY` (never commit `.env`).
2. Run `npm install` and `npm run dev`.
3. Open `http://localhost:3000` in Chrome. Install via the header **Install App** button for offline desktop PWA usage.

## Cloud Sync & Firestore Rules
- Firebase configuration lives in `firebase-applet-config.json` (web client config).
- Security rules live in `firestore.rules` and are linted with `@firebase/eslint-plugin-security-rules`.
- Private institution records live under `/users/{userId}/records/{recordId}`.
- Public-safe result projections live under `/publicResults/{resultId}` and exclude guardian names, DOB, mobile numbers, home addresses, and internal student IDs.

## Production Hosting
- Build: `npm run build`
- Start: `npm start` (Express serves both `/api/*` endpoints and static `dist/` SPA assets on `PORT`, defaulting to `3000`).
- Ensure HTTPS is enabled in production for PWA installation and service workers.
- Review Firebase usage quotas and budgets before onboarding multiple institutions.

## Future Electron Windows Wrapper
The domain engine (`src/domain/`) and repository layer (`src/data/`) have zero dependency on Electron. A future Electron shell can load `dist/index.html` and optionally map backups to native disk paths without rewriting any academic logic.
