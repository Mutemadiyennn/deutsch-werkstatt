"""
PM-185 eki 5 (P0-9): mikrofon uyarısı ("Ses gelmedi…") yazı kutusunu ve "Kontrol et"i örtmez; yazıya geçince ve 4 sn sonra kaybolur;
dinlerken başka yere dokunmak sessiz iptal; klavye açık görünümde (visualViewport yüksekliği küçük) kutu ve düğme görünür.
Kalıcı makine denetimi: uyarı hiçbir input/textarea/birincil düğmeyle kesişmez.
  python3 tests/e2e/v2_mik_uyari.py [--browser webkit] [--device "iPhone 15"] [--shots DIR]
"""
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg

PORT = 4198
SC = "sc:telefon:01-arzttermin"
SR = """(() => { window.__srBekle = false; localStorage.setItem('dw2-mic-explained', '1');
  window.webkitSpeechRecognition = function () { const r = this;
    r.start = () => { if (!window.__srBekle) setTimeout(() => { r.onend && r.onend(); }, 80); };
    r.stop = () => { setTimeout(() => { r.onend && r.onend(); }, 30); }; r.abort = r.stop; };
  window.SpeechRecognition = window.webkitSpeechRecognition; })()"""
KESISIM = """() => { const h = document.querySelector('[data-test=mic-hata]'); if (!h) return null; const a = h.getBoundingClientRect();
  const bas = (b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
  const hedef = [...document.querySelectorAll('input, textarea, .btn.primary')].filter((e) => e.offsetParent);
  return { kesisen: hedef.filter((e) => bas(e.getBoundingClientRect())).map((e) => e.outerHTML.slice(0, 60)), konum: getComputedStyle(h).position }; }"""

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    shots = arg("--shots")
    with sync_playwright() as p:
        b, ctx = launch(p); pg = new_page(ctx)
        pg.add_init_script(SR)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        pg.goto(f"{base}#/scenario/{SC}/drills"); pg.wait_for_selector("[data-test=answer]")
        check(pg.locator("[data-test=mic]").count() == 1, "boşluk maddesinde mikrofon var (cevap ver ailesi: mikrofon + yazı)")
        pg.click("[data-test=mic]"); pg.wait_for_selector("[data-test=mic-hata]")
        k = pg.evaluate(KESISIM)
        check(k and not k["kesisen"] and k["konum"] != "absolute" and k["konum"] != "fixed", f"uyarı akışta, kutu ve birincil düğmeyle kesişmiyor ({k})")
        if shots: shot(pg, "m01-uyari-akista", full=False)
        pg.click("[data-test=answer]")
        check(pg.locator("[data-test=mic-hata]").count() == 0, "yazı kutusuna dokununca uyarı anında kayboldu")
        pg.click("[data-test=mic]"); pg.wait_for_selector("[data-test=mic-hata]")
        pg.wait_for_timeout(4400)
        check(pg.locator("[data-test=mic-hata]").count() == 0, "uyarı 4 sn sonra kendiliğinden kayboldu")
        # dinlerken dışarı dokunmak: sessiz iptal
        pg.evaluate("window.__srBekle = true")
        pg.click("[data-test=mic]"); pg.wait_for_selector("[data-test=mic].on")
        pg.locator(".pbar h1").click(); pg.wait_for_timeout(300)
        check(pg.locator("[data-test=mic].on").count() == 0 and pg.locator("[data-test=mic-hata]").count() == 0, "dinlerken başka yere dokunmak: dinleme durdu, hata mesajı yok")
        # dinlerken yazmaya başlamak: iptal
        pg.click("[data-test=mic]"); pg.wait_for_selector("[data-test=mic].on")
        pg.fill("[data-test=answer]", "Ich"); pg.wait_for_timeout(200)
        check(pg.locator("[data-test=mic].on").count() == 0 and pg.locator("[data-test=mic-hata]").count() == 0, "dinlerken yazmaya başlamak: dinleme iptal, uyarı yok")
        # klavye açık görünüm: visualViewport taklit edilir (Safari / klavye eklentisi "resize: none" yolu; innerHeight aynı kalır),
        # resize olayıyla useKeyboardSafe devreye girer (body.kb) ve formun tamamı (kutu + Kontrol et) görünür alana kaydırılır
        VV = """(h) => { const vv = window.visualViewport; const ger = { height: h, width: innerWidth, offsetTop: 0, offsetLeft: 0, pageTop: 0, scale: 1 };
          for (const k of Object.keys(ger)) Object.defineProperty(vv, k, { configurable: true, get: () => ger[k] });
          vv.dispatchEvent(new Event('resize')); }"""
        pg.focus("[data-test=answer]"); pg.evaluate(VV, 420); pg.wait_for_timeout(300)
        kb = pg.evaluate("""() => { const f = document.querySelector('[data-test=answer]').closest('form').getBoundingClientRect();
          return { kb: document.body.classList.contains('kb'), ust: f.top, alt: f.bottom, vv: visualViewport.height }; }""")
        check(kb["kb"] and kb["ust"] >= 0 and kb["alt"] <= kb["vv"] + 1, f"klavye açık (visualViewport 420): kutu ve 'Kontrol et' görünür alanda ({kb})")
        # aynı görünümde uyarı: kesişme yok
        pg.click("[data-test=mic]"); pg.wait_for_selector("[data-test=mic-hata]")
        k = pg.evaluate(KESISIM)
        check(k and not k["kesisen"], f"klavye açık görünümde uyarı kutu ve düğmeyle kesişmiyor ({k})")
        # Dinle ve cevap ver ailesi (DrillView, Ders): kesişme denetimi
        from v2_ders import step
        pg.goto(base + "#/koy/kutuphane"); pg.wait_for_selector("[data-test=temel-liste]")
        pg.locator("[data-test=temel-ders]").first.click(); pg.wait_for_selector("[data-test=ders]")
        n = 0
        while not pg.locator("[data-test^=drill-] [data-test=mic]").count() and n < 120 and not pg.locator("[data-test=ders-bitti]").count():
            step(pg); n += 1
        if pg.locator("[data-test^=drill-] [data-test=mic]").count():
            pg.click("[data-test^=drill-] [data-test=mic]"); pg.wait_for_selector("[data-test=mic-hata]")
            k = pg.evaluate(KESISIM)
            check(k and not k["kesisen"] and k["konum"] == "static", f"Ders (DrillView) cevap maddesinde uyarı akışta, kesişme yok ({k})")
        else: check(False, "Ders'te mikrofonlu cevap maddesi bulunamadı")
        b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
