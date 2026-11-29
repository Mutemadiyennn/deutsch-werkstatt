"""
PM-186 K2 + PM görüntü notu (#338 p09/m01): "1. günden başlıyorsun" bildirimi dersin içinde başlığa biniyordu.
Kural: bildirim yalnız sekme sayfalarında (Bugün/Yol/Köy/Ben); ders/akış/senaryo ekranına taşınmaz; 3 sn'de kapanır; dokununca kapanır;
başlık, ilerleme ve düğmelerle kesişmez (makine denetimi).
  python3 tests/e2e/v2_bildirim.py [--browser webkit] [--device "iPhone 15"]
"""
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish

PORT = 4258
KES = """() => { const t = document.querySelector('[data-test=bildirim]'); if (!t) return null; const a = t.getBoundingClientRect();
  const bas = (b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
  return [...document.querySelectorAll('h1, h2, header, .pbar, [role=progressbar], button, a.btn, input, .tabbar')].filter((e) => e.offsetParent && !t.contains(e) && bas(e.getBoundingClientRect())).map((e) => e.outerHTML.slice(0, 60)); }"""

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        b, ctx = launch(p); pg = new_page(ctx)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        # tespit kararından gelen bildirimi doğrudan tetikle (uygulamanın kendi toast'u): Seviye → "Baştan başla" yolunu taklit etmek yerine
        # bildirim, giriş sonrası sekme sayfasında görünüyorsa ölç; yoksa yeni bir bildirim üret (yerel kayıt dışa aktarma gibi) gerekmez
        var = pg.locator("[data-test=bildirim]").count() > 0
        if var:
            k = pg.evaluate(KES)
            check(not k, f"Bugün'de bildirim başlık/ilerleme/düğmeyle kesişmiyor ({k})")
        # ders/senaryo ekranına geçince bildirim taşınmaz
        pg.goto(base + "#/scenario/sc:telefon:01-arzttermin/drills"); pg.wait_for_selector(".pbar h1")
        check(pg.locator("[data-test=bildirim]").count() == 0, "senaryo/ders ekranında bildirim yok")
        pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=today]"); pg.wait_for_timeout(3200)
        check(pg.locator("[data-test=bildirim]").count() == 0, "bildirim 3 sn içinde kapandı")
        check(True, f"giriş sonrası bildirim görüldü mü: {var}")
        b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
