"""PM-116 md. 2: uçak modunda kök adres de /v2/'ye yönlenir (v1 servis çalışanı yeni sayfayı önbellekten verir, <head>'deki
yönlendirme çalışır). run_all.sh'ta değil (servis çalışanı ister): build.py'den sonra elle `python3 tests/yonlendirme_ucak.py`
(KAPI: v1 yayın denetiminde). /v2/'nin kendisi bu sunucuda yok; çevrimdışında onu v2'nin servis çalışanı verir (tests/e2e/ucak.py).
Yayındaki gerçek yol sınanır (inceleme #262 P1-1): eski işçi (dw-static-v1) sayfayı denetliyor → yeni sw.js + yeni sayfa →
bir çevrimiçi açılış → çevrimdışı kök → /v2/. İkinci tur aynısını bir simge eksikken koşar (kurulum yarım kalmamalı).
K-89 (üç denetim, Chromium ve WebKit): (i) yönlenme kök sayfanın `load` olayından önce başlamaz (pagehide ≥ load); (ii) kökte eski
uygulama çizilmez: `load` anında `#view` yok ya da boş, ekranın ortasında perde yazısı „Alps Deutsch“ (görüntü: DW_K89_GORUNTU ya da
/tmp/k89-perde-<tarayıcı>.png); (iii) `?eski=1` ile eski uygulama açılır (`#view` dolu)."""
import asyncio, os, re, shutil
from playwright.async_api import async_playwright
APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.environ.get("DW_SITE", os.path.join(APP, ".site"))
YENI = open(os.path.join(APP, "sw.js"), encoding="utf-8").read()
ESKI = re.sub(r'const STATIC = "dw-static-v\d+"', 'const STATIC = "dw-static-v1"', YENI)   # eski işçi: yalnız önbellek adı eski
URL = "http://localhost:8765/"
SW = os.path.join(SITE, "sw.js")

async def tur(p, eksik):
    asil = os.path.join(SITE, eksik) if eksik else None
    sakla = asil + ".sakla" if asil else None
    try: return await _tur(p, eksik, asil, sakla)
    finally:   # tur yarıda kalsa da simge geri gelir (inceleme #262 2. tur P2-b)
        if sakla and os.path.exists(sakla): os.rename(sakla, asil)

async def _tur(p, eksik, asil, sakla):
    hata = []
    open(SW, "w", encoding="utf-8").write(ESKI)
    b = await p.chromium.launch(); ctx = await b.new_context(); pg = await ctx.new_page()
    await pg.goto(URL + "index.html?eski=1"); await pg.wait_for_timeout(800)
    await pg.evaluate("navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready)")
    await pg.reload(); await pg.wait_for_timeout(1200)
    if not await pg.evaluate("!!navigator.serviceWorker.controller"): hata.append("eski işçi sayfayı denetlemiyor")
    # yayın: yeni sw.js (dw-static-v2); istenirse bir simge alınamıyor
    open(SW, "w", encoding="utf-8").write(YENI)
    if asil and os.path.exists(asil): os.rename(asil, sakla)
    await pg.evaluate("sessionStorage.removeItem('dw-eski')")
    try: await pg.goto(URL, timeout=8000); await pg.wait_for_timeout(800)   # çevrimiçi açılış: yeni sayfa → /v2/
    except Exception: pass
    await pg.evaluate("navigator.serviceWorker.getRegistration('" + URL + "').then((r) => r && r.update())"); await pg.wait_for_timeout(2500)
    anahtar = await pg.evaluate("caches.keys()")
    await ctx.set_offline(True)
    gez = []; pg.on("request", lambda r: gez.append(r.url) if r.is_navigation_request() else None)
    try: await pg.goto(URL, timeout=8000); await pg.wait_for_timeout(1500)
    except Exception: pass
    if not any(u.endswith("/v2/") for u in gez): hata.append(f"çevrimdışı kök /v2/'ye yönlenmedi ({gez})")
    await b.close()
    print(f"[{'simge eksik: ' + eksik if eksik else 'tam'}] önbellekler {anahtar} · çevrimdışı gezinme {gez}")
    return [f"{eksik or 'tam'}: {h}" for h in hata]

# kök sayfanın load ve pagehide anları sekme belleğine yazılır (sayfa gidince okunabilsin); load anında #view ve ortadaki öğe
ISARET = """(() => { if (/\\/v2\\//.test(location.pathname) || /[?&]eski=1/.test(location.search)) return;
  const yaz = (k, v) => { try { sessionStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) {} };
  addEventListener('load', () => { const v = document.getElementById('view');
    const o = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    yaz('k89-load', String(performance.timeOrigin + performance.now()));
    yaz('k89-view', v ? String(v.children.length + v.textContent.trim().length) : 'yok');
    yaz('k89-orta', o ? (o.closest('#perde') ? o.closest('#perde').textContent.trim() : o.tagName) : 'yok'); });
  addEventListener('pagehide', () => yaz('k89-pagehide', String(performance.timeOrigin + performance.now()))); })();"""

async def k89(p, ad):
    hata = []
    try: b = await getattr(p, ad).launch()
    except Exception as e: print(f"[K-89 {ad}] tarayıcı açılamadı: {str(e).splitlines()[0]}"); return [f"K-89 {ad}: tarayıcı açılamadı"]
    try:
        ctx = await b.new_context(viewport={"width": 430, "height": 932}, device_scale_factor=2, service_workers="block")
        await ctx.add_init_script(ISARET); pg = await ctx.new_page()
        tut = asyncio.Event()
        async def v2(route):   # /v2/ yanıtı bekletilir: yönlenme sürerken kök sayfanın son görüntüsü alınabilsin
            tut.set(); await asyncio.sleep(1.5)
            await route.fulfill(status=200, content_type="text/html", body="<!doctype html><title>v2</title><p id=v2>v2</p>")
        await pg.route("**/v2/**", v2)
        await pg.goto(URL, wait_until="commit")
        try: await asyncio.wait_for(tut.wait(), 10)
        except asyncio.TimeoutError: hata.append(f"K-89 {ad}: kök 10 sn'de /v2/'ye yönlenmedi")
        goruntu = os.environ.get("DW_K89_GORUNTU", f"/tmp/k89-perde-{ad}.png")
        try: await pg.screenshot(path=goruntu)
        except Exception as e: hata.append(f"K-89 {ad}: görüntü alınamadı ({e})")
        try: await pg.wait_for_selector("#v2", timeout=8000)
        except Exception: hata.append(f"K-89 {ad}: /v2/ açılmadı")
        d = await pg.evaluate("() => ({ load: sessionStorage.getItem('k89-load'), hide: sessionStorage.getItem('k89-pagehide'), view: sessionStorage.getItem('k89-view'), orta: sessionStorage.getItem('k89-orta') })")
        yuk, git = float(d["load"] or "nan"), float(d["hide"] or "nan")
        if not (yuk == yuk and git == git and git >= yuk): hata.append(f"K-89 {ad} (i): yönlenme load'dan önce başladı (load {d['load']}, pagehide {d['hide']})")
        if d["view"] not in ("yok", "0"): hata.append(f"K-89 {ad} (ii): load anında #view dolu ({d['view']})")
        if d["orta"] != "Alps Deutsch": hata.append(f"K-89 {ad} (ii): ekranın ortasında perde yazısı yok ({d['orta']})")
        print(f"[K-89 {ad}] load→pagehide {git - yuk:.0f} ms · #view {d['view']} · orta {d['orta']!r} · görüntü {goruntu}")
        await ctx.close()
        # (iii) kaçış: ?eski=1 eski uygulamayı açar
        ctx = await b.new_context(viewport={"width": 430, "height": 932}, service_workers="block"); pg = await ctx.new_page()
        await pg.goto(URL + "?eski=1")
        try:
            await pg.wait_for_function("() => { const v = document.getElementById('view'); return !!v && v.children.length > 0; }", timeout=15000)
            print(f"[K-89 {ad}] ?eski=1 → eski uygulama (#view dolu) · adres {pg.url}")
        except Exception: hata.append(f"K-89 {ad} (iii): ?eski=1 ile #view dolmadı ({pg.url})")
        await ctx.close()
    finally: await b.close()
    return hata

async def main():
    vardi = os.path.exists(SW)
    onceki = open(SW, "rb").read() if vardi else None
    hata = []
    try:
        async with async_playwright() as p:
            hata += await tur(p, None)
            hata += await tur(p, "icon-512.png")
            hata += await k89(p, "chromium")
            hata += await k89(p, "webkit")
    finally:
        # yalnız bu testin yazdığı dosya geri alınır (DW_SITE gerçek bir çalışma ağacını gösterse de)
        if vardi: open(SW, "wb").write(onceki)
        else: os.remove(SW)
    print("errors", hata); print("HATALAR:", "yok" if not hata else hata)

asyncio.run(main())
