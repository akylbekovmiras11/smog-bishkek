#!/bin/sh
# Собирает сайт и публикует его в ветку gh-pages. Запуск: npm run pages
# Домен сайта. Чтобы собрать без домена: DOMAIN= npm run pages
set -e
DOMAIN=${DOMAIN-smogbishkek.info}
cd "$(dirname "$0")/.."
if [ -n "$DOMAIN" ]; then export BASE_PATH= SITE_URL="https://$DOMAIN"; else export BASE_PATH=/smog-bishkek; fi
rm -rf .next out
PAGES=1 npx next build
node tools/csp.mjs out
touch out/.nojekyll
[ -z "$DOMAIN" ] || echo "$DOMAIN" > out/CNAME
rm -rf out/.git && git -C out init -qb gh-pages && git -C out add -A && git -C out commit -qm "Сборка $(git rev-parse --short HEAD)"
git -C out push -qf "$(git remote get-url origin)" gh-pages
