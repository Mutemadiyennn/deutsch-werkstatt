"""
B12 3. parça: seçilmiş açık fotoğraf (content/v2/media/foto/acik.json → paket foto.json) kartta atıfla görünür.
  - foto.json yönlendirmeyle 1. günün ilk kartına ("der Montag") bir kayıt verir; görsel isteği sahte JPEG'le cevaplanır
  - tanıtım kartında fotoğraf `data-kaynak=secim`; kartta atıf satırı yok, yazar + lisans + kaynak sayfası Ayarlar › Kaynaklar'da
    (PM #351 bakışı md. 1; lisans gereği her gösterilen görselin ve klibin atfı Kaynaklar listesinde)
  - görsel yüklenirken yer ayrılır ama boş gri kutu görünmez (saydam), gelince düzen kaymaz; yüklenemezse alan kalkar (inceleme #351 P2-3)
  - medya dalının fotoğrafı yerel yoldan (content/<sürüm>/media/<ad>) gelir (PM 7055725467 md. 4)
  - kayıt yoksa (boş foto.json) fotoğraf alanı yok (sunucu yapılandırılmamış e2e'de arama da yok)
python3 tests/e2e/v2_foto.py [--browser webkit] [--device "iPhone 15"]
"""
import base64, json, os
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, raf_bagla, RAF_PAROLA

PORT = 4214
JPEG = base64.b64decode("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=")
KAYIT = {"lx:Montag#kart": {"src": "https://foto.example/montag.jpg", "sinif": "acik", "yazar": "Örnek Yazar, çok uzun bir yazar adı ki satıra sığmasın diye uzatıldı", "lisans": "CC BY 2.0", "lisans_url": "https://creativecommons.org/licenses/by/2.0", "sayfa": "https://commons.wikimedia.org/wiki/File:X.jpg"}}

def kaynaklar(pg, base):
    """Ayarlar › Kaynaklar listesinin satırları: [{metin, hrefs, tur}]"""
    pg.goto(base + "#/ben/ayarlar"); pg.wait_for_selector("[data-test=kaynaklar-gorsel]", timeout=15000)
    pg.evaluate("() => { const d = document.querySelector('[data-test=kaynaklar-gorsel]'); d.open = true; d.dispatchEvent(new Event('toggle')); }")
    pg.wait_for_selector("[data-test=kaynak-satir]")
    return pg.evaluate("() => [...document.querySelectorAll('[data-test=kaynak-satir]')].map((li) => ({ metin: li.innerText, tur: li.dataset.tur, hrefs: [...li.querySelectorAll('a')].map((a) => a.href) }))")

def kaynakta(satirlar, yazar, lisans, sayfa):
    return any(yazar in r["metin"] and lisans in r["metin"] and any(sayfa in h for h in r["hrefs"]) for r in satirlar)

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        for dolu in (True, False, "bozuk"):
            b, ctx = launch(p); pg = new_page(ctx)
            pg.route("**/foto.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"surum": 1, "foto": KAYIT if dolu else {}})))
            pg.route("https://foto.example/**", (lambda r: r.fulfill(status=404, body="")) if dolu == "bozuk" else (lambda r: r.fulfill(status=200, content_type="image/jpeg", body=JPEG)))
            login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
            pg.goto(base + "#/garden/1"); pg.wait_for_selector("[data-test=garden-intro]")
            if dolu == "bozuk":
                pg.wait_for_timeout(1200)
                check(pg.locator("[data-test=garden-intro] [data-test=foto]").count() == 0, "fotoğraf yüklenemezse alan kalkar (altyazı tek başına kalmaz)")
            elif dolu:
                pg.wait_for_selector("[data-test=garden-intro] [data-test=foto]")
                f = pg.locator("[data-test=garden-intro] [data-test=foto]")
                cap = f.inner_text()
                check(f.get_attribute("data-kaynak") == "secim" and cap.strip() == "" and f.locator("figcaption").count() == 0, f"seçilmiş açık fotoğraf kartta, atıf satırı yok ({cap!r}; PM #351 md. 1)")
                check(pg.locator("[data-test=garden-intro] [data-test=foto-atif], [data-test=garden-intro] figcaption").count() == 0 and "CC BY" not in pg.inner_text("[data-test=garden-intro]"), "tanıtım ekranında lisans/atıf metni yok")
                check(bool(f.locator("img").get_attribute("alt")), "fotoğrafta Türkçe alt metin")
                sat = kaynaklar(pg, base)
                check(kaynakta(sat, "Örnek Yazar", "CC BY 2.0", "commons.wikimedia.org/wiki/File:X.jpg") and any("creativecommons.org" in h for r in sat if "Örnek Yazar" in r["metin"] for h in r["hrefs"]),
                      f"gösterilen fotoğrafın atfı (yazar, lisans bağlantısı, kaynak sayfa) Ayarlar › Kaynaklar'da ({len(sat)} satır)")
            else:
                pg.wait_for_timeout(800)
                check(pg.locator("[data-test=garden-intro] [data-test=foto]").count() == 0, "kayıt yoksa fotoğraf alanı yok")
            b.close()
        # inceleme #351 P2-3 (PM #351 bakışı md. 2 + #121 P1-3): görsel yanıtı gecikirken yer ayrılır (gelince düzen kaymaz) ama boş gri
        # kutu görünmez (yer tutucu saydam, görsel görünmez); gelince yumuşakça belirir, alanın yüksekliği ve altındaki öğenin yeri değişmez
        b, ctx = launch(p); pg = new_page(ctx)
        bekleyen = []
        pg.route("**/foto.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"surum": 1, "foto": KAYIT})))
        pg.route("https://foto.example/**", lambda r: bekleyen.append(r))
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        pg.goto(base + "#/garden/1"); pg.wait_for_selector("[data-test=garden-intro]")
        pg.wait_for_selector("[data-test=garden-intro] [data-test=foto]", state="attached", timeout=8000)
        pg.wait_for_timeout(600)
        OLC = """() => { const f = document.querySelector('[data-test=garden-intro] [data-test=foto]'); const i = f.querySelector('img'); const b = f.getBoundingClientRect();
          const sonra = f.nextElementSibling || f.parentElement.nextElementSibling; const fs = getComputedStyle(f), is = getComputedStyle(i);
          return { h: Math.round(b.height), hazir: f.dataset.hazir, gor: fs.display, zemin: fs.backgroundColor, izemin: is.backgroundColor, opak: +is.opacity, alt: sonra ? Math.round(sonra.getBoundingClientRect().top) : null }; }"""
        r = pg.evaluate(OLC)
        saydam = lambda c: c in ("rgba(0, 0, 0, 0)", "transparent")
        check(bool(bekleyen) and r["hazir"] == "0" and r["h"] > 40 and saydam(r["zemin"]) and saydam(r["izemin"]) and r["opak"] == 0,
              f"görsel yüklenirken yer ayrılır, boş gri kutu yok (saydam, görsel görünmez) ({r}, istek {len(bekleyen)})")
        shot(pg, "foto-yuklenirken", full=False)
        for x in bekleyen: x.fulfill(status=200, content_type="image/jpeg", body=JPEG)
        pg.wait_for_function("() => document.querySelector('[data-test=garden-intro] [data-test=foto]')?.dataset.hazir === '1'", timeout=8000)
        pg.wait_for_timeout(400)
        r2 = pg.evaluate(OLC)
        check(r2["opak"] == 1 and r2["h"] == r["h"] and r2["alt"] == r["alt"], f"görsel gelince belirir; alan yüksekliği ve altındaki öğenin yeri değişmez (önce {r['h']}/{r['alt']}, sonra {r2['h']}/{r2['alt']})")
        shot(pg, "foto-yuklu", full=False)
        b.close()
        # inceleme #351 P2-4: sunucu aramasından gelen (haritada olmayan) fotoğraf gösterilince atfı (yazar, Pexels lisansı, kaynak sayfa) Kaynaklar'da
        b, ctx = launch(p); pg = new_page(ctx)
        pg.route("**/foto.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"surum": 1, "foto": {}})))
        ARAMA = {"id": 4242, "src": "https://images.pexels.example/4242.jpg", "w": 600, "h": 400, "alt": "", "credit": "Arama Fotoğrafçısı", "url": "https://www.pexels.com/photo/4242/"}
        CORS = {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"}
        pg.route("**/v1/photos**", lambda r: r.fulfill(status=200, headers=CORS, body=json.dumps({"q": "x", "photos": [ARAMA]})) if r.request.method != "OPTIONS" else r.fulfill(status=204, headers={**CORS, "Access-Control-Allow-Headers": "Authorization, Content-Type"}))
        pg.route("https://images.pexels.example/**", lambda r: r.fulfill(status=200, content_type="image/jpeg", body=JPEG))
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        # haritada kaydı olmayan, arama sözcüğü (img) olan kart: "Fotoğraftaki ne?" sorusu sunucu aramasıyla fotoğraf getirir
        pg.evaluate("() => { sessionStorage.setItem('e2e-kart', 'lx:Haus'); sessionStorage.setItem('e2e-tur', 'photo_say'); }")
        pg.goto(base + "#/garden/1"); pg.wait_for_selector("[data-test=gq-photo_say]", timeout=15000)
        pg.wait_for_function("() => document.querySelector('[data-test=gq-photo_say] [data-test=foto]')?.dataset.hazir === '1'", timeout=10000)
        f = pg.locator("[data-test=gq-photo_say] [data-test=foto]")
        check(f.get_attribute("data-kaynak") == "arama" and f.locator("figcaption").count() == 0, "aramadan gelen fotoğraf kartta, atıf satırı yok")
        sat = kaynaklar(pg, base)
        check(kaynakta(sat, "Arama Fotoğrafçısı", "Pexels Lisansı", "pexels.com/photo/4242") and any("pexels.com/license" in h for r in sat if "Arama Fotoğrafçısı" in r["metin"] for h in r["hrefs"]),
              f"aramadan gelen fotoğrafın atfı Kaynaklar'da, lisans bağlantısıyla ({[r['metin'][:50] for r in sat if 'Arama' in r['metin']]})")
        b.close()
        # md. 1 video kolu (klibin atfı Kaynaklar'da) örnek gün paketine bağlı: v2_medya.py sınar
        # #137 P2-2: "Fotoğraftaki ne?" sorusunda seçilmiş fotoğraf görünür; P2-1: görsel yüklenemezse başlık fotoğrafsız biçime döner
        for bozuk in (False, True):
            b, ctx = launch(p); pg = new_page(ctx)
            pg.route("**/foto.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"surum": 1, "foto": KAYIT})))
            pg.route("https://foto.example/**", (lambda r: r.fulfill(status=404, body="")) if bozuk else (lambda r: r.fulfill(status=200, content_type="image/jpeg", body=JPEG)))
            login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
            pg.evaluate("() => { sessionStorage.setItem('e2e-kart', 'lx:Montag'); sessionStorage.setItem('e2e-tur', 'photo_say'); }")
            pg.goto(base + "#/garden/1"); pg.wait_for_selector("[data-test=gq-photo_say]")
            if bozuk:
                try: pg.wait_for_function("() => /^Almanca söyle ya da yaz$/.test(document.querySelector('[data-test=foto-soru-baslik]')?.textContent || '')", timeout=8000)
                except Exception: pass
                bas = pg.text_content("[data-test=foto-soru-baslik]")
                ipucu = pg.text_content("[data-test=gq-photo_say] .de-lg") if pg.locator("[data-test=gq-photo_say] .de-lg").count() else ""
                check(pg.locator("[data-test=gq-photo_say] [data-test=foto]").count() == 0 and bas == "Almanca söyle ya da yaz" and "(der, die ya da das ile)" in ipucu,
                      f"görsel yüklenemezse soru Türkçe → Almanca biçiminde ({bas!r}, {ipucu!r})")
            else:
                pg.wait_for_selector("[data-test=gq-photo_say] [data-test=foto]")
                f = pg.locator("[data-test=gq-photo_say] [data-test=foto]")
                bas = pg.text_content("[data-test=foto-soru-baslik]")
                check(f.get_attribute("data-kaynak") == "secim" and "Fotoğraftaki ne?" in bas, f"soruda seçilmiş fotoğraf, başlık 'Fotoğraftaki ne?' ({f.get_attribute('data-kaynak')}, {bas!r})")
            b.close()
        # PM 7055725467 md. 4: medya dalının fotoğrafı pakette, yerel yoldan (content/<sürüm>/media/<ad>); şema göreli yolu kabul eder
        b, ctx = launch(p); pg = new_page(ctx)
        yerel = {"lx:Montag#kart": {**KAYIT["lx:Montag#kart"], "src": "content/e2eyerel/media/montag.jpg"}}
        pg.route("**/foto.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"surum": 1, "foto": yerel})))
        pg.route("**/content/e2eyerel/media/montag.jpg", lambda r: r.fulfill(status=200, content_type="image/jpeg", body=JPEG))
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        pg.goto(base + "#/garden/1"); pg.wait_for_selector("[data-test=garden-intro]")
        try: pg.wait_for_selector("[data-test=garden-intro] [data-test=foto] img", timeout=8000)
        except Exception: pass
        f = pg.locator("[data-test=garden-intro] [data-test=foto]")
        src = f.locator("img").get_attribute("src") if f.count() else None
        check(f.count() == 1 and f.get_attribute("data-kaynak") == "secim" and (src or "").endswith("content/e2eyerel/media/montag.jpg"), f"yerel yollu açık fotoğraf kartta ({src})")
        b.close()
        # PM 7088230583 md. 3: raf açıkken kartın fotoğrafı önce raftan (kayit.json → kart["lx:X#kart"].dosya; anahtarla, blob:),
        # atıf rafın; raf dosyası gelmezse açık fotoğraf; raf ulaşılamazsa (önbellek boş) açık fotoğraf, ekran beklemez
        # "raf-cachesiz": Cache Storage'ı olmayan tarayıcı (KAPI-İŞ 7123119259: WebKit'te yeniden yüklemede kapalı önbellek gelmiyordu;
        # önbellek artık IndexedDB'de) — çevrimdışı yolu Cache Storage'a dayanmamalı
        for durum in ("raf", "raf-cachesiz", "dosya-yok", "raf-yok"):
            b, ctx = launch(p); pg = new_page(ctx)
            if durum == "raf-cachesiz": pg.add_init_script("try { Object.defineProperty(window, 'caches', { value: undefined, configurable: true }); } catch (e) {}")
            pg.route("**/foto.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"surum": 1, "foto": KAYIT})))
            pg.route("https://foto.example/**", lambda r: r.fulfill(status=200, content_type="image/jpeg", body=JPEG))
            yetkiler = []
            def raf(r, _istek=None, durum=durum):   # Playwright işleyiciye (route, request) verir
                yetkiler.append(r.request.headers.get("authorization"))
                if durum == "raf-yok": return r.abort()
                if r.request.url.endswith("/saglik.txt"):
                    return r.fulfill(status=200, headers={"Access-Control-Allow-Origin": "*", "Access-Control-Expose-Headers": "X-Raf", "X-Raf": "1"}, body="ok")
                if r.request.url.endswith("/kayit.json"):
                    return r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps({"surum": 1, "kart": {"lx:Montag#kart": {"dosya": "foto/m.jpg", "yazar": "Raf Yazarı", "lisans": "Pixabay İçerik Lisansı", "sayfa": "https://raf-kaynak.example/1", "sinif": "kapali"}}}))
                if durum == "dosya-yok": return r.fulfill(status=404, headers={"Access-Control-Allow-Origin": "*"}, body="")
                return r.fulfill(status=200, content_type="image/jpeg", headers={"Access-Control-Allow-Origin": "*"}, body=JPEG)
            rafk = f"https://raf-{durum}.test"   # her durumun kendi adresi: önbellek anahtarları karışmasın
            pg.route(f"{rafk}/**", raf)
            login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
            d = raf_bagla(pg, base, rafk)
            satir = pg.inner_text("[data-test=raf-durum]")
            if durum == "raf-yok": check(d == "ulasilamiyor", f"raf-yok: Profil 'Ulaşılamıyor' ({d})")
            else: check(d == "bagli" and "Rafta 1 kelimenin fotoğrafı var." in satir, f"{durum}: Profil 'Bağlandı' + kelime fotoğrafı sayısı ({satir!r})")
            pg.goto(base + "#/garden/1"); pg.wait_for_selector("[data-test=garden-intro]")
            # K-103: raf fotoğrafı anahtarla indirilip blob: olarak bağlanır; denetimin dilim koşusunda (yük altında) 8 sn yetmedi, çerçeve
            # `data-kaynak=raf` ile çizilmiş ama resmin adresi henüz bağlanmamışken okundu (13 Aralık: dokuz iş bu tek sav yüzünden birleşmedi).
            # Raf durumlarında resmin blob: adresi 20 sn beklenir; hiç gelmezse sav yine düşer.
            bekle = "[data-test=garden-intro] [data-test=foto] img[src^='blob:']" if durum in ("raf", "raf-cachesiz") else "[data-test=garden-intro] [data-test=foto] img"
            try: pg.wait_for_selector(bekle, timeout=20000 if durum in ("raf", "raf-cachesiz") else 8000)
            except Exception: pass
            f = pg.locator("[data-test=garden-intro] [data-test=foto]")
            src = f.locator("img").get_attribute("src") if f.count() else None
            cap = f.inner_text() if f.count() else ""
            if durum in ("raf", "raf-cachesiz"):
                check(f.get_attribute("data-kaynak") == "raf" and (src or "").startswith("blob:") and cap.strip() == "",
                      f"{durum} açık: kartın fotoğrafı raftan, kartta atıf satırı yok ({f.get_attribute('data-kaynak') if f.count() else None}, {src}, {cap!r})")
                sat = kaynaklar(pg, base)
                check(kaynakta(sat, "Raf Yazarı", "Pixabay İçerik Lisansı", "raf-kaynak.example/1"), f"{durum}: raf fotoğrafının atfı Kaynaklar'da")
                pg.goto(base + "#/garden/1"); pg.wait_for_selector("[data-test=garden-intro]")
                check(yetkiler and all(y == f"Bearer {RAF_PAROLA}" for y in yetkiler), f"{durum}: raf istekleri parolayla ({len(yetkiler)})")
                # çevrimdışı: raf ulaşılamazken bir kez görülen fotoğraf ve kayıt kapalı önbellekten
                pg.unroute(f"{rafk}/**"); pg.route(f"{rafk}/**", lambda r: r.abort())
                pg.goto(base + "#/today"); pg.reload()
                pg.goto(base + "#/garden/1"); pg.wait_for_selector("[data-test=garden-intro]")
                try: pg.wait_for_selector(bekle, timeout=20000)   # K-103: aynı yarış çevrimdışı okumada da çıkabilir (cihazdaki fotoğraf blob: olarak bağlanır)
                except Exception: pass
                f = pg.locator("[data-test=garden-intro] [data-test=foto]")
                src = f.locator("img").get_attribute("src") if f.count() else None
                check(f.count() == 1 and f.get_attribute("data-kaynak") == "raf" and (src or "").startswith("blob:"), f"{durum}: raf ulaşılamazken görülmüş fotoğraf cihazdan, yeniden yüklemeden sonra ({src})")
            else:
                check(f.count() == 1 and f.get_attribute("data-kaynak") == "secim" and (src or "").startswith("https://foto.example/"),
                      f"{durum}: açık fotoğrafa düştü ({src})")
                check(kaynakta(kaynaklar(pg, base), "Örnek Yazar", "CC BY 2.0", "commons.wikimedia.org"), f"{durum}: düşülen açık fotoğrafın atfı Kaynaklar'da")
            b.close()
        # inceleme #150 P2: artikel sorusu başlığı büyük harfte "DIE" (Almanca kısım lang="de"; Türkçe yerelde "DİE" olmaz)
        b, ctx = launch(p); pg = new_page(ctx)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        pg.evaluate("() => { sessionStorage.setItem('e2e-kart', 'lx:Montag'); sessionStorage.setItem('e2e-tur', 'article'); }")
        pg.goto(base + "#/garden/1"); pg.wait_for_selector("[data-test=gq-article]")
        bas = pg.inner_text("[data-test=gq-article] .kicker")
        check("DIE" in bas and "DİE" not in bas, f"artikel sorusu başlığı büyük harfte 'DIE' ({bas!r})")
        b.close()
        # gerçek Releases fotoğrafı uygulamanın kökeninde (CSP dahil) çiziliyor mu (inceleme #121 P1-4); ağ yalnızca CI'da kesin
        b, ctx = launch(p); pg = new_page(ctx); login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        w = pg.evaluate("""async () => { const v = (await (await fetch('content/current.json')).json()).version;
          const f = (await (await fetch(`content/${v}/foto.json`)).json()).foto; const src = Object.values(f)[0].src;
          return await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i.naturalWidth); i.onerror = () => ok(-1); i.src = src; setTimeout(() => ok(-2), 15000); }); }""")
        if os.environ.get("CI"): check(w > 0, f"gerçek Releases fotoğrafı çiziliyor (genişlik {w})")
        else: print(f"  (yerel: gerçek fotoğraf denemesi {w}; ağ kısıtlı olabilir, yalnızca CI'da denetlenir)")
        b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
