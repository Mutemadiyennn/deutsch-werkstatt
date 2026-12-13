"""
K-48 — açılış filmi: uygulama açılırken art arda kaç ayrı görüntü çiziliyor?
Gezinmenin başından ilk ekran 1 sn kıpırtısız kalana dek olabildiğince sık (hedef 50 ms) ekran görüntüsü alınır; art arda farklı
görüntüler "durum" sayılır (küçültülmüş gri görüntüde ortalama fark eşiği; iskelet parıltısı gibi döngüsel animasyon dondurulur).
Yedi koşul: soğuk (servis işçisi önbelleği yok) · sıcak (servis işçisi önbelleği dolu) · yavaş ağ (her yanıt 400 ms gecikmeli) ·
koyu tema kayıtlı · sistem koyu, kayıt yok (K-89) · girişsiz · kurulumsuz; ek olarak kitap yolu (telefondaki varsayılan Bugün ekranı).
Kapı: her koşulda en çok 2 durum (perde → bitmiş ilk ekran); perde kalktıktan sonraki 1 sn'de yeri ya da boyutu değişen ana öğe 0;
koyu temada açık renkli görüntü 0, perde dahil (K-89: perde temaya uyar).
  python3 tests/e2e/acilis_film.py [--browser webkit] [--device "iPhone 15 Pro Max"] [--film <klasör>] [--olcum]
--olcum: kapıyı uygulamadan yalnız ölçer (iş öncesi filmi için); --film: koşul başına küçük resim şeridi (PNG) yazılır.
"""
import os, time, json
os.environ.setdefault("PW_TEST_SCREENSHOT_NO_FONTS_READY", "1")
from io import BytesIO
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, arg

PORT = 4196
FILM = arg("--film")
OLCUM = "--olcum" in __import__("sys").argv
ESIK = 3.0          # küçük gri görüntüde ortalama piksel farkı (0–255): bunun üstü yeni durum
KIPIRTISIZ_MS = 1000
SURE_SN = 20

# döngüsel animasyonlar (iskelet parıltısı, perde çizgisinin kayan parçası) ölçümde dondurulur; zamanlanmış görünürlük (perdenin
# ilerleme çizgisi, 8 sn uyarısı) gecikme olduğu için dondurulmaz. Perdenin 180 ms çapraz solması iki durum arasındaki geçiştir, ayrı
# durum değildir: ölçümde anında kalkar.
DONDUR = """(() => { const st = document.createElement('style'); st.textContent = '.skeleton,.perde-cizgi i{animation:none!important}#perde{transition:none!important}';
  const ekle = () => (document.head || document.documentElement).appendChild(st);
  if (document.documentElement) ekle(); else document.addEventListener('DOMContentLoaded', ekle); })();"""

# perde (ya da iş öncesi: yükleme göstergesi) kalktığı an: süre ve sonraki 1 sn'de ana öğelerin kutuları 100 ms arayla
KAYMA = """(() => { const w = window; w.__acilis = { kalkti: null, kayma: [], olcum: 0 };
  const perdeVar = () => { const p = document.getElementById('perde'); return !!p && !p.classList.contains('kalkiyor'); };
  const icerik = () => { const a = document.getElementById('app'); if (!a) return false;
    if (a.querySelector('[data-loading]')) return false; return !!a.querySelector('h1, h2, [data-tab], button'); };
  const kutular = () => [...document.querySelectorAll('#app main h1, #app main h2, #app main .card, [data-tab]')].slice(0, 40)
    .map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(','); });
  const bak = () => {
    if (w.__acilis.kalkti === null) {
      if (!perdeVar() && icerik()) { w.__acilis.kalkti = performance.now(); const ilk = kutular(); let n = 0;
        const t = setInterval(() => { n++; const s = kutular(); w.__acilis.olcum++;
          const deg = s.length !== ilk.length ? Math.abs(s.length - ilk.length) + s.filter((k, i) => k !== ilk[i]).length : s.filter((k, i) => k !== ilk[i]).length;
          if (deg) w.__acilis.kayma.push([n * 100, deg]);
          if (n >= 10) clearInterval(t); }, 100); return; }
      requestAnimationFrame(bak);
    } };
  requestAnimationFrame(bak); })();"""

def kucuk(png):
    im = Image.open(BytesIO(png)).convert("RGB")
    return im, im.convert("L").resize((54, 117))

def fark(a, b):
    return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean)

PERDE_RENK = ((0xF1, 0xF6, 0xFB), (0x0B, 0x14, 0x24))   # açık ve koyu perde zemini (K-89)

def perde_mi(im):
    """Perde: düz perde zemini (açık #F1F6FB ya da koyu #0B1424) + ortada söz markası. Görüntünün %93'ünden fazlası aynı perde
    rengindeyse perde sayılır."""
    k = im.resize((86, 186)); px = list(k.get_flattened_data()) if hasattr(k, 'get_flattened_data') else list(k.getdata())
    return any(sum(1 for r, g, b in px if abs(r - R) < 6 and abs(g - G) < 6 and abs(b - B) < 6) / len(px) > 0.93 for R, G, B in PERDE_RENK)

def acik_mi(im):
    k = im.convert("L").resize((43, 93)); return ImageStat.Stat(k).mean[0] > 150

def film(pg, url, ad, hazir_sec, gecikme_ms=0):
    """url'yi açar, görüntüleri alır; durum listesi [(başlangıç ms, süre ms, görüntü)] döner"""
    if gecikme_ms:
        def yavas(route):
            time.sleep(gecikme_ms / 1000)
            try: route.continue_()
            except Exception: pass
        pg.route(f"http://127.0.0.1:{PORT}/**", yavas)
    pg.goto("about:blank")
    t0 = time.time(); pg.goto(url, wait_until="commit")
    kareler = []; son_degisim = 0.0
    while time.time() - t0 < SURE_SN:
        t = (time.time() - t0) * 1000
        try: png = pg.screenshot(timeout=3000)
        except Exception: pg.wait_for_timeout(20); continue
        im, g = kucuk(png)
        if not kareler or fark(kareler[-1][2], g) > ESIK: son_degisim = t; kareler.append((t, im, g))
        hazir = False
        try: hazir = pg.locator(hazir_sec).count() > 0 and pg.locator("#perde").count() == 0
        except Exception: pass
        if hazir and t - son_degisim >= KIPIRTISIZ_MS: break
        pg.wait_for_timeout(30)
    if gecikme_ms: pg.unroute(f"http://127.0.0.1:{PORT}/**")
    bitis = (time.time() - t0) * 1000
    durumlar = [(t, (kareler[i + 1][0] if i + 1 < len(kareler) else bitis) - t, im) for i, (t, im, _) in enumerate(kareler)]
    # ilk boyamadan önceki kare (WebKit'te düz siyah, Chromium'da about:blank beyazı) durum sayılmaz: sayfa henüz hiçbir şey
    # boyamadı; telefonda bu anı kabuğun açılış görseli örter
    duz = lambda im: ImageStat.Stat(im.convert("L")).stddev[0] < 1 and ImageStat.Stat(im.convert("L")).mean[0] in (0.0, 255.0)
    while len(durumlar) > 1 and duz(durumlar[0][2]): durumlar.pop(0)
    # yavaş ağda perdenin altında beliren ilerleme çizgisi perdeyle aynı durumdur: art arda perde kareleri birleşir
    birlesik = []
    for t, sure, im in durumlar:
        if birlesik and perde_mi(im) and perde_mi(birlesik[-1][2]): birlesik[-1] = (birlesik[-1][0], birlesik[-1][1] + sure, birlesik[-1][2])
        else: birlesik.append((t, sure, im))
    durumlar = birlesik
    # perde kalktıktan sonraki 1 sn'lik ölçüm bitsin (film kıpırtısız 1 sn'de durur; ölçüm sayfada sürer)
    try: pg.wait_for_function("() => !window.__acilis || window.__acilis.kalkti === null || window.__acilis.olcum >= 10", timeout=3000)
    except Exception: pass
    try: olc = pg.evaluate("() => window.__acilis")
    except Exception: olc = None
    print(f"    {ad}: {len(durumlar)} durum · " + " → ".join(f"{t:.0f} ms ({s:.0f} ms{', perde' if perde_mi(im) else ''})" for t, s, im in durumlar)
          + (f" · kalkış {olc['kalkti']:.0f} ms, kayma {olc['kayma']}" if olc and olc.get("kalkti") else ""))
    if FILM:
        os.makedirs(FILM, exist_ok=True)
        w, h = 129, 280
        serit = Image.new("RGB", (max(1, len(durumlar)) * (w + 6), h), "#888")
        for i, (_, _, im) in enumerate(durumlar): serit.paste(im.resize((w, h)), (i * (w + 6), 0))
        serit.save(os.path.join(FILM, f"{ad}.png"))
    return durumlar, olc

PROFIL_TEMA = """async (t) => { const d = await new Promise((ok, no) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); q.onerror = no; });
  const p = await new Promise((ok, no) => { const r = d.transaction('profile').objectStore('profile').getAll(); r.onsuccess = () => ok(r.result[0]); r.onerror = no; });
  p.ui.theme = t;
  await new Promise((ok, no) => { const x = d.transaction('profile', 'readwrite'); x.objectStore('profile').put(p); x.oncomplete = ok; x.onerror = no; }); d.close();
  try { localStorage.setItem('dw:tema', t); } catch (e) {} }"""

def kapi(ad, durumlar, olc, en_cok=2, koyu=False):
    if OLCUM: return
    check(len(durumlar) <= en_cok, f"{ad}: açılışta en çok {en_cok} durum ({len(durumlar)})")
    if olc is not None:
        check(olc.get("kalkti") is not None and olc.get("olcum", 0) >= 10 and not olc.get("kayma"), f"{ad}: perde kalktıktan sonraki 1 sn'de yer/boyut değişen ana öğe 0 ({olc.get('kayma')}, {olc.get('olcum')} ölçüm)")
    if koyu:
        acik = [t for t, _, im in durumlar if acik_mi(im)]
        check(not acik, f"{ad}: koyu temada açık renkli görüntü 0, perde dahil ({len(acik)})")

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    HAZIR = "[data-tab=today]"
    sonuc = {}
    with sync_playwright() as p:
        # girişsiz: ilk ekran giriş
        b, ctx = launch(p); ctx.add_init_script(DONDUR); ctx.add_init_script(KAYMA); pg = new_page(ctx)
        d, o = film(pg, base, "girissiz", "text=Almancayı gerçek hayat için öğren"); kapi("girişsiz", d, None); sonuc["girissiz"] = len(d)
        # kurulumsuz: giriş yapılmış, kurulum bitmemiş
        pg.click("summary"); pg.fill("#em", "test@example.com"); pg.fill("#pw", "e2e-pass"); pg.click("button[type=submit]")
        pg.wait_for_selector("text=Hoş geldin"); pg.wait_for_load_state("networkidle")
        d, o = film(pg, base, "kurulumsuz", "text=Hoş geldin"); kapi("kurulumsuz", d, None); sonuc["kurulumsuz"] = len(d)
        b.close()
        # soğuk: servis işçisi kapalı (önbellek yok), giriş yapılmış öğrenci
        b, ctx = launch(p); ctx.add_init_script(DONDUR); ctx.add_init_script(KAYMA); pg = new_page(ctx)
        login_onboard(pg, PORT); pg.wait_for_selector(HAZIR); pg.wait_for_load_state("networkidle")
        d, o = film(pg, base + "#/today", "soguk", HAZIR); kapi("soğuk", d, o); sonuc["soguk"] = (len(d), o)
        # yavaş ağ: aynı öğrenci, her yanıt 400 ms gecikmeli
        d, o = film(pg, base + "#/today", "yavas", HAZIR, gecikme_ms=400); kapi("yavaş ağ", d, o); sonuc["yavas"] = (len(d), o)
        # kitap yolu (telefondaki varsayılan; e2e'de bayrakla): Bugün'ün kitap ekranı
        pg.evaluate("() => sessionStorage.setItem('e2e-kitap-yolu', '1')")
        d, o = film(pg, base + "#/today", "kitapyolu", "[data-test=kitap-bugun]"); kapi("kitap yolu", d, o); sonuc["kitapyolu"] = (len(d), o)
        pg.evaluate("() => sessionStorage.removeItem('e2e-kitap-yolu')")
        # koyu tema kayıtlı (cihaz açık temada)
        pg.evaluate(PROFIL_TEMA, "dark")
        d, o = film(pg, base + "#/today", "koyu", HAZIR); kapi("koyu tema", d, o, koyu=True); sonuc["koyu"] = (len(d), o)
        b.close()
        # sistem koyu, kayıt yok (K-89): cihaz koyu temada, uygulamada tema seçilmemiş; perde ve ilk ekran sistemden koyu
        b, ctx = launch(p, color_scheme="dark"); ctx.add_init_script(DONDUR); ctx.add_init_script(KAYMA); pg = new_page(ctx)
        login_onboard(pg, PORT); pg.wait_for_selector(HAZIR); pg.wait_for_load_state("networkidle")
        pg.evaluate("() => { try { const t = localStorage.getItem('dw:tema'); if (t === 'light' || t === 'dark') localStorage.removeItem('dw:tema'); } catch (e) {} }")
        d, o = film(pg, base + "#/today", "sistemkoyu", HAZIR); kapi("sistem koyu, kayıt yok", d, o, koyu=True); sonuc["sistemkoyu"] = (len(d), o)
        b.close()
        # sıcak: servis işçisi açık, önbelleği dolu (ikinci açılış)
        b, ctx = launch(p, service_workers="allow"); ctx.add_init_script(DONDUR); ctx.add_init_script(KAYMA); pg = new_page(ctx)
        login_onboard(pg, PORT); pg.wait_for_selector(HAZIR)
        pg.wait_for_function("() => navigator.serviceWorker && navigator.serviceWorker.controller !== undefined", timeout=10000)
        pg.wait_for_load_state("networkidle"); pg.goto(base + "#/today"); pg.wait_for_selector(HAZIR); pg.wait_for_load_state("networkidle")
        d, o = film(pg, base + "#/today", "sicak", HAZIR); kapi("sıcak", d, o); sonuc["sicak"] = (len(d), o)
        b.close()
    if FILM:
        with open(os.path.join(FILM, "ozet.json"), "w", encoding="utf-8") as f: json.dump(sonuc, f, ensure_ascii=False, default=str, indent=1)
    srv.shutdown(); finish()

if __name__ == "__main__":
    main()
