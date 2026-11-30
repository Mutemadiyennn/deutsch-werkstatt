"""
AKIS AK-10 4a duman testi: `#/akis/2` (e2e paketinde 2. güne İÇ'in halka önerisi eklenir; 1. gün e2e'de fikstürle değişir).
  - plan kurulur ve `akis:2`de saklanır; ilk durak adımsız (ses) → geçiş adımı
  - ilk halka baştan sona: her adımda tam bir birincil düğme ya da etkileşim; yatay taşma yok; üst çubuk (X, elmaslar, "Neden bu?") taşmaz
  - yeni kelime: cümle, kart sözcüğü vurgulu; "Neden bu?" adımın nedenini açar
  - sayfa yeniden açılınca aynı adımdan sürer (AK-6); her adımın sonucu kayda ve kart kaydına (srs) yazılır
  - halkada yanlış (Bilmiyorum) kart, durağın sonunda bir kez daha gelir
python3 tests/e2e/v2_akis.py [--browser webkit] [--device "iPhone 15"] [--scheme dark] [--shots DIR] [--gun N]
  --gun 1 (bayrak PR'ı, PM 7059008858 md. 4): 1. günün gerçek içeriği; e2e paketi fikstürsüz derlenir
  (`npm run content:build && (cd web && npx vite build --mode e2e --outDir dist-e2e)`), çünkü fikstür 1. günün yerine geçer
"""
import os, re, sys
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg, no_overflow

PORT = 4243
MIKROFON = """(() => { navigator.mediaDevices = navigator.mediaDevices || {};
  navigator.mediaDevices.getUserMedia = async () => { const ac = new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(); const d = ac.createMediaStreamDestination(); o.connect(d); o.start(); return d.stream; };
  // __srBekle: sonuç yalnız durdurunca (gerçek tanıma gibi); __srDur: stop() sayısı (PM-137: tek dokunuş kaydı hemen durduruyordu)
  window.__srDur = 0;
  window.webkitSpeechRecognition = function () { const r = this; r.start = () => { if (!window.__srBekle) setTimeout(() => { r.onresult && r.onresult({ results: [[{ transcript: "Guten Tag" }]] }); r.onend && r.onend(); }, 80); };
    r.stop = () => { window.__srDur++; if (window.__srBekle) setTimeout(() => { r.onend && r.onend(); }, 50); }; };
  window.SpeechRecognition = window.webkitSpeechRecognition; })()"""
GUN = int(arg("--gun") or 2)
KAYIT = """async () => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
  const m = await new Promise((ok) => { const t = d.transaction('meta').objectStore('meta').get('akis:' + GUN_); t.onsuccess = () => ok(t.result && t.result.value); });
  const n = await new Promise((ok) => { const t = d.transaction('items').objectStore('items').count(); t.onsuccess = () => ok(t.result); });
  d.close(); return m ? { durak: m.durak, adim: m.adim, sonuc: m.sonuclar.length, geri: m.geri, ilkDurak: m.plan.duraklar[0].tur, halka: m.plan.duraklar.findIndex((x) => x.tur === 'halka'), items: n } : null; }"""

def ust_cubuk(pg, ne):
    r = pg.evaluate("""() => { const h = document.querySelector('[data-test=akis] header'); const n = document.querySelector('[data-test=akis-neden]').getBoundingClientRect();
      const e = document.querySelector('[data-test=akis] [role=progressbar]').getBoundingClientRect(); return { kes: e.right > n.left + 0.5, sag: Math.round(n.right), w: innerWidth }; }""")
    check(not r["kes"] and r["sag"] <= r["w"], f"{ne}: üst çubukta elmaslar 'Neden bu?' ile kesişmiyor ({r})")

SAHNE_AD: list = []

def adim_gec(pg, yanlis=False):
    """Şimdiki adımı geçer; yanlis=True ise 'Bilmiyorum' yolu (varsa). Dönen: adım türü"""
    tur = pg.get_attribute("[data-test=akis]", "data-tur")
    if pg.locator("[data-test=akis-durak-gec]").count(): pg.click("[data-test=akis-durak-gec]"); pg.wait_for_timeout(250); return tur
    if pg.locator("[data-test=sahne-metni-ac]").count() and not SAHNE_AD:
        # DENETİM-1 P1-2: sahne metninde konuşanın adı; ham kimlik (ch:…, ogrenci) yok
        pg.click("[data-test=sahne-metni-ac]"); m = pg.inner_text("[data-test=sahne-metin]"); SAHNE_AD.append(m)
        check("ch:" not in m and "ogrenci" not in m, f"sahne metninde ad var, ham kimlik yok ({m[:60]!r})")
    # mikrofonlu tarayıcıda (yerel Chromium: konuşma tanıma var) üretim adımı büyük mikrofonla açılır: yazarak yola geç
    if pg.locator("[data-test=akis-yazarak]").count(): pg.click("[data-test=akis-yazarak]"); pg.wait_for_timeout(100)
    if yanlis and pg.locator("[data-test=akis-bilmiyorum]").count():
        pg.click("[data-test=akis-bilmiyorum]"); pg.click("[data-test=akis-devam]")
    elif pg.locator("[data-test=akis-bilmiyorum]").count():
        pg.click("[data-test=akis-bilmiyorum]"); pg.click("[data-test=akis-devam]")
    elif pg.locator("[data-test=akis-devam]").count(): pg.click("[data-test=akis-devam]")
    elif pg.locator("[data-test=esles-goster]").count(): pg.click("[data-test=esles-goster]"); pg.click("[data-test=esles-devam]")
    elif pg.locator("[data-test=resim-bilmiyorum]").count(): pg.click("[data-test=resim-bilmiyorum]"); pg.click("[data-test=resim-devam]")
    elif pg.locator("button.opt[data-right]").count():
        pg.click("button.opt[data-right]" if not yanlis else "button.opt:not([data-right])"); pg.wait_for_timeout(150); pg.locator(".actionbar .btn.primary").first.click()
    elif pg.locator("[data-cevap] input").count():
        pg.fill("[data-cevap] input", pg.get_attribute("[data-cevap]", "data-cevap") or "x"); pg.locator(".actionbar .btn.primary").first.click(); pg.wait_for_timeout(250)
        if pg.locator(".actionbar .btn.primary").count(): pg.locator(".actionbar .btn.primary").first.click()
    elif pg.locator("[data-test=drill-order]").count():
        # ders maddesi yapbozu (DrillView): doğru dizilim e2e derlemesinde data-cevap'ta
        n = pg.locator("[data-test=drill-order] button[data-chip]").count()
        for k in range(n): pg.locator("[data-test=drill-order] button[data-chip]:not([disabled])").first.click()
        pg.click("[data-test=drill-order] [data-test=submit]"); pg.wait_for_selector("[data-test=next]", timeout=5000); pg.click("[data-test=next]")
    elif pg.locator("[data-test=answer]").count():
        # Bahçe soru bileşeni (TR→DE, boşluk): yanlış cevapla geçilir; kart halkada bir kez daha gelir
        pg.fill("[data-test=answer]", "xyz"); pg.click("[data-test=submit]"); pg.wait_for_selector("[data-test=next]", timeout=5000); pg.click("[data-test=next]")
    else:
        b = pg.locator(".actionbar .btn.primary").first
        if not (b.count() and b.is_enabled()): return None
        b.click()
    pg.wait_for_timeout(250)
    return tur

TABLO = []  # görülen tabloların dinleme düğmesi sayısı (G-11)
RESIM = []  # resimden seç görüldü mü
YUVA_TAS = []  # yapboz ekranları (taş sayısı)

def ekran_denetle(pg, kalip_ornek):
    """her akış ekranında: çıplak yer tutucu, iskelet, <3 şık, ilerleme türü, kalıp örneği sayısı, durak girişi (inceleme #186)"""
    metin = pg.inner_text("[data-test=akis]") if pg.locator("[data-test=akis]").count() else ""
    if pg.locator("[data-test=akis-tablo-t], [data-test=akis-tablo-kart]").count():
        # PM-199 G-11 (Y5-1): tablo hiçbir zaman yatay kesilmez — tablo ya da kartları görüş alanının içinde; genişlik > görüş alanı = kırmızı
        r = pg.evaluate("""() => { const t = document.querySelector('[data-test=akis-tablo-t], [data-test=akis-tablo-kart]'); const b = t.getBoundingClientRect();
          const hucre = [...t.querySelectorAll('td, th, [data-test=tablo-kart]')].some((x) => x.getBoundingClientRect().right > innerWidth - 8 + 0.5);
          return { sig: b.right <= innerWidth - 8 + 0.5 && b.left >= 8 - 0.5 && b.width <= innerWidth && !hucre && document.documentElement.scrollWidth <= innerWidth,
            dinle: t.querySelectorAll('[data-test=tablo-dinle]').length, deHucre: t.querySelectorAll('td[lang=de]').length + t.querySelectorAll('[data-test=tablo-kart]').length }; }""")
        if not r["sig"]: check(False, f"dil noktası tablosu ekrana sığmıyor (G-11): {metin[:60]!r}")
        if r["dinle"] == 0: check(False, f"tabloda dinleme düğmesi yok (G-11): {metin[:60]!r}")
        TABLO.append(r["dinle"])
    if "**" in metin: check(False, f"ekranda ham ** işareti (fark doğrulaması #186 Y-P1-1): {metin[:80]!r}")
    if "{" in metin and "}" in metin: check(False, f"ekranda çıplak yer tutucu: {metin[:80]!r}")
    if pg.locator("[data-test=akis-yer-tutucu]").count(): check(False, f"iskelet ekran (akis-yer-tutucu) görünüyor: {metin[:80]!r}")
    # PM 7055715440 md. 9–11: seçenek bloğu alt yarıda; "Yeni kelime"de cümlenin dinle düğmesi; mikrofon yoksa "Almanca yaz"
    alt = pg.evaluate("() => { const b = document.querySelector('[data-test=akis] .akis-soru [role=group] button.opt:not([disabled])'); return b ? b.getBoundingClientRect().top / innerHeight : null; }")
    if alt is not None and alt < 0.4: check(False, f"seçenek bloğu ekranın üst yarısında (üst kenar %{round(alt * 100)}): {metin[:50]!r}")
    if pg.locator("[data-test=akis-tanit]").count() and not pg.locator("[data-test=tanit-cumle-dinle]").count(): check(False, "yeni kelimede cümlenin dinle düğmesi yok")
    if "Almanca söyle" in metin and not pg.evaluate("() => !!(window.SpeechRecognition || window.webkitSpeechRecognition)"): check(False, f"mikrofon yokken 'Almanca söyle' etiketi: {metin[:50]!r}")
    sik = pg.locator("[data-test=akis] [role=group] button.opt").count()
    if 0 < sik < 3: check(False, f"akışta {sik} şıklı soru (en az 3; inceleme #186 P1-1): {metin[:60]!r}")
    if "(adın)" in metin: check(False, f"ad girilmemiş profilde '(adın)' görünüyor (PM 7055715440 md. 3): {metin[:80]!r}")
    ilr = pg.evaluate("() => { const e = document.querySelector('[data-test=akis] [role=progressbar]'); return e ? [e.className, +e.getAttribute('aria-valuemax')] : null; }")
    if ilr and ((ilr[1] > 8) != ("akis-cubuk" in ilr[0])): check(False, f"ilerleme: >8 adımda çubuk, ≤8'de elmas ({ilr})")
    if pg.locator("[data-test=akis-kalip]").count():
        kalip_ornek.append((pg.locator("[data-test=kalip-cerceve]").count(), pg.locator("[data-test=kalip-ornek]").count(), pg.get_attribute("[data-test=akis]", "data-adim"), " / ".join(pg.locator("[data-test=kalip-cerceve] .de-lg").all_inner_texts())))
        if kalip_ornek[-1][1] < kalip_ornek[-1][0] and os.environ.get("KALIP_DOKUM"): print("EKSIK", pg.inner_text("[data-test=akis-kalip]").replace("\n", " | ")[:200])
    if pg.locator("[data-test=durak-cumle]").count():
        dc = pg.inner_text("[data-test=durak-cumle]").strip()
        if not (dc[:1].isupper() and dc.endswith("dakika.")): check(False, f"durak girişi tek cümle + süre değil: {dc!r}")
        nd = (pg.get_attribute("[data-test=akis-durak-gecis]", "data-neden") or "").strip().rstrip(".").lower()
        if nd and dc.split(" Yaklaşık")[0].strip().rstrip(".").lower() == nd: check(False, f"durak girişi planlayıcının iç notu: {dc!r}")


def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    sema = arg("--scheme") or "light"
    with sync_playwright() as p:
        b, ctx = launch(p, color_scheme=sema); ctx.add_init_script(f"window.GUN_ = {GUN};"); pg = new_page(ctx)
        # 8. gün ve sonrası (dikey dilim, PM-100 md. 2): önceki günler oynanmış öğrenci — dosyalı günler görülmüş, dosyasız günler kesin
        # tablodan (yalnız e2e paketi okur: services/onceki.ts)
        if GUN > 7: ctx.add_init_script("try { localStorage.setItem('dw-e2e-onceki', 'hepsi'); } catch (e) {}")
        if "--mikrofon" in sys.argv: ctx.add_init_script(MIKROFON)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        if "--mikrofon" in sys.argv:
            # bayrak PR'ı md. 3/7 (inceleme #193 P1-7): mikrofon varken akışta büyük mikrofon ve "Yazarak cevapla" yedeği
            pg.goto(base + f"#/akis/{GUN}"); pg.wait_for_selector("[data-test=akis]", timeout=20000); bulundu = False
            for _ in range(160):
                if pg.locator("[data-test=akis-mikrofon]").count():
                    bulundu = True; break
                if pg.locator("[data-test=akis-durak-gecis]").count():
                    pg.evaluate("""async () => { const v = (await (await fetch('content/current.json')).json()).version;
                      const g = await (await fetch('content/' + v + '/m1/gun-' + String(GUN_).padStart(2, '0') + '.json')).json();
                      const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
                      await new Promise((ok) => { const t = d.transaction('meta', 'readwrite'); for (const x of g.sesler) for (const ek of [':1', ':2']) t.objectStore('meta').put({ key: 'm1:medya:' + x.id + ek, value: { bitti: new Date().toISOString() } }); t.oncomplete = ok; }); d.close(); }""")
                    pg.reload(); pg.wait_for_selector("[data-test=akis]", timeout=20000); continue
                if pg.locator("[data-test=halka-sonu]").count(): pg.click("[data-test=halka-sonu-devam]"); pg.wait_for_timeout(150); continue
                if adim_gec(pg) is None: break
            check(bulundu, "mikrofon varken akışta büyük mikrofon görünüyor")
            if bulundu:
                check("Dokun ve konuş" in pg.inner_text("[data-test=akis-mikrofon]"), "büyük mikrofon: 'Dokun ve konuş'")
                no_overflow(pg, "büyük mikrofon"); shot(pg, f"akis-mikrofon-{sema}", full=False)
                # PM-137: tek dokunuş kaydı başlatır ve AÇIK bırakır; ikinci dokunuş durdurur; hata kutusu ekrandan taşmaz
                pg.evaluate("localStorage.setItem('dw2-mic-explained', '1'); window.__srBekle = 1; window.__srDur = 0")
                mic = "[data-test=akis-mikrofon] [data-test=mic]"
                pg.click(mic); pg.wait_for_timeout(700)
                check(pg.evaluate("window.__srDur") == 0 and pg.get_attribute(mic, "aria-pressed") == "true", f"tek dokunuş: kayıt sürüyor, durdurulmadı (stop {pg.evaluate('window.__srDur')} kez)")
                pg.click(mic); pg.wait_for_selector("[data-test=akis-mikrofon] [data-test=mic-hata]", timeout=5000)
                check(pg.evaluate("window.__srDur") == 1 and pg.get_attribute(mic, "aria-pressed") == "false", "ikinci dokunuş kaydı durdurur")
                kutu = pg.evaluate("() => { const r = document.querySelector('[data-test=akis-mikrofon] [data-test=mic-hata]').getBoundingClientRect(); return [r.left, r.right, innerWidth]; }")
                check(kutu[0] >= 0 and kutu[1] <= kutu[2], f"mikrofon hata kutusu ekranın içinde (sol/sağ/genişlik {kutu})")
                shot(pg, f"akis-mikrofon-hata-{sema}", full=False)
                # klavyeyle de başlar (yalnız click gelir; inceleme #274 Ö-8)
                pg.focus(mic); pg.keyboard.press("Enter"); pg.wait_for_timeout(300)
                check(pg.get_attribute(mic, "aria-pressed") == "true" and pg.evaluate("window.__srDur") == 1, "klavye (Enter) kaydı başlatır")
                pg.click(mic); pg.wait_for_timeout(300)
                pg.evaluate("window.__srBekle = 0")
            b.close(); srv.shutdown(); finish(); return
        # bayrak PR'ı md. 7: Bugün (seanslar) — bayraklı günde Bahçe adımı akışa gider
        if GUN == 1 and "--tam" in sys.argv: pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=next-activity]"); shot(pg, f"akis-bugun-{sema}", full=False)
        pg.goto(base + f"#/akis/{GUN}"); pg.wait_for_selector("[data-test=akis]", timeout=20000)
        k = pg.evaluate(KAYIT)
        check(k and k["ilkDurak"] == "ses" and k["halka"] == 1, f"plan kuruldu ve saklandı; ilk durak ses, sonra halka ({k})")
        check(pg.locator("[data-test=akis-durak-gecis]").count() == 1 and pg.locator("[data-tab=today]").count() == 0, "adımsız durak: tek geçiş adımı; sekme çubuğu yok")
        hedef = pg.get_attribute("[data-test=akis-durak-gecis]", "data-hedef") or ""
        check(hedef.startswith(f"#/m1/{GUN}/") and hedef.endswith("/1") and pg.locator("[data-test=akis-durak-basla]").count() == 1, f"ses durağı (ilk tur, PM-097 md. 1) var olan medya ekranına gider ({hedef})")
        # dönüş (AK-6): medya ekranı bitmiş sayılınca akış yeniden açılışta kendiliğinden ilerler
        # ses durağı günün BÜTÜN sesleri bitince biter (inceleme #184 P1-3): önce biri, sonra hepsi
        sesler = pg.evaluate("""async () => { const v = (await (await fetch('content/current.json')).json()).version;
          const g = await (await fetch('content/' + v + '/m1/gun-' + String(GUN_).padStart(2, '0') + '.json')).json(); return g.sesler.map((x) => x.id); }""")
        yaz = """async (ks) => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
          await new Promise((ok) => { const t = d.transaction('meta', 'readwrite'); for (const k of ks) t.objectStore('meta').put({ key: k, value: { bitti: new Date().toISOString() } }); t.oncomplete = ok; }); d.close(); }"""
        if "--tam" in sys.argv:
            pg.goto(base + hedef); pg.wait_for_selector("[data-test=medya]", timeout=20000)
            check(pg.locator("[data-test=adim-dinle]").count() == 1, "ses ilk tur: baştan sona dinle ile başlar")
            pg.goto(base + f"#/akis/{GUN}"); pg.wait_for_selector("[data-test=akis]", timeout=20000)
        pg.evaluate(yaz, ["m1:medya:" + sesler[0] + ":1"]); pg.reload(); pg.wait_for_selector("[data-test=akis]", timeout=20000)
        if len(sesler) > 1:
            h2 = pg.get_attribute("[data-test=akis-durak-gecis]", "data-hedef") or ""
            check(pg.locator("[data-test=akis-durak-gecis]").count() == 1 and h2 != hedef, f"biri bitince durak sürer, sıradaki sese gider ({hedef} → {h2})")
        pg.evaluate(yaz, ["m1:medya:" + x + ":1" for x in sesler])
        # PM-097 md. 1: sesin ikinci turu yalnız üretim basamaklarıyla açılır (dinleme yok); ilk tur yalnız dinleme + anlama
        if "--tam" in sys.argv:
            pg.goto(base + f"#/m1/{GUN}/{sesler[0]}/2"); pg.wait_for_selector("[data-test=medya]", timeout=20000); pg.wait_for_timeout(400)
            uretim = pg.locator("[data-test=adim-golge], [data-test=adim-cevapla], [data-test^=dikte-]").count()
            check(pg.locator("[data-test=adim-dinle]").count() == 0 and pg.locator("[data-test=adim-soru]").count() == 0, f"ses ikinci tur: dinleme ve anlama sorusu yok (üretim basamağı {uretim})")
            pg.goto(base + f"#/akis/{GUN}")
        pg.reload(); pg.wait_for_selector("[data-test=akis]", timeout=20000)
        # yeni kelime (TARGET3b 2)
        pg.wait_for_selector("[data-test=akis-tanit]")
        check(pg.locator("[data-test=tanit-cumle] mark.tanit-vurgu").count() >= 1, "yeni kelime: cümlede kartın sözcüğü vurgulu")
        ust_cubuk(pg, "yeni kelime")
        pg.click("[data-test=akis-neden]"); check(len(pg.inner_text("[data-test=akis-neden-metin]")) > 3, "'Neden bu?' adımın nedenini açar"); pg.click("[data-test=akis-neden]")
        no_overflow(pg, "yeni kelime"); shot(pg, f"akis-tanit-{sema}", full=False)
        # ilk halka baştan sona; üçüncü üretim adımında 'Bilmiyorum' (yanlış → bir kez daha)
        # PM-192: uzun halka parçalı ("Ad 1/3"); parçanın kimliği `<halka>/<n>`, son parça halkanın kimliği. Halkanın bütün parçaları yürünür,
        # ara parçanın sonu "n/k tamam" der ve Devam ile sonraki parçaya geçer
        kok = lambda d: re.sub(r"/\d+$", "", d or "")
        durak0 = pg.get_attribute("[data-test=akis]", "data-durak"); turler, yanlis_kart, yeniden, kalip_ornek, ara = [], None, False, [], 0
        for i in range(120):
            if pg.locator("[data-test=halka-sonu]").count():
                bas = pg.inner_text("[data-test=halka-sonu-baslik]")
                m = re.fullmatch(r"Kelimeler (\d+)/(\d+) tamam!", bas)
                if bas == "Durak tamam!" or (m and m.group(1) == m.group(2)): break
                ara += 1; check(m is not None, f"ara parçanın sonu: '{bas}'")
                # PM-205 md. 3: durağın kendi parçaları nokta olarak (günün toplamı yok)
                pn = pg.locator("[data-test=halka-sonu-parcalar]")
                check(m is not None and pn.count() == 1 and pn.get_attribute("data-toplam") == m.group(2) and pn.get_attribute("data-biten") == m.group(1)
                      and pn.locator(".hr-ds-noktalar i").count() == int(m.group(2)) and pn.locator(".hr-ds-noktalar i.d").count() == int(m.group(1)),
                      f"ara parça sonu: durağın parçaları nokta olarak ({bas}; {pn.count() and pn.get_attribute('data-biten')}/{pn.count() and pn.get_attribute('data-toplam')})")
                pg.click("[data-test=halka-sonu-devam]"); pg.wait_for_selector("[data-test=akis]"); continue
            if kok(pg.get_attribute("[data-test=akis]", "data-durak")) != kok(durak0): break
            if i == 6 and not yeniden:
                once = pg.get_attribute("[data-test=akis]", "data-adim"); pg.reload(); pg.wait_for_selector("[data-test=akis]", timeout=20000)
                check(pg.get_attribute("[data-test=akis]", "data-adim") == once, f"yeniden açınca aynı adımdan sürer ({once})"); yeniden = True
            ekran_denetle(pg, kalip_ornek)  # ilk halka da (inceleme #186 P1-3)
            tur = pg.get_attribute("[data-test=akis]", "data-tur")
            if tur not in turler: turler.append(tur); no_overflow(pg, f"halka adımı {tur}"); shot(pg, f"akis-{tur}-{sema}", full=False)
            ilk_yanlis = yanlis_kart is None and pg.locator("[data-test=akis-bilmiyorum]").count() > 0
            if ilk_yanlis: yanlis_kart = pg.get_attribute("[data-test=akis]", "data-adim")
            if adim_gec(pg, yanlis=ilk_yanlis) is None: check(False, f"halka adımı geçilemedi: {tur}"); break
        # durak sonu (A1, TARGET4 G6-2): alt çekmece, kazanılan puan, sıradaki durak, Devam/Bugünlük yeter (nokta tablosu kalktı)
        pg.wait_for_selector("[data-test=halka-sonu]", timeout=5000)
        check(pg.locator("[data-test=halka-sonu] [data-test=alt-cekmece] [role=dialog][aria-modal=true]").count() == 1, "durak sonu: kipli alt çekmece")
        pg.wait_for_timeout(700)
        puan = int(pg.get_attribute("[data-test=halka-sonu]", "data-puan") or "0")
        check(puan > 0 and pg.inner_text("[data-test=halka-sonu-puan] b") == str(puan), f"durak sonu: bu durakta kazanılan puan sayıldı ({puan})")
        check(pg.evaluate("document.activeElement?.dataset.test") == "halka-sonu-devam", "durak sonu: odak 'Devam'da")
        check(pg.locator("[data-test=halka-sonu-sonraki]").count() == 1 and pg.locator("[data-test=halka-sonu-mola]").count() == 1, "halka sonu: sıradaki durak ve 'Bugünlük yeter'")
        hs = pg.inner_text("[data-test=halka-sonu]")
        check("Bugün:" not in hs and not re.search(r"\d+/\d+ durak", hs) and "seans" not in hs.lower(), f"halka sonu: günün durak toplamı ve 'seans' yok (PM-205 md. 3, D1-13)")
        son = re.fullmatch(r"Kelimeler (\d+)/(\d+) tamam!", pg.inner_text("[data-test=halka-sonu-baslik]"))
        pn = pg.locator("[data-test=halka-sonu-parcalar]")
        check((pn.count() == 0) if not son else (pn.count() == 1 and pn.locator(".hr-ds-noktalar i.d").count() == int(son.group(1)) == pn.locator(".hr-ds-noktalar i").count()),
              f"halka sonu: parçalı durakta bütün parçaları dolu nokta, tek parçalıda nokta yok ({pn.count()})")
        if pg.locator("[data-test=halka-sonu-basari]").count():
            gn = pg.evaluate("() => [document.querySelector('[data-test=halka-sonu-basari]').getBoundingClientRect().width, document.querySelector('[data-test=halka-sonu-devam]').getBoundingClientRect().width]")
            check(gn[0] < gn[1] * 0.8, f"başarı çipi içerik genişliğinde, tam satır değil ({gn[0]:.0f} < {gn[1]:.0f})")
        no_overflow(pg, "halka sonu"); shot(pg, f"akis-halka-sonu-{sema}", full=False)
        # inceleme #355 P2-4: puan ekran okuyucuya metin olarak (paragrafa ad değil)
        check(pg.locator("[data-test=halka-sonu-puan] .sr-only").inner_text().strip() == f"{puan} puan" and pg.get_attribute("[data-test=halka-sonu-puan]", "aria-label") is None,
              "durak sonu: puan ekran okuyucuya sr-only metinle okunur")
        sonraki_ad = pg.inner_text("[data-test=halka-sonu-sonraki-ad]") if pg.locator("[data-test=halka-sonu-sonraki-ad]").count() else None
        # inceleme #355 P2-7: "Bugünlük yeter" çekmecenin geçmiş kaydını geri alıp çıkar (Bugün'de geri bir kez boşa gitmez)
        uzunluk = pg.evaluate("history.length")
        pg.click("[data-test=halka-sonu-mola]"); pg.wait_for_function("location.hash === '#/today'", timeout=5000); pg.wait_for_selector("[data-test=next-activity]", timeout=20000)
        check(pg.evaluate("history.length") == uzunluk and not (pg.evaluate("history.state") or {}).get("dsKatman"), f"Bugünlük yeter: geçmişte çekmece kaydı kalmadı ({uzunluk} → {pg.evaluate('history.length')})")
        if GUN == 1 and sonraki_ad:
            # inceleme #355 P2-1: çekmecedeki "Sıradaki" adı haritadaki sıradaki düğümün adıyla aynı
            ad = pg.evaluate("() => document.querySelector('[data-test=dugumler] li[data-gorsel=etkin] .hr-etiket b, [data-test=dugumler] li[data-gorsel=yarim] .hr-etiket b')?.innerText ?? null")
            check(ad == sonraki_ad, f"çekmecedeki sıradaki ad haritadaki düğümün adı ({sonraki_ad!r} = {ad!r})")
        pg.go_back(); pg.wait_for_function(f"location.hash === '#/akis/{GUN}'", timeout=5000); pg.wait_for_selector("[data-test=akis]", timeout=20000)
        k2 = pg.evaluate(KAYIT)
        check(len(turler) >= 4, f"ilk halkada en az 4 tür ({turler})")
        check(k2["sonuc"] > 10 and k2["items"] > 0, f"sonuçlar kayda ve kart kaydına yazıldı ({k2['sonuc']} sonuç, {k2['items']} kart)")
        check(yanlis_kart is not None and any(v for v in k2["geri"].values()), f"'Bilmiyorum' denen kart halkada bir kez daha geldi ({k2['geri']})")
        if "--tam" in __import__("sys").argv:
            # AK-10 5. adım: günün kalanı baştan sona; hiçbir adımda takılmaz, sonda gün bitişi ve eski anahtarlar yazılır
            turler2, n, govdeler = set(), 0, set()
            for n in range(600):
                if pg.locator("[data-test=akis-bitti]").count(): break
                if pg.locator("[data-test=halka-sonu]").count(): pg.click("[data-test=halka-sonu-devam]"); pg.wait_for_timeout(150); continue
                ekran_denetle(pg, kalip_ornek)
                if pg.locator("[data-test=akis-dil-noktasi]").count() and "akis-dil-noktasi" not in govdeler:
                    # dil noktası durağı (PM 7087668356 md. 7): başlık, açıklama, tablo, sesli örnekler, tek "Anladım"; soru yok
                    dn = pg.evaluate("""() => { const s = document.querySelector('[data-test=akis-dil-noktasi]');
                      return { baslik: s.querySelector('h2')?.innerText.length ?? 0, aciklama: s.querySelector('[data-test=dil-noktasi-aciklama]')?.innerText.length ?? 0,
                        tablo: !!s.querySelector('[data-test=akis-tablo-t]'), ornek: s.querySelectorAll('[data-test=dil-noktasi-ornek]').length,
                        dinle: s.querySelectorAll('[data-test=dil-noktasi-ornek] button').length, birincil: s.querySelectorAll('.btn.primary').length,
                        soru: s.querySelectorAll('button.opt, input, textarea').length }; }""")
                    check(dn["baslik"] and dn["aciklama"] > 20 and dn["tablo"] and dn["ornek"] >= 1 and dn["dinle"] >= dn["ornek"] and dn["birincil"] == 1 and dn["soru"] == 0,
                          f"dil noktası durağı: başlık, açıklama, tablo, sesli örnekler, tek 'Anladım', soru yok ({dn})")
                    no_overflow(pg, "dil noktası durağı"); shot(pg, f"akis-dil-noktasi-{sema}", full=True)
                if pg.locator("[data-test=yapboz-tas]").count():
                    # O-1b md. 2 (D-1 P1-3): profil boşken yuva gösterimi ("(ülken)", "(adın)") ya da "…" taş olmaz
                    yt = pg.locator("[data-test=yapboz-tas] [lang=de]").all_inner_texts()
                    if any(re.search(r"[()…]", x) for x in yt): check(False, f"yapbozda boş yuva taşı: {yt}")
                    YUVA_TAS.append(len(yt))
                for g in ("akis-dil-noktasi", "akis-gorev", "akis-hatirlatma", "akis-tablo", "akis-tr-de", "akis-dikte", "akis-soyle", "akis-bosluk", "akis-yapboz", "akis-kalip", "akis-tanit", "akis-dil-oge", "akis-sahne", "akis-durak-gecis", "eslestir"):
                    if pg.locator(f"[data-test={g}]").count(): govdeler.add(g)
                ic = ("tablo", "hatirlat", "ders_madde", "soyle", "tr_de", "gap", "order", "dikte", "listen_meaning", "resimden_sec", "eslestir", "kalip", "tanit", "colloc", "article", "sahne", "tekrar")
                if pg.locator("[data-test=akis] .kicker").count() and any(x == pg.inner_text("[data-test=akis] .kicker").strip().lower() for x in ic): check(False, f"ekranda iç tür adı görünüyor: {pg.inner_text('[data-test=akis] .kicker')}")
                if pg.locator("[data-test=resim-sec]").count() and "resim" not in RESIM:
                    # PM 7059008858 md. 5: resimden seç gerçek görselle, dörtlü tek üslupta (dört fotoğraf ya da dört emoji)
                    pg.wait_for_function("() => [...document.querySelectorAll('[data-test=resim-secenek] img')].every((i) => i.complete && i.naturalWidth > 0)", timeout=8000)
                    r = pg.evaluate("() => { const i = [...document.querySelectorAll('[data-test=resim-secenek] img')]; return { n: i.length, emoji: i.filter((x) => x.classList.contains('emoji')).length }; }")
                    check(r["n"] == 4 and r["emoji"] in (0, 4), f"resimden seç: dört görsel yüklendi, tek üslupta ({r})")
                    RESIM.append("resim"); shot(pg, f"akis-resimden-sec-{sema}", full=False)
                tn = pg.get_attribute("[data-test=akis]", "data-tur")
                if tn and tn not in turler and tn not in turler2: shot(pg, f"akis-{tn}-{sema}", full=False)  # md. 7: her türün ilk ekranı
                t = adim_gec(pg)
                if t is None: check(False, f"günde takıldı: {pg.get_attribute('[data-test=akis]', 'data-tur')}"); break
                turler2.add(t)
            if pg.locator("[data-test=akis-bitti]").count(): shot(pg, f"akis-gun-sonu-{sema}", full=False)
            check(pg.locator("[data-test=akis-bitti]").count() == 1, f"gün baştan sona yürüdü ({n} adım; türler {sorted(turler2)})")
            if pg.locator("[data-test=akis-bitti]").count():
                # gün sonu çıkmaz sayfa değil: tek birincil eylem Bugün'e döner (bayrak PR'ı md. 4)
                check(pg.locator("[data-test=akis-bitti] .btn.primary").count() == 1, "gün sonu: tek birincil eylem 'Bugün'e dön'")
                pg.click("[data-test=akis-bugune]"); pg.wait_for_selector("[data-test=next-activity], [data-tab=today]", timeout=10000)
                check(pg.url.endswith("#/today"), f"'Bugün'e dön' Bugün'e götürür ({pg.url[-20:]})")
            eksik = [k for k in kalip_ornek if k[1] < k[0]]
            # PM 7059008858 md. 2 "örneksiz kalıp kalmaz": --kalip-sert ile kesin (bayrak PR'ı; İÇ'in K(t) içi örnekleri gelince varsayılan olur).
            # Şimdilik çerçevelerin en az %70'i örnekli olmalı; eksikler yazılır.
            cerceve, ornekli = sum(k[0] for k in kalip_ornek), sum(min(k[0], k[1]) for k in kalip_ornek)
            if "--kalip-sert" in sys.argv: check(kalip_ornek and not eksik, f"her kalıp çerçevesine en az bir örnek (çerçeve/örnek {kalip_ornek}; eksik {eksik})")
            else: check(kalip_ornek and ornekli * 10 >= cerceve * 7, f"kalıp çerçevelerinin {ornekli}/{cerceve}'i örnekli (≥ %70; eksik {len(eksik)} kalıp, PM 7059008858 md. 2)")
            plan = pg.evaluate("""async () => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
              const m = await new Promise((ok) => { const t = d.transaction('meta').objectStore('meta').get('akis:' + GUN_); t.onsuccess = () => ok(t.result.value); });
              const a = m.plan.duraklar.flatMap((x) => x.adimlar); const say = (f) => a.filter(f).length;
              const dn = [...new Set(a.filter((x) => x.ders && x.ders.oge === 'dil_noktasi').map((x) => x.ders.id))];
              const al = (k) => new Promise((ok) => { const t = d.transaction('meta').objectStore('meta').get(k); t.onsuccess = () => ok(t.result ? t.result.value : null); });
              const dnBitti = []; for (const id of dn) dnBitti.push(!!(await al('ders:' + id))); d.close();
              return { r0: a.some((x) => x.ders && x.ders.id.startsWith('r0:')), dn, dnBitti, gunDersler: m.plan.gevseme.filter((x) => x.kural === 'hata' && x.yer.startsWith('ders:')).map((x) => x.yer),
                halkaUret: say((x) => ['tr_de', 'soyle', 'dikte'].includes(x.tur) && !x.ders && x.cumle), dersUret: say((x) => ['tr_de', 'soyle', 'dikte'].includes(x.tur) && x.ders),
                kendiniDene: (m.plan.duraklar.find((x) => x.tur === 'gunsonu')?.adimlar ?? []).filter((x) => x.ders && x.ders.id === 'gun_sinavi').length }; }""")
            if plan["r0"]: check("akis-tablo" in govdeler, "dil noktasının tablosu gerçek gövdeyle (PM md. 4)")
            if plan["r0"] or plan["dn"]: check(bool(TABLO), f"dil noktası tablosu görüldü, ekrana sığdı, dinlenir; dinleme düğmeleri {TABLO} (PM-199 G-11)")
            if plan["dn"]:
                check("akis-dil-noktasi" in govdeler, f"dil noktası durağı çizildi: {plan['dn']} (PM-098 md. 4)")
                check(all(plan["dnBitti"]), f"dil noktası durağının bitişi ders:<id> olarak yazıldı (sonraki günlerin bitenDersler'i): {plan['dnBitti']}")
            check(not plan["gunDersler"], f"planda hata kaydı yok (günün dersleri bulundu): {plan['gunDersler']}")
            if GUN > 7: check(plan["halkaUret"] >= 1, f"K(t) önceki haftalarla dolu: halkada üretim adımı var ({plan['halkaUret']})")
            check(1 <= plan["kendiniDene"] <= 4, f"gün sonu 'kendini dene': günün sınavından {plan['kendiniDene']} madde oynandı (PM 7059008858 md. 4)")
            beklenen = {"akis-bosluk", "akis-yapboz", "akis-tanit"} | ({"akis-tablo", "akis-hatirlatma", "akis-gorev"} if plan["r0"] else set())
            # halka üretim adımı (tr_de, söyle, dikte) kendi üretim gövdesiyle
            uret_govde = not plan["halkaUret"] or bool({"akis-tr-de", "akis-soyle", "akis-dikte"} & govdeler)
            check(beklenen <= govdeler and uret_govde, f"halka cümlesi kendi gövdesiyle oynandı, Bahçe sorusuna düşmedi (gövdeler {sorted(govdeler)}; üretim halka {plan['halkaUret']}, ders {plan['dersUret']})")
            anahtar = pg.evaluate("""async () => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
              const al = (k) => new Promise((ok) => { const t = d.transaction('meta').objectStore('meta').get(k); t.onsuccess = () => ok(!!t.result); });
              const r = { bahce: await al('m1:bahce:' + GUN_), gun: await al('m1:gun:' + GUN_), ders: GUN_ === 2 ? await al('ders:r0:02-monate') : null }; d.close(); return r; }""")
            check(anahtar["bahce"] and anahtar["gun"] and not anahtar["ders"], f"akış Bahçe ve gün anahtarını yazar; dersin anahtarını ders ekranı yazar, 'şimdi geç' denen dersin değil ({anahtar})")
        b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
