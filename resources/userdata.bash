#!/bin/bash
exec > /var/log/user-data.log 2>&1
set -e

# ── Fill these in before launching ───────────────────────────────────────────
GITHUB_USER="YourGitHubUsername"
GITHUB_PAT="ghp_yourPersonalAccessTokenHere"
GITHUB_REPO="Cloud-Computing-Assignment-1-Group-157"
S3_BUCKET="music-app-yourname-2026"
# ─────────────────────────────────────────────────────────────────────────────

echo "=== Setup started: $(date) ==="

dnf update -y
dnf install -y git
curl -fsSL https://rpm.nodesource.com/setup_20.x | bash -
dnf install -y nodejs

git clone "https://${GITHUB_USER}:${GITHUB_PAT}@github.com/${GITHUB_USER}/${GITHUB_REPO}.git" /home/ec2-user/app

cd /home/ec2-user/app
npm install

ln -s /home/ec2-user/app/resources/2026a2_songs.json /home/ec2-user/app/2026a2_songs.json

sed -i "s/your-music-app-bucket/${S3_BUCKET}/g" database/uploadImages.js

node database/createLoginTable.js
node database/createMusicTable.js
node database/loadMusicData.js
node database/uploadImages.js

echo "=== Setup complete: $(date) ==="