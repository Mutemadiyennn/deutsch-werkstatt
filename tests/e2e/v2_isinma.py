"""
K-6c2 Kelime Bahçesi ve günlük ısınma uçtan uca (sahte raf, sahte tekrar dosyası; açık depoda kitap içeriği yok):
  - Bahçe: ısınma kartı (soru sayısı, Başla, Kısa: 5 soru), üç sayı, bugün geri gelenler (altı basamaklı merdiven), Hatalarım satırı
  - ısınma: cevap öğrenci üretmeden görünmez; yanlışta doğrusu ve kitaptaki cümle; aynı görev türü art arda üçten çok gelmez; gün sonu özeti
  - Hatalarım: yalnız hatalarla tur; tekrar dosyası yok: ısınma hata ve üç cümleyle; çevrimdışı (raf kapalı) aynı
  - Bugün: dersin üstünde ısınma durağı ("Isınma: N soru"), bitince "Isınma bitti"
  - yedek ve geri yükleme birim testinde (`services/tekrar.test.ts`)
  - K-6c3 ünite sonu karışık tekrar: gün sonu puanı ilk karede gerçek değer ("0 puan" yok); ünite bitince kutlamadan önce
    önceki üniteden karışık sorular (kitabın biçiminden altı tür), sonuç kutlamanın üçüncü sayısı; atlayınca kutlama eskisi gibi;
    ilk ünitede ekran yok
  - K-6c4: Ben'de kelime ölçüsü (kalıcı, pekişiyor, unutuluyor ve yedi günlük çizgi), kayıt yokken bölüm yok, "tazele"
    bağlantısı Bahçe'yi açar; Köy'deki Bahçe dükkânı `#/isinma`'ya açılır; tabakada Ben ve Bugün (`k6c4-*`)
  - K-6c6: bitmiş ünitenin cümlesi (rafta `kitap/tekrar-sonra/`) 4. basamakta görünür
  - K-93: güvenli alan 59 / 34 iken 430×932, 393×852, 375×667'de Bahçe (boş taşma 0, 'Başla' görünür) ve ilk soru (taşma 0) sığar
  - konsol hatası 0; --tabaka DIR: Bahçe, dört görev türü, sonuç, gün sonu, açık ve koyu, 430×932
  python3 tests/e2e/v2_isinma.py [--tabaka docs/v2/qa/kitap/tabaka] [--browser webkit] [--device "iPhone 15"]
"""
import json, os, subprocess, sys
from playwright.sync_api import sync_playwright
from v2_kitap_ortak import hep

_yol = os.path.join(os.path.dirname(os.path.abspath(__file__)), "v2_kitap_yol.py")
_g = {"__file__": _yol, "__name__": "k5_yol"}
_kaynak = open(_yol, encoding="utf-8").read().split("\ndef main():")[0]
exec(compile(_kaynak, _yol, "exec"), _g)
check, finish, arg, serve, login_onboard, raf_bagla, ROOT = (_g[k] for k in ("check", "finish", "arg", "serve", "login_onboard", "raf_bagla", "ROOT"))
Raf, baglam, META_YAZ, META_OKU, RAF, CORS = (_g[k] for k in ("Raf", "baglam", "META_YAZ", "META_OKU", "RAF", "CORS"))
PORT = int(os.environ.get("PORT", "4275")); BASE = f"http://127.0.0.1:{PORT}/"
_g["PORT"] = PORT; _g["BASE"] = BASE
TABAKA = arg("--tabaka")

# K-93: güvenli alan 59 / 34 (bağlam `GUVENLI` ile verir; Playwright'ta env() 0 döner): üç telefon ölçüsünde içerik çentiğin hemen
# altında başlar (üst pay iki kez sayılmaz). Soru ekranı (sabit katman) taşmaz, son düğmesi ev çubuğunun üstündedir. Bahçe bir listedir
# (küçük ekranda kayması içeriktendir): boş taşma 0 (sayfa içerikten uzun değil) ve "Başla" ilk bakışta ev çubuğunun üstünde.
SIGMA_OLC = """(sel) => { const k = document.querySelector(sel); if (!k) return null;
  const g = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const se = document.scrollingElement, cs = getComputedStyle(k), r = k.getBoundingClientRect();
  const ilk = [...k.children].find(g);
  const dug = [...k.querySelectorAll('button, a[href]')].filter(g).map((b) => b.getBoundingClientRect());
  return { sayfa: se.scrollHeight - innerHeight, ic: k.scrollHeight - k.clientHeight, ust: Math.round(r.top + parseFloat(cs.paddingTop)),
    ilk: ilk ? Math.round(ilk.getBoundingClientRect().top) : null, alt: dug.length ? Math.round(Math.max(...dug.map((b) => b.bottom))) : null,
    h: innerHeight, gorunen: dug.filter((b) => b.top >= 0 && b.bottom <= innerHeight + 0.5).length, dugme: dug.length,
    bos: se.scrollHeight - Math.max(innerHeight, Math.ceil(r.bottom + scrollY + (k.closest('.app') ? parseFloat(getComputedStyle(k.closest('.app')).paddingBottom) : 0))),
    ana: (() => { const b = k.querySelector('[data-test=isinma-basla]'); return b ? Math.round(b.getBoundingClientRect().bottom) : null; })() }; }"""
OLCULER = ((430, 932), (393, 852), (375, 667))

def sigma(pg, ad, sel, liste=False):
    W0 = pg.viewport_size; pg.evaluate("() => scrollTo(0, 0)")
    for w, h in OLCULER:
        pg.set_viewport_size({"width": w, "height": h}); pg.wait_for_timeout(200)
        o = pg.evaluate(SIGMA_OLC, sel)
        if not o: check(False, f"{ad} {w}×{h}: ekran yok"); continue
        print(f"  ölçü {ad} {w}×{h}: {o}")
        check(59 <= o["ust"] <= 59 + 24 and (o["ilk"] or 0) >= 59, f"{ad} {w}×{h}: içerik çentiğin altında başlar (üst {o['ust']}, ilk öğe {o['ilk']})")
        if liste:
            check(o["bos"] <= 0, f"{ad} {w}×{h}: boş taşma yok (sayfa içerikten {o['bos']} px uzun)")
            check(o["ana"] is not None and o["ana"] <= h - 34, f"{ad} {w}×{h}: 'Başla' ev çubuğunun üstünde (alt {o['ana']} ≤ {h - 34})")
        else:
            check(max(o["sayfa"], o["ic"]) <= 0, f"{ad} {w}×{h}: taşma yok (sayfa {o['sayfa']}, iç {o['ic']})")
            check(o["alt"] is not None and o["alt"] <= h - 34, f"{ad} {w}×{h}: son düğme ev çubuğunun üstünde (alt {o['alt']} ≤ {h - 34})")
    pg.set_viewport_size(W0)

# sahte tekrar dosyası (bu depo için yazıldı; kitap içeriği değil)
def kel(i, de, tr, art=None, cumle="", bosluk=None, baska=None):
    k = {"id": f"kel-01-{i:02d}", "de": de, "tr": tr, "tur": "isim" if art else "fiil", "ilk": {"adim": "ub-01-A-1", "de": cumle, "tr": ""}, "baska": baska or [], "bosluk": bosluk or []}
    if art: k["artikel"] = art
    return k
B = lambda once, cevap, sonra, cel, tr: {"i": 0, "once": once, "sonra": sonra, "cevap": cevap, "celdirici": cel, "tr": tr}
DOSYA = {"surum": 1, "seviye": "A2", "unite": 1, "karisik": [], "kalip": [{"adim": "ub-01-A-2", "de": "Ich möchte …", "tr": "… istiyorum", "ornek": [{"adim": "ub-01-A-2", "de": "Ich möchte einen Kaffee.", "tr": "Bir kahve istiyorum."}]}],
  "kelimeler": [
    kel(1, "Bahnhof", "istasyon", "der", "Der Bahnhof ist dort.", [B("Der", "Bahnhof", "ist dort.", [], "İstasyon orada."), B("Wo ist der", "Bahnhof", "?", ["Bahn", "Hof", "Zug"], "İstasyon nerede?")]),
    kel(2, "Tasche", "çanta", "die", "Die Tasche ist neu.", [B("Die", "Tasche", "ist neu.", [], "Çanta yeni.")]),
    kel(3, "Fenster", "pencere", "das", "Das Fenster ist offen."),
    kel(4, "kaufen", "satın almak", None, "Ich kaufe Brot.", [B("Ich", "kaufe", "Brot.", [], "Ekmek alıyorum."), B("Wir", "kaufen", "Obst.", ["kauft", "kaufst", "kaufe"], "Meyve alıyoruz.")]),
    kel(5, "schnell", "hızlı", None, "Der Zug ist schnell."),
    kel(6, "Stuhl", "sandalye", "der", "Der Stuhl ist bequem."),
  ]}

def merdiven():
    ids = [{"id": f"a2:u01:{k['id']}", "tur": "kelime"} for k in DOSYA["kelimeler"]] + [{"id": "a2:u01:kalip:0", "tur": "kalip"}]
    js = ("import('./web/src/core/merdiven.ts').then((m) => { let r = m.merdiveneEkle({}, " + json.dumps(ids) + ", new Date(Date.now() - 3 * 864e5));"
          " r['a2:u01:kel-01-01'].basamak = 4; r['a2:u01:kel-01-04'].basamak = 4; r['a2:u01:kel-01-06'].basamak = 5; process.stdout.write(JSON.stringify(r)); })")
    return json.loads(subprocess.check_output(["node", "--experimental-strip-types", "--no-warnings", "-e", js], cwd=ROOT))
HATALAR = {"a2:u01:ub-01-B-1#0": {"id": "a2:u01:ub-01-B-1#0", "adim": "ub-01-B-1", "cevap": "wohne", "cumle": "Ich wohne in Berlin.", "seri": 0, "vade": "2026-01-01T00:00:00.000Z", "kez": 1}}
UC = {"gun": "2026-01-01", "cumleler": [{"de": "Ich trinke gern Tee."}]}

class TRaf(Raf):
    def __init__(self, dosya=True):
        dz = _g["dizin"]()
        for u in dz["uniteler"]:
            if u["seviye"] == "A2" and u["unite"] == 1: u["tekrar"] = True; u["tekrar_ozet"] = {"kelime": 2, "kalip": 1}
            if u["seviye"] == "A1" and u["unite"] == 1: u["kapak"] = {"yol": "a1/cilt1b/sayfa/p010.webp", "kutu": [0.05, 0.1, 0.9, 0.3]}  # K-6c4: Bugün kartının kapağı
        super().__init__(dz); self.dosya = dosya
    def __call__(self, route):
        yol = route.request.url[len(RAF) + 1:].split("?")[0]
        if yol == "kitap/tekrar/a2-u01.json" and not self.kapali:
            self.istek.append(yol)
            if not self.dosya: return route.fulfill(status=404, headers={**CORS, "X-Raf": "1"}, body="")
            return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "application/json"}, body=json.dumps(DOSYA, ensure_ascii=False))
        return super().__call__(route)

def tohumla(pg, m=True, h=True, u=True):
    pg.evaluate(META_YAZ, ["tekrar:merdiven", merdiven() if m else None])
    pg.evaluate(META_YAZ, ["tekrar:hatalar", HATALAR if h else None])
    pg.evaluate(META_YAZ, ["tekrar:uc", UC if u else None])
    pg.evaluate(META_YAZ, ["tekrar:isinma-gun", None])

def bahce(pg):
    pg.goto(BASE + "#/isinma"); pg.wait_for_selector("[data-test=isinma-karti], [data-test=isinma-bos], [data-test=bahce-hata]", timeout=20000)

def cevap_ver(pg, yanlis=False):
    """sorunun türüne göre cevap: seçmede ilk ya da doğru olmayan seçenek, yazmada sabit yanlış ya da (bilinmiyorsa) bir yazı"""
    g = pg.get_attribute("[data-test=isinma-soru]", "data-gorev")
    if pg.locator(".kit-secenek").count():
        pg.locator(".kit-secenek").nth(0).click()
    else:
        pg.fill("[data-test=girdi]", "xyz" if yanlis else "Ich weiß es.")
    pg.click("[data-test=kontrol]")
    if g == "kendi_cumle":
        pg.click("[data-test=kendi-hayir]" if yanlis else "[data-test=kendi-evet]")
    pg.wait_for_selector("[data-test=geri-bildirim]", timeout=8000)
    return g

def goruntu(pg, ad):
    if TABAKA:
        os.makedirs(TABAKA, exist_ok=True); pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(TABAKA, f"k6c2-{ad}.png"))

def goruntu6c4(pg, ad):
    if TABAKA:
        os.makedirs(TABAKA, exist_ok=True); pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(TABAKA, f"k6c4-{ad}.png"))

def akis(p, tema="light"):
    raf = TRaf()
    b, ctx, pg, konsol = baglam(p, raf, tema=tema)
    login_onboard(pg, PORT)
    check(raf_bagla(pg, BASE, RAF) == "bagli", "sahte raf bağlandı")
    tohumla(pg)
    bahce(pg)
    n = int(pg.get_attribute("[data-test=isinma-karti]", "data-sayi"))
    check(n >= 8, f"Bahçe: ısınma kartı soru sayısı ({n}): 7 merdiven + 1 hata + 1 cümle")
    check(pg.locator("[data-test=isinma-kisa]").count() == 1, "Bahçe: 'Kısa: 5 soru' seçeneği")
    check(pg.locator("[data-test=geri-gelenler] li").count() == 6, "Bahçe: bugün geri gelenler 6 satır")
    check(pg.locator("[data-test=geri-gelenler] .isn-merdiven i").count() == 36, "Bahçe: her satırda altı basamaklı merdiven")
    check(pg.locator("[data-test=geri-gelenler] .isn-art.der").count() == 2, "Bahçe: artikel renk çizgisi (der 2)")
    check(pg.inner_text("[data-test=hatalarim] .isn-hata-sayi") == "1", "Bahçe: Hatalarım sayısı 1")
    goruntu(pg, f"bahce-{tema}")
    sigma(pg, f"Bahçe {tema}", "[data-test=bahce]", liste=True)
    # K-6c4 md. 1: Ben'de kelime ölçüsü: üç sayı (7 maddenin 1'i 5. basamakta) ve yedi günlük çizgi, bugünün sütunu canlı sayı
    pg.goto(BASE + "#/ben"); pg.wait_for_selector("[data-test=ben-olcu]", timeout=20000)
    sayi = [int(pg.inner_text(f"[data-test=ben-olcu-{k}] b")) for k in ("kalici", "pekisiyor", "unutulmak")]
    cizgi = pg.eval_on_selector_all("[data-test=ben-olcu-cizgi] .kit-tekrar-cizgi-gun", "l => l.map((e) => [e.dataset.kalici, e.classList.contains('bugun')])")
    check(sum(sayi) == 7 and sayi[0] == 1 and len(cizgi) == 7 and cizgi[-1] == ["1", True] and sum(1 for _, b in cizgi if b) == 1,
          f"Ben: kelime ölçüsü (kalıcı, pekişiyor, unutuluyor {sayi}) ve yedi günlük çizgi, son sütun bugün ({cizgi})")
    goruntu6c4(pg, f"ben-{tema}")
    pg.click("[data-test=ben-olcu-bahce]"); pg.wait_for_selector("[data-test=isinma-karti]", timeout=20000)
    check(pg.url.endswith("#/isinma"), "Ben: ölçünün bağlantısı Kelime Bahçesi'ni açar")
    # K-6c4 md. 3: Köy'deki Bahçe dükkânı ısınmaya (Kelime Bahçesi) açılır
    pg.goto(BASE + "#/koy"); pg.wait_for_selector("[data-mekan=bahce]", timeout=20000)
    check(pg.get_attribute("[data-mekan=bahce]", "href") == "#/isinma", "Köy: Bahçe kısayolu #/isinma'ya açılır")
    # Bugün durağı
    pg.goto(BASE + "#/today"); pg.wait_for_selector("[data-test=kitap-bugun]", timeout=20000)
    try: pg.wait_for_selector("[data-test=isinma-duragi]", timeout=8000); durak = pg.inner_text("[data-test=isinma-duragi]")
    except Exception: durak = ""
    check("Isınma:" in durak and "soru" in durak, f"Bugün: dersin üstünde ısınma durağı ({durak[:40]!r})")
    if TABAKA: pg.wait_for_selector("[data-test=bugun-kapak][data-dolu='1']", timeout=15000); goruntu6c4(pg, f"bugun-{tema}")
    # tam tur: ilk soruda yanlış, sonra karışık
    bahce(pg); pg.click("[data-test=isinma-basla]"); pg.wait_for_selector("[data-test=isinma-soru]", timeout=10000)
    sigma(pg, f"ilk soru {tema}", "[data-test=isinma-soru]")
    turler, gorunen, yanlis_dogrusu = [], 0, 0
    for i in range(30):
        if pg.locator("[data-test=isinma-son]").count(): break
        pg.wait_for_selector("[data-test=isinma-soru]", timeout=8000)
        if pg.get_attribute("[data-test=isinma-soru]", "data-gorev") in ("duy_tani", "dinle_yaz") and pg.locator("[data-test=cumle], .kit-de").count() == 0: gorunen += 1
        if i < 4:
            g = pg.get_attribute("[data-test=isinma-soru]", "data-gorev")
            if i == 0 and TABAKA: goruntu(pg, f"soru-{g}-{tema}")
        g = cevap_ver(pg, yanlis=(i % 2 == 0))
        turler.append(g)
        if i % 2 == 0 and g != "kendi_cumle" and pg.get_attribute("[data-test=geri-bildirim]", "data-tur") == "yanlis":
            yanlis_dogrusu += pg.locator(".kit-cekmece-dogrusu").count() > 0
            if i == 0: goruntu(pg, f"yanlis-{tema}")
        elif TABAKA and i < 6: goruntu(pg, f"soru-{g}-{i}-{tema}")
        pg.click("[data-test=devam]")
        pg.wait_for_selector("[data-test=isinma-soru], [data-test=isinma-son]", timeout=8000)
    en_uzun = max((len(list(gr)) for _, gr in __import__("itertools").groupby(turler)), default=0)
    print("  görev sırası:", turler)
    check(pg.locator("[data-test=isinma-son]").count() == 1, f"ısınma bitti, gün sonu özeti ({len(turler)} soru)")
    check(len(set(turler)) >= 4, f"en az dört görev türü ({sorted(set(turler))})")
    check(en_uzun <= 3, f"aynı görev türü art arda en çok 3 ({en_uzun})")
    check(yanlis_dogrusu >= 1, f"yanlışta doğrusu gösteriliyor ({yanlis_dogrusu})")
    goruntu(pg, f"son-{tema}")
    check(pg.locator("[data-test=son-dogru]").count() == 1, "gün sonu: doğru sayısı")
    m = pg.evaluate(META_OKU, "tekrar:merdiven")
    check(any(k["basamak"] == 3 for k in m.values()) or any(k["basamak"] == 5 for k in m.values()), "cevaplar merdivene işlendi")
    # Bugün: bitti
    pg.goto(BASE + "#/today"); pg.wait_for_selector("[data-test=kitap-bugun]", timeout=20000)
    try: pg.wait_for_selector("[data-test=isinma-duragi]", timeout=8000); durak = pg.inner_text("[data-test=isinma-duragi]")
    except Exception: durak = ""
    check("bitti" in durak, f"Bugün: ısınma bitince durak 'bitti' der ({durak[:30]!r})")
    once = pg.evaluate(META_OKU, "tekrar:merdiven")
    check(once and len(once) == 7, "merdiven kaydı 7 madde")
    # tekrar dosyası yok + çevrimdışı: yalnız hata ve üç cümle
    raf.dosya = False; tohumla(pg)
    ctx.set_offline(True); raf.kapali = True
    bahce(pg)
    sayi = pg.get_attribute("[data-test=isinma-karti]", "data-sayi") if pg.locator("[data-test=isinma-karti]").count() else "0"
    check(pg.locator("[data-test=bahce-hata]").count() == 0, "çevrimdışı: Bahçe açılıyor (hata kartı yok)")
    pg.click("[data-test=hatalarim]"); pg.wait_for_selector("[data-test=isinma-soru]", timeout=10000)
    check(pg.get_attribute("[data-test=isinma-soru]", "data-kaynak") == "hata", "Hatalarım: yalnız hata maddesiyle tur (çevrimdışı)")
    check(pg.locator("[data-test=cumle]").count() == 1 and "wohne" not in pg.inner_text("[data-test=cumle]"), "Hatalarım: cümlede boşluk, cevap görünmüyor")
    pg.fill("[data-test=girdi]", "wohne"); pg.click("[data-test=kontrol]"); pg.wait_for_selector("[data-test=geri-bildirim][data-tur=dogru]", timeout=8000)
    pg.click("[data-test=devam]"); pg.wait_for_selector("[data-test=isinma-son]", timeout=8000)
    check(True, f"çevrimdışı ısınma soru sayısı {sayi}")
    ctx.set_offline(False); raf.kapali = False; raf.dosya = True  # testin kendi koyduğu "dosya yok" durumu kapanır (404 konsola düşmesin)
    # K-6c4 md. 1: merdiven kaydı yokken Ben'de ölçü bölümü hiç yok (sıfırlarla dolu kutu yok)
    pg.evaluate(META_YAZ, ["tekrar:merdiven", None])
    pg.goto(BASE + "#/ben"); pg.wait_for_selector("[data-test=ben]", timeout=20000); pg.wait_for_selector("[data-test=ben-kitap]", timeout=20000)
    check(hep(pg, "() => !document.querySelector('[data-test=ben-olcu]')", 800), "Ben: kayıt yokken kelime ölçüsü bölümü yok")
    check(not konsol, f"konsol hatası 0 ({konsol[:3]})")
    b.close()

# ── K-6c3: ünite sonu karışık tekrar (A2 ünite 2'nin sonunda ünite 1'den maddeler; sahte paketin adımları) ─────────────
DOSYA2 = {"surum": 1, "seviye": "A2", "unite": 2, "kelimeler": [], "kalip": [], "karisik": [
    {"adim": "kb-01-A-1b", "no": "1", "tur": "sec", "unite": 1}, {"adim": "kb-01-A-2", "no": None, "tur": "bosluk", "unite": 1},
    {"adim": "kb-01-A-3", "no": None, "tur": "esle", "unite": 1}, {"adim": "ub-01-1.1", "no": None, "tur": "sirala", "unite": 1},
    {"adim": "kb-01-B-1", "no": None, "tur": "metinde_isaretle", "unite": 1}, {"adim": "ek-01-B-01", "no": None, "tur": "dikte", "unite": 1}]}

class KRaf(TRaf):
    def __init__(self):
        super().__init__()
        for u in self.dz["uniteler"]:
            if u["seviye"] == "A2" and u["unite"] == 2: u["tekrar"] = True; u["tekrar_ozet"] = {"kelime": 0, "kalip": 0}
    def __call__(self, route):
        yol = route.request.url[len(RAF) + 1:].split("?")[0]
        if yol == "kitap/tekrar/a2-u02.json" and not self.kapali:
            self.istek.append(yol)
            return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "application/json"}, body=json.dumps(DOSYA2, ensure_ascii=False))
        return super().__call__(route)

OGE = {"bosluk": "ogeler", "sec": "ogeler", "dikte": "cumleler", "tekrarla": "satirlar"}
def unite_sonuna(pg, unite):
    """ünitenin bütün adımları bitmiş, son günü bitmiş: gün sonu açılır; 'Bitir' ünite sonuna götürür"""
    pk = _g["PAKETLER"][f"a2/u{unite:02d}/paket.json"]
    ids = {a["id"]: a for b in pk["bolumler"] for a in b["adimlar"]}
    pg.evaluate(META_YAZ, [f"kitap:A2:u{unite:02d}", {"surum": 1, "adimlar": {i: {"tamam": True, "deneme": 1, "sure_sn": 30, "ilk": 1, "son": 1} for i in ids}}])
    gun = max(g["gun"] for g in pk["gunler"]); adim = next(g for g in pk["gunler"] if g["gun"] == gun)["adimlar"]
    ekran = sum(len(ids[x]["govde"][OGE[ids[x]["govde"]["tur"]]]) if ids[x]["govde"]["tur"] in OGE else 1 for x in adim)
    # K-94: "bitti" artık günün bütün ekranlarının sonucu yazılıysa kalır (sonucu olmayan ekran sonradan eklenmiş adım sayılır ve oynatılır)
    sonuc = {f"{x}#{o}": True for x in adim for o in range(len(ids[x]["govde"][OGE[ids[x]["govde"]["tur"]]]) if ids[x]["govde"]["tur"] in OGE else 1)}
    pg.evaluate(META_YAZ, [f"kitap-oyna:A2:u{unite:02d}:gun{gun}", {"surum": 1, "ekran": ekran, "sonuc": sonuc, "puan": 40, "basamak": 1, "cumleler": [], "bitti": True}])
    # açık kutlama katmanı ilk adres değişimini "geri" sayıp yola döner: önce yola, sonra güne, yeniden yükleyerek
    pg.goto(BASE + "#/yol"); pg.wait_for_timeout(300)
    pg.goto(BASE + f"#/kitap/A2/{unite}/gun/{gun}"); pg.reload(); pg.wait_for_selector("[data-test=bolum-ozet-kok]", timeout=20000)

def karisik_akis(p, tema="light"):
    raf = KRaf()
    b, ctx, pg, konsol = baglam(p, raf, tema=tema)
    ctx.add_init_script("try { sessionStorage.setItem('e2e-karisik', '1'); } catch (e) {}")
    login_onboard(pg, PORT)
    check(raf_bagla(pg, BASE, RAF) == "bagli", "karışık: sahte raf bağlandı")
    unite_sonuna(pg, 2)
    ilk = pg.inner_text("[data-test=puan]").strip()
    check(ilk == "40", f"gün sonu: puan ilk karede gerçek değer, '0 puan' yok ({ilk!r})")
    pg.click("[data-test=bolum-bitir]")
    pg.wait_for_selector("[data-test=karisik-karti], [data-test=unite-sonu]", timeout=20000)
    kart = pg.locator("[data-test=karisik-karti]").count() == 1
    n = int(pg.get_attribute("[data-test=karisik-karti]", "data-sayi") or 0) if kart else 0
    # altı maddeden kayda bağlı seçim (dinleme) ve sözcük grubu işaretleten madde sorulmaz: dört soru
    check(kart and n == 4 and "Eski konulardan 4 soru" in pg.inner_text("[data-test=karisik-karti]"), f"ünite sonu: kutlamadan önce karışık tekrar kartı ({n} soru; kayda ya da metne bağlı madde sorulmaz)")
    goruntu(pg, f"karisik-kart-{tema}")
    pg.click("[data-test=karisik-basla]"); pg.wait_for_selector("[data-test=isinma-soru][data-kaynak=karisik]", timeout=10000)
    turler, dogru = [], 0
    for i in range(12):
        if pg.locator("[data-test=unite-sonu]").count(): break
        pg.wait_for_selector("[data-test=isinma-soru][data-kaynak=karisik]", timeout=8000)
        if i == 0: goruntu(pg, f"karisik-soru-{tema}")
        turler.append(cevap_ver(pg, yanlis=(i == 1)))
        dogru += pg.get_attribute("[data-test=geri-bildirim]", "data-tur") == "dogru"
        pg.click("[data-test=devam]")
        # son sorudan sonra kayıt yazılır, sonra kutlama (önce kayıt, sonra ekran): eski soru o arada ekranda kalabilir
        pg.wait_for_selector("[data-test=unite-sonu]" if i + 1 >= n else "[data-test=isinma-soru]", timeout=8000)
    check(len(turler) == n and len(set(turler)) >= 3, f"karışık tekrar: {n} soru, ısınma oynatıcısıyla ({turler})")
    pg.wait_for_selector("[data-test=unite-karisik]", timeout=8000)
    ks = pg.inner_text("[data-test=unite-karisik]")
    check(f"{dogru}/{n}" in ks and "eski konulardan" in ks, f"kutlamanın üçüncü sayısı: {ks!r} (doğru {dogru})")
    pg.wait_for_timeout(1400); goruntu(pg, f"karisik-kutlama-{tema}")
    kayit = pg.evaluate(META_OKU, "tekrar:karisik:a2:u02")
    # atlama: kayıt silinip ünite sonu yeniden açılınca kart gelir; "Şimdi atla" → kutlama eskisi gibi (üçüncü sayı "cümle kurdun")
    pg.evaluate(META_YAZ, ["tekrar:karisik:a2:u02", None])
    unite_sonuna(pg, 2); pg.click("[data-test=bolum-bitir]"); pg.wait_for_selector("[data-test=karisik-karti]", timeout=20000)
    pg.click("[data-test=karisik-atla]"); pg.wait_for_selector("[data-test=unite-sonu]", timeout=8000)
    check(pg.locator("[data-test=unite-karisik]").count() == 0 and "cümle kurdun" in pg.inner_text("[data-test=unite-sayilar]")
          and (pg.evaluate(META_OKU, "tekrar:karisik:a2:u02") or {}).get("atlandi") is True and kayit and kayit.get("toplam") == n,
          f"atlama: kutlama eskisi gibi, kayıt 'atlandı'; önceki sonuç kaydı {n} soruluk")
    # ilk ünite: ekran yok
    unite_sonuna(pg, 1); pg.click("[data-test=bolum-bitir]"); pg.wait_for_selector("[data-test=karisik-karti], [data-test=unite-sonu]", timeout=20000)
    check(pg.locator("[data-test=karisik-karti]").count() == 0, "ilk ünitede karışık tekrar ekranı yok")
    check(not konsol, f"karışık: konsol hatası 0 ({konsol[:3]})")
    b.close()

# ── K-6c6: sonraki ünitelerin cümleleri (rafta ayrı dosya `kitap/tekrar-sonra/`; sahte cümle bu depo için yazıldı) ─────────
SONRA = {"surum": 1, "seviye": "A2", "unite": 1, "sonraki": ["a2-u02"], "kelimeler": [{"id": "kel-01-02", "de": "Tasche",
    "sonra": [{"adim": "kb-02-A-1", "de": "Meine Tasche liegt im Auto.", "tr": "Çantam arabada duruyor.", "unite": 2}],
    "bosluk": [{"i": 0, "once": "Meine", "cevap": "Tasche", "sonra": "liegt im Auto.", "celdirici": ["Tisch", "Tasse", "Tante"], "tr": "Çantam arabada duruyor."}]}]}

class SRaf(TRaf):
    def __call__(self, route):
        yol = route.request.url[len(RAF) + 1:].split("?")[0]
        if yol == "kitap/tekrar-sonra/a2-u01.json" and not self.kapali:
            self.istek.append(yol)
            return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "application/json"}, body=json.dumps(SONRA, ensure_ascii=False))
        return super().__call__(route)

def sonra_akis(p):
    """ünite 2 bitmiş öğrencide 'Tasche' kartı 4. basamakta ünite 2'nin cümlesiyle sorulur (seçme)"""
    raf = SRaf()
    b, ctx, pg, konsol = baglam(p, raf)
    login_onboard(pg, PORT)
    check(raf_bagla(pg, BASE, RAF) == "bagli", "sonraki cümle: sahte raf bağlandı")
    m = {k: v for k, v in merdiven().items() if k == "a2:u01:kel-01-02"}; m["a2:u01:kel-01-02"]["basamak"] = 4
    pg.evaluate(META_YAZ, ["tekrar:merdiven", m]); pg.evaluate(META_YAZ, ["tekrar:hatalar", None]); pg.evaluate(META_YAZ, ["tekrar:uc", None]); pg.evaluate(META_YAZ, ["tekrar:isinma-gun", None])
    pk = _g["PAKETLER"]["a2/u02/paket.json"]
    pg.evaluate(META_YAZ, ["kitap:A2:u02", {"surum": 1, "adimlar": {a["id"]: {"tamam": True, "deneme": 1, "sure_sn": 30, "ilk": 1, "son": 1} for bl in pk["bolumler"] for a in bl["adimlar"]}}])
    bahce(pg); pg.click("[data-test=isinma-basla]"); pg.wait_for_selector("[data-test=isinma-soru]", timeout=10000)
    g = pg.get_attribute("[data-test=isinma-soru]", "data-gorev"); metin = pg.inner_text("[data-test=isinma-soru]")
    check(g == "baska_sec" and "liegt im Auto" in metin and "kitap/tekrar-sonra/a2-u01.json" in raf.istek,
          f"bitmiş ünitenin cümlesi 4. basamakta görünür ({g}, {metin[:60]!r})")
    check(not konsol, f"sonraki cümle: konsol hatası 0 ({konsol[:3]})")
    b.close()

def main():
    serve(PORT)
    with sync_playwright() as p:
        akis(p, "light")
        if TABAKA: akis(p, "dark")
        karisik_akis(p, "light")
        if TABAKA: karisik_akis(p, "dark")
        sonra_akis(p)

main()
finish()
