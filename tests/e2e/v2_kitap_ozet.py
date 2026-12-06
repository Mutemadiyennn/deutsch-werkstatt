"""
K-8a düzeltme md. 5: girdi adımında (dinle, oku) Türkçe özet kapalı gelir. Kılık sahte ünitesinin A1 foto-hikâyesi
(`#/kitap/ornek/2/HIKAYE`, ilk kare: girdi adımı, kaydı yok, dökümü cihaz sesiyle okunur), e2e derlemesi, sahte sunucu. Cihaz sesi
taklit edilir (her söz `SES_MS` sonra biter; `cancel` bekleyen sözü kesip hata olayı verir). Ölçer:
  1. açılışta "Özeti göster" yok, bekleme notu ve tek satırlık bağlam var; Türkçe özet metni sayfada yok,
  2. ses başlatılıp bitmeden durdurulursa düğme yine yok (yarıda kesilen dinleme sayılmaz),
  3. ses sonuna kadar çalınca "Özeti göster" var,
  4. dokununca özet açılır ve adım boyunca açık kalır (ses yeniden çalınsa da, 1 sn sonra da),
  5. açık ve koyu temada konsol hatası 0; ekran görüntüleri `--out` klasörüne (kapalı, düğme, açık).
  python3 tests/e2e/v2_kitap_ozet.py [--out /tmp/kitap_ozet] [--browser webkit]
"""
import os
from playwright.sync_api import sync_playwright
from common import serve, new_page, login_onboard, arg, check, finish
from v2_kitap_ortak import bekle_kosul, hep, yoksun_ekle

PORT = int(os.environ.get("PORT", "4265"))
OUT = arg("--out", "/tmp/kitap_ozet")
TARAYICI = arg("--browser", "chromium")
W, H = 430, 932
SES_MS = 700
OZET = "adı Mara"
SES = """(() => {
  const bekleyen = new Set();
  const ss = {
    speaking: false, pending: false, paused: false,
    getVoices: () => [], addEventListener() {}, removeEventListener() {}, pause() {}, resume() {},
    speak(u) {
      ss.speaking = true; window.__sozler = (window.__sozler || 0) + 1;
      const t = setTimeout(() => { bekleyen.delete(k); ss.speaking = bekleyen.size > 0; u.onstart && u.onstart(); u.onend && u.onend(); }, %d);
      const k = { u, t }; bekleyen.add(k);
    },
    cancel() { for (const k of [...bekleyen]) { clearTimeout(k.t); bekleyen.delete(k); k.u.onerror && k.u.onerror({ error: 'interrupted' }); } ss.speaking = false; }
  };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => ss });
})();""" % SES_MS
GUVENLI = "document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ':root{--safe-top:59px!important;--safe-bottom:34px!important}'; document.head.appendChild(s); });"

def ac(pg):
    pg.evaluate("() => { for (const k of ['e2e-kitap-bekle', 'e2e-kitap-kirpim-bekle']) sessionStorage.removeItem(k); sessionStorage.setItem('e2e-kitap-ekran', '0'); }")
    pg.goto("about:blank"); pg.goto(f"http://127.0.0.1:{PORT}/#/kitap/ornek/2/HIKAYE")
    pg.wait_for_selector("[data-test=kitap-adim]"); pg.wait_for_timeout(200)

def say(pg, sel): return pg.locator(sel).count()
def ozet_gorunur(pg): return pg.evaluate("(m) => document.querySelector('[data-test=govde]').innerText.includes(m)", OZET)

os.makedirs(OUT, exist_ok=True)
HATA = []
with sync_playwright() as p:
    serve(PORT)
    tarayici = getattr(p, TARAYICI).launch()
    for sema in ("light", "dark"):
        ad = "acik" if sema == "light" else "koyu"
        ctx = tarayici.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, has_touch=True, color_scheme=sema, reduced_motion="reduce", locale="tr-TR", service_workers="block")
        yoksun_ekle(ctx)
        ctx.add_init_script(GUVENLI); ctx.add_init_script(SES)
        pg = new_page(ctx); login_onboard(pg, PORT)
        pg.on("console", lambda m: HATA.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        pg.on("pageerror", lambda e: HATA.append(str(e)))
        ac(pg)
        check(pg.get_attribute("[data-test=kitap-adim]", "data-adim") == "ek-02-HIKAYE-B1", f"{ad}: foto-hikâyenin ilk karesi açıldı")
        # 1. açılış: düğme yok, bekleme notu ve bağlam var, özet yok
        check(say(pg, "[data-test=ozet-kapali]") == 1 and say(pg, "[data-test=ozet-bekle]") == 1, f"{ad}: açılışta özet kapalı, bekleme notu var")
        check(say(pg, "[data-test=ozet-goster]") == 0, f"{ad}: ses dinlenmeden 'Özeti göster' yok")
        check(not ozet_gorunur(pg), f"{ad}: Türkçe özet açılışta görünmüyor")
        pg.screenshot(path=os.path.join(OUT, f"ozet-{ad}-kapali.png"))
        # 2. yarıda durdurma sayılmaz
        pg.tap("[data-test=medya-oynat]"); bekle_kosul(pg, "() => document.querySelector('[data-test=medya-oynat]')?.getAttribute('aria-label') === 'Durdur'"); pg.tap("[data-test=medya-oynat]")
        check(bekle_kosul(pg, "() => (window.__sozler || 0) >= 1"), f"{ad}: cihaz sesi çağrıldı")
        check(hep(pg, "() => !document.querySelector('[data-test=ozet-goster]')", SES_MS + 300), f"{ad}: yarıda durdurulan sesten sonra 'Özeti göster' yok")
        # 3. sonuna kadar çalınca düğme gelir
        pg.tap("[data-test=medya-oynat]"); pg.wait_for_selector("[data-test=ozet-goster]", timeout=SES_MS * 6)
        check(say(pg, "[data-test=ozet-goster]") == 1 and say(pg, "[data-test=ozet-bekle]") == 0, f"{ad}: ses bitince 'Özeti göster' var")
        check(not ozet_gorunur(pg), f"{ad}: düğmeye dokunmadan özet yine kapalı")
        pg.screenshot(path=os.path.join(OUT, f"ozet-{ad}-dugme.png"))
        # 4. açınca kalır
        pg.tap("[data-test=ozet-goster]"); bekle_kosul(pg, "() => !document.querySelector('[data-test=ozet-kapali]') && document.querySelector('[data-test=govde]').innerText.includes('adı Mara')")
        check(ozet_gorunur(pg) and say(pg, "[data-test=ozet-kapali]") == 0, f"{ad}: dokununca Türkçe özet açıldı")
        pg.tap("[data-test=medya-oynat]")
        check(hep(pg, "() => !document.querySelector('[data-test=ozet-kapali]') && document.querySelector('[data-test=govde]').innerText.includes('adı Mara')", SES_MS + 400) and ozet_gorunur(pg) and say(pg, "[data-test=ozet-kapali]") == 0, f"{ad}: ses yeniden çalınınca özet açık kaldı")
        check(hep(pg, "() => !document.querySelector('[data-test=ozet-kapali]') && document.querySelector('[data-test=govde]').innerText.includes('adı Mara')", 1000), f"{ad}: özet 1 sn sonra da açık")
        pg.screenshot(path=os.path.join(OUT, f"ozet-{ad}-acik.png"))
        # yeniden açılan adım yine kapalı gelir (açıklık adıma bağlı, kalıcı ayar değil)
        ac(pg)
        check(say(pg, "[data-test=ozet-goster]") == 0 and not ozet_gorunur(pg), f"{ad}: adım yeniden açılınca özet yine kapalı")
        ctx.close()
    tarayici.close()
print(f"konsol hatası: {len(HATA)}", HATA[:3])
check(not HATA, "konsol hatası yok")
finish()
