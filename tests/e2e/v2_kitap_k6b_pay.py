#!/usr/bin/env python3
"""
K-6b md. 3 — kalan pay ve hazır konuşma uçtan uca (sahte ünite, sahte sunucu; partner adımı yazarak):
  1. `yedek` yolu: ilk tur yapay zekâyla gider, sunucu `yedek: true` döndürür → ekranın üstünde "Bugünkü pay doldu; hazır
     konuşmayla devam ediyoruz.", sıradaki hedef kalıp ekrandaki en büyük Almanca yazı; yanlış söz cezasız (ne duyulduğu yazılır,
     "Sıradakine geç"), doğru söz tik; bitti → yerel rapor. Sağlayıcı isteği yalnız ilk tur (1), rapor isteği 0. Halka %17.
  2. %20 altı yolu: pay baştan %10 → görev kartında not, baştan sona hazır konuşma, sağlayıcı isteği 0; Ben'de "%10 kaldı".
  3. ertesi gün: dünkü `yedek` ve dünkü pay kaydı → yapay zekâ kendiliğinden döner (roleplay isteği 1), Ben satırı yok.
  Konsol hatası 0. İki tema.
  python v2_kitap_k6b_pay.py [--browser webkit --device "iPhone 15"] [--out /tmp/k6b-pay]
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard, API_CALLS, default_ai
from v2_kitap_ortak import bekle_kosul

PORT = int(os.environ.get("PORT", "4273"))
BASE = f"http://127.0.0.1:{PORT}/"
OUT = arg("--out", None)
PARTNER_EKRAN = 18
TANIMA_YOK = "try { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; } catch (e) {}"
ROL = {"reply_de": "Gern. Und sonst?", "end": False}

def gun(fark=0):
    import datetime
    return (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=fark)).strftime("%Y-%m-%d")

def isleyici(kip):
    def h(task, v):
        if task == "roleplay_turn":
            if kip == "yedek":
                return "raw", json.dumps({"task": task, "output": None, "yedek": True, "model": "", "ms": 1, "pay": {"gun": gun(), "istek": 330, "sinir": 400, "kalan": 70}})
            return "raw", json.dumps({"task": task, "output": ROL, "model": "m", "ms": 5, "pay": {"gun": gun(), "istek": 100, "sinir": 400, "kalan": 300}})
        return default_ai(task, v)
    return h

def ai_istek(task=None):
    return [c for c in API_CALLS if c["url"].endswith("/v1/ai/run") and c["body"] and (task is None or f'"{task}"' in c["body"])]

def foto(pg, ad):
    if OUT: os.makedirs(OUT, exist_ok=True); pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(OUT, ad))

def partnere(pg):
    pg.evaluate(f"() => {{ sessionStorage.setItem('e2e-kitap-yolu', '1'); sessionStorage.setItem('e2e-kitap-ekran', '{PARTNER_EKRAN}'); }}")
    # yeni belgeyle açılır (aynı belgede adres değişimi bayrağı yeniden yüklemeden önce tüketebilir)
    pg.goto("about:blank"); pg.goto(BASE + "#/kitap/ornek/1/A")
    pg.wait_for_selector("[data-test=kitap-adim][data-tur=partner]", timeout=20000)

def yaz(pg, s):
    pg.fill("[data-test=answer]", s); pg.click("[data-test=submit]")

def hazir_yuru(pg, tema, on, ilk):
    """hazır konuşmayı sondan başa yürür: yanlış söz → cezasız uyarı; sonra kalan kalıplar doğru; bitti → yerel rapor"""
    pg.wait_for_selector("[data-test=hazir-tur]")
    check(pg.locator("[data-test=hazir-not]").count() == 1, f"{tema}/{on}: üstte tek satır hazır konuşma notu")
    check(pg.get_attribute("[data-test=hazir-tur]", "data-kalip") == ilk, f"{tema}/{on}: sıradaki kalıp {ilk}")
    buyuk = pg.evaluate("""() => { const k = document.querySelector('[data-test=hazir-kalip] .kit-de'); if (!k) return null;
      const boy = parseFloat(getComputedStyle(k).fontSize);
      const diger = [...document.querySelectorAll('[data-test=kitap-adim] *')].filter((e) => e !== k && !k.contains(e) && e.childElementCount === 0 && e.textContent.trim() && e.getClientRects().length)
        .map((e) => parseFloat(getComputedStyle(e).fontSize));
      return { boy, enBuyukDiger: Math.max(0, ...diger) }; }""")
    check(buyuk and buyuk["boy"] >= buyuk["enBuyukDiger"], f"{tema}/{on}: hedef kalıp ekrandaki en büyük yazı ({buyuk})")
    foto(pg, f"k6b-hazir-tur-{tema}.png")
    yaz(pg, "Hallo")
    pg.wait_for_selector("[data-test=hazir-yanlis]")
    check("Hallo" in pg.inner_text("[data-test=hazir-yanlis]") and pg.locator("[data-test=hazir-gec]").count() == 1, f"{tema}/{on}: yanlışta ne duyulduğu yazılır, geç düğmesi var")
    foto(pg, f"k6b-hazir-yanlis-{tema}.png")
    cumle = {"Ich hätte gern …": "Ich hätte gern einen Tee.", "Was kostet …?": "Was kostet der Kuchen?", "Zahlen, bitte.": "Zahlen, bitte."}
    for _ in range(4):
        if pg.locator("[data-test=hazir-bitti]").count(): break
        k = pg.get_attribute("[data-test=hazir-tur]", "data-kalip")
        yaz(pg, cumle[k])
        bekle_kosul(pg, "(k) => { const e = document.querySelector('[data-test=hazir-tur]'); return !e || e.dataset.kalip !== k; }", k)
        if pg.locator("[data-test=hazir-tur]").count(): foto(pg, f"k6b-hazir-dogru-{tema}.png")
    pg.wait_for_selector("[data-test=hazir-bitti]")
    check(pg.locator("[data-test=hazir-yanlis]").count() == 0, f"{tema}/{on}: doğru sözden sonra uyarı kalktı")
    check(pg.locator("[data-test=hedef-kaliplar] .kt-kalip.kullandi").count() == 3, f"{tema}/{on}: üç kalıbın üçü tikli")
    foto(pg, f"k6b-hazir-bitti-{tema}.png")
    pg.click("[data-test=kontrol]")
    pg.wait_for_selector("[data-test=partner-rapor] [data-test=rapor-yerel]")
    check(len(ai_istek("feedback_tr")) == 0, f"{tema}/{on}: rapor için sağlayıcı isteği 0")

def kos(p, tema):
    hatalar = []
    def sayfa(kip, on_betik=None):
        b, ctx = launch(p, color_scheme=tema, viewport={"width": 430, "height": 932})
        ctx.add_init_script(TANIMA_YOK)
        if on_betik: ctx.add_init_script(on_betik)
        pg = new_page(ctx, isleyici(kip))
        pg.on("console", lambda m: hatalar.append(m.text) if m.type == "error" and not re.search(r"Failed to load resource", m.text) else None)
        login_onboard(pg, PORT)
        return b, ctx, pg

    # --- 1: yedek yolu ---
    API_CALLS.clear()
    b, ctx, pg = sayfa("yedek")
    partnere(pg)
    check(pg.locator("[data-test=hazir-not]").count() == 0, f"{tema}/yedek: başta pay bilgisi yok, hazır not yok")
    pg.click("[data-test=kontrol]"); pg.wait_for_selector("[data-test=answer]")
    check(pg.locator("[data-test=pay-halka]").count() == 0, f"{tema}/yedek: pay bilinmeden halka yok")
    yaz(pg, "Ich hätte gern einen Tee.")
    hazir_yuru(pg, tema, "yedek", "Was kostet …?")
    check(len(ai_istek("roleplay_turn")) == 1, f"{tema}/yedek: sağlayıcı isteği yalnız ilk tur ({len(ai_istek('roleplay_turn'))})")
    b.close()

    # --- 2: %20 altı yolu ---
    API_CALLS.clear()
    az = "try { localStorage.setItem('dw:yzpay', JSON.stringify({ pay: { gun: new Date().toISOString().slice(0, 10), istek: 360, sinir: 400, kalan: 40 } })); } catch (e) {}"
    b, ctx, pg = sayfa("tamam", az)
    partnere(pg)
    check(pg.locator("[data-test=gorev-karti] [data-test=hazir-not]").count() == 1, f"{tema}/az: görev kartında hazır not")
    foto(pg, f"k6b-hazir-kart-{tema}.png")
    pg.click("[data-test=kontrol]")
    check(pg.get_attribute("[data-test=pay-halka]", "data-yuzde") == "10", f"{tema}/az: başlıkta halka %10")
    hazir_yuru(pg, tema, "az", "Ich hätte gern …")
    check(len(ai_istek()) == 0, f"{tema}/az: ağ kaydında sağlayıcı isteği 0 ({len(ai_istek())})")
    pg.goto(BASE + "#/ben"); pg.wait_for_selector("[data-test=ben-pay]", timeout=20000)
    check(pg.inner_text("[data-test=ben-pay]").strip() == "Bugünkü yapay zekâ payı: %10 kaldı.", f"{tema}/az: Ben satırı ({pg.inner_text('[data-test=ben-pay]')})")
    foto(pg, f"k6b-ben-pay-{tema}.png")
    b.close()

    # --- 3: ertesi gün dönüş ---
    API_CALLS.clear()
    dun = f"try {{ localStorage.setItem('dw:yzpay', JSON.stringify({{ yedekGun: '{gun(-1)}', pay: {{ gun: '{gun(-1)}', istek: 400, sinir: 400, kalan: 0 }} }})); }} catch (e) {{}}"
    b, ctx, pg = sayfa("tamam", dun)
    pg.goto(BASE + "#/ben"); pg.wait_for_selector("[data-test=ben]", timeout=20000)
    check(pg.locator("[data-test=ben-pay]").count() == 0, f"{tema}/ertesi: dünkü pay Ben'de gösterilmez")
    partnere(pg)
    check(pg.locator("[data-test=hazir-not]").count() == 0, f"{tema}/ertesi: hazır not yok")
    pg.click("[data-test=kontrol]"); pg.wait_for_selector("[data-test=answer]")
    yaz(pg, "Ich hätte gern einen Tee.")
    pg.wait_for_function("() => (document.querySelector('[data-test=partner-sohbet]')?.textContent ?? '').includes('sonst?')", polling=200, timeout=15000)
    check(len(ai_istek("roleplay_turn")) == 1 and pg.locator("[data-test=hazir-tur]").count() == 0, f"{tema}/ertesi: yapay zekâ döndü (roleplay isteği 1)")
    check(pg.get_attribute("[data-test=pay-halka]", "data-yuzde") == "75", f"{tema}/ertesi: yeni günün payı halkada %75")
    foto(pg, f"k6b-pay-halka-{tema}.png")
    b.close()
    check(not hatalar, f"{tema}: konsol hatası 0 ({hatalar[:2]})")

with sync_playwright() as p:
    serve(PORT)
    for tema in ("light", "dark"):
        kos(p, tema)
finish()
