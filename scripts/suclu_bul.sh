#!/usr/bin/env bash
# suclu_bul.sh — kırmızı toplu denetimde suçlu işi ölçerek bulur (K-86). Tahmin yok: ön ekler ikili aramayla gerçek motorda koşulur.
#
# Kullanım:
#   scripts/suclu_bul.sh --taban <commit> --cihaz "iPhone 15 Pro Max" --adim <tests/e2e dosya adı> [--adim …] <baş 1> <baş 2> …
#     --taban  birleştirmenin tabanı (ana dalın commit'i)
#     --cihaz  ci-v2.yml webkit matrisindeki bir cihaz
#     --adim   koşulacak uçtan uca dosya (ör. gezgin.py); ci-v2.yml'de bu dosyayı koşan her webkit adımı koşar
#     <baş …>  denetim sırasındaki işlerin baş commit'leri, sırayla
#     --out    günlük klasörü (varsayılan /tmp/suclu-<zaman>; günlükler kalır, çalışma ağacı kaldırılır)
#
# Ne yapar: /tmp altında temiz bir çalışma ağacı açar; her ön ek k için ağacı temizler (git clean -fdx), tabana döner, ilk k baş
# commit'i sırayla `git merge --no-ff --no-edit` ile birleştirir; `npm ci` (kilit dosyası önceki ön ekle aynıysa yinelenmez: node_modules
# korunur); e2e derlemesi (kapi.sh'nin KAPI_E2E_DERLEME varsayılanı: ci-v2.yml derleme adımının e2e kısmı); sonra yalnız verilen adımlar
# (komutlar scripts/kapi_adimlar.py ile ağacın ci-v2.yml'inden, kapi.sh'nin cihaz ikamesiyle) E2E_BROWSER=webkit E2E_DEVICE=<cihaz> ile.
# Düşen adım bir kez yeniden koşar (sallantı kuralı): yeniden koşuda geçerse ön ek "geçti" sayılır.
# Arama: önce tam sıra (geçerse sallantı), sonra en küçük düşen ön ek ikili aramayla; hiç geçen ön ek görülmediyse ön ek 0 (taban) koşulur.
#
# Çıktının son satırı dört biçimden biridir:
#   SUÇLU: <baş> (sırada <k>.; adım <dosya>)   ve altında   KALAN SIRA: <baş> …   ve   KALAN SIRADA ADIMLAR: geçti|düştü
#       (kalan sıra: suçlu ve suçluyu içeren her baş çıkarılmış; `git merge-base --is-ancestor <suçlu> <öteki>`. Kalan sıranın birleşik
#        ağacında aynı adımlar bir kez daha koşar; düşerse ikinci bir suçlu vardır ve son satır "KARAR YOK: kalan sırada da düşüyor")
#   TABANDA DÜŞÜYOR: <dosya>        (ön ek 0'da da düşüyor: suç kuyrukta değil)
#   TAM SIRADA GEÇİYOR: <dosya>     (yeniden üretilemedi: sallantı)
#   KARAR YOK: <neden>              (çakışma, derleme düştü, WebKit yok, …)
# Çıkış kodu: 0 SUÇLU (kalan sıra geçti) · 1 TABANDA DÜŞÜYOR · 3 TAM SIRADA GEÇİYOR · 4 KARAR YOK · 2 kullanım hatası
#
# Hiçbir yere itmez, hiçbir dalı değiştirmez (birleştirmeler ayrık başlı geçici ağaçta), çalışma ağacını kaldırır. WebKit yoksa Chromium'a
# düşmez: KARAR YOK.
# Ortam (yalnız sınamalar için; varsayılanlar gerçek koşu içindir): SUCLU_KUR (kurulum komutu; varsayılan "npm ci --no-audit --no-fund")
#   · KAPI_E2E_DERLEME (e2e derleme komutu; kapi.sh ile aynı ad ve varsayılan)
set -uo pipefail
# Koşu saatler sürer; bu arada betik dosyası değişirse bash yarıda bozulur: kapi.sh gibi önce kendini ve kapi_adimlar.py'yi kopyalar.
if [ -z "${SUCLU_KOPYA:-}" ]; then
  _k=$(mktemp -d "${TMPDIR:-/tmp}/suclu-betik-XXXXXX"); _d=$(cd "$(dirname "$0")" && pwd)
  cp "$_d/suclu_bul.sh" "$_d/kapi_adimlar.py" "$_k/" || exit 2
  SUCLU_KOPYA="$_k" SUCLU_KOK=$(git -C "$_d" rev-parse --show-toplevel) exec bash "$_k/suclu_bul.sh" "$@"
fi

kullanim() { sed -n '3,9p' "$0" >&2; rm -rf "$SUCLU_KOPYA"; exit 2; }
TABAN=""; CIHAZ=""; ADIMLAR=(); BASLAR=(); OUT=""
while [ $# -gt 0 ]; do
  case "$1" in
    --taban) TABAN="${2:-}"; shift 2 ;;
    --cihaz) CIHAZ="${2:-}"; shift 2 ;;
    --adim)  ADIMLAR+=("${2:-}"); shift 2 ;;
    --out)   OUT="${2:-}"; shift 2 ;;
    -h|--help) kullanim ;;
    -*) echo "bilinmeyen seçenek: $1" >&2; kullanim ;;
    *) BASLAR+=("$1"); shift ;;
  esac
done
[ -n "$TABAN" ] && [ -n "$CIHAZ" ] && [ ${#ADIMLAR[@]} -gt 0 ] && [ ${#BASLAR[@]} -gt 0 ] || kullanim
for a in "${ADIMLAR[@]}"; do [[ "$a" =~ ^[A-Za-z0-9_]+\.py$ ]] || { echo "--adim tests/e2e altındaki dosya adı olmalı: $a" >&2; kullanim; }; done

BETIK_DIZIN=$(cd "$(dirname "$0")" && pwd)
KOK="${SUCLU_KOK:-}"; [ -n "$KOK" ] || exit 2
GK=(-c user.name=suclu_bul -c user.email=suclu_bul@yerel -c advice.detachedHead=false)
G=(git -C "$KOK" "${GK[@]}")
ADIM_ADI=$(IFS=,; echo "${ADIMLAR[*]}")
OUT=${OUT:-/tmp/suclu-$(date -u +%Y%m%d-%H%M%S)-$$}
mkdir -p "$OUT/gunluk" || exit 2
IS=$(mktemp -d "${TMPDIR:-/tmp}/suclu-is-XXXXXX"); AGAC="$IS/agac"; GA=(git -C "$AGAC" "${GK[@]}")
cp "$BETIK_DIZIN/kapi_adimlar.py" "$IS/" || exit 2   # koşu sürerken betikler değişse de aynı kalsın
temizle() { "${G[@]}" worktree remove --force "$AGAC" >/dev/null 2>&1; rm -rf "$IS" "$SUCLU_KOPYA"; "${G[@]}" worktree prune >/dev/null 2>&1; }
trap temizle EXIT
KUR=${SUCLU_KUR:-npm ci --no-audit --no-fund}
DERLE=${KAPI_E2E_DERLEME:-DW_E2E_FIXTURES=1 npm run content:build && (cd web && npx vite build --mode e2e --outDir dist-e2e) && DW_E2E_FIXTURES=1 DW_E2E_TESPIT=gercek npm run content:build && (cd web && npx vite build --mode e2e --outDir dist-e2e-gercek)}

son() { echo "$1"; exit "$2"; }   # son satır + çıkış
log() { printf '%s\n' "$*"; }

# ---- commit'ler ----
cozum() { "${G[@]}" rev-parse -q --verify "$1^{commit}" 2>/dev/null; }
TABAN_SHA=$(cozum "$TABAN") || son "KARAR YOK: taban bulunamadı ($TABAN)" 4
SHA=()
for b in "${BASLAR[@]}"; do
  s=$(cozum "$b") || { "${G[@]}" fetch -q --no-tags origin "$b" >/dev/null 2>&1; s=$(cozum "$b"); } || son "KARAR YOK: commit bulunamadı ($b)" 4
  SHA+=("$s")
done
N=${#BASLAR[@]}

# ---- WebKit ----
if ! python3 - <<'PY' >"$OUT/gunluk/webkit.log" 2>&1
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    p.webkit.launch().close()
PY
then son "KARAR YOK: WebKit açılamıyor (Chromium'a düşülmez; günlük $OUT/gunluk/webkit.log)" 4; fi

"${G[@]}" worktree add -q --detach "$AGAC" "$TABAN_SHA" >"$OUT/gunluk/agac.log" 2>&1 || son "KARAR YOK: çalışma ağacı açılamadı" 4
mkdir -p "$IS/tmp/shots" "$IS/tmp/visual"
KILIT_SON=""
CAKISMA=""; HATA=""; DUSEN_ADIM=""

# hazirla <ad> <commit…>: ağacı tabana döndürür, verilen commit'leri sırayla birleştirir, kurar, derler. 0 = hazır.
hazirla() {
  local ad="$1"; shift
  local g="$OUT/gunluk/$ad" c k
  ( cd "$AGAC" && git reset -q --hard && git clean -q -fdx -e node_modules && git checkout -q --detach "$TABAN_SHA" ) >"$g-agac.log" 2>&1 \
    || { HATA="ağaç tabana döndürülemedi ($ad)"; return 1; }
  for c in "$@"; do
    if ! "${GA[@]}" merge --no-ff --no-edit -q "$c" >>"$g-agac.log" 2>&1; then
      "${GA[@]}" merge --abort >/dev/null 2>&1
      CAKISMA="$c"; HATA="çakışma ($(kisa "$c") birleşmiyor; ön ek $ad)"; return 1
    fi
  done
  k=$(cd "$AGAC" && { cat package-lock.json 2>/dev/null; find . -path ./node_modules -prune -o -name package.json -not -path '*/node_modules/*' -print 2>/dev/null | sort | xargs cat 2>/dev/null; } | sha256sum | cut -c1-16)
  if [ "$k" != "$KILIT_SON" ] || [ ! -d "$AGAC/node_modules" ]; then
    ( cd "$AGAC" && bash --noprofile --norc -eo pipefail -c "$KUR" ) </dev/null >"$g-kurulum.log" 2>&1 || { HATA="kurulum düştü (ön ek $ad; $g-kurulum.log)"; KILIT_SON=""; return 1; }
    KILIT_SON="$k"
  fi
  ( cd "$AGAC" && bash --noprofile --norc -eo pipefail -c "$DERLE" ) </dev/null >"$g-derleme.log" 2>&1 || { HATA="derleme düştü (ön ek $ad; $g-derleme.log)"; return 1; }
  return 0
}

# komutlar: ağacın ci-v2.yml'inden, verilen dosyaları koşan webkit adımları (kapi.sh'nin cihaz ve /tmp ikamesiyle)
komutlar() {  # → "$IS/komut.tsv" (dosya \t ad \t komut-b64)
  python3 "$IS/kapi_adimlar.py" "$AGAC/.github/workflows/ci-v2.yml" >"$IS/adimlar.tsv" 2>"$IS/adimlar.err" || { HATA="ci-v2.yml adımları okunamadı: $(tail -n1 "$IS/adimlar.err")"; return 1; }
  awk -F'\t' '$1=="cihaz"{print $2}' "$IS/adimlar.tsv" | grep -qxF "$CIHAZ" || { HATA="--cihaz '$CIHAZ' ci-v2.yml matrisinde yok"; return 1; }
  : > "$IS/komut.tsv"
  local a is ad b64 komut var
  for a in "${ADIMLAR[@]}"; do
    var=0
    while IFS=$'\t' read -r is ad b64; do
      [ "$is" = webkit ] || continue
      komut=$(printf %s "$b64" | base64 -d)
      printf %s "$komut" | grep -qE "\\bpython3?[[:space:]]+${a//./\\.}([[:space:]]|$)" || continue
      komut=${komut//'${{ matrix.device }}'/$CIHAZ}
      komut=${komut//\/tmp\//$IS\/tmp\/}
      printf '%s\t%s\t%s\n' "$a" "$ad" "$(printf %s "$komut" | base64 -w0)" >> "$IS/komut.tsv"; var=1
    done < "$IS/adimlar.tsv"
    [ $var = 1 ] || { HATA="ci-v2.yml'de $a dosyasını koşan webkit adımı yok"; return 1; }
  done
}

# adim_kos <ad>: verilen adımları koşar; düşen bir kez yeniden. 0 = hepsi geçti, 1 = biri düştü (DUSEN_ADIM).
adim_kos() {
  local ad="$1" dosya isim b64 komut g n=0
  DUSEN_ADIM=""
  while IFS=$'\t' read -r dosya isim b64; do
    n=$((n+1)); komut=$(printf %s "$b64" | base64 -d); g="$OUT/gunluk/$ad-adim$n-$dosya"
    if ( cd "$AGAC" && export CI=true E2E_BROWSER=webkit E2E_DEVICE="$CIHAZ" && bash --noprofile --norc -eo pipefail -c "$komut" ) </dev/null >"$g.log" 2>&1; then
      log "    ✓ $isim"
    elif ( cd "$AGAC" && export CI=true E2E_BROWSER=webkit E2E_DEVICE="$CIHAZ" && bash --noprofile --norc -eo pipefail -c "$komut" ) </dev/null >"$g.yeniden.log" 2>&1; then
      log "    ✓ $isim (ilk koşuda düştü, yeniden koşuda geçti: sallantı)"
    else
      log "    ✗ $isim (yeniden koşuda da düştü; $g.yeniden.log)"
      DUSEN_ADIM="$dosya"; return 1
    fi
  done < "$IS/komut.tsv"
  return 0
}

kisa() { printf %s "$1" | cut -c1-8; }
declare -A SONUC   # ön ek → gecti|dustu
declare -A DUSEN_AT
dene() {  # dene <k>: ön ek k'yi koşar; SONUC[k]. Dönüş 0 = karar alındı, 1 = KARAR YOK (HATA)
  local k="$1" bas=$(date +%s)
  log "▶ ön ek $k/$N$([ "$k" -gt 0 ] && printf ' (son: %s)' "${BASLAR[$((k-1))]}")"
  hazirla "on-ek-$k" "${SHA[@]:0:$k}" || return 1
  komutlar || return 1
  if adim_kos "on-ek-$k"; then SONUC[$k]=gecti; else SONUC[$k]=dustu; DUSEN_AT[$k]="$DUSEN_ADIM"; fi
  log "  → ${SONUC[$k]} ($(( $(date +%s) - bas )) sn)"
}

log "suclu_bul: taban $(kisa "$TABAN_SHA"), $N iş, cihaz $CIHAZ, adım $ADIM_ADI · günlük $OUT"
dene "$N" || son "KARAR YOK: $HATA" 4
[ "${SONUC[$N]}" = gecti ] && son "TAM SIRADA GEÇİYOR: $ADIM_ADI" 3
# en küçük düşen ön ek: lo geçer (ya da taban, henüz koşulmadı), hi düşer
lo=0; hi=$N
while [ $((hi - lo)) -gt 1 ]; do
  m=$(( (lo + hi) / 2 ))
  dene "$m" || son "KARAR YOK: $HATA" 4
  if [ "${SONUC[$m]}" = gecti ]; then lo=$m; else hi=$m; fi
done
if [ "$lo" -eq 0 ]; then
  dene 0 || son "KARAR YOK: $HATA" 4
  [ "${SONUC[0]}" = dustu ] && son "TABANDA DÜŞÜYOR: ${DUSEN_AT[0]}" 1
fi
SUC_I=$((hi - 1)); SUC="${SHA[$SUC_I]}"
KALAN=(); KALAN_SHA=()
for i in $(seq 0 $((N - 1))); do
  "${G[@]}" merge-base --is-ancestor "$SUC" "${SHA[$i]}" && continue
  KALAN+=("${BASLAR[$i]}"); KALAN_SHA+=("${SHA[$i]}")
done
SUC_SATIR="SUÇLU: ${BASLAR[$SUC_I]} (sırada $hi.; adım ${DUSEN_AT[$hi]})"
KALAN_SATIR="KALAN SIRA: ${KALAN[*]:-}"
if [ ${#KALAN_SHA[@]} -eq 0 ]; then
  printf '%s\n%s\n%s\n' "$SUC_SATIR" "$KALAN_SATIR" "KALAN SIRADA ADIMLAR: geçti (kalan sıra boş: taban)"; exit 0
fi
log "▶ kalan sıra (${#KALAN_SHA[@]} iş; ${BASLAR[$SUC_I]} ve onu içeren işler çıktı)"
if ! hazirla "kalan" "${KALAN_SHA[@]}" || ! komutlar; then printf '%s\n%s\n' "$SUC_SATIR" "$KALAN_SATIR"; son "KARAR YOK: kalan sıra: $HATA" 4; fi
if adim_kos "kalan"; then printf '%s\n%s\n%s\n' "$SUC_SATIR" "$KALAN_SATIR" "KALAN SIRADA ADIMLAR: geçti"; exit 0; fi
printf '%s\n%s\n%s\n' "$SUC_SATIR" "$KALAN_SATIR" "KALAN SIRADA ADIMLAR: düştü"
son "KARAR YOK: kalan sırada da düşüyor" 4
