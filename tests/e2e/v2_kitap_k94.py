#!/usr/bin/env python3
"""
K-94 — sahibinin telefonda karşılaştığı üç kusur, uçtan uca (sahte ünite, sahte sunucu):
  1. ilk harf ipucu ("m _ _ _ _") ekrandayken ipucundaki harfi yazmadan kalanını yazan cevap doğru sayılır; tam yazılan da
  2. yanlışta sonuç çekmecesinde "Bir daha dene": aynı madde yeniden açılır (girdi boş, çekmece kapalı); ikinci denemede doğru
     "İkinci denemede tamamladın."; kayıtta ilk deneme yanlış kalır; doğruda düğme yok; çekmece ekrana sığar
     K-100: ilk yanlışta doğrusu gizli ve "Cevabı göster" var; dokununca açılır; yeniden denemedeki yanlışta açık
  3. partner ekranının yan düğmesinde tek sözcüklü etiket ("Yazarak") tek satırdır
  python v2_kitap_k94.py [--browser webkit --device "iPhone 15 Pro Max"] [--out /tmp/k94]
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard, API_CALLS
from v2_kitap_ortak import cevapla_basit, bekle_kosul

PORT = int(os.environ.get("PORT", "4294"))
BASE = f"http://127.0.0.1:{PORT}/"
OUT = arg("--out", None)

def foto(pg, ad):
    if OUT: os.makedirs(OUT, exist_ok=True); pg.wait_for_timeout(450); pg.screenshot(path=os.path.join(OUT, ad))

def ac(pg, ekran, destek=2, bolum="A"):
    pg.evaluate(f"() => {{ sessionStorage.setItem('e2e-kitap-yolu', '1'); sessionStorage.setItem('e2e-kitap-ekran', '{ekran}'); }}")
    pg.goto("about:blank"); pg.goto(BASE + f"#/kitap/ornek/1/{bolum}/{destek}"); pg.wait_for_selector("[data-test=kitap-adim]", timeout=20000)

def durum(pg):
    return (pg.get_attribute("[data-test=kitap-adim]", "data-tur"), json.loads(pg.get_attribute("[data-test=e2e-cevap]", "data-cevap")),
            int(pg.get_attribute("[data-test=e2e-cevap]", "data-basamak") or 1), pg.get_attribute("[data-test=kitap-adim]", "data-adim"))

def bosluga(pg, en_cok=14):
    """ilk boşluk ekranına kadar doğru cevapla geç"""
    for _ in range(en_cok):
        tur, c, b, once = durum(pg)
        if tur == "bosluk": return True
        cevapla_basit(pg, tur, c, b)
        if pg.locator("[data-test=geri-bildirim] [data-test=devam]").count(): pg.click("[data-test=geri-bildirim] [data-test=devam]")
        bekle_kosul(pg, "(a) => { const e = document.querySelector('[data-test=kitap-adim]'); return !e || e.dataset.adim !== a || e.dataset.sonuc === '0'; }", once)
    return False

def yaz(pg, metin):
    pg.fill("[data-test=answer]", metin); pg.click("[data-test=submit]"); pg.wait_for_selector("[data-test=geri-bildirim]", timeout=5000)

def baslik(pg): return pg.inner_text("[data-test=geri-bildirim]").split("\n")[0].strip()

def konum(pg):
    return json.loads(pg.evaluate("""() => new Promise((r) => { const q = indexedDB.open('dw2'); q.onsuccess = () => { try {
      const t = q.result.transaction('meta').objectStore('meta').get('kitap-oyna:ornek:u01:A'); t.onsuccess = () => r(t.result ? JSON.stringify(t.result.value) : 'null'); t.onerror = () => r('null');
    } catch (e) { r('null'); } }; q.onerror = () => r('null'); })"""))

def kos(p, tema):
    hatalar = []
    b, ctx = launch(p, color_scheme=tema)
    pg = new_page(ctx)
    pg.on("console", lambda m: hatalar.append(m.text) if m.type == "error" and not re.search(r"Failed to load resource", m.text) else None)
    login_onboard(pg, PORT)
    ac(pg, 1)
    check(bosluga(pg), f"{tema}: boşluk maddesine gelindi")

    # --- 1: ipucu ekranda; harfsiz cevap ---
    tur, c, bs, _ = durum(pg)
    check(bs == 2 and pg.locator("[data-test=basamak-ipucu]").count() == 1, f"{tema}: ilk harf ipucu ekranda (basamak {bs})")
    ipucu = pg.inner_text("[data-test=basamak-ipucu]")
    check(ipucu.strip()[0] == c["metin"][0], f"{tema}: ipucu cevabın ilk harfini gösterir ({ipucu.strip()[:5]})")
    yaz(pg, c["metin"][1:])
    check(baslik(pg) == "Tam isabet!", f"{tema}: harfsiz yazılan cevap doğru sayıldı ({c['metin'][1:]} → {baslik(pg)})")
    check(pg.locator("[data-test=bir-daha-dene]").count() == 0, f"{tema}: doğruda 'Bir daha dene' yok")
    foto(pg, f"k94-ipucu-{tema}.png")
    pg.click("[data-test=geri-bildirim] [data-test=devam]")
    bekle_kosul(pg, "() => !document.querySelector('[data-test=geri-bildirim]')")

    # --- 2: yanlış → Bir daha dene → doğru ---
    check(bosluga(pg), f"{tema}: ikinci boşluk maddesi")
    tur, c, bs, adim = durum(pg)
    anahtar_once = set((konum(pg) or {}).get("sonuc", {}).keys())
    yaz(pg, "xyz")
    check(baslik(pg) == "Bu sefer olmadı.", f"{tema}: yanlış cevap yanlış")
    check(pg.locator("[data-test=bir-daha-dene]").count() == 1, f"{tema}: yanlışta 'Bir daha dene' görünür")
    # K-100: ilk yanlışta doğru cevap gösterilmez; "Cevabı göster" ile aynı çekmecede açılır
    check(pg.locator("[data-test=geri-bildirim] .kit-cekmece-dogrusu").count() == 0 and pg.locator("[data-test=cevabi-goster]").count() == 1,
          f"{tema}: K-100 ilk yanlışta doğrusu gizli, 'Cevabı göster' var")
    pg.wait_for_timeout(500)  # çekmecenin yükselme hareketi bitsin
    vh = pg.evaluate("() => window.innerHeight")
    kutu = pg.locator("[data-test=geri-bildirim] [data-test=devam]").bounding_box()
    yk = pg.locator("[data-test=bir-daha-dene]").bounding_box()
    check(kutu and yk and kutu["y"] + kutu["height"] <= vh and yk["y"] >= 0 and yk["height"] >= 44, f"{tema}: çekmece ve iki düğme ekranda, dokunma alanı ≥44 ({yk and round(yk['height'])})")
    foto(pg, f"k94-yanlis-{tema}.png")
    pg.click("[data-test=cevabi-goster]")
    bekle_kosul(pg, "() => !!document.querySelector('[data-test=geri-bildirim] .kit-cekmece-dogrusu')")
    check(pg.locator("[data-test=geri-bildirim] .kit-cekmece-dogrusu").count() == 1 and pg.locator("[data-test=cevabi-goster]").count() == 0,
          f"{tema}: K-100 'Cevabı göster'e dokununca doğrusu aynı çekmecede açıldı")
    foto(pg, f"k100-goster-{tema}.png")
    pg.click("[data-test=bir-daha-dene]")
    bekle_kosul(pg, "() => !document.querySelector('[data-test=geri-bildirim]') && !!document.querySelector('[data-test=answer]')")
    check(pg.input_value("[data-test=answer]") == "", f"{tema}: madde yeniden açıldı, girdi boş")
    check(pg.get_attribute("[data-test=kitap-adim]", "data-adim") == adim, f"{tema}: aynı maddede kaldı")
    yaz(pg, "xyz")
    check(pg.locator("[data-test=bir-daha-dene]").count() == 1, f"{tema}: ikinci yanlışta yine denenebilir")
    check(pg.locator("[data-test=geri-bildirim] .kit-cekmece-dogrusu").count() == 1 and pg.locator("[data-test=cevabi-goster]").count() == 0,
          f"{tema}: K-100 'Bir daha dene'den sonraki yanlışta doğrusu açık")
    pg.click("[data-test=bir-daha-dene]")
    bekle_kosul(pg, "() => !document.querySelector('[data-test=geri-bildirim]') && !!document.querySelector('[data-test=answer]')")
    yaz(pg, c["metin"])
    check(baslik(pg) == "İkinci denemede tamamladın.", f"{tema}: yeniden denemede doğru ({baslik(pg)})")
    foto(pg, f"k94-ikinci-{tema}.png")
    pg.click("[data-test=geri-bildirim] [data-test=devam]")
    bekle_kosul(pg, "() => !document.querySelector('[data-test=geri-bildirim]')")
    pg.wait_for_timeout(300)
    k = konum(pg) or {}
    yeni = [a for a in k.get("sonuc", {}) if a not in anahtar_once]
    check(len(yeni) == 1 and k["sonuc"][yeni[0]] is False, f"{tema}: kayıtta ilk deneme yanlış kaldı ({yeni})")

    # --- 3: partner yan düğmesi tek satır ---
    for ekran in range(8, 40):
        ac(pg, ekran, 1)
        if pg.get_attribute("[data-test=kitap-adim]", "data-tur") == "partner": break
    else:
        ekran = None
    if ekran is not None and pg.locator(".kit-partner-yan").count():
        olcu = pg.eval_on_selector_all(".kit-partner-yan", """l => l.map(e => { const r = document.createRange(); const t = [...e.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
          if (!t) return null; r.selectNodeContents(t); return { metin: t.textContent.trim(), satir: r.getClientRects().length }; }).filter(Boolean)""")
        tek = [o for o in olcu if " " not in o["metin"]]
        check(all(o["satir"] == 1 for o in tek), f"{tema}: partner yan düğmesinde tek sözcük tek satır ({olcu})")
        foto(pg, f"k94-partner-{tema}.png")
    else:
        print(f"  not: {tema}: sahte ünitede partner yan düğmesi bulunamadı (ölçüm atlandı)")
    b.close()
    check(not hatalar, f"{tema}: konsol hatası 0 ({hatalar[:2]})")

with sync_playwright() as p:
    serve(PORT)
    for tema in ("light", "dark"):
        API_CALLS.clear(); kos(p, tema)
finish()
