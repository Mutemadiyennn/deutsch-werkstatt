#!/usr/bin/env python3
"""
K-6b3 — partner sağlamlığı ve düzeltme üslubu uçtan uca (sahte ünite `#/kitap/ornek/1/A`, partner adımı; sahte sunucu; sahte
konuşma tanıma). Hiçbir yolda dönen çark ya da boş ekran kalmaz.
  Yedi yol: (1) 12 sn kuralı: "Biraz uzun sürüyor" + Bekle / Tekrar dene / Yapay zekâsız devam; istek kesilmez, Bekle'de yanıt
  kullanılır, Tekrar dene'de eski yanıt yok sayılır · (2) sınır dolması (429) → hazır konuşma, sağlayıcı isteği 0 · (3) bozuk
  çıktı (JSON değil ya da şemaya uymaz) → "Tekrar dene" / "Yapay zekâsız devam" · (4) çevrimdışı → yerel prova, ağ gelince sürer ·
  (5) mikrofon izni reddi → yazarak · (6) boş tanıma → tek satır, mikrofon hazır, söz eklenmez · (7) arka plana alıp dönme →
  dinleme kapanır, bekleyen yanıt dönünce gelir.
  Dört düzeltme durumu (balonun altında tek satır; tur başına en çok bir): daha doğal (dinlenir) · anlaşılmadı (iki seçenek, dokununca
  söz olur) · Türkçe yazdı (Almancası) · emin değil (düzeltme yok). Ayrıca "Ders:" kartında "Öğretmene sor" (K-6b3 md. 3).
  Tabaka: k6b3-{uzun,hata,dogal,anlasilmadi,turkce}-{light,dark}.png (10). Konsol hatası 0.
  python v2_kitap_k6b3_saglamlik.py [--browser webkit --device "iPhone 15"] [--out /tmp/k6b3]
"""
import json, os, re, sys, time
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard, default_ai, HELD, CORS, API_CALLS

PORT = int(os.environ.get("PORT", "4275"))
BASE = f"http://127.0.0.1:{PORT}/"
OUT = arg("--out", None)
PARTNER_EKRAN = 18
YANIT = ["Gern. Und was möchten Sie trinken?", "Ein Kaffee kostet drei Euro.", "Gern. Sonst noch etwas?", "Das macht drei Euro, bitte."]
ESKI = "Diese alte Antwort darf nicht erscheinen."
SAHTE_SR = """
window.__sr = { metin: 'Ich hätte gern einen Kaffee.', hata: null };
class SahteSR {
  start() {
    if (window.__sr.hata) { const h = window.__sr.hata; setTimeout(() => { this.onerror && this.onerror({ error: h }); this.onend && this.onend(); }, 40); return; }
    // ara sonuç: boş tanımada ara metin de yok (tanıma hiçbir şey duymadı)
    setTimeout(() => { const r = [{ transcript: window.__sr.metin ? '…' : '' }]; r.isFinal = false; this.onresult && this.onresult({ results: [r] }); }, 60);
  }
  stop() { setTimeout(() => { if (window.__sr.metin) { const r = [{ transcript: window.__sr.metin }]; r.isFinal = true; this.onresult && this.onresult({ results: [r] }); } this.onend && this.onend(); }, 80); }
  abort() { setTimeout(() => this.onend && this.onend(), 10); }
}
window.webkitSpeechRecognition = SahteSR; window.SpeechRecognition = SahteSR;
window.__gizli = false;
Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (window.__gizli ? 'hidden' : 'visible') });
Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__gizli });
try { localStorage.setItem('dw2-mic-explained', '1'); } catch (e) {}
"""

M = {"mod": "normal", "duz": None, "n": 0}
def isleyici(task, v):
    if task == "roleplay_turn":
        out = {"reply_de": YANIT[M["n"] % len(YANIT)], "end": False}
        M["n"] += 1
        if M["duz"] is not None: out["duzeltme"] = M["duz"]
        mod = M["mod"]
        if mod == "hold": M["mod"] = "normal"; return "hold", {**out, "reply_de": ESKI}
        if mod == "hold-yeni": M["mod"] = "normal"; return "hold", out
        if mod == "429": return 429, {"error": {"code": "quota_upstream", "message_tr": "Pay doldu.", "retryable": False}}
        if mod == "raw": M["mod"] = "normal"; return "raw", "<html>yarım"
        if mod == "sema": M["mod"] = "normal"; return 200, {"cevap": 1}
        return 200, out
    return default_ai(task, v)

def birak():
    while HELD:
        r, task, out = HELD.pop(0)
        try: r.fulfill(status=200, headers=CORS, body=json.dumps({"task": task, "output": out, "model": "m", "ms": 5}))
        except Exception: pass

def rp_sayisi():
    return sum(1 for c in API_CALLS if c["url"].endswith("/v1/ai/run") and '"roleplay_turn"' in (c["body"] or ""))

def foto(pg, ad):
    if OUT:
        os.makedirs(OUT, exist_ok=True); pg.wait_for_timeout(350); pg.screenshot(path=os.path.join(OUT, ad))

def partnere(pg):
    M.update(mod="normal", duz=None)
    pg.evaluate(f"() => {{ sessionStorage.setItem('e2e-kitap-yolu', '1'); sessionStorage.setItem('e2e-kitap-ekran', '{PARTNER_EKRAN}'); }}")
    pg.goto("about:blank"); pg.goto(BASE + "#/kitap/ornek/1/A")
    pg.wait_for_selector("[data-test=kitap-adim][data-tur=partner]", timeout=20000)
    pg.tap("[data-test=kontrol]")
    pg.wait_for_selector("[data-test=partner-mik]")

def soyle(pg, metin):
    pg.evaluate("(m) => { window.__sr.metin = m; window.__sr.hata = null; }", metin)
    pg.tap("[data-test=partner-mik] [data-test=mikrofon] button")
    pg.wait_for_selector("[data-test=partner-mik][data-durum=dinliyor]")
    pg.tap("[data-test=partner-mik] [data-test=mikrofon] button")

def sohbet(pg):
    return pg.evaluate("() => document.querySelector('[data-test=partner-sohbet]')?.textContent ?? ''")

def bekle_metin(pg, metin, sure=15000):
    pg.wait_for_function("(d) => (document.querySelector('[data-test=partner-sohbet]')?.textContent ?? '').includes(d)", arg=metin, timeout=sure)

def sonraki(pg, n0, sure=15):
    """n0: eylemden önce sahte sunucunun sayacı; o istek işlenince yanıtı sohbette bekler"""
    t0 = time.time()
    while M["n"] <= n0 and time.time() - t0 < sure: pg.wait_for_timeout(100)
    bekle_metin(pg, YANIT[n0 % len(YANIT)])

def cark_yok(pg, ne):
    """öğrenci dönen çarkla ya da boş ekranla kalmaz: yazıyor balonu yok, mikrofon açık ya da yazma alanı var"""
    yaz = pg.locator("[data-test=partner-sohbet] [data-hal=yaziliyor]").count()
    acik = pg.locator("[data-test=partner-mik]:not(.bekle), [data-test=answer]").count() + pg.locator("[data-test=hazir-tur], [data-test=partner-hata]").count()
    check(yaz == 0 and acik >= 1, f"{ne}: çark yok, öğrencinin yapacağı şey ekranda (yazıyor {yaz}, eylem {acik})")

def kos(p, tema, tam):
    hatalar = []
    b, ctx = launch(p, color_scheme=tema)
    ctx.add_init_script(SAHTE_SR)
    pg = new_page(ctx, isleyici)
    pg.on("console", lambda m: hatalar.append(m.text) if m.type == "error" and not re.search(r"Failed to load resource", m.text) else None)
    login_onboard(pg, PORT)
    t = tema

    # ---- yol 1: 12 sn kuralı ----
    partnere(pg)
    M["mod"] = "hold-yeni"; t0 = time.time()
    soyle(pg, "Ich hätte gern einen Kaffee.")
    pg.wait_for_selector("[data-test=partner-uzun]", timeout=16000)
    gecen = time.time() - t0
    check(gecen <= 13.0, f"{t} yol 1: 'Biraz uzun sürüyor' en geç 12 sn'de ({gecen:.1f} sn)")
    check(pg.locator("[data-test=partner-uzun] [data-test=partner-bekle]").count() == 1 and pg.locator("[data-test=partner-uzun] [data-test=partner-tekrar]").count() == 1
          and pg.locator("[data-test=partner-uzun] [data-test=partner-yzsiz]").count() == 1, f"{t} yol 1: Bekle / Tekrar dene / Yapay zekâsız devam")
    boy = pg.evaluate("() => Math.min(...[...document.querySelectorAll('[data-test=partner-uzun] button')].map((b) => b.getBoundingClientRect().height))")
    check(boy >= 44, f"{t} yol 1: düğmeler ≥ 44 px ({boy:.0f})")
    foto(pg, f"k6b3-uzun-{t}.png")
    if tam:
        pg.tap("[data-test=partner-bekle]")
        check(pg.locator("[data-test=partner-uzun]").count() == 0 and pg.locator("[data-test=partner-sohbet] [data-hal=yaziliyor]").count() == 1, f"{t} yol 1: Bekle → istek sürer (yazıyor balonu)")
        birak(); bekle_metin(pg, YANIT[0])
        check(True, f"{t} yol 1: Bekle'de geç yanıt kullanıldı")
        cark_yok(pg, f"{t} yol 1 (bekle)")
        # Tekrar dene: yeni istek; eski (tutulan) yanıt sonra gelirse yok sayılır
        M["mod"] = "hold"; once = rp_sayisi()
        soyle(pg, "Was kostet der Kaffee?")
        pg.wait_for_selector("[data-test=partner-uzun]", timeout=16000)
        pg.tap("[data-test=partner-tekrar]")
        pg.wait_for_selector("[data-test=partner-mik]:not(.bekle)", timeout=15000)
        birak(); pg.wait_for_timeout(600)
        check(rp_sayisi() == once + 2, f"{t} yol 1: Tekrar dene yeni istek açtı ({rp_sayisi() - once})")
        check(ESKI not in sohbet(pg), f"{t} yol 1: eski istek geç geldi, yok sayıldı")
        cark_yok(pg, f"{t} yol 1 (tekrar)")
    # Yapay zekâsız devam: hazır konuşma, sonra istek gitmez
    if tam:  # (kısa koşuda ilk isteğin "uzun" kartı hâlâ ekranda)
        M["mod"] = "hold"
        soyle(pg, "Nein, danke.")
        pg.wait_for_selector("[data-test=partner-uzun]", timeout=16000)
    pg.tap("[data-test=partner-yzsiz]")
    pg.wait_for_selector("[data-test=hazir-tur], [data-test=hazir-bitti]")
    check(pg.locator("[data-test=hazir-not][data-neden=secim]").count() == 1, f"{t} yol 1: yapay zekâsız devam notu (pay notu değil)")
    once = rp_sayisi(); birak(); pg.wait_for_timeout(400)
    check(ESKI not in sohbet(pg), f"{t} yol 1: yapay zekâsız devamdan sonra geç yanıt yok sayıldı")
    if pg.locator("[data-test=hazir-tur]").count():
        soyle(pg, pg.locator("[data-test=hazir-tur]").get_attribute("data-kalip").replace("…", "Tee"))
        pg.wait_for_timeout(500)
    check(rp_sayisi() == once, f"{t} yol 1: hazır konuşmada sağlayıcı isteği 0")

    # ---- yol 3: bozuk çıktı ----
    partnere(pg)
    M["mod"] = "raw"
    soyle(pg, "Ich hätte gern einen Kaffee.")
    pg.wait_for_selector("[data-test=partner-hata][data-hal=bozuk]", timeout=15000)
    cark_yok(pg, f"{t} yol 3 (JSON değil)")
    foto(pg, f"k6b3-hata-{t}.png")
    n0 = M["n"]; pg.tap("[data-test=partner-tekrar]"); sonraki(pg, n0)
    check(pg.locator("[data-test=partner-hata]").count() == 0, f"{t} yol 3: Tekrar dene → konuşma sürdü")
    if tam:
        M["mod"] = "sema"
        soyle(pg, "Was kostet der Kaffee?")
        pg.wait_for_selector("[data-test=partner-hata][data-hal=bozuk]", timeout=15000)
        check(True, f"{t} yol 3: şemaya uymayan çıktı da bozuk sayıldı")
        pg.tap("[data-test=partner-yzsiz]"); pg.wait_for_selector("[data-test=hazir-tur], [data-test=hazir-bitti]")
        cark_yok(pg, f"{t} yol 3 (yapay zekâsız)")

    # ---- dört düzeltme durumu ----
    partnere(pg)
    M["duz"] = {"tur": "dogal", "de": "Ich hätte gern einen Kaffee."}
    n0 = M["n"]; soyle(pg, "Ich will Kaffee.")
    sonraki(pg, n0)
    pg.wait_for_selector("[data-test=partner-duzeltme][data-tur=dogal]", timeout=15000)
    d = pg.inner_text("[data-test=partner-duzeltme]")
    check("Şöyle dersen daha doğal" in d and "Ich hätte gern einen Kaffee." in d, f"{t} düzeltme 1: konuşma sürdü, balonun altında doğal hâl ({d!r})")
    check(pg.locator("[data-test=partner-duzeltme] [data-test=duzeltme-dinle]").count() == 1, f"{t} düzeltme 1: doğru hâl dinlenebilir")
    foto(pg, f"k6b3-dogal-{t}.png")
    M["duz"] = {"tur": "anlasilmadi", "de": "Ich möchte zahlen.", "ikinci_de": "Ich möchte bestellen."}
    soyle(pg, "Ich zahl bestell")
    pg.wait_for_selector("[data-test=partner-duzeltme][data-tur=anlasilmadi]", timeout=15000)
    pg.wait_for_selector("[data-test=partner-mik]:not(.bekle)")
    check(pg.locator("[data-test=partner-duzeltme]").count() == 1, f"{t} düzeltme 2: tur başına bir not (öncekinin yerini aldı)")
    check(pg.locator("[data-test=duzeltme-secenek]").count() == 2 and "Bunu mu demek istedin?" in pg.inner_text("[data-test=partner-duzeltme]"), f"{t} düzeltme 2: anlaşılmadı → iki seçenek")
    foto(pg, f"k6b3-anlasilmadi-{t}.png")
    M["duz"] = None; once = rp_sayisi()
    pg.tap("[data-test=duzeltme-secenek] >> nth=0")
    pg.wait_for_selector("[data-test=partner-mik]:not(.bekle)")
    pg.wait_for_function("() => [...document.querySelectorAll('[data-test=partner-sohbet] [data-kimin=ogrenci]')].some((b) => b.textContent.includes('Ich möchte zahlen.'))", timeout=15000)
    check(rp_sayisi() == once + 1, f"{t} düzeltme 2: seçilen cümle öğrencinin sözü oldu ve gönderildi")
    pg.wait_for_timeout(300)
    check(pg.locator("[data-test=partner-duzeltme]").count() == 0, f"{t} düzeltme 4: emin değil (null) → düzeltme yok")
    M["duz"] = {"tur": "turkce", "de": "Ich hätte gern einen Kaffee."}
    pg.tap("[data-test=yazarak]"); pg.fill("[data-test=answer]", "Bir kahve istiyorum"); pg.tap("[data-test=submit]")
    pg.wait_for_selector("[data-test=partner-duzeltme][data-tur=turkce]", timeout=15000)
    check("Almancası" in pg.inner_text("[data-test=partner-duzeltme]") and pg.inner_text("[data-test=duzeltme-de]") == "Ich hätte gern einen Kaffee.", f"{t} düzeltme 3: Türkçe yazdı → Almancası, tekrar ettirir")
    foto(pg, f"k6b3-turkce-{t}.png")

    if tam:
        # ---- yol 2: sınır dolması (429) ----
        partnere(pg)
        M["mod"] = "429"
        soyle(pg, "Ich hätte gern einen Kaffee.")
        pg.wait_for_selector("[data-test=hazir-tur], [data-test=hazir-bitti]", timeout=15000)
        check(pg.locator("[data-test=hazir-not][data-neden=pay]").count() == 1, f"{t} yol 2: 429 → hazır konuşma, pay notu")
        once = rp_sayisi()
        if pg.locator("[data-test=hazir-tur]").count():
            soyle(pg, pg.locator("[data-test=hazir-tur]").get_attribute("data-kalip").replace("…", "Kaffee")); pg.wait_for_timeout(500)
        check(rp_sayisi() == once, f"{t} yol 2: hazır konuşmada sağlayıcı isteği 0")
        cark_yok(pg, f"{t} yol 2")
        M["mod"] = "normal"

        # ---- yol 4: çevrimdışı ----
        partnere(pg)
        ctx.set_offline(True); once = rp_sayisi()
        soyle(pg, "Ich hätte gern einen Kaffee.")
        pg.wait_for_function("() => (document.querySelector('[data-test=kitap-adim]')?.textContent ?? '').includes('Şu kalıpla bir cümle kur')", timeout=10000)
        check(rp_sayisi() == once, f"{t} yol 4: çevrimdışı → yerel prova, istek 0")
        cark_yok(pg, f"{t} yol 4")
        ctx.set_offline(False); pg.wait_for_timeout(300)
        n0 = M["n"]; soyle(pg, "Was kostet der Kaffee?"); sonraki(pg, n0)
        check(rp_sayisi() == once + 1, f"{t} yol 4: ağ gelince konuşma yapay zekâyla sürdü")

        # ---- yol 5: mikrofon izni reddi ----
        partnere(pg)
        pg.evaluate("() => { window.__sr.hata = 'not-allowed'; }")
        pg.tap("[data-test=partner-mik] [data-test=mikrofon] button")
        pg.wait_for_selector("[data-test=answer]", timeout=10000)
        check(True, f"{t} yol 5: izin reddi → yazarak yolu açıldı")
        pg.evaluate("() => { window.__sr.hata = null; }")
        n0 = M["n"]; pg.fill("[data-test=answer]", "Ich hätte gern einen Kaffee."); pg.tap("[data-test=submit]")
        sonraki(pg, n0)
        check(True, f"{t} yol 5: yazarak konuşma sürdü")

        # ---- yol 6: boş tanıma ----
        partnere(pg)
        once = rp_sayisi()
        soyle(pg, "")
        pg.wait_for_selector("[data-test=mik-hata]", timeout=10000)
        pg.wait_for_selector("[data-test=partner-mik][data-durum=hazir]")
        check(pg.locator("[data-test=partner-sohbet] [data-kimin=ogrenci]").count() == 0 and rp_sayisi() == once, f"{t} yol 6: boş tanıma → tek satır, söz eklenmedi, istek 0")
        cark_yok(pg, f"{t} yol 6")

        # ---- yol 7: arka plana alıp dönme ----
        partnere(pg)
        pg.evaluate("(m) => { window.__sr.metin = m; }", "Ich hätte gern einen Kaffee.")
        pg.tap("[data-test=partner-mik] [data-test=mikrofon] button")
        pg.wait_for_selector("[data-test=partner-mik][data-durum=dinliyor]")
        M["mod"] = "hold-yeni"
        pg.evaluate("() => { window.__gizli = true; document.dispatchEvent(new Event('visibilitychange')); }")
        pg.wait_for_selector("[data-test=partner-mik]:not([data-durum=dinliyor])", timeout=5000)
        check(True, f"{t} yol 7: arka planda dinleme kapandı")
        pg.wait_for_timeout(400)
        pg.evaluate("() => { window.__gizli = false; document.dispatchEvent(new Event('visibilitychange')); }")
        t1 = time.time()
        while not HELD and time.time() - t1 < 10: pg.wait_for_timeout(100)
        n0 = M["n"] - 1; birak(); sonraki(pg, n0)
        pg.wait_for_selector("[data-test=partner-mik]:not(.bekle)")
        cark_yok(pg, f"{t} yol 7 (dönünce)")

        # ---- "Ders:" kartında "Öğretmene sor" ----
        pg.goto(BASE + "?kitap#/tasarim"); pg.wait_for_selector("[data-ornek=kitap-ders-sor] [data-test=ogretmene-sor]", timeout=20000)
        o = pg.locator("[data-ornek=kitap-ders-sor]")
        h = pg.evaluate("() => document.querySelector('[data-ornek=kitap-ders-sor] [data-test=ogretmene-sor]').getBoundingClientRect().height")
        check(h >= 44 and o.locator("[data-test=ders-devam], [data-test=kontrol]").count() == 1, f"{t} ders kartı: 'Öğretmene sor' ikincil ({h:.0f} px), ana eylem tek")
        o.locator("[data-test=ogretmene-sor]").scroll_into_view_if_needed(); o.locator("[data-test=ogretmene-sor]").tap()
        pg.wait_for_selector("[data-test=ders-sor-ornek][data-soruldu='1']")
        check(True, f"{t} ders kartı: düğme soruyu açar")
        check(pg.locator("[data-ornek=kitap-ders-ornek] [data-test=ogretmene-sor]").count() == 0, f"{t} ders kartı: düğme yalnız soru açılabildiğinde (sunucu görevi tanımıyorsa yok)")

    b.close()
    check(not hatalar, f"{t}: konsol hatası 0 ({hatalar[:2]})")

with sync_playwright() as p:
    serve(PORT)
    kos(p, "light", True)
    kos(p, "dark", False)
finish()
