#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

if [[ -z "${MEACHAT_API_KEY:-}" && -f "/home/agentops/.gemini/config/secrets/meachat-api.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "/home/agentops/.gemini/config/secrets/meachat-api.env"
  set +a
fi

exec node "${ROOT_DIR}/dist/index.js"
