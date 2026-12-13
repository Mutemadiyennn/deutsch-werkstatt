"""
K-13 Ek md. 1 (hedef 17): soru soru yazma. Tasarım kataloğunun kitap bölümünde (`?kitap#/tasarim`, `kitap-yaz-soru-ilk`: üç soru,
üç kalıp; gönderince adım kilitlenir), e2e derlemesi, sahte sunucu, yapay zekâ yok. Ölçer:
  1. açılışta yalnız ilk soru görünür (soru şeridi 3 çip, "Soru 1" seçili), örnek cevap kapalı, ana eylem "Sıradaki soru" ve boşken soluk,
  2. "Örnek cevap" o sorunun cümlesini açar ve kapatır (bütün örnek metin değil),
  3. kalıba dokununca alana yazılır ve kalıp "kullanıldı" olur,
  4. cevap gönderilince ikinci soru gelir, önceki cevap soluk balonda, alan boşalır; son soruda düğme "Gönder",
  5. son cevapla adım kilitlenir: "Senin metnin" üç cevabı satır satır taşır, çevrimdışı notu var,
  6. ana eylem ve soru balonu 375×667, 393×852, 430×932'de görünür; açık ve koyu temada konsol hatası 0; görüntüler `--out` klasörüne.
K-23 (Y-kuralları y4, önceki yazı üstte): oynatıcıda sahte ünite 6 (`#/kitap/ornek/6/A`; üç yazma adımı, ikisi `yaz.onceki` ile ilkine dayanır):
  7. öğrenci yazdıysa: düzeltme adımında kart "Senin metnin" ve öğrencinin metni, alan o metinle dolu; soru soru adımında kart yine
     öğrencinin metni, alan boş, soru şeridi yerinde,
  8. öğrenci yazmadıysa (ikinci ekrandan başlanır, kayıt yok; kayıt alınamayan cihaz): kart o adımın modeli, "Örnek" etiketli; alan boş,
  9. iki durumda 375×667 ve 393×852'de sayfa ve gövde kaymaz, yatay taşma yok, ana eylem ve kart görünür; konsol hatası 0.
  python3 tests/e2e/v2_kitap_yaz.py [--out /tmp/kitap_yaz] [--browser webkit]
"""
import os
from playwright.sync_api import sync_playwright
from common import serve, arg, check, finish, launch, new_page, login_onboard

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

    # ---- K-23: önceki yazı üstte (oynatıcı, sahte ünite 5) ----
    KENDI = "Am Samstag ich war im Park mit meine Freundin. Am Sonntag habe ich gekocht Suppe."
    MODEL = "Am Samstag war ich im Park."
    KAYITSIZ = "try { delete window.MediaRecorder; } catch (e) {}"
    OLC = """() => { const d = document.documentElement, g = document.querySelector('.kt-govde');
      const gor = (s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight + 0.5; };
      return { sayfa: d.scrollHeight - innerHeight, yatay: d.scrollWidth - innerWidth, govde: g ? g.scrollHeight - g.clientHeight : 0,
        kart: gor('[data-test=onceki-yazi]'), ana: gor('.kt-govde [data-test=kontrol], .kt-govde [data-test=submit]') }; }"""
    def kaymaz(pg, ad):
        for w, h in [(375, 667), (393, 852)]:
            pg.set_viewport_size({"width": w, "height": h}); pg.wait_for_timeout(250)
            o = pg.evaluate(OLC)
            check(o["sayfa"] <= 1 and o["govde"] <= 1 and o["yatay"] <= 1, f"{ad} {w}×{h}: sayfa ve gövde kaymaz ({o['sayfa']}, {o['govde']}, yatay {o['yatay']})")
            check(o["kart"] and o["ana"], f"{ad} {w}×{h}: önceki yazı kartı ve ana eylem görünür")
            pg.screenshot(path=os.path.join(OUT, f"onceki-{ad}-{w}.png"))
        pg.set_viewport_size({"width": 430, "height": 932}); pg.wait_for_timeout(150)
    def etiket(pg):
        return (pg.locator("[data-test=onceki-yazi] .kit-onceki-etiket").text_content() or "").strip()
    def kart(pg):
        k = pg.locator("[data-test=onceki-yazi]")
        return k.get_attribute("data-ornek"), k.inner_text()
    for sema in ("light", "dark"):
        ad = "acik" if sema == "light" else "koyu"
        # 7. öğrenci yazdı
        b, ctx = launch(p, color_scheme=sema, viewport={"width": 430, "height": 932})
        pg = new_page(ctx); login_onboard(pg, PORT)
        pg.on("console", lambda m: HATA.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        pg.goto(f"http://127.0.0.1:{PORT}/#/kitap/ornek/6/A"); pg.wait_for_selector("[data-test=yaz-alan]")
        check(pg.locator("[data-test=onceki-yazi]").count() == 0, f"{ad}: alanı olmayan ilk yazma adımında kart yok (bugünkü düzen)")
        pg.fill("[data-test=yaz-alan]", KENDI); pg.tap(".kt-govde [data-test=kontrol]")
        pg.wait_for_selector("[data-test=devam]"); pg.tap("[data-test=devam]")
        pg.wait_for_selector("[data-test=onceki-yazi][data-ornek='0']", timeout=10000)
        o, m = kart(pg)
        check(o == "0" and etiket(pg) == "Senin metnin", f"{ad}: düzeltme adımında kart 'Senin metnin'")
        check(KENDI.split(".")[0] in m.replace("\u00a0", " ") and MODEL not in m, f"{ad}: kart öğrencinin metnini taşır (model değil)")
        # K-94: alan, kart geldikten bir çizim sonra dolar (etki); hemen okumak üç koşudan birinde boş alan görüyordu (ana dalda da)
        try: pg.wait_for_function("(k) => { const e = document.querySelector('[data-test=yaz-alan]'); return !!e && e.value === k; }", arg=KENDI, timeout=5000)
        except Exception: pass
        check(pg.locator("[data-test=yaz-alan]").input_value() == KENDI, f"{ad}: düzeltme adımında alan öğrencinin metniyle dolu açılır")
        pg.screenshot(path=os.path.join(OUT, f"onceki-kendi-{ad}.png"))
        kaymaz(pg, f"kendi-{ad}")
        pg.tap(".kt-govde [data-test=kontrol]"); pg.wait_for_selector("[data-test=devam]"); pg.tap("[data-test=devam]")
        pg.wait_for_selector("[data-test=soru-serit]"); pg.wait_for_selector("[data-test=onceki-yazi][data-ornek='0']", timeout=10000)
        o, m = kart(pg)
        check(o == "0" and KENDI.split(".")[0] in m.replace("\u00a0", " "), f"{ad}: soru soru adımında kart yine öğrencinin metni")
        check(pg.locator("[data-test=yaz-alan]").input_value() == "", f"{ad}: düzeltme olmayan adımda alan boş")
        pg.screenshot(path=os.path.join(OUT, f"onceki-soru-{ad}.png"))
        kaymaz(pg, f"soru-{ad}")
        ctx.close(); b.close()
        # 8. öğrenci yazmadı (kayıt yok; kayıt alınamayan cihaz)
        b, ctx = launch(p, color_scheme=sema, viewport={"width": 430, "height": 932})
        ctx.add_init_script(KAYITSIZ)
        pg = new_page(ctx); login_onboard(pg, PORT)
        pg.on("console", lambda m: HATA.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        pg.evaluate("() => sessionStorage.setItem('e2e-kitap-ekran', '1')")
        pg.goto("about:blank"); pg.goto(f"http://127.0.0.1:{PORT}/#/kitap/ornek/6/A")
        pg.wait_for_selector("[data-test=onceki-yazi]")
        pg.wait_for_timeout(400)
        o, m = kart(pg)
        check(o == "1" and etiket(pg) == "Örnek" and MODEL in m.replace("\u00a0", " "), f"{ad}: yazmamışsa kart modeli 'Örnek' etiketiyle taşır")
        check(pg.locator("[data-test=yaz-alan]").input_value() == "", f"{ad}: model alana konmaz (alan boş)")
        pg.screenshot(path=os.path.join(OUT, f"onceki-ornek-{ad}.png"))
        kaymaz(pg, f"ornek-{ad}")
        pg.set_viewport_size({"width": 375, "height": 667}); pg.wait_for_timeout(250)
        mt = pg.locator("[data-test=onceki-metin]")
        check(mt.get_attribute("data-tasar") == "1" and mt.get_attribute("role") == "button", f"{ad} 375×667: sığmayan metin soluklaşır ve dokunulabilir")
        mt.tap(); pg.wait_for_timeout(150)
        check("acik" in (pg.locator("[data-test=onceki-yazi]").get_attribute("class") or "") and mt.get_attribute("aria-expanded") == "true", f"{ad} 375×667: dokununca metnin tamamı açılır")
        pg.screenshot(path=os.path.join(OUT, f"onceki-ornek-{ad}-375-acik.png"))
        ctx.close(); b.close()
print(f"konsol hatası: {len(HATA)}", HATA[:3])
check(not HATA, "konsol hatası yok")
finish()
