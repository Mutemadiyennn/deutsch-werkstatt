"""
Şölen 2 / B11b (PM-065 madde 5–7) — günlük görevler, sandık, seri dondurma, yol sandığı, "geçen haftaki sen":
  - Bugün: kompakt görev şeridi; dokununca Görevler sayfası (3 görev, ilerleme çubuğu, görev başına kilitli sandık, "?" kuralı)
  - her görev bitince kendi sandığı → tam ekran tören; ilk iki +10 XP, günün son sandığı seri dondurma; yeniden açılmaz
  - Bahçe'de ipucusuz doğru cevap görev sayacını artırır (öğrenme eylemi)
  - dün boş, önceki gün dolu ve hak varsa: açılışta seri korunur ve öğrenciye söylenir
  - yol haritasında her 3 düğümde bir sandık (önceki adımlar bitmeden kilitli)
  - İlerlemem: "Geçen haftaki sen" tablosu (XP, dakika, yeni kelime)
python3 tests/e2e/v2_gorev.py [--browser webkit] [--device "iPhone 15 Pro Max"] [--shots DIR]
"""
import datetime as dt
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg, no_overflow, tanitim_gec, bekle_kosul, yol_gun_durumu, gun_haritasi

PORT = 4210
GIF = arg("--gif"); KARELER = []
def kare(pg, tema, n=4):
    """--gif: açık temada 10 sn'lik kayıt için n kare (250 ms arayla)"""
    if GIF and tema == "light":
        for _ in range(n): KARELER.append(pg.screenshot()); pg.wait_for_timeout(250)

META_YAZ = """async ([k, v]) => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
  await new Promise((ok, no) => { const t = d.transaction('meta', 'readwrite'); t.objectStore('meta').put({ key: k, value: v }); t.oncomplete = ok; t.onerror = no; }); d.close(); }"""
META_OKU = """async (k) => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
  const v = await new Promise((ok) => { const g = d.transaction('meta').objectStore('meta').get(k); g.onsuccess = () => ok(g.result && g.result.value); }); d.close(); return v ?? null; }"""

def main():
    shots = arg("--shots")
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        for tema in ("light", "dark"):
            b, ctx = launch(p, color_scheme=tema); pg = new_page(ctx)
            login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
            pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=gorev-seridi]")
            # dakika görevi olmayan ilk gün (sandık adımı her koşuda sınansın; dakika odak motorundan gelir)
            bugun = dt.date.today()
            for i in range(30):
                aday = (bugun + dt.timedelta(days=i)).isoformat()
                if "dk25" not in pg.evaluate("(g) => globalThis.__gunGorevleri(g)", aday): break
            if aday != bugun.isoformat():
                pg.clock.set_system_time(dt.datetime.fromisoformat(aday + "T10:00:00")); pg.reload(); pg.wait_for_selector("[data-test=gorev-seridi]")
            gun = pg.evaluate("() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }")
            ids = pg.evaluate("(g) => globalThis.__gunGorevleri(g)", gun)
            # Bugün: yalnızca kompakt şerit (PM 7015070303-A); tam liste ayrı sayfada
            check(pg.locator("[data-test=gorev]").count() == 0 and "0/3" in pg.inner_text("[data-test=gorev-seridi]"), f"[{tema}] Bugün: kompakt görev şeridi '0/3 görev' ({ids})")
            check(pg.locator("[data-test=xp-seri]:not(.sr-only)").count() == 0, f"[{tema}] Bugün'de görünür XP/seri tekrarı yok (durum çubuğu var)")
            if shots: shot(pg, f"g00-bugun-{tema}", full=False)
            if GIF and tema == "light": pg.locator("[data-test=gorev-seridi]").scroll_into_view_if_needed(); kare(pg, tema, 6)
            pg.click("[data-test=gorev-seridi]"); pg.wait_for_selector("[data-test=gorevler]")
            check(pg.locator("[data-test=gorev]").count() == 3 and pg.locator("[data-test=gorev] [role=progressbar]").count() == 3, f"[{tema}] Görevler sayfası: 3 görev, ilerleme çubuklu")
            check(pg.locator("[data-test=gorev-sandik][data-durum=kilitli]").count() == 3 and pg.locator("[data-test=sandik-ac]").count() == 0, f"[{tema}] her görevin kendi sandığı; görev bitmeden kilitli")
            check(pg.locator("[data-test=gorev-kural]").count() == 0, f"[{tema}] kural metni kapalı başlar (tek '?' düğmesi)")
            pg.click("[data-test=gorev-kural-ac]"); pg.wait_for_selector("[data-test=gorev-kural]")
            check("bir kez sayılır" in pg.inner_text("[data-test=gorev-kural]"), f"[{tema}] '?' kuralı açıyor (aynı kart günde bir kez)")
            pg.click("[data-test=gorev-kural-ac]")
            no_overflow(pg, f"[{tema}] Görevler")
            if shots: shot(pg, f"g01-gorevler-{tema}", full=False)
            kare(pg, tema, 6)
            # 1) Bahçe'de ipucusuz doğru → sayaç (öğrenme eylemi)
            pg.goto(base + "#/garden/1"); pg.wait_for_selector("[data-test=garden], [data-test=garden-empty]")
            for _ in range(12):
                if pg.locator("[data-test=garden-intro]").count(): tanitim_gec(pg); continue
                if pg.locator("button.opt[data-right]").count(): pg.locator("button.opt[data-right]").first.click(); pg.wait_for_selector("[data-test=next]"); break
                if pg.locator("[data-test=answer]").count(): pg.fill("[data-test=answer]", "xyz"); pg.click("[data-test=submit]")
                if pg.locator("[data-test=gq-own-check]").count(): pg.click("[data-test=own-unsure]")
                elif pg.locator("[data-test=next]").count(): pg.click("[data-test=next]")
                pg.wait_for_timeout(150)
            pg.click("[data-test=next]")
            ok = bekle_kosul(pg, f"async () => ((await ({META_OKU})('gorev:{gun}')) || {{ sayac: {{}} }}).sayac.bahceIpucusuz >= 1")
            check(ok, f"[{tema}] Bahçe'de ipucusuz doğru cevap görev sayacını artırdı")
            # 2) görevleri tamamla (sayaçlar + bugünkü XP; dakika görevi yoksa) → görev başına sandık + tören
            if "dk25" not in ids:
                # uygulamanın kendi sayaç yazımı (Bahçe sonrası) tohumu ezebilir: yazılan değer okununca kalıcı sayılır (CI yarışı, main 7c78751)
                tohum = {"bahceIpucusuz": 10, "tur90": 2, "ustuste5": 3, "dikteUsta": 3, "sesli": 3}
                for _ in range(6):
                    pg.evaluate(META_YAZ, [f"gorev:{gun}", {"sayac": tohum}]); pg.wait_for_timeout(300)
                    if ((pg.evaluate(META_OKU, f"gorev:{gun}") or {}).get("sayac") or {}).get("tur90") == 2: break
                check(((pg.evaluate(META_OKU, f"gorev:{gun}") or {}).get("sayac") or {}).get("tur90") == 2, f"[{tema}] görev sayacı tohumu kalıcı")
                x = pg.evaluate(META_OKU, "xp") or {"toplam": 0, "gunler": {}}
                x["gunler"][gun] = max(60, x["gunler"].get(gun, 0)); x["toplam"] = max(x["toplam"], 60)
                pg.evaluate(META_YAZ, ["xp", x])
                pg.goto(base + "#/ben/duzen"); pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=gorev-seridi].hazir")
                check("3/3" in pg.inner_text("[data-test=gorev-seridi]"), f"[{tema}] şerit: 3/3 görev, sandık bekliyor")
                pg.click("[data-test=gorev-seridi]"); pg.wait_for_selector("[data-test=sandik-ac]")
                check(pg.locator("[data-test=gorev][data-tamam='1']").count() == 3 and pg.locator("[data-test=sandik-ac]").count() == 3, f"[{tema}] üç görev tamam, üç sandık açılmaya hazır")
                # PM-186 K1 / A1: üst şerit yalnız Bugün kökünde; Görevler sayfasında puan kayıttan okunur
                once = (pg.evaluate(META_OKU, "xp") or {}).get("toplam", 0)
                oduller = []
                for k in range(3):
                    pg.locator("[data-test=sandik-ac]").first.click(); pg.wait_for_selector("[data-test=sandik-toreni] [data-test=sandik-odul]")
                    oduller.append(pg.inner_text("[data-test=sandik-odul]"))
                    if k == 0:
                        check(pg.get_attribute("[data-test=sandik-toreni]", "role") == "dialog", f"[{tema}] sandık açılışı tam ekran tören (dialog)")
                        if shots: shot(pg, f"g02-toren-{tema}", full=False)
                        kare(pg, tema, 8)
                    pg.click("[data-test=toren-devam]"); pg.wait_for_selector("[data-test=sandik-toreni]", state="detached")
                check(oduller[:2] == ["+10 XP", "+10 XP"] and "dondurma" in oduller[2], f"[{tema}] ilk iki sandık +10 XP, günün son sandığı seri dondurma ({oduller})")
                check(bekle_kosul(pg, f"async () => (((await ({META_OKU})('xp')) || {{}}).toplam || 0) >= {once + 20}"), f"[{tema}] puan arttı ({once} → ≥ {once + 20})")
                pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=durum-xp-sayi]")
                pg.wait_for_function(f"() => Number(document.querySelector('[data-test=durum-xp-sayi]')?.innerText) >= {once + 20}", timeout=5000)
                check(True, f"[{tema}] Bugün'ün üst şeridinde puan arttı")
                pg.goto(base + "#/gorevler"); pg.wait_for_selector("[data-test=sandik-ac], [data-test=gorev]")
                if shots: shot(pg, f"g03-sandiklar-acik-{tema}", full=False)
                kare(pg, tema, 6)
                pg.reload(); pg.wait_for_selector("[data-test=gorevler]"); pg.wait_for_selector("[data-test=gorev-sandik]")
                check(pg.locator("[data-test=sandik-ac]").count() == 0 and pg.locator("[data-test=gorev-sandik][data-durum=acik]").count() == 3, f"[{tema}] her sandık bir kez açılır (yeniden yüklemede açık, düğme yok)")
                check((pg.evaluate(META_OKU, "dondurma") or {}).get("hak") == 1, f"[{tema}] seri dondurma hakkı kaydedildi (1)")
            else:
                check(True, f"[{tema}] bugün dakika görevi var; sandık adımı atlandı (birim testinde)")
            # 3) seri dondurma: dün boş, önceki gün dolu, hak 1 → açılışta korunur
            d = dt.date.fromisoformat(gun)
            g2, g1 = (d - dt.timedelta(days=2)).isoformat(), (d - dt.timedelta(days=1)).isoformat()
            pg.evaluate(META_YAZ, ["xp", {"toplam": 40, "gunler": {(d - dt.timedelta(days=3)).isoformat(): 20, g2: 20}}])
            pg.evaluate(META_YAZ, ["dondurma", {"hak": 1}])
            # açılışta denetlenir (uygulama yeniden açılınca; Bugün'e girmek gerekmez — inceleme #108 P2)
            pg.goto(base + "#/today"); pg.reload(); pg.wait_for_selector("[data-test=gorev-seridi]")
            check(bekle_kosul(pg, f"async () => ((await ({META_OKU})('xp')) || {{}}).dondurulan?.includes('{g1}')"), f"[{tema}] dondurulan gün xp kaydında")
            pg.wait_for_function("() => document.querySelector('[data-test=durum-seri]').innerText.trim() === '2'", timeout=5000)
            check((pg.evaluate(META_OKU, "dondurma") or {}).get("hak") == 0, f"[{tema}] dün dondurularak seri korundu (2 gün), hak 0")
            # 4) yol sandığı
            gun_haritasi(pg, base, 1)
            n = pg.locator("[data-test=gun-1] [data-test=yol-sandik]").count()
            adim = pg.locator("[data-test=gun-1] [data-test=adim]").count()
            check(n == max(0, (adim - 1) // 3), f"[{tema}] yolda her 3 düğümde bir sandık ({n} sandık, {adim} adım)")
            if n: check(pg.get_attribute("[data-test=gun-1] [data-test=yol-sandik]", "data-durum") == "kilitli" and pg.locator("[data-test=gun-1] [data-test=yol-sandik] button").count() == 0, f"[{tema}] önceki adımlar bitmeden yol sandığı kilitli")
            # 5) geçen haftaki sen
            pg.goto(base + "#/ben/duzen"); pg.wait_for_selector("[data-test=gecen-hafta]")
            check(all(pg.locator(f"[data-test=hafta-{k}]").count() == 1 for k in ("xp", "dakika", "kelime")), f"[{tema}] İlerlemem: geçen haftaki sen (XP, dakika, yeni kelime)")
            check("Sıralama yok" in pg.inner_text("[data-test=gecen-hafta]"), f"[{tema}] lig yok; rakip geçen haftaki sen")
            no_overflow(pg, f"[{tema}] İlerlemem")
            if shots: pg.locator("[data-test=gecen-hafta]").scroll_into_view_if_needed(); shot(pg, f"g04-gecen-hafta-{tema}", full=False)
            b.close()
    srv.shutdown()
    if GIF and KARELER:
        import io, os
        from PIL import Image
        im = [Image.open(io.BytesIO(k)).convert("P", palette=Image.ADAPTIVE) for k in KARELER]
        w = 390; im = [x.resize((w, int(x.height * w / x.width))) for x in im]
        im[0].save(GIF, save_all=True, append_images=im[1:], duration=int(10000 / len(im)), loop=0, optimize=True)
        check(os.path.getsize(GIF) > 0, f"GIF yazıldı ({len(im)} kare, ~10 sn)")
    finish()

if __name__ == "__main__":
    main()
