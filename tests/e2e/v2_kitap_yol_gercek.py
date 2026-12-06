"""
K-5 gerçek paket yürüyüşü (kitap yolu bayrağı açık): gizli raftaki paketlerin her günü Yol → ünite ekranı → "Başla/Sürdür" →
ders → gün sonu → ünite ekranı yoluyla baştan sona oynanır (e2e derlemesindeki `data-cevap`).
  - her ekranda öğrenciye görünen metinde köşeli parantezli yapım notu (`[biçim:`, `[oyun:`) 0
  - kutulu her ekranda kırpım `data-durum="hazir"` ve görev çerçevesi (`kirpim-kutu`) görünür
  - gün sonunda "üç cümle" adaylarında bulmaca öğesi (→, _, tek harf dizisi) 0; gün sonu ünite ekranına döner, gün bitti işaretli
  - konsol hatası 0
  - görüntü: en çok 16 (açık ve koyu; K-12: ünite sonu dahil) `--out` klasörüne (gizli rafa konur; açık depoya değil)
  python3 tests/e2e/v2_kitap_yol_gercek.py --raf ../dw-medya [--out DIR] [--paket a1/u01,a2/u01,a2/u02] [--browser webkit]
"""
import os, re, sys, json, mimetypes
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard, raf_bagla, ERR, BROWSER
from v2_kitap_ortak import cevapla_basit

RAF_KOK = arg("--raf")
if not RAF_KOK:
    print("v2_kitap_yol_gercek: atlandı (--raf verilmedi; açık depoda kitap paketi yok)")
    sys.exit(0)
RAF_KOK = os.path.abspath(RAF_KOK)
PORT = int(os.environ.get("PORT", "4272"))
BASE = f"http://127.0.0.1:{PORT}/"
OUT = arg("--out", "/tmp/kitap_yol_gercek")
PAKETLER = arg("--paket", "a1/u01,a2/u01,a2/u02").split(",")
W, H = 430, 932
RAF = "https://raf.test"
TANIMA_YOK = "try { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; } catch (e) {}"
GUVENLI = "document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ':root{--safe-top:59px!important;--safe-bottom:34px!important}'; document.head.appendChild(s); });"
BAYRAK = "try { sessionStorage.setItem('e2e-kitap-yolu', '1'); } catch (e) {}"
mimetypes.add_type("image/webp", ".webp"); mimetypes.add_type("text/vtt", ".vtt")
CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization, Range", "Access-Control-Expose-Headers": "X-Raf, Content-Length"}
YOK = []
def raf(route):
    req = route.request
    if req.method == "OPTIONS": return route.fulfill(status=204, headers=CORS)
    yol = req.url[len(RAF) + 1:].split("?")[0]
    if yol == "saglik.txt": return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "text/plain"}, body="ok")
    tam = os.path.normpath(os.path.join(RAF_KOK, yol))
    if not tam.startswith(RAF_KOK + os.sep) or not os.path.isfile(tam):
        YOK.append(yol); return route.fulfill(status=404, headers={**CORS, "X-Raf": "1"}, body="")
    with open(tam, "rb") as f: govde = f.read()
    return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": mimetypes.guess_type(tam)[0] or "application/octet-stream"}, body=govde)

GORUNTU = {"n": 0}
def cek(pg, ad, tema):
    if GORUNTU["n"] >= 16: return
    pg.emulate_media(color_scheme=tema); pg.wait_for_timeout(450)
    os.makedirs(OUT, exist_ok=True)
    pg.screenshot(path=os.path.join(OUT, f"k12-{ad}-{'acik' if tema == 'light' else 'koyu'}.png")); GORUNTU["n"] += 1
    pg.emulate_media(color_scheme="light")

BULMACA = re.compile(r"[→_]")
ETIKET = re.compile(r"^(\w|\d{1,2})\s*[-–—:)]\s+")   # K-12: etiket ve başlık satırı ("A – … und …") üç cümle adayı olmaz
def tek_harf(c):
    p = [x for x in re.split(r"[\s,;/·\-–]+", c) if x]
    t = sum(1 for x in p if re.fullmatch(r"[^\W\d_]\.?", x))  # yalnız harf (uygulamanın ucAdayMi kuralı; sayı dizisi bulmaca değil)
    return t >= 3 and t * 2 >= len(p)

def paket_kos(p, yol, ilk):
    pk = json.load(open(os.path.join(RAF_KOK, yol, "paket.json"), encoding="utf-8"))
    sv, u = pk["seviye"], pk["unite"]
    adimlar = {a["id"]: a for b in pk["bolumler"] for a in b["adimlar"]}
    b, ctx = launch(p, viewport={"width": W, "height": H})
    for s in (TANIMA_YOK, GUVENLI, BAYRAK): ctx.add_init_script(s)
    pg = new_page(ctx)
    konsol = []
    pg.on("console", lambda m: konsol.append(m.text[:160]) if m.type == "error" else None)
    pg.route(f"{RAF}/**", raf)
    login_onboard(pg, PORT)
    check(raf_bagla(pg, BASE, RAF) == "bagli", f"{yol}: sahte raf bağlandı")
    d = {"ekran": 0, "yapim": [], "kutu": 0, "cerceveli": 0, "cercevesiz": [], "aday": 0, "bulmaca": [], "etiket": [], "gun": 0, "donus": [], "acilamayan": []}
    # Yol → ünite ekranı
    pg.goto(BASE + "#/yol"); pg.wait_for_selector("[data-test=kitap-harita]", timeout=30000)
    if pg.get_attribute("[data-test=kitap-harita]", "data-hat") != sv: pg.click(f"[data-test=hat-{sv}]"); pg.wait_for_selector(f"[data-test=kitap-harita][data-hat={sv}]")
    kart = pg.get_attribute(f"[data-test=unite-karti][data-unite='{u}']", "data-durum")
    check(kart in ("indir", "hazir"), f"{yol}: haritada kart paketli ({kart})")
    if ilk: cek(pg, f"yol-{sv.lower()}", "light" if sv == "A1" else "dark")
    pg.click(f"[data-test=unite-karti][data-unite='{u}'] .ky-dokun"); pg.wait_for_selector("[data-test=unite-ekrani]", timeout=30000)
    if ilk: cek(pg, f"unite-{sv.lower()}-u{u:02d}-baslamadi", "light")
    gunler = sorted(g["gun"] for g in pk["gunler"])
    for i, gun in enumerate(gunler):
        pg.wait_for_selector("[data-test=unite-eylem]", timeout=30000)
        hedef = pg.get_attribute("[data-test=unite-eylem]", "data-gun")
        if hedef != str(gun): d["acilamayan"].append(f"eylem {hedef} ≠ {gun}"); pg.goto(BASE + f"#/kitap/{sv}/{u}/gun/{gun}")
        else: pg.click("[data-test=unite-eylem]")
        n = 0
        while True:
            pg.wait_for_selector("[data-test=kitap-adim], [data-test=bolum-sonu], [data-test=kitap-hata]", timeout=30000)
            if pg.locator("[data-test=kitap-hata]").count(): d["acilamayan"].append(f"{gun}: {pg.inner_text('[data-test=kitap-hata]')[:60]}"); break
            if pg.locator("[data-test=bolum-sonu]").count(): break
            aid = pg.get_attribute("[data-test=kitap-adim]", "data-adim"); tur = pg.get_attribute("[data-test=kitap-adim]", "data-tur")
            a = adimlar.get(aid, {})
            d["ekran"] += 1; n += 1
            if a.get("kutu"):
                d["kutu"] += 1
                try:
                    pg.wait_for_selector("[data-test=kirpim][data-durum=hazir] [data-test=kirpim-kutu]", state="visible", timeout=10000); d["cerceveli"] += 1
                    if ilk and d["cerceveli"] == 3: cek(pg, f"kirpim-{sv.lower()}", "light")
                except Exception: d["cercevesiz"].append(f"{gun} {aid}")
            if re.search(r"\[(biçim|oyun)\s*:", pg.inner_text("[data-test=kitap-adim]"), re.I): d["yapim"].append(f"{gun} {aid}")
            e = pg.locator("[data-test=e2e-cevap]")
            if not e.count(): d["acilamayan"].append(f"{gun} {aid}: cevap verisi yok"); break
            cevapla_basit(pg, tur, json.loads(e.get_attribute("data-cevap")), int(e.get_attribute("data-basamak")))
            if tur not in ("bilgi", "konus", "partner"): pg.wait_for_selector("[data-test=geri-bildirim]", timeout=15000)
            if pg.locator("[data-test=devam]").count(): pg.click("[data-test=devam]")
        if not pg.locator("[data-test=bolum-sonu]").count(): continue
        d["gun"] += 1
        aday = pg.eval_on_selector_all("[data-test=uc-cumle] button", "(l) => l.map((e) => e.innerText)")
        d["aday"] += len(aday); d["bulmaca"] += [x for x in aday if BULMACA.search(x) or tek_harf(x)]; d["etiket"] += [x for x in aday if ETIKET.match(x.strip())]
        if ilk and i == 1: cek(pg, f"gun-sonu-{sv.lower()}", "dark")
        pg.click("[data-test=bolum-bitir]")
        pg.wait_for_selector("[data-test=unite-ekrani], [data-test=unite-sonu]", state="attached", timeout=30000)
        if pg.locator("[data-test=unite-sonu]").count():
            if ilk: pg.wait_for_timeout(1600); cek(pg, f"unite-sonu-{sv.lower()}", "light"); cek(pg, f"unite-sonu-{sv.lower()}", "dark")
            # K-12: ünite sonunun ana eylemi "Sıradaki ünite" (sıradaki ünitenin ekranı); son ünitede Yol
            pg.click("[data-test=unite-devam]"); pg.wait_for_selector("[data-test=kitap-harita], [data-test=unite-ekrani], [data-test=unite-bos]", timeout=30000)
            pg.goto(BASE + f"#/kitap/{sv}/{u}"); pg.wait_for_selector("[data-test=unite-ekrani]", timeout=30000)
        satir = pg.get_attribute(f"[data-test=gun-satiri][data-gun='{gun}']", "data-bitti")
        if satir != "1": d["donus"].append(f"{gun}: gün satırı bitti değil ({satir})")
    evre = pg.get_attribute("[data-test=unite-ekrani]", "data-evre")
    if ilk: cek(pg, f"unite-{sv.lower()}-u{u:02d}-bitti", "dark")
    if ilk:
        pg.goto(BASE + "#/today"); pg.wait_for_selector("[data-test=bugun-dersi], [data-test=bugun-bos]", timeout=30000); cek(pg, "bugun", "light")
        pg.goto(BASE + "#/ben"); pg.wait_for_selector("[data-test=ben]", timeout=30000); pg.wait_for_timeout(800); cek(pg, f"ben-{sv.lower()}", "dark")
    b.close()
    return pk, d, konsol, evre

def main():
    serve(PORT)
    toplam = {"ekran": 0, "kutu": 0, "cerceveli": 0, "gun": 0, "yapim": 0, "bulmaca": 0}
    with sync_playwright() as p:
        for i, yol in enumerate(PAKETLER):
            pk, d, konsol, evre = paket_kos(p, yol, ilk=i < 2)
            ad = f"{yol} ({BROWSER})"
            print(f"\n== {ad}: {d['ekran']} ekran, {d['gun']} gün, kutulu {d['kutu']} (çerçeveli {d['cerceveli']}), üç cümle adayı {d['aday']}")
            check(d["gun"] == len(pk["gunler"]) and not d["acilamayan"], f"{ad}: {d['gun']}/{len(pk['gunler'])} gün Yol → ünite → gün → gün sonu → ünite ekranı" + ("" if not d["acilamayan"] else f": {d['acilamayan'][:4]}"))
            check(not d["donus"], f"{ad}: her gün sonunda ünite ekranında gün bitti işaretli" + ("" if not d["donus"] else f": {d['donus'][:4]}"))
            check(evre == "bitti", f"{ad}: son günden sonra ünite 'bitti' ({evre})")
            check(not d["yapim"], f"{ad}: yapım notu görünen ekran 0 ({d['ekran']} ekran)" + ("" if not d["yapim"] else f": {d['yapim'][:5]}"))
            check(not d["cercevesiz"], f"{ad}: kutulu {d['kutu']} ekranın {d['cerceveli']}'inde çerçeve çizili" + ("" if not d["cercevesiz"] else f"; çizilmeyen: {d['cercevesiz'][:5]}"))
            check(not d["bulmaca"], f"{ad}: üç cümle adaylarında bulmaca öğesi 0 ({d['aday']} aday)" + ("" if not d["bulmaca"] else f": {d['bulmaca'][:5]}"))
            check(not d["etiket"], f"{ad}: üç cümle adaylarında etiket satırı 0 ({d['aday']} aday)" + ("" if not d["etiket"] else f": {d['etiket'][:5]}"))
            check(not konsol, f"{ad}: konsol hatası 0" + ("" if not konsol else f": {sorted(set(konsol))[:4]}"))
            for k in ("ekran", "kutu", "cerceveli", "gun"): toplam[k] += d[k]
            toplam["yapim"] += len(d["yapim"]); toplam["bulmaca"] += len(d["bulmaca"])
    print(f"\n  toplam: {toplam} · görüntü {GORUNTU['n']} ({OUT}) · rafta bulunamayan: {sorted(set(YOK))[:6]}")

main()
finish()
