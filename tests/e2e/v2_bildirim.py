"""
PM-186 K2 + #343 2. tur (PM kararı): iki tür bildirim.
  BİLGİ: yalnız sekme sayfalarında (Bugün/Yol/Köy/Ben); ders/akış ekranına taşınmaz; policy süresinde (3 sn) ve dokununca kapanır.
  İŞLEM SONUCU: çağrıldığı ekranda (tam ekran dahil) görünür; hata kendiliğinden kapanmaz ve "Tekrar dene" taşır; rota değişince kalmaz.
Her görünüşte (koşulsuz) başlık, ilerleme, düğme, giriş alanı, eylem çubuğu ve sekme çubuğuyla kesişmez (makine denetimi).
  python3 tests/e2e/v2_bildirim.py [--browser webkit] [--device "iPhone 15"]
"""
import time
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish

PORT = 4258
T = "[data-test=bildirim]"
# bildirimin dışında kalan ve görünür olan öğelerden bildirimle kesişenler (seçici verilir)
KES = """(sec) => { const t = document.querySelector('[data-test=bildirim]'); if (!t) return ['bildirim yok']; const a = t.getBoundingClientRect();
  const bas = (b) => b.width > 0 && b.height > 0 && !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
  return [...document.querySelectorAll(sec)]
    .filter((e) => !t.contains(e) && getComputedStyle(e).visibility !== 'hidden' && bas(e.getBoundingClientRect())).map((e) => e.outerHTML.slice(0, 70)); }"""
# sabit ekran öğeleri (başlık, ilerleme, eylem çubuğu, sekme çubuğu): olduğu yerde, koşulsuz
SABIT = "header, h1, .pbar, .steps, [role=progressbar], .actionbar button, .actionbar a.btn, .actionbar input, .actionbar textarea, .tabbar"
# sayfa içi düğme ve girişler: bildirim alt çubukların parçası gibi yer ayırır; sayfa sonuna kaydırınca hiçbiri altında kalmaz
ICERIK = "main button, main a.btn, main input, main textarea, main select"


def kesisme(pg, ad):
    k = pg.evaluate(KES, SABIT)
    check(not k, f"{ad}: bildirim başlık/ilerleme/eylem çubuğu/sekme çubuğuyla kesişmiyor ({k})")
    y = pg.evaluate("() => { const y = scrollY; scrollTo(0, document.documentElement.scrollHeight); return y; }"); pg.wait_for_timeout(100)
    k = pg.evaluate(KES, ICERIK)
    check(not k, f"{ad}: sayfa sonunda hiçbir düğme/giriş bildirimin altında kalmıyor ({k})")
    pg.evaluate("(y) => scrollTo(0, y)", y)


def sure(pg, ad):
    """görünür olduğu andan ölçer: 2,5 sn'de hâlâ var, 3,3 sn'de yok"""
    t0 = time.monotonic(); pg.wait_for_selector(T, timeout=4000)
    pg.wait_for_timeout(max(0, int(2500 - (time.monotonic() - t0) * 1000)))
    check(pg.locator(T).count() == 1, f"{ad}: 2,5 sn'de hâlâ görünür")
    pg.wait_for_timeout(max(0, int(3300 - (time.monotonic() - t0) * 1000)))
    check(pg.locator(T).count() == 0, f"{ad}: 3,3 sn'de kapanmış")


def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        b, ctx = launch(p); pg = new_page(ctx)
        login_onboard(pg, PORT, tespit=True)

        # 1) tam ekranda işlem hatası: görünür, kendiliğinden kapanmaz, "Tekrar dene" taşır, düğmeyle kesişmez
        pg.evaluate("() => sessionStorage.setItem('e2e-kayit-hata', '1')")
        pg.click("[data-test=tespit-bastan]")
        pg.wait_for_selector(f"{T}[data-tur=hata]", timeout=5000)
        check(pg.locator("[data-test=tespit-giris]").count() == 1, "tam ekran (tespit girişi): hata sonucu çağrıldığı ekranda")
        check(pg.locator(f"{T} [data-test=bildirim-tekrar]").count() == 1, "hata sonucu 'Tekrar dene' taşır")
        kesisme(pg, "tam ekran hata")
        pg.wait_for_timeout(3600)
        check(pg.locator(f"{T}[data-tur=hata]").count() == 1, "hata sonucu 3,6 sn sonra hâlâ görünür (kendiliğinden kapanmaz)")
        # 2) Tekrar dene → kayıt olur, Bugün'e geçer; bilgi bildirimi sekme sayfasında görünür, kesişmez, 3 sn'de kapanır
        pg.evaluate("() => sessionStorage.removeItem('e2e-kayit-hata')")
        pg.click("[data-test=bildirim-tekrar]")
        pg.wait_for_function("() => location.hash === '#/today' || location.hash === ''", timeout=15000)
        pg.wait_for_selector("[data-tab=today]")
        check(pg.locator(f"{T}[data-tur=bilgi]").count() == 1 and "1. günden" in pg.inner_text(T), "Tekrar dene sonrası Bugün'de bilgi bildirimi görünür")
        kesisme(pg, "Bugün bilgi")
        sure(pg, "Bugün bilgi")

        # 3) eylem çubuklu sekme sayfası (Ben > Hakkımda): sonuç Kaydet'in üstünde, ona binmez; dokununca kapanır
        pg.evaluate("() => sessionStorage.setItem('e2e-serbest-konus', '1')")  # Hakkımda serbest konuşma bayrağının arkasında
        pg.goto(base + "#/ben/hakkimda"); pg.wait_for_selector("[data-test=hakkimda-kaydet]")
        pg.click("[data-test=hakkimda-kaydet]"); pg.wait_for_selector(f"{T}[data-tur=sonuc]", timeout=5000)
        check("Kaydedildi" in pg.inner_text(T), "Hakkımda: kaydetme sonucu görünür")
        kesisme(pg, "Hakkımda sonuç")
        kb = pg.evaluate("() => { const t = document.querySelector('[data-test=bildirim]').getBoundingClientRect(); const k = document.querySelector('[data-test=hakkimda-kaydet]').getBoundingClientRect(); return t.bottom <= k.top; }")
        check(kb, "Hakkımda: bildirim Kaydet düğmesinin üstünde")
        pg.click(T); pg.wait_for_timeout(300)
        check(pg.locator(T).count() == 0, "dokununca kapanır")
        # 4) sekme sayfasında hata: kalıcı, Tekrar dene ile yeniden kaydeder
        pg.evaluate("() => sessionStorage.setItem('e2e-kayit-hata', '1')")
        pg.click("[data-test=hakkimda-kaydet]"); pg.wait_for_selector(f"{T}[data-tur=hata]", timeout=5000)
        kesisme(pg, "Hakkımda hata")
        pg.wait_for_timeout(3400)
        check(pg.locator(f"{T}[data-tur=hata]").count() == 1, "Hakkımda: hata 3,4 sn sonra hâlâ görünür")
        pg.evaluate("() => sessionStorage.removeItem('e2e-kayit-hata')")
        pg.click("[data-test=bildirim-tekrar]"); pg.wait_for_selector(f"{T}[data-tur=sonuc]", timeout=5000)
        check("Kaydedildi" in pg.inner_text(T), "Hakkımda: Tekrar dene kaydetti")
        # 5) işlem sonucu başka ekrana taşınmaz; ders/senaryo ekranında bildirim yok
        pg.goto(base + "#/scenario/sc:telefon:01-arzttermin/drills"); pg.wait_for_selector(".pbar h1")
        check(pg.locator(T).count() == 0, "senaryo/ders ekranında (rota değişti) bildirim yok")
        b.close()
    srv.shutdown()
    finish()


if __name__ == "__main__":
    main()
