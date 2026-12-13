"""
K-69: rafın yayın damgası Ayarlar'ın sürüm satırında. Kabul listesi:
  - raf bağlıyken sürüm satırının altında "raf <kısa kimlik> · <gün.ay saat> UTC" (açık ve koyu tema, 430×932, taşma yok)
  - ağ yokken (raf ulaşılamaz) son bilinen damga yine görünür; ekran boş kalmaz, konsol hatası yok
  - raf bağlı değilse damga satırı yok ve rafa `surum.txt` isteği gitmez
  - bozuk damga (HTML ya da biçimsiz metin) gösterilmez
  - korumanın işareti (`X-Raf-Damga: 1`) yoksa (eski koruma, testlerin sahte rafı) `surum.txt` istenmez: 404 konsola düşmez
python3 tests/e2e/v2_raf_damga.py [--browser webkit] [--device "iPhone 15 Pro Max"] [--shots <klasör>]
"""
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, no_overflow, raf_bagla

PORT = 4293
DAMGA = "abc1234 2026-12-12T16:40:00Z\n"
ACIK = {"Access-Control-Allow-Origin": "*"}

def sahte_raf(govde, isaret=True):
    """govde(): surum.txt cevabı; None → ağ hatası. saglik.txt bağlı (X-Raf: 1; `isaret`le yeni korumanın X-Raf-Damga: 1'i), öteki her şey 404."""
    istekler = []
    def raf(r, _i=None):
        u = r.request.url; istekler.append(u)
        if u.endswith("/saglik.txt"):
            ek = {"X-Raf-Damga": "1"} if isaret else {}
            return r.fulfill(status=200, headers={**ACIK, "Access-Control-Expose-Headers": "X-Raf, X-Raf-Damga", "X-Raf": "1", **ek}, body="ok")
        if u.endswith("/surum.txt"):
            g = govde()
            if g is None: return r.abort()
            return r.fulfill(status=200, headers={**ACIK, "Cache-Control": "no-store"}, content_type="text/plain", body=g)
        return r.fulfill(status=404, headers=ACIK, body="")
    return raf, istekler

def ayarlar_alti(pg, base):
    pg.goto(base + "#/ben/ayarlar"); pg.wait_for_selector("[data-test=surum-damga]")
    pg.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")

with sync_playwright() as p:
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    try:
        for tema in ("light", "dark"):
            b, ctx = launch(p, color_scheme=tema, viewport={"width": 430, "height": 932}); pg = new_page(ctx)
            hatalar = []; pg.on("console", lambda m: hatalar.append(m.text) if m.type == "error" else None)
            durum = {"govde": DAMGA}
            raf, istekler = sahte_raf(lambda: durum["govde"])
            rafk = f"https://raf-damga-{tema}.test"; pg.route(f"{rafk}/**", raf)
            login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
            check(raf_bagla(pg, base, rafk) == "bagli", f"[{tema}] sahte raf bağlandı")
            ayarlar_alti(pg, base); pg.wait_for_selector("[data-test=surum-raf]", timeout=10000)
            t = pg.inner_text("[data-test=surum-raf]")
            check(t == "raf abc1234 · 12.12 16:40 UTC", f"[{tema}] sürüm satırının altında rafın damgası ({t!r})")
            check(pg.evaluate("[...document.querySelectorAll('[data-test=surum] > *')].map((e) => e.dataset.test).join(',')") == "surum-damga,surum-raf",
                  f"[{tema}] damga satırı derleme satırının hemen altında, sürüm bloğunun içinde")
            no_overflow(pg, f"[{tema}] Ayarlar altı (raf damgası)")
            shot(pg, f"ayarlar-raf-damga-{tema}", full=False)
            # ağ yok: son bilinen damga
            durum["govde"] = None; pg.reload(); ayarlar_alti(pg, base)
            pg.wait_for_selector("[data-test=surum-raf]", timeout=10000)
            check(pg.inner_text("[data-test=surum-raf]") == t, f"[{tema}] raf ulaşılamazken son bilinen damga görünür")
            # tarayıcının ağ satırları ("Failed to load resource": sahte rafın 404'ü ve kesilen istek) uygulama hatası değildir
            uyg = [h for h in hatalar if not h.startswith("Failed to load resource")]
            check(not uyg, f"[{tema}] uygulamanın konsol hatası yok (ağ satırları dışında {len(uyg)}: {uyg[:2]})")
            b.close()
        # raf bağlı değil: satır yok, istek yok; bozuk damga: satır yok; işaretsiz koruma: satır yok, istek yok, konsol hatası yok
        for kip in ("rafsiz", "bozuk", "isaretsiz"):
            b, ctx = launch(p, viewport={"width": 430, "height": 932}); pg = new_page(ctx)
            hatalar = []; pg.on("console", lambda m: hatalar.append(m.text + " @ " + str((m.location or {}).get("url", ""))) if m.type == "error" else None)
            raf, istekler = sahte_raf(lambda: "<html>bakım</html>", isaret=(kip != "isaretsiz"))
            rafk = f"https://raf-damga-{kip}.test"; pg.route(f"{rafk}/**", raf)
            login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
            if kip != "rafsiz": check(raf_bagla(pg, base, rafk) == "bagli", f"{kip}: sahte raf bağlandı")
            ayarlar_alti(pg, base); pg.wait_for_timeout(1500)
            check(pg.locator("[data-test=surum-raf]").count() == 0, f"{kip}: damga satırı yok")
            if kip != "bozuk": check(not [u for u in istekler if u.endswith("/surum.txt")], f"{kip}: surum.txt isteği gitmedi")
            if kip == "isaretsiz":
                pg.reload(); ayarlar_alti(pg, base); pg.wait_for_timeout(1500)
                check(not [u for u in istekler if u.endswith("/surum.txt")], "işaretsiz: yeniden açılışta da surum.txt isteği gitmedi")
                # sahte rafın öteki dosyaları (kayit.json) bu testte yok: onların ağ satırı ayrı; damga satırı ve uygulama hatası 0
                kotu = [h for h in hatalar if "surum.txt" in h or not h.startswith("Failed to load resource")]
                check(not kotu, f"işaretsiz: damga yüzünden konsol hatası 0 ({kotu[:2]})")
            b.close()
    finally:
        srv.shutdown()
finish()
