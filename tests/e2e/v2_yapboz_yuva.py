"""
O-1b md. 2 ([ANA-V] P1, D-1 P1-3, PM-158 md. 3): profil boşken yuvalı yapboz cümlesi ("Ich komme aus {ulke}, aber ich wohne in Wendlfing.").
  - bayrak kapalı (yayın): "(ülken)" taşı yok, yuva "…" olarak cümlede kalır; taşlar doğru dizilince "Doğru"
  - bayrak açık (PM-148 karar 2): alan o an isteğe bağlı sorulur; "Kaydet" → değer taşa girer ve yalnız cihazda (meta) durur; "Şimdilik geç" → "…"
python3 tests/e2e/v2_yapboz_yuva.py [--browser webkit] [--device "iPhone 15"] [--scheme dark] [--shots DIR]
"""
import json, re
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, arg, no_overflow, shot

PORT = 4281
GUN = 2
META = """async (k) => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
  const m = await new Promise((ok) => { const t = d.transaction('meta').objectStore('meta').get(k); t.onsuccess = () => ok(t.result && t.result.value); }); d.close(); return m || null; }"""
# planda {ulke} yuvalı ilk yapboz adımına atla
ATLA = """async (gun) => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
  const k = await new Promise((ok) => { const t = d.transaction('meta').objectStore('meta').get('akis:' + gun); t.onsuccess = () => ok(t.result.value); });
  let yer = null; k.plan.duraklar.forEach((x, di) => x.adimlar.forEach((a, ai) => { if (!yer && a.tur === 'order' && /\\{ulke\\}/.test(a.cumle || '')) yer = [di, ai, a.cumle]; }));
  if (!yer) { d.close(); return null; }
  k.durak = yer[0]; k.adim = yer[1];
  await new Promise((ok) => { const t = d.transaction('meta', 'readwrite'); t.objectStore('meta').put({ key: 'akis:' + gun, value: k }); t.oncomplete = ok; }); d.close(); return yer[2]; }"""

def ac(p, sema, bayrak):
    b, ctx = launch(p, color_scheme=sema)
    if bayrak is not None: ctx.add_init_script(f"try {{ sessionStorage.setItem('e2e-serbest-konus', '{bayrak}'); }} catch (e) {{}}")
    pg = new_page(ctx)
    login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
    pg.goto(f"http://127.0.0.1:{PORT}/#/akis/{GUN}"); pg.wait_for_selector("[data-test=akis]", timeout=20000)
    cumle = pg.evaluate(ATLA, GUN)
    check(bool(cumle), f"2. günün planında {{ulke}} yuvalı yapboz var ({cumle})")
    pg.reload(); pg.wait_for_selector("[data-test=akis-yapboz]", timeout=20000)
    return b, pg

def taslar(pg):
    return pg.locator("[data-test=yapboz-tas] [lang=de]").all_inner_texts()

def diz(pg, hedef):
    for w in hedef:
        pg.locator("[data-test=yapboz-tas]:not([disabled])", has_text=re.compile(rf"^{re.escape(w)}")).first.click()
    pg.click("[data-test=akis-kontrol]"); pg.wait_for_selector("[data-test=akis-sonuc]")
    return pg.get_attribute("[data-test=akis-sonuc]", "data-dogru")

def main():
    sema = arg("--scheme") or "light"; shots = arg("--shots")
    srv = serve(PORT)
    with sync_playwright() as p:
        # 1) bayrak kapalı: sorulmaz, yuva taş değil
        b, pg = ac(p, sema, None)
        t = taslar(pg)
        check(not any(re.search(r"[()…]", x) for x in t), f"bayrak kapalı: boş yuva taşı yok ({t})")
        check(not pg.locator("[data-test=yapboz-profil]").count(), "bayrak kapalı: alan sorulmaz")
        if shots: shot(pg, f"yapboz-yuva-bos-{sema}", full=False)
        check(diz(pg, ["Ich", "komme", "aus", "aber", "ich", "wohne", "in", "Wendlfing"]) == "1", "yuvasız dizilim doğru sayılır")
        sira = pg.locator("[data-test=yapboz-cumle] > *").all_inner_texts()
        check(sira == ["Ich", "komme", "aus", "…", "aber", "ich", "wohne", "in", "Wendlfing"] and pg.locator("[data-test=yapboz-yuva-sabit]").count() == 1,
              f"kurulan cümlede yuvanın yerinde sabit '…' çipi (inceleme #317 P2-1: {sira})")
        if shots: shot(pg, f"yapboz-yuva-kurulu-{sema}", full=False)
        check("Ich komme aus …, aber ich wohne in Wendlfing." in pg.inner_text("[data-test=akis-sonuc]"), "sonuçta yuva '…' (gösterim yok)")
        no_overflow(pg, "yapboz (yuva boş)")
        b.close()

        # 2) bayrak açık: o an sor → Kaydet
        b, pg = ac(p, sema, "1")
        check(pg.locator("[data-test=yapboz-profil]").count() == 1 and not pg.locator("[data-test=yapboz-tas]").count(), "bayrak açık: alan önce sorulur, taşlar sonra")
        if shots: shot(pg, f"yapboz-yuva-sor-{sema}", full=False)
        pg.fill("[data-test=hakkimda-ulke] input", "Polen"); pg.click("[data-test=yapboz-profil-kaydet]")
        pg.wait_for_selector("[data-test=yapboz-tas]")
        t = taslar(pg)
        check("Polen" in t and not any(re.search(r"[()…]", x) for x in t), f"kaydedilen değer taşta ({t})")
        check(pg.evaluate(META, "hakkimda") == {"ulke": "Polen"}, "değer yalnız cihazda (meta)")
        check(diz(pg, ["Ich", "komme", "aus", "Polen", "aber", "ich", "wohne", "in", "Wendlfing"]) == "1", "değerli dizilim doğru sayılır")
        no_overflow(pg, "yapboz (o an sor)")
        b.close()

        # 3) bayrak açık: Şimdilik geç → "…"
        b, pg = ac(p, sema, "1")
        pg.click("[data-test=yapboz-profil-gec]"); pg.wait_for_selector("[data-test=yapboz-tas]")
        t = taslar(pg)
        check(not any(re.search(r"[()…]", x) for x in t) and "Polen" not in t, f"geçince yuva taş değil ({t})")
        check(pg.evaluate(META, "hakkimda") in (None, {}), "geçince cihaza bir şey yazılmaz")
        b.close()
    srv.shutdown(); finish()

if __name__ == "__main__":
    main()
