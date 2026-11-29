"""D-2b sarmalayıcı (D-1 yuru.py'nin genişletilmişi): ogrenci_akis'i gerçek içerikle, üretim düzeninde koşar.
  - e2e-akis-gunler = "hepsi" (yayındaki policy), e2e-gun-kilidi = "acik" (üretimdeki gün kilidi; e2e tabanı "kapali" yazar)
  - --kip a1   : önceki günler (1..N-1) ogrenci_devam.tohumla ile bitmiş; bilinen sözcük = o günlerin içeriğindeki Almanca (D-1 yaklaşımı)
  - --kip kurs : A1'in 1. haftasındaki taze öğrenci; Ben → Kursum'da Ünite 2 + bugünün hafta günü seçilir; yalnız 64..N-1 bitmiş
                 tohumlanır (A1 günü yok); bilinen sözcük = yalnız 64..N-1 içeriği. --tespit: kurulumda seviye tespiti bekliyor.
  - --profil bos|dolu : dolu = kurulumda ad ("Ayşe", yalnız bu koşu; depoya girmez) + hitap Frau
  - 4xx yanıtlar ve şüpheli ekranların görüntüsü (OUT/sup-*.png) kaydedilir.
  python3 docs/v2/qa/d-2/yuru2.py --gun 64 --kip kurs [--tespit] --profil bos --port 4601 --out /tmp/d2b/k64
"""
import sys, os, json
E2E = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "..", "tests", "e2e")
E2E = os.path.abspath(E2E)
os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", "/opt/pw-browsers")
if "--browser" not in sys.argv: sys.argv += ["--browser", "chromium"]
if "--device" not in sys.argv: sys.argv += ["--device", "iPhone 15"]
sys.path.insert(0, E2E); os.chdir(E2E)
import common
import ogrenci_akis as oa
from ogrenci_devam import gun_dosyasi, adimlar, _iso, YAZ, KART_URET, XP_ADIM
from datetime import datetime, timedelta, timezone

def arg(n, d=None): return sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
KIP = arg("--kip", "a1"); PROFIL = arg("--profil", "bos"); TESPIT = "--tespit" in sys.argv
BAS = 64 if KIP == "kurs" else 1
G = {"pg": None, "shots": 0, "h4xx": [], "bugun_ilk_href": None, "bugun_ilk_hat": None, "kurs": {}}

def topla(o, out):
    if isinstance(o, dict):
        for k, v in o.items():
            if k in ("de", "text_de") and isinstance(v, str): out.append(v)
            elif k == "accepted" and isinstance(v, list): out += [x for x in v if isinstance(x, str)]
            else: topla(v, out)
    elif isinstance(o, list):
        for x in o: topla(x, out)

on = 0
for g_no in range(BAS, oa.GUN):
    g = gun_dosyasi(g_no)
    if not g: continue
    s = []; topla(g, s)
    for did in g.get("dersler", []):
        try: topla(oa.content_file("temel/" + did.replace(":", "_") + ".json"), s)
        except FileNotFoundError: pass
    for lid in g.get("yeni_kartlar", []):
        l = oa.LEX.get(lid)
        if l: topla(l, s)
    for t in s:
        for tk in oa.toks(t):
            if tk not in oa.BILINEN: oa.BILINEN[tk] = {"ekran": -1, "kaynak": "ogretim"}; on += 1
print(f"önceki günlerden ({BAS}..{oa.GUN - 1}) bilinen sözcük: {on}")

def tohumla_aralik(pg, gun, bas):
    """ogrenci_devam.tohumla ile aynı kayıtlar, yalnız bas..gun-1 günleri bitmiş (kurs kipi)"""
    simdi = datetime.now(timezone.utc)
    ISLEV = {"det", "pron", "conj", "prep", "particle", "num"}
    kart = {l["id"] for l in common.content_file("lexemes.json")["lexemes"] if l.get("card", True) is not False and l.get("pos") not in ISLEV}
    meta, plan, xp = [], [], {}
    for g_no in range(bas, gun):
        g = gun_dosyasi(g_no)
        zaman = (simdi.astimezone() - timedelta(days=gun - g_no)).replace(hour=12, minute=0, second=0, microsecond=0).astimezone(timezone.utc)
        ts = _iso(zaman); bitti = {"bitti": ts, "ilkBitti": ts}
        for tur, kid in adimlar(g):
            if tur == "bahce":
                meta.append({"key": f"m1:bahce:{kid}", "value": ts}); plan.append({"zaman": ts, "yeni": [k for k in g.get("yeni_kartlar", []) if k in kart]}); xid = f"bahce:{kid}"
            elif tur == "ders": meta.append({"key": f"ders:{kid}", "value": {"s": 0, "k": 0, "dogru": 0, "toplam": 0, **bitti}}); xid = f"ders:{kid}"
            elif tur == "medya":
                ses = any(x.get("id") == kid for x in g.get("sesler", []))
                meta.append({"key": f"m1:medya:{kid}", "value": {"b": 0, "s": 0, "k": 0, "dogru": 10, "toplam": 10, "bitti": True, "ilkBitti": True, **({"eylem": True} if ses else {})}}); xid = f"medya:{kid}"
            else: meta.append({"key": f"m1:{tur}:{kid}", "value": bitti}); xid = f"{tur}:{kid}"
            meta.append({"key": f"xp:adim:{xid}", "value": ts})
            gk = zaman.astimezone().strftime("%Y-%m-%d"); xp[gk] = xp.get(gk, 0) + XP_ADIM
        meta.append({"key": f"m1:gun:{g_no}", "value": ts})
    meta.append({"key": "xp", "value": {"toplam": sum(xp.values()), "gunler": xp}})
    pg.evaluate(YAZ, ["meta", meta])
    if plan:
        pg.wait_for_function("() => !!window.__dwTest", timeout=10000)
        items = pg.evaluate(KART_URET, [plan, _iso(simdi)])
        if items: pg.evaluate(YAZ, ["items", items])
    return gun - bas

_launch = oa.launch
def launch2(p, **k):
    b, ctx = _launch(p, **k)
    ctx.add_init_script("try { sessionStorage.setItem('e2e-akis-gunler', '\"hepsi\"'); sessionStorage.setItem('e2e-gun-kilidi', 'acik'); } catch (e) {}")
    return b, ctx
oa.launch = launch2
_np = oa.new_page
def np2(ctx, *a, **k):
    pg = _np(ctx, *a, **k); G["pg"] = pg
    def resp(r):
        if 400 <= r.status < 500 and "api.e2e.test" not in r.url: G["h4xx"].append(f"{r.status} {r.url}")
    pg.on("response", resp)
    return pg
oa.new_page = np2

def giris(pg, port):
    pg.goto(f"http://127.0.0.1:{port}/"); pg.wait_for_selector("text=Almancayı gerçek hayat için öğren")
    pg.click("summary"); pg.fill("#em", "test@example.com"); pg.fill("#pw", "e2e-pass"); pg.click("button[type=submit]")
    pg.wait_for_selector("text=Hoş geldin")
    if PROFIL == "dolu":
        pg.fill("#onm", oa.AD); pg.click("[aria-label=Hitap] button:has-text('Frau')")
    pg.click("text=Başlayalım")
    pg.wait_for_selector("[data-test=ad-tekrar], [data-struggle]")
    if pg.locator("[data-test=ad-gec]").count(): pg.click("[data-test=ad-gec]")
    pg.click("[data-struggle=phone]"); pg.click("text=Devam"); pg.wait_for_selector("text=Öncelik sırası")
    pg.click("text=Devam"); pg.click("text=Devam"); pg.evaluate(common.HIZLI_KAPAT)
    pg.wait_for_selector("[data-test=start-tespit], [data-test=start-assess]")
    pg.click("[data-test=start-tespit]"); pg.wait_for_selector("[data-test=tespit-giris]", timeout=20000)
    if not (KIP == "kurs" and TESPIT):
        pg.click("[data-test=tespit-bastan]"); pg.wait_for_function("() => location.hash === '#/today' || location.hash === ''", timeout=15000)

def sot(pg, ad):
    p = os.path.join(oa.OUT, ad + ".png")
    try: pg.screenshot(path=p, full_page=False); return p
    except Exception: return None

def lo(pg, port, **k):
    giris(pg, port)
    base = f"http://127.0.0.1:{port}/"
    if KIP == "kurs":
        pg.goto(base + "#/ben/kurs"); pg.wait_for_selector("[data-test=kursum] [data-test=kurs-kural]")
        sot(pg, "kursum-once")
        pg.click("[data-test=kurs-unite][data-unite='2']")
        pg.wait_for_function("() => document.querySelector(\"[data-test=kurs-unite][data-unite='2']\").getAttribute('aria-checked') === 'true'")
        iso = pg.evaluate("((new Date().getDay() + 6) % 7) + 1")
        kgun = iso if "--kursgunu" in sys.argv else iso % 7 + 1   # kurs günü bugün mü, yoksa başka gün
        sel = f"[data-test=kurs-gun][data-gun='{kgun}']"
        if pg.get_attribute(sel, "aria-pressed") != "true": pg.click(sel)
        pg.wait_for_timeout(300)
        G["kurs"]["kural"] = pg.inner_text("[data-test=kurs-kural]")
        G["kurs"]["simdi_ac"] = pg.locator("[data-test=kurs-ac]").count()
        G["kurs"]["kursgunu"] = "--kursgunu" in sys.argv
        sot(pg, "kursum-secili")
        y = tohumla_aralik(pg, oa.GUN, 64)
        if "--kursgunu" not in sys.argv:
            pg.goto(base + "#/learn"); pg.goto(base + "#/today")
            pg.wait_for_selector("[data-test=bugun-yol]", timeout=15000); pg.wait_for_timeout(1200)
            G["kurs"]["kurs_disi_hat"] = pg.get_attribute("[data-test=bugun-yol]", "data-hat")
            G["kurs"]["kurs_disi_metin"] = pg.inner_text("main")[:600]
            sot(pg, "bugun-kurs-disi")
            pg.goto(base + "#/ben/kurs"); pg.wait_for_selector("[data-test=kurs-ac]"); pg.click("[data-test=kurs-ac]")
            pg.wait_for_function("() => location.hash === '#/today'")
    else:
        pg.wait_for_selector("[data-tab=today]")
        from ogrenci_devam import tohumla
        y = len(tohumla(pg, oa.GUN, 0))
    print(f"tohumlanan gün/adım: {y}")
    pg.goto(base + "#/learn"); pg.goto(base + "#/today")
    pg.wait_for_selector("[data-test=m1-devam], [data-test=tespit-davet]", timeout=15000)
    pg.wait_for_timeout(600)
    G["bugun_ilk_href"] = pg.get_attribute("[data-test=m1-devam]", "href") if pg.locator("[data-test=m1-devam]").count() else None
    G["bugun_ilk_hat"] = pg.get_attribute("[data-test=bugun-yol]", "data-hat") if pg.locator("[data-test=bugun-yol]").count() else None
    G["bugun_ilk_metin"] = pg.inner_text("main")[:700]
    sot(pg, "bugun-ilk")
    print("Bugün ilk:", G["bugun_ilk_hat"], G["bugun_ilk_href"])
oa.login_onboard = lo

# boş yer tutucu art arda aynı görünür: imzaya tıklama sayacı (D-1)
SAY = {"n": 0}
_imza, _tikla = oa.imza, oa.tikla
def tikla2(pg, sel):
    if sel == "[data-test=akis-devam]": SAY["n"] += 1
    return _tikla(pg, sel)
oa.tikla = tikla2
oa.imza = lambda pg: _imza(pg) + "#" + str(SAY["n"])

_kaydet = oa.kaydet
def kaydet2(tur, govde, **k):
    r = _kaydet(tur, govde, **k)
    sup = []
    if r.get("cevap") == "REDDEDİLDİ": sup.append("red")
    if r.get("kesin") and not r.get("anlama"): sup.append("kesin")
    if r.get("sinirda") and not r.get("anlama"): sup.append("sinirda")
    if r.get("notlar"): sup.append("not")
    if govde in ("BILINMEYEN", "akis-yer-tutucu", "?") or str(govde).endswith(":?"): sup.append("tuhaf")
    if sup and G["pg"] and G["shots"] < 30:
        G["shots"] += 1; r["goruntu"] = sot(G["pg"], f"sup-{r['n']:04d}-{'-'.join(sup)}")
    return r
oa.kaydet = kaydet2

_main_exit = sys.exit
def bitis(code=0):
    ozp = os.path.join(oa.OUT, "ozet.json")
    try:
        oz = json.load(open(ozp))
        oz.update({"kip": KIP, "profil": PROFIL, "tespit": TESPIT, "h4xx": G["h4xx"], "bugun_ilk_href": G["bugun_ilk_href"], "bugun_ilk_hat": G["bugun_ilk_hat"],
                   "bugun_ilk_metin": G.get("bugun_ilk_metin"), "kurs": G["kurs"], "bilinen_onceki": on})
        json.dump(oz, open(ozp, "w"), ensure_ascii=False, indent=1)
    except Exception as e: print("özet eki yazılamadı:", e)
    _main_exit(code)
sys.exit = bitis
oa.sys.exit = bitis
oa.main()
