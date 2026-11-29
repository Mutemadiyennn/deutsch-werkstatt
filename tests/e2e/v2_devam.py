"""
Kaldığı yerden devam (PM-185 zincir md. 5): dersin ortasında çıkış (X / geri, yeniden yükleme, uygulama kapanması = sayfa
yeniden açılması) → aynı yer. Okuma: soru düzeyi (aynı soru, doğru sayısı korunur); Prova: bölüm düzeyi (hazırlık bittiyse
konuşmadan). Akış (adım), Ders (konum) ve Medya (bölüm/adım) kendi e2e'lerinde (v2_akis, v2_ders, v2_medya) sınanır.
  python3 tests/e2e/v2_devam.py [--browser webkit] [--device "iPhone 15"]
"""
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish
from v2_okuma import sorular
import v2_prova

PORT = 4257

def soru_no(pg):
    return pg.evaluate("() => { const k = document.querySelector('[data-test^=drill-] .kicker'); return k ? k.innerText : null; }")

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        b, ctx = launch(p); pg = new_page(ctx)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        # Okuma: metin → 1. soruyu cevapla → 2. soruda çık
        pg.goto(base + "#/okuma/1"); pg.wait_for_selector("[data-test=okuma-metin]")
        pg.click("[data-test=next]"); pg.wait_for_selector("[data-test=okuma][data-asama=soru]")
        k1 = soru_no(pg)
        if pg.locator("[data-test=drill-pick]").count(): pg.locator("button.opt[data-right]").first.click()
        else: pg.fill("[data-test=answer]", (pg.locator("[data-test^=drill-]").first.get_attribute("data-cevap") or "").replace("{name}", "Ayşe")); pg.click("[data-test=submit]")
        pg.wait_for_selector("[data-test=next]"); pg.click("[data-test=next]")
        pg.wait_for_function("(k) => { const x = document.querySelector('[data-test^=drill-] .kicker'); return !x || x.innerText !== k; }", arg=k1)
        konum = (pg.get_attribute("[data-test=okuma]", "data-asama"), soru_no(pg))
        pg.wait_for_timeout(300)
        pg.reload(); pg.wait_for_selector("[data-test=okuma]", timeout=20000); pg.wait_for_timeout(300)
        check((pg.get_attribute("[data-test=okuma]", "data-asama"), soru_no(pg)) == konum, f"okuma: yeniden yüklemeden sonra aynı soru ({konum})")
        pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=today]")
        pg.goto(base + "#/okuma/1"); pg.wait_for_selector("[data-test=okuma]"); pg.wait_for_timeout(300)
        check((pg.get_attribute("[data-test=okuma]", "data-asama"), soru_no(pg)) == konum, f"okuma: çıkıp yeniden açınca aynı soru ({konum})")
        # bitince konum silinir: yeniden açılınca baştan (tekrar)
        sorular(pg)
        if pg.locator("[data-test=okuma-yaz]").count():
            pg.fill("[data-test=yazi]", (pg.get_attribute("[data-test=okuma-yaz]", "data-ornek") or "").replace("(adın)", "Ayşe"))
            pg.click("[data-test=yazi-kontrol-et]"); pg.click("[data-test=next]")
            pg.wait_for_selector("[data-test=okuma-ornek]"); pg.click("[data-test=next]")
            pg.wait_for_selector("[data-test=okuma-kontrol]")
            for i in range(pg.locator("[data-test=kontrol-madde]").count()): pg.locator("[data-test=kontrol-madde]").nth(i).check()
            pg.click("[data-test=okuma-bitir]")
        pg.wait_for_selector("[data-test=okuma-bitti]")
        pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=today]")
        pg.goto(base + "#/okuma/1"); pg.wait_for_selector("[data-test=okuma-metin]", timeout=10000)
        check(True, "okuma bitince konum silindi: yeniden açılınca metinden başlar")
        # Prova: hazırlık bitti → konuşmada çık → yeniden aç: konuşmadan
        pg.goto(base + "#/prova/1"); pg.wait_for_selector("[data-test=prova-hazirlik]")
        for i in range(pg.locator("[data-test=hazirlik-dinle]").count()): pg.locator("[data-test=hazirlik-dinle]").nth(i).click()
        pg.wait_for_function("() => !document.querySelector('[data-test=prova-basla]').disabled", timeout=60_000)
        pg.click("[data-test=prova-basla]"); pg.wait_for_selector("[data-test=prova-konusma]"); pg.wait_for_timeout(300)
        pg.reload(); pg.wait_for_selector("[data-test=prova]", timeout=20000); pg.wait_for_timeout(400)
        check(pg.get_attribute("[data-test=prova]", "data-asama") == "konusma", "prova: hazırlık bittikten sonra yeniden yüklemede konuşmadan sürer")
        v2_prova.converse(pg)
        pg.reload(); pg.wait_for_selector("[data-test=prova-hazirlik]", timeout=20000)
        check(True, "prova bitince konum silindi: yeniden açılınca hazırlıktan")
        b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
