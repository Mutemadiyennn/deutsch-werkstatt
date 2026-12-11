"""
K-41a dil dengesi: Almanca yönerge önde, Türkçesi bir dokunuş uzakta. Sahte üniteler (e2e derlemesi, sahte sunucu): A2 `#/kitap/ornek/1/A`,
A1 ders 2 `#/kitap/ornek/7/A`. Uçtan uca sürümde ayarın varsayılanı "Hep Türkçe"dir (var olan testler bugünkü hâli görür); bu test
"Kademeli"yi kendisi kurar. Ölçer:
  1. A2: yönerge Almanca (lang="de", kitaptakiyle aynı), Türkçesi yok; başlığa dokununca Türkçesi açılır,
  2. A1 ders 2: Almanca üstte, Türkçesi altında tek satır, Almancadan küçük ve soluk; 20 kelimeden uzun Almanca iki satır + üç nokta,
  3. uyarlanmış adım Türkçe,
  4. kalıp çipi ilk beş görüşte var, altıncıda yok; başlığa dokununca yine görünür,
  5. Ayarlar → "Hep Türkçe": bugünkü hâl (Türkçe başlık, Almancası dokununca),
  6. 450 harfi aşan kartta "Devamını göster",
  7. Ben satırı: "Bugün N Almanca yönergenin M'…de Türkçeye baktın.",
  ek: 375×667'de kaydırmasız (Türkçesi açıkken de), konsol hatası 0. Görüntüler `--out` klasörüne (açık tema; koyu da).
  python3 tests/e2e/v2_kitap_yonerge_dili.py [--out /tmp/yonerge] [--browser webkit --device "iPhone 15 Pro Max"]
"""
import os, re, sys
from playwright.sync_api import sync_playwright
from common import serve, new_page, login_onboard, launch, arg, check, finish, DEVICE

PORT = int(os.environ.get("PORT", "4291"))
BASE = f"http://127.0.0.1:{PORT}/"
OUT = arg("--out", "/tmp/yonerge_dili")
KADEMELI = "try { if (!localStorage.getItem('dw:yonerge-dili')) localStorage.setItem('dw:yonerge-dili', 'kademeli'); } catch (e) {}"

YER = {}
def git(pg, unite, harf, i):
    pg.evaluate("(i) => { for (const k of ['e2e-kitap-bekle', 'e2e-kitap-kirpim-bekle']) sessionStorage.removeItem(k); sessionStorage.setItem('e2e-kitap-ekran', String(i)); sessionStorage.setItem('e2e-kitap-yolu', '1'); }", i)
    pg.goto("about:blank"); pg.goto(f"{BASE}#/kitap/ornek/{unite}/{harf}")
    pg.wait_for_selector("[data-test=kitap-adim]", timeout=20000)
    return pg.get_attribute("[data-test=kitap-adim]", "data-adim")

def yerleri_bul(pg, istek):
    """ekran sırası "Hep Türkçe" ile bir kez bulunur (aradaki adımlar sayaca ve gün kaydına yazılmasın)"""
    pg.evaluate("() => localStorage.setItem('dw:yonerge-dili', 'turkce')")
    for (unite, harf), adimlar in istek.items():
        for i in range(30):
            a = git(pg, unite, harf, i)
            if a in adimlar and (unite, harf, a) not in YER: YER[(unite, harf, a)] = i
            if all((unite, harf, x) in YER for x in adimlar): break
    pg.evaluate("() => localStorage.setItem('dw:yonerge-dili', 'kademeli')")

def ac(pg, unite, harf, adim):
    i = YER.get((unite, harf, adim))
    if i is None or git(pg, unite, harf, i) != adim: return False
    pg.wait_for_selector("[data-test=kit-yonerge]"); pg.wait_for_timeout(250)
    return True

def yonerge(pg):
    return pg.evaluate("""() => { const k = document.querySelector('[data-test=kit-yonerge]'), h = k.querySelector('[data-test=yonerge]');
      const tr = k.querySelector('[data-test=yonerge-tr-satir]'), d = k.querySelector('[data-test=yonerge-baslik]');
      const px = (e) => e ? parseFloat(getComputedStyle(e).fontSize) : 0;
      return { kip: k.dataset.kip, lang: h.getAttribute('lang'), metin: h.innerText.replace(/\\s+/g, ' ').trim(), tum: k.innerText.replace(/\\s+/g, ' ').trim(),
        hpx: px(h), trpx: px(tr), trRenk: tr ? getComputedStyle(tr).color : null, hRenk: getComputedStyle(h).color,
        trTasma: tr ? tr.scrollWidth > tr.clientWidth + 1 : null, trTekSatir: tr ? tr.getBoundingClientRect().height < px(tr) * 2 : null,
        kisa: d ? d.dataset.kisa === '1' : false, satir: d ? Math.round(d.getBoundingClientRect().height / (px(h) * 1.2)) : 0,
        cip: k.querySelectorAll('[data-test=yonerge-cip] [data-kalip]').length, kalip: k.querySelectorAll('[data-test=yonerge-kalip]').length }; }""")

def kaymaz(pg):
    return pg.evaluate("() => { const k = document.querySelector('[data-test=kitap-adim]'); return document.documentElement.scrollHeight <= innerHeight + 1 && k.scrollHeight <= k.clientHeight + 1; }")

def foto(pg, ad):
    os.makedirs(OUT, exist_ok=True); pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT, ad))

HATA = []
with sync_playwright() as p:
    serve(PORT)
    for sema in ("light", "dark"):
        ad = "acik" if sema == "light" else "koyu"
        b, ctx = launch(p, color_scheme=sema, viewport=None if DEVICE else {"width": 430, "height": 932})
        ctx.add_init_script(KADEMELI)
        pg = new_page(ctx); login_onboard(pg, PORT)
        pg.on("console", lambda m: HATA.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        YER.clear(); yerleri_bul(pg, {(1, "A"): ["kb-01-A-1a", "kb-01-A-6"], (7, "A"): ["kb-02-A-1", "kb-02-A-2", "ek-02-A-01"]})

        # 1. A2: Almanca önde, dokununca Türkçe
        check(ac(pg, 1, "A", "kb-01-A-1a"), f"{ad}: A2 adımı açıldı")
        y = yonerge(pg)
        check(y["kip"] == "almanca_once" and y["lang"] == "de" and y["metin"] == "Hören Sie und ergänzen Sie." and "Dinle" not in y["tum"],
              f"{ad} 1: A2'de yönerge kitaptaki Almancayla, Türkçesi görünmüyor ({y['kip']}, {y['metin']!r}, kalıp {y['kalip']})")
        if ad == "acik": foto(pg, "1-a2-almanca-once.png")
        pg.click("[data-test=yonerge-baslik]")
        tr = pg.locator("[data-test=yonerge-tr]")
        check(tr.count() == 1 and "Dinle ve konuşmadaki boşlukları doldur." in tr.inner_text(), f"{ad} 1: başlığa tek dokunuşla Türkçesi açılıyor")
        foto(pg, f"3-turkcesi-acik-{ad}.png")

        # 2. A1 ders 2: iki dil
        check(ac(pg, 7, "A", "kb-02-A-1"), f"{ad}: A1 ders 2 adımı açıldı")
        y = yonerge(pg)
        check(y["kip"] == "iki_dil" and y["lang"] == "de" and y["metin"] == "Hören Sie und ergänzen Sie." and 0 < y["trpx"] < y["hpx"] and y["trRenk"] != y["hRenk"] and y["trTekSatir"],
              f"{ad} 2: A1 ders 2'de Almanca üstte, Türkçesi altında tek satır, küçük ({y['trpx']} < {y['hpx']} px) ve soluk")
        foto(pg, f"2-a1-iki-dil-{ad}.png")
        check(ac(pg, 7, "A", "kb-02-A-2"), f"{ad}: uzun Almanca yönergeli adım açıldı")
        y = yonerge(pg)
        check(y["kisa"] and y["satir"] <= 2 and y["trTasma"], f"{ad} 2: 20 kelimeden uzun Almanca iki satır ve üç nokta; Türkçesi tek satırda kesik ({y['satir']} satır)")
        pg.click("[data-test=yonerge-baslik]")
        y = yonerge(pg)
        check(not y["kisa"] and y["satir"] > 2 and not y["trTasma"], f"{ad} 2: dokununca Almancanın ve Türkçenin tamamı")
        foto(pg, f"4-uzun-almanca-acik-{ad}.png")

        # 3. uyarlanmış adım Türkçe
        check(ac(pg, 1, "A", "kb-01-A-6"), f"{ad}: uyarlanmış adım açıldı")
        y = yonerge(pg)
        check(y["kip"] == "turkce" and y["lang"] is None and y["metin"].startswith("Sorulara sesli cevap ver"), f"{ad} 3: uyarlanmış adımda yönerge Türkçe ({y['metin']!r})")

        # 4. çip: ilk beş görüş (1. görüş yukarıda), altıncıda yok
        cipler = [1]
        for _ in range(5):
            ac(pg, 1, "A", "kb-01-A-1a"); pg.wait_for_timeout(250); cipler.append(yonerge(pg)["cip"])
        check(all(c > 0 for c in cipler[:5]) and cipler[5] == 0, f"{ad} 4: kalıp çipi ilk beş görüşte var, altıncıda yok ({cipler})")
        pg.click("[data-test=yonerge-baslik]")
        check(yonerge(pg)["cip"] == 2, f"{ad} 4: başlığa dokununca kalıpların Türkçesi yine görünüyor")

        # 7. Ben satırı (A2: 6 görüş, 2'sinde Türkçesine bakıldı; A1 iki dil sayılmaz)
        pg.goto(f"{BASE}#/ben"); pg.wait_for_selector("[data-test=ben]", timeout=20000)
        pg.wait_for_selector("[data-test=ben-yonerge]", timeout=5000)
        bs = pg.inner_text("[data-test=ben-yonerge]")
        check(re.fullmatch(r"Bugün 1 Almanca yönergenin 1'inde Türkçeye baktın\.", bs) is not None, f"{ad} 7: Ben satırı ({bs!r})")

        # 5. Ayarlar → Hep Türkçe
        pg.goto(f"{BASE}#/ben/ayarlar"); pg.wait_for_selector("[data-test=ayar-yonerge-sec]", timeout=20000)
        check(pg.get_attribute("[data-test=ayar-yonerge-sec] [data-deger=kademeli]", "aria-checked") == "true", f"{ad} 5: ayarda Kademeli seçili")
        if ad == "acik": foto(pg, "5-ayar.png")
        pg.click("[data-test=ayar-yonerge-sec] [data-deger=turkce]")
        ac(pg, 1, "A", "kb-01-A-1a")
        y = yonerge(pg)
        pg.click("[data-test=yonerge-baslik]")
        de = pg.locator("[data-test=yonerge-de]")
        check(y["kip"] == "turkce" and y["metin"].startswith("Dinle ve") and y["cip"] == 0 and de.count() == 1 and de.get_attribute("lang") == "de",
              f"{ad} 5: Hep Türkçe bugünkü hâli veriyor (Türkçe başlık, Almancası dokununca)")
        pg.evaluate("() => localStorage.setItem('dw:yonerge-dili', 'kademeli')")

        # 6. uzun kart
        check(ac(pg, 7, "A", "ek-02-A-01"), f"{ad}: uzun kartlı adım açıldı")
        son = "kimse yanlış bir hitapla şaşırmaz"
        g = lambda: pg.inner_text("[data-test=govde]")
        ilk = g()
        check(pg.locator("[data-test=kart-devam]").count() == 1 and son not in ilk and "Guten Abend!" in ilk, f"{ad} 6: uzun kartta ilk iki paragraf ve Almanca örnek; kalanı 'Devamını göster'de")
        if ad == "acik": foto(pg, "6-uzun-kart.png")
        pg.click("[data-test=kart-devam]")
        check(son in g() and pg.locator("[data-test=kart-devam]").count() == 0, f"{ad} 6: dokununca kartın tamamı")

        # ek: 375×667 kaydırmasız (A2, Türkçesi açık; A1 iki dil)
        pg.set_viewport_size({"width": 375, "height": 667})
        ac(pg, 1, "A", "kb-01-A-1a"); pg.click("[data-test=yonerge-baslik]"); pg.wait_for_timeout(200)
        k1 = kaymaz(pg)
        ac(pg, 7, "A", "kb-02-A-1"); k2 = kaymaz(pg)
        check(k1 and k2, f"{ad} ek: 375×667'de kaydırmasız (A2 Türkçesi açık {k1}, A1 iki dil {k2})")
        ctx.close(); b.close()
    check(not HATA, f"konsol hatası 0 ({HATA[:3]})")
finish()
