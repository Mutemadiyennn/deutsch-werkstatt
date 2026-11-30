"""
Şölen 2 / B11a (PM-065 madde 1–4) + Aşama A1 (PM-198, TARGET4 G5) — yol haritası ve üst şerit:
  - üst şerit (seri, puan, "Bugün X / Y dk") yalnız Bugün'de (PM-186 K1); Yol, Köy, Ben ve öğrenme ekranlarında yok
  - Bugün: gün kartı ("1. hafta · 1. gün", haftanın adı) + Rehber; her adım bir düğüm (türüne göre simge), gün sonu düğümü
  - durumlar: şimdiki düğüm "Başla" balonu + ilerleme halkası, bağlantı; kilitli düğüm bağlantı değil; dokunma hedefi ≥ 44 pt
  - Yol: seviye başlığı + hafta kartları (7 gün hapı, etkin haftada "N. güne başla" / "devam et"; altında küçük kısa yol)
  - PM-205: alt sekme çubuğu opak (içerik arkasından görünmez), simgeler hedefteki (güneş, yol, köy, kişi); gün kartı "yaklaşık N dk";
    yapışkan gün kartının altında solma; Bugün'de "Bu haftayı biliyorum" yok (Yol'da)
  - Rehber: günün hedefi, kalıpları, kelimeleri (sayı = günün yeni kartları)
  - açık ve koyu tema ekran görüntüsü; --gif: 10 sn'lik GIF (PM-065 ölçüsü)
python3 tests/e2e/v2_yol_harita.py [--browser webkit] [--device "iPhone 15 Pro Max"] [--shots DIR] [--gif DOSYA]
"""
import io, json, os, re
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg, no_overflow

PORT = 4209
# öğenin yazı/simge rengi ile en yakın opak zemin arasındaki kontrast
KONTRAST = r"""(sel) => { const el = document.querySelector(sel);
  const rgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number);
  const L = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  let z = el, bg = 'rgba(0, 0, 0, 0)';
  while (z && (bg = getComputedStyle(z).backgroundColor).match(/rgba\(.*, 0\)$/)) z = z.parentElement;
  if (!z) bg = getComputedStyle(document.body).backgroundColor;
  const a = L(rgb(getComputedStyle(el).color)), b = L(rgb(bg)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }"""
KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")

def main():
    shots, gif = arg("--shots"), arg("--gif")
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    kareler = []
    with sync_playwright() as p:
        for tema in ("light", "dark"):
            b, ctx = launch(p, color_scheme=tema); pg = new_page(ctx)
            login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
            # 1) üst şerit yalnız Bugün'de (PM-186 K1, A1 G5-1); Yol, Köy, Ben ve ayarlarda yok
            for h in ("#/yol", "#/koy", "#/ben", "#/profile"):
                pg.goto(base + h); pg.wait_for_selector("[data-tab=yol][aria-current=page], [data-tab=koy][aria-current=page], [data-tab=ben][aria-current=page]"); pg.wait_for_timeout(250)
                check(pg.locator("[data-test=durum-cubugu]").count() == 0, f"[{tema}] {h}: üst şerit yok (yalnız Bugün)")
            pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=durum-cubugu]")
            check(all(pg.locator(f"[data-test=durum-{k}]").count() == 1 for k in ("seri", "xp", "dk")), f"[{tema}] Bugün: üst şeritte seri, puan, dakika")
            for k in ("seri", "xp", "dk"):
                kutu = pg.locator(f"[data-test=durum-{k}]").bounding_box()
                check(kutu and kutu["height"] >= 44 and kutu["width"] >= 44, f"[{tema}] şerit öğesi {k} dokunma hedefi ≥ 44 pt ({kutu and (round(kutu['width']), round(kutu['height']))})")
            dkm = pg.inner_text("[data-test=durum-dk]")
            check(dkm.startswith("Bugün") and "/ 100 dk" in dkm, f"[{tema}] dakika çipi 'Bugün X / Y dk' ({dkm!r})")
            check("XP" not in pg.inner_text("main"), f"[{tema}] Bugün'de görünen metinde 'XP' yok")
            pg.goto(base + "#/garden/1"); pg.wait_for_selector("[data-test=garden], [data-test=garden-empty]")
            check(pg.locator("[data-test=durum-cubugu]").count() == 0, f"[{tema}] öğrenme ekranında (Bahçe) durum çubuğu yok")
            # 2) Bugün'ün yol haritası (G5-1)
            pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=yol] [data-test=gun-1]")
            bant = pg.inner_text("[data-test=gun-1] .hr-gun-kart")
            check("1. hafta · 1. gün" in bant, f"[{tema}] gün kartı: hafta ve gün ({bant.splitlines()[0]!r})")
            gk_alt = pg.inner_text("[data-test=gun-1] .hr-gk-alt")
            check(re.search(r"· yaklaşık \d+ dk$", gk_alt) is not None, f"[{tema}] gün kartı gün başında 'yaklaşık N dk' (PM-205 md. 6; {gk_alt!r})")
            check(pg.locator("[data-test=kisayol-simdi]").count() == 0 and "biliyorum" not in pg.inner_text("[data-test=yol]"), f"[{tema}] Bugün'de 'Bu haftayı biliyorum' yok (PM-205 md. 5)")
            maske = pg.evaluate("() => { const e = document.querySelector('.hr-gun-kap'); const a = getComputedStyle(e, '::after'); return [getComputedStyle(e).backgroundColor, a.content, parseFloat(a.height), a.backgroundImage.startsWith('linear-gradient')]; }")
            check(maske[1] != "none" and 16 <= maske[2] <= 40 and maske[3] and not maske[0].startswith("rgba"), f"[{tema}] yapışkan gün kartı düz zemin + altında kısa solma (PM-205 md. 7; {maske})")
            cubuk = pg.evaluate("""() => { const t = document.querySelector('.tabbar'), s = getComputedStyle(t);
              return { zemin: s.backgroundColor, bulanik: s.backdropFilter || s.webkitBackdropFilter || 'none', cizgi: parseFloat(s.borderTopWidth), simge: [...t.querySelectorAll('nav a svg')].map((x) => x.dataset.simge) }; }""")
            check(not cubuk["zemin"].startswith("rgba") and cubuk["zemin"] not in ("transparent",) and cubuk["bulanik"] in ("none", "") and cubuk["cizgi"] >= 1,
                  f"[{tema}] alt sekme çubuğu opak, bulanıklık yok, üstte ince çizgi (PM-205 md. 1; {cubuk})")
            check(cubuk["simge"] == ["gunes", "yol", "koy", "kisi"], f"[{tema}] sekme simgeleri hedefteki: güneş, yol, köy, kişi ({cubuk['simge']})")
            # kontrast (inceleme #104 P1-1): yazı ≥ 4,5; simge ≥ 3
            for sel, esik, ad in [("[data-test=gun-1] .hr-gk-bas", 4.5, "haftanın adı"), ("[data-test=gun-1] .hr-gk-ust", 4.5, "hafta·gün satırı"),
                                  ("[data-test=gun-1] .hr-balon", 4.5, "Başla balonu"), ("[data-test=gun-1] .hr-dugum.gelmemis", 3, "gelmemiş düğüm simgesi"), (".hr-tik", 3, "onay işareti")]:
                if not pg.locator(sel).count(): continue
                kon = pg.evaluate(KONTRAST, sel)
                check(kon >= esik, f"[{tema}] {ad} kontrastı {kon:.2f}:1 (≥ {esik})")
            # inceleme #355 P2-3: "Bugünkü görevler" bağlantısının dokunma alanı ≥ 44
            gk = pg.locator("[data-test=gun-1] .hr-gk-gorev")
            if gk.count():
                kb = gk.first.bounding_box()
                check(kb and kb["height"] >= 44, f"[{tema}] 'Bugünkü görevler' dokunma alanı ≥ 44 ({kb and round(kb['height'])})")
            # inceleme #355 P2-9: başlık haftanın Almanca adı ve yalnız o `lang=de`; yer tutucu kalmadı
            gb = pg.evaluate("() => { const h = document.querySelector('[data-test=gun-1] h2.hr-gk-bas'); return h ? [h.lang, h.innerText] : null; }")
            check(gb is not None and pg.locator("[data-test=gun-1] [data-test=gun-karti-yer]").count() == 0, f"[{tema}] gün kartı başlığı yüklendi ({gb})")
            adim = pg.locator("[data-test=gun-1] [data-test=adim]").count()
            check(adim >= 3 and pg.locator("[data-test=gun-1] [data-test=gun-sonu-yer]").count() == 1, f"[{tema}] her adım bir düğüm ({adim}) + gün sonu düğümü")
            simdi = pg.locator("[data-test=adim][data-durum=simdi]")
            check(simdi.count() == 1 and simdi.locator(".hr-balon").count() == 1 and simdi.locator(".hr-halka").count() == 1, f"[{tema}] şimdiki düğüm: Başla balonu ve ilerleme halkası")
            check(simdi.locator(".hr-balon").inner_text() == "Başla", f"[{tema}] balon 'Başla' ({simdi.locator('.hr-balon').inner_text()!r})")
            check(simdi.locator("a.hr-dugum").count() == 1 and simdi.locator("a.hr-dugum").get_attribute("aria-current") == "step", f"[{tema}] şimdiki düğüm bağlantı, aria-current=step")
            kilitli = pg.locator("[data-test=adim][data-durum=kilitli]")
            check(kilitli.count() == 0 or kilitli.locator("a").count() == 0, f"[{tema}] kilitli düğüm bağlantı değil ({kilitli.count()})")
            check(pg.locator("[data-test=yan-sahne]").count() == 1 and pg.locator("[data-test=harita-brezi]").count() == 1, f"[{tema}] yol boyunca karakter ve etkin düğümün yanında Brezi")
            d = simdi.locator(".hr-dugum").bounding_box()
            check(d and d["width"] >= 44 and d["height"] >= 44, f"[{tema}] düğüm dokunma hedefi ≥ 44 pt ({d and round(d['width'])}×{d and round(d['height'])})")
            turler = set(pg.locator("[data-test=gun-1] [data-test=adim]").evaluate_all("(xs) => xs.map((x) => x.dataset.tur)"))
            check({"bahce"} <= turler, f"[{tema}] düğüm türleri ({sorted(turler)})")
            no_overflow(pg, f"[{tema}] yol haritası")
            # Yol (G5-3): seviye başlığı ve hafta kartları
            pg.goto(base + "#/yol"); pg.wait_for_selector("[data-test=yol] [data-test=hafta-1]")
            check(pg.inner_text(".hr-seviye h1").startswith("A1") and "haftasındasın" in pg.inner_text(".hr-seviye"), f"[{tema}] Yol: seviye başlığı ({pg.inner_text('.hr-seviye')!r})")
            check(pg.locator("[data-test=hafta-1] .hr-hap").count() == 7 and pg.get_attribute("[data-test=hafta-1]", "data-durum") == "simdi", f"[{tema}] Yol: etkin hafta kartı 7 gün hapı")
            check(pg.locator("[data-test=yol-devam]").inner_text() == "1. güne başla", f"[{tema}] Yol: hiç gün yapılmamışken '1. güne başla' (PM-205 md. 4; {pg.locator('[data-test=yol-devam]').inner_text()!r})")
            ks = pg.locator("[data-test=hafta-1] [data-test=kisayol-simdi] a")
            check(ks.count() == 1 and ks.get_attribute("href") == "#/hafta/1/bil" and ks.inner_text() == "Bu haftayı biliyorum: sınavla geç",
                  f"[{tema}] Yol: etkin hafta kartının altında kısa yol (PM-205 md. 5)")
            kk = pg.locator(".hr-hk.kilitli [data-test^=kisayol-]")
            check(kk.count() <= 1 and (kk.count() == 0 or "haftayı biliyorum: sınavla geç" in kk.inner_text()), f"[{tema}] Yol: kısa yol yalnız sıradaki kilitli haftada ({kk.count()})")
            # inceleme #355 P2-2: hap rolü korunur (liste öğesi sarmalayıcıda); haritayı açıp kapatan hap düğme + aria-expanded
            hr = pg.evaluate("""() => [...document.querySelectorAll('[data-test=hafta-1] .hr-haplar > *')].map((x) => [x.getAttribute('role'), x.firstElementChild?.tagName ?? x.tagName, x.querySelector('a,button')?.getAttribute('role') ?? null, x.querySelector('button')?.getAttribute('aria-expanded') ?? null])""")
            check(len(hr) == 7 and all(r[0] == "listitem" and r[2] is None for r in hr) and all(r[3] in ("true", "false") for r in hr if r[1] == "BUTTON"),
                  f"[{tema}] Yol: hap listitem sarmalayıcıda; bağlantı/düğme rolü silinmez; düğmede aria-expanded ({hr})")
            # inceleme #355 P2-5: kilitli hafta kartında saydamlık yok, metin ≥ 4,5:1
            if pg.locator(".hr-hk.kilitli").count():
                op = pg.evaluate("() => [...document.querySelectorAll('.hr-hk.kilitli, .hr-hk.kilitli *')].map((x) => parseFloat(getComputedStyle(x).opacity)).filter((o) => o < 1).length")
                check(op == 0, f"[{tema}] kilitli hafta kartında saydamlık yok ({op})")
                for sel, ad in [(".hr-hk.kilitli .hr-hk-ad b", "kilitli hafta başlığı"), (".hr-hk.kilitli .hr-hk-ad span", "kilitli hafta Türkçesi"), (".hr-hk.kilitli .hr-hk-no", "kilitli hafta pulu")]:
                    kon = pg.evaluate(KONTRAST, sel)
                    check(kon >= 4.5, f"[{tema}] {ad} kontrastı {kon:.2f}:1 (≥ 4,5)")
            hb = pg.locator("[data-test=gun-hap-1]").bounding_box()
            check(hb and hb["height"] >= 30, f"[{tema}] gün hapı görünür ({hb and round(hb['height'])} px; dokunma alanı ::before ile 44)")
            no_overflow(pg, f"[{tema}] Yol hafta kartları")
            if shots: shot(pg, f"h01b-yol-{tema}", full=False)
            pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=yol] [data-test=gun-1]")
            if shots: shot(pg, f"h01-yol-{tema}", full=False)
            # kabartma: basınca çöker (yalnızca görsel; gezinme olmadan)
            if gif and tema == "light":
                pg.evaluate("scrollTo(0, 0)")
                for _ in range(6): kareler.append(pg.screenshot()); pg.wait_for_timeout(250)
                pg.mouse.wheel(0, 500); pg.wait_for_timeout(300)
                for _ in range(8): kareler.append(pg.screenshot()); pg.wait_for_timeout(250)
                pg.evaluate("scrollTo(0, 0)"); pg.wait_for_timeout(300)
            # 3) şimdiki düğüm etkinliği açar
            href = simdi.locator("a.hr-dugum").get_attribute("href")
            simdi.locator("a.hr-dugum").click(); pg.wait_for_function("(h) => location.hash === h", arg=href)
            check(True, f"[{tema}] şimdiki düğüm etkinliği açtı ({href})")
            # 4) Rehber
            pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=rehber-1]")
            pg.click("[data-test=rehber-1]"); pg.wait_for_selector("[data-test=rehber]")
            gun = json.loads(pg.evaluate("async () => JSON.stringify(await (await fetch('content/m1/gun-01.json')).json())")) if pg.evaluate("async () => (await fetch('content/m1/gun-01.json')).ok") else None
            n = pg.locator("[data-test=rehber-kelime]").count()
            check(n >= 1 and (gun is None or n <= len(gun["yeni_kartlar"])), f"[{tema}] Rehber: günün kelimeleri ({n})")
            check(pg.locator("[data-test=rehber-yapabilir]").count() == 1, f"[{tema}] Rehber: gün sonu hedefi")
            check(pg.locator("[data-test=rehber] a[href^='#/kalip']").count() == 0, f"[{tema}] Rehber: henüz olmayan kalıp rotasına bağlantı yok")
            check("{" not in pg.inner_text("[data-test=rehber]"), f"[{tema}] Rehber: ham yer tutucu yok")
            no_overflow(pg, f"[{tema}] Rehber")
            if shots: shot(pg, f"h02-rehber-{tema}", full=False)
            if gif and tema == "light":
                for _ in range(8): kareler.append(pg.screenshot()); pg.wait_for_timeout(250)
                pg.mouse.wheel(0, 600); pg.wait_for_timeout(300)
                for _ in range(8): kareler.append(pg.screenshot()); pg.wait_for_timeout(250)
            # %130 yazı
            pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=gun-1]")
            pg.evaluate("document.documentElement.classList.remove('dyn'); document.documentElement.style.setProperty('--ts','1.3')")
            no_overflow(pg, f"[{tema}] %130 yazı yol haritası")
            b.close()
    srv.shutdown()
    if gif and kareler:
        from PIL import Image
        im = [Image.open(io.BytesIO(k)).convert("P", palette=Image.ADAPTIVE) for k in kareler]
        w = 390; im = [x.resize((w, int(x.height * w / x.width))) for x in im]
        im[0].save(gif, save_all=True, append_images=im[1:], duration=int(10000 / len(im)), loop=0, optimize=True)
        check(os.path.getsize(gif) > 0, f"GIF yazıldı ({len(im)} kare, ~10 sn)")
    finish()

if __name__ == "__main__":
    main()
