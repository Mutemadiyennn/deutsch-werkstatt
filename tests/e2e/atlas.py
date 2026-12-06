"""
K-17 ekran atlası (test aracı; uygulama kodu değişmez). Kitap yolu bayrağı açık, sahte giriş ve sahte sunucu, gerçek paketler yerel
raf kopyasından. Her rotayı ve kurulabilen durumları 430×932'de çeker, ailelere göre birleşik tabakalara dizer (tabaka başına ≤12),
ekran başına konsol hatasını, sekme çubuğunu ve geri/kapat düğmesini kaydeder; sekmelerden dokunuşla erişimi `a[href]` taramasıyla ölçer.
  python3 tests/e2e/atlas.py --raf ../dw-medya --out /tmp/atlas [--browser webkit]
Çıktı: <out>/ham/*.png (tekil), <out>/NN-<aile>.png (tabaka), <out>/atlas.json (ekran ve durum dökümü).
"""
import os, re, sys, json, mimetypes
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, arg, login_onboard, raf_bagla, ERR, BROWSER

RAF_KOK = arg("--raf")
if not RAF_KOK: print("atlas: --raf gerekli"); sys.exit(0)
RAF_KOK = os.path.abspath(RAF_KOK)
PORT = int(os.environ.get("PORT", "4281")); BASE = f"http://127.0.0.1:{PORT}/"
OUT = os.path.abspath(arg("--out", "/tmp/atlas")); HAM = os.path.join(OUT, "ham"); os.makedirs(HAM, exist_ok=True)
W, H = 430, 932
RAF = "https://raf.test"
BAYRAK = "try { sessionStorage.setItem('e2e-kitap-yolu', '1'); } catch (e) {}"
GUVENLI = "document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ':root{--safe-top:59px!important;--safe-bottom:34px!important}'; document.head.appendChild(s); });"
TANIMA_YOK = "try { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; } catch (e) {}"
MIK_RED = "try { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('izin yok', 'NotAllowedError')); } catch (e) {}"
mimetypes.add_type("image/webp", ".webp"); mimetypes.add_type("text/vtt", ".vtt")
CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization, Range", "Access-Control-Expose-Headers": "X-Raf, Content-Length"}

def raf(route):
    req = route.request
    if req.method == "OPTIONS": return route.fulfill(status=204, headers=CORS)
    yol = req.url[len(RAF) + 1:].split("?")[0]
    if yol == "saglik.txt": return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "text/plain"}, body="ok")
    tam = os.path.normpath(os.path.join(RAF_KOK, yol))
    if not tam.startswith(RAF_KOK + os.sep) or not os.path.isfile(tam): return route.fulfill(status=404, headers={**CORS, "X-Raf": "1"}, body="")
    with open(tam, "rb") as f: govde = f.read()
    return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": mimetypes.guess_type(tam)[0] or "application/octet-stream"}, body=govde)

# hedef numaraları (HEDEF.md): ekran ailesi → hedef
HEDEF = {"today": "7", "yol": "8", "kitap-unite": "9", "koy": "10", "mekan": "11", "garden": "12", "ben": "13", "ayarlar": "14",
         "kitap-ders": "1–6, 16–17", "prova": "18"}
# aile: (ad, rota şablonu deseni)
AILELER = [("ana", r"^#/(today|yol|koy|ben)$"), ("kitap", r"^#/kitap/"), ("koy", r"^#/(koy/|learn/|scenario|call/|sozluk|kalip|harita|ders/|m1/)"),
           ("ben", r"^#/(ben/|profile|ses$)"), ("eski-gun", r"^#/(akis|garden|rehber|prova|okuma|gorevler|odak)"),
           ("sinav", r"^#/(hafta|sinav|seviye|assess)"), ("durum", r"^(durum|giris|onboarding|#/onboarding|#/__)")]
def aile_bul(h):
    for a, d in AILELER:
        if re.search(d, h): return a
    return "diger"
def hedef_no(h):
    if h == "#/today": return HEDEF["today"]
    if h == "#/yol": return HEDEF["yol"]
    if h == "#/koy": return HEDEF["koy"]
    if h == "#/ben": return HEDEF["ben"]
    if h.startswith("#/koy/"): return HEDEF["mekan"]
    if h.startswith("#/garden"): return HEDEF["garden"]
    if h.startswith("#/ben/ayarlar"): return HEDEF["ayarlar"]
    if re.match(r"^#/kitap/[^/]+/\d+$", h): return HEDEF["kitap-unite"]
    if h.startswith("#/kitap/"): return HEDEF["kitap-ders"]
    if h.startswith("#/prova"): return HEDEF["prova"]
    return ""
def sablon(h):
    return re.sub(r"/(\d+|[a-z]\d*|[A-Z]\d|m1:[^/]+|[a-z]+[-_:.][^/]*)(?=/|$)", "/<x>", h)

KAYIT = []  # her çekim: {ad, adres, aile, hedef, durum, tabs, geri, hata, linkler}
SAYAC = {"n": 0}
OLCUM = """() => {
  const gor = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const tabs = !!document.querySelector('.tabbar') && gor(document.querySelector('.tabbar'));
  const geri = [...document.querySelectorAll('a,button')].filter(gor).some((e) => /geri|kapat|dön|çık|bitir|vazgeç/i.test((e.getAttribute('aria-label') || '') + ' ' + (e.innerText || '').slice(0, 24)) || /^[←‹✕×]/.test((e.innerText || '').trim()));
  const linkler = [...new Set([...document.querySelectorAll('a[href^="#/"]')].map((a) => a.getAttribute('href')))];
  const metin = (document.querySelector('main') || document.body).innerText.slice(0, 1500);
  const sw = document.documentElement.scrollWidth, sh = document.documentElement.scrollHeight;
  const hata = !!document.querySelector('[data-test=hata-siniri], .error-boundary, [data-test=kitap-hata]');
  return { tabs, geri, linkler, metin, tasma: sw > innerWidth, uzun: sh > innerHeight * 1.05, hata };
}"""

def cek(pg, ad, adres, durum="normal", konsol=None, tema=None, tam=False):
    if tema: pg.emulate_media(color_scheme=tema)
    pg.wait_for_timeout(900)
    SAYAC["n"] += 1
    dosya = f"{SAYAC['n']:03d}-{re.sub(r'[^A-Za-z0-9]+', '-', ad).strip('-')[:60]}.png"
    try: pg.screenshot(path=os.path.join(HAM, dosya), full_page=tam, timeout=15000)
    except Exception as e: dosya = None; print("   çekilemedi", ad, str(e)[:80])
    try: o = pg.evaluate(OLCUM)
    except Exception: o = {"tabs": None, "geri": None, "linkler": [], "metin": "", "tasma": None, "uzun": None, "hata": None}
    k = {"ad": ad, "adres": adres, "aile": aile_bul(adres), "hedef": hedef_no(adres) if durum == "normal" else "", "durum": durum, "dosya": dosya,
         "konsol": list(konsol or []), "hash": pg.evaluate("location.hash"), **o}
    KAYIT.append(k)
    if konsol is not None: konsol.clear()
    if tema: pg.emulate_media(color_scheme="light")
    print(f" {SAYAC['n']:3d} {durum:10s} {adres:40s} tabs={o.get('tabs')} geri={o.get('geri')} konsol={len(k['konsol'])}")
    return k

def oturum(p, viewport=None, scheme="light", raf_bagli=True, ek=(), ai=None):
    b, ctx = launch(p, color_scheme=scheme, viewport=viewport or {"width": W, "height": H})
    for s in (BAYRAK, GUVENLI, TANIMA_YOK, *ek): ctx.add_init_script(s)
    pg = new_page(ctx, ai)
    konsol = []
    pg.on("console", lambda m: konsol.append(m.text[:200]) if m.type == "error" else None)
    pg.route(f"{RAF}/**", raf)
    login_onboard(pg, PORT)
    if raf_bagli: raf_bagla(pg, BASE, RAF)
    konsol.clear()
    return b, ctx, pg, konsol

def git(pg, h, bekle=1800):
    pg.goto(BASE + h); pg.wait_for_timeout(bekle)

SEED = ["#/today", "#/yol", "#/koy", "#/ben",
        "#/kitap/A2/1", "#/kitap/A1/1", "#/kitap/A2/1/gun/57", "#/kitap/A1/1/gun/201", "#/kitap/ornek/1/A",
        "#/koy/bahce", "#/koy/sinema", "#/koy/radyo", "#/koy/kutuphane", "#/koy/pazar", "#/learn/arzt", "#/sozluk", "#/harita", "#/kalip",
        "#/ben/ayarlar", "#/ben/ayarlar/raf", "#/ben/duzen", "#/ben/hakkimda", "#/ben/kurs", "#/ses",
        "#/garden", "#/garden/1", "#/akis/1", "#/m1/1", "#/m1/1/m1:01:a1", "#/rehber/1", "#/prova/1", "#/okuma/1", "#/gorevler", "#/odak",
        "#/hafta/1", "#/hafta/1/sonuc", "#/hafta/1/tekrar/1,2", "#/sinav/8", "#/seviye", "#/seviye/rapor", "#/seviye/plan", "#/seviye/tekrar/1,2",
        "#/assess", "#/assess/result", "#/call/x", "#/scenario/x", "#/ders/x", "#/__crash"]

def main():
    serve(PORT)
    with sync_playwright() as p:
        # 0) giriş ve kurulum (oturumsuz)
        b, ctx = launch(p, viewport={"width": W, "height": H})
        for s in (BAYRAK, GUVENLI): ctx.add_init_script(s)
        pg = new_page(ctx); konsol = []; pg.on("console", lambda m: konsol.append(m.text[:200]) if m.type == "error" else None)
        pg.goto(BASE); pg.wait_for_selector("text=Almancayı gerçek hayat için öğren"); cek(pg, "giris", "giris", "giris", konsol)
        pg.click("summary"); cek(pg, "giris-eposta", "giris", "giris", konsol)
        pg.fill("#em", "test@example.com"); pg.fill("#pw", "e2e-pass"); pg.click("button[type=submit]")
        pg.wait_for_selector("text=Hoş geldin"); cek(pg, "kurulum-1-hosgeldin", "onboarding", "kurulum", konsol)
        pg.click("text=Başlayalım"); pg.wait_for_selector("[data-test=ad-tekrar], [data-struggle]"); cek(pg, "kurulum-2-ad", "onboarding", "kurulum", konsol)
        if pg.locator("[data-test=ad-gec]").count(): pg.click("[data-test=ad-gec]")
        cek(pg, "kurulum-3-zorluk", "onboarding", "kurulum", konsol)
        pg.click("[data-struggle=phone]"); pg.click("text=Devam"); pg.wait_for_selector("text=Öncelik sırası"); cek(pg, "kurulum-4-oncelik", "onboarding", "kurulum", konsol)
        pg.click("text=Devam"); cek(pg, "kurulum-5", "onboarding", "kurulum", konsol)
        pg.click("text=Devam"); pg.wait_for_timeout(800); cek(pg, "kurulum-6-tespit-secimi", "onboarding", "kurulum", konsol)
        if pg.locator("[data-test=start-tespit]").count():
            pg.click("[data-test=start-tespit]"); pg.wait_for_selector("[data-test=tespit-giris]", timeout=20000); cek(pg, "kurulum-7-tespit-giris", "onboarding", "kurulum", konsol)
            pg.click("[data-test=tespit-bastan]"); pg.wait_for_timeout(2500); cek(pg, "ilk-acilis-bugun", "#/today", "ilk-acilis", konsol)
        # raf yok: kitap yolu raf bağlanmadan
        for h in ("#/today", "#/yol", "#/kitap/A2/1", "#/kitap/A2/1/gun/57"): git(pg, h); cek(pg, "raf-yok " + h, h, "raf-yok", konsol)
        b.close()

        # 1) bütün rotalar, raf bağlı, açık tema; erişim için bağlantı taraması
        b, ctx, pg, konsol = oturum(p)
        gorulen = set()
        for h in SEED:
            git(pg, h); cek(pg, h, h, "normal", konsol); gorulen.add(sablon(h))
        # sekmelerden ve görülen ekranlardan çıkan bağlantılar (şablon başına bir örnek)
        kuyruk = [l for k in list(KAYIT) if k["durum"] == "normal" for l in (k["linkler"] or [])]
        for h in kuyruk:
            s = sablon(h)
            if s in gorulen or len(gorulen) > 90: continue
            gorulen.add(s); git(pg, h); cek(pg, "bağlantı " + h, h, "normal", konsol)
        # kitap dersi: gerçek paketin ilk günü, ilk 10 adım (cevap e2e verisinden)
        try:
            from v2_kitap_ortak import cevapla_basit
            git(pg, "#/kitap/A2/1/gun/57", 2500)
            for i in range(10):
                pg.wait_for_selector("[data-test=kitap-adim], [data-test=bolum-sonu], [data-test=kitap-hata]", timeout=20000)
                if not pg.locator("[data-test=kitap-adim]").count(): cek(pg, "kitap gün sonu", "#/kitap/A2/1/gun/57", "normal", konsol); break
                tur = pg.get_attribute("[data-test=kitap-adim]", "data-tur"); cek(pg, f"kitap adım {i+1} {tur}", "#/kitap/A2/1/gun/57", "normal", konsol)
                e = pg.locator("[data-test=e2e-cevap]")
                if not e.count(): break
                cevapla_basit(pg, tur, json.loads(e.get_attribute("data-cevap")), int(e.get_attribute("data-basamak")))
                if tur not in ("bilgi", "konus", "partner"):
                    pg.wait_for_selector("[data-test=geri-bildirim]", timeout=15000)
                    if i < 3: cek(pg, f"kitap geri bildirim {i+1} {tur}", "#/kitap/A2/1/gun/57", "normal", konsol)
                if pg.locator("[data-test=devam]").count(): pg.click("[data-test=devam]")
        except Exception as ex: print("   kitap yürüyüşü durdu:", str(ex)[:120])
        # koyu tema: ana ve kitap aileleri
        for h in ("#/today", "#/yol", "#/koy", "#/ben", "#/kitap/A2/1", "#/kitap/A2/1/gun/57", "#/ben/ayarlar", "#/garden"):
            git(pg, h); cek(pg, "koyu " + h, h, "koyu", konsol, tema="dark")
        # uzun metin: ayarlar ve Bugün tam sayfa
        for h in ("#/ben/ayarlar", "#/today", "#/ben", "#/kitap/A2/1"): git(pg, h); cek(pg, "tam sayfa " + h, h, "uzun", konsol, tam=True)
        # yazma alanında klavye: odak (sanal klavye çizilmez; yalnız odak durumu)
        git(pg, "#/kitap/A2/1/gun/57", 2500)
        try:
            pg.locator("textarea, input[type=text]").first.focus(timeout=2000); cek(pg, "odak yazma alanı", "#/kitap/A2/1/gun/57", "klavye", konsol)
        except Exception: pass
        # çevrimdışı
        ctx.set_offline(True)
        for h in ("#/today", "#/yol", "#/kitap/A2/2", "#/kitap/A2/1/gun/57", "#/koy", "#/ben/ayarlar/raf"):
            try: git(pg, h)
            except Exception: pass
            cek(pg, "çevrimdışı " + h, h, "cevrimdisi", konsol)
        ctx.set_offline(False)
        # sunucu yok (yapay zekâ ve sağlık yoklaması düşer)
        pg.unroute("https://api.e2e.test/**"); pg.route("https://api.e2e.test/**", lambda r: r.abort())
        for h in ("#/today", "#/kitap/A2/1/gun/57", "#/ders/x", "#/call/x"): git(pg, h, 2500); cek(pg, "sunucu yok " + h, h, "sunucu-yok", konsol)
        b.close()

        # 2) yapay zekâ payı doldu (429) ve 12 sn bekleme
        def ai429(task, v): return (429, {"error": "quota"})
        b, ctx, pg, konsol = oturum(p, ai=ai429)
        for h in ("#/kitap/A2/1/gun/57", "#/ben/hakkimda"): git(pg, h, 2500); cek(pg, "pay doldu " + h, h, "ai-429", konsol)
        b.close()
        # 3) izin reddi: mikrofon
        b, ctx, pg, konsol = oturum(p, ek=(MIK_RED,))
        for h in ("#/prova/1", "#/kitap/A2/1/gun/57", "#/ses"): git(pg, h, 2500); cek(pg, "mikrofon reddi " + h, h, "izin-reddi", konsol)
        b.close()
        # 4) en küçük ekran ve yatay
        for vp, d in (({"width": 375, "height": 667}, "375x667"), ({"width": 932, "height": 430}, "yatay")):
            b, ctx, pg, konsol = oturum(p, viewport=vp)
            for h in ("#/today", "#/yol", "#/koy", "#/ben", "#/kitap/A2/1", "#/kitap/A2/1/gun/57", "#/ben/ayarlar"):
                git(pg, h); cek(pg, f"{d} {h}", h, d, konsol)
            b.close()
    with open(os.path.join(OUT, "atlas.json"), "w", encoding="utf-8") as f: json.dump(KAYIT, f, ensure_ascii=False, indent=1)
    tabaka()
    print(f"\natlas: {len(KAYIT)} çekim · sayfa hatası {len(ERR)}")

def tabaka():
    from PIL import Image, ImageDraw, ImageFont
    try: font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18); kucuk = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 14)
    except Exception: font = kucuk = ImageFont.load_default()
    gruplar = {}
    for k in KAYIT:
        if not k["dosya"]: continue
        anahtar = k["aile"] if k["durum"] in ("normal", "giris", "kurulum", "ilk-acilis") else "durum-" + k["durum"]
        gruplar.setdefault(anahtar, []).append(k)
    n = 0; TW, TH = 300, 650
    for ad, liste in gruplar.items():
        for i in range(0, len(liste), 12):
            parca = liste[i:i + 12]; n += 1
            sut = min(6, len(parca)); sat = (len(parca) + 5) // 6
            img = Image.new("RGB", (sut * (TW + 16) + 16, sat * (TH + 86) + 16), (236, 238, 242)); dr = ImageDraw.Draw(img)
            for j, k in enumerate(parca):
                x = 16 + (j % 6) * (TW + 16); y = 16 + (j // 6) * (TH + 86)
                im = Image.open(os.path.join(HAM, k["dosya"])).convert("RGB"); im.thumbnail((TW, TH)); img.paste(im, (x, y + 60))
                dr.text((x, y), k["adres"][:30], fill=(20, 20, 30), font=font)
                alt = f"{k['durum']}" + (f" · hedef {k['hedef']}" if k["hedef"] else "") + (f" · konsol {len(k['konsol'])}" if k["konsol"] else "") + ("" if k["geri"] or k["tabs"] else " · çıkış?")
                dr.text((x, y + 24), alt[:40], fill=(180, 40, 40) if (k["konsol"] or not (k["geri"] or k["tabs"])) else (70, 70, 90), font=kucuk)
            img.save(os.path.join(OUT, f"{n:02d}-{ad}.png"))
    print("tabaka:", n)

main()
