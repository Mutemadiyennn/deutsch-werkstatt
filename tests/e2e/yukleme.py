"""
DN-2 §4 (PM-030) — yükleme bütçesi:
  ilk açılış ≤ 2 sn · ekran geçişi ≤ 300 ms · hiçbir yükleme göstergesi 10 sn'den uzun kalmaz (takılırsa hata + "Tekrar dene").
  D-130: kabuk açılırken yükleme policy.paket.yukleme_ekrani_ms'den uzun sürerse yükleme ekranı (iskelet + "Yükleniyor…")
  görünür; hiçbir an ekran boş kalmaz (JS ve içerik yavaş inerken örneklenir; DOM'la birlikte boyanmış ekran da). JS hiç inmezse
  iskelet 8 sn sonra "Tekrar dene" bağlantısını gösterir (betiksiz).
  python3 tests/e2e/yukleme.py [--browser webkit] [--device "iPhone 15"]
CI makinesi gerçek iPhone değildir; sınırlar bu yüzden CI için de geçerli üst sınırdır (gerçek cihaz kontrol listesi ayrıca).
"""
import json, os, time
# Boyanmış ekranın görüntüsü JS beklerken alınır. Playwright ekran görüntüsünden önce document.fonts.ready'yi bekler; WebKit bu sözü
# belge yüklenince (bekletilen modül betiği inince) çözer, yani görüntü bekleme bitene dek alınamaz (KAPI toplu u: "0 görüntü").
# Uygulamada web yazı tipi yok (sistem yazı tipi), bekleme ölçülen pikselleri değiştirmez; sürücü süreci bu ortamı başlarken okur.
os.environ.setdefault("PW_TEST_SCREENSHOT_NO_FONTS_READY", "1")
from playwright.sync_api import sync_playwright
from common import sekme_kok, serve, launch, new_page, login_onboard, check, finish

PORT = 4188
SC = "sc:telefon:01-arzttermin"
POLICY = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "web", "src", "policy.json"), encoding="utf-8"))
YUKLEME_EKRANI_MS = POLICY["paket"]["yukleme_ekrani_ms"]

# ekranın o anki hâli: ["yukleniyor" (görünür aria-busy), "icerik" (görünür başlık/düğme/metin), "bos" (#app görünür bir şey taşımıyor),
#   kabuk opaklığı]. İskelet çizgileri biçimsizse (CSS uygulanmamış: hesaplanmış arka plan yok) yükleme ekranı sayılmaz (inceleme #348
#   öneri 1). Opaklık: iskeletin kabı (main > .stack) ilk karede ve devirde tam görünür olmalı (P2-2: giriş animasyonu yeniden başlamaz).
# K-48: açılışta yükleme ekranı perdedir (#perde: kabuk rengi + söz markası; uygulamanın üstünde, ilk ekran bitince kalkar). Perde
#   biçimsizse (satır içi stil uygulanmamış: sabit konum ya da zemin yok) yükleme ekranı sayılmaz; opaklığı kalkana dek tam olmalı.
EKRAN_HALI = """() => { const pd = document.getElementById('perde');
  if (pd && !pd.classList.contains('kalkiyor')) { const s = getComputedStyle(pd);
    if (s.position === 'fixed' && s.backgroundColor !== 'rgba(0, 0, 0, 0)' && pd.getBoundingClientRect().height > 0) return ['yukleniyor', +s.opacity]; }
  const a = document.getElementById('app'); if (!a) return ['bos', 1];
  const gor = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0; };
  const bicimli = (e) => { const sk = [...e.querySelectorAll('.skeleton')];
    return !sk.length || sk.some((k) => getComputedStyle(k).backgroundImage !== 'none' && k.getBoundingClientRect().height >= 12); };
  const yuk = [...a.querySelectorAll('[aria-busy=true]')].filter((e) => gor(e) && bicimli(e));
  if (yuk.length) { const kap = yuk[0].closest('main > .stack'); return ['yukleniyor', kap ? +getComputedStyle(kap).opacity : 1]; }
  if ([...a.querySelectorAll('h1, h2, h3, button, [data-tab], p, input')].some(gor)) return ['icerik', 1];
  return ['bos', 1]; }"""

def boyali(pg):
    """Boyanmış ekran (DOM değil piksel): ekran görüntüsünde en sık rengin payı. Düz tek renk (beyaz ya da yalnız zemin) ≥ 0,995."""
    from io import BytesIO
    from PIL import Image
    im = Image.open(BytesIO(pg.screenshot(timeout=3000))).convert("RGB").resize((195, 422))
    renk = im.getcolors(195 * 422) or []
    return 1 - max(n for n, _ in renk) / (195 * 422) if renk else 0.0

def bos_ekran_yok(pg, url, ad, hedef, tut_ms=1500, desenler=("**/assets/*.js",)):
    """url'yi açar; `desenler`e uyan istekleri tut_ms kadar bekletir (yavaş ağ/yavaş cihaz) ve hedef görünene kadar ~50 ms'de bir
    ekranı örnekler. Kapı: yukleme_ekrani_ms'den sonra hiçbir örnek boş değil; bekleme sırasında yükleme ekranı görüldü; bekleme
    sırasında boyanmış ekran düz tek renk değil (2 ekran görüntüsü); iskelet her örnekte tam opak (devirde titreme yok)."""
    tutulan = []
    for d in desenler: pg.route(d, lambda route: tutulan.append(route))
    pg.goto("about:blank")
    ornek = []; t0 = time.time(); pg.goto(url, wait_until="commit")
    birakildi = False; goruntu = []
    while time.time() - t0 < 15:
        t = (time.time() - t0) * 1000
        if not birakildi and t >= tut_ms:
            for d in desenler: pg.unroute(d)
            for r in tutulan:
                try: r.continue_()
                except Exception: pass
            birakildi = True
        try: hal, opak = pg.evaluate(EKRAN_HALI)
        except Exception: hal = None   # gezinme sürerken bağlam yok (HTML henüz gelmedi); örnek sayılmaz
        if hal: ornek.append((t, hal, opak))
        # bekleme sırasında iki kez boyanmış ekranı örnekle (yükleme ekranı DOM'da varken)
        if hal == "yukleniyor" and not birakildi and t >= YUKLEME_EKRANI_MS and len(goruntu) < 2 and (not goruntu or t - goruntu[-1][0] >= 400):
            try: goruntu.append((t, boyali(pg)))
            except Exception as e: print("    ekran görüntüsü alınamadı:", e)
        if birakildi and hal == "icerik" and pg.locator(hedef).count(): break
        pg.wait_for_timeout(50)
    bos = [t for t, h, _ in ornek if h == "bos" and t >= YUKLEME_EKRANI_MS]
    yuk = [t for t, h, _ in ornek if h == "yukleniyor"]
    soluk = [(t, o) for t, h, o in ornek if h == "yukleniyor" and o < 0.99]
    print(f"    {ad}: {len(ornek)} örnek, yükleme ekranı {len(yuk)}, boş {len(bos)} (ilk örnek {ornek[0][0]:.0f} ms); boyalı pay "
          + ", ".join(f"{t:.0f} ms {p:.3f}" for t, p in goruntu) if ornek else f"    {ad}: örnek yok")
    check(bool(yuk) and min(yuk) <= YUKLEME_EKRANI_MS + 150, f"{ad}: bekleme sırasında yükleme ekranı (perde) {YUKLEME_EKRANI_MS} ms içinde görünür")
    check(not bos, f"{ad}: {YUKLEME_EKRANI_MS} ms'den sonra boş ekran yok" + (f" (boş: {', '.join(f'{t:.0f}' for t in bos[:5])} ms)" if bos else ""))
    check(bool(goruntu) and all(p >= 0.005 for _, p in goruntu), f"{ad}: bekleme sırasında boyanmış ekran düz tek renk değil (perdenin söz markası çizildi; {len(goruntu)} görüntü)")
    check(not soluk, f"{ad}: perde her örnekte tam opak, devirde yeniden solup belirmiyor" + (f" (soluk: {', '.join(f'{t:.0f} ms {o:.2f}' for t, o in soluk[:5])})" if soluk else ""))
    check(pg.locator(hedef).count() > 0, f"{ad}: bekleme bitince ekran açıldı ({hedef})")

def js_inmez(pg, url):
    """JS hiç inmezse (ağ kesik): iskelet sonsuza dek kalmaz; 8–10 sn içinde "Tekrar dene" bağlantısı görünür (DN-2 §4; #348 P2-1).
    Erken de görünmez (yavaş ama gelen ağda uyarı yanıltmasın)."""
    pg.route("**/assets/*.js", lambda route: route.abort())
    pg.goto("about:blank"); t0 = time.time(); pg.goto(url, wait_until="commit")
    uyari = pg.locator("[data-kabuk-uyari] a:has-text('Tekrar dene')")
    pg.wait_for_timeout(2000)
    check(not uyari.is_visible(), "JS inmezken 2. sn'de 'Tekrar dene' henüz görünmüyor (iskelet sürüyor)")
    dt = None
    while time.time() - t0 < 10.5:
        if uyari.is_visible(): dt = time.time() - t0; break
        pg.wait_for_timeout(100)
    check(dt is not None and dt <= 10.5, f"JS inmezken 'Tekrar dene' {dt:.1f} sn'de görünür (≤ 10)" if dt else "JS inmezken 10 sn içinde 'Tekrar dene' görünmedi (sonsuz iskelet)")
    if dt:
        bx = uyari.bounding_box()
        check(bx and bx["height"] >= 44, f"'Tekrar dene' dokunma alanı ≥ 44 pt ({bx and bx['height']:.0f})")
        pg.unroute("**/assets/*.js")
        uyari.click(); pg.wait_for_selector("main h1, main h2, [data-tab]", timeout=10_000); pg.wait_for_selector("#perde", state="detached", timeout=10_000)
        check(pg.locator("[data-kabuk-uyari]").count() == 0, "'Tekrar dene' sayfayı yeniden yükledi, uygulama açıldı ve uyarı kalktı")

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        # 1) ilk açılış (önbelleksiz yeni bağlam): ilk anlamlı ekran
        b, ctx = launch(p); pg = new_page(ctx)
        t0 = time.time(); pg.goto(base); pg.wait_for_selector("main h1, main h2, [data-tab]"); first = (time.time() - t0) * 1000
        check(first <= 2000, f"ilk açılış {first:.0f} ms (≤ 2000)")
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        # 2) ekran geçişi (sekmeler, içerik önbellekte)
        # her hedefin seçicisi yalnızca o ekranda var (önceki ekranda eşleşip sahte geçiş vermesin). Süre sayfanın içinde
        # ölçülür: dokunuştan hedef içeriğin DOM'a girişine (dom) ve çizildiği ilk kareye (kare) kadar; Playwright'ın
        # tıklama hazırlığı ve süreçler arası gecikme sayılmaz
        # Hedef 3 sekmeleri (PM-084 md. 3): Köy, Ben, Yol, Bugün. Yol'un haritası Bugün'de de (yalnız bugünle) çizilir; Yol'a özgü
        # işaret, hafta kartlı Yol kökü (A1: `.hr-yolsayfa`; Bugün `.hr-bugun`). Ayarlar artık sekme değil: Ben'deki "Ayarlar" düğmesinden açılır, aynı bütçeyle ölçülür.
        # her satır: (ad, dokunulan öğe, hedef ekranın işareti, ölçümden önce durulan sekme)
        TABS = [("koy", "[data-tab=koy]", "[data-test=koy]", "today"), ("ben", "[data-tab=ben]", "[data-test=ben]", "today"),
                ("yol", "[data-tab=yol]", ".hr-yolsayfa[data-test=yol]", "koy"), ("ayarlar", "[data-test=ayarlar-ac]", "[data-test=goal]", "ben"),
                ("today", "[data-tab=today]", "[data-test=next-activity]", "koy")]
        # Kapı (PM-044.7, D-096): her sekme için 5 geçiş; DOM'a giriş sert sınır (≤300 ms, her geçiş), ilk kare 5 geçişin
        # ORTANCASI ≤300 ms (paylaşılan CI koşucusunda tek en kötü ölçüm kapı olmaz; en kötü değer rapora yazılır)
        def measure(n=5, tabs=TABS):
            out = []
            for tab, dugme, sel, other in tabs:
                for _ in range(n):
                    # PM-133 md. 1: sekme son konumunu açar; ölçülen sekmenin son konumu kökü olsun
                    if dugme.startswith("[data-tab="): sekme_kok(pg, tab)
                    pg.click(f"[data-tab={other}]"); pg.wait_for_selector(sel, state="detached"); pg.wait_for_selector(dugme); pg.wait_for_timeout(200)
                    dom, frame = pg.evaluate("""async ([dugme, sel]) => {
                      const t0 = performance.now(); let dom = 0;
                      const seen = new Promise((r) => { if (document.querySelector(sel)) { dom = performance.now() - t0; return r(); }
                        const mo = new MutationObserver(() => { if (document.querySelector(sel)) { dom = performance.now() - t0; mo.disconnect(); r(); } });
                        mo.observe(document.body, { childList: true, subtree: true }); });
                      document.querySelector(dugme).click();
                      await seen; await new Promise((r) => requestAnimationFrame(() => r()));
                      return [dom, performance.now() - t0]; }""", [dugme, sel])
                    out.append((tab, dom, frame))
            return out
        res = measure()
        # PM-060.1: 5 ölçümün en iyi 3'ünün ortancası (CI makinesindeki tek seferlik gecikme kapıyı düşürmesin; bütçe aynı 300 ms)
        med = lambda xs: sorted(xs)[:3][1] if len(xs) >= 3 else sorted(xs)[len(xs) // 2]
        per = {t[0]: [f for tt, _, f in res if tt == t[0]] for t in TABS}
        print("    geçişler (dom/kare ms):", ", ".join(f"{t} {d:.0f}/{f:.0f}" for t, d, f in res))
        print("    ortanca kare (ms):", ", ".join(f"{t} {med(v):.0f} (en kötü {max(v):.0f})" for t, v in per.items()))
        worst_dom = max(d for _, d, _ in res)
        worst_med = max(med(v) for v in per.values())
        gate_ok = worst_dom <= 300 and worst_med <= 300
        if not gate_ok:
            # tanı (yalnızca kapı kırmızıyken, günlük için): gölge kapalı ölçüm — yazılımla çizen WebKit'te bulanık gölge pahalı
            try:
                pg.add_style_tag(content="*{box-shadow:none!important;text-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}")
                d5 = measure(2); print("    tanı, gölge/bulanık cam kapalı:", ", ".join(f"{t} {d:.0f}/{f:.0f}" for t, d, f in d5))
            except Exception as e: print("    tanı koşmadı:", e)
        check(worst_dom <= 300, f"ekran geçişi DOM'a giriş en kötü {worst_dom:.0f} ms (≤ 300, her geçiş)")
        check(worst_med <= 300, f"ekran geçişi ilk kare (5 ölçümün en iyi 3'ünün ortancası) en kötü sekmede {worst_med:.0f} ms (≤ 300; PM-060.1)")
        # bayrak PR'ı md. 9 (PM 7061394696 md. 5): akış ekranı (ayrı parça, `import()`) açılışı — "sonra ≤ 1 sn" (phases/05 md. 5).
        # İlk açılış parçayı da yükler (rapora yazılır); sonraki 4 açılışın ortancası ve en kötüsü ≤ 1000 ms; hedef 1. günün akışı
        akis = []
        for _ in range(5):
            pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=next-activity]"); pg.wait_for_timeout(200)
            akis.append(pg.evaluate("""async () => { const t0 = performance.now();
              const seen = new Promise((r) => { const mo = new MutationObserver(() => { if (document.querySelector('[data-test=akis], [data-test=akis-degil]')) { mo.disconnect(); r(); } });
                mo.observe(document.body, { childList: true, subtree: true }); });
              location.hash = '#/akis/1'; await seen; await new Promise((r) => requestAnimationFrame(() => r()));
              return [performance.now() - t0, !!document.querySelector('[data-test=akis]')]; }"""))
        print("    akış açılışı (ms):", ", ".join(f"{t:.0f}" for t, _ in akis))
        sonra = sorted(t for t, _ in akis[1:])
        check(all(ok for _, ok in akis), "akış ekranı 1. günün akışıyla açıldı (akis-degil değil)")
        check(sonra[len(sonra) // 2] <= 1000 and sonra[-1] <= 1000, f"akış ekranı sonraki açılışlarda ≤ 1 sn (ortanca {sonra[len(sonra) // 2]:.0f}, en kötü {sonra[-1]:.0f} ms; ilk {akis[0][0]:.0f} ms)")
        b.close()
        # 3) içerik isteği takılırsa: ≤ 10 sn içinde hata + "Tekrar dene" (servis işçisi kapalı: önbellek olmayan ilk kullanım)
        b, ctx = launch(p, service_workers="block"); pg = new_page(ctx)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        # Bugün'ün içerik istekleri (plan, gün dosyaları, sözlük) bitmeden yeniden yükleme yapılmaz: WebKit iptal edilen
        # isteği "access control checks" sayfa hatası olarak bildirir (inceleme #66 P1-5; uygulama hatası değil)
        pg.wait_for_selector("[data-test=next-activity]"); pg.wait_for_load_state("networkidle")
        held = []
        pg.route("**/content/**/scenarios/**", lambda route: held.append(route))  # cevapsız bırak
        # boş sayfadan doğrudan yükle: hash değişimi + reload, uçuştaki istekleri iptal ettirip WebKit'te "access control
        # checks" sayfa hatası üretiyordu (inceleme #66 P1-C); ölçülen şey önbelleksiz ilk açılıştaki takılmadır
        pg.goto("about:blank"); t0 = time.time(); pg.goto(base + f"#/scenario/{SC}")
        try:
            pg.wait_for_selector("button:has-text('Tekrar dene')", timeout=10_500); dt = time.time() - t0
            check(dt <= 10.5, f"takılan içerik: {dt:.1f} sn'de hata + 'Tekrar dene'")
        except Exception:
            check(False, "takılan içerik: 10 sn içinde 'Tekrar dene' görünmedi (sonsuz yükleme)")
        pg.unroute("**/content/**/scenarios/**")
        # bekletilen isteği bırak (Chromium aynı adres için önbellek kilidi tutar; gerçek hayatta istek ya biter ya düşer)
        for r in held:
            try: r.continue_()
            except Exception: pass
        pg.wait_for_timeout(300)
        pg.click("button:has-text('Tekrar dene')")
        try: pg.wait_for_selector("[data-section]", timeout=10_000)
        except Exception: pass
        check(pg.locator("[data-section]").count() == 7, "'Tekrar dene' sonrası ekran yüklendi")
        b.close()
        # 4) D-130 "boş ekran yok" (kabuk açılışı): JS yavaş inerken ilk açılış; giriş yapmış öğrencide JS + içerik yavaşken yeniden açılış
        b, ctx = launch(p); pg = new_page(ctx)
        bos_ekran_yok(pg, base, "ilk açılış (JS 1,5 sn gecikmeli)", "main h1, main h2, [data-tab]")
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]"); pg.wait_for_load_state("networkidle")
        bos_ekran_yok(pg, base + "#/today", "yeniden açılış (JS + içerik 1,5 sn gecikmeli)", "[data-tab=today]", desenler=("**/assets/*.js", "**/content/**"))
        b.close()
        # 5) JS hiç inmez (önbelleksiz, servis işçisi kapalı): betiksiz uyarı + "Tekrar dene" (#348 P2-1)
        b, ctx = launch(p, service_workers="block"); pg = new_page(ctx)
        js_inmez(pg, base)
        b.close()
    srv.shutdown(); finish()

if __name__ == "__main__":
    main()
