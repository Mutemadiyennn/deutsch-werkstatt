#!/usr/bin/env python3
"""
K-119 — iki tablo kalıbı, uçtan uca (sahte raf: testin kendi yazdığı küçük paket; kitap içeriği yok):
  A. "kim söylüyor" ızgarası (seçim, tablo biçimi, üç ortak sütun, dört satır):
     her satırda her sütunun altında dokunulur kutu (≥ 44×44), alttaki ayrı seçenek düğmesi 0, satır adı hücrede yinelenmez;
     yönerge tablonun üstünde tam (kesilmez: scrollWidth <= clientWidth, üç noktasız), başlıktaki kesik Türkçe satır görünmez;
     yanlış kutudan sonra "Bir daha dene" kutuları boşaltır, doğru kutu kabul edilir; biten satırda doğru kutu yeşil
  B. fiil tablosu (boşluk, tablo biçimi, üç satır): biten satırda kök ile ek arasında boşluk 0 ("wohnst"); yalnız zamir olan
     satırın başı zamir (numara değil)
  430×932 ve 375×667, açık ve koyu; konsol hatası 0
  python3 v2_kitap_k119.py [--browser webkit --device "iPhone 15 Pro Max"] [--out /tmp/k119]
"""
import json, os, sys, tempfile, mimetypes
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard, raf_bagla, BROWSER
from v2_kitap_ortak import cevapla_basit, bekle_kosul

PORT = int(os.environ.get("PORT", "4279"))
BASE = f"http://127.0.0.1:{PORT}/"
OUT = arg("--out", None)
RAF = "https://raf.test"
DOKUN = BROWSER == "webkit"
CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization, Range", "Access-Control-Expose-Headers": "X-Raf, Content-Length"}

YONERGE = "Mira, Tomek ve Ela'yı dinle: kim nerede yaşıyor? Her satırda kişileri işaretle (birden çok olabilir)."
KISI = ["Mira", "Tomek", "Ela"]
IZGARA = [("Wien", [0]), ("Bremen", [1, 2]), ("Graz", [2]), ("Hamburg", [0, 1])]
FIIL = [("du wohn", ["st", "wohnst"]), ("Sie wohn", ["en", "wohnen"]), ("du", ["bist"])]

def adim(aid, yonerge, govde, evre="alistir", kulvar="dil", de=None):
    a = {"id": aid, "kaynak": "ub", "evre": evre, "kulvar": kulvar, "sure_sn": 60, "yonerge_tr": yonerge, "govde": govde}
    if de: a["yonerge_de"] = de
    return a

PAKET = {
    "surum": 1, "seviye": "A1", "unite": 1, "baslik_de": "Probe", "hedefler_tr": ["Bugün tabloyu deneyeceğiz."],
    "gunler": [{"gun": 1, "rol": "deneme", "adimlar": ["ub-01-A-1", "ub-01-A-2"]}],
    "bolumler": [{"harf": "A", "baslik_de": "Probe", "kb_sayfa": [], "ub_sayfa": [1], "adimlar": [
        adim("ub-01-A-1", f"[biçim: tablo] {YONERGE}", {"tur": "sec", "ogeler": [
            {"no": str(i + 1), "soru_de": s, "secenekler": KISI, "dogru": d} for i, (s, d) in enumerate(IZGARA)]},
            evre="girdi", kulvar="girdi", de="Was hören Sie? Kreuzen Sie an."),
        adim("ub-01-A-2", "[biçim: tablo] Fiil tablosunu tamamla.", {"tur": "bosluk", "ogeler": [
            {"no": str(i + 1), "once": o, "kabul": k} for i, (o, k) in enumerate(FIIL)]}, evre="kesfet"),
    ]}],
    "kelimeler": []
}

def raf_kur():
    kok = tempfile.mkdtemp(prefix="k119-raf-")
    os.makedirs(os.path.join(kok, "a1", "u01"))
    with open(os.path.join(kok, "a1", "u01", "paket.json"), "w", encoding="utf-8") as f: json.dump(PAKET, f, ensure_ascii=False)
    return kok

def raf_yolu(kok):
    def h(route):
        req = route.request
        if req.method == "OPTIONS": return route.fulfill(status=204, headers=CORS)
        yol = req.url[len(RAF) + 1:].split("?")[0]
        if yol == "saglik.txt": return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "text/plain"}, body="ok")
        tam = os.path.normpath(os.path.join(kok, yol))
        if not tam.startswith(kok + os.sep) or not os.path.isfile(tam): return route.fulfill(status=404, headers={**CORS, "X-Raf": "1"}, body="")
        with open(tam, "rb") as f: govde = f.read()
        return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": mimetypes.guess_type(tam)[0] or "application/octet-stream"}, body=govde)
    return h

def bas(pg, sel):
    if DOKUN: pg.locator(sel).first.tap()
    else: pg.locator(sel).first.click()

def ac(pg, ekran):
    pg.goto("about:blank"); pg.goto(BASE)
    pg.evaluate(f"() => sessionStorage.setItem('e2e-kitap-ekran', '{ekran}')")
    pg.goto("about:blank"); pg.goto(f"{BASE}#/kitap/A1/1/A")
    pg.wait_for_selector("[data-test=kitap-adim]", timeout=20000); pg.wait_for_timeout(400)

def cek(pg, ad):
    if OUT: os.makedirs(OUT, exist_ok=True); pg.screenshot(path=os.path.join(OUT, f"k119-{ad}.png"))

def sonraki(pg):
    once = pg.get_attribute("[data-test=kitap-adim]", "data-adim") + "|" + (pg.get_attribute("[data-test=kitap-adim]", "data-sonuc") or "")
    bas(pg, "[data-test=geri-bildirim] [data-test=devam]")
    pg.wait_for_selector("[data-test=kitap-adim][data-sonuc='0']", timeout=10000); pg.wait_for_timeout(250)

def izgara_olc(pg):
    return pg.evaluate("""() => {
      const t = document.querySelector('.kit-izgara'); if (!t) return null;
      const kutu = [...t.querySelectorAll('.kit-izgara-kutu')].map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height]; });
      const simdi = t.querySelector('.kit-tsatir.simdi');
      const soru = document.querySelector('[data-test=izgara-soru]');
      const ydtr = document.querySelector('.kit-yonerge .yd-tr');
      return { kutu, etkin: t.querySelectorAll('.kit-izgara-kutu.opt').length, alt: document.querySelectorAll('.kt-alt .opt, .kit-secenekler .opt').length,
        simdiMetin: simdi ? simdi.innerText.replace(/\\s+/g, ' ').trim() : '', soru: soru ? soru.textContent : null,
        soruTasma: soru ? soru.scrollWidth - soru.clientWidth : -1, soruGorunur: !!soru && getComputedStyle(soru).display !== 'none',
        ydtrGorunur: !!ydtr && getComputedStyle(ydtr).display !== 'none' && ydtr.getBoundingClientRect().height > 0,
        kip: (document.querySelector('.kit-yonerge') || {}).dataset?.kip || '',
        baslik: [...document.querySelectorAll('.kit-yonerge .kit-baslik-yazi, .kit-yonerge .kit-yonerge-devam')].map((e) => e.textContent.trim()).join(' ') };
    }""")

def izgara_denetle(pg, ad):
    m = izgara_olc(pg)
    check(m is not None, f"{ad}: ızgara çizildi")
    if not m: return
    check(len(m["kutu"]) == len(IZGARA) * len(KISI) and all(w >= 44 and h >= 44 for w, h in m["kutu"]), f"{ad}: {len(m['kutu'])} kutu, hepsi ≥ 44×44 (en küçük {min(min(w, h) for w, h in m['kutu']):.0f})")
    check(m["etkin"] == len(KISI), f"{ad}: o anki satırda {m['etkin']} dokunulur kutu")
    check(m["alt"] == 0, f"{ad}: alttaki ayrı seçenek düğmesi 0 ({m['alt']})")
    check(m["simdiMetin"].count("Wien") <= 1, f"{ad}: satır adı hücrede yinelenmez ({m['simdiMetin']!r})")
    if m["kip"] == "turkce":
        # Türkçe kipte başlık yönergenin tamamıdır (başlık + devam); tablonun üstünde yinelenmez
        check(m["baslik"] == YONERGE and not m["soruGorunur"], f"{ad} (Türkçe kip): yönerge başlıkta tam, tablonun üstünde yinelenmez")
    else:
        check(m["soruGorunur"] and m["soru"] == YONERGE and "…" not in m["soru"] and m["soruTasma"] <= 0, f"{ad} ({m['kip']}): yönerge tablonun üstünde tam ve kesilmeden")
        check(not m["ydtrGorunur"], f"{ad} ({m['kip']}): başlıktaki kesik Türkçe satır görünmez")

def main():
    kok = raf_kur()
    srv = serve(PORT)
    with sync_playwright() as p:
        b, ctx = launch(p, viewport={"width": 430, "height": 932})
        pg = new_page(ctx); konsol = []
        pg.on("console", lambda m: konsol.append(m.text[:160]) if m.type == "error" and "raf.test" not in m.text and "404" not in m.text else None)
        pg.route(f"{RAF}/**", raf_yolu(kok))
        login_onboard(pg, PORT); pg.wait_for_timeout(1500)
        check(raf_bagla(pg, BASE, RAF) == "bagli", "sahte raf bağlandı")

        # A. dört görünüş (iki boy × açık/koyu)
        for (w, h) in ((430, 932), (375, 667)):
            for tema in ("light", "dark"):
                pg.set_viewport_size({"width": w, "height": h}); pg.emulate_media(color_scheme=tema)
                ac(pg, 0)
                izgara_denetle(pg, f"A {w}×{h} {tema}"); cek(pg, f"izgara-{w}-{tema}")
        # iki dilli yönerge (A1 ilk dersler, "kademeli" ayarı): Türkçe satır başlıkta kesik durmaz, tablonun üstünde tamdır
        for (w, h) in ((430, 932), (375, 667)):
            pg.set_viewport_size({"width": w, "height": h}); pg.emulate_media(color_scheme="light")
            pg.goto(BASE); pg.evaluate("() => localStorage.setItem('dw:yonerge-dili', 'kademeli')")
            ac(pg, 0); izgara_denetle(pg, f"A {w}×{h} kademeli"); cek(pg, f"izgara-{w}-kademeli")
        pg.evaluate("() => localStorage.removeItem('dw:yonerge-dili')")

        # A. yanlış kutu → "Bir daha dene" → doğru kutu; biten satırda doğru kutu yeşil
        pg.set_viewport_size({"width": 430, "height": 932}); pg.emulate_media(color_scheme="light")
        ac(pg, 0)
        bas(pg, ".kit-izgara-kutu.opt[data-secenek='1']")
        check(pg.get_attribute(".kit-izgara-kutu.opt[data-secenek='1']", "data-durum") == "secili", "A: kutuya dokununca seçili (dolu)")
        bas(pg, "[data-test=kontrol]"); pg.wait_for_selector("[data-test=kitap-adim][data-sonuc='1']", timeout=8000)
        check(pg.locator(".kit-izgara .kit-izgara-kutu.yanlis").count() == 1, "A: yanlış seçilen kutu kırmızı çerçeveli")
        check(pg.locator(".kit-izgara .kit-tsatir.simdi .kit-izgara-kutu.dogru").count() == 0, "A: ilk yanlışta doğru kutu ele verilmez")
        cek(pg, "izgara-yanlis")
        yeniden = pg.locator("[data-test=bir-daha-dene]").count() > 0
        check(yeniden, "A: yanlıştan sonra \"Bir daha dene\" var")
        if yeniden:
            bas(pg, "[data-test=bir-daha-dene]"); pg.wait_for_selector("[data-test=kitap-adim][data-sonuc='0']", timeout=8000); pg.wait_for_timeout(250)
            check(pg.locator(".kit-izgara-kutu.opt").count() == 3 and pg.locator(".kit-izgara-kutu.opt.secili").count() == 0, "A: \"Bir daha dene\" kutuları boşaltır")
            bas(pg, ".kit-izgara-kutu.opt[data-secenek='0']"); bas(pg, "[data-test=kontrol]")
            pg.wait_for_selector("[data-test=kitap-adim][data-sonuc='1']", timeout=8000)
            check(pg.locator(".kit-izgara .kit-tsatir.simdi .kit-izgara-kutu.dogru").count() == 1, "A: doğru kutu yeşil")
            sonraki(pg)
            ilk = pg.locator(".kit-izgara .kit-tsatir.cozuldu").first
            check(ilk.locator(".kit-izgara-kutu.dogru").count() == 1, "A: biten satırda doğru kutu yeşil kalır")
            check(pg.locator(".kit-izgara .kit-tsatir.simdi").count() == 1 and "Bremen" in pg.locator(".kit-izgara .kit-tsatir.simdi").inner_text(), "A: sıradaki satır etkin")
            cek(pg, "izgara-ikinci-satir")

        # B. fiil tablosu: biten satır bitişik, zamir satır başı
        ac(pg, len(IZGARA))
        check(pg.get_attribute("[data-test=kitap-adim]", "data-tur") == "bosluk", "B: fiil tablosu açıldı")
        for i in range(len(FIIL)):
            c = json.loads(pg.get_attribute("[data-test=e2e-cevap]", "data-cevap")); bs = int(pg.get_attribute("[data-test=e2e-cevap]", "data-basamak") or 1)
            cevapla_basit(pg, "bosluk", c, bs)
            pg.wait_for_selector("[data-test=kitap-adim][data-sonuc='1']", timeout=8000)
            if i < len(FIIL) - 1: sonraki(pg)
        t = pg.evaluate("""() => [...document.querySelectorAll('.kit-tablo .kit-tsatir')].map((r) => ({ bas: (r.querySelector('.kit-tbas') || {}).textContent || '',
          hucre: [...r.querySelectorAll('.kit-thucre')].map((h) => h.innerText.replace(/\\s+/g, ' ').trim()).join('|') }))""")
        print("   satırlar:", t)
        check(len(t) == 3 and "wohnst" in t[0]["hucre"] and "wohn st" not in t[0]["hucre"], "B: biten satırda kök ile ek arasında boşluk 0 (\"wohnst\")")
        check([r["bas"] for r in t] == ["du", "Sie", "du"], "B: satır başları zamir, numara 0")
        cek(pg, "fiil")
        check(not konsol, f"konsol hatası 0 ({konsol[:3]})")
        b.close()
    srv.shutdown() if hasattr(srv, "shutdown") else None
    finish()

if __name__ == "__main__":
    main()
