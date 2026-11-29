"""
PM-191 md. 1: kapanmış günün "Gün sonu" ucu dokunulur ve tiklidir (Yol ve Bugün aynı bileşen). 1. gün bitmiş öğrenci (tohumla):
Yol'da 1. günün "Gün sonu" düğümü bağlantı, tik var, merkezine dokunulunca düğümün kendisi (elementFromPoint), açınca günün özeti.
  python3 tests/e2e/v2_gunsonu_dugum.py [--browser webkit] [--device "iPhone 15"]
"""
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish
from ogrenci_devam import tohumla

PORT = 4256

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        b, ctx = launch(p); pg = new_page(ctx)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        tohumla(pg, 2, 0)
        pg.goto(base + "#/yol"); pg.reload(); pg.wait_for_selector("[data-test=yol]", timeout=20000)
        sel = "[data-test=gun-1] [data-test=gun-sonu-tamam]"
        pg.wait_for_selector(sel, timeout=8000)
        d = pg.evaluate("""(s) => { const a = document.querySelector(s); a.scrollIntoView({ block: 'center' }); const r = a.getBoundingClientRect();
          const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return { href: a.getAttribute('href'), tik: !!a.querySelector('.dugum-onay'), vurus: !!e && a.contains(e) }; }""", sel)
        check(d["href"] == "#/rehber/1" and d["tik"], f"1. günün Gün sonu ucu bağlantı ve tikli ({d})")
        check(d["vurus"], "Gün sonu düğümünün merkezine dokunuş düğümün kendisine gider (örten öğe yok)")
        pg.click(sel); pg.wait_for_function("() => location.hash.startsWith('#/rehber/1')", timeout=5000)
        check(True, "Gün sonu düğümü günün özetini açtı")
        b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
