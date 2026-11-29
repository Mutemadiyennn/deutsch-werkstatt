#!/usr/bin/env bash
# Paket boyutu raporu (D-130: boyut bütçeleri rapor düzeyindedir, engel değildir).
#   bash scripts/paket-olc.sh [web/dist]
# Derleme çıktısının JS'ini gzip -9 ile ölçer ve tek satır yazar:
#   paket: toplam X bayt gzip (önceki Y, fark ±N), ilk açılış Z (önceki Y2, fark ±N2)
# "önceki" = yayındaki v2 (gh-pages/v2, sw-assets.json'daki JS dosyaları). Ölçülemezse (ağ yok, dal yok, yayın ağacı tutarsız)
#   paket: toplam X bayt gzip (önceki: ölçülemedi), ilk açılış Z
# ve gerekçe stderr'e "paket-notu: önceki ölçülemedi: …" diye yazılır (öneki "paket: " değil: KAPI günlüğü stdout+stderr birleşik,
# kapi.sh yalnız "^paket: toplam " satırını alır; inceleme #348 P2-5); çıkış yine 0 (inceleme #348 P1-1: "önceki" hiçbir zaman KAPI'yı düşürmez).
# gzip -9n: dosya adı ve zaman damgası başlığa girmez (yerel dosya ile git show akışı aynı ölçülür).
# İlk açılış = index.html'in bağladığı JS (giriş parçası + modulepreload; D-126 md. 1). Toplam = bütün JS parçaları.
# Boyut yüzünden hiçbir zaman düşmez. Yalnız derleme çıktısı ölçülemezse (dizin/index.html yok, JS yok, bağlı JS dosyası yok) 1 ile
# çıkar: bu gerçek bir derleme hatasıdır, gizlenmez.
# "önceki" ortak depoya dokunmadan ayrı geçici bir depoya sığ + blobsuz getirilir (.git/shallow ortak depoda oluşmaz; P2 öneri 4).
# Kaynak: DW_PAKET_ONCEKI_DEPO (sınama için sahte depo yolu/URL'si; varsayılan origin'in adresi), dal DW_PAKET_ONCEKI_DAL (gh-pages).
set -euo pipefail
D="${1:-web/dist}"
hata() { echo "::error::paket ölçümü: $*" >&2; echo "paket ölçümü: $*"; exit 1; }
[ -d "$D" ] || hata "$D yok (derleme çıktısı yok)"
[ -f "$D/index.html" ] || hata "$D/index.html yok"
compgen -G "$D/assets/*.js" >/dev/null || hata "$D/assets/ altında JS yok"

ilk_liste() { grep -oE '(src|href)="\./assets/[^"]+\.js"' | sed -E 's/^[a-z]+="\.\///; s/"$//' | sort -u || true; }

I=0; for f in $(ilk_liste <"$D/index.html"); do
  [ -f "$D/$f" ] || hata "index.html'in bağladığı $f derleme çıktısında yok"
  I=$((I + $(gzip -9nc "$D/$f" | wc -c)))
done
T=0; for f in "$D"/assets/*.js; do T=$((T + $(gzip -9nc "$f" | wc -c))); done
[ "$I" -gt 0 ] || hata "ilk açılış JS listesi index.html'den okunamadı"

# önceki: hiçbir hata dışarı sızmaz; her adım denetlenir, ilk sorunda gerekçe yazılır ve "ölçülemedi" olur
OI=""; OT=""; NEDEN=""
GD=$(mktemp -d); trap 'rm -rf "$GD"' EXIT
onceki() {
  local depo dal ref sw ix f n
  depo="${DW_PAKET_ONCEKI_DEPO:-$(git remote get-url origin 2>/dev/null || true)}"
  dal="${DW_PAKET_ONCEKI_DAL:-gh-pages}"
  [ -n "$depo" ] || { NEDEN="origin adresi yok"; return 1; }
  git init -q "$GD" 2>/dev/null || { NEDEN="geçici depo kurulamadı"; return 1; }
  git -C "$GD" remote add origin "$depo"
  git -C "$GD" config remote.origin.promisor true
  git -C "$GD" config remote.origin.partialclonefilter blob:none
  git -C "$GD" fetch -q --depth=1 --filter=blob:none origin "$dal" 2>/dev/null || { NEDEN="$dal getirilemedi"; return 1; }
  ref=$(git -C "$GD" rev-parse -q --verify FETCH_HEAD 2>/dev/null) || { NEDEN="$dal okunamadı"; return 1; }
  sw=$(git -C "$GD" show "$ref:v2/sw-assets.json" 2>/dev/null) || { NEDEN="v2/sw-assets.json yok"; return 1; }
  ix=$(git -C "$GD" show "$ref:v2/index.html" 2>/dev/null) || { NEDEN="v2/index.html yok"; return 1; }
  OT=0; for f in $(printf %s "$sw" | grep -oE '"assets/[^"]+\.js"' | tr -d '"' || true); do
    git -C "$GD" cat-file -e "$ref:v2/$f" 2>/dev/null || { NEDEN="v2/$f yayında yok"; return 1; }
    n=$(git -C "$GD" show "$ref:v2/$f" 2>/dev/null | gzip -9nc | wc -c) || { NEDEN="v2/$f okunamadı"; return 1; }
    OT=$((OT + n))
  done
  OI=0; for f in $(printf %s "$ix" | ilk_liste); do
    git -C "$GD" cat-file -e "$ref:v2/$f" 2>/dev/null || { NEDEN="v2/$f yayında yok"; return 1; }
    n=$(git -C "$GD" show "$ref:v2/$f" 2>/dev/null | gzip -9nc | wc -c) || { NEDEN="v2/$f okunamadı"; return 1; }
    OI=$((OI + n))
  done
  [ "$OT" -gt 0 ] || { NEDEN="sw-assets.json JS listelemiyor"; return 1; }
}
if ! onceki; then OI=""; OT=""; echo "paket-notu: önceki ölçülemedi: ${NEDEN:-bilinmeyen neden}" >&2; fi

fark() { local d=$(($1 - $2)); [ "$d" -ge 0 ] && echo "+$d" || echo "$d"; }
if [ -n "$OT" ]; then
  SATIR="paket: toplam $T bayt gzip (önceki $OT, fark $(fark "$T" "$OT")), ilk açılış $I (önceki $OI, fark $(fark "$I" "$OI"))"
else
  SATIR="paket: toplam $T bayt gzip (önceki: ölçülemedi), ilk açılış $I"
fi
echo "$SATIR"
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then echo "$SATIR" >>"$GITHUB_STEP_SUMMARY" || true; fi
exit 0
