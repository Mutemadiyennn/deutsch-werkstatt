"""
K-13: tekrarla adımının tanımalı mikrofonu (kitin `TaniMikrofonu`; 108 px halkalı `Mikrofon`). Sahte konuşma tanıma (tarayıcı
`webkitSpeechRecognition` yerine) ile üç yol, açık ve koyu tema, 430×932, sahte ünite (`#/kitap/ornek/1/A`, tekrarla ekranı):
  1. ilk dokunuşta tek seferlik izin açıklaması → "Tamam, başlayalım" → dinliyor (canlı duyulan metin halkanın altında) →
     yeniden dokun → işleniyor → sonuç cevap olur (sonuç çekmecesi gelir; öğrenci dönen çarkla kalmaz),
  2. izin reddi: halka "izin yok", tek satır hata, "Sesli söyledim" yedek yolu görünür ve cevabı verir,
  3. ses gelmedi: tek satır hata, halka yeniden "hazır" (bir daha denenebilir).
Ölçülen: durumlar, 44 px altı dokunma hedefi yok, yatay taşma yok, konsol hatası yok. Kareler `--out` altına.
  python3 tests/e2e/v2_kitap_mik.py [--out /tmp/kitap-mik] [--browser webkit]
"""
import os
from playwright.sync_api import sync_playwright
from common import serve, new_page, login_onboard, arg, check, finish, default_ai

PORT = int(os.environ.get("PORT", "4271"))
OUT = arg("--out", "/tmp/kitap-mik")
TARAYICI = arg("--browser", "chromium")
TEKRARLA = 13
SAHTE_SR = """
window.__sr = { kip: 'sonuc', metin: 'Ich hätte gern einen Tee.' };
class SahteSR {
  start() {
    const k = window.__sr.kip;
    if (k === 'izin') { setTimeout(() => this.onerror && this.onerror({ error: 'not-allowed' }), 40); return; }
    if (k === 'sessiz') { setTimeout(() => this.onerror && this.onerror({ error: 'no-speech' }), 40); return; }
    setTimeout(() => { const r = [{ transcript: 'Ich hätte' }]; r.isFinal = false; this.onresult && this.onresult({ results: [r] }); }, 60);
  }
  stop() { setTimeout(() => { const r = [{ transcript: window.__sr.metin }]; r.isFinal = true; this.onresult && this.onresult({ results: [r] }); this.onend && this.onend(); }, 80); }
  abort() { setTimeout(() => this.onend && this.onend(), 10); }
}
window.webkitSpeechRecognition = SahteSR; window.SpeechRecognition = SahteSR;
"""

def git(pg, kip, izin_acik=False):
    pg.evaluate("([x, k, iz]) => { sessionStorage.setItem('e2e-kitap-ekran', String(x)); if (iz) localStorage.setItem('dw2-mic-explained', '1'); else localStorage.removeItem('dw2-mic-explained'); }", [TEKRARLA, kip, izin_acik])
    pg.goto("about:blank"); pg.goto(f"http://127.0.0.1:{PORT}/#/kitap/ornek/1/A")
    pg.wait_for_selector("[data-test=tani-mik]")
    pg.evaluate("(k) => { window.__sr.kip = k; }", kip)

def gorunur(pg, sec):
    return pg.evaluate("(s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.height > 0; }", sec)

def olc(pg, ad):
    kucuk = pg.evaluate("""() => [...document.querySelectorAll('.kt button, .kt a')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 44 || r.width < 44); }).map(e => e.getAttribute('aria-label') || e.innerText.slice(0, 20))""")
    check(not kucuk, f"{ad}: 44 px altı hedef yok ({kucuk})")
    tasma = pg.evaluate("() => document.documentElement.scrollWidth - innerWidth")
    check(tasma <= 0, f"{ad}: yatay taşma yok ({tasma} px)")

with sync_playwright() as p:
    serve(PORT)
    os.makedirs(OUT, exist_ok=True)
    tarayici = getattr(p, TARAYICI).launch()
    for tema, sema, W, H in (("acik", "light", 430, 932), ("koyu", "dark", 430, 932), ("375x667", "light", 375, 667), ("393x852", "dark", 393, 852)):
        ctx = tarayici.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, has_touch=True, color_scheme=sema, reduced_motion="reduce", locale="tr-TR", service_workers="block")
        ctx.add_init_script(SAHTE_SR)
        hatalar = []
        pg = new_page(ctx, default_ai); pg.on("console", lambda m: hatalar.append(m.text) if m.type == "error" else None)
        login_onboard(pg, PORT)
        kare = lambda ad: pg.screenshot(path=os.path.join(OUT, f"mik-{ad}-{tema}.png"))

        # 1. izin açıklaması → dinliyor → işleniyor → sonuç
        git(pg, "sonuc")
        check(pg.get_attribute("[data-test=mikrofon]", "data-durum") == "hazir", f"{tema}: halka hazır")
        check(pg.locator("[data-test=soyledim]").count() == 0, f"{tema}: tanıma varken yedek düğme yok")
        olc(pg, f"{tema} hazır"); kare("hazir")
        check(gorunur(pg, "[data-test=mikrofon] button"), f"{tema}: mikrofon (ana eylem) kaydırmadan görünür")
        pg.click("[data-test=mikrofon] button")
        pg.wait_for_selector("[data-test=mik-izin]"); kare("izin-aciklama")
        pg.click("[data-test=mik-izin-tamam]")
        pg.wait_for_selector("[data-test=mikrofon][data-durum=dinliyor]")
        pg.wait_for_function("() => (document.querySelector('[data-test=mik-canli]')?.textContent || '').includes('Ich hätte')", timeout=3000)
        check(True, f"{tema}: dinlerken duyulan metin canlı görünür"); olc(pg, f"{tema} dinliyor"); kare("dinliyor")
        pg.click("[data-test=mikrofon] button")
        check(pg.get_attribute("[data-test=mikrofon]", "data-durum") in ("isliyor", "hazir"), f"{tema}: ikinci dokunuş dinlemeyi bitirir")
        pg.wait_for_selector("[data-test=tani-mik]", state="detached", timeout=6000)
        check(pg.locator(".kit-cekmece").count() == 1, f"{tema}: sonuç cevap oldu (sonuç çekmecesi)")
        kare("sonuc")

        # 2. izin reddi → yedek yol
        git(pg, "izin", izin_acik=True)
        pg.click("[data-test=mikrofon] button")
        pg.wait_for_selector("[data-test=mikrofon][data-durum=izinYok]", timeout=3000)
        check(pg.locator("[data-test=mik-hata]").count() == 1, f"{tema}: izin reddinde tek satır hata")
        check(pg.locator("[data-test=mik-hata] p").count() == 0 and pg.locator("[data-test=mik-hata-ac]").count() == 1, f"{tema}: izin yazısı bir kez (halkada); ayrıntı 'Nasıl düzeltilir?' arkasında")
        check(gorunur(pg, "[data-test=soyledim]"), f"{tema}: 'Sesli söyledim' kaydırmadan görünür")
        check(pg.locator("[data-test=soyledim]").is_visible(), f"{tema}: izin reddinde 'Sesli söyledim' görünür")
        olc(pg, f"{tema} izin yok"); kare("izin-yok")
        pg.click("[data-test=mik-hata-ac]"); check("Einstellungen" in pg.inner_text("[data-test=mik-hata-devam]"), f"{tema}: ayrıntı açılır"); kare("izin-yok-ayrinti")
        pg.click("[data-test=soyledim]")
        pg.wait_for_selector(".kit-cekmece", timeout=3000); check(True, f"{tema}: yedek yol cevabı verir")

        # 3. ses gelmedi → hata, halka yeniden hazır
        git(pg, "sessiz", izin_acik=True)
        pg.click("[data-test=mikrofon] button")
        pg.wait_for_selector("[data-test=mik-hata]", timeout=3000)
        check(pg.get_attribute("[data-test=mikrofon]", "data-durum") == "hazir", f"{tema}: ses gelmeyince halka yeniden hazır")
        check("Ses gelmedi" in pg.inner_text("[data-test=mik-hata]"), f"{tema}: 'Ses gelmedi' satırı")
        kare("sessiz")
        check(not hatalar, f"{tema}: konsol hatası yok ({hatalar[:2]})")
        ctx.close()
    tarayici.close()
finish()
