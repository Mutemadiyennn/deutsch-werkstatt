"""
K-14c Ayarlar (hedef 14). Kitap yolu açıkken `#/ben/ayarlar` üç öbekli yeni ekran; bayrak kapalıyken eski ekran aynen. Denetimler:
  1. üç öbek ve sekiz satır yerinde; 44 px altı hedef 0; yatay taşma 0; mastarla biten başlık yok (açık ve koyu, 430×932 ve 375×667)
  2. günlük hedef 90 → kalıcı (yeniden açılışta seçili) ve etkili (Bugün halkası "… / 90 dk")
  3. konuşma hızı ve tema → kalıcı; tema anında `data-theme`; partnerin sesi → kalıcı (yeniden açılışta seçili)
  4. hatırlatma (sahte kabuk eklentisi): kapatınca yalnız silinir, açınca seçili saatte kurulur; yedekle → dosya iner, "Son yedek bugün"
  5. "Adın, hitap ve hesap" eski ekranın yalın hâli (seans planı yok, ad var, geri Ayarlar'a); bayrak kapalıyken eski ekran aynen
  python3 tests/e2e/v2_ayarlar.py [--browser webkit] [--device "iPhone 15"] [--shots docs/v2/qa/kitap/tabaka]
"""
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, no_overflow

PORT = 4271
SAHTE = """window.__ln = []; window.Capacitor = { Plugins: { LocalNotifications: {
  cancel: async (o) => { window.__ln.push(['sil', o.notifications.map((n) => n.id)]); },
  checkPermissions: async () => ({ display: 'granted' }), requestPermissions: async () => ({ display: 'granted' }),
  schedule: async (o) => { window.__ln.push(['kur', o.notifications.map((n) => new Date(n.schedule.at).getHours() + ':' + String(new Date(n.schedule.at).getMinutes()).padStart(2, '0'))]); } } } };"""
BAYRAK = "try { sessionStorage.setItem('e2e-kitap-yolu', sessionStorage.getItem('e2e-kitap-yolu') ?? '1'); } catch (e) {}"
OLC = """() => {
  const r = document.querySelector('[data-test=ayarlar]'); if (!r) return null;
  const gor = (e) => { const s = getComputedStyle(e); const b = e.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && b.width > 0 && b.height > 0; };
  const kucuk = [...r.querySelectorAll('button, a, select, [role=switch], [role=radio]')].filter(gor).filter((e) => { const b = e.getBoundingClientRect(); return b.height < 44 || b.width < 44; }).map((e) => e.dataset.test || e.textContent.trim().slice(0, 20));
  const mastar = [...r.querySelectorAll('h1,h2,.kit-ayar-ad')].map((e) => e.textContent.trim()).filter((t) => /(mak|mek)$/u.test(t));
  return { kucuk, mastar, grup: r.querySelectorAll('.kit-ayar-grup').length, satir: r.querySelectorAll('.kit-ayar-satir').length };
}"""

def ac(pg, base, hash_="#/ben/ayarlar"):
    pg.goto(base + "#/ben"); pg.wait_for_timeout(300)
    pg.goto(base + hash_)
    pg.wait_for_selector("[data-test=ayarlar]" if hash_ == "#/ben/ayarlar" else ".topbar", timeout=15000)

def secili(pg, test):
    return pg.locator(f"[data-test={test}] [role=radio][aria-checked=true]").get_attribute("data-deger")

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        konsol = []
        for sema, (w, h) in (("light", (430, 932)), ("dark", (430, 932)), ("light", (375, 667))):
            b, ctx = launch(p, color_scheme=sema, viewport={"width": w, "height": h}); ctx.add_init_script(BAYRAK); ctx.add_init_script(SAHTE)
            pg = new_page(ctx); login_onboard(pg, PORT)
            pg.on("console", lambda m: konsol.append(m.text) if m.type == "error" else None)
            ac(pg, base)
            o = pg.evaluate(OLC)
            check(o["grup"] == 4 and o["satir"] >= 7, f"1. {sema} {w}×{h}: öbek {o['grup']} (3 + hesap), satır {o['satir']}")
            check(not o["kucuk"], f"1. {sema} {w}×{h}: 44 px altı hedef 0 ({o['kucuk']})")
            check(not o["mastar"], f"1. {sema} {w}×{h}: mastarla biten başlık 0 ({o['mastar']})")
            no_overflow(pg, f"1. {sema} {w}×{h}")
            if w == 430: shot(pg, f"k14c-ayarlar-{'acik' if sema == 'light' else 'koyu'}", full=False)
            b.close()

        b, ctx = launch(p, viewport={"width": 430, "height": 932}); ctx.add_init_script(BAYRAK); ctx.add_init_script(SAHTE)
        pg = new_page(ctx); login_onboard(pg, PORT)
        pg.on("console", lambda m: konsol.append(m.text) if m.type == "error" else None)
        ac(pg, base)
        # 2. günlük hedef
        pg.click("[data-test=ayar-hedef-sec] [data-deger='90']"); pg.wait_for_timeout(400)
        # 3. hız, tema, partnerin sesi
        pg.click("[data-test=ayar-hiz-sec] [data-deger=normal]"); pg.wait_for_timeout(300)
        pg.click("[data-test=ayar-tema] [data-deger=dark]"); pg.wait_for_timeout(300)
        check(pg.evaluate("document.documentElement.dataset.theme") == "dark", "3. tema Koyu anında uygulanır (data-theme=dark)")
        pg.click("[data-test=ayar-partner]"); pg.click("[data-test=ayar-partner-sec] [data-deger=erkek]"); pg.wait_for_timeout(200)
        check(pg.locator("[data-test=ayar-partner-deger]").inner_text() == "Erkek sesi", "3. partnerin sesi satırı seçimi gösterir")
        # 4. hatırlatma ve yedek
        pg.wait_for_selector("[data-test=ayar-hatirlatma-anahtar]")
        pg.evaluate("window.__ln = []"); pg.click("[data-test=ayar-hatirlatma-anahtar]"); pg.wait_for_timeout(500)
        ln = pg.evaluate("window.__ln")
        check(ln and all(x[0] == "sil" for x in ln) and pg.locator("[data-test=ayar-hatirlatma-alt]").inner_text() == "Kapalı", f"4. hatırlatma kapatılınca yalnız silinir ({ln})")
        pg.evaluate("window.__ln = []"); pg.click("[data-test=ayar-hatirlatma-anahtar]"); pg.wait_for_timeout(300)
        pg.select_option("[data-test=ayar-saat]", "20:30"); pg.wait_for_timeout(500)
        kur = [x for x in pg.evaluate("window.__ln") if x[0] == "kur"]
        check(kur and all(s == "20:30" for s in kur[-1][1]), f"4. açıp 20:30 seçince o saatte kurulur ({kur[-1][1][:2] if kur else kur})")
        with pg.expect_download() as dl:
            pg.click("[data-test=ayar-yedekle]")
        check(dl.value.suggested_filename.startswith("deutsch-werkstatt-ilerleme-"), f"4. yedek dosyası iner ({dl.value.suggested_filename})")
        check(pg.locator("[data-test=ayar-yedek-alt]").inner_text() == "Son yedek bugün", "4. yedekten sonra 'Son yedek bugün'")
        # kalıcılık: yeniden aç
        pg.reload(); ac(pg, base)
        check(secili(pg, "ayar-hedef-sec") == "90", "2. günlük hedef 90 yeniden açılışta seçili")
        check(secili(pg, "ayar-hiz-sec") == "normal" and secili(pg, "ayar-tema") == "dark", "3. hız ve tema yeniden açılışta seçili")
        check(pg.locator("[data-test=ayar-partner-deger]").inner_text() == "Erkek sesi", "3. partnerin sesi yeniden açılışta korunur")
        check(pg.locator("[data-test=ayar-hatirlatma-alt]").inner_text() == "Her gün 20:30", "4. hatırlatma saati yeniden açılışta korunur")
        # 2. etkisi: Bugün halkası (eski Bugün'ün dakika çipi aynı odak motorunu okur)
        pg.evaluate("sessionStorage.setItem('e2e-kitap-yolu', '0')"); pg.goto(base + "#/today"); pg.reload()
        pg.wait_for_selector("[data-test=durum-dk]", timeout=15000)
        al = pg.get_attribute("[data-test=durum-dk]", "aria-label")
        check(al.endswith("/ 90 dakika"), f"2. Bugün halkası yeni hedefi gösterir ({al})")
        # 5. bayrak kapalıyken eski ekran aynen
        pg.goto(base + "#/ben/ayarlar"); pg.wait_for_selector(".topbar h1")
        check(pg.locator(".topbar h1").inner_text() == "Profil ve ayarlar" and pg.locator("text=Odak ve Pomodoro").count() == 1 and pg.locator("[data-test=ayarlar]").count() == 0,
              "5. bayrak kapalıyken eski ayarlar aynen (başlık, Odak ve Pomodoro)")
        # 5. yalın eski ekran
        pg.evaluate("sessionStorage.setItem('e2e-kitap-yolu', '1')"); pg.goto(base + "#/today"); pg.reload(); ac(pg, base)
        pg.click("[data-test=ayar-diger]"); pg.wait_for_selector(".topbar h1:has-text('Hesap ve diğer ayarlar')")
        check(pg.locator("text=Odak ve Pomodoro").count() == 0 and pg.locator("text=Alan önceliği").count() == 0 and pg.locator("#nm").count() == 1,
              "5. hesap ekranı yalın: seans planı ve alan önceliği yok, ad alanı var")
        pg.click("[data-test=geri]"); pg.wait_for_selector("[data-test=ayarlar]")
        check(True, "5. hesap ekranından geri Ayarlar'a döner")
        b.close()
        check(not konsol, f"konsol hatası 0 ({konsol[:3]})")
    srv.shutdown(); finish()

if __name__ == "__main__":
    main()
