"""
PM "Bu haftayı biliyorum" kısa yolu: Bugün/Yol'da bitmemiş hafta için "sınavla geç" bağlantısı → o haftanın kapı sınavı hemen açılır;
eşiği (policy.hafta_testi.gecme_orani) geçerse haftanın günleri sınavla geçilmiş sayılır; geçemezse ceza yok; günde en çok 2 deneme.
  python3 tests/e2e/v2_hafta_bil.py [--browser webkit] [--device "iPhone 15"]
"""
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg
from v2_yol_hafta import coz, yanlis

PORT = 4259

def sinav(pg, dogru):
    pg.wait_for_selector("[data-test=hafta-testi]", timeout=15000)
    n = 0
    while pg.locator("[data-test=hafta-testi]").count() and n < 40:
        (coz if dogru else yanlis)(pg); n += 1
        pg.wait_for_timeout(150)
        if pg.locator("[data-test=kisayol-sonuc]").count(): break
    pg.wait_for_selector("[data-test=kisayol-sonuc]", timeout=15000)
    return pg.get_attribute("[data-test=kisayol-sonuc]", "data-gecti")

META = """async (on) => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
  const r = await new Promise((ok) => { const t = d.transaction('meta').objectStore('meta').getAll(); t.onsuccess = () => ok(t.result); });
  d.close(); return Object.fromEntries(r.filter((x) => on.some((o) => String(x.key).startsWith(o))).map((x) => [x.key, x.value])); }"""
# "ceza yok" kanıtı: gün ilerlemesi, XP/seri ve gerçek hafta sonu testi kaydı
ILERLEME = ["m1:gun:", "m1:hafta", "xp", "m1:sinavla:"]

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        b, ctx = launch(p, color_scheme=arg("--scheme") or "light"); pg = new_page(ctx); shots = arg("--shots")
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        # PM-205 md. 5: bağlantı Bugün'de değil, Yol'da etkin hafta kartının altında (kısa yolun kendisi aynı)
        pg.wait_for_selector("[data-test=yol] [data-test=gun-1]", timeout=10000)
        check(pg.locator("[data-test=kisayol-simdi]").count() == 0, "Bugün'de kısa yol bağlantısı yok (Yol'da)")
        pg.click("[data-tab=yol]"); pg.wait_for_selector("[data-test=hafta-1] [data-test=kisayol-simdi]", timeout=10000)
        check(pg.get_attribute("[data-test=hafta-1] [data-test=kisayol-simdi] a", "href") == "#/hafta/1/bil", "Yol'da etkin 1. hafta kartının altında kısa yol bağlantısı")
        if shots: pg.evaluate("document.querySelector('[data-test=kisayol-simdi]').scrollIntoView({ block: 'center' })"); shot(pg, f"kisayol-bugun-{arg('--scheme') or 'light'}", full=False)
        pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=today]")
        once = pg.evaluate(META, ILERLEME)
        # hata yolu: sınav içeriği yüklenemezse açık hata + "Tekrar dene"; hak yenmez
        bozuk = {"on": True}
        pg.route("**/hafta/hafta-01*.json", lambda r: r.fulfill(status=500, body="x") if bozuk["on"] else r.continue_())
        pg.goto(base + "#/hafta/1/bil"); pg.wait_for_selector("[role=alert]", timeout=15000)
        check("Tekrar dene" in pg.inner_text("[role=alert]"), "sınav yüklenemeyince açık hata ve 'Tekrar dene'")
        bozuk["on"] = False; pg.click("[role=alert] button"); pg.wait_for_selector("[data-test=hafta-testi][data-kisayol='1']", timeout=15000)
        check(not pg.evaluate(META, ["kisayol:hafta:"]), "hata ve 'Tekrar dene' hak yemedi")
        pg.unroute("**/hafta/hafta-01*.json")
        # deneme ekran açılınca sayılmaz: aç, yeniden yükle, çık → hak yenmedi
        pg.goto(base + "#/hafta/1/bil"); pg.wait_for_selector("[data-test=hafta-testi][data-kisayol='1']"); pg.reload(); pg.wait_for_selector("[data-test=hafta-testi]")
        check(not pg.evaluate(META, ["kisayol:hafta:"]), "deneme ekran açılınca/yeniden yüklenince sayılmadı")
        # ilk cevaptan sonra çıkış: deneme kullanılmış, kaldığı maddeden sürer
        yanlis(pg); pg.wait_for_function("() => document.querySelector('[data-test=hafta-testi]')?.dataset.q === '1'", timeout=15000)
        pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=today]"); pg.goto(base + "#/hafta/1/bil"); pg.wait_for_selector("[data-test=hafta-testi]")
        sayac = pg.evaluate(META, ["kisayol:hafta:"]).get("kisayol:hafta:1", {}).get("n")
        check(pg.get_attribute("[data-test=hafta-testi]", "data-q") == "1" and sayac == 1, f"ilk cevaptan sonra çıkış: deneme sayıldı ({sayac}), kaldığı maddeden sürdü")
        # iki başarısız deneme: ceza yok
        check(sinav(pg, False) == "0", "1. deneme (yanlış cevaplarla): geçilmedi, ceza yok")
        t = pg.inner_text("[data-test=kisayol-sonuc]")
        check("Bu hafta henüz tam değil" in t and pg.locator("[data-test=kisayol-sayi]").count() == 1 and "1 deneme hakkın" in pg.inner_text("[data-test=kisayol-kalan]")
              and pg.inner_text("[data-test=kisayol-bugun]").strip() == "Kaldığın günden devam et", f"başarısız ekran: başlık, doğru sayısı, kalan hak, 'Kaldığın günden devam et' ({t[:80]!r})")
        if shots: shot(pg, f"kisayol-gecemedi-{arg('--scheme') or 'light'}", full=False)
        pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=today]"); pg.goto(base + "#/hafta/1/bil")
        check(sinav(pg, False) == "0", "2. deneme (yanlış cevaplarla): geçilmedi, ceza yok")
        sonra = pg.evaluate(META, ILERLEME)
        check(sonra == once, f"başarısız denemelerde gün ilerlemesi, XP/seri ve gerçek hafta sonu testi kaydı değişmedi ({sorted(sonra)[:4]})")
        pg.goto(base + "#/yol"); pg.wait_for_selector("[data-test=yol]", timeout=20000)
        check("Hafta sonu ·" not in pg.inner_text("[data-test=yol]"), "Yol başlanmamış haftada hafta sonu puanı göstermiyor")
        pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=today]"); pg.goto(base + "#/hafta/1/bil"); pg.wait_for_timeout(800)
        check("Bugünlük deneme hakkın doldu" in pg.inner_text("body"), "günde en çok 2 deneme: 3. denemede hak yok")
        # ertesi gün: sayaç sıfırlanır (sayaç kaydı dünkü tarihe çekilir)
        pg.evaluate("""async () => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
          await new Promise((ok) => { const t = d.transaction('meta', 'readwrite'); t.objectStore('meta').put({ key: 'kisayol:hafta:1', value: { gun: '2000-01-01', n: 2 } }); t.oncomplete = ok; }); d.close(); }""")
        pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=today]"); pg.goto(base + "#/hafta/1/bil")
        check(sinav(pg, True) == "1", "doğru cevaplarla eşik geçildi: hafta sınavla geçildi")
        check(pg.inner_text("[data-test=kisayol-bugun]").strip() == "8. güne başla" and pg.get_attribute("[data-test=kisayol-bugun]", "href") == "#/today"
              and pg.locator("[data-test=kisayol-yol]").count() == 1 and pg.locator("[data-test=kutlama]").count() == 1,
              "geçti ekranı: kutlama, birincil '8. güne başla' (Bugün), ikincil 'Yol'a bak'")
        if shots: shot(pg, f"kisayol-gecti-{arg('--scheme') or 'light'}", full=False)
        g = pg.evaluate(META, ILERLEME)
        check(any(k.startswith("m1:sinavla:") for k in g) and not any(k.startswith("m1:gun:") or k.startswith("m1:hafta") for k in g) and g.get("xp") == once.get("xp"),
              f"günler 'sınavla geçildi' yazıldı; gerçek bitiş, hafta testi kaydı ve XP yazılmadı ({sorted(g)[:4]})")
        pg.click("[data-test=kisayol-bugun]"); pg.wait_for_selector("[data-tab=today]")
        pg.goto(base + "#/yol"); pg.reload(); pg.wait_for_selector("[data-test=yol]", timeout=20000)
        d1 = pg.get_attribute("[data-test=hafta-1]", "data-durum") if pg.locator("[data-test=hafta-1]").count() else None
        s1 = pg.get_attribute("[data-test=hafta-1]", "data-sinavla") if d1 else None
        check(d1 == "bitti" and s1 == "1" and pg.locator("[data-test=sinavla-1]").count() == 1, f"Yol'da 1. hafta geçilmiş ama ayrı işaretle: sınavla geçildi ({d1}, {s1})")
        check(pg.locator("[data-test=hafta-testi-hazir]").count() == 0, "sınavla geçilen haftada 'Hafta sonu testi hazır' çıkmıyor (gerçek bitişte çıkar)")
        pg.click("[data-test=hafta-1] .hafta-satir-btn"); pg.wait_for_selector("[data-test=hafta-1-gunler]")
        liste = pg.inner_text("[data-test=hafta-1-gunler]")
        check(pg.get_attribute("[data-test=hafta-1-gunler] [data-test=gun-1]", "data-durum") == "sinavla" and "sınavla" not in liste.lower() and "SINAVLA" not in liste
              and pg.locator("[data-test=hafta-1-gunler] .sinavla-isaret").count() == 7 and pg.locator("[data-test=hafta-1-gunler] .rehber-ikon").count() == 7
              and pg.locator("[data-test=hafta-1-gunler] .btn, [data-test=hafta-1-gunler] .rehber-btn").count() == 0,
              "gün satırı: solda işaret, satırın tamamı dokunulur, Rehber küçük simge (7 satırda 14 düğme yok)")
        check(pg.get_attribute("[data-test=gir-2]", "href") == "#/akis/2", "satıra dokununca güne girilir")
        if shots: shot(pg, f"kisayol-yol-{arg('--scheme') or 'light'}", full=False)

        # T2: yazılmış ama uygulanmamış geçiş kaybolmaz (bir sonraki açılışta tamamlanır); T1: paketin geri kalanı sınavla geçilince
        # Bugün "Bu paketi sınavla bitirdin" der, kısa yol bağlantısı yeniden çıkmaz
        pg.evaluate("""async () => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
          await new Promise((ok) => { const t = d.transaction('meta', 'readwrite'); const s = t.objectStore('meta');
            for (let h = 2; h <= 10; h++) s.put({ key: 'kisayol:sonuc:' + h, value: { dogru: 9, toplam: 10, gecti: true, zayif: [], uygulandi: false, at: 'x' } });
            t.oncomplete = ok; }); d.close(); }""")
        pg.goto(base + "#/today"); pg.reload(); pg.wait_for_selector("[data-test=hafta-bitti]", timeout=30000)
        k = pg.evaluate(META, ["m1:sinavla:", "kisayol:sonuc:"])
        check("m1:sinavla:8" in k and "m1:sinavla:64" in k and all(v.get("uygulandi") for kk, v in k.items() if kk.startswith("kisayol:sonuc:")),
              "yarım kalan geçiş açılışta tamamlandı (geçiş kaybolmadı)")
        check("Bu paketi sınavla bitirdin" in pg.inner_text("[data-test=hafta-bitti]") and pg.locator("[data-test=kisayol-simdi]").count() == 0,
              "paket sınavla bitince Bugün özet gösteriyor, kısa yol bağlantısı yok")
        pg.goto(base + "#/yol"); pg.wait_for_selector("[data-test=yol]", timeout=20000)
        check(pg.locator("[data-test=kisayol-simdi]").count() == 0 and pg.locator("[data-test^=kisayol-]").count() == 0, "paket sınavla bitince Yol'da da kısa yol bağlantısı yok")
        pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=hafta-bitti]")
        if shots: shot(pg, f"kisayol-paket-{arg('--scheme') or 'light'}", full=False)
        b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
