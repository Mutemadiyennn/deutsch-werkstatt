"""
Yapay zekâ doğruluk ölçümü telefondan tek dokunuşla (Kod-1c). Kabul listesi (uygulama tarafı):
  1. Ben › Ayarlar'daki sunucu bölümünde "Yapay zekâ doğruluk ölçümü" satırı ve "Ölçümü başlat" düğmesi
  2. dokununca 10'arlı parçalarla 20 istekte biter; sayaç "N / 200"; pay 20 düşer; bitince tek kart: iki oran, süre, "Eşik tuttu"
  3. 70. maddede bağlantı koparsa: sayfa yeniden açılınca "Kaldığı yerden sürdür" + "70 / 200"; sürdürünce hiçbir parça iki kez gitmez
  4. eşik tutmayan özet → "Eşik tutmadı"
  5. sağlayıcı kapalı ya da pay bitmiş: tek cümle, pay düşmez, para gerektiren yol önerilmez
  6. açık + koyu, 390 ve 430; taşma yok
  python3 tests/e2e/v2_olcum.py [--browser webkit] [--device "iPhone 15"] [--shots /tmp/shots]
"""
import json, re
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, no_overflow, OLCUM, API_CALLS

PORT = 4263

def sifirla(**k):
    OLCUM.update({"sonraki": 0, "bitti": False, "pay": 0, "istek": 0, "kip": None, "kes": None, "ozet": None, **k})

def ayarlar(pg, base):
    pg.goto(base + "#/ben/ayarlar"); pg.wait_for_selector("[data-test=olcum-dugme]:not([disabled])")

def olcum_postlari():
    return [json.loads(c["body"]) for c in API_CALLS if c["url"].endswith("/v1/ai/olcum") and c["body"]]

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        for tema in ("light", "dark"):
            for vp in ({"width": 390, "height": 844}, {"width": 430, "height": 932}):
                ad = f"[{tema} {vp['width']}]"
                b, ctx = launch(p, color_scheme=tema, viewport=vp); pg = new_page(ctx)
                login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
                sifirla()
                ayarlar(pg, base)
                print(f"{ad} 1: satır ve düğme")
                metin = pg.inner_text("[data-test=olcum]")
                check("Yapay zekâ doğruluk ölçümü" in metin and pg.inner_text("[data-test=olcum-dugme]").strip() == "Ölçümü başlat", f"{ad} satır + 'Ölçümü başlat'")
                check(pg.evaluate("document.querySelector('[data-test=olcum-dugme]').getBoundingClientRect().height") >= 32, f"{ad} düğme dokunulabilir boyda")

                print(f"{ad} 2: 20 istekte biter")
                del API_CALLS[:]
                sayaclar = []
                if tema == "light" and vp["width"] == 390:
                    pg.expose_function("sayacKaydet", lambda t: sayaclar.append(t))
                    pg.evaluate("""() => new MutationObserver(() => { const e = document.querySelector('[data-test=olcum-sayac]'); if (e) window.sayacKaydet(e.textContent); })
                      .observe(document.querySelector('[data-test=olcum]'), { subtree: true, childList: true, characterData: true })""")
                pg.click("[data-test=olcum-dugme]")
                pg.wait_for_selector("[data-test=olcum-kart]", timeout=30000)
                g = olcum_postlari()
                check(OLCUM["istek"] == 20 and OLCUM["pay"] == 20 and [x["bas"] for x in g] == list(range(0, 200, 10)) and all(x["adet"] == 10 for x in g), f"{ad} 20 parça, pay 20 ({[x['bas'] for x in g]})")
                if sayaclar:
                    gorulen = sorted({int(m.group(1)) for t in sayaclar if (m := re.search(r"(\d+) / 200", t))})
                    check(set(range(10, 201, 10)) - {200} <= set(gorulen), f"{ad} sayaç 10'ar ilerledi ({gorulen})")
                kart = pg.inner_text("[data-test=olcum-kart]")
                check(pg.inner_text("[data-test=olcum-esik]") == "Eşik tuttu" and "%2,0" in kart and "%3,5" in kart and "6,2 saniye" in kart, f"{ad} tek kart: iki oran, süre, Eşik tuttu ({kart!r})")
                check(pg.locator("[data-test=olcum-kart]").count() == 1, f"{ad} tek kart")
                no_overflow(pg, f"{ad} ölçüm kartı")
                pg.locator("[data-test=olcum]").scroll_into_view_if_needed()
                shot(pg, f"olcum-bitti-{tema}-{vp['width']}", full=False)

                if tema == "light" and vp["width"] == 390:
                    print(f"{ad} 3: 70'te kesilir, yeniden açılınca 71'den sürer")
                    sifirla(kes=70); del API_CALLS[:]
                    ayarlar(pg, base)
                    pg.click("[data-test=olcum-dugme]")
                    pg.wait_for_selector("[data-test=olcum-hata]", timeout=30000)
                    check(OLCUM["sonraki"] == 70, f"{ad} sunucuda yer 70 ({OLCUM['sonraki']})")
                    pg.reload(); ayarlar(pg, base)
                    check(pg.inner_text("[data-test=olcum-dugme]").strip() == "Kaldığı yerden sürdür" and "70 / 200" in pg.inner_text("[data-test=olcum-sayac]"), f"{ad} 'Kaldığı yerden sürdür' + 70 / 200")
                    pg.click("[data-test=olcum-dugme]")
                    pg.wait_for_selector("[data-test=olcum-kart]", timeout=30000)
                    basl = [x["bas"] for x in olcum_postlari()]
                    check(basl == list(range(0, 80, 10)) + list(range(70, 200, 10)) and OLCUM["istek"] == 20 and OLCUM["pay"] == 20, f"{ad} kesilen parça yeniden, gerisi birer kez; sayılan istek 20 ({basl})")
                    shot(pg, "olcum-surdur", full=False)

                    print(f"{ad} 4: eşik tutmadı")
                    sifirla(ozet={"dogruya_yanlis_oran": 7.5, "yanlisa_dogru_oran": 2, "turler": {}, "p50_ms": 1400, "p95_ms": 9100, "zorunlu": [True, False], "ort_cagri": 1.4, "cevapsiz": 0})
                    ayarlar(pg, base); pg.click("[data-test=olcum-dugme]"); pg.wait_for_selector("[data-test=olcum-kart]", timeout=30000)
                    check(pg.inner_text("[data-test=olcum-esik]") == "Eşik tutmadı", f"{ad} 'Eşik tutmadı'")

                    print(f"{ad} 5: sağlayıcı kapalı / pay bitmiş")
                    for kip, beklenen in (("kapali", "kapalı"), ("pay", "hakkı doldu")):
                        sifirla(kip=kip); ayarlar(pg, base)
                        pg.click("[data-test=olcum-dugme]"); pg.wait_for_selector("[data-test=olcum-hata]")
                        h = pg.inner_text("[data-test=olcum-hata]")
                        check(beklenen in h and h.count(".") == 1 and not re.search(r"öde|satın|ücretli|abonelik|kredi|fatura", h, re.I) and OLCUM["pay"] == 0, f"{ad} {kip}: tek cümle, pay düşmedi ({h!r})")
                        check(pg.locator("[data-test=olcum-kart]").count() == 0, f"{ad} {kip}: kart yok")
                    shot(pg, "olcum-kapali", full=False)
                ctx.close(); b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
