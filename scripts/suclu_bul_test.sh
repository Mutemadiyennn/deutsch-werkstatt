#!/usr/bin/env bash
# suclu_bul.sh sınaması (K-86): sahte depo, sahte ci-v2.yml, sahte e2e adımı ve sahte playwright ile 8 durum
# (kapi_akis_test.sh'nin yöntemi). WebKit, ağ ve npm gerekmez; kurulum ve derleme ortam değişkeniyle sahtedir.
#   bash scripts/suclu_bul_test.sh   (0 = geçti; ~30 sn)
# Sahte adım (tests/e2e/gezgin.py) ağaçta "bozuk/<ad>" dosyası varsa düşer; "sallanti/<ad>" dosyası varsa her ağaçta yalnız ilk koşuda düşer.
set -uo pipefail
unset KAPI_KOPYA KAPI_KOK_YOL KAPI_E2E_DERLEME SUCLU_KUR SUCLU_KOPYA SUCLU_KOK
d=$(cd "$(dirname "$0")" && pwd); h=0
T=$(mktemp -d "${TMPDIR:-/tmp}/suclu-test-XXXXXX"); trap "[ \"\${TUT:-}\" ] || rm -rf \"\$T\"" EXIT
ok() { echo "✓ $1"; }
no() { echo "✗ $1"; h=1; }

# ---- sahte playwright (WebKit denetimi geçsin) ----
mkdir -p "$T/pw/playwright"; : > "$T/pw/playwright/__init__.py"
cat > "$T/pw/playwright/sync_api.py" <<'PY'
class _T:
    def launch(self): return self
    def close(self): pass
class _P:
    webkit = _T()
    def __enter__(self): return self
    def __exit__(self, *a): return False
def sync_playwright(): return _P()
PY
export PYTHONPATH="$T/pw${PYTHONPATH:+:$PYTHONPATH}"
export SUCLU_KUR='mkdir -p node_modules && echo kurulum >> "$KAYIT.kur"' KAPI_E2E_DERLEME='echo derleme > derlendi.txt'
export KAYIT="$T/kayit" TMPDIR="$T/tmp"; mkdir -p "$TMPDIR"

# ---- sahte depo kurucu: depo <ad> → $T/<ad> (taban commit'i hazır, betikler içinde) ----
depo() {
  local R="$T/$1"; rm -rf "$R"; mkdir -p "$R/scripts" "$R/tests/e2e" "$R/.github/workflows"
  cp "$d/suclu_bul.sh" "$d/kapi_adimlar.py" "$R/scripts/"
  cat > "$R/.github/workflows/ci-v2.yml" <<'Y'
jobs:
  check:
    steps:
      - run: npm ci
      - name: Tip
        run: echo tip
  webkit:
    strategy: { matrix: { device: ["iPhone 15", "iPhone 15 Pro Max", "iPhone 16 Pro Max"] } }
    steps:
      - name: Playwright + WebKit
        run: echo
      - name: Çekirdek
        run: cd tests/e2e && python v2_core.py
      - name: DN-2 gezgin (her ekranda her düğme)
        run: mkdir -p /tmp/shots && cd tests/e2e && python gezgin.py --out /tmp/shots/gezgin.json --cihaz "${{ matrix.device }}"
Y
  cat > "$R/tests/e2e/gezgin.py" <<'PY'
import os, subprocess, sys
kok = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
bas = subprocess.run(["git", "-C", kok, "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
cihaz = sys.argv[sys.argv.index("--cihaz") + 1]
with open(os.environ["KAYIT"], "a") as f:
    f.write(f"{bas}\t{cihaz}\t{os.environ.get('E2E_DEVICE')}\t{os.environ.get('E2E_BROWSER')}\t{sys.argv[sys.argv.index('--out') + 1]}\n")
assert os.path.exists(os.path.join(kok, "derlendi.txt")), "derleme yok"
if os.path.isdir(os.path.join(kok, "bozuk")) and os.listdir(os.path.join(kok, "bozuk")):
    print("  ✗ bilerek bozuk:", os.listdir(os.path.join(kok, "bozuk"))); sys.exit(1)
if os.path.isdir(os.path.join(kok, "sallanti")) and os.listdir(os.path.join(kok, "sallanti")):
    s = os.environ["KAYIT"] + ".sallanti." + bas
    if not os.path.exists(s):
        open(s, "w").close(); print("  ✗ sallantı: ilk koşu"); sys.exit(1)
print("  ✓ gezgin")
PY
  printf 'print("v2_core koşmamalı"); raise SystemExit(1)\n' > "$R/tests/e2e/v2_core.py"
  printf 'node_modules/\nderlendi.txt\n' > "$R/.gitignore"
  ( cd "$R" && git init -q -b main && git config user.name t && git config user.email t@t && git add -A && git commit -qm taban )
}
# is <depo> <ad> [dosya…]: tabandan (ya da ATA'dan) dal açar, dosyaları ekler; baş commit'i yazar
is_() {
  local R="$T/$1" ad="$2"; shift 2
  ( cd "$R" && git checkout -q -b "is-$ad" "${ATA:-main}" && for f in "$@"; do mkdir -p "$(dirname "$f")"; echo "$ad" > "$f"; done \
    && echo "$ad" > "is-$ad.txt" && git add -A && git commit -qm "$ad" && git rev-parse HEAD && git checkout -q main )
}
kos() { # kos <depo> <ad> <baş…> → $T/<ad>.out, $T/<ad>.kod
  local R="$T/$1" ad="$2"; shift 2; : > "$KAYIT"; : > "$KAYIT.kur"
  ( cd "$R" && git for-each-ref --format='%(refname) %(objectname)' > "$T/$ad.ref-once"; git worktree list | wc -l > "$T/$ad.agac-once" )
  bash "$R/scripts/suclu_bul.sh" --taban main --cihaz "iPhone 15 Pro Max" --adim gezgin.py --out "$T/$ad.gunluk" "$@" > "$T/$ad.out" 2>&1
  echo $? > "$T/$ad.kod"
  ( cd "$R" && git for-each-ref --format='%(refname) %(objectname)' > "$T/$ad.ref-sonra"; git worktree list | wc -l > "$T/$ad.agac-sonra" )
}
sonsatir() { tail -n "${2:-1}" "$T/$1.out"; }
iddia() { if eval "$2"; then ok "$1"; else no "$1"; echo "    --- çıktı:"; sed 's/^/    /' "$T/$3.out"; return 1; fi; }
D=0; durum() { iddia "$@" && D=$((D+1)); }   # 8 durumun ana iddiası
temiz() { # dallar ve ref'ler aynı, çalışma ağacı listesi aynı, geçici ağaç kaldırıldı
  [ "$(cat "$T/$1.ref-once")" = "$(cat "$T/$1.ref-sonra")" ] && [ "$(cat "$T/$1.agac-once")" = "$(cat "$T/$1.agac-sonra")" ] \
    && [ -z "$(ls -A "$TMPDIR")" ]
}

# ---- 1–3: suçlu ilk, ortada, son (5 iş) ----
for durum in "1:ilk" "3:ortadaki" "5:son"; do
  k=${durum%%:*}; ad=${durum#*:}
  depo a; A=(); for i in 1 2 3 4 5; do if [ "$i" = "$k" ]; then A+=("$(is_ a "$i" "bozuk/$i")"); else A+=("$(is_ a "$i")"); fi; done
  kos a "s$k" "${A[@]}"
  bek="SUÇLU: ${A[$((k-1))]} (sırada $k.; adım gezgin.py)"
  kalan=$(for i in 1 2 3 4 5; do [ "$i" = "$k" ] || printf '%s ' "${A[$((i-1))]}"; done | sed 's/ $//')
  durum "suçlu $ad iş ($k/5): SUÇLU, KALAN SIRA dört iş, kalan sırada geçti, çıkış 0" \
    '[ "$(cat $T/s'$k'.kod)" = 0 ] && [ "$(sonsatir s'$k' 3)" = "$(printf "%s\nKALAN SIRA: %s\nKALAN SIRADA ADIMLAR: geçti" "$bek" "$kalan")" ]' "s$k"
  iddia "suçlu $ad iş: dal ve çalışma ağacı değişmedi, geçici ağaç kaldırıldı" 'temiz s'$k s$k
done
# adım cihaz ikamesiyle ve webkit ortamıyla koştu; v2_core (başka adım) koşmadı; derleme her ön ekte
iddia "adım: --cihaz ci-v2.yml ikamesiyle ve E2E_DEVICE/E2E_BROWSER ile, /tmp şeride özel" \
  'awk -F"\t" "\$2!=\"iPhone 15 Pro Max\" || \$3!=\"iPhone 15 Pro Max\" || \$4!=\"webkit\" || \$5 ~ /^\/tmp\/shots/ {e=1} END{exit e}" "$KAYIT" && [ -s "$KAYIT" ] && ! grep -q "v2_core koşmamalı" $T/s5.gunluk/*.log' s5
iddia "kurulum: kilit değişmedikçe yinelenmez (son durumda 1 kez)" '[ "$(wc -l < "$KAYIT.kur")" = 1 ]' s5

# ---- 4: suçluyu içeren iki iş birlikte çıkar (4. iş 2.'nin üstüne kurulu) ----
depo b
B1=$(is_ b 1); B2=$(is_ b 2 bozuk/2); B3=$(is_ b 3); B4=$(ATA=is-2 is_ b 4); B5=$(is_ b 5)
kos b icerir "$B1" "$B2" "$B3" "$B4" "$B5"
durum "suçluyu içeren iş de çıkar: SUÇLU 2., KALAN SIRA 1 3 5, kalan sırada geçti" \
  '[ "$(cat $T/icerir.kod)" = 0 ] && [ "$(sonsatir icerir 3)" = "$(printf "SUÇLU: %s (sırada 2.; adım gezgin.py)\nKALAN SIRA: %s %s %s\nKALAN SIRADA ADIMLAR: geçti" "$B2" "$B1" "$B3" "$B5")" ]' icerir

# ---- 5: tabanda düşüyor ----
depo c
( cd "$T/c" && mkdir bozuk && echo t > bozuk/taban && git add -A && git commit -qm "taban bozuk" )
C=(); for i in 1 2 3; do C+=("$(is_ c "$i")"); done
kos c taban "${C[@]}"
durum "tabanda düşüyor: son satır TABANDA DÜŞÜYOR: gezgin.py, çıkış 1, SUÇLU yok" \
  '[ "$(cat $T/taban.kod)" = 1 ] && [ "$(sonsatir taban)" = "TABANDA DÜŞÜYOR: gezgin.py" ] && ! grep -q "^SUÇLU" $T/taban.out' taban

# ---- 6: tam sırada geçiyor ----
depo e
E=(); for i in 1 2 3; do E+=("$(is_ e "$i")"); done
kos e gecer "${E[@]}"
durum "tam sırada geçiyor: son satır TAM SIRADA GEÇİYOR: gezgin.py, çıkış 3, tek ön ek koştu" \
  '[ "$(cat $T/gecer.kod)" = 3 ] && [ "$(sonsatir gecer)" = "TAM SIRADA GEÇİYOR: gezgin.py" ] && [ "$(wc -l < "$KAYIT")" = 1 ]' gecer

# ---- 7: çakışma ----
depo f
F1=$(is_ f 1 ortak.txt); F2=$(is_ f 2); F3=$(is_ f 3 ortak.txt)
kos f cakisma "$F1" "$F2" "$F3"
durum "çakışma: son satır KARAR YOK: çakışma …, çıkış 4, dal ve ağaç değişmedi" \
  '[ "$(cat $T/cakisma.kod)" = 4 ] && sonsatir cakisma | grep -q "^KARAR YOK: çakışma (${F3:0:8} birleşmiyor" && temiz cakisma' cakisma

# ---- 8: sallantı (1. iş ilk koşuda düşürür, yeniden koşuda geçer) + gerçek suçlu 3. iş ----
depo g
G1=$(is_ g 1 sallanti/1); G2=$(is_ g 2); G3=$(is_ g 3 bozuk/3); G4=$(is_ g 4)
kos g sallanti "$G1" "$G2" "$G3" "$G4"
durum "sallantı suçlu sayılmaz: SUÇLU 3. iş (1. değil), kalan sırada geçti; günlükte yeniden koşu" \
  '[ "$(cat $T/sallanti.kod)" = 0 ] && [ "$(sonsatir sallanti 3)" = "$(printf "SUÇLU: %s (sırada 3.; adım gezgin.py)\nKALAN SIRA: %s %s %s\nKALAN SIRADA ADIMLAR: geçti" "$G3" "$G1" "$G2" "$G4")" ] && grep -q "sallantı" $T/sallanti.out' sallanti

# ---- ek: WebKit yoksa Chromium'a düşmez; kullanım hatası ----
mkdir -p "$T/yok/playwright"; printf 'raise ImportError("webkit yok")\n' > "$T/yok/playwright/__init__.py"
( export PYTHONPATH="$T/yok"; kos e webkityok "${E[@]}" )
iddia "WebKit yok: KARAR YOK: WebKit açılamıyor, çıkış 4, adım koşmadı" \
  '[ "$(cat $T/webkityok.kod)" = 4 ] && sonsatir webkityok | grep -q "^KARAR YOK: WebKit açılamıyor" && [ ! -s "$KAYIT" ]' webkityok
bash "$T/e/scripts/suclu_bul.sh" --taban main >/dev/null 2>&1; k=$?
[ $k = 2 ] && ok "kullanım hatası: çıkış 2" || no "kullanım hatası çıkışı $k"

echo "suclu_bul_test: $D/8 durum $([ $h = 0 ] && echo temiz || echo KIRMIZI)"; exit $h
