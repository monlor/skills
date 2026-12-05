#!/usr/bin/env bash
# Fetch OpenMontage at a pinned revision into $OPENMONTAGE_HOME and set it up.
# Usage: bootstrap.sh [--no-setup]   Prints the install path on the last line.
set -euo pipefail

REPO="https://github.com/calesthio/OpenMontage.git"
REV="e45f5b12bd46440b04f3675af9a77d0718e6a254"
HOME_DIR="${OPENMONTAGE_HOME:-$HOME/.openmontage}"

retry() { for _ in 1 2 3 4 5; do "$@" && return 0; sleep 2; done; return 1; }

if [ ! -d "$HOME_DIR/.git" ]; then
  mkdir -p "$HOME_DIR"
  git -C "$HOME_DIR" init -q
  git -C "$HOME_DIR" remote add origin "$REPO"
fi

if [ "$(git -C "$HOME_DIR" rev-parse HEAD 2>/dev/null || true)" != "$REV" ]; then
  if [ -n "$(git -C "$HOME_DIR" status --porcelain --untracked-files=no 2>/dev/null)" ]; then
    echo "OpenMontage at $HOME_DIR has local edits; not switching revision." >&2
    exit 1
  fi
  retry git -C "$HOME_DIR" -c http.version=HTTP/1.1 fetch --depth 1 origin "$REV"
  git -C "$HOME_DIR" checkout -q --detach FETCH_HEAD
fi

if [ "${1:-}" != "--no-setup" ] && [ ! -f "$HOME_DIR/.setup-done" ]; then
  (cd "$HOME_DIR" && make setup)
  [ -f "$HOME_DIR/.env" ] || cp "$HOME_DIR/.env.example" "$HOME_DIR/.env"
  touch "$HOME_DIR/.setup-done"
fi

echo "$HOME_DIR"
