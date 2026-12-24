#!/usr/bin/env bash
set -euo pipefail

ARCHIVE="RAGSH-Management-System-SUPABASE-LIVE-DEPLOY-CLEAN.zip"

if [[ ! -s "$ARCHIVE" ]]; then
  echo "ERROR: $ARCHIVE is missing. Upload the verified source ZIP to this branch first."
  exit 1
fi

echo "Extracting verified RAGSH source archive..."
unzip -oq "$ARCHIVE" -d .

# Supabase Auth is the active login provider. ADMIN_USERNAME and
# ADMIN_PASSWORD are legacy Express-only settings and should not be required
# by the Netlify-hosted frontend/Functions. Remove those old site variables
# in Netlify instead of weakening or bypassing Secret Scanning.

if [[ ! -f package.json || ! -f vite.config.ts || ! -d src ]]; then
  echo "ERROR: The archive did not extract a valid Vite application."
  exit 1
fi

# Netlify environment validation: never print the values of public or secret keys.
if [[ -z "${VITE_SUPABASE_URL:-}" ]]; then
  echo "ERROR: Missing VITE_SUPABASE_URL in Netlify environment variables."
  exit 1
fi
if [[ -z "${VITE_SUPABASE_PUBLISHABLE_KEY:-${VITE_SUPABASE_ANON_KEY:-}}" ]]; then
  echo "ERROR: Missing VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY) in Netlify."
  exit 1
fi
if [[ -n "${ADMIN_USERNAME:-}" ]]; then
  echo "ERROR: Remove the legacy ADMIN_USERNAME variable from Netlify; this app uses Supabase Auth."
  exit 1
fi
echo "Supabase Vite environment variables are present (values hidden)."

echo "Installing the updated application dependencies..."
npm install --legacy-peer-deps --no-audit --no-fund --save-exact react-is@19.3.1

echo "Running TypeScript validation..."
npm run lint

echo "Running unit tests..."
npm test

echo "Building the production application..."
npm run build
