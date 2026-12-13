#!/usr/bin/env bash
# Checks the server connection and prints exactly what to paste into GitHub.
#
# Usage:  bash .github/setup-deploy.sh <USER> <HOST> [PORT]
# Example: bash .github/setup-deploy.sh kojegrou server123.truehost.cloud 22
#
# Read-only: it connects and looks around, but changes nothing on the server.

set -uo pipefail

KEY=~/.ssh/koje_deploy
USER_="${1:-}"
HOST="${2:-}"
PORT="${3:-22}"

if [ -z "$USER_" ] || [ -z "$HOST" ]; then
  echo "Usage: bash .github/setup-deploy.sh <USER> <HOST> [PORT]"
  exit 1
fi

if [ ! -f "$KEY" ]; then
  echo "No deploy key at $KEY — generate it first:"
  echo "  ssh-keygen -t ed25519 -C github-actions-deploy -f $KEY -N ''"
  exit 1
fi

SSH="ssh -i $KEY -p $PORT -o BatchMode=yes -o ConnectTimeout=15 $USER_@$HOST"

echo "==> Connecting to $USER_@$HOST:$PORT"
if ! OUT=$($SSH "echo CONNECTED; pwd; node -v 2>/dev/null || echo 'node: not on PATH'" 2>&1); then
  echo
  echo "COULD NOT CONNECT."
  echo "$OUT"
  echo
  case "$OUT" in
    *"Permission denied"*)
      echo "The key was rejected. Most likely the public key is not authorized yet:"
      echo "  cPanel -> SSH Access -> Manage SSH Keys -> Import, then click AUTHORIZE."
      echo "Public key to import:"
      echo "  $(cat "$KEY.pub")" ;;
    *"Connection refused"*|*"Connection timed out"*|*"Could not resolve"*)
      echo "Could not reach the server. Check the host spelling and the port." ;;
  esac
  exit 1
fi

echo "$OUT" | sed 's/^/    /'
HOME_DIR=$(echo "$OUT" | sed -n '2p')

echo
echo "==> Looking for an existing Node app directory"
$SSH "ls -d ~/nodevenv/*/ 2>/dev/null | head -5; ls -d ~/*/server.js 2>/dev/null | head -5" 2>/dev/null | sed 's/^/    /' || true
echo "    (cPanel's 'Setup Node.js App' page shows the real Application root)"

echo
echo "==> Host fingerprint"
KNOWN=$(ssh-keyscan -p "$PORT" "$HOST" 2>/dev/null)
[ -n "$KNOWN" ] && echo "    captured" || echo "    could not capture (optional; skip SSH_KNOWN_HOSTS)"

cat <<BANNER

========================================================================
 PASTE THESE INTO GITHUB
 Settings -> Secrets and variables -> Actions -> Secrets tab
========================================================================

SSH_HOST         $HOST
SSH_USER         $USER_
SSH_PORT         $PORT
DEPLOY_PATH      $HOME_DIR/koje-frontend      <-- must equal cPanel's
                                                  "Application root"

SSH_PRIVATE_KEY  run this and copy ALL output, BEGIN/END lines included:
                     cat ~/.ssh/koje_deploy

BANNER

if [ -n "$KNOWN" ]; then
  echo "SSH_KNOWN_HOSTS  copy the line(s) below:"
  echo
  echo "$KNOWN" | sed 's/^/    /'
  echo
fi

echo "========================================================================"
echo "Reminder: SSH_PRIVATE_KEY is secret. Paste it only into GitHub Secrets."
echo "========================================================================"
