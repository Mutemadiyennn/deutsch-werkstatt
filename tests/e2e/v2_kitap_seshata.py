"""
K-13 Ek md. 4c: ses hiç çalınamazsa girdi adımında Türkçe özet kapalı kalmaz. Kılık sahte ünitesinin A1 foto-hikâyesi
(`#/kitap/ornek/2/HIKAYE`, ilk kare: kaydı yok, dökümü cihaz sesiyle okunur), e2e derlemesi, sahte sunucu. İki yol:
  1. cihaz sesi yok (`speechSynthesis` tanımsız): oynat → "Özeti göster" gelir, oynat düğmesi takılı kalmaz (yeniden basılır),
  2. cihaz sesi hata verir (her söz hemen `synthesis-failed`): oynat → "Özeti göster" gelir,
  3. her iki yolda dokununca özet açılır; açık ve koyu temada konsol hatası 0.
  python3 tests/e2e/v2_kitap_seshata.py [--out /tmp/kitap_seshata] [--browser webkit]
"""
import os
from playwright.sync_api import sync_playwright
from common import serve, new_page, login_onboard, arg, check, finish

PORT = int(os.environ.get("PORT", "4266"))
OUT = arg("--out", "/tmp/kitap_seshata")
TARAYICI = arg("--browser", "chromium")
W, H = 430, 932
OZET = "adı Mara"
# cihazda ses motoru yok: özellik pencerede hiç bulunmaz (tanımsız değer değil; uygulama `"speechSynthesis" in window` ile bakar)
SES_YOK = "try { delete window.speechSynthesis; delete Window.prototype.speechSynthesis; delete Object.getPrototypeOf(window).speechSynthesis; } catch (e) {}"
SES_HATA = """(() => {
  const ss = {
    speaking: false, pending: false, paused: false,
    getVoices: () => [], addEventListener() {}, removeEventListener() {}, pause() {}, resume() {}, cancel() {},
    speak(u) { window.__sozler = (window.__sozler || 0) + 1; setTimeout(() => { u.onerror && u.onerror({ error: 'synthesis-failed' }); }, 30); }
  };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => ss });
})();"""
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
    for yol, betik in (("ses-yok", SES_YOK), ("ses-hata", SES_HATA)):
        for sema in ("light", "dark"):
            ad = f"{yol} {'acik' if sema == 'light' else 'koyu'}"
            ctx = tarayici.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, has_touch=True, color_scheme=sema, reduced_motion="reduce", locale="tr-TR", service_workers="block")
            ctx.add_init_script(GUVENLI); ctx.add_init_script(betik)
            pg = new_page(ctx); login_onboard(pg, PORT)
            pg.on("console", lambda m: HATA.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
            pg.on("pageerror", lambda e: HATA.append(str(e)))
            ac(pg)
            check(say(pg, "[data-test=ozet-goster]") == 0 and not ozet_gorunur(pg), f"{ad}: açılışta özet kapalı")
            check(say(pg, "[data-test=medya-oynat]") == 1, f"{ad}: oynat düğmesi var")
            pg.tap("[data-test=medya-oynat]")
            try: pg.wait_for_selector("[data-test=ozet-goster]", timeout=3000); geldi = True
            except Exception: geldi = False
            check(geldi, f"{ad}: ses çalınamayınca 'Özeti göster' geldi")
            check(say(pg, "[data-test=ozet-bekle]") == 0, f"{ad}: bekleme notu kalktı")
            if yol == "ses-hata": check(pg.evaluate("() => window.__sozler || 0") >= 1, f"{ad}: cihaz sesi denendi")
            # oynat takılı kalmaz: yeniden basınca yine aynı sonuç, hata yok
            pg.tap("[data-test=medya-oynat]"); pg.wait_for_timeout(300)
            check(say(pg, "[data-test=ozet-goster]") == 1, f"{ad}: yeniden oynatınca düğme yerinde")
            pg.screenshot(path=os.path.join(OUT, f"seshata-{yol}-{sema}.png"))
            if geldi:
                pg.tap("[data-test=ozet-goster]"); pg.wait_for_timeout(200)
                check(ozet_gorunur(pg), f"{ad}: dokununca Türkçe özet açıldı")
            ctx.close()
    tarayici.close()
print(f"konsol hatası: {len(HATA)}", HATA[:3])
check(not HATA, "konsol hatası yok")
finish()
