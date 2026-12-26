#!/usr/bin/env bash
# Dựng một bản cũ vào dist/ban-cu để so sánh với bản mới ngay trên web.
# Dùng: bash scripts/old-version.sh <commit>, sau `npm run build`. Muốn gỡ: xoá bước này trong deploy.yml.
set -euo pipefail
commit=$1
tmp=.ban-cu
rm -rf "$tmp" dist/ban-cu
mkdir "$tmp"
git archive "$commit" | tar -x -C "$tmp"
cd "$tmp"
# Dữ liệu lưu riêng: hai bản cùng tên miền, để chung thì bản cũ bỏ mất điểm mới trong lịch.
grep -rlE "['\"]dl-" src index.html | xargs sed -i -E "s/(['\"])dl-/\1cu-dl-/g"
nhan='<div style="position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:99;padding:2px 10px;border-radius:0 0 8px 8px;background:#7a1f12;color:#fff;font:600 12px sans-serif;pointer-events:none">Bản cũ</div>'
sed -i "s|</body>|$nhan</body>|" index.html
sed -i 's/<title>/<title>(Bản cũ) /; s#</head>#<meta name="robots" content="noindex" /></head>#' index.html
# Gói không đổi giữa hai bản thì dùng chung node_modules của thư mục cha.
if cmp -s package-lock.json ../package-lock.json; then
  sed -i 's#"/node_modules/#"../node_modules/#g' index.html
  bin=../node_modules/.bin
else
  npm ci
  bin=node_modules/.bin
fi
"$bin/vite" build --logLevel warn
# Hai bộ lưu khi mất mạng xoá của nhau, nên chỉ bản mới có.
rm -f dist/sw.js
cd ..
cp -r "$tmp/dist" dist/ban-cu
rm -rf "$tmp"
