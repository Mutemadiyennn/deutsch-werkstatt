#!/usr/bin/env python3
"""
K-25b — partner ekranında canlı konuşma uçtan uca (sahte ünite `#/kitap/ornek/1/A`, partner adımı; sahte sunucu; sahte canlı taşıyıcı
`sessionStorage["e2e-canli"]`). Beş denetim:
  1. Canlı tur: karakter sesle açılır, bas-konuş (basılı tut → dinliyor, bırak → öğrencinin yazısı balona, karşıdakinin yanıtı balona),
     hedef kalıp tiki yerelde; tur içinde metin çağrısı 0, düzeltme satırı yok; "Bitir" → tek rapor çağrısı ve üç kartlı rapor.
  2. Mikrofon izni yok → yazılı partner; durum yazısı nedeni söyler, açılış balonu kalır, cihaz tanımalı mikrofon döner.
  3. Bağlantı yok → yazılı partner (aynı).
  4. Canlı pay doldu → yazılı partner (aynı; "payın doldu").
  5. Konuşmanın ortasında "Yazarak" → yazılı partner; o ana kadarki balonlar kalır, sonraki tur yazılı partnerle sürer.
  Denetim listesi: Almanca en büyük yazı · karakter yüzü · durum yazısı tek yerde · 44 px altı hedef 0; konsol hatası 0.
  Tabaka: k25b-{dinliyor,konusuyor}-{light,dark}.png (4).
  python v2_kitap_k25b_canli.py [--browser webkit --device "iPhone 15 Pro Max"] [--out /tmp/k25b]
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard, default_ai

PORT = int(os.environ.get("PORT", "4275"))
BASE = f"http://127.0.0.1:{PORT}/"
OUT = arg("--out", None)
PARTNER_EKRAN = 18
SAYAC = {"roleplay_turn": 0, "feedback_tr": 0}
SAHTE_SR = """
class SahteSR {
  start() { setTimeout(() => { const r = [{ transcript: '…' }]; r.isFinal = false; this.onresult && this.onresult({ results: [r] }); }, 60); }
  stop() { setTimeout(() => { const r = [{ transcript: 'Nein, danke.' }]; r.isFinal = true; this.onresult && this.onresult({ results: [r] }); this.onend && this.onend(); }, 80); }
  abort() { setTimeout(() => this.onend && this.onend(), 10); }
}
window.webkitSpeechRecognition = SahteSR; window.SpeechRecognition = SahteSR;
try { localStorage.setItem('dw2-mic-explained', '1'); } catch (e) {}
"""

def isleyici(task, v):
    if task in SAYAC: SAYAC[task] += 1
    if task == "roleplay_turn":
        return 200, {"reply_de": "Gern. Und was möchten Sie trinken?", "end": False}
    return default_ai(task, v)

def foto(pg, ad):
    if OUT:
        os.makedirs(OUT, exist_ok=True); pg.screenshot(path=os.path.join(OUT, ad))

def partnere(pg, senaryo, gecikme=120):
    pg.evaluate(f"""() => {{ sessionStorage.setItem('e2e-kitap-yolu', '1'); sessionStorage.setItem('e2e-kitap-ekran', '{PARTNER_EKRAN}');
      sessionStorage.setItem('e2e-canli', '{senaryo}'); sessionStorage.setItem('e2e-canli-gecikme', '{gecikme}'); }}""")
    pg.goto("about:blank"); pg.goto(BASE + "#/kitap/ornek/1/A")
    pg.wait_for_selector("[data-test=kitap-adim][data-tur=partner]", timeout=20000)
    pg.tap("[data-test=kontrol]")
    pg.wait_for_selector("[data-test=partner-sahne]")

def sohbet(pg):
    return pg.evaluate("() => document.querySelector('[data-test=partner-sohbet]')?.textContent ?? ''")

def balon_sayisi(pg):
    return pg.evaluate("() => document.querySelectorAll('[data-test=partner-sohbet] [data-test=balon]').length")

def bas(pg):
    pg.locator("[data-test=canli-mik]").dispatch_event("pointerdown")
    pg.wait_for_selector("[data-test=canli-mik][data-durum=dinliyor]")

def birak(pg):
    pg.locator("[data-test=canli-mik]").dispatch_event("pointerup")

def hazir_bekle(pg):
    pg.wait_for_selector("[data-test=canli-mik][data-durum=hazir]", timeout=10000)

def acilis_bekle(pg):
    """karakter açılışı söyler (sahte taşıyıcı: bağlanır, sonra konuşur); sıra öğrenciye geçince döner"""
    pg.wait_for_selector("[data-test=canli-mik][data-durum=karsi_konusuyor]", timeout=10000)
    hazir_bekle(pg)

def denetim_listesi(pg, ad):
    """Almanca en büyük yazı · karakter yüzü · durum yazısı tek yerde · 44 px altı hedef 0"""
    r = pg.evaluate("""() => {
      const gor = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      const yazi = [...document.querySelectorAll('.kt-govde *, .kt-alt *')].filter((e) => gor(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
      const boy = (e) => parseFloat(getComputedStyle(e).fontSize);
      const de = Math.max(0, ...yazi.filter((e) => e.closest('[lang=de]')).map(boy));
      const tr = Math.max(0, ...yazi.filter((e) => !e.closest('[lang=de]')).map(boy));
      const yuz = !!document.querySelector('[data-test=partner-sohbet] .kt-son .kit-yuz, [data-test=partner-sohbet] .kt-son [data-yuz]');
      const durum = document.querySelectorAll('[data-test=partner-kip]').length + document.querySelectorAll('[data-test=hazir-not]').length;
      const kucuk = [...document.querySelectorAll('.kt-govde button, .kt-alt button, [data-test=canli-mik] .kit-mik')].filter(gor)
        .map((e) => e.getBoundingClientRect()).filter((b) => b.width < 44 || b.height < 44).length;
      return { de, tr, yuz, durum, kucuk };
    }""")
    check(r["de"] >= r["tr"], f"{ad}: Almanca en büyük yazı ({r['de']} ≥ {r['tr']} px)")
    check(r["yuz"], f"{ad}: karşıdakinin son balonunda karakter yüzü")
    check(r["durum"] == 1, f"{ad}: durum yazısı tek yerde ({r['durum']})")
    check(r["kucuk"] == 0, f"{ad}: 44 px altı hedef 0 ({r['kucuk']})")

def yeni_sayfa(p, tema, hatalar):
    b, ctx = launch(p, color_scheme=tema)
    ctx.add_init_script(SAHTE_SR)
    pg = new_page(ctx, isleyici)
    pg.on("console", lambda m: hatalar.append(m.text) if m.type == "error" and not re.search(r"Failed to load resource", m.text) else None)
    if tema == "dark": pg.emulate_media(reduced_motion="reduce")
    login_onboard(pg, PORT)
    return b, pg

def dusus(p, senaryo, neden, sozcuk, hatalar):
    b, pg = yeni_sayfa(p, "light", hatalar)
    partnere(pg, senaryo)
    pg.wait_for_selector(f"[data-test=partner-kip][data-kip=yazili][data-neden={neden}]", timeout=10000)
    yazi = pg.inner_text("[data-test=partner-kip]")
    check(sozcuk in yazi and "yazılı partnerle" in yazi, f"{senaryo}: durum yazısı nedeni söyler ({yazi!r})")
    check(pg.locator("[data-test=canli-mik]").count() == 0 and pg.locator("[data-test=partner-mik] [data-test=tani-mik]").count() == 1, f"{senaryo}: cihaz tanımalı mikrofona döndü")
    check("Kaffee" in sohbet(pg) or balon_sayisi(pg) >= 1, f"{senaryo}: açılış balonu kalır")
    check(pg.locator("[role=dialog], [data-test=partner-hata]").count() == 0, f"{senaryo}: hata penceresi yok")
    denetim_listesi(pg, senaryo)
    b.close()

def kos(p):
    hatalar = []
    # 1. canlı tur → Bitir → tek rapor çağrısı
    b, pg = yeni_sayfa(p, "light", hatalar)
    SAYAC.update({"roleplay_turn": 0, "feedback_tr": 0})
    partnere(pg, "tur")
    pg.wait_for_selector("[data-test=partner-kip][data-kip=canli]")
    acilis_bekle(pg)
    check(balon_sayisi(pg) == 1, f"canlı: açılış tek balon ({balon_sayisi(pg)})")
    check(pg.locator("[data-test=pay-halka], .kit-pay").count() == 0, "canlı: metin payı halkası gösterilmez")
    denetim_listesi(pg, "canlı (sıra öğrencide)")
    bas(pg)
    check(pg.locator("[data-test=kayit-dalga]").count() == 2, "canlı: basılıyken yanlarda dalga")
    check("Dinliyorum" in pg.inner_text("[data-test=canli-mik]") and pg.inner_text("[data-test=partner-kip]").strip() == "Canlı ses", "canlı: anlık hâl mikrofonun altında, kip sahnede (aynı söz iki yerde yok)")
    birak(pg)
    pg.wait_for_function("() => (document.querySelector('[data-test=partner-sohbet]')?.textContent ?? '').includes('Sonst noch etwas')", timeout=10000)
    check("zwei Brezen" in sohbet(pg), "canlı: öğrencinin yazısı balonda")
    tik = pg.locator("[data-test=hedef-kaliplar] .kullandi").count()
    check(tik >= 1, f"canlı: hedef kalıp tiki yerelde ({tik})")
    check(pg.locator("[data-test=partner-duzeltme]").count() == 0, "canlı: tur içinde düzeltme satırı yok")
    for _ in range(4):
        if pg.locator("[data-test=partner-bitir]").count(): break
        hazir_bekle(pg); n = balon_sayisi(pg); bas(pg); birak(pg)
        pg.wait_for_function("(n) => document.querySelectorAll('[data-test=partner-sohbet] [data-test=balon]').length >= Math.min(3, n) && document.querySelector('[data-test=canli-mik][data-durum=hazir]')", arg=n, timeout=10000)
    check(SAYAC["roleplay_turn"] == 0, f"canlı: tur içinde metin çağrısı 0 ({SAYAC['roleplay_turn']})")
    pg.tap("[data-test=partner-bitir]")
    pg.wait_for_selector("[data-test=partner-rapor-kartlar]", timeout=15000)
    check(SAYAC["feedback_tr"] == 1, f"canlı: yazı dökümüyle tek rapor çağrısı ({SAYAC['feedback_tr']})")
    for t in ("rapor-iyi", "rapor-denir", "rapor-dene"):
        check(pg.locator(f"[data-test={t}]").count() == 1, f"canlı: raporda {t}")
    b.close()
    # 2–4. düşüş zinciri
    dusus(p, "izin-yok", "izin_yok", "Mikrofon izni", hatalar)
    dusus(p, "baglanti-yok", "baglanti_yok", "açılamadı", hatalar)
    dusus(p, "pay-doldu", "pay_doldu", "payın doldu", hatalar)
    # 5. konuşmanın ortasında "Yazarak": balonlar kalır, yazılı partnerle sürer
    b, pg = yeni_sayfa(p, "light", hatalar)
    SAYAC.update({"roleplay_turn": 0, "feedback_tr": 0})
    partnere(pg, "tur")
    acilis_bekle(pg); bas(pg); birak(pg)
    pg.wait_for_function("() => (document.querySelector('[data-test=partner-sohbet]')?.textContent ?? '').includes('Sonst noch etwas')", timeout=10000)
    hazir_bekle(pg)
    once = sohbet(pg)
    pg.tap("[data-test=yazarak]")
    pg.wait_for_selector("[data-test=partner-mik] ~ *, .kt-alt input, .kt-alt textarea", timeout=5000)
    check(sohbet(pg) == once, "geçiş: o ana kadarki balonlar kalır")
    check(pg.locator("[data-test=canli-mik]").count() == 0, "geçiş: canlı mikrofon kapandı")
    alan = pg.locator(".kt-alt input, .kt-alt textarea").first
    alan.fill("Nein, danke."); alan.press("Enter")
    pg.wait_for_function("() => (document.querySelector('[data-test=partner-sohbet]')?.textContent ?? '').includes('was möchten Sie trinken')", timeout=10000)
    check(SAYAC["roleplay_turn"] == 1, f"geçiş: sonraki tur yazılı partnerle ({SAYAC['roleplay_turn']} çağrı)")
    b.close()
    check(not hatalar, f"konsol hatası 0 ({hatalar[:2]})")

def tabaka(p, tema):
    hatalar = []
    b, pg = yeni_sayfa(p, tema, hatalar)
    partnere(pg, "tur", 1500)
    pg.wait_for_selector("[data-test=canli-mik][data-durum=karsi_konusuyor]", timeout=10000)
    pg.wait_for_timeout(300)  # yalnız görüntü: yüzün konuşma hareketi otursun (ölçüm değil)
    check("konuşuyor" in pg.inner_text("[data-test=canli-mik]"), f"{tema}: konuşuyor hâli mikrofonun altında")
    foto(pg, f"k25b-konusuyor-{tema}.png")
    hazir_bekle(pg)
    bas(pg)
    foto(pg, f"k25b-dinliyor-{tema}.png")
    birak(pg)
    b.close()
    check(not hatalar, f"{tema} tabaka: konsol hatası 0 ({hatalar[:2]})")

with sync_playwright() as p:
    serve(PORT)
    kos(p)
    for tema in ("light", "dark"):
        tabaka(p, tema)
finish()
