#!/usr/bin/env bash
# kapi.sh akış sınaması (K-21): sahte depo, sahte ci-v2.yml ve sahte adımlarla erken durma, duman turu, şeritler, birim yeniden koşusu.
# WebKit gerekmez: tarayıcı denetimi sahte bir playwright modülüyle geçer (yalnız bu sınamada; kapi.sh'te atlama yolu yoktur).
#   bash scripts/kapi_akis_test.sh   (0 = geçti; ağ gerekmez, ~1 dk)
set -uo pipefail
# Bu sınama çoğu kez kapi.sh'in İÇİNDEN koşar; dış koşunun iç değişkenleri sahte depodaki koşuya sızmamalı. KAPI_KOPYA ve KAPI_KOK_YOL
# sızarsa iç kapi.sh sahte depoyu bırakıp gerçek depoya döner ve aynı adımı yeniden başlatır (7 Aralık: iç içe üç koşu, denetim kırmızı).
unset KAPI_KOPYA KAPI_KOK_YOL KAPI_SERIT KAPI_PARALEL KAPI_SURELER KAPI_GECMIS KAPI_BIRIM_TEK KAPI_AG_AYRI KAPI_DIS_AG AGAC ADIMLAR CIHAZ CIHAZ_DIR
d=$(cd "$(dirname "$0")" && pwd); h=0
T=$(mktemp -d "${TMPDIR:-/tmp}/kapi-akis-XXXXXX"); trap "[ \"\${TUT:-}\" ] || rm -rf \"\$T\"" EXIT
ok() { echo "✓ $1"; }
no() { echo "✗ $1"; h=1; }
iddia() { if eval "$2"; then ok "$1"; else no "$1"; fi; }

# ---- sahte playwright (webkit_hazir geçsin) ----
mkdir -p "$T/pw/playwright"
: > "$T/pw/playwright/__init__.py"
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

# ---- sahte depo ----
R="$T/depo"; mkdir -p "$R/scripts" "$R/tests/e2e" "$R/sahte/dus" "$R/.github/workflows" "$R/web/src/ui/kitap"
cp "$d/kapi.sh" "$d/kapi_adimlar.py" "$d/kapi_sinif.sh" "$d/kapi_sinif_test.sh" "$R/scripts/"
[ -f "$d/kapi_sureler.tsv" ] && cp "$d/kapi_sureler.tsv" "$R/scripts/"
cat > "$R/package.json" <<'J'
{ "name": "sahte", "version": "1.0.0", "private": true }
J
cat > "$R/package-lock.json" <<'J'
{ "name": "sahte", "version": "1.0.0", "lockfileVersion": 3, "requires": true, "packages": { "": { "name": "sahte", "version": "1.0.0" } } }
J
# ucuz adım: sahte/dus/<ad> varsa düşer
cat > "$R/sahte/adim.sh" <<'S'
[ -f "sahte/dus/$1" ] && { echo "HATA: $1 bilerek bozuk"; exit 1; }
echo "$1 tamam"
S
# birim: sahte/dus/birim varsa bir dosya düşer; tek başına koşu sahte/dus/tek varsa yine düşer
cat > "$R/sahte/birim.sh" <<'S'
if [ -f sahte/dus/birim ]; then printf ' FAIL  web/src/a.test.ts > yük altında > süre\n FAIL  web/src/a.test.ts > ikinci\n'; exit 1; fi
echo "birim tamam"
S
cat > "$R/sahte/tek.sh" <<'S'
echo "tek: $1" >> "$KAYIT"
[ -f sahte/dus/tek ] && { echo " FAIL  $1"; exit 1; }
exit 0
S
# sahte e2e adımı: kaydı yazar; sahte/dus/<dosya> varsa düşer; v2_sallanti.py yalnız ağ ad alanında (paralel) düşer
cat > "$R/tests/e2e/_sahte.py" <<'PY'
import os, sys, time
ad = os.path.basename(sys.argv[0])
with open(os.environ["KAYIT"], "a") as f:
    f.write(f"{ad}\t{os.environ.get('E2E_DEVICE')}\t{os.environ.get('KAPI_AG_AYRI', '0')}\n")
if "--shots" in sys.argv:
    k = sys.argv[sys.argv.index("--shots") + 1]
    os.makedirs(k, exist_ok=True)
    open(os.path.join(k, ad + ".png"), "w").write("x")
time.sleep(0.2)
if os.path.exists(os.path.join("..", "..", "sahte", "dus", ad)):
    print(f"  ✗ {ad} bilerek düşüyor"); sys.exit(1)
# K-104: sahte/kez/<dosya> bu koşudaki kaçıncı çağrıların düşeceğini yazar ("1 2" = ilk iki çağrı düşer, sonrakiler geçer)
kez = os.path.join("..", "..", "sahte", "kez", ad)
if os.path.exists(kez):
    n = sum(1 for s in open(os.environ["KAYIT"]) if s.startswith(ad + "\t"))
    if str(n) in open(kez).read().split():
        print(f"  ✗ {ad} {n}. çağrıda bilerek düşüyor"); sys.exit(1)
if ad == "v2_sallanti.py" and os.environ.get("KAPI_AG_AYRI") == "1":
    print("  ✗ paralelde süre aşımı"); sys.exit(1)
print(f"  ✓ {ad}")
PY
for f in v2_core yukleme ucak v2_veri v2_player v2_sozluk v2_kitap v2_sallanti v2_a v2_b; do
  printf 'exec(open("_sahte.py").read())\n' > "$R/tests/e2e/$f.py"
done
printf '# yardımcı\n_sahte.py yardımcı modül\n' > "$R/tests/e2e/SIRA_DISI.txt"
cat > "$R/.github/workflows/ci-v2.yml" <<'Y'
name: sahte
on: { pull_request: }
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - name: Tip denetimi
        run: bash sahte/adim.sh tip
      - name: Birim testleri (sahte)
        run: bash sahte/birim.sh
      - name: Derleme + kabuk listesi
        run: bash sahte/adim.sh derleme
      - name: Worker paketlenebilir mi
        run: bash sahte/adim.sh worker
  webkit:
    needs: check
    runs-on: ubuntu-latest
    strategy:
      matrix:
        device: ["iPhone 15", "iPhone 15 Pro Max", "iPhone 16 Pro Max"]
    steps:
      - uses: actions/checkout@v4
      - name: Playwright + WebKit
        run: echo kurulum
      - name: Çekirdek akış
        run: cd tests/e2e && python3 v2_core.py
      - name: Oynatıcı
        run: cd tests/e2e && python3 v2_player.py --shots /tmp/shots
      - name: Yapay zekâ hataları
        run: cd tests/e2e && python3 v2_a.py
      - name: DN-2 yükleme sınırı
        run: cd tests/e2e && python3 yukleme.py
      - name: DN-2 uçak modu günü
        run: cd tests/e2e && python3 ucak.py
      - name: Veri güvenliği
        run: cd tests/e2e && python3 v2_veri.py
      - name: Sözlük
        run: cd tests/e2e && python3 v2_sozluk.py
      - name: Sallantılı adım
        run: cd tests/e2e && python3 v2_sallanti.py
      - name: Kitap dersi
        run: cd tests/e2e && python3 v2_kitap.py --shots /tmp/shots/kitap
      - name: Son adım
        run: cd tests/e2e && python3 v2_b.py
Y
echo "export const a = 1;" > "$R/web/src/a.ts"
echo "export const k = 1;" > "$R/web/src/ui/kitap/k.tsx"
( cd "$R" && git init -q -b main && git -c user.email=t@t -c user.name=t add -A >/dev/null && git -c user.email=t@t -c user.name=t commit -qm taban \
  && git checkout -q -b dal && echo "export const k = 2;" > web/src/ui/kitap/k.tsx && git -c user.email=t@t -c user.name=t commit -qam kitap ) || { echo "sahte depo kurulamadı"; exit 1; }

kos() { # kos <ad> [kapi.sh seçenekleri]: sonuç $T/<ad>/ozet.md, kayıt $T/<ad>.kayit, çıkış kodu $T/<ad>.kod
  local ad="$1"; shift
  : > "$T/$ad.kayit"
  ( cd "$R" && PYTHONPATH="$T/pw" KAYIT="$T/$ad.kayit" KAPI_GECMIS="$T/gecmis.tsv" KAPI_BIRIM_TEK="bash sahte/tek.sh" \
      bash scripts/kapi.sh --taban main --out "$T/$ad" "$@" ) > "$T/$ad.cikti" 2>&1
  echo $? > "$T/$ad.kod"
}
sayi() { grep -c "$2" "$T/$1.kayit" || true; }

# 1) temiz dal, iki şerit: duman 5 adım (çekirdek, yükleme, uçak, veri + kitap), tam koşu kalan 5; her adım her cihazda bir kez
KAPI_SERIT=2 KAPI_PARALEL=3 kos temiz
iddia "temiz: çıkış 0" '[ "$(cat $T/temiz.kod)" = 0 ]'
iddia "temiz: özet GEÇTİ" 'grep -q "sonuç: \*\*GEÇTİ" $T/temiz/ozet.md'
iddia "temiz: duman 5 adım × 3 cihaz, yeşil" 'grep -q "duman turu 5 adım × 3 cihaz, .* yeşil" $T/temiz/ozet.md'
for f in v2_core.py yukleme.py ucak.py v2_veri.py v2_kitap.py v2_player.py v2_a.py v2_sozluk.py v2_b.py; do
  iddia "temiz: $f her cihazda bir kez koştu" '[ "$(sayi temiz "^$f	")" = 3 ]'
done
iddia "temiz: duman adımı tam koşuda yeniden koşmadı, satırı notla duruyor" '[ "$(grep -c "duman turunda geçti" $T/temiz/ozet.md)" = 15 ]'
iddia "temiz: her cihazda 10 satır (adım düşmedi)" '[ "$(grep -cE "^\| [0-9]+ \| .* · iPhone 15 \|" $T/temiz/ozet.md)" = 10 ] && ! grep -q "adım sayısı" $T/temiz/ozet.md'
iddia "temiz: tam koşu cihaz başına 2 şerit, ayrı klasör" '[ -d "$T/temiz/cihaz/iPhone-15/tam/serit-1/tmp" ] && [ -d "$T/temiz/cihaz/iPhone-15/tam/serit-2/tmp" ]'
iddia "temiz: şeritler ağ ad alanında" 'awk -F"\t" "\$1==\"v2_b.py\" && \$3!=\"1\"{e=1} END{exit e}" $T/temiz.kayit'
iddia "temiz: /tmp yerine şeridin geçici klasörü, kanıt cihaz klasöründe" '[ -f "$T/temiz/kanit/iPhone-15/shots/v2_player.py.png" ] && [ -f "$T/temiz/kanit/iPhone-15/shots/kitap/v2_kitap.py.png" ]'
iddia "temiz: sallantılı adım tek başına yeniden koştu ve işaretlendi" 'grep -q "Paralelde sallantılı.*Sallantılı adım · iPhone 15" $T/temiz/ozet.md && [ "$(sayi temiz "^v2_sallanti.py	")" = 6 ]'
iddia "temiz: şerit satırı özette" 'grep -q "^\*\*Şerit:\*\* cihaz başına 2 şerit" $T/temiz/ozet.md'
iddia "temiz: sıra dışı uyarısı yok" '! grep -q "Sıra dışı" $T/temiz/ozet.md'
iddia "temiz: sıra korunur (Çekirdek 1., Son adım 10. cihaz satırı)" '[ "$(grep -E "· iPhone 15 \|" $T/temiz/ozet.md | awk -F" [|] " "{print \$2}" | sed -n "1p;\$p" | paste -sd, -)" = "Çekirdek akış · iPhone 15,Son adım · iPhone 15" ]'

# 2) aynı adım ikinci koşuda da sallanır → kök neden işi
KAPI_SERIT=2 KAPI_PARALEL=3 kos ikinci
iddia "ikinci: üç koşunun ikisinde sallanan adım için kök neden satırı" 'grep -q "Kök neden işi açılmalı.*Sallantılı adım" $T/ikinci/ozet.md'
iddia "temiz: ilk koşuda kök neden satırı yok" '! grep -q "Kök neden" $T/temiz/ozet.md'

# 3) duman kırmızı: tam koşu başlamaz
touch "$R/sahte/dus/v2_core.py"
KAPI_SERIT=2 kos duman
rm -f "$R/sahte/dus/v2_core.py"
iddia "duman: çıkış 1, özet KIRMIZI (duman)" '[ "$(cat $T/duman.kod)" = 1 ] && grep -q "sonuç: \*\*KIRMIZI (duman)" $T/duman/ozet.md'
iddia "duman: tam koşu başlamadı (tam koşu adımı hiç koşmadı)" '[ "$(sayi duman "^v2_player.py	")" = 0 ] && [ "$(sayi duman "^v2_b.py	")" = 0 ] && grep -q "tam koşu başlamadı" $T/duman/ozet.md'
iddia "duman: düşen satırlar özette (3 cihaz)" '[ "$(grep -c "Çekirdek akış · .*DÜŞTÜ" $T/duman/ozet.md)" = 3 ]'

# 4) kabuk listesi bozuk (derleme düşer): sonraki ucuz adım ve bütün cihaz adımları atlanır
touch "$R/sahte/dus/derleme"
kos bozuk
rm -f "$R/sahte/dus/derleme"
iddia "bozuk: çıkış 1" '[ "$(cat $T/bozuk.kod)" = 1 ]'
iddia "bozuk: hiçbir cihaz adımı koşmadı" '[ ! -s "$T/bozuk.kayit" ] && grep -q "cihaz adımları başlamadı" $T/bozuk/ozet.md'
iddia "bozuk: sonraki ucuz adım atlandı" 'grep -q "Worker paketlenebilir mi | 0 sn | atlandı" $T/bozuk/ozet.md'

# 5) birim yük altında düşüyor, tek başına geçiyor: adım geçer, uyarı yazılır, koşu sürer
touch "$R/sahte/dus/birim"
kos yuk
iddia "yük: çıkış 0, özet GEÇTİ" '[ "$(cat $T/yuk.kod)" = 0 ] && grep -q "sonuç: \*\*GEÇTİ" $T/yuk/ozet.md'
iddia "yük: düşen dosya tek başına bir kez koştu" '[ "$(grep -c "^tek: web/src/a.test.ts" $T/yuk.kayit)" = 1 ]'
iddia "yük: şerit sayısı makineye göre seçildi ve nedeni yazıldı (KAPI_SERIT yok; $(nproc) çekirdek)" 'grep -qE "Şerit:\*\* cihaz başına [1-3] şerit: (makine yetiyor|çekirdek yetmiyor|boş bellek yetmiyor|ağ ad alanı)" $T/yuk/ozet.md'
iddia "yük: özette ⚠ yük altı süre aşımı ve dosya adı" 'grep -q "⚠ yük altı süre aşımı: web/src/a.test.ts" $T/yuk/ozet.md'

# 6) birim tek başına da kırmızı: koşu durur
touch "$R/sahte/dus/tek"
kos birim
rm -f "$R/sahte/dus/birim" "$R/sahte/dus/tek"
iddia "birim: çıkış 1, tek başına da düştü" '[ "$(cat $T/birim.kod)" = 1 ] && grep -q "tek başına da düştü: web/src/a.test.ts" $T/birim/ozet.md'
iddia "birim: derleme ve cihaz adımları atlandı" 'grep -q "Derleme + kabuk listesi | 0 sn | atlandı" $T/birim/ozet.md && ! grep -q "^v2_" $T/birim.kayit'

# 7) --duman-yok: duman turu yok, bütün adımlar tam koşuda; tek şerit
KAPI_SERIT=1 kos dumanyok --duman-yok
iddia "duman-yok: çıkış 0, duman atlandı yazıyor" '[ "$(cat $T/dumanyok.kod)" = 0 ] && grep -q "Duman:\*\* atlandı" $T/dumanyok/ozet.md'
iddia "duman-yok: her adım tam koşuda, notsuz" '[ "$(sayi dumanyok "^v2_core.py	")" = 3 ] && ! grep -q "duman turunda geçti" $T/dumanyok/ozet.md'
iddia "duman-yok: tek şerit" '[ ! -d "$T/dumanyok/cihaz/iPhone-15/tam/serit-2" ]'

# 8) sıra dışı test dosyası uyarısı
printf 'exec(open("_sahte.py").read())\n' > "$R/tests/e2e/v2_yeni.py"
( cd "$R" && git add tests/e2e/v2_yeni.py && git -c user.email=t@t -c user.name=t commit -qm yeni )
KAPI_SERIT=1 kos siradisi
iddia "sıra dışı: özette uyarı, koşu yine geçer" 'grep -q "sıra dışı test dosyası: v2_yeni.py" $T/siradisi/ozet.md && [ "$(cat $T/siradisi.kod)" = 0 ]'
iddia "sıra dışı: değişen e2e dosyası sırada değilse dumana adım eklemez" 'grep -q "duman turu 5 adım" $T/siradisi/ozet.md'

# 9) K-45a: --dilim i/3 tek cihazda; üç dilim birlikte her adımı bir kez koşar, ucuz adımlar yalnız 1. dilimde, duman yok
for i in 1 2 3; do KAPI_SERIT=1 KAPI_E2E_DERLEME="bash sahte/adim.sh e2e" kos "dilim$i" --cihaz "iPhone 15" --dilim "$i/3"; done
iddia "dilim: üç dilim çıkış 0, tek cihaz KISMİ değil, sonuç DİLİM" 'for i in 1 2 3; do [ "$(cat $T/dilim$i.kod)" = 0 ] && grep -q "sonuç: \*\*GEÇTİ · DİLİM $i/3" $T/dilim$i/ozet.md && ! grep -q KISMİ $T/dilim$i/ozet.md || exit 1; done'
iddia "dilim: özetin ilk satırı DİLİM i/3, koşulan / toplam adım, ağaç kimliği" 'for i in 1 2 3; do head -n1 $T/dilim$i/ozet.md | grep -qE "^\*\*DİLİM $i/3\*\* · koşulan adım [0-9]+ / toplam 14 .* birleşik ağaç \`[0-9a-f]{12}\`" || exit 1; done'
iddia "dilim: birleşim tam liste, kesişim boş (10 adımın her biri tek dilimde, bir kez)" '[ "$(cat $T/dilim1.kayit $T/dilim2.kayit $T/dilim3.kayit | cut -f1 | sort | uniq -c | awk "\$1!=1" | wc -l)" = 0 ] && [ "$(cat $T/dilim1.kayit $T/dilim2.kayit $T/dilim3.kayit | wc -l)" = 10 ]'
iddia "dilim: koşulan adımların toplamı = toplam adım (14)" '[ "$(for i in 1 2 3; do python3 -c "import json,sys; print(json.load(open(sys.argv[1]))[\"kosulan_adim\"])" $T/dilim$i/ozet.json; done | awk "{t+=\$1} END{print t}")" = 14 ]'
iddia "dilim: ucuz adımlar ve kapı sınamaları yalnız 1. dilimde" 'grep -q "| Tip denetimi |" $T/dilim1/ozet.md && grep -q "| Kapı betikleri sınaması |" $T/dilim1/ozet.md && for i in 2 3; do ! grep -qE "\| (Tip denetimi|Birim testleri|Derleme|Worker|Kapı betikleri)" $T/dilim$i/ozet.md && grep -q "| e2e derlemesi (dilim $i/3) | .* | geçti |" $T/dilim$i/ozet.md || exit 1; done'
iddia "dilim: duman turu yok, özette nedeni yazıyor" 'for i in 1 2 3; do ! grep -q "duman turu" $T/dilim$i/ozet.md && grep -q "Duman:\*\* dilimli koşuda yok" $T/dilim$i/ozet.md || exit 1; done'
iddia "dilim: ozet.json başında dilim, aynı ağaç ve aynı paylaştırma imzası" '[ "$(for i in 1 2 3; do python3 -c "import json,sys; b=json.load(open(sys.argv[1])); assert list(b)[0]==\"dilim\"; print(b[\"agac\"], b[\"paylastirma_imzasi\"])" $T/dilim$i/ozet.json || echo x$i; done | sort -u | wc -l)" = 1 ]'
for v in 4/3 1/1 0/2 1/7 x; do kos "dilimhata" --dilim "$v"; iddia "dilim: geçersiz --dilim $v → kullanım hatası (2), hiçbir adım koşmadı" '[ "$(cat $T/dilimhata.kod)" = 2 ] && [ ! -s $T/dilimhata.kayit ]'; done

# 10) K-104: dilimli koşuda düşen uçtan uca adım sonda tek başına üç kez daha koşar (paralel: iki şerit, kendi yeniden koşusu var)
mapfile -t D2 < <(cd "$R" && python3 scripts/kapi_adimlar.py .github/workflows/ci-v2.yml --dilim 2/2 2>/dev/null \
  | awk -F'\t' '$1=="webkit"{print $3}' | while read -r b; do printf %s "$b" | base64 -d | grep -oE '[a-z0-9_]+\.py' | head -n1; done | grep -vx v2_sallanti.py)
iddia "sallantı: 2/2 diliminde en az üç sahte adım var (${D2[*]})" '[ ${#D2[@]} -ge 3 ]'
dilim2() { KAPI_SERIT=2 KAPI_E2E_DERLEME="bash sahte/adim.sh e2e" kos "$1" --cihaz "iPhone 15" --dilim 2/2; }
mkdir -p "$R/sahte/kez"
# (a) dilim koşusunda ve kendi yeniden koşusunda düşer, sondaki üç tek başına koşuda geçer → sallantı, çıkış 0
echo "1 2" > "$R/sahte/kez/${D2[0]}"; dilim2 salla
iddia "sallantı (a): iki düşüş + 3/3 → çıkış 0, sonuç GEÇTİ" '[ "$(cat $T/salla.kod)" = 0 ] && grep -q "sonuç: \*\*GEÇTİ · DİLİM 2/2" $T/salla/ozet.md'
iddia "sallantı (a): satır \"sallantı (dilim koşusunda düştü, tek başına 3/3 geçti)\", özette Dilimde sallantı" 'grep -qE "\| sallantı \(dilim koşusunda düştü, tek başına 3/3 geçti\) \| ilk düşüş: " $T/salla/ozet.md && grep -q "^\*\*Dilimde sallantı\*\*.* · iPhone 15" $T/salla/ozet.md'
iddia "sallantı (a): adım beş kez koştu (paralel, kendi yeniden koşusu, sonda üç)" '[ "$(sayi salla "^${D2[0]}	")" = 5 ]'
iddia "sallantı (a): sondaki üç koşu ağ ad alanı dışında, tek şeritle" '[ "$(grep "^${D2[0]}	" $T/salla.kayit | tail -n 3 | awk -F"\t" "\$3==\"0\"" | wc -l)" = 3 ]'
iddia "sallantı (a): ozet.json'da düşen adım yok" 'python3 -c "import json,sys; b=json.load(open(sys.argv[1])); assert not [a for a in b[\"adimlar\"] if a[\"sonuc\"]==\"DÜŞTÜ\"]" $T/salla/ozet.json'
# (b) sondaki üç koşunun ikincisinde düşer → DÜŞTÜ, çıkış 1, üçüncü koşu yapılmaz
echo "1 2 4" > "$R/sahte/kez/${D2[0]}"; dilim2 sallb
iddia "sallantı (b): yeniden koşuda düşen adım → çıkış 1, satır DÜŞTÜ" '[ "$(cat $T/sallb.kod)" = 1 ] && grep -qE "\| DÜŞTÜ \| tek başına yeniden koşuda da düştü \(2\. koşu; önce 1 geçti\)" $T/sallb/ozet.md && ! grep -q "Dilimde sallantı" $T/sallb/ozet.md'
iddia "sallantı (b): ilk düşüşte durdu (dört koşu)" '[ "$(sayi sallb "^${D2[0]}	")" = 4 ]'
rm -f "$R/sahte/kez/${D2[0]}"
# (c) üç adım düşer → yeniden koşu yok (gerçek gerileme), çıkış 1
for f in "${D2[@]:0:3}"; do touch "$R/sahte/dus/$f"; done; dilim2 sallc
for f in "${D2[@]:0:3}"; do rm -f "$R/sahte/dus/$f"; done
iddia "sallantı (c): üç adım düştü → çıkış 1, Gerçek gerileme satırı" '[ "$(cat $T/sallc.kod)" = 1 ] && grep -q "^\*\*Gerçek gerileme:\*\* 3 uçtan uca adım düştü" $T/sallc/ozet.md && [ "$(grep -c "| DÜŞTÜ |" $T/sallc/ozet.md)" = 3 ]'
iddia "sallantı (c): hiçbiri sonda yeniden koşmadı (her biri iki kez: paralel + kendi yeniden koşusu)" 'for f in "${D2[@]:0:3}"; do [ "$(sayi sallc "^$f	")" = 2 ] || exit 1; done && ! grep -q "dilimde düştü, tek başına yeniden" $T/sallc.cikti'
# (d) dilimsiz koşu bu kuraldan etkilenmez: düşen adım sonda yeniden koşmaz
touch "$R/sahte/dus/${D2[0]}"; KAPI_SERIT=2 kos sallyok --cihaz "iPhone 15" --duman-yok; rm -f "$R/sahte/dus/${D2[0]}"
iddia "sallantı (d): dilimsiz koşuda kural yok (iki kez koştu, çıkış 1)" '[ "$(cat $T/sallyok.kod)" = 1 ] && [ "$(sayi sallyok "^${D2[0]}	")" = 2 ] && ! grep -q "dilimde düştü" $T/sallyok.cikti'

[ $h -eq 0 ] || { echo "--- son özet ---"; for f in "$T"/*.cikti; do echo "== $f"; tail -n 25 "$f"; done; }
exit $h
