#!/usr/bin/env bash
set -euo pipefail

ARCHIVE="RAGSH-Management-System-SUPABASE-LIVE-DEPLOY-CLEAN.zip"

if [[ ! -s "$ARCHIVE" ]]; then
  echo "ERROR: $ARCHIVE is missing. Upload the verified source ZIP to this branch first."
  exit 1
fi

echo "Extracting verified RAGSH source archive..."
unzip -oq "$ARCHIVE" -d .

# The source archive contains its own netlify.toml and overwrites the bootstrap
# config above. Re-apply this single, non-secret identifier exception AFTER
# extraction so Netlify's post-build secret scanner sees it. All other scanning
# remains enabled.
echo "Applying the narrow Netlify secret-scan exception after archive extraction..."
if ! grep -qE '^[[:space:]]*SECRETS_SCAN_OMIT_KEYS[[:space:]]*=' netlify.toml; then
  if grep -qE '^[[:space:]]*\\[build\\.environment\\][[:space:]]*
  echo "ERROR: The archive did not extract a valid Vite application."
  exit 1
fi

echo "Installing the updated application dependencies..."
npm install --legacy-peer-deps --no-audit --no-fund --save-exact react-is@19.3.1

echo "Running TypeScript validation..."
npm run lint

echo "Running unit tests..."
npm test

echo "Building the production application..."
npm run build
 netlify.toml; then
    sed -i '/^[[:space:]]*\\[build\\.environment\\][[:space:]]*$/a\\  SECRETS_SCAN_OMIT_KEYS = "ADMIN_USERNAME"' netlify.toml
  else
    cat >> netlify.toml <<'NETLIFY_SCAN_CONFIG'

[build.environment]
  SECRETS_SCAN_OMIT_KEYS = "ADMIN_USERNAME"
NETLIFY_SCAN_CONFIG
  fi
fi

if [[ ! -f package.json || ! -f vite.config.ts || ! -d src ]]; then
  echo "ERROR: The archive did not extract a valid Vite application."
  exit 1
fi

echo "Installing the updated application dependencies..."
npm install --legacy-peer-deps --no-audit --no-fund --save-exact react-is@19.3.1

echo "Running TypeScript validation..."
npm run lint

echo "Running unit tests..."
npm test

echo "Building the production application..."
npm run build
