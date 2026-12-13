#!/usr/bin/env bash
# yayin.sh sınaması (K-112): birim testi atlama kararı ve deploy-v2.yml'den "Sına" ile "Derle" adımlarının okunması.
#   bash scripts/yayin_test.sh   (0 = geçti; ağ gerekmez, birkaç saniye)
set -uo pipefail
d=$(cd "$(dirname "$0")" && pwd); h=0; n=0
T=$(mktemp -d "${TMPDIR:-/tmp}/yayin-test-XXXXXX"); trap 'rm -rf "$T"' EXIT
ok() { echo "✓ $1"; n=$((n + 1)); }
no() { echo "✗ $1"; h=1; }
iddia() { if eval "$2"; then ok "$1"; else no "$1"; fi; }
Y="$d/yayin.sh"
SATIR="[KAPI] 974620e — YEŞİL (ana dal ağacı 3a37d424f51e = sınanan ağaç)"

# ---- karar ----
iddia "kimlik tutuyor → birim atlanır" '[ "$(bash "$Y" --karar "$SATIR" 3a37d424f51e9b0c1d2e3f405162738495a6b7c8)" = "atla 3a37d424f51e" ]'
iddia "kimlik yok → birim koşar" '[ "$(bash "$Y" --karar "[KAPI] 974620e — YEŞİL (tek cihaz)" 3a37d424f51e9b0c)" = "kos kimlik yok" ]'
iddia "kimlik farklı → birim koşar" '[ "$(bash "$Y" --karar "$SATIR" 5e4862242bc29b0c)" = "kos kimlik farklı (3a37d424f51e)" ]'
iddia "--birim → kimlik tutsa da birim koşar" '[ "$(bash "$Y" --karar "$SATIR" 3a37d424f51e9b0c --birim)" = "kos --birim" ]'
iddia "boş satır (KAPI yorumu yok, --kuru) → birim koşar" '[ "$(bash "$Y" --karar "" 3a37d424f51e)" = "kos kimlik yok" ]'

# ---- deploy-v2.yml'den adımlar ----
J=$(bash "$Y" --adimlar "$d/../.github/workflows/deploy-v2.yml" 2>&1); K=$?
alan() { python3 -c 'import json,sys;print(json.loads(sys.argv[1])[sys.argv[2]], end="")' "$J" "$1"; }
iddia "deploy-v2.yml okunur (çıkış 0)" '[ "$K" = 0 ]'
iddia "Sına adımı: npm ci, doğrulayıcı ve npm test" '[ "$(alan sina)" = "$(printf "npm ci\nnpm run content:validate && npm test\n")" ]'
iddia "birimsiz Sına: npm test yok, npm ci ve doğrulayıcı var" '[ "$(alan sina_birimsiz)" = "$(printf "npm ci\nnpm run content:validate\n")" ]'
iddia "Derle adımı: içerik ve web derlemesi" '[ "$(alan derle)" = "$(printf "npm run content:build && npm run build -w web\n")" ]'
iddia "Sına + Derle = eski Derle adımının komutları, aynı sıra" '[ "$(alan sina; alan derle)" = "$(printf "npm ci\nnpm run content:validate && npm test\nnpm run content:build && npm run build -w web\n")" ]'

# ---- adlardan biri yoksa durur ----
python3 - "$d/../.github/workflows/deploy-v2.yml" "$T" <<'PY'
import sys, yaml
y = yaml.safe_load(open(sys.argv[1], encoding="utf-8"))
for ad in ("Sına", "Derle"):
    z = yaml.safe_load(open(sys.argv[1], encoding="utf-8"))
    z["jobs"]["publish"]["steps"] = [a for a in z["jobs"]["publish"]["steps"] if a.get("name") != ad]
    yaml.safe_dump(z, open("%s/%s.yml" % (sys.argv[2], "sinasiz" if ad == "Sına" else "derlesiz"), "w", encoding="utf-8"), allow_unicode=True)
PY
for f in sinasiz derlesiz; do
  C=$(bash "$Y" --adimlar "$T/$f.yml" 2>&1); K=$?
  iddia "$f deploy-v2.yml → durur, \"yayin.sh güncellenmeli\"" '[ "$K" != 0 ] && printf "%s" "$C" | grep -q "yayin.sh güncellenmeli"'
done

echo "yayin_test: $n ✓, $([ "$h" = 0 ] && echo 0 || echo "en az 1") ✗"
exit $h
