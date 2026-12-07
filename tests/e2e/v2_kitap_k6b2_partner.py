#!/usr/bin/env python3
"""
K-6b2 — partner ekranının uzman turu uçtan uca (sahte ünite `#/kitap/ornek/1/A`, partner adımı; sahte sunucu; sahte konuşma tanıma):
  1. Partnerin görünen her balonunda karakter yüzü (rol için karakter yoksa Brezi; gri/nötr simge yok).
  2. Sahne bandı ekran yüksekliğinin en az dörtte biri ve kaydırmadan görünür.
  3. Sıra öğrencideyken mikrofon ana eylem (≥ 72 px, tek ana eylem); kayıtta dalga hareket eder, "hareketi azalt"ta durur.
  4. Hedef kalıp söylenince öğrencinin balonunda tik ve puan uçuşu.
  5. Konuşma sonu raporu: "en iyi cümlen" + üç kart (iyi söylediğin · şöyle de denir · bir sonraki sefer dene).
  6. Yönerge ekranda bir kez; karşı tarafın yalnız son sözü görünür (iki soru aynı ekranda durmaz).
  Ayrıca 375×667'de sohbet kaydırmasız; konsol hatası 0. Tabaka: k6b2-{bos,dinliyor,kayitta,dogru-kalip,rapor}-{light,dark}.png (10).
  python v2_kitap_k6b2_partner.py [--browser webkit --device "iPhone 15"] [--out /tmp/k6b2]
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard, default_ai, HELD, CORS, BROWSER

PORT = int(os.environ.get("PORT", "4274"))
BASE = f"http://127.0.0.1:{PORT}/"
OUT = arg("--out", None)
PARTNER_EKRAN = 18
YANIT = ["Gern. Und was möchten Sie trinken?", "Ein Kaffee kostet drei Euro.", "Gern. Sonst noch etwas?", "Das macht drei Euro, bitte."]
SOZ = ["Ich hätte gern einen Kaffee.", "Was kostet der Kaffee?", "Nein, danke.", "Zahlen, bitte.", "Danke schön."]
SAHTE_SR = """
window.__sr = { metin: 'Ich hätte gern einen Kaffee.' };
class SahteSR {
  start() { setTimeout(() => { const r = [{ transcript: '…' }]; r.isFinal = false; this.onresult && this.onresult({ results: [r] }); }, 60); }
  stop() { setTimeout(() => { const r = [{ transcript: window.__sr.metin }]; r.isFinal = true; this.onresult && this.onresult({ results: [r] }); this.onend && this.onend(); }, 80); }
  abort() { setTimeout(() => this.onend && this.onend(), 10); }
}
window.webkitSpeechRecognition = SahteSR; window.SpeechRecognition = SahteSR;
try { localStorage.setItem('dw2-mic-explained', '1'); } catch (e) {}
"""

DURUM = {"n": 0, "tut": False}
def isleyici(task, v):
    if task == "roleplay_turn":
        out = {"reply_de": YANIT[min(DURUM["n"], len(YANIT) - 1)], "end": False}
        DURUM["n"] += 1
        if DURUM["tut"]:
            DURUM["tut"] = False
            return "hold", out
        return 200, out
    return default_ai(task, v)

def birak():
    while HELD:
        r, task, out = HELD.pop(0)
        r.fulfill(status=200, headers=CORS, body=json.dumps({"task": task, "output": out, "model": "m", "ms": 5}))

def foto(pg, ad):
    if OUT:
        os.makedirs(OUT, exist_ok=True); pg.wait_for_timeout(350); pg.screenshot(path=os.path.join(OUT, ad))

def partnere(pg):
    pg.evaluate(f"() => {{ sessionStorage.setItem('e2e-kitap-yolu', '1'); sessionStorage.setItem('e2e-kitap-ekran', '{PARTNER_EKRAN}'); }}")
    pg.goto("about:blank"); pg.goto(BASE + "#/kitap/ornek/1/A")
    pg.wait_for_selector("[data-test=kitap-adim][data-tur=partner]", timeout=20000)
    pg.tap("[data-test=kontrol]")
    pg.wait_for_selector("[data-test=partner-sahne]")

def kaydirma(pg):
    return pg.evaluate("() => { const g = document.querySelector('.kt-govde'); return g ? g.scrollHeight - g.clientHeight : 0; }")

def gorunen_partner_balonlari(pg):
    return pg.evaluate("""() => [...document.querySelectorAll('[data-test=partner-sohbet] [data-test=balon][data-kimin=karakter]')]
      .filter((b) => b.getClientRects().length).map((b) => { const y = b.querySelector('.kit-yuz'); return y ? (y.getAttribute('data-yuz') || 'karakter') : 'yok'; })""")

def soyle(pg, metin):
    """mikrofona dokun → kayıtta → dokun → sahte tanıma metni verir"""
    pg.evaluate("(m) => { window.__sr.metin = m; }", metin)
    pg.tap("[data-test=partner-mik] [data-test=mikrofon] button")
    pg.wait_for_selector("[data-test=partner-mik][data-durum=dinliyor]")
    pg.tap("[data-test=partner-mik] [data-test=mikrofon] button")

def kos(p, tema):
    hatalar = []
    b, ctx = launch(p, color_scheme=tema)
    ctx.add_init_script(SAHTE_SR)
    pg = new_page(ctx, isleyici)
    pg.on("console", lambda m: hatalar.append(m.text) if m.type == "error" and not re.search(r"Failed to load resource", m.text) else None)
    if tema == "dark": pg.emulate_media(reduced_motion="reduce")
    login_onboard(pg, PORT)
    DURUM["n"] = 0
    partnere(pg)
    yuk = pg.evaluate("() => innerHeight")

    # boş: sahne bandı, yüz, mikrofon ana eylem, kaydırmasız
    band = pg.evaluate("() => { const r = document.querySelector('[data-test=partner-sahne]').getBoundingClientRect(); return [r.top, r.height]; }")
    check(band[1] >= yuk / 4 - 0.5 and band[0] >= 0, f"{tema}: sahne bandı ekranın dörtte biri ({band[1]:.0f} / {yuk} px), kaydırmadan görünür")
    yuzler = gorunen_partner_balonlari(pg)
    check(len(yuzler) == 1 and all(y in ("brezi", "karakter") for y in yuzler), f"{tema}: partner balonunda karakter yüzü ({yuzler})")
    mik = pg.evaluate("() => { const r = document.querySelector('[data-test=partner-mik] .kit-mik').getBoundingClientRect(); return [r.width, r.height, r.bottom <= innerHeight]; }")
    check(min(mik[0], mik[1]) >= 72 and mik[2], f"{tema}: mikrofon ≥ 72 px ve görünür ({mik})")
    check(pg.locator("[data-test=kontrol]").count() == 0, f"{tema}: sıra öğrencideyken tek ana eylem mikrofon")
    check(kaydirma(pg) <= 1, f"{tema}: boş sohbet kaydırmasız ({kaydirma(pg)} px)")
    yonerge = pg.inner_text(".kt-yonerge-baslik, [data-test=yonerge]") if pg.locator(".kt-yonerge-baslik, [data-test=yonerge]").count() else ""
    if yonerge.strip():
        govde = pg.inner_text("[data-test=kitap-adim]")
        check(govde.count(yonerge.strip().split("\n")[0]) == 1, f"{tema}: yönerge ekranda bir kez")
    foto(pg, f"k6b2-bos-{tema}.png")

    # kayıtta: dalga; hareketi azalt'ta durur
    pg.tap("[data-test=partner-mik] [data-test=mikrofon] button")
    pg.wait_for_selector("[data-test=partner-mik][data-durum=dinliyor] [data-test=kayit-dalga]")
    anim = pg.evaluate("() => getComputedStyle(document.querySelector('[data-test=kayit-dalga] i')).animationName")
    if tema == "dark": check(anim == "none", f"{tema}: hareketi azalt'ta dalga durur ({anim})")
    else: check(anim not in ("none", ""), f"{tema}: kayıtta dalga hareket eder ({anim})")
    check(pg.locator("[data-test=kayit-dalga]").count() == 2 and pg.locator("[data-test=yazarak]").count() == 0, f"{tema}: kayıtta yan düğmeler dalgaya döner")
    foto(pg, f"k6b2-kayitta-{tema}.png")

    # dinliyor: karşı taraf cevabını hazırlıyor (yanıt tutulur)
    DURUM["tut"] = True
    pg.tap("[data-test=partner-mik] [data-test=mikrofon] button")
    pg.wait_for_selector("[data-test=partner-sohbet] [data-hal=yaziliyor]")
    yaz_yuz = pg.evaluate("() => !!document.querySelector('[data-test=partner-sohbet] [data-hal=yaziliyor] .kit-yuz')")
    check(yaz_yuz, f"{tema}: yazıyor balonunda da yüz")
    check(pg.locator("[data-test=partner-mik].bekle, [data-test=partner-mik][aria-disabled=true]").count() == 1, f"{tema}: beklerken mikrofon kapalı")
    foto(pg, f"k6b2-dinliyor-{tema}.png")
    birak()

    # doğru kalıp: öğrencinin balonunda tik ve puan uçuşu
    pg.wait_for_function("(d) => (document.querySelector('[data-test=partner-sohbet]')?.textContent ?? '').includes(d)", arg=YANIT[0], timeout=15000)
    check(pg.locator("[data-test=partner-sohbet] [data-test=kalip-tik]").count() == 1, f"{tema}: hedef kalıpta balonda tik")
    check(pg.locator("[data-test=partner-sohbet] [data-test=puan-ucus]").count() == 1, f"{tema}: puan uçuşu")
    check(pg.locator("[data-test=hedef-kaliplar] .kullandi").count() == 1, f"{tema}: kalıp çipinde tik")
    foto(pg, f"k6b2-dogru-kalip-{tema}.png")

    # sonraki turlar: karşı tarafın yalnız son sözü görünür; bitir → rapor
    for i, s in enumerate(SOZ[1:], start=1):
        if pg.locator("[data-test=partner-bitir]").count() and i >= 3: break
        once = DURUM["n"]
        soyle(pg, s)
        pg.wait_for_function("(d) => (document.querySelector('[data-test=partner-sohbet]')?.textContent ?? '').includes(d)", arg=YANIT[min(once, len(YANIT) - 1)], timeout=15000)
        pg.wait_for_selector("[data-test=partner-mik]:not(.bekle)")
        check(len(gorunen_partner_balonlari(pg)) == 1, f"{tema}: tur {i + 1}: ekranda karşı tarafın tek sözü")
    check(kaydirma(pg) <= 1, f"{tema}: sohbet kaydırmasız ({kaydirma(pg)} px)")
    pg.tap("[data-test=partner-bitir]")
    pg.wait_for_selector("[data-test=partner-rapor-kartlar]", timeout=15000)
    for t in ("en-iyi-cumle", "rapor-iyi", "rapor-denir", "rapor-dene"):
        check(pg.locator(f"[data-test={t}]").count() == 1, f"{tema}: raporda {t}")
    check(pg.locator("[data-test=rapor-denir] [data-test=duzeltme]").count() >= 1, f"{tema}: 'şöyle de denir' kartında düzeltme")
    eniyi = pg.inner_text("[data-test=en-iyi-cumle]")
    check("Was kostet" in eniyi or "hätte gern" in eniyi or "Zahlen" in eniyi, f"{tema}: en iyi cümle kalıplı söz ({eniyi!r})")
    foto(pg, f"k6b2-rapor-{tema}.png")
    pg.tap("[data-test=kontrol]")
    b.close()

    # 375×667: sohbet kaydırmasız (mikrofonlu düzen)
    br = getattr(p, BROWSER).launch()
    ctx = br.new_context(viewport={"width": 375, "height": 667}, device_scale_factor=1, has_touch=True, color_scheme=tema, locale="tr-TR", service_workers="block")
    ctx.add_init_script(SAHTE_SR)
    pg = new_page(ctx, isleyici)
    pg.on("console", lambda m: hatalar.append(m.text) if m.type == "error" and not re.search(r"Failed to load resource", m.text) else None)
    login_onboard(pg, PORT)
    DURUM["n"] = 1  # iki satırlık uzun yanıtla başla
    partnere(pg)
    check(kaydirma(pg) <= 1, f"{tema} 375×667: boş sohbet kaydırmasız ({kaydirma(pg)} px)")
    for s in SOZ[:2]:
        once = DURUM["n"]
        soyle(pg, s)
        pg.wait_for_function("(d) => (document.querySelector('[data-test=partner-sohbet]')?.textContent ?? '').includes(d)", arg=YANIT[min(once, len(YANIT) - 1)], timeout=15000)
        pg.wait_for_timeout(300)
        check(kaydirma(pg) <= 1, f"{tema} 375×667: {s} sonrası kaydırmasız ({kaydirma(pg)} px)")
    band = pg.evaluate("() => document.querySelector('[data-test=partner-sahne]').getBoundingClientRect().height")
    check(band >= 667 / 4 - 0.5, f"{tema} 375×667: sahne bandı dörtte bir ({band:.0f} px)")
    br.close()
    check(not hatalar, f"{tema}: konsol hatası 0 ({hatalar[:2]})")

with sync_playwright() as p:
    serve(PORT)
    for tema in ("light", "dark"):
        kos(p, tema)
finish()
