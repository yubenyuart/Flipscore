#!/usr/bin/env bash
# 把网页层拷进 iOS 工程资源目录（CI 和本地构建共用）
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf ios/WebAssets
mkdir -p ios/WebAssets/Web
cp -R score-viewer/* ios/WebAssets/Web/
# 原生不需要的 Android/浏览器侧文件可在这里删
rm -f ios/WebAssets/Web/THIRD_PARTY_NOTICES.txt
echo "web synced"
