"""
K-8a kitap kılığı: altı görünüm (sohbet, liste, tablo, metin, resimli, kart) × durumlar (boş, seçili, doğru, yanlış, yükleniyor,
çevrimdışı, hata) × iki tema (A1, A2) × açık ve koyu; 430×932, güvenli alanlar (üst 59, alt 34) açık. Kılık sahte ünitesiyle
(`#/kitap/ornek/2/B` A1, `/3/B` A2), e2e derlemesi, sahte sunucu. Ölçer (hepsi sayıyla, sonda `check`):
  - adım kendi görünümüyle çizildi mi (`data-gorunum` + gövdedeki görünüm kutusu),
  - kumanda sabitliği: X düğmesi, alt bölge (ana eylem) ve "Devam"ın konumu görünümler arasında aynı (px sapma),
  - yatay taşma, 44 px altı dokunma hedefi, Almanca en büyük yazı mı, ortada 120 px'ten uzun boş bant, iki yana yaslı metin,
  - konsol hatası.
  python3 tests/e2e/v2_kitap_kilik.py [--out docs/v2/qa/kitap/tabaka] [--browser webkit]
"""
import os, json
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont
from common import serve, new_page, login_onboard, arg, check, finish, default_ai

PORT = int(os.environ.get("PORT", "4264"))
OUT = arg("--out", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "docs", "v2", "qa", "kitap", "tabaka"))
TARAYICI = arg("--browser", "chromium")
W, H = 430, 932
GUVENLI = "document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ':root{--safe-top:59px!important;--safe-bottom:34px!important}'; document.head.appendChild(s); });"
DURUMLAR = [("bos", "Boş"), ("secili", "Seçili"), ("dogru", "Doğru"), ("yanlis", "Yanlış"), ("yukleniyor", "Yükleniyor"), ("cevrimdisi", "Çevrimdışı"), ("hata", "Hata")]
# kılık ünitesinde ekran sırası: sohbet 4 madde (0–3), liste 3 (4–6), tablo 4 (7–10), metin 11, resimli 12, kart 13
EKRAN = {"sohbet": 1, "liste": 5, "tablo": 8, "metin": 11, "resimli": 12, "kart": 13}
KAPALI = {"sohbet": "bosluk", "liste": "sec", "tablo": "bosluk", "resimli": "sec"}
AI = {"kip": "normal"}
def ai(task, v):
    if AI["kip"] == "hata": return 500, {"error": {"code": "internal", "message_tr": "Sunucu şu an yanıt vermiyor."}}
    return default_ai(task, v)

def git(pg, unite, ekran, ek=None):
    pg.evaluate("(x) => { for (const k of ['e2e-kitap-bekle', 'e2e-kitap-kirpim-bekle']) sessionStorage.removeItem(k); sessionStorage.setItem('e2e-kitap-ekran', String(x)); }", ekran)
    if ek: pg.evaluate("(k) => sessionStorage.setItem(k, '1')", ek)
    pg.goto("about:blank"); pg.goto(f"http://127.0.0.1:{PORT}/#/kitap/ornek/{unite}/B")
    pg.wait_for_selector("[data-test=kitap-adim], [data-test=kitap-yukleniyor], [data-test=kitap-hata]")
    pg.wait_for_timeout(200)

def cevap(pg):
    e = pg.locator("[data-test=e2e-cevap]")
    return json.loads(e.get_attribute("data-cevap")), int(e.get_attribute("data-basamak"))

def cevapla(pg, tur, dogru):
    c, b = cevap(pg)
    if tur == "bosluk":
        if b == 1:
            if dogru: pg.tap(f".kt-tas[data-tas={json.dumps(c['metin'], ensure_ascii=False)}]")
            else: pg.evaluate("(m) => [...document.querySelectorAll('.kt-tas[data-tas]')].find((x) => x.dataset.tas !== m).click()", c["metin"])
            pg.tap("[data-test=kontrol]")
        elif b == 0:
            if dogru: pg.tap(f".opt[data-secenek={json.dumps(c['metin'], ensure_ascii=False)}]")
            else: pg.evaluate("(m) => [...document.querySelectorAll('.opt[data-secenek]')].find((x) => x.dataset.secenek !== m).click()", c["metin"])
        else: pg.fill("[data-test=answer]", c["metin"] if dogru else "falsch"); pg.tap("[data-test=submit]")
    elif tur == "sec": pg.tap(f".opt[data-secenek='{c['secilen'][0]}']" if dogru else f".opt:not([data-secenek='{c['secilen'][0]}'])")
    pg.wait_for_selector("[data-test=geri-bildirim]"); pg.wait_for_timeout(150)

def secili(pg, tur):
    c, b = cevap(pg)
    if tur == "bosluk" and b == 1: pg.tap(".kt-tas[data-tas] >> nth=0"); return True
    return False

OLC = """() => {
  const kt = document.querySelector('.kt'); if (!kt) return null;
  const r = (s) => { const e = kt.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
  const gor = (e) => { const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && b.bottom > 0 && b.top < innerHeight; };
  const hedef = [...kt.querySelectorAll('button, a, input, textarea')].filter(gor).filter((e) => !e.closest('.kt-harfler'));
  const kucuk = hedef.filter((e) => { const b = e.getBoundingClientRect(); return b.width < 43.5 || b.height < 43.5; }).map((e) => (e.dataset.test || e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height));
  const metin = [...kt.querySelectorAll('p, span, li, button, h2, h3')].filter(gor).filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  let de = 0, tr = 0;
  for (const e of metin) { const f = parseFloat(getComputedStyle(e).fontSize); if (e.closest('[lang=de]')) de = Math.max(de, f); else tr = Math.max(tr, f); }
  const yasla = metin.filter((e) => getComputedStyle(e).textAlign === 'justify').length;
  const tasma = document.documentElement.scrollWidth > innerWidth + 1 || [...kt.querySelectorAll('.kt-g, .kt-g *')].some((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible');
  // boş bant: başlığın altıyla alt bölgenin üstü arasında, görünür yapraklarla örtülmeyen en uzun dikey aralık
  const ust = kt.querySelector('.kt-bas').getBoundingClientRect().bottom;
  const altE = kt.querySelector('.kt-yapis, .kt-sonuc'); const alt = altE ? altE.getBoundingClientRect().top : innerHeight;
  const yap = [...kt.querySelectorAll('*')].filter(gor).filter((e) => !e.children.length || ['IMG', 'svg', 'BUTTON', 'P', 'LI'].includes(e.tagName)).map((e) => e.getBoundingClientRect()).filter((b) => b.bottom > ust && b.top < alt).sort((a, b) => a.top - b.top);
  let y = ust, bant = 0; for (const b of yap) { bant = Math.max(bant, b.top - y); y = Math.max(y, b.bottom); } bant = Math.max(bant, alt - y);
  return { gorunum: kt.dataset.gorunum, kitap: kt.dataset.kitap, kutu: !!kt.querySelector('[data-test^=gorunum-]') || kt.dataset.gorunum === 'resimli',
    x: r('[data-test=kapat]'), alt: r('.kt-govde > .kt-yapis'), devam: r('[data-test=devam]'), medya: r('[data-test=medya-oynat]'),
    kucuk, de, tr, yasla, tasma, bant: Math.round(bant),
    kirpim: r('[data-test=kirpim]') };
}"""

def font(boy):
    for f in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]:
        if os.path.exists(f): return ImageFont.truetype(f, boy)
    return ImageFont.load_default()

def birlestir(gor, kare_dir, satirlar, yok):
    K = 0.5; kw, kh = int(W * K), int(H * K); bas = 40; sol = 120
    img = Image.new("RGB", (sol + kw * len(DURUMLAR) + 8 * len(DURUMLAR), bas + (kh + 8) * len(satirlar)), (236, 240, 246))
    d = ImageDraw.Draw(img); f = font(16)
    for j, (_, ad) in enumerate(DURUMLAR): d.text((sol + j * (kw + 8) + 6, 12), ad, fill=(20, 35, 59), font=f)
    for i, sat in enumerate(satirlar):
        y = bas + i * (kh + 8); d.text((6, y + kh // 2 - 10), sat.replace("-", "\n"), fill=(20, 35, 59), font=f)
        for j, (dur, _) in enumerate(DURUMLAR):
            x = sol + j * (kw + 8); p = os.path.join(kare_dir, f"{gor}-{sat}-{dur}.png")
            if os.path.exists(p): img.paste(Image.open(p).resize((kw, kh)), (x, y))
            else:
                d.rectangle([x, y, x + kw, y + kh], fill=(200, 205, 212))
                neden = yok.get((gor, dur), "bu görünümde yok")
                for k, s in enumerate([neden[i:i + 22] for i in range(0, len(neden), 22)]): d.text((x + 8, y + 12 + k * 20), s, fill=(60, 70, 85), font=font(14))
    img.save(os.path.join(OUT, f"kilik-{gor}.png"))

OLCUM = {}; HATA = []; YOK = {}
os.makedirs(os.path.join(OUT, "kilik-kareler"), exist_ok=True)
KARE = os.path.join(OUT, "kilik-kareler")
with sync_playwright() as p:
    serve(PORT)
    tarayici = getattr(p, TARAYICI).launch()
    satirlar = []
    for tema, unite in (("A1", 2), ("A2", 3)):
        for sema in ("light", "dark"):
            sat = f"{tema}-{'acik' if sema == 'light' else 'koyu'}"; satirlar.append(sat)
            ctx = tarayici.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, has_touch=True, color_scheme=sema, reduced_motion="reduce", locale="tr-TR", service_workers="block")
            ctx.add_init_script(GUVENLI)
            pg = new_page(ctx, ai); login_onboard(pg, PORT)
            pg.on("console", lambda m: HATA.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
            pg.on("pageerror", lambda e: HATA.append(str(e)))
            for gor, ekran in EKRAN.items():
                kare = lambda dur: pg.screenshot(path=os.path.join(KARE, f"{gor}-{sat}-{dur}.png"))
                git(pg, unite, ekran); OLCUM[(gor, sat, "bos")] = pg.evaluate(OLC); kare("bos")
                tur = KAPALI.get(gor)
                if tur:
                    git(pg, unite, ekran)
                    if secili(pg, tur): pg.wait_for_timeout(100); OLCUM[(gor, sat, "secili")] = pg.evaluate(OLC); kare("secili")
                    else: YOK[(gor, "secili")] = "tek dokunuşla cevaplanır; seçili hâl yok"
                    git(pg, unite, ekran); cevapla(pg, tur, True); OLCUM[(gor, sat, "dogru")] = pg.evaluate(OLC); kare("dogru")
                    git(pg, unite, ekran); cevapla(pg, tur, False); OLCUM[(gor, sat, "yanlis")] = pg.evaluate(OLC); kare("yanlis")
                    git(pg, unite, ekran); pg.context.set_offline(True); cevapla(pg, tur, False); pg.wait_for_timeout(150); OLCUM[(gor, sat, "cevrimdisi")] = pg.evaluate(OLC); kare("cevrimdisi"); pg.context.set_offline(False)
                    AI["kip"] = "hata"; git(pg, unite, ekran); cevapla(pg, tur, False)
                    if pg.locator("[data-test=neden]").count(): pg.tap("[data-test=neden]"); pg.wait_for_timeout(400)
                    OLCUM[(gor, sat, "hata")] = pg.evaluate(OLC); kare("hata"); AI["kip"] = "normal"
                else:
                    for dur in ("secili", "dogru", "yanlis", "hata"): YOK[(gor, dur)] = "bilgi adımı: cevap yok, \"Anladım\" ile geçer"
                    git(pg, unite, ekran); pg.context.set_offline(True); pg.wait_for_timeout(150); kare("cevrimdisi"); pg.context.set_offline(False)
                if pg.locator("[data-test=kirpim]").count() or gor in ("sohbet", "liste", "tablo", "resimli"):
                    git(pg, unite, ekran, "e2e-kitap-kirpim-bekle"); kare("yukleniyor")
                else: YOK[(gor, "yukleniyor")] = "kırpımı yok; paket yüklenişi kabuk tabakasında"
            ctx.close()
    tarayici.close()
for gor in EKRAN: birlestir(gor, KARE, satirlar, YOK)

# ---- ölçüm ----
def sapma(anahtar, durum):
    xs = [v[anahtar] for (g, s, d), v in OLCUM.items() if d == durum and v and v.get(anahtar)]
    if not xs: return None
    return max(max(abs(a[i] - b[i]) for i in (0, 1, 2, 3)) for a in xs for b in xs)
bos = {k: v for k, v in OLCUM.items() if k[2] == "bos"}
kendi = sum(1 for v in bos.values() if v and v["kutu"])
print(json.dumps({
  "kare": len(os.listdir(KARE)), "olcum": len(OLCUM), "kendi_gorunumuyle": f"{kendi}/{len(bos)}",
  "sapma_px": {"X": sapma("x", "bos"), "alt_bolge_ust_ayrik": None, "devam_dogru": sapma("devam", "dogru"), "devam_yanlis": sapma("devam", "yanlis")},
  "alt_bolge_alti": sorted({(v["alt"][1] + v["alt"][3]) for v in bos.values() if v and v["alt"]}),
  "tasma": sum(1 for v in OLCUM.values() if v and v["tasma"]), "kucuk_hedef": sorted({x for v in OLCUM.values() if v for x in v["kucuk"]}),
  "almanca_en_buyuk_degil": [f"{k[0]}/{k[1]}/{k[2]}: de {v['de']} tr {v['tr']}" for k, v in OLCUM.items() if v and v["de"] < v["tr"]],
  "bant_120_ustu": [f"{k[0]}/{k[1]}/{k[2]}: {v['bant']}" for k, v in OLCUM.items() if v and v["bant"] > 120],
  "iki_yana": sum(v["yasla"] for v in OLCUM.values() if v), "konsol_hata": len(HATA), "hata_ornek": HATA[:3],
  "kirpim_boy_resimli": sorted({v["kirpim"][3] for k, v in OLCUM.items() if k[0] == "resimli" and v and v["kirpim"]}),
}, ensure_ascii=False, indent=1))
check(kendi == len(bos), "her adım kendi görünümüyle")
check(sapma("x", "bos") == 0, "X düğmesi her görünümde aynı yerde")
check((sapma("devam", "dogru") or 0) == 0, "Devam her görünümde aynı yerde")
check(not any(v and v["tasma"] for v in OLCUM.values()), "yatay taşma yok")
check(not HATA, "konsol hatası yok")
finish()
