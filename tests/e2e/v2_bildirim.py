"""
PM-186 K2 + #343 2. tur (PM kararı): iki tür bildirim.
  BİLGİ: yalnız sekme sayfalarında (Bugün/Yol/Köy/Ben); ders/akış ekranına taşınmaz; policy süresinde (3 sn) ve dokununca kapanır.
  İŞLEM SONUCU (PM tasarım kararı): yüzmez. Eylem çubuğu varsa çubuğun İÇİNDE düğmenin üstünde tek satır; yoksa başlığın altında
  akışta şerit. Çağrıldığı ekranda (tam ekran dahil) görünür; başarı solar, hata kalıcı ve "Tekrar dene" taşır; rota değişince kalmaz.
Her görünüşte (koşulsuz): görünür alanın içinde, hiçbir başlık/ilerleme/düğme/giriş/çubukla kesişmez (makine denetimi).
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
    # sayfanın alt boşluğu balon kadar büyür (app.tsx, --bildirim-h; çizimden sonraki etkide yazılır). Boşluk yazılmadan kaydırılırsa
    # "sayfa sonu" eski boyda kalır, son düğmeler balonun altında görünür (yük altında Köy'de bir kez düştü). Önce boşluğu bekle;
    # 2 sn içinde yazılmazsa aşağıdaki denetim gerçek kusuru yakalar.
    try: pg.wait_for_function("() => getComputedStyle(document.documentElement).getPropertyValue('--bildirim-h').trim() !== ''", timeout=2000, polling=50)
    except Exception: pass
    y = pg.evaluate("() => { const y = scrollY; scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }); return y; }"); pg.wait_for_timeout(100)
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


S = "[data-test=sonuc]"


ONCE = """() => { const bar = document.querySelector('.actionbar'); const ust = bar ? bar.getBoundingClientRect().top : innerHeight;
  window.__gor = [...document.querySelectorAll('main input, main textarea, main select, main button, main a.btn')]
    .filter((e) => !e.closest('.actionbar') && e.offsetParent && e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().bottom <= ust && e.getBoundingClientRect().top >= 0); return window.__gor.length; }"""


def once(pg):
    """eylemden önce eylem çubuğunun üstünde tam görünen düğme ve girişler (sonuç satırı bunlardan hiçbirini örtmemeli)"""
    return pg.evaluate(ONCE)


SERIT_JS = """() => { const t = document.querySelector('[data-test=sonuc]'); const a = t.getBoundingClientRect();
      const bas = (b) => b.width > 0 && b.height > 0 && !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
      // eylem çubuğundaysa sayfa içinden yalnız önceden çubuğun üstünde görünenler sayılır (çubuğun arkasındakiler zaten örtülüydü)
      const sayfa = t.closest('.actionbar') ? (window.__gor || []) : [...document.querySelectorAll('main button, main a.btn, main input, main textarea, main select')];
      const kes = [...document.querySelectorAll('h1, h2, header, .pbar, [role=progressbar], .actionbar button, .tabbar, [data-test=bildirim]'), ...sayfa]
        .filter((e) => !t.contains(e) && !e.contains(t) && getComputedStyle(e).visibility !== 'hidden' && bas(e.getBoundingClientRect())).map((e) => e.outerHTML.slice(0, 70));
      const gorunur = a.top >= 0 && a.bottom <= innerHeight;
      const ab = t.closest('.actionbar'); const dugme = ab && [...ab.querySelectorAll('button')].find((b) => !t.contains(b));
      const ustte = !ab || !dugme || a.bottom <= dugme.getBoundingClientRect().top;
      const h = document.querySelector('header'); const altta = t.dataset.yer !== 'bas' || !h || h.contains(t) || a.top >= h.getBoundingClientRect().bottom - 1 || getComputedStyle(t).position === 'sticky';
      return { kes, gorunur, ustte, altta }; }"""


def serit(pg, ad, yer):
    """işlem sonucu şeridi: istenen yerde, görünür alanda, kendi düğmesi dışında hiçbir şeyle kesişmez"""
    pg.wait_for_selector(S, timeout=5000); pg.wait_for_timeout(250)  # çubuk büyümesinin kaydırma karşılığı bir karede oturur
    check(pg.get_attribute(S, "data-yer") == yer, f"{ad}: sonuç '{yer}' yerinde ({pg.get_attribute(S, 'data-yer')})")
    # çubuk büyüyünce sayfa kaydırma karşılığını bir sonraki karede yapar (ActionBar, ResizeObserver + rAF); WebKit'te bu bazen 250 ms'yi
    # aşıyor (K-21 WebKit koşusu: iPhone 15 ve 16 Pro Max'te bir kez, 15 Pro Max'te değil). Kesişme 2 sn içinde kalkmazsa gerçek kusurdur.
    try: pg.wait_for_function(f"() => ({SERIT_JS})().kes.length === 0", timeout=2000, polling=50)
    except Exception: pass
    r = pg.evaluate(SERIT_JS)
    check(not r["kes"], f"{ad}: sonuç hiçbir başlık/ilerleme/düğme/giriş/çubukla kesişmiyor ({r['kes']})")
    check(r["gorunur"], f"{ad}: sonuç görünür alanın içinde")
    check(r["ustte"] and r["altta"], f"{ad}: sonuç eylem çubuğunda düğmenin üstünde / başlığın altında")


def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        b, ctx = launch(p); pg = new_page(ctx)
        login_onboard(pg, PORT, tespit=True)

        # 1) tam ekran + eylem çubuğu (tespit girişi): hata sonucu çubuğun içinde, kalıcı, "Tekrar dene"
        pg.evaluate("() => sessionStorage.setItem('e2e-kayit-hata', '1')")
        once(pg); pg.click("[data-test=tespit-bastan]")
        pg.wait_for_selector(f"{S}[data-tur=hata]", timeout=5000)
        check(pg.locator("[data-test=tespit-giris]").count() == 1, "tam ekran (tespit girişi): hata sonucu çağrıldığı ekranda")
        check(pg.locator(f"{S} [data-test=sonuc-tekrar]").count() == 1, "hata sonucu 'Tekrar dene' taşır")
        check(pg.locator("[data-test=bildirim]").count() == 0, "işlem sonucu yüzen balon değil")
        serit(pg, "tam ekran hata", "ab")
        pg.wait_for_timeout(3600)
        check(pg.locator(f"{S}[data-tur=hata]").count() == 1, "hata sonucu 3,6 sn sonra hâlâ görünür (kendiliğinden kapanmaz)")
        # 2) Tekrar dene → kayıt olur, Bugün'e geçer; BİLGİ balonu sekme sayfasında, kesişmez, 3 sn'de kapanır
        pg.evaluate("() => sessionStorage.removeItem('e2e-kayit-hata')")
        pg.click("[data-test=sonuc-tekrar]")
        pg.wait_for_function("() => location.hash === '#/today' || location.hash === ''", timeout=15000)
        pg.wait_for_selector("[data-tab=today]")
        check(pg.locator(f"{T}[data-tur=bilgi]").count() == 1 and "1. günden" in pg.inner_text(T), "Tekrar dene sonrası Bugün'de bilgi bildirimi görünür")
        check(pg.locator(S).count() == 0, "eski ekranın sonucu Bugün'e taşınmadı")
        kesisme(pg, "Bugün bilgi")
        sure(pg, "Bugün bilgi")
        # bilgi balonu dokununca kapanır
        pg.goto(base + "#/koy"); pg.wait_for_selector("button[data-mekan]")
        pg.locator("button[data-mekan]").first.click(); pg.wait_for_selector(T, timeout=3000)
        kesisme(pg, "Köy bilgi")
        pg.click(T); pg.wait_for_timeout(300)
        check(pg.locator(T).count() == 0, "bilgi balonu dokununca kapanır")
        pg.locator("button[data-mekan]").first.click(); pg.wait_for_selector(T, timeout=3000)
        pg.click("[data-tab=ben]"); pg.wait_for_timeout(300)
        check(pg.locator(T).count() == 0, "bilgi balonu başka sekme sayfasına taşınmaz")

        # 3) eylem çubuklu sekme sayfası (Ben > Hakkımda): sonuç çubuğun içinde Kaydet'in üstünde; başarı solar
        pg.evaluate("() => sessionStorage.setItem('e2e-serbest-konus', '1')")  # Hakkımda serbest konuşma bayrağının arkasında
        pg.goto(base + "#/ben/hakkimda"); pg.wait_for_selector("[data-test=hakkimda-kaydet]")
        check(once(pg) > 0, "Hakkımda: eylem çubuğunun üstünde görünen giriş alanları var")
        pg.click("[data-test=hakkimda-kaydet]"); pg.wait_for_selector(f"{S}[data-tur=sonuc]", timeout=5000)
        check("Kaydedildi" in pg.inner_text(S), "Hakkımda: kaydetme sonucu görünür")
        serit(pg, "Hakkımda başarı", "ab")
        pg.wait_for_timeout(3300)
        check(pg.locator(S).count() == 0, "Hakkımda: başarı sonucu 3,3 sn'de soldu")
        # 4) sekme sayfasında hata: kalıcı, Tekrar dene ile yeniden kaydeder
        pg.evaluate("() => sessionStorage.setItem('e2e-kayit-hata', '1')")
        once(pg); pg.click("[data-test=hakkimda-kaydet]"); pg.wait_for_selector(f"{S}[data-tur=hata]", timeout=5000)
        serit(pg, "Hakkımda hata", "ab")
        pg.wait_for_timeout(3400)
        check(pg.locator(f"{S}[data-tur=hata]").count() == 1, "Hakkımda: hata 3,4 sn sonra hâlâ görünür")
        pg.evaluate("() => sessionStorage.removeItem('e2e-kayit-hata')")
        pg.click("[data-test=sonuc-tekrar]"); pg.wait_for_selector(f"{S}[data-tur=sonuc]", timeout=5000)
        check("Kaydedildi" in pg.inner_text(S), "Hakkımda: Tekrar dene kaydetti")
        # 5) eylem çubuğu olmayan uzun sayfa (Ayarlar): sonuç tetikleyen denetimin hemen altında, satır içi; sayfa asla sıçramaz (PM 7259230716)
        pg.goto(base + "#/ben/ayarlar"); pg.wait_for_selector("[data-test=uid-kopyala]")
        for ad, sec, eylem in (("hesap kimliği kopyala", "[data-test=uid-kopyala]", "click"), ("son seçim kutusu", "main select:not(#ts) >> nth=-1", "select")):
            pg.locator(sec).evaluate("(e) => e.scrollIntoView({ block: 'center' })"); pg.wait_for_timeout(200)
            ust = "(sec) => Math.round((sec.includes('>>') ? [...document.querySelectorAll('main select:not(#ts)')].pop() : document.querySelector(sec)).getBoundingClientRect().top)"
            y0 = pg.evaluate(ust, sec)
            if eylem == "click": pg.click(sec)
            else:
                el = pg.locator(sec); v = el.evaluate("(e) => [...e.options].map((o) => o.value).find((x) => x !== e.value)"); el.select_option(v)
            pg.wait_for_selector(S, timeout=5000); pg.wait_for_timeout(250)
            y1 = pg.evaluate(ust, sec)
            check(abs(y1 - y0) <= 2, f"Ayarlar ({ad}): sayfa sıçramadı, tetikleyen denetim ekranda yerinde ({y0} → {y1})")
            serit(pg, f"Ayarlar ({ad})", "satir")
            alt = pg.evaluate("""(sec) => { const t = document.querySelector('[data-test=sonuc]').getBoundingClientRect();
              const d = (sec.includes('>>') ? [...document.querySelectorAll('main select:not(#ts)')].pop() : document.querySelector(sec)).getBoundingClientRect();
              return t.top >= d.bottom - 1 && t.top - d.bottom < 120; }""", sec)
            check(alt, f"Ayarlar ({ad}): sonuç tetikleyen denetimin hemen altında")
            check(pg.get_attribute(S, "aria-live") in ("polite", "assertive"), f"Ayarlar ({ad}): ekran okuyucu duyurur (aria-live)")
        # 6) işlem sonucu başka ekrana taşınmaz; ders/senaryo ekranında bildirim yok
        pg.goto(base + "#/scenario/sc:telefon:01-arzttermin/drills"); pg.wait_for_selector(".pbar h1")
        check(pg.locator(T).count() == 0 and pg.locator(S).count() == 0, "senaryo/ders ekranında (rota değişti) bildirim ve sonuç yok")
        b.close()
    srv.shutdown()
    finish()


if __name__ == "__main__":
    main()
