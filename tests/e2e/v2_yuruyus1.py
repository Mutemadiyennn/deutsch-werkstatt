"""
Yürüyüş düzeltmeleri 1 (PM-199, eki, eki 2; yürüyüş 7263569990): geri bildirim ve yerleşim.
  G-13  sekme ekranlarında (Bugün, Yol, Köy, Ben, Ayarlar) en alta kaydırınca görünen içerik sekme çubuğunun altında kalmaz
  G-4   akış üst çubuğu (X, ilerleme, "Neden bu?") geri bildirimden sonra en alta kaydırınca da görüş alanında
  G-1   boşluk doldurda doğru cevap bandı tam cümle (son noktalamayla) + Türkçesi
  G-2   sıraya koy / üretim bandındaki Almanca cümle son noktalamalı
  G-3   cevaptan sonra öğrencinin dizdiği taşlar / yazdığı cevap ekranda
  G-6   ekranda "Devam et" yok
  G-10  üretim görevinde giriş alanı ve "Bilmiyorum" eylem çubuğunda, Bilmiyorum girişin altında
  Y4-1  Almanca metin tireyle bölünmez (hesaplanan hyphens: none)
  #351 PM md. 4  Ben ve Ayarlar'da öğrenci metninde "→" yok; raf satırı "Fotoğraf rafı bağlı değil. Bağla"
  Y4-3  mikrofondan "Yazarak cevapla"ya geçince mikrofon düğmesi yazı kutusunun yanında
python3 tests/e2e/v2_yuruyus1.py [--browser webkit] [--device "iPhone 15"] [--scheme dark] [--shots DIR] [--gun N]
"""
import re
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg, no_overflow

PORT = 4271
# inceleme #351 P2-6: beklenen geri bildirim türlerinin hepsi görülmeli; 2. gün tek başına akış üretimini (tr_de/dikte/söyle) getirmiyor → 2 ve 1
GUNLER = [int(x) for x in (arg("--gun") or "2,1").split(",")]
BEKLENEN = {"bosluk", "dinle", "order", "tablo", "tanit", "mik", "uretim", "gq-uretim", "halka-sonu"}
SEMA = arg("--scheme") or "light"
MIKROFON = """(() => { navigator.mediaDevices = navigator.mediaDevices || {};
  navigator.mediaDevices.getUserMedia = async () => { const ac = new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(); const d = ac.createMediaStreamDestination(); o.connect(d); o.start(); return d.stream; };
  window.webkitSpeechRecognition = function () { const r = this; r.start = () => {}; r.stop = () => { setTimeout(() => { r.onend && r.onend(); }, 30); }; };
  window.SpeechRecognition = window.webkitSpeechRecognition; })()"""

ALT_JS = """() => { window.scrollTo(0, document.documentElement.scrollHeight); const tb = document.querySelector('.tabbar'); if (!tb) return null; const ust = tb.getBoundingClientRect().top;
  const gor = (e) => { for (let x = e; x; x = x.parentElement) { if (x.tagName === 'DETAILS' && !x.open && x !== e && !e.matches('summary') && !e.closest('summary')) return false; const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden') return false; } const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const metin = [...document.querySelectorAll('.app *')].filter((e) => !e.closest('.tabbar, .actionbar, .toast') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && gor(e));
  const kotu = metin.filter((e) => e.getBoundingClientRect().bottom > ust + 0.5).map((e) => (e.textContent || '').trim().slice(0, 30));
  return { ust, kotu }; }"""

def bant(pg):
    return pg.evaluate("""() => { const d = document.querySelector('[data-test=feedback] [data-test=fb-dogrusu]'); const t = document.querySelector('[data-test=feedback] [data-test=fb-tr]');
      return { de: d ? d.innerText.trim() : null, tr: t ? t.innerText.trim() : null }; }""")

def ust_sabit(pg, ne):
    pg.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)"); pg.wait_for_timeout(200)
    r = pg.evaluate("() => { const h = document.querySelector('[data-test=akis-ust]'); if (!h) return null; const b = h.getBoundingClientRect(); const x = document.querySelector('[data-test=akis-cik]').getBoundingClientRect(); return { top: Math.round(b.top), xTop: Math.round(x.top), sy: scrollY }; }")
    check(r is not None and r["top"] >= -1 and r["xTop"] >= 0, f"G-4 {ne}: en alta kaydırınca üst çubuk ve X görünür ({r})")

def uretim_yerlesim(pg, ne):
    r = pg.evaluate("""() => { const i = document.querySelector('[data-test=answer]'); const b = document.querySelector('[data-test=akis-bilmiyorum], [data-test=gq-bilmiyorum], [data-test=drill-bilmiyorum]');
      return { girisAltta: !!(i && i.closest('.actionbar')), bilAltta: !!(b && b.closest('.actionbar')), sira: i && b ? b.getBoundingClientRect().top >= i.getBoundingClientRect().bottom : null }; }""")
    check(r["girisAltta"] and r["bilAltta"] and r["sira"], f"G-10 {ne}: giriş ve 'Bilmiyorum' eylem çubuğunda, Bilmiyorum girişin altında ({r})")

def bilmiyorum_hafta(pg, base):
    from v2_yol_hafta import coz
    pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=today]"); pg.goto(base + "#/hafta/1/bil")
    pg.wait_for_selector("[data-test=hafta-testi]", timeout=15000)
    toplam = int(pg.inner_text("[data-test=hafta-testi] .kicker").split("·")[-1].strip().split("/")[1])
    bil = False; n = 0
    while pg.locator("[data-test=hafta-testi]").count() and n < 60:
        n += 1
        if not bil and pg.locator("[data-test=drill-bilmiyorum]").count():
            pg.click("[data-test=drill-bilmiyorum]"); pg.wait_for_selector("[data-test=feedback]")
            r = pg.evaluate("""() => { const f = document.querySelector('[data-test=feedback]'); const d = f.querySelector('[data-test=fb-dogrusu]');
              return { kotu: f.classList.contains('bad'), baslik: f.innerText.split('\\n')[0], dogrusu: d ? d.innerText.trim() : '', seninki: !!f.querySelector('.fb-seninki'), iz: !!document.querySelector('[data-test=cevap-izi]') }; }""")
            check(r["kotu"] and bool(r["dogrusu"]) and not r["seninki"] and not r["iz"] and "(" not in r["dogrusu"], f"'Bilmiyorum': yanlış bandı, doğrusu gösterilir, 'Senin cevabın' yok ({r})")
            shot(pg, f"yd1-bilmiyorum-{SEMA}", full=False)
            pg.click("[data-test=next]"); bil = True
        else:
            coz(pg)
        pg.wait_for_timeout(150)
        if pg.locator("[data-test=kisayol-sonuc]").count(): break
    pg.wait_for_selector("[data-test=kisayol-sonuc]", timeout=15000)
    dogru, pay = int(pg.get_attribute("[data-test=kisayol-sonuc]", "data-dogru")), int(pg.get_attribute("[data-test=kisayol-sonuc]", "data-pay"))
    check(bil and pay == toplam and dogru == toplam - 1, f"'Bilmiyorum' yanlış sayıldı, payda değişmedi ({dogru}/{pay}, madde {toplam})")

def main():
    serve(PORT)
    base = f"http://127.0.0.1:{PORT}/"
    gorulen = set()
    with sync_playwright() as p:
        b, ctx = launch(p, color_scheme=SEMA); ctx.add_init_script(MIKROFON); pg = new_page(ctx)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        print("1) G-13 sekme ekranlarında alt boşluk")
        for h in ["#/today", "#/yol", "#/koy", "#/ben", "#/ben/ayarlar"]:
            pg.goto(base + h); pg.wait_for_timeout(1200)
            r = pg.evaluate(ALT_JS)
            check(r is not None and not r["kotu"], f"{h}: en alta kaydırınca hiçbir metin sekme çubuğunun altında değil ({(r or {}).get('kotu', [])[:3]})")
            if h == "#/ben": shot(pg, f"yd1-ben-alt-{SEMA}", full=False)
            if h in ("#/ben", "#/ben/ayarlar"):
                # PM #351 bakışı md. 4: öğrenci metninde "→" yok; raf satırı "Fotoğraf rafı bağlı değil. Bağla"
                ok = pg.evaluate("() => [...document.querySelectorAll('.app *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.includes('→'))).map((e) => e.textContent.trim().slice(0, 40))")
                check(not ok, f"{h}: ekranda '→' yok ({ok[:3]})")
                if h == "#/ben" and pg.locator("[data-test=raf-bagla]").count():
                    t = pg.inner_text("[data-test=raf-bagla]").strip()
                    check(t == "Fotoğraf rafı bağlı değil. Bağla", f"raf satırı 'Fotoğraf rafı bağlı değil. Bağla' ({t!r})")
        print("2) G-7 Kaynaklar yalnız Ayarlar'da")
        pg.goto(base + "#/ben/ayarlar"); pg.wait_for_selector("[data-test=kaynaklar]")
        check(pg.locator("[data-test=kaynaklar]").count() == 1, "Ayarlar'da 'Kaynaklar' bölümü var")
        for GUN in GUNLER:
            if BEKLENEN <= gorulen and any(x.startswith("drill-") for x in gorulen): break
            print(f"3) akış {GUN}. gün")
            pg.goto(base + f"#/akis/{GUN}"); pg.wait_for_selector("[data-test=akis]", timeout=20000)
            for n in range(260):
                if pg.locator("[data-test=akis-bitti], [data-test=akis-bugune]").count(): break
                if pg.locator("[data-test=halka-sonu-devam]").count():
                    check(pg.inner_text("[data-test=halka-sonu-devam]").strip() == "Devam", "G-6 halka sonunda düğme 'Devam'"); gorulen.add("halka-sonu")
                    pg.click("[data-test=halka-sonu-devam]"); pg.wait_for_timeout(250); continue
                if not pg.locator("[data-test=akis]").count(): pg.wait_for_timeout(300); continue
                metin = pg.inner_text("[data-test=akis]")
                if re.search(r"Devam et(?!mek)", metin): check(False, f"G-6 ekranda 'Devam et' ({metin[:60]!r})")
                if pg.locator("[data-test=akis-durak-gec]").count(): pg.click("[data-test=akis-durak-gec]"); pg.wait_for_timeout(250); continue
                if pg.locator("[data-test=tanit-cumle]").count() and "tanit" not in gorulen:
                    hy = pg.evaluate("() => { const e = document.querySelector('[data-test=tanit-cumle]'); const s = getComputedStyle(e); return s.hyphens || s.webkitHyphens; }")
                    check(hy == "none", f"Y4-1 yeni kelime cümlesi tireyle bölünmez (hyphens: {hy})"); gorulen.add("tanit")
                # Y4-3: mikrofondan yazmaya geçince mikrofon geri gelir
                if pg.locator("[data-test=akis-yazarak]").count():
                    pg.click("[data-test=akis-yazarak]"); pg.wait_for_timeout(150)
                    if "mik" not in gorulen:
                        check(pg.locator("[data-test=answer]").count() == 1 and pg.locator(".actionbar [data-test=mic]").count() == 1, "Y4-3 'Yazarak cevapla'dan sonra yazı kutusunun yanında mikrofon")
                        shot(pg, f"yd1-mik-vazgec-{SEMA}", full=False); gorulen.add("mik")
                if pg.locator("[data-test=akis-bosluk] [data-test=answer]").count():
                    uretim_yerlesim(pg, "akış boşluk"); cev = pg.get_attribute("[data-test=akis-bosluk]", "data-cevap") or ""
                    if "bosluk" not in gorulen: shot(pg, f"yd1-bosluk-once-{SEMA}", full=False)
                    pg.fill("[data-test=answer]", cev); pg.click("[data-test=submit]"); pg.wait_for_selector("[data-test=akis-sonuc]")
                    if "bosluk" not in gorulen:
                        bt = bant(pg)
                        check(pg.get_attribute("[data-test=akis-sonuc]", "data-dogru") == "1" and bool(bt["de"]) and bt["de"][-1] in ".?!" and bool(bt["tr"]), f"G-1 boşluk doğru bandı tam cümle + Türkçesi ({bt})")
                        check(pg.locator("[data-test=cevap-izi]").count() == 1, "G-3 boşlukta yazılan cevap ekranda kalır")
                        shot(pg, f"yd1-bosluk-dogru-{SEMA}", full=False); ust_sabit(pg, "boşluk"); gorulen.add("bosluk")
                    pg.click("[data-test=akis-devam]"); pg.wait_for_timeout(250); continue
                if pg.locator("[data-test=akis-tr-de] [data-test=answer], [data-test=akis-dikte] [data-test=answer], [data-test=akis-soyle] [data-test=answer]").count():
                    uretim_yerlesim(pg, "akış üretim"); gorulen.add("uretim")
                    sec = pg.locator("[data-test=akis-tr-de], [data-test=akis-dikte], [data-test=akis-soyle]").first
                    pg.fill("[data-test=answer]", sec.get_attribute("data-cevap") or "x"); pg.click("[data-test=submit]"); pg.wait_for_selector("[data-test=akis-sonuc]")
                    pg.click("[data-test=akis-devam]"); pg.wait_for_timeout(250); continue
                if pg.locator("[data-test=drill-order]").count():
                    cev = pg.get_attribute("[data-test=drill-order]", "data-cevap") or ""
                    for w in [re.sub(r"[.,!?;:„“\"]", "", x) for x in cev.split()]:
                        if w and pg.locator(f"[data-test=drill-order] .wchip[data-chip='{w}']:not([disabled])").count(): pg.locator(f"[data-test=drill-order] .wchip[data-chip='{w}']:not([disabled])").first.click()
                    while pg.locator("[data-test=drill-order] .wchip[data-chip]:not([disabled])").count(): pg.locator("[data-test=drill-order] .wchip[data-chip]:not([disabled])").first.click()
                    check(pg.locator("[data-test=drill-order] .actionbar [data-test=submit]").count() == 1 and pg.locator("[data-test=drill-bilmiyorum]").count() == 1, "G-10 sıraya koy: 'Kontrol et' ve 'Bilmiyorum' eylem çubuğunda")
                    pg.click("[data-test=drill-order] [data-test=submit]"); pg.wait_for_selector("[data-test=next]")
                    bt = bant(pg)
                    # içerikteki biçimin aynısı (içerikte son noktalama varsa bantta da var; "von Montag bis Freitag" gibi öbekte yok)
                    check(bool(bt["de"]) and bt["de"] == cev and (bt["de"][-1] in ".?!" or cev[-1] not in ".?!"), f"G-2 sıraya koy bandı içerikteki cümle, son noktalamalı ({bt['de']!r} = {cev!r})")
                    check(pg.locator("[data-test=order-cumle] .wchip").count() > 0, "G-3 sıraya koy: dizilen taşlar ekranda kalır")
                    if "order" not in gorulen: shot(pg, f"yd1-siraya-koy-dogru-{SEMA}", full=False); gorulen.add("order")
                    pg.click("[data-test=next]"); pg.wait_for_timeout(250); continue
                if pg.locator("[data-test^=drill-] .actionbar [data-test=answer]").count():
                    k = pg.locator("[data-test^=drill-][data-cevap]").first
                    uretim_yerlesim(pg, f"ders maddesi {k.get_attribute('data-test')}")
                    pg.fill("[data-test=answer]", k.get_attribute("data-cevap") or "x"); pg.click("[data-test=submit]"); pg.wait_for_selector("[data-test=next]")
                    check(pg.locator("[data-test=cevap-izi]").count() == 1, f"G-3 {k.get_attribute('data-test')}: yazılan cevap ekranda kalır")
                    bt = bant(pg)
                    kc = (k.get_attribute("data-cevap") or "").strip()
                    if k.get_attribute("data-test") == "drill-gap":
                        check(not re.search(r"\([^()]*\)\s*$", bt["de"] or "") and "___" not in (bt["de"] or ""), f"P2-1 boşluk bandında ipucu parantezi ve boş yer yok ({bt['de']!r})")
                        if "drill-gap" not in gorulen: shot(pg, f"yd1-drill-bosluk-bant-{SEMA}", full=False)
                    if pg.locator("[data-test=feedback].ok").count(): check(bool(bt["de"]) and (bt["de"][-1] in ".?!" or bt["de"] == kc or (k.get_attribute("data-test") == "drill-gap" and kc in bt["de"])), f"G-2 doğru bandı içerikteki biçim (son noktalama içerikte varsa bantta da) ({bt}, içerik {kc!r})")
                    gorulen.add(k.get_attribute("data-test"))
                    pg.click("[data-test=next]"); pg.wait_for_timeout(250); continue
                if pg.locator("[data-test=gq-listen_meaning] button.opt:not([data-right])").count() and "dinle" not in gorulen:
                    pg.locator("[data-test=gq-listen_meaning] button.opt:not([data-right])").first.click(); pg.wait_for_selector("[data-test=next]")
                    ust_sabit(pg, "Dinle: ne demek? yanlış"); shot(pg, f"yd1-dinle-yanlis-{SEMA}", full=False); gorulen.add("dinle")
                    pg.click("[data-test=next]"); pg.wait_for_timeout(250); continue
                if pg.locator("[data-test=gq-tr_de] [data-test=answer], [data-test=gq-gap] [data-test=answer]").count():
                    uretim_yerlesim(pg, "Bahçe üretim sorusu"); gorulen.add("gq-uretim")
                    pg.fill("[data-test=answer]", "xyz"); pg.click("[data-test=submit]"); pg.wait_for_selector("[data-test=next]"); pg.click("[data-test=next]"); pg.wait_for_timeout(250); continue
                if pg.locator("[data-test=akis-tablo-t], [data-test=akis-tablo-kart]").count() and "tablo" not in gorulen:
                    no_overflow(pg, "G-11 dil noktası tablosu"); shot(pg, f"yd1-tablo-{SEMA}", full=False); gorulen.add("tablo")
                # öbür adımlar: v2_akis sürücüsüyle
                from v2_akis import adim_gec
                if adim_gec(pg) is None and not pg.locator("[data-test=akis-bitti], [data-test=akis-bugune]").count():
                    b2 = pg.locator(".actionbar .btn.primary:not([disabled]), [data-test=next], [data-test=akis-devam]").first
                    if b2.count(): b2.click(); pg.wait_for_timeout(250)
                    else: break
        print("   görülen:", sorted(gorulen))
        eksik = sorted(BEKLENEN - gorulen) + ([] if any(x.startswith("drill-") for x in gorulen) else ["drill-*"])
        check(not eksik, f"P2-6: beklenen bütün geri bildirim türleri görüldü (eksik {eksik}; görülen {sorted(gorulen)})")
        print("4) P2-7 'Bilmiyorum' hafta testinde: yanlış sayılır, doğrusu gösterilir, payda değişmez")
        bilmiyorum_hafta(pg, base)
        b.close()
    finish()

if __name__ == "__main__":
    main()
