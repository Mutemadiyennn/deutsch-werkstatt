#!/usr/bin/env bash
# paket-olc.sh sınaması (inceleme #348 P1-1): bash scripts/paket-olc_test.sh  (0 = geçti)
# Sahte derleme çıktısı ve sahte gh-pages deposuyla: "önceki" hiçbir durumda betiği düşürmez; derleme çıktısı eksikse düşer;
# ortak depoda .git/shallow oluşmaz. Ağ kullanmaz.
d=$(cd "$(dirname "$0")" && pwd); h=0
G=$(mktemp -d); trap 'rm -rf "$G"' EXIT
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t
unset GITHUB_STEP_SUMMARY

# sahte derleme çıktısı
mkdir -p "$G/dist/assets"
printf '<script type="module" src="./assets/index-a.js"></script><link rel="modulepreload" href="./assets/dep-b.js">' >"$G/dist/index.html"
head -c 4000 /dev/urandom | base64 >"$G/dist/assets/index-a.js"; head -c 2000 /dev/urandom | base64 >"$G/dist/assets/dep-b.js"
head -c 1000 /dev/urandom | base64 >"$G/dist/assets/tembel-c.js"

# sahte gh-pages: $1 = sw-assets.json'a eklenecek, ağaçta olmayan dosya (boşsa tutarlı yayın)
sahte() { local r="$G/pages-$2"; rm -rf "$r"; git init -q -b gh-pages "$r"; mkdir -p "$r/v2/assets"
  cp "$G/dist/index.html" "$r/v2/"; cp "$G/dist/assets/"*.js "$r/v2/assets/"
  printf '{"files":["assets/index-a.js","assets/dep-b.js","assets/tembel-c.js"%s]}' "${1:+,\"$1\"}" >"$r/v2/sw-assets.json"
  git -C "$r" add -A && git -C "$r" commit -qm p; git -C "$r" config uploadpack.allowFilter true; echo "$r"; }

t() { # t <ad> <beklenen çıkış> <satırda aranan (grep -E)> -- komut…
  local ad=$1 bek=$2 ara=$3; shift 4; local out c; out=$("$@" 2>/dev/null); c=$?
  if [ "$c" = "$bek" ] && printf '%s' "$out" | grep -qE "$ara"; then echo "✓ $ad (çıkış $c)"; else echo "✗ $ad: çıkış $c (beklenen $bek), çıktı: $out"; h=1; fi; }

R=$(sahte "" iyi)
t "tutarlı yayın: önceki ve fark yazılır" 0 '^paket: toplam [0-9]+ bayt gzip \(önceki [0-9]+, fark \+0\), ilk açılış [0-9]+ \(önceki [0-9]+, fark \+0\)$' -- \
  env DW_PAKET_ONCEKI_DEPO="file://$R" bash "$d/paket-olc.sh" "$G/dist"
R=$(sahte "assets/yok.js" eksik)
t "sw-assets.json'daki JS yayında yok: ölçülemedi, çıkış 0" 0 '^paket: toplam [0-9]+ bayt gzip \(önceki: ölçülemedi\), ilk açılış [0-9]+$' -- \
  env DW_PAKET_ONCEKI_DEPO="file://$R" bash "$d/paket-olc.sh" "$G/dist"
t "gh-pages'e erişilemiyor: ölçülemedi, çıkış 0" 0 'önceki: ölçülemedi' -- \
  env DW_PAKET_ONCEKI_DEPO="file://$G/yok" bash "$d/paket-olc.sh" "$G/dist"
t "dal yok: ölçülemedi, çıkış 0" 0 'önceki: ölçülemedi' -- \
  env DW_PAKET_ONCEKI_DEPO="file://$R" DW_PAKET_ONCEKI_DAL=yok bash "$d/paket-olc.sh" "$G/dist"
t "derleme çıktısı yok: açık hata, çıkış 1" 1 'derleme çıktısı yok' -- \
  env DW_PAKET_ONCEKI_DEPO="file://$R" bash "$d/paket-olc.sh" "$G/dist-yok"
cp -r "$G/dist" "$G/dist2"; rm "$G/dist2/assets/dep-b.js"
t "bağlı JS derlemede yok: açık hata, çıkış 1" 1 'dep-b.js derleme çıktısında yok' -- \
  env DW_PAKET_ONCEKI_DEPO="file://$R" bash "$d/paket-olc.sh" "$G/dist2"

# KAPI günlüğü stdout+stderr birleşik tutar (inceleme #348 P2-5): ölçülemedi durumunda ilk "^paket: toplam " satırı boyut satırıdır,
# "^paket: " ile başlayan başka satır yoktur (gerekçe "paket-notu: …" önekiyle gelir)
b=$(env DW_PAKET_ONCEKI_DEPO="file://$G/yok" bash "$d/paket-olc.sh" "$G/dist" 2>&1); c=$?
ilk=$(printf '%s\n' "$b" | grep -m1 -E '^paket: toplam ' || true); say=$(printf '%s\n' "$b" | grep -cE '^paket: ' || true)
if [ "$c" = 0 ] && printf '%s' "$ilk" | grep -qE '^paket: toplam [0-9]+ bayt gzip \(önceki: ölçülemedi\), ilk açılış [0-9]+$' && [ "$say" = 1 ] \
   && printf '%s\n' "$b" | grep -qE '^paket-notu: önceki ölçülemedi: '; then echo "✓ birleşik çıktı: ilk 'paket: toplam' boyut satırı, başka 'paket: ' satırı yok"
else echo "✗ birleşik çıktı (çıkış $c, 'paket: ' satırı $say): $b"; h=1; fi

# ortak depoda .git/shallow oluşmaz (tam depo kopyası içinden koşulur; önceki = varsayılan origin)
git init -q -b main "$G/ortak" && git -C "$G/ortak" commit -q --allow-empty -m a && git -C "$G/ortak" remote add origin "file://$(sahte "" ortak)"
(cd "$G/ortak" && bash "$d/paket-olc.sh" "$G/dist" >/dev/null 2>&1)
if [ -e "$G/ortak/.git/shallow" ]; then echo "✗ ortak depoda .git/shallow oluştu"; h=1; else echo "✓ ortak depoda .git/shallow yok"; fi
exit $h
