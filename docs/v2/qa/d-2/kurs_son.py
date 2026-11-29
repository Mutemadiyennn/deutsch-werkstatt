"""D-2b: kurs kipinin kenarları. Ünite 2'nin 64.–70. günleri bitmiş taze öğrenci (A1'de 0 gün): Bugün A1'e dönüyor mu, "Kurs yok"a dönüş,
Kursum'da "Üniteyi şimdi aç" ilk ekranda mı. Gün kilidi açık, akış "hepsi".  python3 kurs_son.py --port 4630 --out /tmp/d2b/kson"""
import sys, os, json
E2E = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "..", "tests", "e2e"))
os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", "/opt/pw-browsers")
sys.argv += ["--browser", "chromium", "--device", "iPhone 15"]
sys.path.insert(0, E2E); os.chdir(E2E)
import common
from common import serve, launch, new_page
from ogrenci_devam import gun_dosyasi, adimlar, _iso, YAZ, KART_URET
from playwright.sync_api import sync_playwright
from datetime import datetime, timedelta, timezone
def arg(n, d=None): return sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
PORT = int(arg("--port", 4630)); OUT = arg("--out", "/tmp/d2b/kson"); os.makedirs(OUT, exist_ok=True)
R = {}
def sot(pg, ad, full=False): pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(OUT, ad + ".png"), full_page=full)
def bitir(pg, bas, son):
    simdi = datetime.now(timezone.utc); meta = []
    for g in range(bas, son + 1):
        ts = _iso((simdi - timedelta(days=son + 1 - g)))
        for tur, kid in adimlar(gun_dosyasi(g)):
            if tur == "bahce": meta.append({"key": f"m1:bahce:{kid}", "value": ts})
            elif tur == "ders": meta.append({"key": f"ders:{kid}", "value": {"s": 0, "k": 0, "dogru": 0, "toplam": 0, "bitti": ts, "ilkBitti": ts}})
            elif tur == "medya": meta.append({"key": f"m1:medya:{kid}", "value": {"b": 0, "s": 0, "k": 0, "dogru": 10, "toplam": 10, "bitti": True, "ilkBitti": True, "eylem": True}})
            else: meta.append({"key": f"m1:{tur}:{kid}", "value": {"bitti": ts, "ilkBitti": ts}})
        meta.append({"key": f"m1:gun:{g}", "value": ts})
    pg.evaluate(YAZ, ["meta", meta])
srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
with sync_playwright() as p:
    b, ctx = launch(p)
    ctx.add_init_script("try { sessionStorage.setItem('e2e-akis-gunler', '\"hepsi\"'); sessionStorage.setItem('e2e-gun-kilidi', 'acik'); } catch (e) {}")
    pg = new_page(ctx); common.login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
    pg.goto(base + "#/ben/kurs"); pg.wait_for_selector("[data-test=kursum] [data-test=kurs-kural]")
    pg.click("[data-test=kurs-unite][data-unite='2']"); pg.wait_for_timeout(300)
    # "Üniteyi şimdi aç" ilk ekranda mı, sekme çubuğunun altında mı
    g = pg.evaluate("""() => { const a = document.querySelector('[data-test=kurs-ac]').getBoundingClientRect(); const n = document.querySelector('nav, .tabbar, [role=tablist]');
      const nb = n ? n.getBoundingClientRect() : null; return { top: a.top, bottom: a.bottom, ih: innerHeight, nav_top: nb ? nb.top : null, sh: document.documentElement.scrollHeight }; }""")
    R["kurs_ac_konum"] = g; sot(pg, "kursum-unite-secili-ilk-ekran")
    pg.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)"); sot(pg, "kursum-asagi-kaydirilmis")
    g2 = pg.evaluate("""() => { const a = document.querySelector('[data-test=kurs-ac]').getBoundingClientRect(); const n = document.querySelector('nav, .tabbar, [role=tablist]');
      return { top: a.top, bottom: a.bottom, nav_top: n ? n.getBoundingClientRect().top : null }; }""")
    R["kurs_ac_kaydirinca"] = g2
    iso = pg.evaluate("((new Date().getDay() + 6) % 7) + 1")
    pg.click(f"[data-test=kurs-gun][data-gun='{iso}']"); pg.wait_for_timeout(300)
    bitir(pg, 64, 70)
    pg.goto(base + "#/learn"); pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=bugun-yol]", timeout=15000); pg.wait_for_timeout(1500)
    R["unite_bitti_hat"] = pg.get_attribute("[data-test=bugun-yol]", "data-hat")
    R["unite_bitti_basla"] = pg.get_attribute("[data-test=m1-devam]", "href") if pg.locator("[data-test=m1-devam]").count() else None
    R["unite_bitti_satir"] = pg.inner_text("[data-test=kurs-unite-bitti]") if pg.locator("[data-test=kurs-unite-bitti]").count() else None
    R["unite_bitti_metin"] = pg.inner_text("main")[:500]; sot(pg, "bugun-unite-bitti")
    # Yol: 10. hafta
    pg.click("[data-tab=yol]"); pg.wait_for_selector("[data-test=hafta-10]", timeout=15000); pg.wait_for_timeout(500)
    R["yol_h10_kurs"] = [pg.get_attribute("[data-test=hafta-10]", "data-durum"), pg.inner_text("[data-test=hafta-10]")[:120]]
    pg.locator("[data-test=hafta-10]").scroll_into_view_if_needed(); sot(pg, "yol-unite-bitti")
    # Kurs yok
    pg.goto(base + "#/ben/kurs"); pg.wait_for_selector("[data-test=kurs-unite-yok]"); pg.click("[data-test=kurs-unite-yok]"); pg.wait_for_timeout(300)
    R["kurs_yok_kural"] = pg.inner_text("[data-test=kurs-kural]"); sot(pg, "kursum-kurs-yok")
    pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=bugun-yol]", timeout=15000); pg.wait_for_timeout(1500)
    R["kurs_yok_hat"] = pg.get_attribute("[data-test=bugun-yol]", "data-hat")
    R["kurs_yok_basla"] = pg.get_attribute("[data-test=m1-devam]", "href") if pg.locator("[data-test=m1-devam]").count() else None
    R["kurs_yok_satir"] = pg.locator("[data-test=hat-kurs], [data-test=hat-temel], [data-test=kurs-unite-bitti]").count()
    sot(pg, "bugun-kurs-yok")
    pg.click("[data-tab=yol]"); pg.wait_for_selector("[data-test=hafta-10]", timeout=15000); pg.wait_for_timeout(500)
    R["yol_h10_kursyok"] = [pg.get_attribute("[data-test=hafta-10]", "data-durum"), pg.inner_text("[data-test=hafta-10]")[:120]]
    pg.goto(base + "#/akis/65"); pg.wait_for_selector("[data-test=gun-kilitli], [data-test=akis], [data-test=akis-durak-basla]", timeout=15000); pg.wait_for_timeout(500)
    R["kurs_yok_65_kilitli"] = pg.locator("[data-test=gun-kilitli]").count(); sot(pg, "akis65-kurs-yok")
    R["sayfa_hatasi"] = common.ERR
    b.close()
srv.shutdown()
json.dump(R, open(os.path.join(OUT, "sonuc.json"), "w"), ensure_ascii=False, indent=1)
print(json.dumps(R, ensure_ascii=False, indent=1))
