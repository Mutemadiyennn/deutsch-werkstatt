#!/usr/bin/env bash
# kapi_adimlar.py sınaması (K-21): duman seçimi (beş fark örneği → beklenen adım kümesi), şerit bölme, sıra dışı uyarısı,
# ve gerçek ci-v2.yml'de varsayılan çıktının biçimi.   bash scripts/kapi_adimlar_test.sh  (0 = geçti)
set -uo pipefail
d=$(cd "$(dirname "$0")" && pwd); h=0
T=$(mktemp -d "${TMPDIR:-/tmp}/kapi-adimlar-XXXXXX"); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/.github/workflows" "$T/tests/e2e"
cat > "$T/.github/workflows/ci-v2.yml" <<'Y'
jobs:
  check:
    steps:
      - run: npm ci
      - name: Tip
        run: npm run typecheck
  webkit:
    strategy: { matrix: { device: ["iPhone 15", "iPhone 15 Pro Max", "iPhone 16 Pro Max"] } }
    steps:
      - name: Playwright + WebKit
        run: echo
      - name: Çekirdek
        run: cd tests/e2e && python v2_core.py
      - name: Oynatıcı
        run: cd tests/e2e && python v2_player.py --shots /tmp/shots
      - name: Yükleme
        run: cd tests/e2e && python yukleme.py
      - name: Uçak
        run: cd tests/e2e && python ucak.py
      - name: Veri
        run: cd tests/e2e && python v2_veri.py
      - name: Sözlük
        run: cd tests/e2e && python v2_sozluk.py
      - name: Dil noktası
        run: cd tests/e2e && python v2_dil_noktasi.py --shots /tmp/shots && python v2_dil_noktasi.py --ts 1.3
      - name: Seviye gerçek
        run: cd tests/e2e && E2E_DIST=web/dist-e2e-gercek python3 v2_seviye.py --yol A
      - name: Kitap dersi
        run: cd tests/e2e && python v2_kitap.py --out /tmp/shots/kitap
      - name: Kitap yolu
        run: cd tests/e2e && python v2_kitap_yol.py
Y
for f in v2_core v2_player yukleme ucak v2_veri v2_sozluk v2_dil_noktasi v2_seviye v2_kitap v2_kitap_yol common; do : > "$T/tests/e2e/$f.py"; done
printf '# not\ncommon.py yardımcı modül\n' > "$T/tests/e2e/SIRA_DISI.txt"
Y="$T/.github/workflows/ci-v2.yml"

t() { # t <ad> <fark (\n ayrılmış)> <beklenen adlar (virgülle, ci sırasıyla)>
  local g; g=$(printf '%b' "$2" | python3 "$d/kapi_adimlar.py" "$Y" --duman - 2>/dev/null | awk -F'\t' '$1=="webkit"{print $2}' | paste -sd, -)
  if [ "$g" = "$3" ]; then echo "✓ duman $1: $g"; else echo "✗ duman $1: beklenen [$3], çıkan [$g]"; h=1; fi
}
TABAN="Çekirdek,Yükleme,Uçak,Veri"
t "boş fark → yalnız taban" "" "$TABAN"
t "değişen e2e dosyası → o adım (ci sırasında)" "tests/e2e/v2_sozluk.py\nweb/src/core/a.ts" "Çekirdek,Yükleme,Uçak,Veri,Sözlük"
t "kitap ekranı değişti → kitap adımları" "web/src/ui/kitap/Govde.tsx" "$TABAN,Kitap dersi,Kitap yolu"
t "Kitap ekranı ve servisi, belge" "web/src/screens/KitapDers.tsx\nweb/src/services/kitapPaket.ts\ndocs/x.md" "$TABAN,Kitap dersi,Kitap yolu"
t "çok komutlu adım ve ortam önekli komut" "tests/e2e/v2_dil_noktasi.py\ntests/e2e/v2_seviye.py\ntests/e2e/common.py" "Çekirdek,Yükleme,Uçak,Veri,Dil noktası,Seviye gerçek"
t "kitap dışı ekran → yalnız taban" "web/src/screens/Today.tsx\nweb/src/ui/kit.tsx" "$TABAN"

# duman çıktısının satır biçimi tam listedekiyle aynı (kapi.sh ad + komutla eşler) ve cihazlar sonda
g=$(printf 'tests/e2e/v2_sozluk.py\n' | python3 "$d/kapi_adimlar.py" "$Y" --duman - 2>/dev/null)
tam=$(python3 "$d/kapi_adimlar.py" "$Y" 2>/dev/null)
if grep -qxF "$(echo "$g" | grep Sözlük)" <<< "$tam" && [ "$(echo "$g" | grep -c '^cihaz')" = 3 ]; then echo "✓ duman satırı tam listedekiyle aynı, 3 cihaz"; else echo "✗ duman satır biçimi"; h=1; fi

# şerit bölme: süre tablosuyla en uzun önce; her adım tam bir şeritte; iki şeridin farkı en uzun adımdan küçük
printf 'Oynatıcı\t600\nSözlük\t100\nDil noktası\t450\nKitap dersi\t300\nSeviye gerçek\t200\n' > "$T/sure.tsv"
python3 "$d/kapi_adimlar.py" "$Y" 2>/dev/null | awk -F'\t' -v OFS='\t' '$1=="webkit"{n++; print n, $2, $3}' > "$T/liste.tsv"
python3 "$d/kapi_adimlar.py" --bol 2 --sureler "$T/sure.tsv" < "$T/liste.tsv" > "$T/atama.tsv" 2>"$T/yuk.txt"
if [ "$(wc -l < "$T/atama.tsv")" = "$(wc -l < "$T/liste.tsv")" ] && [ "$(cut -f1 "$T/atama.tsv" | sort -u | wc -l)" = "$(wc -l < "$T/liste.tsv")" ] \
   && [ "$(cut -f2 "$T/atama.tsv" | sort -u | paste -sd, -)" = "1,2" ]; then echo "✓ şerit: 10 adımın her biri tek şeritte, iki şerit dolu"; else echo "✗ şerit ataması"; cat "$T/atama.tsv"; h=1; fi
fark=$(sed -E 's/.*: //; s/,//' "$T/yuk.txt" | awk '{print ($1>$2)?$1-$2:$2-$1}')
if [ -n "$fark" ] && [ "$fark" -le 600 ]; then echo "✓ şerit: yük farkı $fark sn ≤ en uzun adım ($(cat "$T/yuk.txt"))"; else echo "✗ şerit yükü dengesiz: $(cat "$T/yuk.txt")"; h=1; fi
o=$(awk -F'\t' '$1==2 || $1==7 {print $2}' "$T/atama.tsv" | paste -sd, -)
if [ "$o" = "1,2" ]; then echo "✓ şerit: en uzun iki adım (Oynatıcı 600, Dil noktası 450) ayrı şeritlerde"; else echo "✗ şerit: en uzun iki adım aynı şeritte ($o)"; h=1; fi
[ "$(python3 "$d/kapi_adimlar.py" --bol 1 < "$T/liste.tsv" 2>/dev/null | cut -f2 | sort -u)" = 1 ] && echo "✓ şerit 1: hepsi 1. şeritte" || { echo "✗ şerit 1"; h=1; }

# sıra dışı: listede ve sırada olan temiz; yeni dosya uyarı verir, çıkış kodu tam listeyi bozmaz
python3 "$d/kapi_adimlar.py" "$Y" --sira-disi >/dev/null && echo "✓ sıra dışı: temiz depoda uyarı yok" || { echo "✗ sıra dışı: temiz depoda uyarı"; h=1; }
: > "$T/tests/e2e/v2_yeni.py"
u=$(python3 "$d/kapi_adimlar.py" "$Y" --sira-disi); k=$?
if [ $k = 1 ] && echo "$u" | grep -q "sıra dışı test dosyası: v2_yeni.py"; then echo "✓ sıra dışı: yeni dosya uyarısı"; else echo "✗ sıra dışı uyarısı yok ($u)"; h=1; fi
if python3 "$d/kapi_adimlar.py" "$Y" >/dev/null 2>"$T/err" && grep -q "v2_yeni.py" "$T/err"; then echo "✓ sıra dışı: varsayılan kipte stderr'de, çıkış 0"; else echo "✗ sıra dışı varsayılan kip"; h=1; fi
echo "v2_core.py artık listede" >> "$T/tests/e2e/SIRA_DISI.txt"
u=$(python3 "$d/kapi_adimlar.py" "$Y" --sira-disi); echo "$u" | grep -q "v2_core.py hem sırada hem SIRA_DISI" && echo "✓ sıra dışı: hem sırada hem listede olan yakalanır" || { echo "✗ çift kayıt yakalanmadı"; h=1; }

# gerçek ci-v2.yml: varsayılan çıktı biçimi değişmedi (check / webkit / cihaz, base64 komut) ve depoda sıra dışı uyarısı yok
K=$(cd "$d/.." && pwd)
if [ -f "$K/.github/workflows/ci-v2.yml" ]; then
  o=$(python3 "$d/kapi_adimlar.py" "$K/.github/workflows/ci-v2.yml" 2>"$T/gercek.err")
  if [ -n "$o" ] && echo "$o" | awk -F'\t' '$1!="check" && $1!="webkit" && $1!="cihaz"{e=1} END{exit e}' && [ "$(echo "$o" | grep -c '^cihaz')" = 3 ]; then echo "✓ gerçek ci-v2.yml: biçim aynı, 3 cihaz"; else echo "✗ gerçek ci-v2.yml biçimi"; h=1; fi
  if [ ! -s "$T/gercek.err" ]; then echo "✓ gerçek depo: sıra dışı uyarısı yok"; else echo "⚠ gerçek depo: $(wc -l < "$T/gercek.err") sıra dışı uyarısı (bilgi; sınamayı düşürmez)"; sed 's/^/    /' "$T/gercek.err"; fi
fi
exit $h
