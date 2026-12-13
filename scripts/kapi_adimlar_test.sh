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

# ---- K-45a: --dilim i/N ----
# seçeneksiz çıktı aynı bayt: sahte ci-v2.yml'de K-45a'dan önceki betiğin çıktısının özeti (değişirse bilerek güncellenir)
o=$(python3 "$d/kapi_adimlar.py" "$Y" 2>/dev/null | sha256sum | cut -c1-64)
[ "$o" = 6e5cef7674be182092a6a585054babe95eabacbf9c6c6f3c90e5f88e0987f7cb ] && echo "✓ dilim: seçeneksiz çıktı K-45a öncesiyle aynı bayt" || { echo "✗ dilim: seçeneksiz çıktı değişti ($o)"; h=1; }
# birleşim tam liste, kesişim boş (sahte ve gerçek ci-v2.yml; N = 3 ve 5); her dilimde sıra korunur, cihaz satırları hepsinde
dilim_bak() { # dilim_bak <yml> <N> → hata yoksa 0
  local y="$1" n="$2" i tam bir
  tam=$(python3 "$d/kapi_adimlar.py" "$y" 2>/dev/null | awk -F'\t' '$1=="webkit"')
  bir=$(for i in $(seq 1 "$n"); do python3 "$d/kapi_adimlar.py" "$y" --dilim "$i/$n" 2>/dev/null | awk -F'\t' '$1=="webkit"'; done)
  [ "$(sort <<< "$bir")" = "$(sort <<< "$tam")" ] && [ -z "$(sort <<< "$bir" | uniq -d)" ] || return 1
  for i in $(seq 1 "$n"); do   # dilimin satırları tam listede aynı sırayla
    [ "$(python3 "$d/kapi_adimlar.py" "$y" --dilim "$i/$n" 2>/dev/null | awk -F'\t' '$1=="webkit"')" = "$(grep -xF -f <(python3 "$d/kapi_adimlar.py" "$y" --dilim "$i/$n" 2>/dev/null | awk -F'\t' '$1=="webkit"') <<< "$tam")" ] || return 1
    [ "$(python3 "$d/kapi_adimlar.py" "$y" --dilim "$i/$n" 2>/dev/null | grep -c '^cihaz')" = "$(python3 "$d/kapi_adimlar.py" "$y" 2>/dev/null | grep -c '^cihaz')" ] || return 1
  done
}
K=$(cd "$d/.." && pwd); GY="$K/.github/workflows/ci-v2.yml"
for n in 3 5; do
  dilim_bak "$Y" "$n" && echo "✓ dilim N=$n (sahte): birleşim tam liste, kesişim boş, sıra korunur" || { echo "✗ dilim N=$n (sahte): birleşim/kesişim"; h=1; }
  if [ -f "$GY" ]; then dilim_bak "$GY" "$n" && echo "✓ dilim N=$n (gerçek ci-v2.yml, $(python3 "$d/kapi_adimlar.py" "$GY" 2>/dev/null | grep -c '^webkit') adım): birleşim tam liste, kesişim boş" || { echo "✗ dilim N=$n (gerçek): birleşim/kesişim"; h=1; }; fi
done
# denge: gerçek ci-v2.yml ve kapi_sureler.tsv ile tahmini en uzun dilim / en kısa dilim ≤ 1,3 (N = 3 ve 5); belirleyici (iki çağrı aynı imza)
if [ -f "$GY" ]; then
  for n in 3 5; do
    y1=$(env -u KAPI_SURELER python3 "$d/kapi_adimlar.py" "$GY" --dilim "1/$n" 2>&1 >/dev/null | grep '^dilim yükü'); y2=$(env -u KAPI_SURELER python3 "$d/kapi_adimlar.py" "$GY" --dilim "$n/$n" 2>&1 >/dev/null | grep '^dilim yükü')
    o=$(sed -E 's/^[^:]*: //; s/ ·.*//' <<< "$y1" | tr -d ' ' | tr ',' '\n' | sort -n | awk 'NR==1{a=$1} {b=$1} END{if (a>0 && b/a<=1.3) printf "%.3f", b/a; else print "x"}')
    if [ "$o" != x ] && [ -n "$y1" ] && [ "$y1" = "$y2" ]; then echo "✓ dilim N=$n: en uzun / en kısa = $o ≤ 1,3, aynı imza ($y1)"; else echo "✗ dilim N=$n dengesiz ya da belirsiz ($y1 | $y2)"; h=1; fi
  done
fi
# süresi bilinmeyen adım ortanca süreyle sayılır; tablodaki check süresi 1. dilimin yükü
printf 'Oynatıcı\t600\nSözlük\t100\nDil noktası\t450\nTip\t500\n' > "$T/sure2.tsv"
y=$(KAPI_SURELER="$T/sure2.tsv" python3 "$d/kapi_adimlar.py" "$Y" --dilim 1/2 2>&1 >/dev/null | grep '^dilim yükü')
# ortanca (100, 450, 500, 600) = 475; 7 bilinmeyen adım × 475 + 600 + 100 + 450 = 4475; 1. dilim Tip 500 ile başlar → 2500 / 2475
[ "$(sed -E 's/^[^:]*: //; s/ ·.*//' <<< "$y")" = "2500, 2475" ] && echo "✓ dilim: bilinmeyen adım ortanca süreyle, check süresi 1. dilimde ($y)" || { echo "✗ dilim ortanca/check yükü: $y"; h=1; }
# ucuz adımlar (check) yalnız 1. dilimde
a=$(for i in 1 2 3; do python3 "$d/kapi_adimlar.py" "$Y" --dilim "$i/3" 2>/dev/null | grep -c '^check' ; done | paste -sd, -)
[ "$a" = "1,0,0" ] && echo "✓ dilim: check satırı yalnız 1. dilimde ($a)" || { echo "✗ dilim: check satırları $a"; h=1; }
# geçersiz --dilim: kullanım hatası, çıkış 2
k=""; for v in 0/3 4/3 1/7 1/1 2 a/b "1/3 --duman -"; do python3 "$d/kapi_adimlar.py" "$Y" --dilim $v >/dev/null 2>&1; k="$k$?"; done
python3 "$d/kapi_adimlar.py" "$Y" --dilim >/dev/null 2>&1; k="$k$?"
[ "$k" = 22222222 ] && echo "✓ dilim: geçersiz değer 8/8 çıkış 2" || { echo "✗ dilim: geçersiz değer çıkışları $k"; h=1; }

# gerçek ci-v2.yml: varsayılan çıktı biçimi değişmedi (check / webkit / cihaz, base64 komut) ve depoda sıra dışı uyarısı yok
K=$(cd "$d/.." && pwd)
if [ -f "$K/.github/workflows/ci-v2.yml" ]; then
  o=$(python3 "$d/kapi_adimlar.py" "$K/.github/workflows/ci-v2.yml" 2>"$T/gercek.err")
  if [ -n "$o" ] && echo "$o" | awk -F'\t' '$1!="check" && $1!="webkit" && $1!="cihaz"{e=1} END{exit e}' && [ "$(echo "$o" | grep -c '^cihaz')" = 3 ]; then echo "✓ gerçek ci-v2.yml: biçim aynı, 3 cihaz"; else echo "✗ gerçek ci-v2.yml biçimi"; h=1; fi
  # K-86: duman tabanı gezgini (her ekranda her düğme) de koşar: boş farkta 5 adım, biri gezgin
  g=$(python3 "$d/kapi_adimlar.py" "$K/.github/workflows/ci-v2.yml" --duman /dev/null 2>/dev/null | awk -F'\t' '$1=="webkit"{print $3}' | while read -r b; do printf '%s\n' "$b" | base64 -d; echo; done)
  if [ "$(grep -c . <<< "$g")" = 5 ] && grep -qE '\bpython3? gezgin\.py\b' <<< "$g"; then echo "✓ gerçek ci-v2.yml: duman tabanı 5 adım, gezgin dahil"; else echo "✗ gerçek ci-v2.yml duman tabanı: $(grep -c . <<< "$g") adım"; h=1; fi
  if [ ! -s "$T/gercek.err" ]; then echo "✓ gerçek depo: sıra dışı uyarısı yok"; else echo "⚠ gerçek depo: $(wc -l < "$T/gercek.err") sıra dışı uyarısı (bilgi; sınamayı düşürmez)"; sed 's/^/    /' "$T/gercek.err"; fi
fi
exit $h
