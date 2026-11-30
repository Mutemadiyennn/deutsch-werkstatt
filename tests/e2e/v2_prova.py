"""
#58 A7 konuşma provası (yapay zekâsız) — 1. günün provası:
  hazırlık atlanamaz (bütün cümleler dinlenmeden "Provaya başla" kapalı) → dallanan konuşma: tanınmayan cevapta
  "Yazdığın: …" + "Tekrar yaz" + "Benimki de doğru"; uygun cevapta karşı taraf sonraki dala geçer → sonda Türkçe
  geri bildirim (1 iyi şey, en fazla 3 düzeltme) → Bugün/yol bu adımı yeniden önermez
  Prova esnekliği (PM kararı, #12 7258436510): senaryo dışı cevapta yapay zekâ "doğru ve uygun" → karakter tek cümleyle
  yönlendirir (izinsiz kelimeli cümle → "Das geht leider nicht."), düğüm yeniden sorulur; YZ "yanlış" → doğrusu;
  YZ yok / yanıt yok → nötr, kanıt yazılmaz, "Devam et" ile ilerlenir.
  PM kalıcı kararı (#346 4. tur): YZ "aynı anlam" dese de kanıt yazılmaz (kanıt sayısı artmaz), konuşma ilerler, "Bunu da
  söyleyebilirsin." notu çıkar, cevap cihazdaki aday günlüğüne düşer (Tanılama'da 1 kayıt).
  python3 tests/e2e/v2_prova.py [--browser webkit] [--device "iPhone 15"] [--shots /tmp/shots]
"""
from playwright.sync_api import sync_playwright
import json, time
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg, no_overflow, default_ai, API_CALLS

# yapay zekâ taklidi: equiv_check prova kipinde ne döneceği teste göre değişir
YZ = {"kip": "varsayilan"}
def yz(task, v):
    if task == "equiv_check" and v.get("mode") == "prova":
        k = YZ["kip"]
        sz = v.get("situation_de", "")
        if k == "izinsiz": return 200, {"ok": True, "match": None, "reason_tr": "Doğru.", "redirect_de": f"Wir telefonieren übermorgen. {sz}"}
        if k == "izinli": return 200, {"ok": True, "match": None, "reason_tr": "Doğru.", "redirect_de": f"Hallo. {sz}"}
        if k == "esdeger": return 200, {"ok": True, "match": 0, "reason_tr": "Doğru."}
        if k == "kopuk": return "abort", {}
        if k == "yanitsiz": return "hang", {}
    return default_ai(task, v)

PORT = 4198

def walk(pg):
    """Hazırlıkta bütün cümleleri dinler, provayı uygun cevaplarla sonuna kadar götürür; cevap sayısını döner"""
    pg.wait_for_selector("[data-test=prova-hazirlik]")
    for i in range(pg.locator("[data-test=hazirlik-dinle]").count()):
        pg.locator("[data-test=hazirlik-dinle]").nth(i).click()
    pg.wait_for_function("() => !document.querySelector('[data-test=prova-basla]').disabled", timeout=60_000)
    pg.click("[data-test=prova-basla]"); pg.wait_for_selector("[data-test=prova-konusma]")
    return converse(pg)

def converse(pg):
    tur = 0
    while not pg.locator("[data-test=prova-rapor]").count() and tur < 20:
        if pg.locator("[data-test=prova-bitir]").count():
            pg.click("[data-test=prova-bitir]"); break
        pg.wait_for_selector("[data-test=answer]")
        cevap = (pg.locator("[data-test=beklenen]").text_content() or "").replace("{name}", "Ayşe").replace("(adın)", "Ayşe")
        once = pg.locator("[data-test=prova-chat] [data-kim]").count()
        pg.fill("[data-test=answer]", cevap); pg.click("[data-test=submit]")
        pg.wait_for_selector("[data-test=feedback]")
        pg.click("[data-test=next]" if pg.locator("[data-test=next]").count() else "[data-test=dogru-soyledim]")
        pg.wait_for_function("(n) => document.querySelectorAll('[data-test=prova-chat] [data-kim]').length > n || document.querySelector('[data-test=prova-rapor]')", arg=once)
        tur += 1
    pg.wait_for_selector("[data-test=prova-rapor]")
    return tur

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    shots = arg("--shots")
    with sync_playwright() as p:
        b, ctx = launch(p, color_scheme=arg("--scheme") or "light"); pg = new_page(ctx, yz)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        pg.goto(base + "#/prova/1"); pg.wait_for_selector("[data-test=prova-hazirlik]")
        n = pg.locator("[data-test=hazirlik-cumle]").count()
        check(n >= 2, f"hazırlık: provada gereken {n} cümle")
        check(pg.is_disabled("[data-test=prova-basla]"), "hazırlık atlanamaz: cümleler dinlenmeden 'Provaya başla' kapalı")
        if shots: shot(pg, "p01-hazirlik", full=False)
        for i in range(n):
            pg.locator("[data-test=hazirlik-dinle]").nth(i).click()
        pg.wait_for_function("() => !document.querySelector('[data-test=prova-basla]').disabled", timeout=60_000)
        check(True, "bütün cümleler dinlenince prova açıldı")
        pg.click("[data-test=prova-basla]"); pg.wait_for_selector("[data-test=prova-konusma]")
        # balon sayılır (balondaki konuşan adı da data-kim taşır)
        karsi = lambda: pg.locator("[data-test=prova-chat] .bubble[data-kim=karsi]").count()
        sen = lambda: pg.locator("[data-test=prova-chat] .bubble[data-kim=sen]").count()
        pg.wait_for_selector("[data-test=prova-chat] .bubble[data-kim=karsi]")
        check(karsi() == 1, "karşı taraf ilk sözü söyledi")
        ilk = pg.locator("[data-test=prova-chat] .bubble[data-kim=karsi]").first.inner_text()

        def gonder(a):
            pg.fill("[data-test=answer]", a); pg.click("[data-test=submit]")
            pg.wait_for_selector("[data-test=feedback]")
            pg.wait_for_function("() => !document.querySelector('[data-test=denetleniyor]')", timeout=20_000)
            return pg.inner_text("[data-test=feedback]")

        # (ii) Almancası doğru, niyet farklı; YZ'nin tepkisinde öğretilmemiş kelime → güvenli yol: Türkçe not + karakter kendi sözünü yeniden
        YZ["kip"] = "izinsiz"; API_CALLS.clear()
        fb = gonder("Ich möchte einen Termin, bitte.")
        check("Cümlen doğru. Burada senaryo başka bir şey bekliyor." in fb, f"senaryo dışı doğru cevap 'yanlış' sayılmadı ({fb[:70]!r})")
        istek = [json.loads(c["body"] or "{}") for c in API_CALLS if c["url"].endswith("/v1/ai/run")]
        check(any(r.get("vars", {}).get("mode") == "prova" and r["vars"].get("situation_de") for r in istek), "yapay zekâya prova kipinde, karşı tarafın sözüyle soruldu")
        pg.click("[data-test=next]")
        balon = pg.locator("[data-test=prova-chat] .bubble[data-kim=karsi]")
        metinler = lambda: [balon.nth(i).inner_text() for i in range(karsi())]
        check(karsi() == 2 and balon.nth(1).inner_text() == ilk and "leider" not in " ".join(metinler()),
              f"izinsiz tepki kullanılmadı, sabit kalıp yok: karakter kendi sözünü yeniden söyledi ({metinler()!r})")
        check(sen() == 1, "öğrencinin kendi cümlesi balonda")
        if shots: pg.wait_for_timeout(3500); shot(pg, "p02a-yonlendirme", full=False)

        # (ii) izinli tepki + düğümün sözü olduğu gibi söylenir (başka cümle: YZ yanıtı cevaba göre önbellekte)
        YZ["kip"] = "izinli"
        gonder("Ich brauche einen Termin, bitte."); pg.click("[data-test=next]")
        check(karsi() == 3 and balon.nth(2).inner_text().split("\n")[-1].startswith("Hallo.") and ilk.split("\n")[-1] in balon.nth(2).inner_text(),
              f"izinli tepki + kendi sözü tek balonda ({metinler()[-1:]!r})")

        # P1-3: aynı düğümde üçüncü yönlendirme yok: ipucu + "Doğrusunu söyleyip geç"
        fb = gonder("Ich rufe wegen eines Termins an.")
        check(pg.locator("[data-test=yon-ipucu]").count() == 1 and pg.locator("[data-test=dogrusuyla-gec]").count() == 1 and pg.locator("[data-test=next]").count() == 0,
              f"2 yönlendirmeden sonra ipucu + 'Doğrusunu söyleyip geç' ({fb[:90]!r})")
        if shots: shot(pg, "p02c-yonlendirme-sinir", full=False)
        pg.click("[data-test=tekrar]")

        # P1-4: YZ "aynı anlam" dese de cihaz içi denetim tutmazsa nötr (Almanca değil): Ja dalına gidilmez, kanıt yok
        YZ["kip"] = "esdeger"
        fb = gonder("evet olur")
        check("Bunu denetleyemedim" in fb and pg.locator("[data-sapma=esdeger]").count() == 0, f"P1-4: YZ 'aynı anlam' dese de 'evet olur' nötr ({fb[:60]!r})")
        pg.click("[data-test=tekrar]")
        # (i) YZ "aynı anlam" + cihaz içi dal denetimi tuttu → konuşma ilerler, kısa olumlu not; kanıt YAZILMAZ (PM kalıcı kararı md. 1)
        kanit0 = int(pg.text_content("[data-test=kanit-sayisi]") or "-1")
        fb = gonder("Lena hier, servus.")
        check(pg.get_attribute("[data-test=next]", "data-sapma") == "esdeger" and "Bunu da söyleyebilirsin." in fb and "Senaryodaki cümle" in fb,
              f"aynı anlam: kısa olumlu not ({fb[:80]!r})")
        check(pg.locator("[data-test=feedback] [data-test=xp-ucus], [data-test=feedback] [data-test=ustuste]").count() == 0, "YZ onayında doğru sayacı/XP işlemiyor")
        pg.click("[data-test=next]")
        pg.wait_for_function("(n) => document.querySelectorAll('[data-test=prova-chat] .bubble[data-kim=karsi]').length > n", arg=3)
        check(balon.last.inner_text() != ilk, "aynı anlamda cevapla konuşma sonraki düğüme geçti")
        pg.wait_for_selector("[data-test=answer]")
        kanit1 = int(pg.text_content("[data-test=kanit-sayisi]") or "-1")
        check(kanit0 == 0 and kanit1 == kanit0, f"YZ 'aynı anlam' dese de kanıt sayısı artmadı ({kanit0} → {kanit1})")
        n2 = balon.last.inner_text()

        # (c) yapay zekâ ulaşılamıyor → nötr, kanıt yok; "Benimki de doğru" (D-097) ile ilerler
        YZ["kip"] = "kopuk"
        fb = gonder("Ich habe morgen leider keine Zeit.")
        check("Bunu denetleyemedim" in fb and "senaryoda beklenen" in fb, f"YZ yokken nötr hüküm ({fb[:70]!r})")
        check(pg.locator("[data-test=dogru-soyledim]").count() == 1, "nötrde 'Benimki de doğru' var (ilerlemeye izin, kanıt yok)")
        if shots: shot(pg, "p02b-notr", full=False)
        pg.click("[data-test=dogru-soyledim]")
        pg.wait_for_function("(t) => { const b = document.querySelectorAll('[data-test=prova-chat] .bubble[data-kim=karsi]'); return b[b.length - 1].innerText !== t; }", arg=n2)
        check(True, "nötr 'Benimki de doğru' konuşmayı sonraki düğüme götürdü")

        # (d) 12 sn kuralı: yanıt gelmezse nötr (istek beklenir, sayfa donmaz)
        YZ["kip"] = "yanitsiz"; t0 = time.time()
        fb = gonder("Ich komme morgen gern zu Ihnen.")
        check("Bunu denetleyemedim" in fb and time.time() - t0 < 14, f"yanıt gelmeyince en geç ~12 sn'de nötr ({time.time() - t0:.1f} sn)")
        pg.click("[data-test=tekrar]")
        YZ["kip"] = "varsayilan"

        # tanınmayan cevap: karar öğrencide değil, yeniden dene
        pg.fill("[data-test=answer]", "Katze Hund Baum"); pg.click("[data-test=submit]")
        pg.wait_for_selector("[data-test=feedback]")
        fb = pg.inner_text("[data-test=feedback]")
        pg.wait_for_function("() => !document.querySelector('[data-test=denetleniyor]')", timeout=20_000)
        fb = pg.inner_text("[data-test=feedback]")
        check("Yazdığın: Katze Hund Baum" in fb and "Doğrusu" in fb, f"YZ 'yanlış' dedi: ne yazdığın ve doğrusu ({fb[:70]!r})")
        check(pg.locator("[data-test=tekrar]").count() == 1 and pg.locator("[data-test=dogrusuyla-gec]").count() == 1, "'Tekrar yaz' ve 'Doğrusunu söyleyip geç' var")
        check(pg.locator("[data-test=dogru-soyledim]").count() == 0, "hiçbir seçeneğe yakın olmayan yazılı cevapta beyan düğmesi yok (inceleme #68 2. tur)")
        pg.click("[data-test=tekrar]")
        no_overflow(pg, "prova konuşma")
        if shots: shot(pg, "p02-konusma", full=False)

        # karşılaştırma: kabul listesiyle eşleşen cevap kanıt yazar (sayaç YZ onayında artmayıp burada artar)
        k0 = int(pg.text_content("[data-test=kanit-sayisi]") or "-1")
        gonder((pg.locator("[data-test=beklenen]").text_content() or "").replace("{name}", "Ayşe")); pg.click("[data-test=next]")
        pg.wait_for_function("(n) => Number(document.querySelector('[data-test=kanit-sayisi]')?.textContent) > n", arg=k0, timeout=10_000)
        check(int(pg.text_content("[data-test=kanit-sayisi]") or "-1") == k0 + 1, f"kabul listesiyle eşleşen cevap kanıt yazdı ({k0} → {k0 + 1})")

        tur = converse(pg) + 1
        pg.wait_for_selector("[data-test=prova-rapor]")
        check(tur >= 1, f"dallanan konuşma sonuna kadar gitti (esneklik adımlarından sonra {tur} cevap)")
        r = pg.inner_text("[data-test=prova-rapor]")
        check("İyi yaptığın" in r, "sonda Türkçe geri bildirim: 1 iyi şey")
        nd = pg.locator("[data-test=duzeltme]").count()
        check(1 <= nd <= 3, f"tanınmayan deneme düzeltmelerde; en fazla 3 düzeltme ({nd})")
        no_overflow(pg, "prova rapor")
        if shots: shot(pg, "p03-rapor", full=False)

        pg.goto(base + "#/yol"); pg.wait_for_selector("[data-test=yol]")
        check(pg.get_attribute("[data-test=gun-1] [data-test=adim][data-tur=prova]", "data-bitti") == "1", "yol: 1. günün Seans 4 provası bitti olarak kaydedildi")

        # PM kalıcı kararı md. 2: YZ onaylı cevap cihazdaki aday günlüğünde (Tanılama), ad yok
        pg.goto(base + "#/ben"); pg.wait_for_selector("[data-test=tanilama]")
        pg.click("[data-test=tanilama] summary")
        pg.wait_for_function("() => document.querySelector('[data-test=aday-sayi]')?.textContent === '1'", timeout=10_000)
        aday = pg.evaluate("""() => new Promise((ok) => { const r = indexedDB.open('dw2'); r.onsuccess = () => { try { const q = r.result.transaction('meta').objectStore('meta').get('prova:aday'); q.onsuccess = () => ok(q.result?.value ?? null); q.onerror = () => ok(null); } catch { ok(null); } }; r.onerror = () => ok(null); })""")
        check(pg.locator("[data-test=aday-indir]").count() == 1, "Tanılama: aday günlüğünde 1 kayıt, dışa aktarılabilir")
        if aday is not None:
            check(len(aday) == 1 and aday[0]["cevap"] == "lena hier servus" and aday[0]["n"] == 1 and "Ayşe" not in json.dumps(aday, ensure_ascii=False),
                  f"aday kaydı: düğüm + sade cevap + sayaç, ad yok ({aday!r})")
        b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
