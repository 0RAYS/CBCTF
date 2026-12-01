#!/usr/bin/env bash
# Succeeds when the given commit still holds the newest image of the main branch.
#
# The image is built from these paths, a commit that leaves them untouched
# produces the same image. The scope selects the image: app for the platform
# image, generator for the attachment generator image.
#
# Usage: latest_guard.sh <commit> <scope>
#
# Exit codes: 0 the commit owns the tag, 1 a newer commit replaced the
# image, 2 the check itself failed.
set -euo pipefail

commit=$1
scope=$2

case "$scope" in
  app)
    paths=(cmd frontend internal '*.go' go.mod go.sum Dockerfile)
    ;;
  generator)
    paths=(generator internal/generator internal/version go.mod go.sum .dockerignore)
    ;;
  *)
    echo "unknown image scope: $scope" >&2
    exit 2
    ;;
esac

if ! git fetch --quiet origin main; then
  echo "cannot read the main branch" >&2
  exit 2
fi

if git diff --quiet "$commit" FETCH_HEAD -- "${paths[@]}"; then
  exit 0
fi

echo "a newer commit on main changes the $scope image, the tag belongs to that commit" >&2
exit 1
