#!/usr/bin/env python3
"""
K-106 — oynatıcı kusurları 3, uçtan uca (sahte raf: testin kendi yazdığı küçük paket; cümleler uyduruldu, kitap içeriği yok):
  md. 1  iki sütunlu seçenek taşında uzun Almanca sözcük: taşın hiçbir satırı tek harf değil, taş kutusundan taşan yazı 0
  md. 7  tek satıra inmiş konuşma (boşluk, sohbet biçimi; seçim, bağlamsız): üç sıralı madde → balon 3, iki farklı yüz
         (karşılıklı), "a" etiketi küçük etiket olarak görünür ve balon metninde yok, boşluk kendi sırasının balonunda;
         biten madde sıra sıra okunur: üç ayrı söz, etiket sesli metinde yok
  K-133  tekrar adımı (sohbet biçimi): dört sıralı satır → balon 4, iki farklı yüz; kaydı olmayan satırı gövdenin ses düğmesi
         sıra sıra okur (dört ayrı söz; kabukta ikinci ses düğmesi yok); tek sıralı satır balonsuz, kabuğun ses düğmesiyle
  430×932 açık ve koyu; konsol hatası 0
  python3 v2_kitap_k106.py [--browser webkit --device "iPhone 15 Pro Max"] [--out /tmp/k106]
"""
import json, os, sys, tempfile, mimetypes
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard, raf_bagla, BROWSER
from v2_kitap_ortak import bekle_kosul

PORT = int(os.environ.get("PORT", "4282"))
BASE = f"http://127.0.0.1:{PORT}/"
OUT = arg("--out", None)
RAF = "https://raf.test"
DOKUN = BROWSER == "webkit"
CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization, Range", "Access-Control-Expose-Headers": "X-Raf, Content-Length"}

# seslendirme yakalanır: her söz ayrı kayıt (kaydı olmayan satır cihaz sesiyle okunur)
SES_YAKALA = """(() => {
  window.__soz = [];
  const s = { speaking: false, pending: false, paused: false, onvoiceschanged: null,
    speak(u) { window.__soz.push(u.text); setTimeout(() => { try { u.onstart && u.onstart(new Event('start')); u.onend && u.onend(new Event('end')); } catch (e) {} }, 5); },
    cancel() {}, pause() {}, resume() {}, getVoices() { return []; }, addEventListener() {}, removeEventListener() {} };
  try { Object.defineProperty(window, 'speechSynthesis', { value: s, configurable: true }); } catch (e) {}
  if (typeof window.SpeechSynthesisUtterance === 'undefined') window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  try { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; } catch (e) {}
})();"""

SIRALAR = ["Wo wohnst du?", "In Bonn. Und", "In Köln."]
KONUSMA = {"no": "1", "once": "a – Wo wohnst du? – In Bonn. Und", "sonra": "? – In Köln.", "kabul": ["du"]}
SEC = {"no": "1", "soru_de": "b – Wie geht es Ihnen? – ___. – Prima!", "secenekler": ["Danke, gut", "Bis morgen"], "dogru": [0]}
TEKRAR = ["Wer möchte Tee? – Ich! Mit Zucker, bitte. – Und du? – Nein, danke.", "Ich trinke gern Tee."]
TEKRAR_SIRALAR = ["Wer möchte Tee?", "Ich! Mit Zucker, bitte.", "Und du?", "Nein, danke."]
TAS = {"no": "1", "soru_de": "___! Ist hier noch frei?", "secenekler": ["Entschuldigung", "Hallo", "Tschüss", "Danke"], "dogru": [0]}

def adim(aid, yonerge, govde, evre="alistir", kulvar="dil", de=None):
    a = {"id": aid, "kaynak": "ub", "evre": evre, "kulvar": kulvar, "sure_sn": 60, "yonerge_tr": yonerge, "govde": govde}
    if de: a["yonerge_de"] = de
    return a

PAKET = {
    "surum": 1, "seviye": "A1", "unite": 1, "baslik_de": "Probe", "hedefler_tr": ["Bugün konuşmayı deneyeceğiz."],
    "gunler": [{"gun": 1, "rol": "deneme", "adimlar": ["ub-01-A-1", "ub-01-A-2", "ub-01-A-3", "ub-01-A-4"]}],
    "bolumler": [{"harf": "A", "baslik_de": "Probe", "kb_sayfa": [], "ub_sayfa": [1], "adimlar": [
        adim("ub-01-A-1", "[biçim: sohbet] Konuşmayı tamamla.", {"tur": "bosluk", "ogeler": [KONUSMA], "havuz": ["du", "ich", "Sie"]}, de="Ergänzen Sie."),
        adim("ub-01-A-2", "Doğru cevabı seç.", {"tur": "sec", "ogeler": [SEC]}, de="Kreuzen Sie an."),
        adim("ub-01-A-3", "Doğru kelimeyi seç.", {"tur": "sec", "ogeler": [TAS]}, de="Kreuzen Sie an."),
        adim("ub-01-A-4", "[biçim: sohbet] Dinle ve tekrarla.", {"tur": "tekrarla", "satirlar": TEKRAR}, de="Hören Sie und sprechen Sie nach."),
    ]}],
    "kelimeler": []
}

def raf_kur():
    kok = tempfile.mkdtemp(prefix="k106-raf-")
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
    if OUT: os.makedirs(OUT, exist_ok=True); pg.screenshot(path=os.path.join(OUT, f"k106-{ad}.png"))

def konusma_olc(pg):
    return pg.evaluate("""() => {
      const k = document.querySelector('[data-test=govde] [data-test=konusma]'); if (!k) return null;
      const b = [...k.querySelectorAll('[data-test=konusma-balon]')];
      return { n: b.length, yuz: b.map((x) => [...(x.querySelector('.kit-yuz') || { classList: [] }).classList].join(' ')),
        sag: b.map((x) => { const y = x.querySelector('.kit-yuz').getBoundingClientRect(), r = x.getBoundingClientRect(); return y.left - r.left > r.width / 2; }),
        metin: b.map((x) => x.querySelector('.kit-balon').innerText.replace(/\\s+/g, ' ').trim()),
        bosluk: b.map((x) => x.querySelectorAll('.kit-bosluk-yer').length),
        etiket: (k.querySelector('[data-test=konusma-etiket]') || {}).textContent || null };
    }""")

def tas_olc(pg):
    """seçenek taşlarının satırları (karakter dikdörtgenlerinden): tek harflik satır ve taşma"""
    return pg.evaluate("""() => [...document.querySelectorAll('.kit-secenek.opt')].map((o) => {
      const sat = new Map(); const w = document.createTreeWalker(o, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) for (let i = 0; i < n.length; i++) {
        const ch = n.data[i]; if (!ch.trim()) continue; const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
        const q = r.getClientRects()[0]; if (!q) continue; const t = Math.round(q.top / 4); sat.set(t, (sat.get(t) || '') + ch); }
      const satirlar = [...sat.values()];
      return { metin: o.innerText.trim(), satirlar, tasma: o.scrollWidth - o.clientWidth };
    })""")

def main():
    kok = raf_kur()
    srv = serve(PORT)
    with sync_playwright() as p:
        b, ctx = launch(p, viewport={"width": 430, "height": 932})
        ctx.add_init_script(SES_YAKALA)
        pg = new_page(ctx); konsol = []
        pg.on("console", lambda m: konsol.append(m.text[:160]) if m.type == "error" and "raf.test" not in m.text and "404" not in m.text else None)
        pg.route(f"{RAF}/**", raf_yolu(kok))
        login_onboard(pg, PORT); pg.wait_for_timeout(1500)
        check(raf_bagla(pg, BASE, RAF) == "bagli", "sahte raf bağlandı")

        # md. 7 boşluk (sohbet biçimi): üç balon, iki yüz karşılıklı, etiket küçük, boşluk ikinci balonda
        for tema in ("light", "dark"):
            pg.emulate_media(color_scheme=tema); ac(pg, 0)
            m = konusma_olc(pg)
            check(m is not None, f"md. 7 boşluk {tema}: konuşma balonları çizildi")
            if not m: continue
            check(m["n"] == 3, f"md. 7 boşluk {tema}: balon sayısı 3 ({m['n']})")
            check(len({("partner" in y) for y in m["yuz"]}) == 2 and m["sag"] == [False, True, False], f"md. 7 boşluk {tema}: iki farklı yüz, karşılıklı ({m['yuz']}, sağda {m['sag']})")
            check(m["etiket"] == "a" and not any("a –" in t for t in m["metin"]), f"md. 7 boşluk {tema}: etiket küçük etiket, balon metninde yok ({m['metin']})")
            check(m["bosluk"] == [0, 1, 0] and m["metin"][0] == SIRALAR[0] and m["metin"][2] == SIRALAR[2], f"md. 7 boşluk {tema}: boşluk kendi sırasının balonunda ({m['bosluk']})")
            cek(pg, f"md7-bosluk-{tema}")
        pg.emulate_media(color_scheme="light")
        # biten madde sıra sıra okunur
        ac(pg, 0)
        pg.evaluate("() => { window.__soz = []; }")
        c = json.loads(pg.get_attribute("[data-test=e2e-cevap]", "data-cevap")); bs = int(pg.get_attribute("[data-test=e2e-cevap]", "data-basamak") or 0)
        if bs == 0: bas(pg, f".opt[data-secenek={json.dumps(c['metin'], ensure_ascii=False)}]")
        elif bs == 1: bas(pg, f".kt-tas[data-tas={json.dumps(c['metin'], ensure_ascii=False)}]"); bas(pg, "[data-test=kontrol]")
        else: pg.fill("[data-test=answer]", c["metin"]); bas(pg, "[data-test=submit]")
        pg.wait_for_selector("[data-test=kitap-adim][data-sonuc='1']", timeout=8000)
        bekle_kosul(pg, "() => (window.__soz || []).length >= 3", sure=6000)
        soz = pg.evaluate("() => window.__soz || []")
        check(soz[:3] == ["Wo wohnst du?", "In Bonn. Und du?", "In Köln."], f"md. 7: biten madde üç ayrı sözle okunur ({soz[:4]})")
        check(not any(s.startswith("a ") or "a –" in s for s in soz), "md. 7: etiket sesli metinde yok")
        cek(pg, "md7-bosluk-bitti")

        # md. 7 seçim (bağlamsız): üç balon, boşluk ortadaki balonda, soru başlığı ayrıca yinelenmez
        ac(pg, 1)
        m = konusma_olc(pg)
        check(bool(m) and m["n"] == 3 and m["etiket"] == "b" and m["bosluk"] == [0, 1, 0], f"md. 7 seçim: üç balon, etiket \"b\", boşluk ortada ({m})")
        check(pg.locator("[data-test=soru-basligi]").count() == 0, "md. 7 seçim: soru seçeneklerin üstünde yinelenmez")
        cek(pg, "md7-sec")

        # md. 1 iki sütunlu taş: tek harflik satır 0, taşma 0
        ac(pg, 2)
        t = tas_olc(pg)
        uzun = next((x for x in t if x["metin"].startswith("Entschuldigung")), None)
        check(bool(t) and all(len(s.replace("-", "").replace("­", "")) > 1 for x in t for s in x["satirlar"]), f"md. 1: taşların hiçbir satırı tek harf değil ({uzun['satirlar'] if uzun else t})")
        check(all(x["tasma"] <= 0 for x in t), f"md. 1: taş kutusundan taşan yazı 0 ({[x['tasma'] for x in t]})")
        cek(pg, "md1-tas")

        # K-133 tekrar adımı: dört sıralı satır dört balonda, iki yüz; kayıtsız satır gövdenin düğmesiyle sıra sıra okunur
        ac(pg, 3)
        m = konusma_olc(pg)
        check(bool(m) and m["n"] == 4 and m["metin"] == TEKRAR_SIRALAR, f"K-133: dört sıralı tekrar satırı dört balonda ({m and m['n']}, {m and m['metin']})")
        check(bool(m) and len({("partner" in y) for y in m["yuz"]}) == 2 and m["sag"] == [False, True, False, True], f"K-133: iki ayrı yüz, karşılıklı ({m and m['yuz']}, sağda {m and m['sag']})")
        dug = pg.locator("[data-test=medya-oynat]").count(); gdug = pg.locator("[data-test=govde] [data-test=medya-oynat]").count()
        pg.evaluate("() => { window.__soz = []; }")
        if gdug: bas(pg, "[data-test=govde] [data-test=medya-oynat]")
        bekle_kosul(pg, "() => (window.__soz || []).length >= 4", sure=6000)
        soz = pg.evaluate("() => window.__soz || []")
        check(dug == 1 and gdug == 1 and soz[:4] == TEKRAR_SIRALAR, f"K-133: kayıtsız satır tek düğmeyle, dört ayrı sözle okunur (düğme {dug}, gövdede {gdug}; {soz[:5]})")
        cek(pg, "k133-tekrar-konusma")
        ac(pg, 4)
        n = pg.evaluate("() => document.querySelectorAll('[data-test=govde] [data-test=konusma-balon]').length")
        check(n == 0 and pg.locator("[data-test=medya-oynat]").count() == 1 and pg.locator("[data-test=govde] [data-test=medya-oynat]").count() == 0,
              f"K-133: tek sıralı satır balonsuz, kabuğun ses düğmesiyle ({n} balon)")
        cek(pg, "k133-tekrar-tek")

        check(not konsol, f"konsol hatası 0 ({konsol[:3]})")
        b.close()
    srv.shutdown() if hasattr(srv, "shutdown") else None
    finish()

if __name__ == "__main__":
    main()
