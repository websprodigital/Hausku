#!/usr/bin/env bash
set -euo pipefail

# HAUSKU Auto-Update Pipeline:
# Workspace changes -> GitHub (websprodigital/Hausku) -> GitHub Actions FTP -> tokohausku.online

REPO_DIR="/home/antigravity/hausku"
MSG="${1:-chore: auto update website HAUSKU}"

cd "$REPO_DIR"

if [ -z "$(git status --porcelain)" ]; then
  echo "Tidak ada perubahan file lokal. Menjalankan trigger deploy ulang ke GitHub Actions..."
  gh workflow run deploy-ftp.yml -R websprodigital/Hausku --ref main
  exit 0
fi

git add -A
git commit -m "$MSG"
git push origin main

echo "Push ke GitHub selesai. GitHub Actions otomatis men-deploy ke https://tokohausku.online"
