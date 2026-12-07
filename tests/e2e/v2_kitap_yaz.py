"""
K-13 Ek md. 1 (hedef 17): soru soru yazma. Tasarım kataloğunun kitap bölümünde (`?kitap#/tasarim`, `kitap-yaz-soru-ilk`: üç soru,
üç kalıp; gönderince adım kilitlenir), e2e derlemesi, sahte sunucu, yapay zekâ yok. Ölçer:
  1. açılışta yalnız ilk soru görünür (soru şeridi 3 çip, "Soru 1" seçili), örnek cevap kapalı, ana eylem "Sıradaki soru" ve boşken soluk,
  2. "Örnek cevap" o sorunun cümlesini açar ve kapatır (bütün örnek metin değil),
  3. kalıba dokununca alana yazılır ve kalıp "kullanıldı" olur,
  4. cevap gönderilince ikinci soru gelir, önceki cevap soluk balonda, alan boşalır; son soruda düğme "Gönder",
  5. son cevapla adım kilitlenir: "Senin metnin" üç cevabı satır satır taşır, çevrimdışı notu var,
  6. ana eylem ve soru balonu 375×667, 393×852, 430×932'de görünür; açık ve koyu temada konsol hatası 0; görüntüler `--out` klasörüne.
  python3 tests/e2e/v2_kitap_yaz.py [--out /tmp/kitap_yaz] [--browser webkit]
"""
import os
from playwright.sync_api import sync_playwright
from common import serve, arg, check, finish

PORT = int(os.environ.get("PORT", "4267"))
OUT = arg("--out", "/tmp/kitap_yaz")
TARAYICI = arg("--browser", "chromium")
ILK = "[data-ornek=kitap-yaz-soru-ilk]"
CEVAPLAR = ["Ja, ich habe zwei Kinder.", "Mein Lieblingswort ist Brezel.", "Am Wochenende schlafe ich lange."]

def gorunur_mu(pg, sel):
    """öğe görünür alanda mı (kaydırmadan sonra bile katalogda değil; burada öğenin kendi kutusu ekranın içinde mi)"""
    return pg.evaluate("""(s) => { const e = document.querySelector(s); if (!e) return false; e.scrollIntoView({ block: 'center' });
      const r = e.getBoundingClientRect(); return r.width > 0 && r.height >= 44 && r.top >= 0 && r.bottom <= innerHeight; }""", sel)

os.makedirs(OUT, exist_ok=True)
HATA = []
with sync_playwright() as p:
    serve(PORT)
    tarayici = getattr(p, TARAYICI).launch()
    for sema in ("light", "dark"):
        ad = "acik" if sema == "light" else "koyu"
        ctx = tarayici.new_context(viewport={"width": 430, "height": 932}, device_scale_factor=1, has_touch=True, color_scheme=sema, reduced_motion="reduce", locale="tr-TR", service_workers="block")
        pg = ctx.new_page()
        pg.on("console", lambda m: HATA.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        pg.on("pageerror", lambda e: HATA.append(str(e)))
        pg.goto(f"http://127.0.0.1:{PORT}/?kitap#/tasarim"); pg.wait_for_selector(ILK)
        pg.evaluate("() => document.fonts && document.fonts.ready"); pg.wait_for_timeout(300)
        k = pg.locator(ILK)
        # 1. açılış
        check(k.locator("[data-test=soru-cip]").count() == 3, f"{ad}: soru şeridinde 3 çip")
        check(k.locator("[data-test=soru-cip]").nth(0).inner_text().strip() == "Soru 1", f"{ad}: ilk çip 'Soru 1'")
        check(k.locator("[data-test=soru]").count() == 1 and "Kinder" in k.locator("[data-test=soru]").inner_text(), f"{ad}: yalnız ilk soru görünür")
        check(k.locator("[data-test=model]").count() == 0, f"{ad}: örnek cevap kapalı")
        dugme = k.locator("[data-test=kontrol]")
        check(dugme.inner_text().strip() == "Sıradaki soru" and dugme.get_attribute("data-hazir") == "0", f"{ad}: boşken 'Sıradaki soru' soluk")
        k.scroll_into_view_if_needed(); k.screenshot(path=os.path.join(OUT, f"yaz-soru-{ad}-ilk.png"))
        # 2. örnek cevap o sorunun cümlesi
        k.locator("[data-test=ornek-ac]").tap(); pg.wait_for_timeout(100)
        m = k.locator("[data-test=model]").inner_text()
        check("Ich habe zwei Kinder." in m and "Schmetterling" not in m, f"{ad}: örnek cevap yalnız bu sorunun cümlesi")
        k.locator("[data-test=ornek-ac]").tap(); pg.wait_for_timeout(100)
        check(k.locator("[data-test=model]").count() == 0, f"{ad}: örnek cevap yeniden kapandı")
        # 4. üç soruyu cevapla (ikincide kalıpla)
        for i, c in enumerate(CEVAPLAR):
            alan = k.locator("[data-test=yaz-alan]")
            if i == 1:
                kal = k.locator("[data-test=kalip]").nth(0)
                kal.tap(); pg.wait_for_timeout(100)
                check(alan.input_value().startswith("Mein Lieblingswort ist"), f"{ad}: kalıp alana yazıldı")
                check(kal.get_attribute("data-kullanildi") == "1", f"{ad}: kullanılan kalıp işaretli")
                k.screenshot(path=os.path.join(OUT, f"yaz-soru-{ad}-orta.png"))
            alan.fill(c)
            beklenen = "Gönder" if i == 2 else "Sıradaki soru"
            check(dugme.inner_text().strip() == beklenen and dugme.get_attribute("data-hazir") == "1", f"{ad}: soru {i + 1}: düğme '{beklenen}' ve hazır")
            dugme.tap(); pg.wait_for_timeout(150)
            if i < 2:
                check(k.locator("[data-test=soru-serit]").get_attribute("data-soru") == str(i + 1), f"{ad}: {i + 2}. soru geldi")
                check(c in k.locator("[data-test=onceki-cevap]").inner_text(), f"{ad}: önceki cevap soluk balonda")
                check(k.locator("[data-test=yaz-alan]").input_value() == "", f"{ad}: alan boşaldı")
                check(k.locator("[data-test=soru-cip]").nth(i).get_attribute("class").find("dogru") >= 0, f"{ad}: biten sorunun çipi tikli")
        # 5. kilit: üç cevap satır satır
        pg.wait_for_selector(f"{ILK} [data-test=yaz-sonuc]")
        metin = k.locator("[data-test=yaz-sonuc] .kt-yaz-metin").inner_text()
        check(all(c in metin for c in CEVAPLAR) and metin.count("\n") >= 2, f"{ad}: 'Senin metnin' üç cevabı satır satır taşır")
        check(k.locator("[data-test=yaz-cevrimdisi]").count() == 1, f"{ad}: yapay zekâsız geri bildirim notu")
        k.screenshot(path=os.path.join(OUT, f"yaz-soru-{ad}-son.png"))
        # 6. üç boyutta ana eylem ve soru balonu görünür
        for w, h in [(375, 667), (393, 852), (430, 932)]:
            pg.set_viewport_size({"width": w, "height": h}); pg.wait_for_timeout(150)
            ikinci = "[data-ornek=kitap-yaz-soru-orta]"
            check(gorunur_mu(pg, f"{ikinci} [data-test=kontrol]"), f"{ad} {w}×{h}: ana eylem görünür ve ≥44 px")
            check(gorunur_mu(pg, f"{ikinci} [data-test=soru] .kit-balon"), f"{ad} {w}×{h}: soru balonu görünür")
        ctx.close()
    tarayici.close()
print(f"konsol hatası: {len(HATA)}", HATA[:3])
check(not HATA, "konsol hatası yok")
finish()
