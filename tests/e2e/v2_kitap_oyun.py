"""K-8b: bulmaca ailesi (harf ve hece karoları), hafıza, quiz ve zar uçtan uca. Sahte oyun ünitesi `#/kitap/ornek/4/A`, e2e derlemesi, sahte sunucu.
Ölçer: tahta görünür, karo ≥ 44 px, Almanca en büyük yazı, yanlış karo sallanır ve dizilmez, ipucu sıradaki birimi koyar,
geri al son birimi döndürür, dizi tamamlanınca doğru çekmecesi, uzun cümle kelime karosuyla, taşma yok, konsol hatası 0.
  python3 tests/e2e/v2_kitap_oyun.py [--out DIZIN] [--browser webkit]   (E2E_DEVICE="iPhone 15" ile cihaz ölçüsü)
"""
import os, json
from playwright.sync_api import sync_playwright
from common import serve, new_page, login_onboard, arg, check, finish
from v2_kitap_ortak import yoksun_ekle

PORT = int(os.environ.get("PORT", "4271"))
OUT = arg("--out", None)
TARAYICI = arg("--browser", "chromium")
CIHAZ = os.environ.get("E2E_DEVICE")
HATA = []

def ac(pg, ekran, sec="[data-test=oyun-bulmaca]"):
    pg.evaluate("(x) => { for (const k of ['e2e-kitap-bekle', 'e2e-kitap-kirpim-bekle']) sessionStorage.removeItem(k); sessionStorage.setItem('e2e-kitap-ekran', String(x)); }", ekran)
    pg.goto("about:blank"); pg.goto(f"http://127.0.0.1:{PORT}/#/kitap/ornek/4/A")
    pg.wait_for_selector(sec); pg.wait_for_timeout(200)

def hedef(pg):
    return json.loads(pg.locator("[data-test=e2e-cevap]").get_attribute("data-cevap"))["metin"]

OLC = """() => {
  const r = (s) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect());
  const karo = r('[data-test=oyun-karolar] .kit-karo:not(.soluk)');
  const t0 = document.querySelector('[data-test=oyun-tahta]'); const tahta = t0 ? t0.getBoundingClientRect() : { height: innerHeight };
  const yaz = [...document.querySelectorAll('.kt *')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
    .map((e) => ({ de: e.closest('[lang=de]') !== null, px: parseFloat(getComputedStyle(e).fontSize) }));
  const enDe = Math.max(0, ...yaz.filter((y) => y.de).map((y) => y.px)), enTr = Math.max(0, ...yaz.filter((y) => !y.de).map((y) => y.px));
  return { karoMin: Math.min(...karo.map((b) => Math.min(b.width, b.height))), karoSay: karo.length, tahtaOran: tahta.height / innerHeight,
    enDe, enTr, tasma: document.documentElement.scrollWidth > innerWidth + 1,
    ana: (() => { const b = document.querySelector('[data-test=kontrol], [data-test=devam]'); return b ? b.getBoundingClientRect().top : null; })() };
}"""

def coz(pg, yanlis_dene=False):
    """sıradaki birimi doğru karoya dokunarak dizer (karo yazısı = sıradaki birim)"""
    d = pg.evaluate("() => document.querySelector('[data-test=oyun-bulmaca]').dataset.birim")
    while pg.locator("[data-test=oyun-karolar]").count():
        yuva = pg.locator("[data-test=oyun-yuva]")
        n = yuva.count(); dolu = pg.locator("[data-test=oyun-yuva].dolu").count()
        if dolu >= n: break
        h = hedef(pg).rstrip(".!?")
        birimler = [x for x in pg.evaluate("() => [...document.querySelectorAll('[data-test=oyun-karolar] [data-karo]')].map((e) => e.dataset.karo)")]
        # hedef metinden sıradaki birimi bul: dizilenlerin uzunluğu kadar ilerle
        dizilen = "".join(pg.evaluate("() => [...document.querySelectorAll('[data-test=oyun-yuva].dolu')].map((e) => e.textContent)"))
        kalan = h.replace(" ", "")[len(dizilen):]
        aday = sorted([b for b in set(birimler) if kalan.startswith(b)], key=len, reverse=True)
        check(len(aday) > 0, f"sıradaki birim karolarda var ({kalan[:8]})")
        if not aday: return
        pg.locator(f"[data-test=oyun-karolar] [data-karo='{aday[0]}']:not(.soluk)").first.tap()
        pg.wait_for_timeout(60)

def izgara_hucre(pg, s_, t_):
    """ızgaranın (s, t) hücresi; başka sayfadaysa o sayfaya geçer (sayfa = satır bandı × sütun bandı; sayfalar arası kaydırma yok, düğmeyle)"""
    z = pg.locator("[data-test=oyun-izgara]")
    ss, sr, sb = (int(z.get_attribute(a)) for a in ("data-sayfa-sutun", "data-sayfa-satir", "data-sutun-bant"))
    hedef_sayfa = (s_ // sr) * sb + t_ // ss + 1
    for _ in range(8):
        simdi = int(z.get_attribute("data-sayfa").split("/")[0])
        if simdi == hedef_sayfa: break
        pg.tap("[data-test=izgara-sonraki]" if simdi < hedef_sayfa else "[data-test=izgara-onceki]"); pg.wait_for_timeout(60)
    return pg.locator(f"[data-test=izgara-hucre][data-s='{s_}'][data-t='{t_}']")

def izgara_yapi(pg):
    """tahtanın sayfa yapısı: (sayfadaki satır, sayfa sayısı). Oyun boyunca aynı kalmalı: bulunan kelimeler listesi uzayınca tahta küçülüp
    yeniden sayfalanıyordu (8 Aralık denetimi: kelime başka sayfaya düşüyor, dokunuş boşa gidiyordu)."""
    z = pg.locator("[data-test=oyun-izgara]")
    return (z.get_attribute("data-sayfa-satir"), z.get_attribute("data-sayfa").split("/")[1])

def izgara_ayni_sayfa(pg, i):
    z = pg.locator("[data-test=oyun-izgara]")
    ss, sr = int(z.get_attribute("data-sayfa-sutun")), int(z.get_attribute("data-sayfa-satir"))
    a, b = izgara_yer(pg, i)
    return a[0] // sr == b[0] // sr and a[1] // ss == b[1] // ss

def izgara_yer(pg, i):
    s_, t_, yon, n = json.loads(pg.get_attribute("[data-test=oyun-izgara]", "data-yer"))[i]
    son = (s_, t_ + n - 1) if yon == "yatay" else (s_ + n - 1, t_)
    return (s_, t_), son

def izgara_dokun(pg, i):
    """K-8c1 dokunuş yolu: ilk harfe, sonra son harfe dokun"""
    a, b = izgara_yer(pg, i)
    izgara_hucre(pg, *a).tap(); pg.wait_for_timeout(40); izgara_hucre(pg, *b).tap(); pg.wait_for_timeout(80)

def izgara_surukle(pg, i):
    """K-8c1 sürükleme yolu: parmak ilk harften son harfe (kelime tek sayfadaysa; değilse dokunuş yolu)"""
    if not izgara_ayni_sayfa(pg, i): return izgara_dokun(pg, i)
    a, b = izgara_yer(pg, i)
    ba = izgara_hucre(pg, *a).bounding_box(); bb = pg.locator(f"[data-test=izgara-hucre][data-s='{b[0]}'][data-t='{b[1]}']").bounding_box()
    pg.mouse.move(ba["x"] + ba["width"] / 2, ba["y"] + ba["height"] / 2); pg.mouse.down()
    pg.mouse.move(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2, steps=8); pg.mouse.up(); pg.wait_for_timeout(80)


# K-46a: geri bildirim neyin yanlış olduğunu söyler (8 denetim). Zar oyununda bilerek bir yanlış (yalnız yanlış çift listelenir),
# sahte ünite 1'de eşleştirmede düzeltilen yanlış, boşlukta yanlış taş, seçimde yanlış; 375×667'de "Anladım" kaydırmasız.
def k46a_ac(pg, url, ekran, sec):
    pg.evaluate("(x) => { for (const k of ['e2e-kitap-bekle', 'e2e-kitap-kirpim-bekle']) sessionStorage.removeItem(k); sessionStorage.setItem('e2e-kitap-ekran', String(x)); }", ekran)
    pg.goto("about:blank"); pg.goto(f"http://127.0.0.1:{PORT}/#/kitap/ornek/{url}")
    pg.wait_for_selector(sec); pg.wait_for_timeout(200)
CEKMECE = """() => { const c = document.querySelector('[data-test=geri-bildirim]'); const d = document.querySelector('[data-test=devam]');
  const r = d ? d.getBoundingClientRect() : null;
  return { tur: c && c.dataset.tur, metin: c ? c.innerText : '', dogrusuKutu: document.querySelectorAll('[data-test=geri-bildirim] .kit-cekmece-dogrusu').length,
    satir: [...document.querySelectorAll('[data-test=ayrinti-satir]')].map((e) => e.innerText), senin: [...document.querySelectorAll('[data-test=ayrinti-senin]')].map((e) => e.innerText),
    dogrusu: [...document.querySelectorAll('[data-test=ayrinti-dogrusu]')].map((e) => e.innerText), sayi: (document.querySelector('[data-test=ayrinti-dogru-sayi]') || {}).innerText || '',
    ayrinti: (document.querySelector('[data-test=ayrinti]') || { dataset: {} }).dataset.tur || null, neden: document.querySelectorAll('[data-test=neden-metin]').length,
    devamMetin: d ? d.innerText.trim() : '', devamAlt: r ? r.bottom : 1e9, pencere: innerHeight, sayfa: document.documentElement.scrollHeight, baslik: (document.querySelector('.kit-cekmece-baslik') || {}).innerText || '',
    puan: (document.querySelector('[data-test=puan-ucus]') || {}).innerText || '' }; }"""
ZAR_SOL = ["Um acht Uhr.", "In der Goethestraße.", "Mit dem Bus.", "Drei Euro.", "Am Montag."]
ZAR_SAG = ["Wann beginnt der Kurs?", "Wo wohnst du?", "Wie fährst du zur Arbeit?", "Was kostet das Ticket?", "Wann hast du frei?"]
def k46a_zar(pg):
    """zarda ilk görev bilerek yanlış; dönen: (yanlış görevin metni, verilen yanlış cevap, doğrusu)"""
    k46a_ac(pg, "4/A", 11, "[data-test=oyun-zar]")
    yanlis = None; tur = 0
    while pg.locator("[data-test=devam]").count() == 0 and tur < 8:
        pg.wait_for_selector("[data-test=oyun-zar-dugme], [data-test=devam]", timeout=6000)
        if pg.locator("[data-test=devam]").count(): break
        pg.tap("[data-test=oyun-zar-dugme]"); pg.wait_for_selector("[data-test=oyun-gorev]", timeout=3000)
        gorev = pg.inner_text("[data-test=oyun-gorev]"); dogru = ZAR_SAG[ZAR_SOL.index(gorev)]
        if yanlis is None:
            secenek = [t.strip() for t in pg.locator("[data-test=oyun-secenekler] [data-secenek]").all_inner_texts()]
            baska = next(x for x in secenek if x != dogru)
            pg.locator("[data-test=oyun-secenekler] [data-secenek]", has_text=baska).first.tap(); yanlis = (gorev, baska, dogru)
        else: pg.locator("[data-test=oyun-secenekler] [data-secenek]", has_text=dogru).first.tap()
        pg.wait_for_timeout(150); tur += 1
        pg.wait_for_selector("[data-test=oyun-zar-dugme], [data-test=devam]", timeout=8000)
    pg.wait_for_selector("[data-test=devam]", timeout=6000); pg.wait_for_timeout(300)
    goster(pg)
    return yanlis

def goster(pg):
    """K-100: ilk yanlışta cevap gizli; ayrıntıyı okuyan savlar önce "Cevabı göster"e dokunur"""
    if pg.locator("[data-test=cevabi-goster]").count(): pg.tap("[data-test=cevabi-goster]"); pg.wait_for_selector("[data-test=geri-bildirim] .kit-cekmece-dogrusu"); pg.wait_for_timeout(250)

def k46a(tar):
    for boy in ((430, 932), (375, 667)):
        ctx = tar.new_context(viewport={"width": boy[0], "height": boy[1]}, device_scale_factor=1, has_touch=True, color_scheme="light", locale="tr-TR", service_workers="block")
        yoksun_ekle(ctx); pg = new_page(ctx); login_onboard(pg, PORT)
        pg.wait_for_function("() => location.hash === '#/today' || location.hash === ''"); pg.wait_for_timeout(800)
        pg.on("console", lambda m: HATA.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        pg.on("pageerror", lambda e: HATA.append(str(e)))
        ad = f"{boy[0]}x{boy[1]}"
        yanlis = k46a_zar(pg); o = pg.evaluate(CEKMECE)
        if OUT: pg.screenshot(path=os.path.join(OUT, f"k46a-zar-yanlis-{ad}.png"))
        if boy[0] == 430:
            # 1-2) yalnız yanlış çift: öğrencinin eşlemesi üstü çizili → doğrusu; doğru çiftler sayıyla, bütün anahtar dökülmez
            check(o["tur"] == "yanlis" and o["ayrinti"] == "esle" and len(o["satir"]) == 1 and o["senin"] == [yanlis[1]] and o["dogrusu"] == [yanlis[2]],
                  f"K-46a zar: yalnız yanlış eşlenen çift listelenir, cevabın ve doğrusu ({o['satir']}, {o['senin']} → {o['dogrusu']})")
            digerleri = [x for x in ZAR_SAG if x != yanlis[2] and x != yanlis[1]]
            check(o["dogrusuKutu"] == 1 and "4 çift doğru" in o["sayi"] and not any(x in o["metin"] for x in digerleri),
                  f"K-46a zar: tek kutu, '4 çift doğru', doğru çiftler çekmecede yinelenmez ({o['dogrusuKutu']}, {o['sayi']!r})")
            # 5) genel açıklama kendiliğinden yok (yalnız "Neden?" dokunuşunda)
            check(o["neden"] == 0, f"K-46a: yanlışta açıklama kendiliğinden açılmaz ({o['neden']})")
            # 3) eşleştirmede düzeltilen yanlış doğru sayılır
            k46a_ac(pg, "1/A", 6, "[data-test=esle]")
            ilk = True
            while pg.locator("[data-test=devam]").count() == 0:
                c = json.loads(pg.locator("[data-test=e2e-cevap]").get_attribute("data-cevap"))["ciftler"]
                simdi = pg.evaluate("() => document.querySelector('[data-test=esle-simdiki]').innerText.trim()")
                sol = ["der Tee", "die Rechnung", "der Kuchen", "das Wasser"]; li = sol.index(simdi); r = dict((a, b) for a, b in c)[li]
                if ilk: pg.locator(f"[data-sag='{(r + 1) % 4}']").first.tap(); pg.wait_for_timeout(120); ilk = False
                pg.locator(f"[data-sag='{r}']").first.tap(); pg.wait_for_timeout(150)
            o = pg.evaluate(CEKMECE)
            if OUT: pg.screenshot(path=os.path.join(OUT, f"k46a-esle-duzeltildi-{ad}.png"))
            check(o["tur"] == "dogru" and o["baslik"].strip() == "İkinci denemede tamamladın." and o["puan"].strip().startswith("8") and len(o["satir"]) == 1 and "3 çift ilk denemede doğru" in o["sayi"],
                  f"K-46a: eşleştirmede düzeltilen yanlış doğru sayılır, puan ilk deneme oranıyla, yalnız karıştırılan çift listelenir ({o['tur']}, {o['baslik']!r}, {o['puan']!r}, {o['satir']}, {o['sayi']!r})")
        # 4) boşlukta yanlış taş: öğrencinin cevabı üstü çizili, yanında doğrusu (havuz basamağı)
        k46a_ac(pg, "1/A", 1, "[data-test=basamak-yerlestir]")
        dogru = json.loads(pg.locator("[data-test=e2e-cevap]").get_attribute("data-cevap"))["metin"]
        taslar = pg.locator("[data-test=basamak-yerlestir] [data-tas]").evaluate_all("(xs) => xs.map((x) => x.dataset.tas)")
        baska = next(x for x in taslar if x.lower() != dogru.lower())
        pg.locator(f"[data-tas='{baska}']").first.tap(); pg.tap("[data-test=kontrol]"); pg.wait_for_selector("[data-test=devam]"); pg.wait_for_timeout(250)
        goster(pg)
        b = pg.evaluate(CEKMECE)
        if OUT: pg.screenshot(path=os.path.join(OUT, f"k46a-bosluk-yanlis-{ad}.png"))
        if boy[0] == 430:
            check(b["ayrinti"] == "bosluk" and b["senin"] == [baska] and b["dogrusu"] == [dogru] and "Sie trinken?" in b["metin"] and b["dogrusuKutu"] == 1,
                  f"K-46a boşluk: cevabın üstü çizili, yanında doğrusu, cümlenin devamıyla ({b['senin']} → {b['dogrusu']})")
            # 7) "Anladım" yanlış çekmeceyi kapatır, sıradaki öğe açılır
            pg.tap("[data-test=devam]"); pg.wait_for_selector("[data-test=basamak-yerlestir], [data-test=answer], [data-test=basamak-sec]")
            check(pg.locator("[data-test=geri-bildirim]").count() == 0 and b["devamMetin"] == "Anladım", f"K-46a: 'Anladım' çekmeceyi kapatır, sıradaki öğe açılır ({b['devamMetin']!r})")
        else:
            # 6) 375×667: zar ve boşluk yanlış çekmecesinde "Anladım" kaydırmasız görünür
            check(o["devamAlt"] <= o["pencere"] and o["sayfa"] <= o["pencere"] and b["devamAlt"] <= b["pencere"] and b["sayfa"] <= b["pencere"],
                  f"K-46a 375×667: 'Anladım' kaydırmasız (zar {o['devamAlt']:.0f}/{o['pencere']}, sayfa {o['sayfa']}; boşluk {b['devamAlt']:.0f}/{b['pencere']}, sayfa {b['sayfa']})")
        ctx.close()
    # 8) kitin kataloğunda çoklu seçim ayrıntısı: "İşaretledin ama yanlış" ve "Kaçırdın" ayrı satır
    ctx = tar.new_context(viewport={"width": 430, "height": 932}, device_scale_factor=1, color_scheme="dark", locale="tr-TR", service_workers="block")
    pg = new_page(ctx); login_onboard(pg, PORT)
    pg.wait_for_function("() => location.hash === '#/today' || location.hash === ''"); pg.wait_for_timeout(800)
    pg.goto("about:blank"); pg.goto(f"http://127.0.0.1:{PORT}/?kitap#/tasarim"); pg.wait_for_selector("[data-ornek=kit-cekmece-ayrinti-sec]")
    s2 = pg.evaluate("() => { const k = document.querySelector('[data-ornek=kit-cekmece-ayrinti-sec]'); return { y: k.querySelectorAll('[data-test=ayrinti-yanlis]').length, k: k.querySelectorAll('[data-test=ayrinti-kacan]').length, de: k.querySelectorAll('[data-test=ayrinti-kacan] [lang=de]').length }; }")
    if OUT: pg.locator("[data-ornek=kit-cekmece-ayrinti-sec]").screenshot(path=os.path.join(OUT, "k46a-katalog-sec-koyu.png"))
    check(s2 == {"y": 1, "k": 1, "de": 1}, f"K-46a çoklu seçim: yanlış işaretlenen ve kaçırılan ayrı satır, Almanca lang=de ({s2})")
    ctx.close()

with sync_playwright() as p:
    tar = getattr(p, TARAYICI).launch()
    srv = serve(PORT)
    for sema in ("light", "dark"):
        opts = dict(p.devices[CIHAZ]) if CIHAZ else {"viewport": {"width": 430, "height": 932}, "device_scale_factor": 1, "has_touch": True}
        ctx = tar.new_context(**opts, color_scheme=sema, locale="tr-TR", service_workers="block")
        yoksun_ekle(ctx)
        pg = new_page(ctx); login_onboard(pg, PORT)
        # kurulumun kaydı yerel depoya yazılırken sayfa yeniden açılmasın (yoksa kurulum yeniden gelir)
        pg.wait_for_function("() => location.hash === '#/today' || location.hash === ''"); pg.wait_for_timeout(800)
        pg.on("console", lambda m: HATA.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        pg.on("pageerror", lambda e: HATA.append(str(e)))
        s = "acik" if sema == "light" else "koyu"
        # 1) harf karoları: başlangıç ölçüsü
        ac(pg, 0)
        o = pg.evaluate(OLC)
        check(o["karoSay"] == 5, f"harf karoları 5 ({o['karoSay']})")
        check(o["karoMin"] >= 44, f"karo dokunma hedefi ≥ 44 px ({o['karoMin']:.0f})")
        check(o["enDe"] >= o["enTr"], f"Almanca en büyük yazı (de {o['enDe']} ≥ tr {o['enTr']})")
        check(not o["tasma"], "yatay taşma yok")
        check(o["tahtaOran"] >= 1 / 3, f"tahta ekranın üçte birinden büyük ({o['tahtaOran']:.2f})")
        if OUT: pg.screenshot(path=os.path.join(OUT, f"k8b-harf-baslangic-{s}.png"))
        # yanlış karo: sallanır, dizilmez, hamle sayılır
        h = hedef(pg)
        yanlis = next(b for b in pg.evaluate("() => [...document.querySelectorAll('[data-test=oyun-karolar] [data-karo]')].map((e) => e.dataset.karo)") if b != h[0])
        pg.locator(f"[data-test=oyun-karolar] [data-karo='{yanlis}']").first.tap(); pg.wait_for_timeout(40)
        check(pg.locator("[data-test=oyun-karolar] .salla").count() == 1, "yanlış karo sallanır")
        check(pg.locator("[data-test=oyun-yuva].dolu").count() == 0, "yanlış karo dizilmez")
        check("1 hamle" in pg.inner_text("[data-test=oyun-hamle]"), "hamle sayılır")
        if OUT: pg.screenshot(path=os.path.join(OUT, f"k8b-harf-yanlis-{s}.png"))
        # ipucu: sıradaki birimi koyar; geri al döndürür
        pg.tap("[data-test=oyun-ipucu-ver]"); pg.wait_for_timeout(60)
        check(pg.locator("[data-test=oyun-yuva].dolu").count() == 1 and pg.inner_text("[data-test=oyun-yuva].dolu") == h[0], "ipucu ilk harfi koyar")
        pg.tap("[data-test=oyun-geri-al]"); pg.wait_for_timeout(60)
        check(pg.locator("[data-test=oyun-yuva].dolu").count() == 0, "geri al son harfi döndürür")
        pg.locator(f"[data-test=oyun-karolar] [data-karo='{h[0]}']").first.tap(); pg.locator(f"[data-test=oyun-karolar] [data-karo='{h[1]}']:not(.soluk)").first.tap()
        pg.wait_for_timeout(60)
        if OUT: pg.screenshot(path=os.path.join(OUT, f"k8b-harf-orta-{s}.png"))
        coz(pg)
        pg.wait_for_selector("[data-test=geri-bildirim], [data-test=devam]", timeout=4000)
        check(pg.locator("[data-test=oyun-yuva].dogru").count() == 5, "doğru anında yuvalar yeşil")
        if OUT: pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT, f"k8b-harf-dogru-{s}.png"))
        # 2) uzun sözcük (13 harf): karolar sığar, taşma yok
        ac(pg, 1); o = pg.evaluate(OLC)
        check(o["karoMin"] >= 44 and not o["tasma"], f"13 harfte karo ≥ 44 px ve taşma yok ({o['karoMin']:.0f})")
        if OUT: pg.screenshot(path=os.path.join(OUT, f"k8b-harf-uzun-{s}.png"))
        # 3) tanım ipucu
        ac(pg, 2); check(pg.locator("[data-test=oyun-ipucu]").count() == 1, "tanım ipucu görünür")
        # 4) hece karoları, cümle bağlamı
        ac(pg, 3)
        check(pg.evaluate("() => document.querySelector('[data-test=oyun-bulmaca]').dataset.birim") == "hece", "hece karoları")
        if OUT: pg.screenshot(path=os.path.join(OUT, f"k8b-hece-baslangic-{s}.png"))
        ac(pg, 4); o = pg.evaluate(OLC); check(not o["tasma"], "uzun hece sözcüğünde taşma yok")
        coz(pg); pg.wait_for_selector("[data-test=devam]", timeout=4000)
        if OUT: pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT, f"k8b-hece-dogru-{s}.png"))
        # 5) harf yılanı: kelime karoları
        ac(pg, 5)
        check(pg.evaluate("() => document.querySelector('[data-test=oyun-bulmaca]').dataset.birim") == "kelime", "uzun cümle kelime karosuyla")
        o = pg.evaluate(OLC); check(o["karoMin"] >= 44 and not o["tasma"], "kelime karoları ≥ 44 px, taşma yok")
        if OUT: pg.screenshot(path=os.path.join(OUT, f"k8b-kelime-baslangic-{s}.png"))
        coz(pg); pg.wait_for_selector("[data-test=devam]", timeout=4000)
        check(pg.locator("[data-test=oyun-yuva].dogru").count() == 7, "cümle tahtada yeşil (7 kelime)")
        check(pg.locator("[data-test=oyun-ipucu]").count() == 1, "harf yılanı tahtada görünür")
        # 6) hafıza: kapalı kartlar, yanlış çift 0,8 sn sonra kapanır, doğru çift açık kalır, bitince doğru çekmecesi
        ac(pg, 6, "[data-test=oyun-hafiza]")
        k = pg.locator("[data-test=oyun-kart]")
        check(k.count() == 8, f"hafızada 8 kart ({k.count()})")
        kb = pg.evaluate("() => Math.min(...[...document.querySelectorAll('[data-test=oyun-kart]')].map((e) => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height)))")
        check(kb >= 44, f"kart dokunma hedefi ≥ 44 px ({kb:.0f})")
        check(pg.locator("[data-test=oyun-rakip] svg").count() >= 1, "Brezi karşı oyuncu olarak ekranda")
        check(pg.locator("[data-test=oyun-kart].acik").count() == 0, "hafızada kartlar kapalı başlar")
        if OUT: pg.screenshot(path=os.path.join(OUT, f"k8b-hafiza-baslangic-{s}.png"))
        cift = pg.evaluate("() => [...document.querySelectorAll('[data-test=oyun-kart]')].map((e) => [e.dataset.cift, e.dataset.taraf])")
        a = next(i for i, c in enumerate(cift) if c[1] == "sol"); b = next(i for i, c in enumerate(cift) if c[1] == "sag" and c[0] != cift[a][0])
        k.nth(a).tap(); k.nth(b).tap(); pg.wait_for_timeout(100)
        check(pg.locator("[data-test=oyun-kart].yanlis").count() == 2, "tutmayan çift yanlış görünür")
        if OUT: pg.screenshot(path=os.path.join(OUT, f"k8b-hafiza-yanlis-{s}.png"))
        pg.wait_for_timeout(900)
        check(pg.locator("[data-test=oyun-kart].acik").count() == 0, "tutmayan çift 0,8 sn sonra kapanır")
        for c in sorted(set(x[0] for x in cift)):
            for i, x in enumerate(cift):
                if x[0] == c: k.nth(i).tap()
            pg.wait_for_timeout(120)
            if c == "1" and OUT: pg.screenshot(path=os.path.join(OUT, f"k8b-hafiza-orta-{s}.png"))
        pg.wait_for_selector("[data-test=devam]", timeout=4000)
        check(pg.locator("[data-test=oyun-kart].bulundu").count() == 8, "bütün çiftler bulundu, doğru çekmecesi")
        if OUT: pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT, f"k8b-hafiza-dogru-{s}.png"))
        # 7) kart oyunu: 8 çift iki tura bölünür, kartlar açık başlar
        ac(pg, 7, "[data-test=oyun-hafiza]")
        check(pg.locator("[data-test=oyun-kart]").count() == 8 and pg.locator("[data-test=oyun-kart].acik").count() == 8, "kart oyunu: 4 çiftlik tur, kartlar açık")
        check(not pg.evaluate(OLC.replace("[data-test=oyun-tahta]", "[data-test=oyun-tahta]"))["tasma"], "kart oyununda taşma yok")
        if OUT: pg.screenshot(path=os.path.join(OUT, f"k8b-kart-baslangic-{s}.png"))
        # 8) quiz: süre halkası, çarpan; doğru cevapta çarpan büyür; süre bitince doğrusu puansız
        ac(pg, 8, "[data-test=oyun-quiz]")
        check(pg.locator("[data-test=oyun-sure]").count() == 1 and int(pg.get_attribute("[data-test=oyun-sure]", "data-kalan")) >= 19, "quizde 20 sn süre halkası")
        check(pg.inner_text("[data-test=oyun-carpan]") == "×1", "çarpan ×1 başlar")
        o = pg.evaluate(OLC); check(not o["tasma"] and o["enDe"] >= o["enTr"], "quizde taşma yok, Almanca en büyük")
        if OUT: pg.screenshot(path=os.path.join(OUT, f"k8b-quiz-baslangic-{s}.png"))
        for _ in range(2):
            d = json.loads(pg.locator("[data-test=e2e-cevap]").get_attribute("data-cevap"))["secilen"][0]
            pg.locator(f"[data-secenek='{d}']").first.tap(); pg.wait_for_selector("[data-test=devam]", timeout=4000)
            if OUT and _ == 0: pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT, f"k8b-quiz-dogru-{s}.png"))
            pg.tap("[data-test=devam]"); pg.wait_for_selector("[data-test=oyun-quiz]")
        check(pg.inner_text("[data-test=oyun-carpan]") == "×2", f"iki doğrudan sonra çarpan ×2 ({pg.inner_text('[data-test=oyun-carpan]')})")
        # 9) zar: zar at → görev → seçim → Brezi'nin sırası → ... → bitti
        ac(pg, 11, "[data-test=oyun-zar]")
        check(pg.locator("[data-test=oyun-rakip] svg").count() >= 1, "zarda Brezi karşı oyuncu olarak ekranda")
        o = pg.evaluate(OLC); check(not o["tasma"], "zarda taşma yok")
        zb = pg.evaluate("() => { const b = document.querySelector('[data-test=oyun-zar-at]').getBoundingClientRect(); return Math.min(b.width, b.height); }")
        check(zb >= 44, f"zar dokunma hedefi ≥ 44 px ({zb:.0f})")
        if OUT: pg.screenshot(path=os.path.join(OUT, f"k8b-zar-baslangic-{s}.png"))
        tur = 0
        while pg.locator("[data-test=devam]").count() == 0 and tur < 8:
            pg.wait_for_selector("[data-test=oyun-zar-dugme], [data-test=devam]", timeout=6000)
            if pg.locator("[data-test=devam]").count(): break
            pg.tap("[data-test=oyun-zar-dugme]"); pg.wait_for_selector("[data-test=oyun-gorev]", timeout=3000)
            if OUT and tur == 0: pg.screenshot(path=os.path.join(OUT, f"k8b-zar-gorev-{s}.png"))
            gorev = pg.inner_text("[data-test=oyun-gorev]")
            sol = ["Um acht Uhr.", "In der Goethestraße.", "Mit dem Bus.", "Drei Euro.", "Am Montag."]
            sag = ["Wann beginnt der Kurs?", "Wo wohnst du?", "Wie fährst du zur Arbeit?", "Was kostet das Ticket?", "Wann hast du frei?"]
            dogru = sag[sol.index(gorev)]
            pg.locator("[data-test=oyun-secenekler] [data-secenek]", has_text=dogru).first.tap(); pg.wait_for_timeout(150)
            if OUT and tur == 0: pg.screenshot(path=os.path.join(OUT, f"k8b-zar-dogru-{s}.png"))
            if tur == 0:
                pg.wait_for_selector("[data-test=oyun-rakip-cevap]", timeout=4000)
                if OUT: pg.screenshot(path=os.path.join(OUT, f"k8b-zar-rakip-{s}.png"))
            tur += 1
            pg.wait_for_selector("[data-test=oyun-zar-dugme], [data-test=devam]", timeout=8000)
        check(pg.locator("[data-test=devam]").count() == 1, f"zar oyunu biter, doğru çekmecesi ({tur} tur)")
        check(pg.locator("[data-test=oyun-bitti]").count() == 1, "puan tablosu ve sonuç")
        if OUT: pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT, f"k8b-zar-bitti-{s}.png"))
        # 10) K-8c1 quiz: cümle ve şıklar tek blokta (boş bant ≤ 120 px), son soruda tur özeti ve "Yeniden oyna"
        ac(pg, 8, "[data-test=oyun-quiz]")
        bant = pg.evaluate("() => { const c = document.querySelector('[data-test=cumle]').getBoundingClientRect(); const o = document.querySelector('[data-test=quiz-secenekler]').getBoundingClientRect(); return o.top - c.bottom; }")
        check(bant <= 120, f"quizde cümle ile şıklar arası boş bant ≤ 120 px ({bant:.0f})")
        for q in range(3):
            d = json.loads(pg.locator("[data-test=e2e-cevap]").get_attribute("data-cevap"))["secilen"][0]
            pg.locator(f"[data-secenek='{d}']").first.tap(); pg.wait_for_selector("[data-test=devam]", timeout=4000)
            if q < 2: pg.tap("[data-test=devam]"); pg.wait_for_selector("[data-test=oyun-quiz]")
        check(pg.locator("[data-test=quiz-ozet]").count() == 1 and pg.get_attribute("[data-test=quiz-ozet]", "data-dogru") == "3", "quiz sonunda tur özeti (3/3)")
        if OUT: pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(OUT, f"k8c1-quiz-son-{s}.png"))
        pg.tap("[data-test=quiz-yeniden]"); pg.wait_for_selector("[data-test=oyun-quiz]")
        check(pg.locator("[data-test=devam]").count() == 0 and pg.locator("[data-test=quiz-ozet]").count() == 0 and pg.locator("[data-test=oyun-rauten] .on, [data-test=oyun-rauten] [data-on='1']").count() == 0 and pg.locator("[data-test=cumle]").count() == 1,
              "\"Yeniden oyna\" turu ilk sorudan başlatır")
        # 11) K-8c1 zar sonu kutlama anı (bitti ekranında kutlama katmanı ve skor)
        # 12) K-8c1 kelime ızgarası: 12 sütun iki sayfa, hücre ≥ 44 px, sürükleme ve dokunuş yolu, yanlış seçim, başka kelime
        ac(pg, 12, "[data-test=oyun-izgara]")
        z = pg.locator("[data-test=oyun-izgara]")
        check(z.get_attribute("data-boy") == "12" and int(z.get_attribute("data-sutun-bant")) == 2 and z.get_attribute("data-sayfa").startswith("1/"), f"12 sütunlu ızgara iki sütun sayfası ({z.get_attribute('data-boy')}, {z.get_attribute('data-sayfa')})")
        hm = pg.evaluate("() => Math.min(...[...document.querySelectorAll('[data-test=izgara-hucre]')].map((e) => { const b = e.getBoundingClientRect(); return Math.min(b.width, b.height); }))")
        check(hm >= 44, f"12 sütunlu ızgarada en küçük hücre ≥ 44 px ({hm:.0f})")
        o = pg.evaluate(OLC); check(not o["tasma"], "ızgarada yatay taşma yok")
        if OUT: pg.screenshot(path=os.path.join(OUT, f"k8c1-izgara-baslangic-{s}.png"))
        sy0 = pg.evaluate("() => scrollY")
        yapi_b = izgara_yapi(pg)
        izgara_dokun(pg, 2)  # başka kelime (sıradaki değil): cevap gitmez
        check(pg.locator("[data-test=devam]").count() == 0 and pg.locator("[data-test=izgara-hucre].baska").count() >= 2, "ızgarada başka kelime kehribar yanar, cevap gitmez")
        check(abs(pg.evaluate("() => scrollY") - sy0) < 1, "sürükleme sırasında sayfa kaymaz")
        pg.wait_for_timeout(800)
        izgara_surukle(pg, 0); pg.wait_for_selector("[data-test=devam]", timeout=4000)
        check(pg.locator("[data-test=izgara-bulunan]").count() == 1, "bulunan kelime listede yeşil")
        if OUT: pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT, f"k8c1-izgara-dogru-{s}.png"))
        pg.tap("[data-test=devam]"); pg.wait_for_selector("[data-test=oyun-izgara]")
        izgara_dokun(pg, 1); pg.wait_for_selector("[data-test=devam]", timeout=4000)
        check(pg.locator("[data-test=izgara-bulunan]").count() == 2, "iki dokunuşla (ilk ve son harf) kelime bulunur")
        check(izgara_yapi(pg) == yapi_b, f"ızgaranın sayfa yapısı kelime bulununca değişmez ({yapi_b})")
        pg.tap("[data-test=devam]"); pg.wait_for_selector("[data-test=oyun-izgara]")
        a, b = izgara_yer(pg, 2)
        izgara_hucre(pg, *a).tap(); pg.wait_for_timeout(40)
        ss_ = int(z.get_attribute("data-sayfa-sutun")); yanlis_t = a[1] + 1 if (a[1] + 1) % ss_ and a[1] + 1 < int(z.get_attribute("data-boy")) else a[1] - 1
        izgara_hucre(pg, a[0], yanlis_t).tap(); pg.wait_for_timeout(60)
        check(pg.locator("[data-test=izgara-hucre].yanlis").count() >= 1 and pg.locator("[data-test=devam]").count() == 0, "kelime olmayan seçim yanlış yanar, cevap gitmez")
        # 13) K-8c1 kelime avı (yaz gövdesi): önce ızgara, hepsi bulununca yazma alanı
        ac(pg, 17, "[data-test=oyun-izgara]")
        check(pg.get_attribute("[data-test=oyun-izgara]", "data-kip") == "av" and pg.locator("[data-test=izgara-aranan]").count() == 6, "kelime avı notu yaz adımında ızgarayı açar (6 kelime)")
        if OUT: pg.screenshot(path=os.path.join(OUT, f"k8c1-av-baslangic-{s}.png"))
        yapi_av = izgara_yapi(pg)
        tek = [i for i in range(6) if izgara_ayni_sayfa(pg, i)]
        check(len(tek) >= 1, f"kelime avında tek sayfada duran kelime var ({len(tek)})")
        n0 = pg.locator("[data-test=izgara-bulunan]").count(); izgara_surukle(pg, tek[0])
        check(pg.locator("[data-test=izgara-bulunan]").count() == n0 + 1, "parmağı sürükleyerek kelime bulunur")
        for i in range(6):
            if i != tek[0]: izgara_dokun(pg, i)
        check(pg.locator("[data-test=izgara-bulunan]").count() == 6 and pg.locator("[data-test=oyun-kutlama]").count() == 0, "kelime avında altı kelime bulundu")
        check(izgara_yapi(pg) == yapi_av, f"kelime avında tahtanın sayfa yapısı oyun boyunca değişmez ({yapi_av})")
        if OUT: pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT, f"k8c1-av-bitti-{s}.png"))
        pg.tap("[data-test=izgara-yaz]"); pg.wait_for_timeout(200)
        check(pg.locator("[data-test=oyun-izgara]").count() == 0 and pg.locator("textarea").count() >= 1, "kelime avından sonra yazma alanı açılır")
        # 14) K-8c1 zar sonu kutlama anı
        ac(pg, 11, "[data-test=oyun-zar]")
        tur = 0
        while pg.locator("[data-test=devam]").count() == 0 and tur < 8:
            pg.wait_for_selector("[data-test=oyun-zar-dugme], [data-test=devam]", timeout=6000)
            if pg.locator("[data-test=devam]").count(): break
            pg.tap("[data-test=oyun-zar-dugme]"); pg.wait_for_selector("[data-test=oyun-gorev]", timeout=3000)
            sol = ["Um acht Uhr.", "In der Goethestraße.", "Mit dem Bus.", "Drei Euro.", "Am Montag."]
            sag = ["Wann beginnt der Kurs?", "Wo wohnst du?", "Wie fährst du zur Arbeit?", "Was kostet das Ticket?", "Wann hast du frei?"]
            pg.locator("[data-test=oyun-secenekler] [data-secenek]", has_text=sag[sol.index(pg.inner_text("[data-test=oyun-gorev]"))]).first.tap()
            tur += 1
            pg.wait_for_selector("[data-test=oyun-zar-dugme], [data-test=devam]", timeout=8000)
        k = pg.locator("[data-test=oyun-kutlama]")
        check(k.count() == 1 and pg.locator("[data-test=oyun-kutla-skor]").count() == 1 and pg.locator("[data-test=oyun-kutlama] svg").count() >= 1, "zar sonunda kutlama anı (skor ve Brezi'nin tepkisi)")
        if sema == "light":
            pg.clock.install(); ac(pg, 10, "[data-test=oyun-quiz]")
            pg.clock.run_for(21000); pg.wait_for_selector("[data-test=devam]", timeout=4000)
            check(pg.locator(".kit-secenek.dogru").count() >= 1, "süre bitince doğrusu gösterilir")
            check(pg.locator(".kit-secenek.yanlis").count() == 0, "süre biter, ceza yok (yanlış işareti yok)")
            if OUT: pg.screenshot(path=os.path.join(OUT, f"k8b-quiz-sure-{s}.png"))
            pg.evaluate("sessionStorage.setItem('e2e-kitap-ekran', '8')"); pg.goto("about:blank"); pg.goto(f"http://127.0.0.1:{PORT}/#/kitap/ornek/4/A/2")
            pg.wait_for_selector("[data-test=oyun-quiz]")
            check(pg.get_attribute("[data-test=oyun-quiz]", "data-sureli") == "0", "destek 2'de süre kapalı")
        ctx.close()
    k46a(tar)
    check(not HATA, f"konsol hatası 0 ({HATA[:3]})")
    tar.close()
finish()
