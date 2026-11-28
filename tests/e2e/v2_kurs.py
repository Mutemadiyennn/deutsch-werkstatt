"""
Kurs kipi (K-02; PM-144 md. 2, PM-145 md. 2). Kabul listesi:
  1. Ben → "Kursum" satırı; Kursum ekranında yalnız bütün günleri pakette olan üniteler (Ü2: 64.–70. gün) + "Kurs yok"
  2. ünite seçilmeden 64. gün A1 kilidiyle kapalı; Ü2 seçilince 64. gün A1 sırası beklemeden açılır (gün kilidi açık sınanır)
  3. kurs günü değilse Bugün A1 yolunu verir; Kurs · Ünite 2 satırı bir dokunuş uzakta, dokununca Bugün ünitenin sıradaki gününü verir
  4. kurs gününde (bugünün hafta günü seçili) Bugün kendiliğinden ünitenin sıradaki gününü verir; BAŞLA o günü açar (kilit ekranı yok)
  5. Yol'da ünitenin haftası 'Kurs · Ünite 2 · açık' (kilitli değil), dokununca Bugün kurs hattında
  5b. kurs hattında A1 yolu bir dokunuş uzakta; "Kurs yok" seçilince 64. gün yeniden kilitli, Bugün'de kurs satırı yok
  6. kurulumda seviye tespiti bekleyen öğrencide de kurs hattı açılır (tespit A1 hattını bekletir, kursu değil)
  7. ünite bitmişse (64–70 kalıcı bitti) kurs gününde Bugün A1 yolunda, BAŞLA var; kurs satırı "Ünite 2 bitti" → Kursum;
     "Kurs yok" seçilince Yol'da bitmiş 10. hafta kilitli görünmez (inceleme #298 P1-1, P2-4)
  8. açık + koyu, 390 ve 430; taşma yok
  python3 tests/e2e/v2_kurs.py [--browser webkit] [--device "iPhone 15"] [--shots /tmp/shots]
"""
from playwright.sync_api import sync_playwright
from common import sekme_kok, serve, launch, new_page, login_onboard, check, finish, shot, no_overflow, content_file

PORT = 4263
KILIT_ACIK = "try { sessionStorage.setItem('e2e-gun-kilidi', 'acik'); } catch (e) {}"
BUGUN_ISO = "(() => ((new Date().getDay() + 6) % 7) + 1)()"


def kursum(pg, base):
    pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=today][aria-current=page]")
    sekme_kok(pg, "ben"); pg.wait_for_selector("[data-test=kursum-ac]")
    pg.click("[data-test=kursum-ac]"); pg.wait_for_selector("[data-test=kursum] [data-test=kurs-kural]")


def gun_sec(pg, iso, acik):
    sel = f"[data-test=kurs-gun][data-gun='{iso}']"
    if (pg.get_attribute(sel, "aria-pressed") == "true") != acik:
        pg.click(sel); pg.wait_for_function("([s, a]) => document.querySelector(s).getAttribute('aria-pressed') === a", arg=[sel, "true" if acik else "false"])


def bugun(pg, base):
    pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=bugun-yol]")
    pg.wait_for_selector("[data-test=bugun-yol] [data-test=m1-devam], [data-test=bugun-yol] [data-test=tespit-davet], [data-test=kurs-unite-bitti]", timeout=15000)


def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    idx = content_file("index.json")
    kurs = idx.get("kurs", [])
    check(any(u["unite"] == 2 and u["ilk"] == 64 and u["son"] == 70 for u in kurs), f"indekste Ü2 (64.–70. gün) ({kurs})")
    with sync_playwright() as p:
        for tema in ("light", "dark"):
            for vp in ({"width": 390, "height": 844}, {"width": 430, "height": 932}):
                ad = f"[{tema} {vp['width']}]"
                b, ctx = launch(p, color_scheme=tema, viewport=vp); ctx.add_init_script(KILIT_ACIK); pg = new_page(ctx)
                login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
                bugun_iso = pg.evaluate(BUGUN_ISO); baska = bugun_iso % 7 + 1
                print(f"{ad} 1: Ben → Kursum")
                kursum(pg, base)
                uniteler = pg.eval_on_selector_all("[data-test=kurs-unite]", "es => es.map((e) => Number(e.dataset.unite))")
                check(uniteler == [u["unite"] for u in kurs], f"{ad} Kursum yalnız paketteki tam üniteleri listeler ({uniteler})")
                check(pg.get_attribute("[data-test=kurs-unite-yok]", "aria-checked") == "true", f"{ad} taze cihazda 'Kurs yok' seçili")
                no_overflow(pg, f"{ad} Kursum")
                print(f"{ad} 2: ünite seçilmeden 64. gün kilitli")
                pg.goto(base + "#/akis/64"); pg.wait_for_selector("[data-test=gun-kilitli], [data-test=akis]", timeout=15000)
                check(pg.locator("[data-test=gun-kilitli]").count() == 1, f"{ad} kurs yokken 64. gün A1 kilidiyle kapalı")
                kursum(pg, base)
                pg.click("[data-test=kurs-unite][data-unite='2']")
                pg.wait_for_function("() => document.querySelector(\"[data-test=kurs-unite][data-unite='2']\").getAttribute('aria-checked') === 'true'")
                gun_sec(pg, baska, True); gun_sec(pg, bugun_iso, False)
                check("Ünite 2" in pg.inner_text("[data-test=kurs-kural]"), f"{ad} kural cümlesi seçilen üniteyi söyler ({pg.inner_text('[data-test=kurs-kural]')!r})")
                if vp["width"] == 430: shot(pg, f"kursum-{tema}")
                pg.goto(base + "#/akis/64"); pg.wait_for_selector("[data-test=gun-kilitli], [data-test=akis], [data-test=akis-hata]", timeout=15000)
                check(pg.locator("[data-test=gun-kilitli]").count() == 0, f"{ad} Ü2 seçilince 64. gün A1 sırası beklemeden açık")
                print(f"{ad} 2b: Yol'da ünitenin haftası kilitli görünmez")
                pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=yol]"); sekme_kok(pg, "yol")
                pg.wait_for_selector("[data-test=hafta-10]", timeout=15000)
                check(pg.get_attribute("[data-test=hafta-10]", "data-durum") == "kurs" and "Ünite 2" in pg.inner_text("[data-test=hafta-10]"), f"{ad} Yol: 10. hafta 'Kurs · Ünite 2 · açık' ({pg.inner_text('[data-test=hafta-10]')!r})")
                if vp["width"] == 430: shot(pg, f"yol-kurs-haftasi-{tema}")
                pg.click("[data-test=hafta-10]")
                pg.wait_for_selector("[data-test=bugun-yol][data-hat=kurs] [data-test=gun-64]", timeout=15000)
                check(True, f"{ad} Yol'daki kurs haftası Bugün'de kurs hattını açar")
                pg.evaluate("() => { for (const k of Object.keys(sessionStorage)) if (k.startsWith('kurs-hat:')) sessionStorage.removeItem(k); }")
                sekme_kok(pg, "ben")   # Bugün yeniden kurulsun (bugünkü elle seçim silindi)
                print(f"{ad} 3: kurs günü değil → A1 yolu, kurs bir dokunuş uzakta")
                bugun(pg, base)
                check(pg.get_attribute("[data-test=bugun-yol]", "data-hat") == "temel", f"{ad} kurs günü değilken temel hat")
                check(pg.locator("[data-test=gun-1]").count() == 1, f"{ad} temel hatta 1. gün")
                pg.wait_for_selector("[data-test=hat-kurs]")
                pg.wait_for_function("() => /64\\. gün/.test(document.querySelector('[data-test=hat-kurs]').innerText)", timeout=10000)
                check(True, f"{ad} 'Kurs · Ünite 2' satırı ünitenin sıradaki gününü söyler")
                alt = pg.evaluate("document.querySelector('[data-test=hat-kurs]').getBoundingClientRect().bottom")
                check(alt <= vp["height"], f"{ad} öbür hattın satırı ilk ekranda (alt {alt:.0f} ≤ {vp['height']})")
                if vp["width"] == 430: shot(pg, f"bugun-temel-kurs-satiri-{tema}")
                pg.click("[data-test=hat-kurs]")
                pg.wait_for_selector("[data-test=bugun-yol][data-hat=kurs] [data-test=gun-64] [data-test=m1-devam]", timeout=15000)
                check(pg.inner_text("[data-test=kurs-rozet]") == "Kurs · Ünite 2", f"{ad} kurs hattı rozeti")
                check(pg.locator("[data-test=m1-devam]").count() == 1, f"{ad} kurs hattında tek birincil eylem")
                print(f"{ad} 4: kurs günü → ünite kendiliğinden; BAŞLA açar")
                pg.evaluate("() => { for (const k of Object.keys(sessionStorage)) if (k.startsWith('kurs-hat:')) sessionStorage.removeItem(k); }")
                kursum(pg, base); gun_sec(pg, bugun_iso, True)
                bugun(pg, base)
                check(pg.get_attribute("[data-test=bugun-yol]", "data-hat") == "kurs", f"{ad} kurs gününde Bugün kendiliğinden kurs hattında")
                check(pg.locator("[data-test=gun-64]").count() == 1, f"{ad} kurs hattında ünitenin ilk günü (64)")
                no_overflow(pg, f"{ad} Bugün (kurs)")
                if vp["width"] == 430: shot(pg, f"bugun-kurs-{tema}")
                href = pg.get_attribute("[data-test=m1-devam]", "href")
                check("/64" in href, f"{ad} BAŞLA 64. günün adresi ({href})")
                pg.click("[data-test=m1-devam]")
                pg.wait_for_function("() => location.hash !== '#/today'")
                pg.wait_for_timeout(1500)
                check(pg.locator("[data-test=gun-kilitli], [data-test=gun-kilitli-tespit]").count() == 0, f"{ad} BAŞLA kilit ekranına düşmez ({pg.evaluate('location.hash')})")
                print(f"{ad} 5: A1 yolu bir dokunuş; 'Kurs yok' geri alır")
                bugun(pg, base)
                pg.click("[data-test=hat-temel]")
                pg.wait_for_selector("[data-test=bugun-yol][data-hat=temel] [data-test=gun-1]", timeout=15000)
                check(True, f"{ad} kurs hattından A1 yoluna bir dokunuş")
                kursum(pg, base); pg.click("[data-test=kurs-unite-yok]")
                pg.wait_for_function("() => document.querySelector('[data-test=kurs-unite-yok]').getAttribute('aria-checked') === 'true'")
                pg.goto(base + "#/akis/64"); pg.wait_for_selector("[data-test=gun-kilitli], [data-test=akis]", timeout=15000)
                check(pg.locator("[data-test=gun-kilitli]").count() == 1, f"{ad} 'Kurs yok' → 64. gün yeniden kilitli")
                bugun(pg, base)
                check(pg.locator("[data-test=hat-kurs], [data-test=hat-temel]").count() == 0, f"{ad} kurs yokken Bugün'de hat satırı yok")
                b.close()
        print("[tespit] 6: seviye tespiti bekleyen öğrencide kurs hattı")
        b, ctx = launch(p); ctx.add_init_script(KILIT_ACIK)
        # üretimdeki gibi bütün günler akışla (policy.akis.gunler = "hepsi"): BAŞLA 64. günün akışını açar
        ctx.add_init_script("try { sessionStorage.setItem('e2e-akis-gunler', JSON.stringify('hepsi')); } catch (e) {}"); pg = new_page(ctx)
        login_onboard(pg, PORT, tespit=True)
        pg.goto(base + "#/ben/kurs"); pg.wait_for_selector("[data-test=kursum] [data-test=kurs-kural]")
        pg.click("[data-test=kurs-unite][data-unite='2']"); gun_sec(pg, pg.evaluate(BUGUN_ISO), True)
        bugun(pg, base)
        check(pg.get_attribute("[data-test=bugun-yol]", "data-hat") == "kurs" and pg.locator("[data-test=gun-64] [data-test=m1-devam]").count() == 1, "[tespit] kurs gününde ünite tespit beklemeden açık")
        href = pg.get_attribute("[data-test=m1-devam]", "href")
        check(href.startswith("#/akis/64"), f"[tespit] üretim düzeninde BAŞLA 64. günün akışı ({href})")
        pg.click("[data-test=m1-devam]")
        pg.wait_for_selector("[data-test=gun-kilitli], [data-test=gun-kilitli-tespit], [data-test=akis-durak-basla], [data-test=akis-degil], [data-test=akis] button", timeout=20000)
        check(pg.locator("[data-test=gun-kilitli], [data-test=gun-kilitli-tespit], [data-test=akis-degil]").count() == 0 and pg.locator("[data-test=akis]").count() == 1, f"[tespit] 64. günün akışı açıldı, tespit kapısına takılmadı ({pg.evaluate('location.hash')})")
        shot(pg, "kurs-akis-64")
        b.close()
        print("[bitti] 7: ünite bitmiş öğrenci")
        b, ctx = launch(p, viewport={"width": 430, "height": 932}); ctx.add_init_script(KILIT_ACIK); pg = new_page(ctx)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        pg.evaluate("""async () => { const d = await new Promise((ok, no) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); q.onerror = no; });
          await new Promise((ok, no) => { const t = d.transaction('meta', 'readwrite'); for (let g = 64; g <= 70; g++) t.objectStore('meta').put({ key: 'm1:gun:' + g, value: '2026-11-20T09:00:00.000Z' });
            t.oncomplete = ok; t.onerror = no; }); d.close(); }""")
        pg.goto(base + "#/ben/kurs"); pg.reload(); pg.wait_for_selector("[data-test=kursum] [data-test=kurs-kural]")
        pg.click("[data-test=kurs-unite][data-unite='2']"); gun_sec(pg, pg.evaluate(BUGUN_ISO), True)
        bugun(pg, base)
        pg.wait_for_selector("[data-test=kurs-unite-bitti]", timeout=15000)
        check(pg.get_attribute("[data-test=bugun-yol]", "data-hat") == "temel", "[bitti] ünite bitmişken kurs gününde Bugün A1 yolunda")
        check(pg.locator("[data-test=gun-1] [data-test=m1-devam]").count() == 1, "[bitti] tek birincil eylem: A1'in BAŞLA'sı (bitmiş 70. gün gösterilmez)")
        check(pg.locator("[data-test=gun-70]").count() == 0, "[bitti] bitmiş 70. gün Bugün'de yok")
        y_satir = pg.evaluate("document.querySelector('[data-test=kurs-unite-bitti]').getBoundingClientRect().bottom")
        check(y_satir <= 932, f"[bitti] 'Ünite 2 bitti' satırı ilk ekranda (alt {y_satir:.0f} ≤ 932)")
        shot(pg, "bugun-unite-bitti", full=False)
        pg.click("[data-test=kurs-unite-bitti]"); pg.wait_for_selector("[data-test=kursum]")
        pg.click("[data-test=kurs-unite-yok]")
        pg.wait_for_function("() => document.querySelector('[data-test=kurs-unite-yok]').getAttribute('aria-checked') === 'true'")
        pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=yol]"); sekme_kok(pg, "yol"); pg.wait_for_selector("[data-test=hafta-10]", timeout=15000)
        check(pg.get_attribute("[data-test=hafta-10]", "data-durum") == "bitti", f"[bitti] 'Kurs yok' sonrası Yol'da bitmiş 10. hafta kilitli değil ({pg.get_attribute('[data-test=hafta-10]', 'data-durum')})")
        check(pg.get_attribute("[data-test=hafta-9]", "data-durum") == "kilitli", "[bitti] A1 sırası değişmedi: 9. hafta hâlâ kilitli")
        b.close()
    srv.shutdown() if hasattr(srv, "shutdown") else None
    finish()


if __name__ == "__main__":
    main()
