"""
K-5 kitap yolu uçtan uca (sahte raf, sahte ünite; açık depoda kitap içeriği yok):
  - bayrak kapalı: Yol ve Bugün eskisi gibi (kitap haritası yok); bayrak açık: Yol'da 34 kart (A1 14 + A2 20), eski gün öğesi 0
  - iki hatta birer ünite: Yol → ünite → gün → ders → gün sonu → ünite ekranı (gün bitti işaretli); "yakında" kartı açıklama verir
  - indirme: çubuk ve MB, yarıda kesme ve kaldığı dosyadan sürdürme, kota, indirilmeden çevrimiçi oynama, çevrimdışı ve inmemiş boş hâl
  - Bugün: "Bugünün dersi" ana hattın kaldığı günü, altında ikinci hat
  - yedek: dışa aktar → temizle → geri yükle → aynı yüzde ve aynı kaldığı gün; bozuk dosyada veri değişmez
  - her ekranda: yatay taşma, 44 px altı hedef, güvenli alan (59/34), Almanca başlık en büyük yazı, 120 px'ten uzun boş bant; konsol hatası 0
  --tabaka DIR: Yol haritası, ünite ekranı, indirme, Bugün kartı ve yedeğin bütün durumları, açık ve koyu, 430×932
  python3 tests/e2e/v2_kitap_yol.py [--tabaka docs/v2/qa/kitap/tabaka] [--onek k12] [--browser webkit]
"""
import io, json, os, re, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
from common import ROOT, serve, launch, new_page, check, finish, arg, login_onboard, raf_bagla, ERR, BROWSER

PORT = int(os.environ.get("PORT", "4271"))
BASE = f"http://127.0.0.1:{PORT}/"
RAF = "https://raf.test"
W, H = 430, 932
TABAKA = arg("--tabaka")
ONEK = arg("--onek") or "k12"   # K-12: tabaka adları k12-* (eski k5-* yerine)
UST, ALT = 59, 34
GUVENLI = "document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ':root{--safe-top:59px!important;--safe-bottom:34px!important}'; document.head.appendChild(s); });"
BAYRAK = "try { sessionStorage.setItem('e2e-kitap-yolu', '1'); } catch (e) {}"
TANIMA_YOK = "try { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; } catch (e) {}"
# ortamın yetenekleri (WebKit denetim ortamı yerel tarayıcıdan farklı olabilir): kırmızıda tanı için yazılır
ORTAM = """() => ({ onLine: navigator.onLine, konusmaSesi: 'speechSynthesis' in window, mikrofon: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
  kayit: typeof MediaRecorder !== 'undefined', depo: !!(navigator.storage && navigator.storage.estimate), onbellek: typeof caches !== 'undefined' })"""

# sahte ünite: packages/shared/src/kitapOrnek.ts (bu depo için yazıldı) → A1 ders 1 ve A2 ünite 1
ORNEK = json.loads(subprocess.check_output(["node", "--experimental-strip-types", "--no-warnings", "-e",
    "import('./packages/shared/src/kitapOrnek.ts').then((m) => process.stdout.write(JSON.stringify(m.KITAP_ORNEK)))"], cwd=ROOT))
def paket(seviye, unite):
    p = json.loads(json.dumps(ORNEK)); p["seviye"] = seviye; p["unite"] = unite
    p["baslik_de"] = {("A1", 1): "Probe: Hallo", ("A1", 2): "Probe: Familie", ("A2", 1): "Probe: Unterwegs", ("A2", 2): "Probe: Arbeit"}.get((seviye, unite), "Probe")
    return p
PAKETLER = {f"{s.lower()}/u{u:02d}/paket.json": paket(s, u) for s, u in (("A1", 1), ("A1", 2), ("A1", 3), ("A2", 1), ("A2", 2))}

def dosyalar(p):
    """uygulamanın uniteDosyalari kuralı (sahte ünite için)"""
    out = []
    def ekle(y):
        if y not in out: out.append(y)
    for b in p["bolumler"]:
        for n in b["kb_sayfa"]: ekle(f"a1/cilt1b/sayfa/p{n:03d}.webp" if p["seviye"] == "A1" else f"a2/sayfa/kb/{n:03d}.webp")
        for n in b["ub_sayfa"]: ekle(f"a1/cilt1b/sayfa/p{n:03d}.webp" if p["seviye"] == "A1" else f"a2/sayfa/ub/{n:03d}.webp")
        for a in b["adimlar"]:
            for k in ("ses", "video", "altyazi"):
                if (a.get("medya") or {}).get(k): ekle(a["medya"][k])
    return out

def dizin(hazir=(("A1", 1), ("A1", 2), ("A1", 3), ("A2", 1), ("A2", 2))):
    u = []
    for s, n in (("A1", 14), ("A2", 20)):
        for i in range(1, n + 1):
            if (s, i) in hazir:
                p = PAKETLER[f"{s.lower()}/u{i:02d}/paket.json"]
                ids = {a["id"]: a for b in p["bolumler"] for a in b["adimlar"]}
                gun = [{"gun": g["gun"], "rol": g["rol"], "adim": len(g["adimlar"]), "dakika": round(sum(ids[x]["sure_sn"] for x in g["adimlar"]) / 60)} for g in p["gunler"]]
                u.append({"seviye": s, "unite": i, "baslik_de": p["baslik_de"], "paket": True, "gunler": gun, "adim": len(ids), "dakika": sum(g["dakika"] for g in gun),
                          "dosya": len(dosyalar(p)), "mb": 12.4, "ozet": {"bolum": len(p["bolumler"]), "kelime": len(p["kelimeler"]), "hedef": len(p["hedefler_tr"])}})
            else:
                u.append({"seviye": s, "unite": i, "baslik_de": f"Probe {i}", "paket": False})
    return {"surum": 1, "uniteler": u}

def webp():
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (800, 1131), (250, 250, 246)); d = ImageDraw.Draw(im)
    for y in range(80, 1100, 44): d.rectangle([60, y, 740 if y % 3 else 420, y + 14], fill=(205, 210, 220))
    b = io.BytesIO(); im.save(b, "WEBP", quality=60); return b.getvalue()
WEBP = webp()
CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization, Range", "Access-Control-Expose-Headers": "X-Raf, Content-Length"}

class Raf:
    """sahte raf: dizin, paketler, sayfa görüntüleri, sahte ses baytları. `kopuk`: bu dosyalar bağlantı kopmuş gibi; `bekle`: yanıtsız kalır; `dizin_hata`: dizin 500"""
    def __init__(self, dz=None):
        self.dz = dz or dizin(); self.kopuk = set(); self.bekle = set(); self.dizin_hata = False; self.istek = []; self.kapali = False
    def __call__(self, route):
        req = route.request
        if req.method == "OPTIONS": return route.fulfill(status=204, headers=CORS)
        yol = req.url[len(RAF) + 1:].split("?")[0]
        if self.kapali: return route.abort("internetdisconnected")  # çevrimdışı (set_offline yönlendirilen isteği kesmez)
        self.istek.append(yol)
        if yol == "saglik.txt": return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "text/plain"}, body="ok")
        if yol in self.bekle: return  # yanıt hiç gelmez (iniyor hâli)
        if yol in self.kopuk: return route.abort("connectionreset")
        if yol == "kayit.json": return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "application/json"}, body="{}")
        if yol == "kitap/dizin.json":
            if self.dizin_hata: return route.fulfill(status=500, headers={**CORS, "X-Raf": "1"}, body="")
            return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "application/json"}, body=json.dumps(self.dz))
        if yol in PAKETLER: return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "application/json"}, body=json.dumps(PAKETLER[yol]))
        if yol.endswith(".webp"): return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "image/webp"}, body=WEBP)
        if yol.endswith((".mp3", ".mp4", ".vtt")): return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "application/octet-stream"}, body=b"\0" * 4096)
        # gerçek rafta `kitap/koy.json` vardır (K-14a); kitap yolu testlerinin sahte rafı da boş bir Köy dosyası verir
        # (yoksa Köy sekmesine her dokunuş konsola 404 yazar). Köy'ün kendi testleri kendi verisini verir (v2_koy_kitap.py).
        if yol == "kitap/koy.json": return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "application/json"}, body='{"surum": 1, "mekanlar": [], "konusmalar": []}')
        # gerçek rafta `kitap/ses/dizin.json` vardır (kesit dizini, K-27c): sahte raf da boş bir dizin verir
        # (yoksa her ünite açılışı konsola 404 yazar). Boş dizinde hiçbir kesit dosyası istenmez: ses bugünkü yolla okunur.
        if yol == "kitap/ses/dizin.json": return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "application/json"}, body='{"surum": 1, "paketler": {}}')
        return route.fulfill(status=404, headers={**CORS, "X-Raf": "1"}, body="")

META_YAZ = """async ([k, v]) => { const d = await new Promise((ok, no) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); q.onerror = no; });
  await new Promise((ok, no) => { const t = d.transaction('meta', 'readwrite'); const s = t.objectStore('meta'); if (v === null) s.delete(k); else s.put({ key: k, value: v }); t.oncomplete = ok; t.onerror = no; }); d.close(); }"""
META_OKU = """async (k) => { const d = await new Promise((ok, no) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); q.onerror = no; });
  const v = await new Promise((ok, no) => { const t = d.transaction('meta').objectStore('meta').get(k); t.onsuccess = () => ok(t.result ? t.result.value : null); t.onerror = no; }); d.close(); return v; }"""
META_ONEK_SIL = """async (o) => { const d = await new Promise((ok, no) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); q.onerror = no; });
  await new Promise((ok, no) => { const t = d.transaction('meta', 'readwrite'); const s = t.objectStore('meta'); const r = s.openCursor();
    r.onsuccess = () => { const c = r.result; if (!c) return; if (o.some((x) => String(c.key).startsWith(x))) c.delete(); c.continue(); }; t.oncomplete = ok; t.onerror = no; }); d.close(); }"""
def ilerleme_yaz(pg, s, u, ids):
    pg.evaluate(META_YAZ, [f"kitap:{s}:u{u:02d}", {"surum": 1, "adimlar": {i: {"tamam": True, "deneme": 1, "sure_sn": 30, "ilk": 1, "son": 1} for i in ids}}])
def gun_ids(p, sira): return sorted(p["gunler"], key=lambda g: g["gun"])[sira]["adimlar"]
def tum_ids(p): return [a["id"] for b in p["bolumler"] for a in b["adimlar"]]

# ekran ölçüsü: yatay taşma, 44 px altı hedef, güvenli alan, Almanca başlık en büyük yazı, ortada 120 px'ten uzun boş bant, köşeli parantezli yapım notu
OLC = (r"""(kok) => {
  const k = document.querySelector(kok); if (!k) return null;
  const gorunur = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('[hidden]'); };
  const hedef = [...k.querySelectorAll('button, a[href], input:not([type=file]), summary')].filter(gorunur);
  const kucuk = hedef.filter((e) => { const r = e.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; }).map((e) => (e.innerText || e.getAttribute('aria-label') || e.tagName).slice(0, 24) + ' ' + Math.round(e.getBoundingClientRect().width) + '×' + Math.round(e.getBoundingClientRect().height));
  const ust = UST_, alt = innerHeight - ALT_;
  const kesik = hedef.filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && (r.top < ust - 0.5 || r.bottom > alt + 0.5) && getComputedStyle(e.closest('.ku-alt') || e).position !== 'static' && !!e.closest('.ku-alt, .tabbar'); })
    .map((e) => (e.innerText || e.tagName).slice(0, 20));
  const boy = (e) => parseFloat(getComputedStyle(e).fontSize);
  const yazili = [...k.querySelectorAll('*')].filter((e) => gorunur(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  let enBuyuk = null; for (const e of yazili) if (!enBuyuk || boy(e) > boy(enBuyuk)) enBuyuk = e;
  // ekranın görünen kısmında yazısı ya da kutusu olmayan dikey bant (üst 59 ve alt sabit bölge dışında)
  const kutular = [...k.querySelectorAll('li, section, header, a, button, h1, h2, p, .kb-kart, .ku-indir, .ku-yuzde')].filter(gorunur).map((e) => e.getBoundingClientRect()).filter((r) => r.bottom > ust && r.top < alt);
  const altSinir = Math.min(alt, Math.max(ust, ...kutular.map((r) => r.bottom)));
  let bos = 0, y = Math.max(ust, k.getBoundingClientRect().top); for (const r of [...kutular].sort((a, b) => a.top - b.top)) { if (r.top > y) bos = Math.max(bos, r.top - y); y = Math.max(y, r.bottom); }
  const metin = k.innerText;
  // kontrast (AA): yazının rengi ile ilk opak zemini; 24 px ve üstü (ya da 19 px kalın) için 3, öbürleri için 4,5
  const rgb = (c) => { const m = c.match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 1]; };
  const lum = ([r, g, b]) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  // zemin: ilk opak renk; arada degrade zemin (birincil düğme) varsa onun başlangıç rengi
  const zemin = (e) => { for (let x = e; x; x = x.parentElement) { const st = getComputedStyle(x); const g = x !== document.body && x !== document.documentElement && st.backgroundImage.match(/rgba?\([^)]*\)/); if (g) return rgb(g[0]);
    const c = rgb(st.backgroundColor); if ((c[3] ?? 1) > 0.9) return c; } return rgb(getComputedStyle(document.body).backgroundColor); };
  const dusuk = yazili.filter((e) => !e.closest('.skeleton, [aria-hidden=true]')).map((e) => { const r = lum(rgb(getComputedStyle(e).color)), z = lum(zemin(e)); const o = (Math.max(r, z) + 0.05) / (Math.min(r, z) + 0.05);
    const buyuk = boy(e) >= 24 || (boy(e) >= 18.6 && Number(getComputedStyle(e).fontWeight) >= 700); return { o, esik: buyuk ? 3 : 4.5, t: e.innerText.slice(0, 20) }; })
    .filter((x) => x.o < x.esik).map((x) => `${x.t} ${x.o.toFixed(2)}`);
  return { yatay: document.documentElement.scrollWidth - innerWidth, kucuk, kesik, enBuyukDe: !!enBuyuk && !!enBuyuk.closest('[lang=de]'), enBuyuk: enBuyuk ? enBuyuk.innerText.slice(0, 30) + ' ' + boy(enBuyuk) : '',
    bosBant: Math.round(bos), dusuk, yapimNotu: /\[(biçim|oyun)\s*:/i.test(metin), birincil: k.querySelectorAll('.btn.primary').length };
}""").replace("UST_", str(UST)).replace("ALT_", str(ALT))
DENETIM = {"kontrast": [], "ekran": 0, "almanca_en_buyuk": 0, "tek_eylem": 0, "bos_bant": [], "kucuk": [], "kesik": [], "yapim": [], "yatay": []}
def olc(pg, kok, ad, almanca=True, eylem=True):
    o = pg.evaluate(OLC, kok)
    if not o: check(False, f"{ad}: {kok} yok"); return
    DENETIM["ekran"] += 1
    if not almanca or o["enBuyukDe"]: DENETIM["almanca_en_buyuk"] += 1
    else: ERR.append(f"{ad}: en büyük yazı Almanca değil ({o['enBuyuk']})")
    if not eylem or o["birincil"] <= 1: DENETIM["tek_eylem"] += 1
    else: ERR.append(f"{ad}: birden çok ana eylem ({o['birincil']})")
    if o["bosBant"] > 120: DENETIM["bos_bant"].append(f"{ad} {o['bosBant']}")
    if o["yatay"] > 0: DENETIM["yatay"].append(ad)
    DENETIM["kucuk"] += [f"{ad}: {x}" for x in o["kucuk"]]; DENETIM["kesik"] += [f"{ad}: {x}" for x in o["kesik"]]
    if o["yapimNotu"]: DENETIM["yapim"].append(ad)
    DENETIM["kontrast"] += [f"{ad}: {x}" for x in o["dusuk"]]

def baglam(p, raf, tema="light", bayrak=True):
    b, ctx = launch(p, color_scheme=tema, viewport={"width": W, "height": H})
    ctx.add_init_script(GUVENLI); ctx.add_init_script(TANIMA_YOK); yoksun_ekle(ctx)
    if bayrak: ctx.add_init_script(BAYRAK)
    pg = new_page(ctx)
    konsol = []
    # testin kendi kestiği bağlantılar (kesik indirme, çevrimdışı) konsolda kaynak hatası yazar: uygulama hatası değil, ayrı sayılır.
    # WebKit kesilen isteği "WebKit encountered an internal error" diye yazar: yalnız sahte rafın adresinde ayrı sayılır
    def kesik(m):
        u = str((m.location or {}).get("url", ""))
        return bool(re.search(r"ERR_CONNECTION_RESET|ERR_INTERNET_DISCONNECTED", m.text)) or (u.startswith(RAF) and "WebKit encountered an internal error" in m.text)
    pg.on("console", lambda m: konsol.append(m.text[:160] + " @ " + str((m.location or {}).get("url", ""))[:80]) if m.type == "error" and not kesik(m) else None)
    pg.route(f"{RAF}/**", raf)
    return b, ctx, pg, konsol

def harita(pg, hat="A1"):
    pg.goto(BASE + "#/yol"); pg.wait_for_selector("[data-test=kitap-harita]", timeout=20000)
    if pg.get_attribute("[data-test=kitap-harita]", "data-hat") != hat: pg.click(f"[data-test=hat-{hat}]"); pg.wait_for_selector(f"[data-test=kitap-harita][data-hat={hat}]")

from v2_kitap_ortak import cevapla_basit, yoksun_ekle

def indirme_bekle(pg, durumlar, timeout=20000):
    try: pg.wait_for_function("(d) => { const e = document.querySelector('[data-test=indirme]'); return !!e && d.includes(e.dataset.durum); }", arg=list(durumlar), timeout=timeout)
    except Exception:  # tanı: ekranda ne var (indirme kutusu hangi durumda, ünite ekranı mı, yükleniyor mu, boş hâl mi)
        print("    tanı: indirme beklenen", list(durumlar), "·", pg.url.split("#")[-1], "·", json.dumps(pg.evaluate("""() => ({ indirme: document.querySelector('[data-test=indirme]')?.dataset.durum ?? null,
          ekran: document.querySelector('[data-test=unite-ekrani], [data-test=unite-yukleniyor], [data-test=unite-bos], [data-test=kitap-hata]')?.dataset.test ?? null,
          onLine: navigator.onLine })"""), ensure_ascii=False))
        raise

def gun_bitir(pg):
    """açık gün oturumunu e2e cevaplarıyla sonuna kadar oynar; gün sonu çekmecesine kadar"""
    for _ in range(200):
        pg.wait_for_selector("[data-test=kitap-adim], [data-test=bolum-sonu], [data-test=kitap-hata]", timeout=20000)
        if pg.locator("[data-test=bolum-sonu]").count(): return True
        if pg.locator("[data-test=kitap-hata]").count(): return False
        tur = pg.get_attribute("[data-test=kitap-adim]", "data-tur")
        e = pg.locator("[data-test=e2e-cevap]")
        c = json.loads(e.get_attribute("data-cevap")); bs = int(e.get_attribute("data-basamak"))
        if "[biçim" in pg.inner_text("[data-test=kitap-adim]") or "[oyun" in pg.inner_text("[data-test=kitap-adim]"): DENETIM["yapim"].append(pg.get_attribute("[data-test=kitap-adim]", "data-adim"))
        cevapla_basit(pg, tur, c, bs)
        if tur not in ("bilgi", "konus", "partner"): pg.wait_for_selector("[data-test=geri-bildirim]", timeout=15000)
        if pg.locator("[data-test=devam]").count(): pg.click("[data-test=devam]")
    return False

def akis(p):
    raf = Raf()
    b, ctx, pg, konsol = baglam(p, raf, bayrak=False)
    login_onboard(pg, PORT)
    # 6 Aralık denetim tanısı: ağsız sınama ortamında WebKit `onLine: false` görüyordu; uygulama o zaman dizini ağdan istemez (cihazdaki
    # kopyaya bakar) ve bütün kartlar "yakında" kalır. Bu uygulama kusuru değil, ortam kusurudur: koşunun başında adıyla yazılır.
    print("  ortam:", json.dumps(pg.evaluate(ORTAM), ensure_ascii=False))
    check(pg.evaluate("() => navigator.onLine"), "ortam: tarayıcı çevrimiçi görüyor (false ise sınama ortamı ağsız: dizin istenmez, kartlar 'yakında' kalır)")
    # bayrak kapalı: eski yol
    pg.goto(BASE + "#/yol"); pg.wait_for_selector("[data-test=yol]", timeout=20000)
    check(pg.locator("[data-test=kitap-harita]").count() == 0, "bayrak kapalı: Yol eski hâliyle (kitap haritası yok)")
    pg.goto(BASE + "#/today"); pg.wait_for_selector("[data-test=bugun-yol], .today", timeout=20000)
    check(pg.locator("[data-test=kitap-bugun]").count() == 0, "bayrak kapalı: Bugün eski hâliyle")
    pg.evaluate("() => sessionStorage.setItem('e2e-kitap-yolu', '1')")
    check(raf_bagla(pg, BASE, RAF) == "bagli", "sahte raf bağlandı")
    # bayrak açık: 34 kart
    harita(pg, "A1")
    a1 = pg.locator("[data-test=unite-karti]").count()
    check(pg.locator("[data-test=yol]").count() == 0 and pg.locator(".hr-hk, [data-test=m1-devam]").count() == 0, "bayrak açık: eski gün öğesi 0")
    olc(pg, "[data-test=kitap-harita]", "Yol A1")
    harita(pg, "A2"); a2 = pg.locator("[data-test=unite-karti]").count()
    check((a1, a2) == (14, 20), f"bayrak açık: Yol'da 34 kart (A1 {a1} + A2 {a2})")
    # kartlar önce iskeletle ("yakında") çizilir, dizin raftan gelince durum alır: dizin beklenir (sabit süre değil)
    try: pg.wait_for_function("() => document.querySelector('[data-test=unite-karti]')?.dataset.durum !== 'yakinda'", timeout=10000)
    except Exception: pass
    durumlar = pg.eval_on_selector_all("[data-test=unite-karti]", "(l) => l.map((e) => e.dataset.durum)")
    tamam = durumlar[:2] == ["indir", "indir"] and all(x == "yakinda" for x in durumlar[2:])
    if not tamam:  # tanı: dizin neden gelmedi (istek atıldı mı, ortam çevrimdışı mı görüyor, konsol ne diyor)
        print("    tanı: ortam", json.dumps(pg.evaluate(ORTAM), ensure_ascii=False))
        print("    tanı: rafa giden son istekler", raf.istek[-12:], "· dizin isteği", raf.istek.count("kitap/dizin.json"))
        print("    tanı: cihazdaki dizin kopyası", pg.evaluate(META_OKU, "kitap:dizin:son") is not None, "· konsol", konsol[-5:])
    check(tamam, f"A2: paketli iki ünite 'indir', kalanı 'yakında' ({durumlar[:4]})")
    pg.click("[data-test=unite-karti][data-unite='5'] .ky-dokun"); pg.wait_for_selector("[data-test=yakinda-notu]")
    check(pg.locator("[data-test=kitap-hata]").count() == 0 and pg.url.endswith("#/yol"), "yakında kartı: açıklama, hata değil, sayfa değişmez")
    # iki hatta birer ünite: Yol → ünite → gün → ders → gün sonu → ünite ekranı
    for s in ("A1", "A2"):
        harita(pg, s)
        pg.click(f"[data-test=unite-karti][data-seviye={s}][data-unite='1'] .ky-dokun")
        pg.wait_for_selector("[data-test=unite-ekrani]", timeout=20000)
        olc(pg, "[data-test=unite-ekrani]", f"ünite {s} başlamadı")
        check(pg.inner_text("[data-test=unite-eylem]").startswith("Başla"), f"{s}: ünite ekranında tek ana eylem 'Başla'")
        check(pg.locator("[data-test=gun-satiri]").count() == 7, f"{s}: 7 gün satırı")
        pg.click("[data-test=unite-eylem]")
        check(gun_bitir(pg), f"{s}: 1. gün baştan sona oynandı")
        aday = pg.eval_on_selector_all("[data-test=uc-cumle] button", "(l) => l.map((e) => e.innerText)")
        check(not [x for x in aday if "→" in x or "_" in x], f"{s}: üç cümle adaylarında bulmaca öğesi 0 ({len(aday)} aday)")
        pg.click("[data-test=bolum-bitir]")
        pg.wait_for_selector("[data-test=unite-ekrani]", timeout=20000)
        g1 = pg.get_attribute("[data-test=gun-satiri] >> nth=0", "data-bitti")
        check(g1 == "1" and pg.inner_text("[data-test=unite-eylem]").startswith("Sürdür: 2"), f"{s}: gün sonu → ünite ekranı; 1. gün bitti, eylem 'Sürdür: 2. gün'")
        check(pg.get_attribute("[data-test=unite-ekrani]", "data-evre") == "suruyor", f"{s}: ünite 'sürüyor'")
        harita(pg, s)
        check(pg.get_attribute(f"[data-test=unite-karti][data-seviye={s}][data-unite='1']", "data-durum") == "suruyor", f"{s}: haritada kart 'sürüyor'")
    # Bugün: ana hat A1, altında A2
    pg.goto(BASE + "#/today"); pg.wait_for_selector("[data-test=bugun-dersi]", timeout=20000)
    olc(pg, "[data-test=kitap-bugun]", "Bugün")
    ana = (pg.get_attribute("[data-test=bugun-dersi]", "data-seviye"), pg.get_attribute("[data-test=bugun-dersi]", "data-unite"), pg.get_attribute("[data-test=bugun-dersi]", "data-gun"))
    gun2 = str(sorted(ORNEK["gunler"], key=lambda g: g["gun"])[1]["gun"])
    check(ana == ("A1", "1", gun2), f"Bugün: ana kart A1 ders 1, kaldığı gün ({ana})")
    check(pg.get_attribute("[data-test=ikinci-hat]", "data-seviye") == "A2", "Bugün: altında ikinci hat kartı (A2)")
    check(pg.locator("[data-test=garden-start]").count() == 1 and pg.locator("[data-test=xp-seri]").count() == 1, "Bugün: tekrar ve seri göstergesi yerinde")
    pg.click("[data-test=bugun-surdur]"); pg.wait_for_selector("[data-test=kitap-adim]", timeout=20000)
    check(pg.url.endswith(f"/gun/{gun2}"), "Bugün 'Sürdür' kaldığı günü açar")
    # indirme: yarıda kesme → kaldığı yerden sürdürme
    dos = dosyalar(PAKETLER["a1/u01/paket.json"])
    raf.kopuk = {dos[1]}
    # oynanan günün dosyaları önbellekte: durum "kismi" (yarım indi) ya da "indirilmemis"
    pg.goto(BASE + "#/kitap/A1/1"); indirme_bekle(pg, ("kismi", "indirilmemis"))
    pg.click("[data-test=indir-dugme]"); pg.wait_for_selector("[data-test=indirme][data-durum=kesildi]", timeout=60000)
    raf.kopuk = set(); raf.istek.clear()
    pg.click("[data-test=indir-dugme]"); pg.wait_for_selector("[data-test=indirme][data-durum=hazir]", timeout=60000)
    ikinci = [y for y in raf.istek if not y.endswith(".json") and y != "saglik.txt"]
    check(ikinci == [dos[1]], f"indirme yarıda kesildi, kaldığı dosyadan sürdü (ikinci turda istenen: {ikinci})")
    # kota: ilerleme kaybolmaz, ne yapılacağı yazar
    once = pg.evaluate(META_OKU, "kitap:A1:u01")
    pg.evaluate("() => sessionStorage.setItem('e2e-kitap-kota', '1')")
    pg.goto(BASE + "#/kitap/A2/2"); pg.wait_for_selector("[data-test=indir-dugme]", timeout=20000)
    pg.click("[data-test=indir-dugme]"); pg.wait_for_selector("[data-test=indirme][data-durum=kota]", timeout=60000)
    check("yer" in pg.inner_text("[data-test=indirme]") and pg.evaluate(META_OKU, "kitap:A1:u01") == once, "kota: 'yer kalmadı' yazar, ilerleme değişmez")
    pg.evaluate("() => sessionStorage.removeItem('e2e-kitap-kota')")
    # indirilmeden çevrimiçi oynar (A2 ünite 1 hiç indirilmedi). Sahte A2 ünite 1 ve 2 aynı dosya yollarını taşır: A2 ünite 2'nin
    # "yer yok" denemesinde inen dosyalar ünite 1'i de "hazır" gösterir (WebKit'te bütünü iniyor). Cihazdaki A2 sayfaları silinir
    # (ses ve video yolları A1 sahte ünitesiyle ortak, onlar kalır: durum "kismi").
    pg.evaluate(META_ONEK_SIL, [f"raf:depo:{RAF}/a2/sayfa/", "kitap:indirme:A2"])
    pg.goto(BASE + "#/kitap/A2/1"); indirme_bekle(pg, ("kismi", "indirilmemis"))
    pg.click("[data-test=gun-satiri] >> nth=1"); pg.wait_for_selector("[data-test=kitap-adim]", timeout=20000)
    check(pg.locator("[data-test=kitap-hata]").count() == 0, "indirilmemiş ünite çevrimiçiyken oynar (2. gün açıldı)")
    # çevrimdışı ve inmemiş: net boş hâl (A1 ders 2 hiç açılmadı)
    pg.goto(BASE + "#/yol"); pg.wait_for_selector("[data-test=kitap-harita]")
    ctx.set_offline(True); raf.kapali = True
    pg.evaluate("() => { location.hash = '#/kitap/A1/2'; }"); pg.wait_for_selector("[data-test=unite-bos]", timeout=30000)
    check(pg.get_attribute("[data-test=unite-bos]", "data-neden") == "cevrimdisi", "çevrimdışı ve inmemiş ünite: boş hâl 'Bu ünite cihazda yok'")
    olc(pg, "[data-test=unite-bos]", "ünite çevrimdışı boş", almanca=False)
    pg.evaluate("() => { location.hash = '#/kitap/A1/1'; }"); pg.wait_for_selector("[data-test=unite-ekrani]", timeout=30000)
    # indirme durumu ünite açıldıktan sonra cihazdaki dosyalardan ölçülür: ölçüm beklenir (önceki ünitenin durumu ekranda kalmaz)
    try: indirme_bekle(pg, ("hazir",), 10000)
    except Exception: pass
    check(pg.get_attribute("[data-test=indirme]", "data-durum") == "hazir", "çevrimdışı: indirilen ünite açılır, 'Cihazda hazır'")
    ctx.set_offline(False); raf.kapali = False
    # yedek: dışa aktar → temizle → geri yükle
    pg.goto(BASE + "#/kitap/A1/1"); pg.wait_for_selector("[data-test=unite-ekrani]")
    yuzde, eylem = pg.get_attribute("[data-test=unite-ekrani]", "data-yuzde"), pg.get_attribute("[data-test=unite-eylem]", "data-gun")
    pg.goto(BASE + "#/ben"); pg.wait_for_selector("[data-test=yedek]", timeout=20000)
    olc(pg, "[data-test=yedek]", "yedek", almanca=False, eylem=False)
    with pg.expect_download() as dl: pg.click("[data-test=yedek-disa]")
    yol = os.path.join(tempfile.mkdtemp(), "yedek.json"); dl.value.save_as(yol)
    metin = open(yol, encoding="utf-8").read()
    check(RAF not in metin and "sahte-test-anahtari" not in metin and "test@example.com" not in metin, "yedek: raf adresi, parola ve hesap yok")
    pg.wait_for_selector("[data-test=yedek-son]"); check("Son yedek" in pg.inner_text("[data-test=yedek-son]"), "yedek: son yedeğin tarihi görünür")
    pg.evaluate(META_ONEK_SIL, ["kitap:A", "kitap-oyna:"])
    pg.goto(BASE + "#/kitap/A1/1"); pg.wait_for_selector("[data-test=unite-ekrani]")
    check(pg.get_attribute("[data-test=unite-ekrani]", "data-yuzde") == "0", "yedek: temizlendi (yüzde 0)")
    bozuk = os.path.join(tempfile.mkdtemp(), "bozuk.json"); open(bozuk, "w").write('{"tur":"dw-ilerleme","surum":1,"tarih":"2026-12-06","anahtarlar":{"raf":{}}}')
    pg.goto(BASE + "#/ben"); pg.wait_for_selector("[data-test=yedek]")
    pg.set_input_files("[data-test=yedek-dosya]", bozuk); pg.wait_for_selector("[data-test=yedek-ileti]")
    check(pg.locator("[data-test=yedek-onay]").count() == 0 and pg.evaluate(META_OKU, "kitap:A1:u01") is None, "yedek: bozuk dosya reddedildi, veri değişmedi")
    pg.set_input_files("[data-test=yedek-dosya]", yol); pg.wait_for_selector("[data-test=yedek-onay]")
    pg.click("[data-test=yedek-onayla]"); pg.wait_for_selector("[data-test=yedek-ileti]")
    pg.goto(BASE + "#/kitap/A1/1"); pg.wait_for_selector("[data-test=unite-ekrani]")
    check((pg.get_attribute("[data-test=unite-ekrani]", "data-yuzde"), pg.get_attribute("[data-test=unite-eylem]", "data-gun")) == (yuzde, eylem),
          f"yedek: geri yüklenince aynı yüzde ve aynı kaldığı gün ({yuzde}, {eylem})")
    check(not konsol, "konsol hatası 0" + ("" if not konsol else f": {sorted(set(konsol))[:4]}"))
    b.close()

def tabaka(p):
    os.makedirs(TABAKA, exist_ok=True)
    n = 0
    A1 = PAKETLER["a1/u01/paket.json"]
    for tema in ("light", "dark"):
        ek = "acik" if tema == "light" else "koyu"
        def cek(pg, ad):
            nonlocal n
            pg.wait_for_timeout(450); pg.screenshot(path=os.path.join(TABAKA, f"{ONEK}-{ad}-{ek}.png")); n += 1
            kok = "[data-test=yedek]" if ad.startswith("yedek") else "[data-test=ben]" if ad.startswith("ben") else "[data-test=kitap-harita]" if ad.startswith("yol") else "[data-test=kitap-bugun]" if ad.startswith("bugun") \
                else "[data-test=unite-bos]" if pg.locator("[data-test=unite-bos]").count() else "[data-test=unite-ekrani]"
            olc(pg, kok, f"tabaka {ad} {ek}", almanca=not (ad.startswith("yedek") or ad.startswith("ben") or ad.endswith("raf-yok") or kok.endswith("unite-bos]")), eylem=not ad.startswith("yedek"))
        raf = Raf()
        b, ctx, pg, konsol = baglam(p, raf, tema=tema)
        login_onboard(pg, PORT); raf_bagla(pg, BASE, RAF)
        # Yol haritası: yakında, indir, hazır, sürüyor, bitti, iniyor (A1 1 bitti, 2 sürüyor; A2 1 hazır, 2 iniyor)
        ilerleme_yaz(pg, "A1", 1, tum_ids(A1)); ilerleme_yaz(pg, "A1", 2, gun_ids(A1, 0) + gun_ids(A1, 1))
        pg.evaluate(META_YAZ, ["kitap:indirme:A2:u01", {"durum": "hazir"}])
        harita(pg, "A1"); cek(pg, "yol-a1")
        raf.bekle = {dosyalar(PAKETLER["a2/u02/paket.json"])[2]}
        pg.goto(BASE + "#/kitap/A2/2"); pg.wait_for_selector("[data-test=indir-dugme]"); pg.click("[data-test=indir-dugme]")
        pg.wait_for_selector("[data-test=indirme][data-durum=iniyor]"); pg.wait_for_function("() => (document.querySelector('[data-test=indir-cubuk]')?.getAttribute('aria-valuenow') | 0) > 0", timeout=10000)
        pg.evaluate("() => document.querySelector('[data-test=indirme]').scrollIntoView({ block: 'center' })"); cek(pg, "indirme-iniyor")
        pg.evaluate("() => { location.hash = '#/yol'; }"); pg.wait_for_selector("[data-test=kitap-harita]"); pg.click("[data-test=hat-A2]"); pg.wait_for_selector("[data-test=unite-karti][data-durum=iniyor]"); cek(pg, "yol-a2")
        pg.click("[data-test=unite-karti][data-unite='7'] .ky-dokun"); pg.wait_for_selector("[data-test=yakinda-notu]"); cek(pg, "yol-yakinda")
        b.close()
        # ünite ekranı: başlamadı (indirilmemiş), sürüyor (kesildi), bitti (hazır); kota; Bugün başlamadı
        raf = Raf(); b, ctx, pg, konsol = baglam(p, raf, tema=tema)
        login_onboard(pg, PORT); raf_bagla(pg, BASE, RAF)
        pg.goto(BASE + "#/today"); pg.wait_for_selector("[data-test=bugun-dersi]", timeout=20000); cek(pg, "bugun-baslamadi")
        pg.goto(BASE + "#/kitap/A1/1"); pg.wait_for_selector("[data-test=indirme][data-durum=indirilmemis]"); cek(pg, "unite-baslamadi")
        ilerleme_yaz(pg, "A1", 2, gun_ids(A1, 0) + gun_ids(A1, 1) + gun_ids(A1, 2))
        raf.kopuk = {dosyalar(PAKETLER["a1/u02/paket.json"])[0]}
        pg.goto(BASE + "#/kitap/A1/2"); pg.wait_for_selector("[data-test=indir-dugme]"); pg.click("[data-test=indir-dugme]"); pg.wait_for_selector("[data-test=indirme][data-durum=kesildi]", timeout=60000)
        pg.evaluate("() => document.querySelector('[data-test=indirme]').scrollIntoView({ block: 'center' })"); cek(pg, "indirme-kesildi")
        pg.evaluate("() => document.querySelector('.ku').scrollTo(0, 0)"); cek(pg, "unite-suruyor")
        raf.kopuk = set()
        pg.click("[data-test=indir-dugme]"); pg.wait_for_selector("[data-test=indirme][data-durum=hazir]", timeout=60000)
        pg.evaluate("() => document.querySelector('[data-test=indirme]').scrollIntoView({ block: 'center' })"); cek(pg, "indirme-hazir")
        ilerleme_yaz(pg, "A2", 1, tum_ids(PAKETLER["a2/u01/paket.json"]))
        pg.goto(BASE + "#/kitap/A2/1"); pg.wait_for_selector("[data-test=unite-ekrani][data-evre=bitti]"); cek(pg, "unite-bitti")
        pg.evaluate("() => sessionStorage.setItem('e2e-kitap-kota', '1')")
        pg.goto(BASE + "#/kitap/A2/2"); pg.wait_for_selector("[data-test=indir-dugme]"); pg.click("[data-test=indir-dugme]"); pg.wait_for_selector("[data-test=indirme][data-durum=kota]", timeout=60000)
        pg.evaluate("() => document.querySelector('[data-test=indirme]').scrollIntoView({ block: 'center' })"); cek(pg, "indirme-kota")
        pg.evaluate("() => sessionStorage.removeItem('e2e-kitap-kota')")
        # ünite ekranı: çevrimdışı ve inmemiş (A1 ders 3 hiç açılmadı)
        ctx.set_offline(True); raf.kapali = True
        pg.evaluate("() => { location.hash = '#/kitap/A1/3'; }"); pg.wait_for_selector("[data-test=unite-bos]", timeout=30000); cek(pg, "unite-cevrimdisi")
        ctx.set_offline(False); raf.kapali = False
        b.close()
        # Yol: dizin gelmedi (hata)
        raf = Raf(); raf.dizin_hata = True; b, ctx, pg, konsol = baglam(p, raf, tema=tema)
        login_onboard(pg, PORT); raf_bagla(pg, BASE, RAF)
        harita(pg, "A1"); pg.wait_for_selector("[data-test=harita-hata]"); cek(pg, "yol-hata")
        b.close()
        # Yol: çevrimdışı (dizin bir kez alındı; tarayıcı bağlantısız açılır, son kopya gösterilir)
        raf = Raf(); b, ctx, pg, konsol = baglam(p, raf, tema=tema)
        login_onboard(pg, PORT); raf_bagla(pg, BASE, RAF); harita(pg, "A1")
        ctx.add_init_script("Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false, configurable: true });")
        pg.reload(); pg.wait_for_selector("[data-test=harita-cevrimdisi]", timeout=20000); cek(pg, "yol-cevrimdisi")
        b.close()
        raf = Raf(); b, ctx, pg, konsol = baglam(p, raf, tema=tema)
        login_onboard(pg, PORT); raf_bagla(pg, BASE, RAF)
        ilerleme_yaz(pg, "A1", 1, gun_ids(A1, 0) + gun_ids(A1, 1)); ilerleme_yaz(pg, "A2", 1, gun_ids(PAKETLER["a2/u01/paket.json"], 0))
        pg.goto(BASE + "#/today"); pg.wait_for_selector("[data-test=bugun-dersi]", timeout=20000); pg.wait_for_selector("[data-test=yolda-dinle]", timeout=20000); cek(pg, "bugun-suruyor")
        pg.goto(BASE + "#/ben"); pg.wait_for_selector("[data-test=ben-kitap]", timeout=20000); cek(pg, "ben-ust")
        # yedek: boş, onay, hata, tamam
        pg.goto(BASE + "#/ben"); pg.wait_for_selector("[data-test=yedek]"); pg.evaluate("() => document.querySelector('[data-test=yedek]').scrollIntoView({ block: 'center' })"); cek(pg, "yedek-bos")
        with pg.expect_download() as dl: pg.click("[data-test=yedek-disa]")
        yol = os.path.join(tempfile.mkdtemp(), "y.json"); dl.value.save_as(yol)
        pg.set_input_files("[data-test=yedek-dosya]", yol); pg.wait_for_selector("[data-test=yedek-onay]")
        pg.evaluate("() => document.querySelector('[data-test=yedek]').scrollIntoView({ block: 'center' })"); cek(pg, "yedek-onay")
        bozuk = os.path.join(tempfile.mkdtemp(), "b.json"); open(bozuk, "w").write("{ bozuk")
        pg.click("[data-test=yedek-vazgec]"); pg.set_input_files("[data-test=yedek-dosya]", bozuk); pg.wait_for_selector("[data-test=yedek-ileti]")
        pg.evaluate("() => document.querySelector('[data-test=yedek]').scrollIntoView({ block: 'center' })"); cek(pg, "yedek-hata")
        b.close()
        # raf yok: Bugün ve Yol
        b, ctx, pg, konsol = baglam(p, Raf(), tema=tema)
        login_onboard(pg, PORT)
        pg.goto(BASE + "#/today"); pg.wait_for_selector("[data-test=bugun-raf-yok]", timeout=20000); cek(pg, "bugun-raf-yok")
        b.close()
    print(f"  tabaka: {n} görüntü ({TABAKA})")
    check(n >= 40, f"tabaka: {n} görüntü (açık ve koyu)")

def main():
    serve(PORT)
    with sync_playwright() as p:
        akis(p)
        if TABAKA: tabaka(p)
    d = DENETIM
    print(f"\n  denetim: {d['ekran']} ekran · Almanca başlık en büyük {d['almanca_en_buyuk']}/{d['ekran']} · tek ana eylem {d['tek_eylem']}/{d['ekran']}"
          f" · 120 px'ten uzun boş bant {len(d['bos_bant'])} · 44 px altı hedef {len(set(d['kucuk']))} · güvenli alanda kesik {len(set(d['kesik']))} · yapım notu {len(d['yapim'])} · yatay taşma {len(d['yatay'])}")
    check(not d["bos_bant"], "ortada 120 px'ten uzun boş bant 0" + ("" if not d["bos_bant"] else f": {d['bos_bant']}"))
    check(not d["kucuk"], "44 px altı hedef 0" + ("" if not d["kucuk"] else f": {sorted(set(d['kucuk']))[:6]}"))
    check(not d["kesik"], "güvenli alanda kesik 0" + ("" if not d["kesik"] else f": {sorted(set(d['kesik']))[:6]}"))
    print(f"  kontrast AA altı yazı: {len(d['kontrast'])}", sorted(set(d["kontrast"]))[:12])
    check(not d["kontrast"], f"kontrast AA altı yazı 0 ({len(d['kontrast'])})")
    check(not d["yapim"] and not d["yatay"], f"yapım notu 0, yatay taşma 0 ({d['yapim'][:3]} {d['yatay'][:3]})")

main()
finish()
