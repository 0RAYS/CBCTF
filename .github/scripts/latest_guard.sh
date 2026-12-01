#!/usr/bin/env bash
# Succeeds when the given commit still holds the newest image of the main branch.
#
# The application image is built from these paths, a commit that leaves them
# untouched produces the same image.
#
# Exit codes: 0 the commit owns the latest tag, 1 a newer commit replaced the
# image, 2 the check itself failed.
set -euo pipefail

paths=(cmd frontend internal '*.go' go.mod go.sum Dockerfile)

commit=$1

if ! git fetch --quiet origin main; then
  echo "cannot read the main branch" >&2
  exit 2
fi

if git diff --quiet "$commit" FETCH_HEAD -- "${paths[@]}"; then
  exit 0
fi

echo "a newer commit on main changes the image, the latest tag belongs to that commit" >&2
exit 1
