"""
PM-209 Kod-2 mikrofon: (a) dinlerken tanınan sözcükler anında ekranda; (b) kapatma dokunuşundan sonra 600 ms daha dinlenir, sonra
kapanır (son sözcük yutulmaz); (c) dinleme sırasında görünür "Sil, baştan söyle": duyulan atılır, dinleme yeniden başlar.
Satır içi mikrofon (cevap kutusu) ve geniş mikrofon (seviye tespitinde konuşma maddesi) ayrı ayrı. Tanıma taklit edilir.
  python3 tests/e2e/v2_mikrofon_canli.py [--browser webkit] [--device "iPhone 15"] [--shots DIR]
"""
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg
from v2_seviye import cevapla

PORT = 4233
SC = "sc:telefon:01-arzttermin"
# taklit tanıma: başlayınca 100 ve 300 ms'de ara sonuç; durdurulunca son sözcük ("Zeit") o anda gelir, sonra biter.
# 600 ms dinleme yoksa kapatma dokunuşunun anında stop() çağrılır: kayıtta ölçülür.
SR = """(() => { localStorage.setItem('dw2-mic-explained', '1');
  window.__sr = { baslat: 0, durdur: [], iptal: 0 };
  window.webkitSpeechRecognition = function () { const r = this; r._t = [];
    const ver = (t, son) => { const a = [{ transcript: t }]; a.isFinal = son; r.onresult && r.onresult({ results: [a] }); };
    r.start = () => { __sr.baslat++; r._t.push(setTimeout(() => ver('Ich habe', false), 100), setTimeout(() => ver('Ich habe heute keine', false), 300)); };
    r.stop = () => { __sr.durdur.push(performance.now()); r._t.forEach(clearTimeout); ver('Ich habe heute keine Zeit', true); setTimeout(() => { r.onend && r.onend(); }, 30); };
    r.abort = () => { __sr.iptal++; r._t.forEach(clearTimeout); setTimeout(() => { r.onerror && r.onerror({ error: 'aborted' }); r.onend && r.onend(); }, 10); }; };
  window.SpeechRecognition = window.webkitSpeechRecognition;
  const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); window.__degerler = [];
  Object.defineProperty(HTMLInputElement.prototype, 'value', { get() { return d.get.call(this); }, set(v) { if (this.dataset.test === 'answer') window.__degerler.push(v); d.set.call(this, v); } }); })()"""
# gerçek dokunuş (pointerdown + click); dokunuş anı yakalama evresinde kaydedilir
DOKUN_SAAT = "() => document.addEventListener('pointerdown', () => { window.__dokunus = performance.now(); }, { capture: true, once: true })"


def uc_davranis(pg, ad, metin_sec, deger):
    """metin_sec: duyulan metnin görüldüğü yer; deger: o yerin metnini okuyan ifade"""
    pg.click("[data-test=mic]"); pg.wait_for_selector("[data-test=mic].on")
    pg.wait_for_timeout(450)
    check("Ich habe heute keine" in pg.evaluate(deger, metin_sec), f"{ad} (a): dinlerken duyulan anında ekranda ({pg.evaluate(deger, metin_sec)!r})")
    check(pg.is_visible("[data-test=mic-sil]"), f"{ad} (c): dinlerken 'Sil, baştan söyle' görünür")
    if arg("--shots"): shot(pg, f"mik-{ad}-dinliyor", full=False)
    pg.click("[data-test=mic-sil]"); pg.wait_for_timeout(80)
    s = pg.evaluate("window.__sr")
    check(s["iptal"] == 1 and pg.locator("[data-test=mic].on").count() == 1, f"{ad} (c): sil → duyulan atıldı, dinleme sürüyor ({s})")
    pg.wait_for_function("() => window.__sr.baslat === 2", timeout=3000)
    check(True, f"{ad} (c): dinleme baştan başladı")
    pg.wait_for_timeout(450)
    pg.evaluate(DOKUN_SAAT); pg.click("[data-test=mic]")
    pg.wait_for_timeout(300)
    check(pg.locator("[data-test=mic].on").count() == 1 and not pg.evaluate("window.__sr.durdur.length"), f"{ad} (b): dokunuştan 300 ms sonra hâlâ dinliyor")
    pg.wait_for_function("() => window.__sr.durdur.length === 1", timeout=3000)
    fark = pg.evaluate("window.__sr.durdur[0] - window.__dokunus")
    check(550 <= fark <= 900, f"{ad} (b): kapatma dokunuşundan {fark:.0f} ms sonra kapandı (600 ms)")
    pg.wait_for_selector("[data-test=mic].on", state="detached", timeout=3000)


def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        b, ctx = launch(p, color_scheme=arg("--scheme") or "light"); ctx.add_init_script(SR); pg = new_page(ctx)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        # satır içi mikrofon: duyulan metin yazı kutusunda
        pg.goto(f"{base}#/scenario/{SC}/drills"); pg.wait_for_selector("[data-test=answer]")
        uc_davranis(pg, "satır içi", "[data-test=answer]", "(s) => document.querySelector(s).value")
        izi = pg.locator("[data-test=cevap-izi], [data-test=feedback], .fb").first
        izi.wait_for(timeout=5000)
        son = pg.evaluate("window.__degerler.filter(Boolean).pop()")
        check(son == "Ich habe heute keine Zeit", f"satır içi (b): kapatmadan sonraki 600 ms'de gelen son sözcük cevaba girdi ({son!r})")
        # geniş mikrofon: seviye tespitinde ilk konuşma maddesine kadar ilerlenir
        pg.evaluate("window.__sr = { baslat: 0, durdur: [], iptal: 0 }")
        pg.goto(base + "#/seviye"); pg.wait_for_selector("[data-test=tespit-giris]", timeout=20000)
        pg.click("[data-test=tespit-basla], [data-test=tespit-surdur]")
        bulundu = False
        for _ in range(80):
            pg.wait_for_selector("[data-test=tespit-madde], [data-test=tespit-ara], [data-test=tespit-rapor]", timeout=20000)
            if pg.locator("[data-test=tespit-rapor]").count(): break
            if pg.locator("[data-test=tespit-ara]").count(): pg.click("[data-test=tespit-devam]"); continue
            if pg.locator("[data-test=tespit-yazarak]").count(): bulundu = True; break
            cevapla(pg, "dogru"); pg.wait_for_timeout(150)
        check(bulundu, "seviye tespitinde geniş mikrofonlu madde bulundu")
        if bulundu:
            pg.evaluate("window.__sr = { baslat: 0, durdur: [], iptal: 0 }")
            uc_davranis(pg, "geniş", "[data-test=mic-canli]", "(s) => document.querySelector(s)?.innerText || ''")
        b.close()
    srv.shutdown()
    finish()


if __name__ == "__main__":
    main()
