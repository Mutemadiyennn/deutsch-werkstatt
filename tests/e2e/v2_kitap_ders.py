"""
K-13 Ek md. 5 (hedef 16): "Ders: …" kartı sayfa sayfa. Tasarım kataloğunun kitap bölümünde (`?kitap#/tasarim`, `kitap-ders-ornek`:
beş sayfalık sahte ders), e2e derlemesi, sahte sunucu. Cihaz sesi taklit edilir (çağrılar sayılır). Ölçer:
  1. açılışta örnek sayfası: sayfa çizgisi 5, dolu 1; iki Almanca örnek, her birinde dinle; "Sırada: Kural"; ana eylem "Devam",
  2. "Devam" sayfayı ilerletir; kural sayfası altın çerçeveli kartta, dört biçim karosu, karoya dokununca cihaz sesi çağrılır,
  3. satır içi Almanca (`lang="de"`) Türkçe metinde kalın parça olarak durur; sayfada yönerge yinelenmez ("Ders:" metni gövdede yok),
  4. son sayfada "Sırada" satırı yok, ana eylem "Anladım"; dokununca ders biter,
  5. ana eylemin yeri (gövdenin altına uzaklığı) sayfadan sayfaya sabit (sapma ≤ 1 px); 375×667, 393×852, 430×932'de görünür; açık ve koyu temada konsol hatası 0.
  python3 tests/e2e/v2_kitap_ders.py [--out /tmp/kitap_ders] [--browser webkit]
"""
import os
from playwright.sync_api import sync_playwright
from common import serve, arg, check, finish

PORT = int(os.environ.get("PORT", "4268"))
OUT = arg("--out", "/tmp/kitap_ders")
TARAYICI = arg("--browser", "chromium")
K = "[data-ornek=kitap-ders-ornek]"
SES = """(() => { const ss = { speaking: false, pending: false, paused: false, getVoices: () => [], addEventListener() {}, removeEventListener() {},
  pause() {}, resume() {}, cancel() {}, speak(u) { window.__sozler = (window.__sozler || 0) + 1; setTimeout(() => { u.onstart && u.onstart(); u.onend && u.onend(); }, 50); } };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => ss }); })();"""

def eylem_y(pg):
    return pg.evaluate("(s) => { const e = document.querySelector(s + ' .kt-alt [data-test=ders-devam], ' + s + ' .kt-alt [data-test=kontrol]'); const r = e.getBoundingClientRect(); return Math.round(e.closest('.kt-govde').getBoundingClientRect().bottom - r.top); }", K)

os.makedirs(OUT, exist_ok=True)
HATA = []
with sync_playwright() as p:
    serve(PORT)
    tarayici = getattr(p, TARAYICI).launch()
    for sema in ("light", "dark"):
        ad = "acik" if sema == "light" else "koyu"
        ctx = tarayici.new_context(viewport={"width": 430, "height": 932}, device_scale_factor=1, has_touch=True, color_scheme=sema, reduced_motion="reduce", locale="tr-TR", service_workers="block")
        ctx.add_init_script(SES)
        pg = ctx.new_page()
        pg.on("console", lambda m: HATA.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        pg.on("pageerror", lambda e: HATA.append(str(e)))
        pg.goto(f"http://127.0.0.1:{PORT}/?kitap#/tasarim"); pg.wait_for_selector(K)
        pg.evaluate("() => document.fonts && document.fonts.ready"); pg.wait_for_timeout(300)
        k = pg.locator(K); k.scroll_into_view_if_needed()
        # 1. örnek sayfası
        check(k.locator(".kt-ders-sayfalar i").count() == 5 and k.locator(".kt-ders-sayfalar i.dolu").count() == 1, f"{ad}: 5 sayfa çizgisi, 1 dolu")
        check(k.locator("[data-test=ders-ornek]").count() == 2 and k.locator("[data-test=ders-ornek] [data-test=dinle]").count() == 2, f"{ad}: iki örnek, ikisi dinlenir")
        check(k.locator("[data-test=ders-sirada]").inner_text().strip() == "Sırada: Kural", f"{ad}: 'Sırada: Kural'")
        check(k.locator("[data-test=ders-devam]").inner_text().strip() == "Devam", f"{ad}: ana eylem 'Devam'")
        check("Ders:" not in k.locator("[data-test=ders]").inner_text(), f"{ad}: yönerge gövdede yinelenmiyor")
        k.screenshot(path=os.path.join(OUT, f"ders-{ad}-ornek.png"))
        y0 = eylem_y(pg)
        # 2. kural sayfası
        k.locator("[data-test=ders-devam]").tap(); pg.wait_for_timeout(150)
        check(k.locator("[data-test=ders]").get_attribute("data-sayfa") == "1", f"{ad}: Devam ikinci sayfayı açtı")
        check(k.locator("[data-test=ders-kart].kural").count() == 1, f"{ad}: kural kartı")
        check(k.locator("[data-test=ders-bicim]").count() == 4, f"{ad}: dört biçim karosu")
        once = pg.evaluate("() => window.__sozler || 0"); k.locator("[data-test=ders-bicim]").nth(1).tap(); pg.wait_for_timeout(120)
        check(pg.evaluate("() => window.__sozler || 0") == once + 1, f"{ad}: karoya dokununca cihaz sesi")
        # 3. satır içi Almanca
        check(k.locator(".kt-ders-metin b[lang=de]").count() >= 2, f"{ad}: satır içi Almanca kalın ve lang=de")
        check(abs(eylem_y(pg) - y0) <= 1, f"{ad}: ana eylemin yeri sabit (sayfa 1 → 2)")
        k.screenshot(path=os.path.join(OUT, f"ders-{ad}-kural.png"))
        # 4. son sayfa
        for _ in range(3): k.locator("[data-test=ders-devam]").tap(); pg.wait_for_timeout(120)
        check(k.locator("[data-test=ders]").get_attribute("data-sayfa") == "4", f"{ad}: son sayfa")
        check(k.locator("[data-test=ders-sirada]").count() == 0 and k.locator("[data-test=kontrol]").inner_text().strip() == "Anladım", f"{ad}: son sayfada 'Sırada' yok, 'Anladım'")
        check(abs(eylem_y(pg) - y0) <= 1, f"{ad}: ana eylemin yeri son sayfada da sabit")
        k.screenshot(path=os.path.join(OUT, f"ders-{ad}-son.png"))
        k.locator("[data-test=kontrol]").tap(); pg.wait_for_timeout(120)
        check(k.locator("[data-test=ders-bitti]").count() == 1, f"{ad}: 'Anladım' dersi bitirdi")
        # 5. üç boyutta ana eylem görünür (kural örneğinde)
        for w, h in [(375, 667), (393, 852), (430, 932)]:
            pg.set_viewport_size({"width": w, "height": h}); pg.wait_for_timeout(150)
            ok = pg.evaluate("""() => { const e = document.querySelector('[data-ornek=kitap-ders-kural] [data-test=ders-devam]'); e.scrollIntoView({ block: 'center' });
              const r = e.getBoundingClientRect(); const c = document.querySelector('[data-ornek=kitap-ders-kural] .kt-ders-kart').getBoundingClientRect();
              return r.height >= 44 && r.top >= 0 && r.bottom <= innerHeight && c.right <= innerWidth + 1; }""")
            check(ok, f"{ad} {w}×{h}: ana eylem görünür, kart taşmıyor")
        ctx.close()
    tarayici.close()
print(f"konsol hatası: {len(HATA)}", HATA[:3])
check(not HATA, "konsol hatası yok")
finish()
