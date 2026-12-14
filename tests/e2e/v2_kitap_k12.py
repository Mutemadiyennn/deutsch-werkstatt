"""
K-12 tabakası ve uçtan uca denetim: ünite sonu (geçti, eşik altı), bölüm ve gün sonu. Sahte ünite, sahte sunucu, e2e derlemesi;
430×932, güvenli alan 59/34, açık ve koyu. Oynatma yardımcıları K-4 tabakasından (`v2_kitap_tabaka.py`) aynen alınır (dosya
değişmez). Ölçümler: Almanca başlık en büyük yazı, 120 px'ten uzun boş bant, 44 px altı hedef, tek ana eylem, konsol hatası.
  python3 tests/e2e/v2_kitap_k12.py [--out docs/v2/qa/kitap/tabaka] [--aile unite-sonu,bolum-sonu] [--hareket] [--rastgele 300]
--rastgele N: her ailenin ilk hâlinde (açık tema) ekrana N saniye rastgele dokunur; ekrandan çıkılırsa ekrana yeniden oynanarak
dönülür. Konsol ve sayfa hatası 0, ekran boş kalmaz (BASLAT "İlk teslimde uzman düzeyi" md. 6).
"""
import os, random, sys, time
from playwright.sync_api import sync_playwright
from v2_kitap_ortak import KAYDIR, yoksun_ekle

_yol = os.path.join(os.path.dirname(os.path.abspath(__file__)), "v2_kitap_tabaka.py")
_g = {"__file__": _yol, "__name__": "k4_tabaka"}
sys.argv_k12 = list(sys.argv)
exec(compile(open(_yol, encoding="utf-8").read().split("\nAILELER = [")[0], _yol, "exec"), _g)
serve, new_page, login_onboard, check, finish, arg = (_g[k] for k in ("serve", "new_page", "login_onboard", "check", "finish", "arg"))
from common import BROWSER, DEVICE
oyna, ai, GUVENLI, TANIMA_YOK, MIK_YOK, W, H = (_g[k] for k in ("oyna", "ai", "GUVENLI", "TANIMA_YOK", "MIK_YOK", "W", "H"))
PORT = int(os.environ.get("PORT", "4264")); _g["PORT"] = PORT
OUT = arg("--out", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "docs", "v2", "qa", "kitap", "tabaka"))
HAREKET = "--hareket" in sys.argv
RASTGELE = float(arg("--rastgele", "0"))
HEDEFLER = """() => {
  const h = [...document.querySelectorAll('a[href], button, summary, [role=tab], [role=button]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; });
  if (!h.length) return null;
  const e = h[Math.floor(Math.random() * h.length)]; const r = e.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}"""

def rastgele(pg, ad, kok, ulas, konsol, sure):
    """`sure` saniye görünen hedeflere rastgele dokunur; ekrandan çıkılırsa `ulas` ile yeniden oynanır."""
    random.seed(12); son = time.time() + sure; n = 0; donus = 0; once = len(konsol)
    while time.time() < son:
        if not pg.locator(kok).count():
            pg.wait_for_timeout(300)
            if not pg.locator(kok).count():
                donus += 1; ulas(pg); pg.wait_for_selector(kok, timeout=30000); continue
        h = pg.evaluate(HEDEFLER)
        if h is None: pg.wait_for_timeout(200); continue
        try: pg.mouse.click(h[0], h[1])
        except Exception: pass
        n += 1
        pg.wait_for_timeout(random.choice((40, 120, 250)))
        if random.random() < 0.15: pg.evaluate(KAYDIR, random.choice((-400, 400)))
    yeni = konsol[once:]
    check(not yeni, f"rastgele dokunma {ad}: {n} dokunma, {sure:.0f} sn, ekrana {donus} kez yeniden oynandı, konsol/sayfa hatası {len(yeni)} {yeni[:2]}")
    if not pg.locator(kok).count(): ulas(pg); pg.wait_for_selector(kok, timeout=30000)
    bos = pg.evaluate("(k) => (document.querySelector(k)?.innerText || '').trim().length", kok)
    check(bos > 0, f"rastgele dokunma {ad}: ekran boş kalmadı ({bos} harf)")

OLC = """(kok) => {
  const r = document.querySelector(kok); if (!r) return null;
  const gor = (e) => { const s = getComputedStyle(e); const b = e.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && b.width > 0 && b.height > 0; };
  let enBuyuk = { boy: 0, de: false, metin: '' };
  for (const e of r.querySelectorAll('h1,h2,h3,p,span,b,dd,li,button')) {
    if (!gor(e) || !e.innerText || !e.innerText.trim() || e.closest('[aria-hidden=true]')) continue;
    const boy = parseFloat(getComputedStyle(e).fontSize);
    if (boy > enBuyuk.boy) enBuyuk = { boy, de: !!e.closest('[lang=de]'), metin: e.innerText.trim().slice(0, 40) };
  }
  // dikey boş bant: görünür öğelerin kapladığı satırlar dışında kalan en uzun aralık (güvenli alanlar hariç)
  const dolu = new Uint8Array(innerHeight);
  for (const e of r.querySelectorAll('*')) { if (!gor(e)) continue; const s = getComputedStyle(e);
    const yaprak = e.children.length === 0 || e.tagName === 'svg' || ['BUTTON', 'P', 'H1', 'H2', 'LI', 'DD', 'DT'].includes(e.tagName);
    if (!yaprak || e.closest('svg') && e.tagName !== 'svg') continue;
    const b = e.getBoundingClientRect(); for (let y = Math.max(0, Math.floor(b.top)); y < Math.min(innerHeight, Math.ceil(b.bottom)); y++) dolu[y] = 1; }
  let bant = 0, n = 0; for (let y = 59; y < innerHeight - 34; y++) { if (dolu[y]) n = 0; else bant = Math.max(bant, ++n); }
  const kucuk = [...r.querySelectorAll('button, a, [role=button]')].filter(gor).map((e) => e.getBoundingClientRect()).filter((b) => b.height < 44 || b.width < 44).length;
  const ana = [...r.querySelectorAll('.btn.primary')].filter(gor).length;
  const yon = [...r.querySelectorAll('p,li,h2')].filter(gor).map((e) => e.innerText.trim()).filter(Boolean);
  const yineleme = yon.length - new Set(yon).size;
  return { enBuyuk, bant, kucuk, ana, yineleme };
}"""

def olc(pg, kok, ad, de=True):
    o = pg.evaluate(OLC, kok)
    if o is None: check(False, f"{ad}: {kok} yok"); return
    if de: check(o["enBuyuk"]["de"], f"{ad}: en büyük yazı Almanca ({o['enBuyuk']['boy']:.0f} px, \"{o['enBuyuk']['metin']}\")")
    check(o["bant"] <= 120, f"{ad}: en uzun boş bant {o['bant']} px (≤120)")
    check(o["kucuk"] == 0, f"{ad}: 44 px altı hedef {o['kucuk']}")
    check(o["ana"] == 1, f"{ad}: tek ana eylem ({o['ana']})")
    check(o["yineleme"] == 0, f"{ad}: yinelenen yazı {o['yineleme']}")
    return o

def unite_sonuna(pg, gecti=True):
    oyna(pg, "A", dogru=True); pg.tap("[data-test=bolum-bitir]"); pg.wait_for_function("() => location.hash.includes('/TEST')")
    oyna(pg, "TEST", dogru=gecti)
    pg.tap("[data-test=bolum-bitir]"); pg.wait_for_selector("[data-test=unite-sonu]")

def unite_sonuna_yeniden(pg):
    """rastgele dokunmada ekrandan çıkılınca: A bölümü zaten bitti, yalnız test yeniden oynanır"""
    oyna(pg, "TEST", dogru=True); pg.tap("[data-test=bolum-bitir]"); pg.wait_for_selector("[data-test=unite-sonu]")

def unite_sonu(pg, kare, gecti=True):
    unite_sonuna(pg, gecti)
    if gecti: pg.wait_for_selector("[data-test=sandik][data-durum=acik]")
    pg.wait_for_selector("[data-test=unite-sayilar]"); pg.wait_for_timeout(1400 if HAREKET else 300)
    kok = "[data-test=unite-sonu]"
    o = olc(pg, kok, f"ünite sonu {'geçti' if gecti else 'eşik altı'}")
    # hedef (HEDEF.md md. 6): Brezi hale içinde; Brezi sahnesi ekranın en az dörtte biri, sahne + sandık hapı üst yarıda
    b = pg.evaluate("() => { const e = document.querySelector('[data-test=unite-sonu] .kk-sahne'); const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: r.height }; }")
    s = pg.evaluate("() => { const r = document.querySelector('[data-test=sandik]').getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; }")
    check(b["h"] >= H / 4 - 1 and b["top"] >= 0 and max(b["bottom"], s["bottom"]) <= H / 2 + 40, f"ünite sonu: Brezi sahnesi {b['h']:.0f} px (≥{H/4:.0f}), sahne + sandık üst yarıda ({b['top']:.0f}–{max(b['bottom'], s['bottom']):.0f})")
    poz = pg.get_attribute("[data-test=unite-sonu] [data-test=brezi]", "data-poz")
    check(poz == ("sevinen" if gecti else "cesaretVeren"), f"ünite sonu: Brezi duruma göre ({poz})")
    if gecti: check(pg.locator("[data-test=unite-hedefler]").count() == 1, "ünite sonu: kitap halkası ve \"artık yapabiliyorsun\" satırı")
    else: check(pg.locator("[data-test=unite-tekrar]").count() == 1 and pg.locator("[data-test=unite-esik]").count() == 1, "ünite sonu eşik altı: test yeniden ana eylem, eşik yazılı")
    kare("gecti" if gecti else "kaldi")

def bolum_sonu(pg, kare, dogru=True):
    oyna(pg, "A" if dogru else "TEST", dogru=dogru); pg.wait_for_selector("[data-test=bolum-ozet]"); pg.wait_for_timeout(1400 if HAREKET else 400)
    ad = f"bölüm sonu {'hepsi doğru' if dogru else 'zor geçti'}"
    olc(pg, "[data-test=bolum-sonu]", ad)
    aday = pg.eval_on_selector_all("[data-test=uc-cumle] button", "(l) => l.map((e) => [e.innerText, parseFloat(getComputedStyle(e).fontSize)])")
    check(all(b >= 20 for _, b in aday), f"{ad}: aday Almancası ≥20 px ({min([b for _, b in aday] or [0]):.0f})")
    check(not any(__import__('re').match(r"^\w\s*[-–—:]\s", t) for t, _ in aday), f"{ad}: etiket satırı aday değil ({len(aday)} aday)")
    # üç cümle seçimi kilitlenmez: liste hazır seçili açılır, başka cümleye dokunmak en eski seçimin yerine onu alır
    say = "() => { const l = [...document.querySelectorAll('[data-test=uc-cumle] button')]; return { n: l.length, kilit: l.filter((e) => e.disabled).length, secili: l.filter((e) => e.getAttribute('aria-pressed') === 'true').map((e) => e.innerText.trim()), tek: l.filter((e) => e.innerText.trim().split(/\\s+/).length < 2).length }; }"
    d = pg.evaluate(say)
    check(d["kilit"] == 0 and d["tek"] == 0, f"{ad}: kilitli aday 0, tek sözcüklü aday 0 ({d['n']} aday, {len(d['secili'])} seçili)")
    # K-125: en çok altı aday; her aday en çok on iki sözcük (tam konuşma aday değil)
    check(d["n"] <= 6 and all(len(t.split()) <= 12 for t, _ in aday), f"{ad}: aday ≤ 6, her biri ≤ 12 sözcük ({d['n']} aday)")
    if d["n"] > 3:
        check(pg.locator("[data-test=uc-ipucu]").count() == 1, f"{ad}: üçten çok adayda 'değiştirmek için dokun' satırı")
        yeni = pg.inner_text("[data-test=uc-cumle] button[aria-pressed=false] >> nth=0").strip()
        pg.click("[data-test=uc-cumle] button[aria-pressed=false] >> nth=0"); pg.wait_for_timeout(150)
        d2 = pg.evaluate(say)
        check(len(d2["secili"]) == 3 and yeni in d2["secili"] and d["secili"][0] not in d2["secili"], f"{ad}: dördüncü cümleye dokununca seçildi, en eski seçim bırakıldı (seçili {len(d2['secili'])})")
        pg.click("[data-test=uc-cumle] button[aria-pressed=true] >> nth=0"); pg.wait_for_timeout(150)
        check(len(pg.evaluate(say)["secili"]) == 2, f"{ad}: seçili cümleye dokununca bırakıldı")
    t = pg.get_attribute("[data-test=bolum-ozet-kok]", "data-tepki"); check(t == ("hepsi" if dogru else "zor"), f"{ad}: Brezi tepkisi {t}")
    kare("hepsi-dogru" if dogru else "zor")

ULAS = {"bolum-sonu": ("[data-test=bolum-sonu]", lambda pg: oyna(pg, "A", dogru=True)),
        "unite-sonu": ("[data-test=unite-sonu]", lambda pg: unite_sonuna_yeniden(pg))}
AILE = {"bolum-sonu": [lambda pg, kare: bolum_sonu(pg, kare, True), lambda pg, kare: bolum_sonu(pg, kare, False)],
        "unite-sonu": [lambda pg, kare: unite_sonu(pg, kare, True), lambda pg, kare: unite_sonu(pg, kare, False)]}
SECIM = arg("--aile")
AILELER = [a for a in AILE if not SECIM or a in SECIM.split(",")]

with sync_playwright() as p:
    serve(PORT)
    os.makedirs(OUT, exist_ok=True)
    # K-21 düzeltme 3: denetim `--browser webkit` ve E2E_DEVICE verir; bu test eskiden hep Chromium açıyordu (kutlama ekranları
    # iPhone motorunda sınanmıyordu). Cihaz verilirse onun ölçüsü ve kullanıcı aracısı; verilmezse eskisi gibi 430×932.
    if BROWSER == "chromium": tarayici = p.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
    else: tarayici = getattr(p, BROWSER).launch()
    CIHAZ_AYAR = {}
    if DEVICE:
        CIHAZ_AYAR = {k: v for k, v in p.devices[DEVICE].items() if k in ("user_agent", "is_mobile")}
        # ölçü çerçevesi cihazın ekranıdır (uygulama iPhone kabuğunda tam ekran açılır); Safari ölçüsü (`viewport`) araç çubuklarını
        # düşer ve hedefin oranlarını (HEDEF md. 6: sahne + sandık üst yarıda) kabukta olmayan bir yüksekliğe göre ölçerdi
        # (Python'daki cihaz tanımında ekran ölçüsü yok; denetimin üç cihazı burada, başka cihazda Safari ölçüsü)
        _ekran = {"iPhone 15": (393, 852), "iPhone 15 Pro Max": (430, 932), "iPhone 16 Pro Max": (440, 956)}
        W, H = _ekran.get(DEVICE) or (p.devices[DEVICE]["viewport"]["width"], p.devices[DEVICE]["viewport"]["height"]); _g["W"], _g["H"] = W, H
    print(f"  tarayıcı: {BROWSER}{' · ' + DEVICE if DEVICE else ''} · {W}×{H}")
    for aile in AILELER:
      for adim in AILE[aile]:
        for tema, sema in (("acik", "light"), ("koyu", "dark")):
            ctx = tarayici.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, has_touch=True, color_scheme=sema, **CIHAZ_AYAR,
                                       reduced_motion="no-preference" if HAREKET else "reduce", locale="tr-TR", service_workers="block")
            ctx.add_init_script(GUVENLI); ctx.add_init_script(TANIMA_YOK); ctx.add_init_script(MIK_YOK); yoksun_ekle(ctx)
            if BROWSER == "chromium": ctx.grant_permissions(["microphone"])  # WebKit bu izni tanımaz; mikrofon zaten MIK_YOK ile reddedilir
            pg = new_page(ctx, ai); konsol = []
            # Chromium, sayfaya henüz dokunulmadan gelen titreşimi engeller ve bunu konsola hata diye yazar. Bu test ekranı adresle doğrudan
            # (dokunuşsuz) açtığı için kutlamanın titreşimi bazen dokunuştan önce gelir; öğrenci bu ekrana hep dokunarak varır ve iPhone'da
            # navigator.vibrate yoktur. Uygulama hatası değil: ayrı sayılır (ön uçuş 6 Aralık 21:10'da bu satırla kırmızı verdi).
            pg.on("console", lambda m, k=konsol: k.append(m.text) if m.type == "error" and "Blocked call to navigator.vibrate" not in m.text else None); pg.on("pageerror", lambda e, k=konsol: k.append(str(e)))
            login_onboard(pg, PORT)
            def kare(durum, aile=aile, tema=tema, pg=pg):
                pg.evaluate("() => document.fonts && document.fonts.ready"); pg.wait_for_timeout(120)
                pg.screenshot(path=os.path.join(OUT, f"k12-{aile}-{durum}-{tema}.png"))
            try:
                adim(pg, kare)
                if RASTGELE and tema == "acik" and adim is AILE[aile][0]:
                    rastgele(pg, aile, ULAS[aile][0], ULAS[aile][1], konsol, RASTGELE)
            except Exception as e: check(False, f"{aile} {tema}: {str(e)[:200]}")
            check(not konsol, f"{aile} {tema}: konsol hatası {len(konsol)} {konsol[:2]}")
            ctx.close()
    tarayici.close()
finish()
