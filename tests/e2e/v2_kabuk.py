"""
K-16 basamak A: iPhone kabuğunun web köprüsü, sahte eklentilerle (çağrılar kaydedilir). Kabul listesi:
  1. açılışta bildirim düğme türleri bir kez kaydedilir ("Devam et" / "5 dk daha", "Devam et" / "1 saat sonra");
     günlük hatırlatma bildirimleri düğme türüyle kurulur
  2. "5 dk daha" mola bildirimini 5 dakika sonraya yeniden kurar; günlük hatırlatmada "Devam et" Bugün ekranını açar
  3. rozet: açılıştan sonra vadesi gelen tekrar sayısı yazılır (yeni öğrencide 0 → temizlenir), arka plana geçerken yenilenir
  4. durum çubuğu temaya göre (açık → LIGHT, koyu → DARK) ve tema değişince hemen
  5. titreşim: kitap dersinde doğru (SUCCESS), yanlış (ERROR), bölüm sonu kutlaması (SUCCESS + MEDIUM + HEAVY) ve zor geçen
     bölümde çentik (LIGHT) ayrı desen
  6. "kabuk eski" satırı: yeni kabuk yayımlanmadıysa yok; yeni kabukta olan yetenek telefonda yoksa Ben'de tek cümle
  7. tarayıcıda (kabuk yok) satır yok, hata yok; açık ve koyu; konsol hatası 0
  python3 tests/e2e/v2_kabuk.py [--browser webkit] [--device "iPhone 15 Pro Max"] [--shots /tmp/shots]
"""
import os
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, no_overflow, sekme_kok

_yol = os.path.join(os.path.dirname(os.path.abspath(__file__)), "v2_kitap_tabaka.py")
_g = {"__file__": _yol, "__name__": "k4_tabaka"}
exec(compile(open(_yol, encoding="utf-8").read().split("\nAILELER = [")[0], _yol, "exec"), _g)
oyna, ai, TANIMA_YOK, MIK_YOK = (_g[k] for k in ("oyna", "ai", "TANIMA_YOK", "MIK_YOK"))

PORT = int(os.environ.get("PORT", "4271")); _g["PORT"] = PORT

# sahte kabuk: her eklenti çağrısı window.__k'ya yazılır; bildirim dinleyicisi window.__dinle
KABUK = """window.__k = []; const kayit = (...a) => { window.__k.push(a); };
// giriş ekranı kabukta başka yoldan (Apple/Google) gider: e2e girişi web yoluyla yapılır, kabuk bayrağı girişten sonra açılır
window.Capacitor = { isNativePlatform: () => localStorage.getItem('e2e-kabuk') === '1', Plugins: {
  LocalNotifications: {
    cancel: async (o) => kayit('sil', o.notifications.map((n) => n.id)),
    checkPermissions: async () => ({ display: 'granted' }), requestPermissions: async () => ({ display: 'granted' }),
    schedule: async (o) => kayit('kur', o.notifications.map((n) => [n.id, n.actionTypeId || null, Math.round((new Date(n.schedule.at) - Date.now()) / 60000)])),
    registerActionTypes: async (o) => kayit('turler', o.types.map((t) => [t.id, t.actions.map((a) => a.title)])),
    addListener: (ad, f) => { if (ad === 'localNotificationActionPerformed') window.__dinle = f; return { remove: () => {} }; } },
  Badge: { set: async (o) => kayit('rozet', o.count), clear: async () => kayit('rozet', 0) },
  StatusBar: { setStyle: async (o) => kayit('cubuk', o.style) },
  Keyboard: { addListener: (ad) => { kayit('klavye', ad); return { remove: () => {} }; } },
} };"""
# yalnız titreşim eklentisi (kitap dersinde ses ve tanıma web yolunda kalsın)
TITRESIM = """window.__t = []; window.Capacitor = { Plugins: { Haptics: {
  notification: (o) => window.__t.push('N:' + o.type), impact: (o) => window.__t.push('I:' + o.style),
  selectionStart: () => {}, selectionChanged: () => window.__t.push('S'), selectionEnd: () => {}, vibrate: () => window.__t.push('V') } } };"""

def kayit(pg, tur=None):
    k = pg.evaluate("window.__k || []")
    return [x[1] for x in k if x[0] == tur] if tur else k

def bekle(pg, tur, n=1, sure=8000):
    pg.wait_for_function("([t, n]) => (window.__k || []).filter((x) => x[0] === t).length >= n", arg=[tur, n], timeout=sure)

def ben(pg, base):
    pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=today][aria-current=page]")
    sekme_kok(pg, "ben"); pg.wait_for_selector("[data-test=ben]")

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        # 7. tarayıcı: kabuk yok → satır yok, hata yok
        b, ctx = launch(p); pg = new_page(ctx); konsol = []
        pg.on("console", lambda m: konsol.append(m.text) if m.type == "error" else None)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        ben(pg, base)
        check(pg.locator("[data-test=kabuk-eski]").count() == 0, "tarayıcıda 'kabuk eski' satırı yok")
        check(not konsol, f"tarayıcı: konsol hatası 0 ({konsol[:2]})")
        b.close()

        for sema in ("light", "dark"):
            b, ctx = launch(p, color_scheme=sema); ctx.add_init_script(KABUK); pg = new_page(ctx); konsol = []
            pg.on("console", lambda m, k=konsol: k.append(m.text) if m.type == "error" else None)
            login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
            # 4. durum çubuğu temaya göre
            bekle(pg, "cubuk")
            stil = kayit(pg, "cubuk")[-1]
            check(stil == ("DARK" if sema == "dark" else "LIGHT"), f"{sema}: durum çubuğu temaya göre ({stil})")
            if sema == "light":
                # 1. düğme türleri bir kez
                bekle(pg, "turler")
                t = kayit(pg, "turler")
                check(len(t) == 1 and t[0] == [["dw-mola", ["Devam et", "5 dk daha"]], ["dw-gun", ["Devam et", "1 saat sonra"]]], f"bildirim düğmeleri bir kez kaydedilir ({t})")
                check(kayit(pg, "klavye") == ["keyboardDidShow"], f"klavye açılınca cevap alanı görünür: dinleyici bağlı ({kayit(pg, 'klavye')})")
                bekle(pg, "kur")
                gun = [x for x in kayit(pg, "kur")[0]]
                check(len(gun) >= 6 and all(x[1] == "dw-gun" for x in gun), f"günlük hatırlatma düğme türüyle kurulur ({gun[:2]})")
                # 3. rozet: yeni öğrencide vadesi gelen tekrar yok → temizlenir
                bekle(pg, "rozet")
                check(kayit(pg, "rozet")[0] == 0, f"rozet açılıştan sonra yazılır; yeni öğrencide 0 ({kayit(pg, 'rozet')})")
                n = len(kayit(pg, "rozet"))
                pg.evaluate("Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange'))")
                bekle(pg, "rozet", n + 1)
                check(True, "arka plana geçerken rozet yenilenir")
                pg.evaluate("Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })")
                # 2. düğmeler
                n = len(kayit(pg, "kur"))
                pg.evaluate("window.__dinle({ actionId: 'ertele', notification: { id: 4101, title: 'Mola bitti', body: 'x', actionTypeId: 'dw-mola' } })")
                bekle(pg, "kur", n + 1)
                yeni = kayit(pg, "kur")[n]
                check(len(yeni) == 1 and yeni[0][0] == 4102 and 4 <= yeni[0][2] <= 5, f"'5 dk daha' mola bildirimini 5 dk sonraya kurar ({yeni})")
                ben(pg, base)
                pg.evaluate("window.__dinle({ actionId: 'devam', notification: { id: 7102, actionTypeId: 'dw-gun' } })")
                pg.wait_for_function("location.hash.startsWith('#/today')", timeout=5000)
                check(True, "günlük hatırlatmada 'Devam et' Bugün ekranını açar")
                # 4b. tema değişince hemen
                n = len(kayit(pg, "cubuk"))
                pg.evaluate("document.documentElement.setAttribute('data-theme', 'dark')"); bekle(pg, "cubuk", n + 1)
                check(kayit(pg, "cubuk")[-1] == "DARK", "tema koyuya geçince durum çubuğu hemen DARK")
                pg.evaluate("document.documentElement.removeAttribute('data-theme')")
            # 6. kabuk eski: yeni kabuk yayımlanmadıysa yok (kabukta)
            pg.evaluate("localStorage.setItem('e2e-kabuk', '1')"); pg.goto("about:blank"); pg.goto(base + "#/ben"); pg.wait_for_selector("[data-test=ben]")
            pg.wait_for_timeout(300)
            check(pg.locator("[data-test=kabuk-eski]").count() == 0, f"{sema}: yeni kabuk yayımlanmadıysa 'kabuk eski' satırı yok")
            # yayımlanmış yeni kabuk (yalnız e2e derlemesinde sayfadan verilir): sayfa yüklenmeden kurulur
            ctx.add_init_script("window.__dwYeniKabukta = ['canliEtkinlik']")
            pg.goto("about:blank"); pg.goto(base + "#/ben"); pg.wait_for_selector("[data-test=ben]")
            e = pg.locator("[data-test=kabuk-eski]"); e.wait_for(timeout=5000)
            metin = e.inner_text()
            check(metin == "Telefonundaki uygulama kabuğu eski. Yeni kabukta kilit ekranı sayacı var; kurunca kendiliğinden açılır." and pg.locator("[data-test=kabuk-eski]").count() == 1,
                  f"{sema}: yeni kabukta olan yetenek telefonda yoksa Ben'de tek cümle ({metin!r})")
            no_overflow(pg, f"{sema} Ben")
            pg.evaluate("document.querySelector('[data-test=kabuk-eski]').scrollIntoView({ block: 'center' })"); pg.wait_for_timeout(150)
            gor = pg.evaluate("(() => { const r = document.querySelector('[data-test=kabuk-eski]').getBoundingClientRect(); const e = document.elementFromPoint(r.left + 8, r.top + r.height / 2); return !!e && !!e.closest('[data-test=kabuk-eski]'); })()")
            check(gor, f"{sema}: satır görünür, alt sekme çubuğunun altında kalmaz")
            shot(pg, f"k16-ben-kabuk-eski-{sema}", full=False)
            check(not konsol, f"{sema}: konsol hatası 0 ({konsol[:2]})")
            b.close()

        # 5. titreşim desenleri kitap dersinde
        for dogru in (True, False):
            b, ctx = launch(p); ctx.add_init_script(TITRESIM); ctx.add_init_script(TANIMA_YOK); ctx.add_init_script(MIK_YOK)
            pg = new_page(ctx, ai); konsol = []
            pg.on("console", lambda m, k=konsol: k.append(m.text) if m.type == "error" else None)
            login_onboard(pg, PORT)
            oyna(pg, "A" if dogru else "TEST", dogru=dogru); pg.wait_for_selector("[data-test=bolum-ozet]"); pg.wait_for_timeout(700)
            t = pg.evaluate("window.__t")
            tepki = pg.get_attribute("[data-test=bolum-ozet-kok]", "data-tepki")
            if dogru:
                check("N:SUCCESS" in t and "N:ERROR" not in t, f"doğru cevaplar: başarı titreşimi, yanlış yok ({t[:6]})")
                check(tepki == "hepsi" and t[-3:] == ["N:SUCCESS", "I:MEDIUM", "I:HEAVY"], f"bölüm sonu kutlaması: başarı + iki artan vuruş ({tepki}, {t[-3:]})")
            else:
                check("N:ERROR" in t, f"yanlış cevaplar: hata titreşimi ({t[:6]})")
                check(tepki != "hepsi" and t[-1] == "I:LIGHT", f"zor geçen bölüm sonu: tek hafif çentik ({tepki}, {t[-2:]})")
            check(not konsol, f"titreşim {'doğru' if dogru else 'yanlış'}: konsol hatası 0 ({konsol[:2]})")
            b.close()
    finish()

if __name__ == "__main__":
    main()
