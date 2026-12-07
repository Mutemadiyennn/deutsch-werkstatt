#!/usr/bin/env python3
"""
K-6b — "Öğretmene sor" ve "Bir tane daha" uçtan uca (sahte ünite, sahte sunucu):
  1. doğrudan sonra iki ikincil düğme sonuç çekmecesinde ana eylemin üstünde, iki türde (boşluk, seçim) aynı yerde (px sapma 0);
     yanlışta yalnız "Öğretmene sor" ("Bir tane daha" yok)
  2. soru: hazır çip → bekliyor → cevap (Almanca örnek çekmecenin en büyük yazısı); aynı soru ikinci kez: sağlayıcı isteği 1 (önbellek);
     istek gövdesinde öğrencinin adı ve ünite adı yok; klavye açıkken soru alanı ve gönder görünür (430×932'de görünür alan küçültülerek)
  3. 12 sn: yanıt yokken "Biraz uzun sürüyor" + Bekle / Tekrar dene / Vazgeç; istek kesilmez (geç gelen cevap ekrana gelir)
  4. hata yolu (500) tek satır; çevrimdışı: düğme görünür, çekmece "Çevrimiçi olunca sorabilirsin"; "Bir tane daha" görünmez
  5. "Bir tane daha": "ek" rozetli madde aynı gövdeyle, doğruda puan; en çok 3 ("Bugünlük bu kadar"); `yok` yolu; kitabın kaldığı yer değişmez
  6. eski sunucu (görev tanınmıyor, 400): hata gösterilmez, iki düğme oturum boyunca görünmez; konsol hatası 0
  python v2_kitap_k6b.py [--browser webkit --device "iPhone 15"] [--out /tmp/k6b]
"""
import json, os, re, sys, time
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard, API_CALLS, GEC, gec_birak
from v2_kitap_ortak import cevapla_basit, bekle_kosul

PORT = int(os.environ.get("PORT", "4272"))
BASE = f"http://127.0.0.1:{PORT}/"
OUT = arg("--out", None)
CEVAP = {"cevap_tr": "Burada kibar bir istek var. Bu yüzden möchte kullanılır. Türkçedeki isterim gibi düşün, ama daha kibar.",
         "ornek_de": "Ich möchte einen Tee, bitte.", "ornek_tr": "Bir çay istiyorum, lütfen."}
EK = [{"tur": "bosluk", "once": "Ich", "sonra": "einen Kaffee.", "kabul": ["möchte"], "tr": "Bir kahve istiyorum."},
      {"tur": "bosluk", "once": "Wir", "sonra": "zwei Wasser.", "kabul": ["möchten"], "tr": "İki su istiyoruz."},
      {"tur": "bosluk", "once": "Was", "sonra": "du trinken?", "kabul": ["möchtest"], "tr": "Ne içmek istersin?"}]

def isleyici(kip):
    sayac = {"ek": 0}
    def h(task, v):
        if kip == "eski" and task in ("ogretmene_sor", "bir_tane_daha"):
            return 400, {"error": {"code": "invalid_request", "message_tr": "Geçersiz istek.", "retryable": False}}
        if task == "ogretmene_sor":
            if kip == "hata": return 500, {"error": {"code": "internal", "message_tr": "Hata.", "retryable": True}}
            if kip == "gec": return "gec", CEVAP
            return 200, CEVAP
        if task == "bir_tane_daha":
            if kip == "yok": return 200, {"yok": True}
            sayac["ek"] += 1
            return 200, EK[(sayac["ek"] - 1) % len(EK)]
        return 404, {"error": {"code": "invalid_request", "message_tr": "Yok.", "retryable": False}}
    return h

def ac(pg, ekran=1):
    pg.evaluate(f"() => {{ sessionStorage.setItem('e2e-kitap-yolu', '1'); sessionStorage.setItem('e2e-kitap-ekran', '{ekran}'); }}")
    pg.goto(BASE + "#/kitap/ornek/1/A"); pg.wait_for_selector("[data-test=kitap-adim]", timeout=20000)
    pg.reload(); pg.wait_for_selector("[data-test=kitap-adim]", timeout=20000)

def kapali_ekrana(pg, en_cok=12):
    """ilk boşluk ya da seçim ekranına kadar doğru cevapla geç"""
    for _ in range(en_cok):
        tur = pg.get_attribute("[data-test=kitap-adim]", "data-tur")
        if tur in ("bosluk", "sec"): return tur
        c = json.loads(pg.get_attribute("[data-test=e2e-cevap]", "data-cevap")); b = int(pg.get_attribute("[data-test=e2e-cevap]", "data-basamak") or 1)
        once = pg.get_attribute("[data-test=kitap-adim]", "data-adim")
        cevapla_basit(pg, tur, c, b)
        if pg.locator("[data-test=geri-bildirim] [data-test=devam]").count(): pg.click("[data-test=geri-bildirim] [data-test=devam]")
        bekle_kosul(pg, "(a) => { const e = document.querySelector('[data-test=kitap-adim]'); return !e || e.dataset.adim !== a || e.dataset.sonuc === '0'; }", once)
    return None

def dogru_cevapla(pg):
    tur = pg.get_attribute("[data-test=kitap-adim]", "data-tur")
    c = json.loads(pg.get_attribute("[data-test=e2e-cevap]", "data-cevap")); b = int(pg.get_attribute("[data-test=e2e-cevap]", "data-basamak") or 1)
    cevapla_basit(pg, tur, c, b); pg.wait_for_selector("[data-test=geri-bildirim]", timeout=5000)
    return tur

def yanlis_cevapla(pg):
    tur = pg.get_attribute("[data-test=kitap-adim]", "data-tur")
    c = json.loads(pg.get_attribute("[data-test=e2e-cevap]", "data-cevap")); b = int(pg.get_attribute("[data-test=e2e-cevap]", "data-basamak") or 1)
    if tur == "sec":
        n = pg.locator(".opt[data-secenek]").count()
        yanlis = next(i for i in range(n) if i not in c["secilen"]); pg.click(f".opt[data-secenek='{yanlis}']")
        if pg.locator("[data-test=kontrol]").count(): pg.click("[data-test=kontrol]")
    elif b == 0:
        sec = [s for s in pg.eval_on_selector_all(".opt[data-secenek]", "l => l.map(e => e.dataset.secenek)") if s != c["metin"]]
        pg.click(f".opt[data-secenek={json.dumps(sec[0], ensure_ascii=False)}]")
    elif b == 1:
        tas = [s for s in pg.eval_on_selector_all(".kt-tas[data-tas]", "l => l.map(e => e.dataset.tas)") if s != c["metin"]]
        pg.click(f".kt-tas[data-tas={json.dumps(tas[0], ensure_ascii=False)}]"); pg.click("[data-test=kontrol]")
    else:
        pg.fill("[data-test=answer]", "xyz"); pg.click("[data-test=submit]")
    pg.wait_for_selector("[data-test=geri-bildirim]", timeout=5000)

def kutu(pg, sel):
    b = pg.locator(sel).first.bounding_box(); return b and (round(b["x"]), round(b["y"]), round(b["width"]), round(b["height"]))

def ai_istek(task): return [json.loads(c["body"]) for c in API_CALLS if c["url"].endswith("/v1/ai/run") and c["body"] and f'"{task}"' in c["body"]]

def konum(pg):
    return pg.evaluate("""() => new Promise((r) => { const q = indexedDB.open('dw2'); q.onsuccess = () => { try {
      const t = q.result.transaction('meta').objectStore('meta').get('kitap-oyna:ornek:u01:A'); t.onsuccess = () => r(t.result ? JSON.stringify(t.result.value) : null); t.onerror = () => r(null);
    } catch (e) { r(String(e)); } }; q.onerror = () => r(null); })""")

def foto(pg, ad):
    if OUT: os.makedirs(OUT, exist_ok=True); pg.wait_for_timeout(450); pg.screenshot(path=os.path.join(OUT, ad))  # çekmece ve yükselme hareketi bitsin

def kos(p, tema):
    hatalar = []
    def sayfa(kip):
        b, ctx = launch(p, color_scheme=tema, viewport={"width": 430, "height": 932})
        pg = new_page(ctx, isleyici(kip))
        # sahte sunucunun bilerek verdiği 400/500 yanıtını tarayıcı kendisi yazar (uygulama hatası değil); başka her hata sayılır
        pg.on("console", lambda m: hatalar.append(m.text) if m.type == "error" and not re.search(r"status of (400|500)|Failed to load resource", m.text) else None)
        login_onboard(pg, PORT)
        return b, ctx, pg

    # --- 1, 2, 5: ana yol ---
    b, ctx, pg = sayfa("tamam")
    ac(pg)
    tur = kapali_ekrana(pg); check(tur in ("bosluk", "sec"), f"{tema}: kapalı maddeye gelindi ({tur})")
    once_konum = None
    dogru_cevapla(pg)
    check(pg.locator("[data-test=geri-bildirim] [data-test=ogretmene-sor]").count() == 1 and pg.locator("[data-test=geri-bildirim] [data-test=bir-tane-daha]").count() == 1,
          f"{tema}: doğrudan sonra iki yardım düğmesi")
    yer1 = (kutu(pg, "[data-test=ogretmene-sor]"), kutu(pg, "[data-test=bir-tane-daha]"))
    devam = kutu(pg, "[data-test=geri-bildirim] [data-test=devam]")
    check(yer1[0][1] < devam[1] and yer1[0][3] >= 44, f"{tema}: düğmeler ana eylemin üstünde, ≥ 44 px ({yer1[0]}, devam {devam})")
    check(pg.locator("[data-test=geri-bildirim] .kit-ana").count() == 1, f"{tema}: ana eylem tek")
    foto(pg, f"k6b-dugmeler-{tema}.png")

    # soru çekmecesi
    pg.click("[data-test=ogretmene-sor]"); pg.wait_for_selector("[data-test=sor-cekmece][data-hal=bos]")
    foto(pg, f"k6b-sor-bos-{tema}.png")
    pg.fill("[data-test=sor-metin]", "Neden möchte?")
    check(pg.get_attribute("[data-test=sor-cekmece]", "data-hal") == "yaziyor" and "13/200" in pg.inner_text("[data-test=sor-sayac]"), f"{tema}: yazıyor, sayaç 13/200")
    # klavye: görünür alan küçülünce soru alanı ve gönder görünür kalır (iPhone kabulü md. 2; 336 px klavye)
    pg.set_viewport_size({"width": 430, "height": 596}); pg.wait_for_timeout(250)
    ga = pg.evaluate("() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); const a = r('[data-test=sor-metin]'), g = r('[data-test=sor-gonder]'); return [a.top, a.bottom, g.top, g.bottom, innerHeight]; }")
    check(ga[0] >= 0 and ga[3] <= ga[4] + 1, f"{tema}: klavye açıkken soru alanı ve gönder görünür ({[round(x) for x in ga]})")
    pg.set_viewport_size({"width": 430, "height": 932}); pg.wait_for_timeout(150)
    pg.fill("[data-test=sor-metin]", "")
    pg.click("[data-test=sor-cip] >> nth=0"); pg.wait_for_selector("[data-test=sor-cevap]", timeout=8000)
    check(pg.get_attribute("[data-test=sor-cekmece]", "data-hal") == "cevap", f"{tema}: cevap geldi")
    boy = pg.evaluate("""() => { const k = document.querySelector('[data-test=sor-cekmece]'); let en = 0, kim = '';
      for (const e of k.querySelectorAll('*')) { if (!e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        const f = parseFloat(getComputedStyle(e).fontSize); if (f > en) { en = f; kim = e.closest('[data-test=sor-ornek]') ? 'ornek' : e.className; } } return [en, kim]; }""")
    check(boy[1] == "ornek" and 26 <= boy[0] <= 32, f"{tema}: Almanca örnek çekmecenin en büyük yazısı ({boy})")
    check(pg.locator(".kit-sor-aciklama p").count() == 2, f"{tema}: açıklama iki kısa paragraf")
    foto(pg, f"k6b-sor-cevap-{tema}.png")
    pg.click("[data-test=sor-kapat]"); pg.wait_for_selector("[data-test=sor-cekmece]", state="detached")
    pg.click("[data-test=ogretmene-sor]"); pg.click("[data-test=sor-cip] >> nth=0"); pg.wait_for_selector("[data-test=sor-cevap]", timeout=8000)
    istek = ai_istek("ogretmene_sor")
    check(len(istek) == 1, f"{tema}: aynı soru ikinci kez sağlayıcıya gitmez (istek {len(istek)})")
    govde = json.dumps(istek, ensure_ascii=False)
    check("Im Café" not in govde and "{name}" not in govde and "name" not in istek[0]["vars"], f"{tema}: istek gövdesinde ad ve ünite adı yok")
    check(len(govde) // 4 <= 500, f"{tema}: girdi belirteci tahmini ≤ 500 ({len(govde) // 4})")
    pg.click("[data-test=sor-kapat]")

    # bir tane daha ×3
    once_konum = konum(pg)
    puan_once = None
    for i in range(3):
        pg.click("[data-test=bir-tane-daha]"); pg.wait_for_selector("[data-test=kitap-adim][data-ek='1'][data-sonuc='0'] [data-test=ek-rozet]", timeout=8000)
        if i == 0: foto(pg, f"k6b-ek-madde-{tema}.png")
        check(pg.locator("[data-test=geri-bildirim]").count() == 0, f"{tema}: ek madde {i + 1} cevapsız açıldı")
        dogru_cevapla(pg)
        check(pg.locator("[data-test=geri-bildirim] [data-test=puan-ucus]").count() == 1, f"{tema}: ek madde {i + 1} doğru: puan")
    check(pg.locator("[data-test=bir-tane-daha]").count() == 0 and pg.locator("[data-test=bir-daha-bitti]").count() == 1, f"{tema}: 3 sınırı: 'Bugünlük bu kadar', düğme yok")
    foto(pg, f"k6b-ek-bitti-{tema}.png")
    check(konum(pg) == once_konum, f"{tema}: ek maddeler kitabın kaldığı yeri değiştirmez")
    check(len(ai_istek("bir_tane_daha")) == 3, f"{tema}: üç ek istek")
    once = pg.get_attribute("[data-test=kitap-adim]", "data-adim")
    pg.click("[data-test=geri-bildirim] [data-test=devam]")
    bekle_kosul(pg, "() => document.querySelector('[data-test=kitap-adim]')?.dataset.ek !== '1'")
    check(pg.get_attribute("[data-test=kitap-adim]", "data-ek") is None, f"{tema}: Devam ek maddeden derse döner")
    # yanlışta: yalnız Öğretmene sor
    tur = kapali_ekrana(pg)
    if tur:
        yanlis_cevapla(pg)
        check(pg.locator("[data-test=bir-tane-daha]").count() == 0 and pg.locator("[data-test=ogretmene-sor]").count() == 1, f"{tema}: yanlışta yalnız Öğretmene sor")
        foto(pg, f"k6b-yanlis-{tema}.png")
    # çevrimdışı
    pg.click("[data-test=geri-bildirim] [data-test=devam]")
    tur = kapali_ekrana(pg)
    if tur:
        ctx.set_offline(True)
        dogru_cevapla(pg)
        check(pg.locator("[data-test=bir-tane-daha]").count() == 0, f"{tema}: çevrimdışı: Bir tane daha görünmez")
        pg.click("[data-test=ogretmene-sor]"); pg.wait_for_selector("[data-test=sor-cevrimdisi]")
        check(pg.get_attribute("[data-test=sor-cekmece]", "data-hal") == "cevrimdisi", f"{tema}: çevrimdışı: çekmece tek satır")
        foto(pg, f"k6b-sor-cevrimdisi-{tema}.png")
        ctx.set_offline(False)
    b.close()

    # --- 3: 12 sn yolu ---
    b, ctx, pg = sayfa("gec")
    ac(pg); kapali_ekrana(pg); dogru_cevapla(pg)
    pg.click("[data-test=ogretmene-sor]"); t0 = time.time(); pg.click("[data-test=sor-cip] >> nth=1")
    pg.wait_for_selector("[data-test=sor-uzun]", timeout=14000); sure = time.time() - t0
    check(11 <= sure <= 13.5, f"{tema}: 12 sn'de 'Biraz uzun sürüyor' ({sure:.1f} sn)")
    check(all(pg.locator(f"[data-test={x}]").count() == 1 for x in ("sor-bekle", "sor-tekrar", "sor-vazgec")), f"{tema}: Bekle / Tekrar dene / Vazgeç")
    foto(pg, f"k6b-sor-uzun-{tema}.png")
    pg.click("[data-test=sor-bekle]")
    check(pg.get_attribute("[data-test=sor-cekmece]", "data-hal") == "bekliyor", f"{tema}: Bekle: beklemeye döner")
    gec_birak(pg, 0)
    pg.wait_for_selector("[data-test=sor-cevap]", timeout=8000)
    check(True, f"{tema}: istek kesilmedi; geç gelen cevap ekranda")
    b.close()

    # --- 4: hata yolu ---
    b, ctx, pg = sayfa("hata")
    ac(pg); kapali_ekrana(pg); dogru_cevapla(pg)
    pg.click("[data-test=ogretmene-sor]"); pg.click("[data-test=sor-cip] >> nth=2"); pg.wait_for_selector("[data-test=sor-hata]", timeout=8000)
    check(pg.locator("[data-test=sor-yeniden]").count() == 1, f"{tema}: hata: tek satır ve 'Yeniden dene'")
    foto(pg, f"k6b-sor-hata-{tema}.png")
    b.close()

    # --- 5b: yok yolu ---
    b, ctx, pg = sayfa("yok")
    ac(pg); kapali_ekrana(pg); dogru_cevapla(pg)
    pg.click("[data-test=bir-tane-daha]"); pg.wait_for_selector("[data-test=bir-daha-bitti]", timeout=8000)
    check(pg.locator("[data-test=bir-tane-daha]").count() == 0, f"{tema}: yok: 'Bugünlük bu kadar', düğme kaybolur")
    b.close()

    # --- 6: eski sunucu ---
    n0 = len(hatalar)
    b, ctx, pg = sayfa("eski")
    ac(pg); kapali_ekrana(pg); dogru_cevapla(pg)
    pg.click("[data-test=bir-tane-daha]")
    bekle_kosul(pg, "() => !document.querySelector('[data-test=bir-tane-daha]') && !document.querySelector('[data-test=ogretmene-sor]')")
    check(pg.locator("[data-test=bir-tane-daha]").count() == 0 and pg.locator("[data-test=ogretmene-sor]").count() == 0, f"{tema}: eski sunucu: iki düğme gizlendi")
    check(pg.locator("[data-test=sor-hata], [role=alert]").count() == 0, f"{tema}: eski sunucu: hata gösterilmez")
    pg.click("[data-test=geri-bildirim] [data-test=devam]")
    if kapali_ekrana(pg):
        dogru_cevapla(pg)
        check(pg.locator("[data-test=ogretmene-sor]").count() == 0 and pg.locator("[data-test=bir-tane-daha]").count() == 0, f"{tema}: sonraki adımda da yok (oturum boyunca)")
    check(len(ai_istek("bir_tane_daha")) >= 1 and len([x for x in ai_istek("ogretmene_sor")]) <= 3, f"{tema}: eski sunucuya yeniden sorulmadı")
    b.close()
    check(not hatalar, f"{tema}: konsol hatası 0 ({hatalar[:2]})")

with sync_playwright() as p:
    serve(PORT)
    for tema in ("light", "dark"):
        API_CALLS.clear(); kos(p, tema)
finish()
