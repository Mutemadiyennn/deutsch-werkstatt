"""
PM "Bu haftayı biliyorum" kısa yolu: Bugün/Yol'da bitmemiş hafta için "sınavla geç" bağlantısı → o haftanın kapı sınavı hemen açılır;
eşiği (policy.hafta_testi.gecme_orani) geçerse haftanın günleri sınavla geçilmiş sayılır; geçemezse ceza yok; günde en çok 2 deneme.
  python3 tests/e2e/v2_hafta_bil.py [--browser webkit] [--device "iPhone 15"]
"""
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg
from v2_yol_hafta import coz, yanlis

PORT = 4259

def sinav(pg, dogru):
    pg.wait_for_selector("[data-test=hafta-testi]", timeout=15000)
    n = 0
    while pg.locator("[data-test=hafta-testi]").count() and n < 40:
        (coz if dogru else yanlis)(pg); n += 1
        pg.wait_for_timeout(150)
        if pg.locator("[data-test=kisayol-sonuc]").count(): break
    pg.wait_for_selector("[data-test=kisayol-sonuc]", timeout=15000)
    return pg.get_attribute("[data-test=kisayol-sonuc]", "data-gecti")

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        b, ctx = launch(p, color_scheme=arg("--scheme") or "light"); pg = new_page(ctx); shots = arg("--shots")
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        pg.wait_for_selector("[data-test=kisayol-simdi]", timeout=10000)
        check(pg.get_attribute("[data-test=kisayol-simdi] a", "href") == "#/hafta/1/bil", "Bugün'de 1. hafta için kısa yol bağlantısı")
        if shots: pg.evaluate("document.querySelector('[data-test=kisayol-simdi]').scrollIntoView({ block: 'center' })"); shot(pg, f"kisayol-bugun-{arg('--scheme') or 'light'}", full=False)
        # iki başarısız deneme: ceza yok, gün ilerlemesi değişmez
        for i in range(2):
            pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=today]"); pg.goto(base + "#/hafta/1/bil")
            check(sinav(pg, False) == "0", f"{i + 1}. deneme (yanlış cevaplarla): geçilmedi, ceza yok")
        pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=today]"); pg.goto(base + "#/hafta/1/bil"); pg.wait_for_timeout(800)
        check("Bugünlük deneme hakkın doldu" in pg.inner_text("body"), "günde en çok 2 deneme: 3. denemede hak yok")
        # ertesi gün: sayaç sıfırlanır (sayaç kaydı dünkü tarihe çekilir)
        pg.evaluate("""async () => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
          await new Promise((ok) => { const t = d.transaction('meta', 'readwrite'); t.objectStore('meta').put({ key: 'kisayol:hafta:1', value: { gun: '2000-01-01', n: 2 } }); t.oncomplete = ok; }); d.close(); }""")
        pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=today]"); pg.goto(base + "#/hafta/1/bil")
        check(sinav(pg, True) == "1", "doğru cevaplarla eşik geçildi: hafta sınavla geçildi")
        if shots: shot(pg, f"kisayol-gecti-{arg('--scheme') or 'light'}", full=False)
        g = pg.evaluate("""async () => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
          const k = await new Promise((ok) => { const t = d.transaction('meta').objectStore('meta').getAllKeys(); t.onsuccess = () => ok(t.result); });
          d.close(); return k.filter((x) => String(x).startsWith('m1:sinavla:') || String(x).startsWith('m1:gun:')).sort(); }""")
        check(any(k.startswith("m1:sinavla:") for k in g) and any(k.startswith("m1:gun:") for k in g), f"günler 'sınavla geçildi' ve bitmiş yazıldı ({g[:6]})")
        pg.click("[data-test=kisayol-bugun]"); pg.wait_for_selector("[data-tab=today]")
        pg.goto(base + "#/yol"); pg.reload(); pg.wait_for_selector("[data-test=yol]", timeout=20000)
        d1 = pg.get_attribute("[data-test=hafta-1]", "data-durum") if pg.locator("[data-test=hafta-1]").count() else None
        check(d1 == "bitti", f"Yol'da 1. hafta tamam ({d1})")
        b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
