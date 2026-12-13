#!/usr/bin/env bash
# kapi.sh — Actions'sız sınama kapısı (PM 7046691693 "Actionssız düzen", kesin hâli PM 7047288255; PM-079 md. 4–5; K-21 süre ve erken durma).
#
# Ne yapar: ci-v2.yml'in koştuğunu AYNI SIRAYLA koşar (adımlar ci-v2.yml'den okunur; scripts/kapi_adimlar.py):
#   npm ci → tip → birim → içerik kapısı → (raf testleri, anahtar taraması) → derleme + e2e derlemesi + paket raporu (D-130)
#   → Worker paketleme → WebKit uçtan uca (iPhone 15, iPhone 15 Pro Max, iPhone 16 Pro Max) → yerleşim bekçisi.
# Yol süzgeci (PM-079 md. 5) içeride: değişen dosyalara göre
#   docs    (yalnız docs/, kökteki *.md, PR şablonu, ajan tanımları) → tip + içerik kapısı
#   icerik  (yalnız content/, content/tools HARİÇ)       → içerik kapısı + dikiş denetçisi + hafta kapısı + içerik testleri + tek cihaz duman (iPhone 15, v2_core)
#   kod     (web/, worker/, packages/, tests/, scripts/, .github/, content/tools/ ya da başka her şey) → tam
# Erken durma (K-21), yalnız "kod" sınıfında:
#   1. Ucuz adımlar (check işi: tip, birim, içerik, derleme ve kabuk listesi) önce. Biri kırmızıysa koşu orada durur, cihaz adımı başlamaz.
#      Birim testleri kırmızıysa düşen her dosya tek başına bir kez yeniden koşar: hepsi tek başına yeşilse adım geçer ama özet
#      "⚠ yük altı süre aşımı: <dosya>" der (düzeltme işi açılmalı); biri yine kırmızıysa koşu durur.
#   2. Duman turu: üç cihazda yalnız çekirdek akış, yükleme sınırı, uçak modu günü, veri güvenliği + farkta değişen e2e dosyalarının
#      adımları + kitap yolları değiştiyse kitap adımları (`kapi_adimlar.py --duman`). Kırmızıysa tam koşu BAŞLAMAZ; sonuç "KIRMIZI (duman)".
#      Dumanda geçen adım tam koşuda yeniden koşmaz (aynı commit, aynı cihaz); satırı özette "duman turunda geçti" notuyla durur.
#   3. Tam koşu: her cihazın kalan adımları şeritlere bölünür (KAPI_SERIT; varsayılan makineye göre 1–3: iş başına 1 çekirdek, 1,5 GB). Her şerit kendi ağ ad
#      alanında ve kendi geçici klasöründe koşar. Çekirdek ya da bellek yetmezse şerit 1'de kalır, nedeni özette yazar.
#   Paralelde düşen adım tek başına bir kez yeniden koşar (sallantı kuralı); üç koşuda iki kez sallanan adım özette "kök neden işi" der.
# Kural: kabul koşusunu işi yazan değil KAPI oturumu koşar (temiz worktree; PR'a "[KAPI] <commit> — YEŞİL/KIRMIZI";
#   CLAUDE.md "WebKit kabul ölçütüdür"). Motorlar aynı betiği yerelde öz-denetim için koşabilir; WebKit yoksa sonuç ENGEL olur.
# Chromium'a düşülmez: WebKit açılamıyorsa sonuç "ENGEL"dir, "geçti" değildir.
#
# Kullanım:
#   scripts/kapi.sh [--ref <dal|commit>] [--taban origin/main] [--sinif docs|icerik|kod] [--cihaz "iPhone 15"]... [--out <klasör>] [--duman-yok]
#     --ref    verilirse o commit için /tmp altında AYRI, temiz bir çalışma ağacı açılır (önerilen; bitince kaldırılır)
#              verilmezse içinde bulunulan ağaç kullanılır; ağaç kirliyse (izlenen dosyada değişiklik) betik durur
#     --taban  değişen dosyalar bu tabana göre bulunur (varsayılan origin/main)
#     --sinif  süzgeci elle zorlar (yalnız daha GENİŞ sınıf seçilebilir: docs < icerik < kod)
#     --cihaz  cihaz listesini daraltır; üç cihazın biri eksikse özet "KISMİ" der ve "bitti" sayılmaz
#     --duman-yok  duman turunu atlar (yalnız elle; tam koşu bütün adımları koşar)
#     --dilim i/N  (K-45a; N 2–6) yalnız i. dilim: WebKit adımları `kapi_adimlar.py --dilim` ile N dilime paylaştırılır (süre tablosuna
#              göre dengeli, belirleyici). Ucuz adımlar (tip, birim, içerik, raf, anahtar, derleme + paket raporu, Worker, kapı sınamaları)
#              yalnız 1. dilimde; öteki dilimler npm ci + e2e derlemesi. Duman turu yok (her adım bir kez; paralelde düşen adım tek başına
#              bir kez yeniden). Özet başında "DİLİM i/N", koşulan ve toplam adım, birleşik ağacın kimliği ve paylaştırma imzası (beş
#              dilim aynı paylaştırmayı kullandı mı). Dar cihaz listesi KISMİ / 3 vermez. Docs ve içerik sınıfında bütün iş 1. dilimdedir.
#              K-104: paralelde ve kendi yeniden koşusunda düşen uçtan uca adım koşunun sonunda tek başına, tek şeritle üç kez daha
#              koşar; üçü de geçerse satır "sallantı (dilim koşusunda düştü, tek başına 3/3 geçti)" olur ve dilim geçer (çıkış 0).
#              Biri düşerse DÜŞTÜ (çıkış 1). En çok iki adım: üç ya da daha çok uçtan uca adım düştüyse hiçbiri yeniden koşmaz.
#   Ortam: KAPI_PARALEL (aynı anda cihaz, 1–3) · KAPI_SERIT (cihaz başına şerit, 1–3) · KAPI_SURELER (şerit bölmede süre tablosu:
#     önceki ozet.json; yoksa scripts/kapi_sureler.tsv) · KAPI_GECMIS (sallantı geçmişi dosyası) · KAPI_BIRIM_TEK (birim dosyasını
#     tek başına koşan komut; varsayılan "npx vitest run") · KAPI_E2E_DERLEME (dilimli koşuda 1. dilim dışındaki e2e derleme komutu;
#     yalnız sınamalar için, varsayılan ci-v2.yml derleme adımının e2e kısmı)
# Çıktı: <out>/ozet.md (PR'a / [KAPI] yorumuna yapıştırılacak kısa tablo), <out>/ozet.json, <out>/gunluk/NN-*.log
# Çıkış kodu: 0 = hepsi geçti · 1 = en az bir adım düştü (duman dahil) · 3 = düşen yok ama ENGEL/KISMİ var · 2 = kullanım hatası
#
# Gizlilik: günlükler /tmp'de kalır; ozet.md'ye yalnız adım adı, süre, sonuç ve düşen testlerin adları girer.
# Betik hiçbir iş akışını tetiklemez, hiçbir yere itmez, hiçbir yere yayın yapmaz.
set -uo pipefail
# Betik koşarken kendi dosyası değişirse bash yarıda bozulur: önce kendini ve yardımcılarını geçici klasöre kopyalayıp oradan koşar.
if [ -z "${KAPI_KOPYA:-}" ]; then
  _k=$(mktemp -d /tmp/kapi-betik-XXXXXX); _d=$(cd "$(dirname "$0")" && pwd)
  cp "$_d/kapi.sh" "$_d/kapi_adimlar.py" "$_d/kapi_sinif.sh" "$_k/" || exit 2
  [ -f "$_d/kapi_sureler.tsv" ] && cp "$_d/kapi_sureler.tsv" "$_k/"
  KAPI_KOPYA="$_k" KAPI_KOK_YOL="$PWD" exec bash "$_k/kapi.sh" "$@"
fi
cd "${KAPI_KOK_YOL:-.}" || exit 2

# ---- iç kip: bir cihazın bir şeridindeki WebKit adımları (paralel koşuda her şerit kendi ağ ad alanında; bkz. "is_baslat") ----
# Ortam: AGAC, ADIMLAR (satırlar: webkit \t ad \t komut-b64 \t sıra), CIHAZ, CIHAZ_DIR.
# Çıktı: $CIHAZ_DIR/sonuc.tsv (\x1f ayrılmış: ad, süre, sonuç, not, komut-b64, günlük, sıra), $CIHAZ_DIR/gunluk/*.log
if [ "${1:-}" = "--_cihaz" ]; then
  set -uo pipefail
  [ -n "${CIHAZ_DIR:-}" ] && [ -n "${AGAC:-}" ] && [ -n "${ADIMLAR:-}" ] && [ -n "${CIHAZ:-}" ] || { echo "--_cihaz yalnız kapi.sh içinden çağrılır" >&2; rm -rf "${KAPI_KOPYA:-/nonexistent}"; exit 2; }
  if [ "${KAPI_AG_AYRI:-0}" = 1 ]; then python3 - <<'PY' || { echo "lo açılamadı" >&2; exit 4; }
import fcntl, socket, struct
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
f = struct.unpack("16sH14s", fcntl.ioctl(s, 0x8913, struct.pack("16sH14s", b"lo", 0, b"\0" * 14)))[1]
fcntl.ioctl(s, 0x8914, struct.pack("16sH14s", b"lo", f | 1, b"\0" * 14))
# Ad alanında yalnız lo varken WebKit "çevrimdışı" görür (navigator.onLine false): uygulama raf dizinini istemez, kitap yolu adımları
# yanlış kırmızı verir (6 Aralık denetimi). Çare: lo üstünden "yerel" varsayılan yol (local default dev lo). Tarayıcı çevrimiçi görür;
# dış adrese giden bağlantı beklemeden reddedilir (düz varsayılan yol 8–12 sn bekletirdi), ad çözümü eskisi gibi hemen düşer.
# Eklenemezse koşu sürer (eski davranış); uyarı günlüğe düşer.
try:
    n = socket.socket(socket.AF_NETLINK, socket.SOCK_RAW, 0); n.bind((0, 0))
    govde = struct.pack("BBBBBBBBI", socket.AF_INET, 0, 0, 0, 254, 4, 254, 2, 0) + struct.pack("HHI", 8, 4, socket.if_nametoindex("lo"))
    n.send(struct.pack("IHHII", 16 + len(govde), 24, 0x1 | 0x4 | 0x400 | 0x200, 1, 0) + govde)
    hata = struct.unpack("i", n.recv(4096)[16:20])[0]
    if hata: raise OSError(-hata, "netlink")
except Exception as e:
    import sys; print("uyarı: ad alanında varsayılan yol eklenemedi, tarayıcı çevrimdışı görebilir:", e, file=sys.stderr)
PY
  fi
  mkdir -p "$CIHAZ_DIR/tmp/shots" "$CIHAZ_DIR/tmp/visual" "$CIHAZ_DIR/gunluk"; : > "$CIHAZ_DIR/sonuc.tsv"
  while IFS=$'\t' read -r is ad b64 sira; do
    [ "$is" = webkit ] || continue
    komut=$(printf %s "$b64" | base64 -d)
    komut=${komut//'${{ matrix.device }}'/$CIHAZ}
    komut=${komut//\/tmp\//$CIHAZ_DIR\/tmp\/}   # şeride özel geçici klasör (/tmp/shots, /tmp/visual, /tmp/ogrenci-durum.json)
    log="$CIHAZ_DIR/gunluk/$(printf %02d "$sira")-$(echo "$ad" | tr -cs 'A-Za-z0-9' '-' | cut -c1-50).log"
    # dış ağ isteyen adım (KAPI_DIS_AG; ör. CI'da gerçek Releases fotoğrafı) ağ ad alanında koşamaz: ertelenir, üst süreç ad alanı dışında koşar
    if [ "${KAPI_AG_AYRI:-0}" = 1 ] && printf %s "$komut" | grep -qE "${KAPI_DIS_AG:-v2_foto\.py}"; then
      printf '%s\x1f%s\x1f%s\x1f%s\x1f%s\x1f%s\x1f%s\n' "$ad" 0 "ERTELE" "" "$(printf %s "$komut" | base64 -w0)" "$log" "$sira" >> "$CIHAZ_DIR/sonuc.tsv"; continue
    fi
    bas=$(date +%s)
    if ( cd "$AGAC" && export E2E_BROWSER=webkit E2E_DEVICE="$CIHAZ" && bash --noprofile --norc -eo pipefail -c "$komut" ) </dev/null >"$log" 2>&1; then sonuc="geçti"; not=""
    else sonuc="DÜŞTÜ"
      not=$(grep -E '^ *(FAIL|×|✗) |AssertionError|^(HATA|FAIL)[: ]|Error:' "$log" | sed -E 's/\x1b\[[0-9;]*m//g; s/^ +//' | cut -c1-140 | awk '!g[$0]++' | head -6 | paste -sd ';' -)
      [ -z "$not" ] && not=$(tail -n 2 "$log" | sed -E 's/\x1b\[[0-9;]*m//g' | cut -c1-140 | paste -sd ';' -)
    fi
    # alan ayırıcı \x1f (boş "not" alanı sekmede olduğu gibi yutulmasın)
    printf '%s\x1f%s\x1f%s\x1f%s\x1f%s\x1f%s\x1f%s\n' "$ad" "$(( $(date +%s) - bas ))" "$sonuc" "$not" "$(printf %s "$komut" | base64 -w0)" "$log" "$sira" >> "$CIHAZ_DIR/sonuc.tsv"
  done < "$ADIMLAR"
  exit 0
fi
trap 'rm -rf "$KAPI_KOPYA"' EXIT

TABAN="origin/main"; REF=""; SINIF_ZORLA=""; OUT=""; CIHAZLAR=(); DUMAN=1; DILIM=""; DILIM_I=0; DILIM_N=0
deger() { [ -n "${2:-}" ] && [ "${2#--}" = "$2" ] || { echo "$1 bir değer ister" >&2; exit 2; }; }
while [ $# -gt 0 ]; do
  case "$1" in
    --ref|--taban|--sinif|--cihaz|--out|--dilim) deger "$1" "${2:-}";;
  esac
  case "$1" in
    --ref) REF="$2"; shift 2;;
    --taban) TABAN="$2"; shift 2;;
    --sinif) SINIF_ZORLA="$2"; shift 2;;
    --cihaz) CIHAZLAR+=("$2"); shift 2;;
    --out) OUT="$2"; shift 2;;
    --duman-yok) DUMAN=0; shift;;
    --dilim) DILIM="$2"; shift 2;;
    -h|--help) awk 'NR>1 && /^#/ {sub(/^# ?/,""); print; next} NR>1 {exit}' "$KAPI_KOPYA/kapi.sh"; exit 0;;
    *) echo "bilinmeyen seçenek: $1" >&2; exit 2;;
  esac
done

if [ -n "$DILIM" ]; then
  if [[ "$DILIM" =~ ^([1-9][0-9]*)/([1-9][0-9]*)$ ]] && [ "${BASH_REMATCH[2]}" -ge 2 ] && [ "${BASH_REMATCH[2]}" -le 6 ] \
     && [ "${BASH_REMATCH[1]}" -le "${BASH_REMATCH[2]}" ]; then
    DILIM_I=${BASH_REMATCH[1]}; DILIM_N=${BASH_REMATCH[2]}; DUMAN=0
  else echo "--dilim <i>/<N> ister: N 2–6, 1 ≤ i ≤ N (verilen: $DILIM)" >&2; exit 2; fi
fi

KOK=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "git deposu içinde çalıştırın" >&2; exit 2; }
BETIK_DIZIN=$(cd "$(dirname "$0")" && pwd)
ACILAN_AGAC=""
if [ -n "$REF" ]; then
  SHA=$(git -C "$KOK" rev-parse --verify "$REF^{commit}") || { echo "ref bulunamadı: $REF" >&2; exit 2; }
  ACILAN_AGAC="/tmp/kapi-agac-${SHA:0:12}-$$"
  git -C "$KOK" worktree add -q --detach "$ACILAN_AGAC" "$SHA" || exit 2
  AGAC="$ACILAN_AGAC"
  trap 'git -C "$KOK" worktree remove --force "$ACILAN_AGAC" >/dev/null 2>&1; rm -rf "$KAPI_KOPYA"' EXIT
else
  AGAC="$KOK"
  if [ -n "$(git -C "$AGAC" status --porcelain --untracked-files=no)" ]; then
    echo "çalışma ağacı kirli (izlenen dosyada commit'lenmemiş değişiklik). Kapı temiz kopyada koşar: --ref kullanın." >&2
    exit 2
  fi
fi
cd "$AGAC" || exit 2
SHA=$(git rev-parse HEAD)
YER=$([ -n "$ACILAN_AGAC" ] && echo "temiz worktree" || echo "yerinde (temiz ağaç)")
BASLA=$(date -u +%s)
OUT=${OUT:-/tmp/kapi/${SHA:0:12}-$(date -u +%Y%m%d-%H%M%S)}
mkdir -p "$OUT/gunluk"
export GITHUB_STEP_SUMMARY="$OUT/gunluk/adim-ozeti.txt"; : > "$GITHUB_STEP_SUMMARY"
export CI=true   # Actions'taki gibi: CI'ya özgü iddialar (ör. v2_foto gerçek fotoğraf) kapıda da koşar

# ---- ci-v2.yml'den adımlar ve cihaz matrisi (tek kaynak; okunamazsa DÜŞTÜ) ----
ADIMLAR="$OUT/gunluk/adimlar.tsv"
ADIM_HATA=""
python3 "$BETIK_DIZIN/kapi_adimlar.py" "$AGAC/.github/workflows/ci-v2.yml" >"$ADIMLAR" 2>"$OUT/gunluk/adimlar.err" || ADIM_HATA=$(tail -n 1 "$OUT/gunluk/adimlar.err")
mapfile -t SIRA_DISI < <(grep '^UYARI: ' "$OUT/gunluk/adimlar.err" | sed 's/^UYARI: //')
N_CHECK=$(awk -F'\t' '$1=="check"' "$ADIMLAR" | wc -l); N_WEBKIT=$(awk -F'\t' '$1=="webkit"' "$ADIMLAR" | wc -l)
mapfile -t TUM_CIHAZLAR < <(awk -F'\t' '$1=="cihaz"{print $2}' "$ADIMLAR")
[ -z "$ADIM_HATA" ] && { [ "$N_CHECK" -eq 0 ] || [ "$N_WEBKIT" -eq 0 ] || [ ${#TUM_CIHAZLAR[@]} -eq 0 ]; } && ADIM_HATA="adım listesi boş (check $N_CHECK, webkit $N_WEBKIT, cihaz ${#TUM_CIHAZLAR[@]})"
# K-45a: dilimli koşuda liste bu dilimin adımlarıdır (check satırları yalnız 1. dilimde); tam liste toplam sayı için kalır
TOPLAM_ADIM=$((N_CHECK + N_WEBKIT)); DILIM_YUK=""
if [ "$DILIM_N" -gt 0 ] && [ -z "$ADIM_HATA" ]; then
  if python3 "$BETIK_DIZIN/kapi_adimlar.py" "$AGAC/.github/workflows/ci-v2.yml" --dilim "$DILIM_I/$DILIM_N" >"$OUT/gunluk/dilim.tsv" 2>"$OUT/gunluk/dilim.err"; then
    cp "$ADIMLAR" "$OUT/gunluk/adimlar-tam.tsv"; cp "$OUT/gunluk/dilim.tsv" "$ADIMLAR"
    DILIM_YUK=$(grep -m1 '^dilim yükü' "$OUT/gunluk/dilim.err" | sed 's/^dilim yükü/yük/')
    N_CHECK=$(awk -F'\t' '$1=="check"' "$ADIMLAR" | wc -l); N_WEBKIT=$(awk -F'\t' '$1=="webkit"' "$ADIMLAR" | wc -l)
    [ "$N_WEBKIT" -eq 0 ] && ADIM_HATA="dilim $DILIM_I/$DILIM_N boş (webkit 0)"
  else ADIM_HATA="kapi_adimlar.py --dilim: $(tail -n 1 "$OUT/gunluk/dilim.err")"; fi
fi
if [ ${#CIHAZLAR[@]} -eq 0 ]; then CIHAZLAR=("${TUM_CIHAZLAR[@]}")
else
  mapfile -t CIHAZLAR < <(printf '%s\n' "${CIHAZLAR[@]}" | awk '!g[$0]++')
  for c in "${CIHAZLAR[@]}"; do printf '%s\n' "${TUM_CIHAZLAR[@]}" | grep -qxF "$c" || { echo "--cihaz '$c' ci-v2.yml matrisinde yok (${TUM_CIHAZLAR[*]})" >&2; exit 2; }; done
fi

# ---- yol süzgeci ----
if git rev-parse --verify -q "$TABAN" >/dev/null; then
  MB=$(git merge-base HEAD "$TABAN")
  DEGISEN=$(git -c core.quotepath=false diff --no-renames --name-only "$MB" HEAD)
else
  echo "taban bulunamadı ($TABAN); tam koşu" >&2; DEGISEN="__taban_yok__"
fi
SINIF=$(printf '%s\n' "$DEGISEN" | grep -v "^__taban_yok__$" | "$BETIK_DIZIN/kapi_sinif.sh")
derece() { case "$1" in docs) echo 0;; icerik) echo 1;; kod) echo 2;; *) echo -1;; esac; }
if [ -n "$SINIF_ZORLA" ]; then
  [ "$(derece "$SINIF_ZORLA")" -lt 0 ] && { echo "--sinif: docs|icerik|kod" >&2; exit 2; }
  if [ "$(derece "$SINIF_ZORLA")" -lt "$(derece "$SINIF")" ]; then
    echo "--sinif $SINIF_ZORLA, süzgecin bulduğu '$SINIF' sınıfından dar; daraltılamaz" >&2; exit 2
  fi
  SINIF="$SINIF_ZORLA"
fi
[ "$SINIF" = icerik ] && CIHAZLAR=("iPhone 15")
# K-45a: docs ve içerik sınıfında koşu kısa; bütün işi 1. dilim yapar, öteki dilimler boş geçer
BOS_DILIM=0; [ "$DILIM_I" -gt 1 ] && [ "$SINIF" != kod ] && BOS_DILIM=1

# ---- adım koşucusu ----
N=0; DUSEN=0; ENGEL=0; SALLANTI=(); DUZEN=""; UYARI=(); KOK_NEDEN=(); DUMAN_KIRMIZI=0; DUMAN_OZET=""; SERIT_OZET=""
SATIRLAR=()      # "ad|süre|sonuç|not"
SON_LOG=""; SON_SONUC=""
kos() {          # kos <ad> <komut> [cihaz]
  local ad="$1" komut="$2" cihaz="${3:-}" log bas sure sonuc not="" m
  N=$((N+1)); log="$OUT/gunluk/$(printf %02d $N)-$(echo "$ad${cihaz:+-$cihaz}" | tr -cs 'A-Za-z0-9' '-' | cut -c1-60).log"
  bas=$(date +%s)
  printf '▶ %s%s\n' "$ad" "${cihaz:+ [$cihaz]}"
  if ( cd "$AGAC" || exit 1
       if [ -n "$cihaz" ]; then export E2E_BROWSER=webkit E2E_DEVICE="$cihaz"; fi
       bash --noprofile --norc -eo pipefail -c "$komut" ) </dev/null >"$log" 2>&1; then
    sonuc="geçti"
    # D-130: paket boyutu rapordur; scripts/paket-olc.sh'in "paket: toplam …" boyut satırı geçen adımın notuna (→ [KAPI] yorumu) girer
    not=$(grep -m1 -E '^paket: toplam ' "$log" || true)  # yalnız boyut satırı; gerekçe "paket-notu: …" (inceleme #348 P2-5)
    # medya boyutu da (içerik derlemesinin ilk satırı = yayın paketi; inceleme #348 öneri 7)
    m=$(grep -m1 -E '^paket medyası: ' "$log" || true); [ -n "$m" ] && not="${not:+$not · }$m"
  else
    sonuc="DÜŞTÜ"; DUSEN=$((DUSEN+1))
    # düşen testlerin adları (vitest FAIL satırları, Python e2e iddia/hata satırları); en çok 6
    not=$(grep -E '^ *(FAIL|×|✗) |AssertionError|^(HATA|FAIL)[: ]|Error:' "$log" | sed -E 's/\x1b\[[0-9;]*m//g; s/^ +//' | cut -c1-140 | awk '!g[$0]++' | head -6 | paste -sd ';' -)
    [ -z "$not" ] && not=$(tail -n 2 "$log" | sed -E 's/\x1b\[[0-9;]*m//g' | cut -c1-140 | paste -sd ';' -)
  fi
  sure=$(( $(date +%s) - bas ))
  printf '  %s (%ss)\n' "$sonuc" "$sure"
  SATIRLAR+=("$ad${cihaz:+ · $cihaz}|$sure|$sonuc|${not//|/\/}")
  SON_LOG="$log"; SON_SONUC="$sonuc"
}
engel() { N=$((N+1)); ENGEL=$((ENGEL+1)); SATIRLAR+=("$1|0|ENGEL|$2"); printf '▶ %s\n  ENGEL: %s\n' "$1" "$2"; }
atla()  { SATIRLAR+=("$1|0|atlandı|$2"); }

# Birim testleri kırmızıysa (K-21 md. 2): düşen her test dosyası tek başına bir kez. Hepsi geçerse adım geçer, özet uyarır.
# Dönüş 0 = tek başına yeşil (son satır güncellendi), 1 = gerçek kırmızı.
birim_tek_basina() {
  local log="$1" f dosyalar=() kalan=() son b2 a d r n tek="${KAPI_BIRIM_TEK:-npx vitest run}"
  mapfile -t dosyalar < <(sed -E 's/\x1b\[[0-9;]*m//g' "$log" | grep -oE '^ *FAIL +(\|[^|]+\| +)?[^ ]+\.(test|spec)\.[cm]?[jt]sx?' | sed -E 's/^ *FAIL +(\|[^|]+\| +)?//' | awk '!g[$0]++')
  [ ${#dosyalar[@]} -gt 0 ] || return 1
  b2=$(date +%s)
  for f in "${dosyalar[@]}"; do
    printf '  ↻ birim, tek başına: %s\n' "$f"
    ( cd "$AGAC" && bash --noprofile --norc -eo pipefail -c "$tek '$f'" ) </dev/null >>"$log.tek" 2>&1 || kalan+=("$f")
  done
  son=${SATIRLAR[-1]}; IFS='|' read -r a d r n <<< "$son"
  d=$((d + $(date +%s) - b2))
  if [ ${#kalan[@]} -eq 0 ]; then
    DUSEN=$((DUSEN-1))
    SATIRLAR[-1]="$a|$d|geçti|⚠ yük altı süre aşımı: ${dosyalar[*]} (tek başına geçti; düzeltme işi açılmalı)"
    UYARI+=("⚠ yük altı süre aşımı: ${dosyalar[*]} (birim testi tek başına geçti, tam koşuda düştü; düzeltme işi açılmalı)")
    return 0
  fi
  SATIRLAR[-1]="$a|$d|DÜŞTÜ|tek başına da düştü: ${kalan[*]} · $n"
  return 1
}

webkit_hazir() {
  python3 - <<'PY' >/dev/null 2>&1
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    p.webkit.launch().close()
PY
}

# ---- koşu ----
[ "$BOS_DILIM" = 1 ] || kos "npm ci" "npm ci --no-audit --no-fund"
[ "$SON_SONUC" = "DÜŞTÜ" ] && UCUZ_KIRMIZI="npm ci" || UCUZ_KIRMIZI=""
if [ -n "$ADIM_HATA" ]; then N=$((N+1)); DUSEN=$((DUSEN+1)); SATIRLAR+=("ci-v2.yml adımları okunamadı|0|DÜŞTÜ|${ADIM_HATA//|/\/}"); printf '▶ ci-v2.yml adımları\n  DÜŞTÜ: %s\n' "$ADIM_HATA"; UCUZ_KIRMIZI="ci-v2.yml adımları"; fi

if [ "$BOS_DILIM" = 1 ]; then
  atla "Dilim $DILIM_I/$DILIM_N" "süzgeç: $SINIF; dilimli koşu yalnız kod sınıfında bölünür, bu sınıfın bütün adımları 1. dilimde"
elif [ "$SINIF" = docs ]; then
  kos "Tip denetimi" "npm run typecheck"
  kos "İçerik kapısı (0 hata)" "npm run content:validate"
  atla "Birim, derleme, WebKit" "yol süzgeci: yalnız docs"
elif [ "$SINIF" = icerik ]; then
  kos "İçerik kapısı (0 hata)" "npm run content:validate"
  # dikiş denetçisi (PM-090 md. 2.1): komut ci-v2.yml'deki adımdan okunur (tek kaynak); adım yoksa DÜŞTÜ
  DIKIS=$(awk -F'\t' '$1=="check" && $2 ~ /^Dikiş denetçisi/ {print $3; exit}' "$ADIMLAR")
  if [ -n "$DIKIS" ]; then kos "Dikiş denetçisi (PM-090 md. 2.1)" "$(printf %s "$DIKIS" | base64 -d)"
  else N=$((N+1)); DUSEN=$((DUSEN+1)); SATIRLAR+=("Dikiş denetçisi|0|DÜŞTÜ|ci-v2.yml'de 'Dikiş denetçisi' adımı yok"); fi
  # hafta kapısı (PM-087 B.1): aynı yoldan
  HAFTA=$(awk -F'\t' '$1=="check" && $2 ~ /^Hafta kapısı/ {print $3; exit}' "$ADIMLAR")
  if [ -n "$HAFTA" ]; then kos "Hafta kapısı (PM-087 B.1)" "$(printf %s "$HAFTA" | base64 -d)"
  else N=$((N+1)); DUSEN=$((DUSEN+1)); SATIRLAR+=("Hafta kapısı|0|DÜŞTÜ|ci-v2.yml'de 'Hafta kapısı' adımı yok"); fi
  kos "İçerik testleri" "npx vitest run content/"
  kos "e2e derlemesi" "DW_E2E_FIXTURES=1 npm run content:build && (cd web && npx vite build --mode e2e --outDir dist-e2e)"
elif [ "$DILIM_I" -gt 1 ]; then
  # K-45a md. 2: 1. dilim dışında ucuz adım yok; yalnız uçtan uca için gereken e2e derlemesi (ci-v2.yml'deki derleme adımının e2e kısmı,
  # aynı sırayla: fikstürlü içerik → dist-e2e, gerçek tespit havuzu → dist-e2e-gercek). Düşerse cihaz adımları başlamaz.
  if [ -n "$UCUZ_KIRMIZI" ]; then atla "e2e derlemesi" "kurulum kırmızı ($UCUZ_KIRMIZI): koşu durdu"
  else
    kos "e2e derlemesi (dilim $DILIM_I/$DILIM_N)" "${KAPI_E2E_DERLEME:-DW_E2E_FIXTURES=1 npm run content:build && (cd web && npx vite build --mode e2e --outDir dist-e2e) && DW_E2E_FIXTURES=1 DW_E2E_TESPIT=gercek npm run content:build && (cd web && npx vite build --mode e2e --outDir dist-e2e-gercek)}"
    [ "$SON_SONUC" = "DÜŞTÜ" ] && UCUZ_KIRMIZI="e2e derlemesi"
  fi
else
  # K-21 md. 2: ucuz adım önce, kırmızıda dur (kalan ucuz adımlar ve bütün cihaz adımları atlanır)
  k=0
  while IFS=$'\t' read -r is ad b64; do
    [ "$is" = check ] || continue
    k=$((k+1))
    if [ -n "$UCUZ_KIRMIZI" ]; then atla "$ad" "ucuz adım kırmızı ($UCUZ_KIRMIZI): koşu durdu"; continue; fi
    komut=$(printf %s "$b64" | base64 -d)
    kos "$ad" "$komut"
    if [ "$SON_SONUC" = "DÜŞTÜ" ]; then
      if { [[ "$ad" == Birim* ]] || [ "$(printf %s "$komut" | tr -d '[:space:]')" = "npmtest" ]; } && birim_tek_basina "$SON_LOG"; then :
      else UCUZ_KIRMIZI="$ad"; fi
    fi
  done < "$ADIMLAR"
  [ "$k" -eq "$N_CHECK" ] || { N=$((N+1)); DUSEN=$((DUSEN+1)); SATIRLAR+=("check adım sayısı|0|DÜŞTÜ|$k / $N_CHECK koştu"); UCUZ_KIRMIZI="check adım sayısı"; }
  if [ -x scripts/kapi_sinif_test.sh ]; then
    # kapı betiklerinin kendi sınamaları (sınıflandırıcı; K-21: duman seçimi, şerit bölme, erken durma akışı)
    # iç değişkenler (kendi kopyası, dönülecek klasör) sınamalara geçmez; her sınama süre sınırlıdır (takılan sınama koşuyu saatlerce tutmasın)
    KT="env -u KAPI_KOPYA -u KAPI_KOK_YOL timeout 900 bash"
    KS="$KT scripts/kapi_sinif_test.sh"
    for t in kapi_adimlar_test.sh kapi_akis_test.sh; do [ -f "scripts/$t" ] && KS="$KS && $KT scripts/$t"; done
    if [ -n "$UCUZ_KIRMIZI" ]; then atla "Kapı betikleri sınaması" "ucuz adım kırmızı ($UCUZ_KIRMIZI): koşu durdu"
    else kos "Kapı betikleri sınaması" "$KS"; [ "$SON_SONUC" = "DÜŞTÜ" ] && UCUZ_KIRMIZI="Kapı betikleri sınaması"; fi
  fi
fi

# ---- WebKit cihaz adımları: duman turu + şeritli tam koşu (yalnız "kod") ----
cihaz_dir() { echo "$OUT/cihaz/$(echo "$1" | tr ' ' '-')"; }
# is_baslat <cihaz> <iş klasörü> <adım dosyası>: bir şerit, kendi ağ ad alanında (PARALEL_IS > 1) ya da sırayla
is_baslat() {
  local c="$1" d="$2" a="$3"; mkdir -p "$d"
  if [ "$PARALEL_IS" -gt 1 ]; then
    AGAC="$AGAC" ADIMLAR="$a" CIHAZ="$c" CIHAZ_DIR="$d" KAPI_AG_AYRI=1 CI=true unshare -rn bash "$KAPI_KOPYA/kapi.sh" --_cihaz
  else
    AGAC="$AGAC" ADIMLAR="$a" CIHAZ="$c" CIHAZ_DIR="$d" KAPI_AG_AYRI=0 CI=true bash "$KAPI_KOPYA/kapi.sh" --_cihaz
  fi
}
# faz_kos <faz> <şerit sayısı> <adım dosyası (webkit \t ad \t b64 \t sıra)> [<şerit atama dosyası (sıra \t şerit)>]
# Bütün cihazların bütün şeritlerini en çok PARALEL_IS iş aynı anda koşar; sonra her cihaz için satırlar işlenir:
# ertelenen dış ağ adımı ad alanı dışında, paralelde düşen adım tek başına bir kez (sallantı kuralı).
# Çıktı: $(cihaz_dir c)/<faz>.tsv (\x1f: ad, süre, sonuç, not, sıra), sıraya göre.
faz_kos() {
  local faz="$1" serit="$2" adim="$3" atama="${4:-}" c s d calisan=0 sd
  for c in "${CIHAZLAR[@]}"; do
    d=$(cihaz_dir "$c"); rm -rf "$d/$faz" "$d/$faz.tsv"; mkdir -p "$d/$faz"
    for s in $(seq 1 "$serit"); do
      sd="$d/$faz/serit-$s"; mkdir -p "$sd"
      if [ -n "$atama" ]; then awk -F'\t' -v s="$s" 'FILENAME==ARGV[1]{a[$1]=$2; next} ($4 in a) && a[$4]==s' "$atama" "$adim" > "$sd/adimlar.tsv"
      else cp "$adim" "$sd/adimlar.tsv"; fi
      printf '  ▷ %s · %s%s başladı (%s adım)\n' "$faz" "$c" "$([ "$serit" -gt 1 ] && echo " · şerit $s")" "$(wc -l < "$sd/adimlar.tsv")"
      is_baslat "$c" "$sd" "$sd/adimlar.tsv" > "$sd.out" 2>&1 &
      calisan=$((calisan+1))
      if [ "$calisan" -ge "$PARALEL_IS" ]; then wait -n; calisan=$((calisan-1)); fi
    done
  done
  wait
  local ad sure sonuc not kb64 log sira agli b2
  for c in "${CIHAZLAR[@]}"; do
    d=$(cihaz_dir "$c")
    cat "$d/$faz"/serit-*/sonuc.tsv 2>/dev/null | sort -t $'\x1f' -k7,7n | while IFS=$'\x1f' read -r ad sure sonuc not kb64 log sira; do
      if [ "$sonuc" = "ERTELE" ]; then
        printf '  ↻ %s [%s]: dış ağ adımı, ad alanı dışında\n' "$ad" "$c" >&2
        b2=$(date +%s)
        if ( cd "$AGAC" && export E2E_BROWSER=webkit E2E_DEVICE="$c" && bash --noprofile --norc -eo pipefail -c "$(printf %s "$kb64" | base64 -d)" ) </dev/null >"$log" 2>&1; then sonuc="geçti"; not="dış ağ adımı: ad alanı dışında koştu"
        else sonuc="DÜŞTÜ"; not="dış ağ adımı (ad alanı dışında) · $(grep -E '✗|Error:|AssertionError' "$log" | head -3 | cut -c1-140 | paste -sd ';' -)"; fi
        sure=$(( $(date +%s) - b2 ))
      elif [ "$sonuc" = "DÜŞTÜ" ] && [ "$PARALEL_IS" -gt 1 ]; then
        # ad alanında dış ağ yok: ağ hatasıyla düşen adım (ör. CI'da gerçek Releases fotoğrafı) ad alanı dışında koşar, sallantı sayılmaz
        agli=0; grep -qiE 'Network is unreachable|Name or service not known|Temporary failure in name resolution|getaddrinfo|ENETUNREACH|EAI_AGAIN' "$log" && agli=1
        printf '  ↻ %s [%s]: paralelde düştü, tek başına yeniden%s\n' "$ad" "$c" "$([ $agli = 1 ] && echo ' (dış ağ)')" >&2
        b2=$(date +%s)
        if ( cd "$AGAC" && export E2E_BROWSER=webkit E2E_DEVICE="$c" && bash --noprofile --norc -eo pipefail -c "$(printf %s "$kb64" | base64 -d)" ) </dev/null >"$log.yeniden" 2>&1; then
          sonuc="geçti"
          if [ $agli = 1 ]; then not="dış ağ gerektiriyor: ad alanı dışında tek başına koştu"
          else not="paralelde sallantılı (tek başına geçti)"; fi
        else
          not="tek başına da düştü · $not"
        fi
        sure=$((sure + $(date +%s) - b2))
      fi
      printf '%s\x1f%s\x1f%s\x1f%s\x1f%s\n' "$ad" "$sure" "$sonuc" "${not//|/\/}" "$sira"
    done > "$d/$faz.tsv"
    # kanıt: şeritlerin geçici klasörleri cihaz başına birleşir
    mkdir -p "$OUT/kanit/$(echo "$c" | tr ' ' '-')"
    for sd in "$d/$faz"/serit-*; do [ -d "$sd/tmp" ] && cp -r "$sd/tmp/." "$OUT/kanit/$(echo "$c" | tr ' ' '-')/" 2>/dev/null || true; done
  done
}
# satir_ekle <cihaz> <dosya…>: işlenmiş satırları (\x1f: ad, süre, sonuç, not, sıra) sıraya göre özete ekler
satir_ekle() {
  local c="$1"; shift
  local ad sure sonuc not sira
  while IFS=$'\x1f' read -r ad sure sonuc not sira; do
    N=$((N+1)); [ "$sonuc" = "DÜŞTÜ" ] && DUSEN=$((DUSEN+1))
    [[ "$not" == "paralelde sallantılı"* ]] && SALLANTI+=("$ad · $c")
    SATIRLAR+=("$ad · $c|$sure|$sonuc|$not")
  done < <(cat "$@" 2>/dev/null | sort -t $'\x1f' -k5,5n)
}
# K-104: dilimli koşuda düşen uçtan uca adım (paralelde ve kendi yeniden koşusunda düştü) koşunun SONUNDA, şeritler boşalınca, tek
# başına ve tek şeritle üç kez daha koşar (ilk düşüşte durur). Üçü de geçerse satır "sallantı" olur ve düşen sayılmaz; biri düşerse
# DÜŞTÜ kalır. Üç ya da daha çok adım düştüyse hiçbiri yeniden koşmaz (gerçek gerileme). Yalnız tam koşunun WebKit satırları; ucuz
# adımlar (tip, birim, içerik, derleme) kapsam dışı. Adım listesi ve dilim paylaştırması değişmez.
DILIM_SALLANTI=(); DILIM_GERILEME=""
dilim_sallanti() {
  local c d s ad sira kb64 komut k gecti log b2 ek dusen=()
  for c in "${CIHAZLAR[@]}"; do
    d=$(cihaz_dir "$c")
    while IFS=$'\x1f' read -r ad _ _ _ sira; do dusen+=("$c"$'\x1f'"$sira"$'\x1f'"$ad"); done < <(awk -F'\x1f' '$3=="DÜŞTÜ"' "$d/tam.tsv" 2>/dev/null)
  done
  [ ${#dusen[@]} -eq 0 ] && return 0
  if [ ${#dusen[@]} -ge 3 ]; then
    DILIM_GERILEME="${#dusen[@]} uçtan uca adım düştü: tek başına yeniden koşu yapılmadı (en çok iki adım yeniden koşar; gerçek gerileme)"
    printf '  ✗ %s\n' "$DILIM_GERILEME" >&2; return 0
  fi
  for s in "${dusen[@]}"; do
    IFS=$'\x1f' read -r c sira ad <<< "$s"; d=$(cihaz_dir "$c")
    kb64=$(awk -F'\t' -v s="$sira" '$4==s{print $3; exit}' "$TUM_W")
    [ -n "$kb64" ] || continue
    komut=$(printf %s "$kb64" | base64 -d)
    komut=${komut//'${{ matrix.device }}'/$c}
    mkdir -p "$d/sallanti/tmp/shots" "$d/sallanti/tmp/visual"
    komut=${komut//\/tmp\//$d\/sallanti\/tmp\/}
    gecti=0; b2=$(date +%s)
    for k in 1 2 3; do
      log="$d/sallanti/$(printf %02d "$sira")-$k.log"
      printf '  ↻ %s [%s]: dilimde düştü, tek başına yeniden %s/3\n' "$ad" "$c" "$k" >&2
      if ( cd "$AGAC" && export E2E_BROWSER=webkit E2E_DEVICE="$c" && bash --noprofile --norc -eo pipefail -c "$komut" ) </dev/null >"$log" 2>&1
      then gecti=$((gecti+1)); else break; fi
    done
    ek=$(( $(date +%s) - b2 ))
    if [ "$gecti" -eq 3 ]; then DILIM_SALLANTI+=("$ad · $c"); fi
    awk -F'\x1f' -v OFS='\x1f' -v s="$sira" -v g="$gecti" -v ek="$ek" -v k="$k" '
      $5==s && $3=="DÜŞTÜ" {
        $2 = $2 + ek
        if (g == 3) { $4 = "ilk düşüş: " $4; $3 = "sallantı (dilim koşusunda düştü, tek başına 3/3 geçti)" }
        else $4 = "tek başına yeniden koşuda da düştü (" k ". koşu; önce " g " geçti) · " $4
      } { print }' "$d/tam.tsv" > "$d/tam.tsv.yeni" && mv "$d/tam.tsv.yeni" "$d/tam.tsv"
  done
}

if [ "$SINIF" = kod ] && [ -n "$UCUZ_KIRMIZI" ]; then
  atla "WebKit uçtan uca" "ucuz adım kırmızı ($UCUZ_KIRMIZI): cihaz adımları başlamadı"
elif [ "$SINIF" != docs ] && [ "$BOS_DILIM" = 0 ]; then
  if ! webkit_hazir; then
    printf '▶ WebKit kurulu değil; tek kurulum denemesi\n'
    timeout 600 python3 -m playwright install webkit >"$OUT/gunluk/webkit-kurulum.log" 2>&1 || true
  fi
  if ! webkit_hazir; then
    engel "WebKit uçtan uca" "WebKit açılamadı (kurulum: gunluk/webkit-kurulum.log). Chromium'a düşülmez."
  elif [ "$SINIF" = icerik ]; then
    kos "Duman: çekirdek akış" "cd tests/e2e && python3 v2_core.py" "iPhone 15"
  else
    # yerleşim bekçisi (PM-079 md. 4): ci-v2.yml'e henüz girmediyse her cihazda ayrıca koşar
    if [ -f tests/e2e/yerlesim_bekcisi.py ] && ! grep -q yerlesim_bekcisi .github/workflows/ci-v2.yml && [ "$DILIM_I" -le 1 ]; then
      printf 'webkit\t%s\t%s\n' "Yerleşim bekçisi (PM-079 md. 4)" "$(printf %s 'cd tests/e2e && python yerlesim_bekcisi.py --out /tmp/shots/yerlesim.json' | base64 -w0)" >> "$ADIMLAR"
      N_WEBKIT=$((N_WEBKIT+1))
    fi
    TUM_W="$OUT/gunluk/webkit-adimlar.tsv"
    awk -F'\t' -v OFS='\t' '$1=="webkit"{n++; print $1, $2, $3, n}' "$ADIMLAR" > "$TUM_W"
    # ---- makine: ağ ad alanı, çekirdek, bellek → aynı anda kaç cihaz, cihaz başına kaç şerit ----
    # PM 7048319359 A: cihazlar aynı anda (her biri kendi ağ ad alanında: aynı port çakışmaz; kendi geçici klasöründe).
    # K-21 md. 3: her cihaz şeritlere bölünür (en az iki hedeflenir); her iş (cihaz × şerit) ≥ 1 çekirdek ve ≥ 1,5 GB boş bellek ister.
    AYRI=0; unshare -rn true 2>/dev/null && AYRI=1
    CEKIRDEK=$(nproc 2>/dev/null || echo 1)
    BELLEK_MB=$(awk '/^MemAvailable:/{print int($2/1024)}' /proc/meminfo 2>/dev/null || echo 0)
    PARALEL=${KAPI_PARALEL:-$([ "$CEKIRDEK" -ge 6 ] && echo 3 || { [ "$CEKIRDEK" -ge 4 ] && echo 2 || echo 1; })}
    [ "$AYRI" = 1 ] || PARALEL=1
    [ "$PARALEL" -gt ${#CIHAZLAR[@]} ] && PARALEL=${#CIHAZLAR[@]}
    if [ -n "${KAPI_SERIT:-}" ]; then SERIT=$KAPI_SERIT; SERIT_NEDEN="elle (KAPI_SERIT=$KAPI_SERIT)"
    else
      # her iş (cihaz × şerit) ≥ 1 çekirdek ve ≥ 1,5 GB boş bellek; en çok 3 şerit (3 şeritte tam koşu ≈ 30 dk, 2'de ≈ 45 dk)
      NC=${#CIHAZLAR[@]}; S_C=$(( CEKIRDEK / NC )); S_B=$(( BELLEK_MB / (1536 * NC) ))
      SERIT=$S_C; [ "$S_B" -lt "$SERIT" ] && SERIT=$S_B; [ "$SERIT" -gt 3 ] && SERIT=3; [ "$SERIT" -lt 1 ] && SERIT=1
      if [ "$AYRI" != 1 ]; then SERIT=1; SERIT_NEDEN="ağ ad alanı açılamıyor (şeritler aynı kapıyı paylaşırdı)"
      elif [ "$SERIT" -lt 2 ] && [ "$S_C" -lt 2 ]; then SERIT_NEDEN="çekirdek yetmiyor (2 şerit için $((2*NC)) gerek, $CEKIRDEK var)"
      elif [ "$SERIT" -lt 2 ]; then SERIT_NEDEN="boş bellek yetmiyor (2 şerit için $((3*NC)) GB gerek, $((BELLEK_MB/1024)) GB var)"
      else SERIT_NEDEN="makine yetiyor ($((SERIT*NC)) iş)"; fi
    fi
    [ "$SERIT" -ge 1 ] 2>/dev/null || SERIT=1; [ "$SERIT" -gt 3 ] && SERIT=3
    [ "$AYRI" = 1 ] || SERIT=1
    PARALEL_IS=$(( PARALEL * SERIT ))
    DUZEN="$([ "$PARALEL_IS" -gt 1 ] && echo "paralel $PARALEL cihaz × $SERIT şerit (ağ ad alanı)" || echo "sıralı")"
    SERIT_OZET="cihaz başına $SERIT şerit: $SERIT_NEDEN · $CEKIRDEK çekirdek, $((BELLEK_MB/1024)) GB boş bellek"
    mkdir -p "$OUT/cihaz"
    for c in "${CIHAZLAR[@]}"; do rm -rf "$(cihaz_dir "$c")" "$(cihaz_dir "$c").out"; mkdir -p "$(cihaz_dir "$c")"; done   # bayat sonuç okunmasın
    # ---- 1. duman turu (K-21 md. 1) ----
    DUMAN_W="$OUT/gunluk/duman-adimlar.tsv"; : > "$DUMAN_W"
    if [ "$DUMAN" = 1 ]; then
      printf '%s\n' "$DEGISEN" | grep -v '^__taban_yok__$' > "$OUT/gunluk/fark.txt"
      if python3 "$BETIK_DIZIN/kapi_adimlar.py" "$AGAC/.github/workflows/ci-v2.yml" --duman "$OUT/gunluk/fark.txt" 2>/dev/null > "$OUT/gunluk/duman.tsv"; then
        # duman satırlarına tam listedeki sıra numarası (ad + komut eşleşmesi)
        awk -F'\t' -v OFS='\t' 'FILENAME==ARGV[1]{if($1=="webkit") d[$2 FS $3]=1; next} ($2 FS $3) in d' "$OUT/gunluk/duman.tsv" "$TUM_W" > "$DUMAN_W"
      else
        N=$((N+1)); DUSEN=$((DUSEN+1)); DUMAN_KIRMIZI=1; SATIRLAR+=("Duman listesi okunamadı|0|DÜŞTÜ|kapi_adimlar.py --duman")
      fi
    fi
    PARALEL_IS_TAM=$PARALEL_IS
    if [ -s "$DUMAN_W" ]; then
      PARALEL_IS=$PARALEL   # dumanda cihaz başına tek şerit (4–8 kısa adım)
      DB=$(date +%s)
      printf '▶ Duman turu: %s adım × %s cihaz, %s\n' "$(wc -l < "$DUMAN_W")" "${#CIHAZLAR[@]}" "$([ "$PARALEL" -gt 1 ] && echo "paralel $PARALEL" || echo sıralı)"
      faz_kos duman 1 "$DUMAN_W"
      DS=$(( $(date +%s) - DB ))
      dk=0; for c in "${CIHAZLAR[@]}"; do dk=$((dk + $(awk -F'\x1f' '$3=="DÜŞTÜ"' "$(cihaz_dir "$c")/duman.tsv" | wc -l))); done
      DUMAN_OZET="duman turu $(wc -l < "$DUMAN_W") adım × ${#CIHAZLAR[@]} cihaz, $((DS/60)) dk $((DS%60)) sn, $([ $dk -eq 0 ] && echo yeşil || echo "KIRMIZI ($dk satır)")"
      [ $dk -gt 0 ] && DUMAN_KIRMIZI=1
    fi
    PARALEL_IS=$PARALEL_IS_TAM
    if [ "$DUMAN_KIRMIZI" = 1 ]; then
      for c in "${CIHAZLAR[@]}"; do satir_ekle "$c" "$(cihaz_dir "$c")/duman.tsv"; done
      atla "WebKit tam koşu" "duman turu kırmızı: tam koşu başlamadı"
    else
      # ---- 2. tam koşu: dumanda geçen adımlar hariç, şeritlere bölünmüş ----
      KALAN_W="$OUT/gunluk/tam-adimlar.tsv"
      awk -F'\t' 'FILENAME==ARGV[1]{d[$4]=1; next} !($4 in d)' "$DUMAN_W" "$TUM_W" > "$KALAN_W"
      ATAMA="$OUT/gunluk/serit-atama.tsv"
      SUR="${KAPI_SURELER:-}"
      if [ "$SERIT" -gt 1 ]; then
        cut -f4,2,3 "$KALAN_W" | awk -F'\t' -v OFS='\t' '{print $3, $1, $2}' | python3 "$BETIK_DIZIN/kapi_adimlar.py" --bol "$SERIT" ${SUR:+--sureler "$SUR"} > "$ATAMA" 2>"$OUT/gunluk/serit-yuk.txt"
      else awk -F'\t' -v OFS='\t' '{print $4, 1}' "$KALAN_W" > "$ATAMA"; fi
      TB=$(date +%s)
      printf '▶ WebKit tam koşu: %s adım × %s cihaz, %s\n' "$(wc -l < "$KALAN_W")" "${#CIHAZLAR[@]}" "$DUZEN"
      faz_kos tam "$SERIT" "$KALAN_W" "$ATAMA"
      [ "$DILIM_N" -gt 0 ] && dilim_sallanti
      TS=$(( $(date +%s) - TB ))
      SERIT_OZET="$SERIT_OZET · tam koşu $((TS/60)) dk $((TS%60)) sn$([ -s "$OUT/gunluk/serit-yuk.txt" ] && echo " · $(cat "$OUT/gunluk/serit-yuk.txt")")"
      for c in "${CIHAZLAR[@]}"; do
        d=$(cihaz_dir "$c")
        # dumanda geçen satırlar notla birlikte tam listeye döner (adım düşmez, yeniden koşmaz)
        if [ -f "$d/duman.tsv" ]; then
          awk -F'\x1f' -v OFS='\x1f' '{ $4 = ($4 == "" ? "duman turunda geçti" : "duman turunda geçti · " $4); print }' "$d/duman.tsv" > "$d/duman-notlu.tsv"
        fi
        once=$N
        satir_ekle "$c" "$d/tam.tsv" "$d/duman-notlu.tsv"
        k=$((N - once))
        [ "$k" -eq "$N_WEBKIT" ] || { N=$((N+1)); DUSEN=$((DUSEN+1)); SATIRLAR+=("webkit adım sayısı · $c|0|DÜŞTÜ|$k / $N_WEBKIT koştu ($(cat "$d"/tam/serit-*.out 2>/dev/null | tail -n 1 | cut -c1-80))"); }
      done
    fi
    [ -f tests/e2e/yerlesim_bekcisi.py ] || atla "Yerleşim bekçisi (PM-079 md. 4)" "depoda henüz yok"
    # ---- sallantı geçmişi (K-21 md. 3): son üç koşudan ikisinde sallanan adım → kök neden işi ----
    GECMIS=${KAPI_GECMIS:-${XDG_CACHE_HOME:-$HOME/.cache}/dw-kapi/sallanti.tsv}
    if mkdir -p "$(dirname "$GECMIS")" 2>/dev/null; then
      printf '%s\t%s\t%s\n' "$(date -u +%FT%TZ)" "${SHA:0:12}" "$(printf '%s\n' "${SALLANTI[@]}" "${DILIM_SALLANTI[@]}" | sed -E 's/ · [^·]+$//' | awk 'NF && !g[$0]++' | paste -sd $'\x1e' -)" >> "$GECMIS"
      mapfile -t KOK_NEDEN < <(tail -n 3 "$GECMIS" | cut -f3 | tr $'\x1e' '\n' | awk 'NF{n[$0]++} END{for(a in n) if(n[a]>=2) print a}' | sort)
    fi
  fi
fi

# ---- özet ----
SURE=$(( $(date -u +%s) - BASLA ))
EKSIK=""
if [ "$SINIF" = kod ] && [ "$DILIM_N" = 0 ] && [ "$(printf '%s\n' "${CIHAZLAR[@]}" | sort)" != "$(printf '%s\n' "${TUM_CIHAZLAR[@]}" | sort -u)" ]; then EKSIK="KISMİ (cihaz listesi matristen dar)"; fi
if [ "$DUMAN_KIRMIZI" = 1 ]; then SONUC="KIRMIZI (duman): $DUSEN adım"; KOD=1
elif [ $DUSEN -gt 0 ]; then SONUC="DÜŞTÜ ($DUSEN adım)"; KOD=1
elif [ $ENGEL -gt 0 ]; then SONUC="ENGEL${EKSIK:+ / $EKSIK}"; KOD=3
elif [ -n "$EKSIK" ]; then SONUC="$EKSIK"; KOD=3
else SONUC="GEÇTİ"; KOD=0; fi
DILIM_SATIR=""; AGAC_ID=""
if [ "$DILIM_N" -gt 0 ]; then
  SONUC="$SONUC · DİLİM $DILIM_I/$DILIM_N"
  AGAC_ID=$(git rev-parse 'HEAD^{tree}' 2>/dev/null)
  KOSULAN=$([ "$BOS_DILIM" = 1 ] && echo 0 || echo $((N_CHECK + N_WEBKIT)))
  DILIM_SATIR="**DİLİM $DILIM_I/$DILIM_N** · koşulan adım $KOSULAN / toplam $TOPLAM_ADIM (cihaz başına; ucuz adımlar 1. dilimde) · birleşik ağaç \`${AGAC_ID:0:12}\`${DILIM_YUK:+ · $DILIM_YUK}"
fi
SURUM="node $(node -v 2>/dev/null | tr -d v) · python $(python3 -c 'import platform;print(platform.python_version())') · playwright $(python3 -c 'import importlib.metadata as m;print(m.version("playwright"))' 2>/dev/null || echo yok)"
{
  [ -n "$DILIM_SATIR" ] && { echo "$DILIM_SATIR"; echo; }
  echo "**Kapı (\`scripts/kapi.sh\`)** · commit \`${SHA:0:12}\` · taban \`$TABAN\` · süzgeç: **$SINIF** · cihaz: $([ "$SINIF" = docs ] && echo "—" || echo "${CIHAZLAR[*]}") · süre $((SURE/60)) dk $((SURE%60)) sn · sonuç: **$SONUC**"
  echo
  echo "<sub>$YER · WebKit ${DUZEN:-—} · $SURUM · CI'dan fark: Actions PR'da birleştirme commit'ini, kapı baş commit'i sınar</sub>"
  [ -n "$DUMAN_OZET" ] && { echo; echo "**Duman:** $DUMAN_OZET"; }
  [ "$DUMAN" = 0 ] && [ "$SINIF" = kod ] && [ "$DILIM_N" = 0 ] && { echo; echo "**Duman:** atlandı (--duman-yok, elle)"; }
  [ "$DILIM_N" -gt 0 ] && [ "$SINIF" = kod ] && { echo; echo "**Duman:** dilimli koşuda yok (her adım bir kez; paralelde düşen adım tek başına bir kez yeniden; yine düşen en çok iki adım sonda tek başına üç kez daha)"; }
  [ -n "$SERIT_OZET" ] && { echo; echo "**Şerit:** $SERIT_OZET"; }
  [ ${#UYARI[@]} -gt 0 ] && { echo; printf -- '- %s\n' "${UYARI[@]}"; }
  [ ${#SALLANTI[@]} -gt 0 ] && { echo; echo "**Paralelde sallantılı** (tek başına geçti): $(IFS=,; echo "${SALLANTI[*]}" | sed "s/,/, /g")"; }
  [ ${#DILIM_SALLANTI[@]} -gt 0 ] && { echo; echo "**Dilimde sallantı** (dilim koşusunda düştü, tek başına 3/3 geçti; düşen sayılmadı): $(IFS=,; echo "${DILIM_SALLANTI[*]}" | sed "s/,/, /g")"; }
  [ -n "$DILIM_GERILEME" ] && { echo; echo "**Gerçek gerileme:** $DILIM_GERILEME"; }
  [ ${#KOK_NEDEN[@]} -gt 0 ] && { echo; echo "**Kök neden işi açılmalı** (son üç koşunun ikisinde sallandı): $(IFS=,; echo "${KOK_NEDEN[*]}" | sed "s/,/, /g")"; }
  [ ${#SIRA_DISI[@]} -gt 0 ] && { echo; echo "**Sıra dışı test uyarısı** (\`tests/e2e/SIRA_DISI.txt\`): ${#SIRA_DISI[@]}"; printf -- '- %s\n' "${SIRA_DISI[@]}"; }
  echo
  echo "| # | adım | süre | sonuç | not |"
  echo "|---|---|---|---|---|"
  i=0
  for s in "${SATIRLAR[@]}"; do
    i=$((i+1)); IFS='|' read -r a d r n <<< "$s"
    echo "| $i | $a | ${d} sn | $r | ${n} |"
  done
} > "$OUT/ozet.md"
DILIM_JSON=""; [ "$DILIM_N" -gt 0 ] && DILIM_JSON="$DILIM_I/$DILIM_N|$KOSULAN|$TOPLAM_ADIM|$AGAC_ID|$DILIM_YUK"
DILIM_JSON="$DILIM_JSON" python3 - "$OUT/ozet.json" "$SHA" "$TABAN" "$SINIF" "$SURE" "$SONUC" "${SATIRLAR[@]}" <<'PY'
import json, os, sys
yol, sha, taban, sinif, sure, sonuc, *satir = sys.argv[1:]
adimlar = []
for s in satir:
    a, d, r, n = (s.split("|", 3) + ["", "", "", ""])[:4]
    adimlar.append({"adim": a, "sure_sn": int(d or 0), "sonuc": r, "not": n})
belge = {}
if os.environ.get("DILIM_JSON"):  # K-45a: dilimli koşuda bu dört alan başta
    dilim, kosulan, toplam, agac, yuk = (os.environ["DILIM_JSON"].split("|", 4) + [""] * 5)[:5]
    imza = yuk.rsplit("paylaştırma imzası ", 1)[-1].strip() if "paylaştırma imzası" in yuk else ""
    belge = {"dilim": dilim, "kosulan_adim": int(kosulan), "toplam_adim": int(toplam), "agac": agac, "paylastirma_imzasi": imza}
belge.update({"commit": sha, "taban": taban, "sinif": sinif, "sure_sn": int(sure), "sonuc": sonuc, "adimlar": adimlar})
json.dump(belge, open(yol, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
PY
echo
cat "$OUT/ozet.md"
echo
echo "özet: $OUT/ozet.md · $OUT/ozet.json · günlükler: $OUT/gunluk/"
exit $KOD
