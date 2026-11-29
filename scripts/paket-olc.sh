#!/usr/bin/env bash
# Paket boyutu raporu (D-130: boyut bütçeleri rapor düzeyindedir, engel değildir).
#   bash scripts/paket-olc.sh [web/dist]
# Derleme çıktısının JS'ini gzip -9 ile ölçer ve tek satır yazar:
#   paket: toplam X bayt gzip (önceki Y, fark ±N), ilk açılış Z (önceki Y2, fark ±N2)
# "önceki" = yayındaki v2 (gh-pages/v2, sw-assets.json'daki JS dosyaları); okunamazsa "bilinmiyor".
# İlk açılış = index.html'in bağladığı JS (giriş parçası + modulepreload; D-126 md. 1). Toplam = bütün JS parçaları.
# Boyut yüzünden hiçbir zaman düşmez; yalnız ölçülemezse (index.html yok, JS bağlantısı yok) 1 ile çıkar.
set -euo pipefail
D="${1:-web/dist}"
[ -f "$D/index.html" ] || { echo "paket ölçümü: $D/index.html yok"; exit 1; }

ilk_liste() { grep -oE '(src|href)="\./assets/[^"]+\.js"' | sed -E 's/^[a-z]+="\.\///; s/"$//' | sort -u; }

I=0; for f in $(ilk_liste <"$D/index.html"); do I=$((I + $(gzip -9c "$D/$f" | wc -c))); done
T=0; for f in "$D"/assets/*.js; do T=$((T + $(gzip -9c "$f" | wc -c))); done
[ "$I" -gt 0 ] || { echo "paket ölçümü: ilk açılış JS listesi index.html'den okunamadı"; exit 1; }

# önceki: yayındaki v2 (ağ yoksa ya da dal yoksa bilinmiyor; ölçüm yine yazılır)
OI=""; OT=""
if REF=$(git fetch -q --depth=1 origin gh-pages 2>/dev/null && git rev-parse -q --verify FETCH_HEAD 2>/dev/null); then
  if SW=$(git show "$REF:v2/sw-assets.json" 2>/dev/null) && IX=$(git show "$REF:v2/index.html" 2>/dev/null); then
    OT=0; for f in $(printf %s "$SW" | grep -oE '"assets/[^"]+\.js"' | tr -d '"'); do OT=$((OT + $(git show "$REF:v2/$f" | gzip -9c | wc -c))); done
    OI=0; for f in $(printf %s "$IX" | ilk_liste); do OI=$((OI + $(git show "$REF:v2/$f" | gzip -9c | wc -c))); done
    [ "$OT" -gt 0 ] || { OI=""; OT=""; }
  fi
fi
fark() { local d=$(($1 - $2)); [ "$d" -ge 0 ] && echo "+$d" || echo "$d"; }
if [ -n "$OT" ]; then
  SATIR="paket: toplam $T bayt gzip (önceki $OT, fark $(fark "$T" "$OT")), ilk açılış $I (önceki $OI, fark $(fark "$I" "$OI"))"
else
  SATIR="paket: toplam $T bayt gzip (önceki bilinmiyor), ilk açılış $I"
fi
echo "$SATIR"
[ -n "${GITHUB_STEP_SUMMARY:-}" ] && echo "$SATIR" >>"$GITHUB_STEP_SUMMARY"
exit 0
