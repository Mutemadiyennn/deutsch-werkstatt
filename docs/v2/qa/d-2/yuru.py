"""D-2a sarmalayıcı (D-1 yuru.py'nin yöntemi aynen): ogrenci_akis'i önceki günler ogrenci_devam.tohumla ile bitmiş olarak koşar.
Bilgi durumu: önceki günlerin içeriğindeki bütün Almanca ('de', 'accepted', yeni_kartlar sözcükleri) bilinir sayılır (yaklaşım).
Ekler: --profil dolu (kurulumda ad + "Frau"), Almanca öğede kırık yuva taraması, şüpheli ekranda görüntü (gün başına ≤ 40).
  E2E_DIST=web/dist-e2e-gercek python3 docs/v2/qa/d-2/yuru.py --gun 8 --port 4410 --out /tmp/d2a/g08 --browser chromium --device "iPhone 15" [--profil dolu]
"""
import sys, os, re
KOK = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
E2E = os.path.join(KOK, "tests", "e2e")
sys.path.insert(0, E2E); os.chdir(E2E)
PROFIL = "dolu" if "--profil" in sys.argv and sys.argv[sys.argv.index("--profil") + 1] == "dolu" else "bos"
import ogrenci_akis as oa
import common
from ogrenci_devam import tohumla, gun_dosyasi

def topla(o, out):
    if isinstance(o, dict):
        for k, v in o.items():
            if k in ("de", "text_de") and isinstance(v, str): out.append(v)
            elif k == "accepted" and isinstance(v, list): out += [x for x in v if isinstance(x, str)]
            else: topla(v, out)
    elif isinstance(o, list):
        for x in o: topla(x, out)

on = 0
for g_no in range(1, oa.GUN):
    g = gun_dosyasi(g_no); s = []
    topla(g, s)
    for did in g.get("dersler", []):
        try: topla(oa.content_file("temel/" + did.replace(":", "_") + ".json"), s)
        except FileNotFoundError: pass
    for lid in g.get("yeni_kartlar", []):
        l = oa.LEX.get(lid)
        if l: topla(l, s)
    for t in s:
        for tk in oa.toks(t):
            if tk not in oa.BILINEN: oa.BILINEN[tk] = {"ekran": -1, "kaynak": "ogretim"}; on += 1
print(f"önceki günlerden bilinen sözcük: {on} · profil {PROFIL}")

def onboard_dolu(page, port, **k):
    """common.login_onboard ile aynı; tek fark ad ('Ayşe', yalnız bu koşuda) ve hitap 'Frau'"""
    page.goto(f"http://127.0.0.1:{port}/")
    page.wait_for_selector("text=Almancayı gerçek hayat için öğren")
    page.click("summary"); page.fill("#em", "test@example.com"); page.fill("#pw", "e2e-pass"); page.click("button[type=submit]")
    page.wait_for_selector("text=Hoş geldin")
    page.fill("#onm", oa.AD); page.click("[aria-label=Hitap] button:has-text('Frau')")
    page.click("text=Başlayalım")
    page.wait_for_selector("[data-struggle]")
    page.click("[data-struggle=phone]")
    page.click("text=Devam"); page.wait_for_selector("text=Öncelik sırası")
    page.click("text=Devam"); page.click("text=Devam")
    page.evaluate(common.HIZLI_KAPAT)
    page.wait_for_selector("[data-test=start-tespit], [data-test=start-assess]")
    if page.locator("[data-test=start-tespit]").count():
        page.click("[data-test=start-tespit]"); page.wait_for_selector("[data-test=tespit-giris]", timeout=20000)
        page.click("[data-test=tespit-bastan]"); page.wait_for_function("() => location.hash === '#/today' || location.hash === ''", timeout=15000)
    else: page.click("text=Sonra yaparım")

orig = oa.login_onboard if PROFIL == "bos" else onboard_dolu
def lo(pg, port, **k):
    orig(pg, port, **k); pg.wait_for_selector("[data-tab=today]")
    pg.evaluate("() => sessionStorage.setItem('e2e-akis-gunler', '\"hepsi\"')")  # yayındaki policy.akis.gunler = "hepsi"
    y = tohumla(pg, oa.GUN, 0)
    print(f"tohumlanan adım: {len(y)}")
    vade = pg.evaluate("""async () => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
      const a = await new Promise((ok) => { const t = d.transaction('items').objectStore('items').getAll(); t.onsuccess = () => ok(t.result); }); d.close();
      const n = Date.now(); let v = 0; for (const it of a) for (const y of ['passive', 'active']) { const du = it[y]?.fsrs?.due; if (du && new Date(du) <= n) { v++; break; } } return [a.length, v]; }""")
    print(f"kart: {vade[0]}, vadesi gelmiş: {vade[1]}")
    oa.VADE = vade
    base = f"http://127.0.0.1:{port}/"
    for den in range(3):
        pg.goto(base + "#/learn"); pg.goto(base + "#/today")
        pg.wait_for_selector("[data-test=m1-devam]", timeout=15000); pg.wait_for_timeout(800)
        href = pg.get_attribute("[data-test=m1-devam]", "href") or ""
        if href.endswith(f"/{oa.GUN}") or f"GÜN {oa.GUN}" in oa.metin(pg): break
        print(f"   [betik] tohum tutmadı (BAŞLA {href}); yeniden tohumlanıyor ({den + 1})")
        tohumla(pg, oa.GUN, 0); pg.wait_for_timeout(1500)
    oa.PG = pg
oa.login_onboard = lo

# kırık yuva: Almanca öğede "(…)", "{...}", "(adın)" gibi parantezli yer tutucu
YUVA = """() => [...document.querySelectorAll('[lang=de], .de-lg, .de-xl, .de')].filter((e) => !e.closest('[hidden]') && e.getBoundingClientRect().height)
  .map((e) => e.innerText || '').filter((t) => /\\([^)]{0,14}\\)|\\{[^}]*\\}|…\\)/.test(t)).slice(0, 4)"""
_not = oa.ekran_not
def not2(pg):
    n = _not(pg)
    try:
        y = pg.evaluate(YUVA)
        if y: n.append("de-parantez: " + " ¦ ".join(x[:80] for x in y))
    except Exception: pass
    if PROFIL == "dolu" and "{" in oa.metin(pg): n.append("dolu profilde çıplak '{'")
    return n
oa.ekran_not = not2

SHOT = {"n": 0}
_kay = oa.kaydet
def kaydet2(tur, govde, **k):
    r = _kay(tur, govde, **k)
    sup = r.get("cevap") == "REDDEDİLDİ" or r.get("kesin") or r.get("cevap") in ("?", "iskelet") or any("de-parantez" in x or "yer tutucu" in x or "iskelet" in x or "{" in x for x in (r.get("notlar") or []))
    if sup and SHOT["n"] < 40 and getattr(oa, "PG", None):
        SHOT["n"] += 1; f = os.path.join(oa.OUT, f"s{r['n']:04d}-{govde[:16]}.jpg")
        try: oa.PG.screenshot(path=f, type="jpeg", quality=60, full_page=True); r["goruntu"] = f
        except Exception: pass
    return r
oa.kaydet = kaydet2

# gün sınavının dinle-cevapla maddesi: cevaptan ÖNCEKİ ekran (başlık / yönerge uyumu için kanıt)
LR = {"n": 0}
_dril = oa.dril
def dril2(pg, kap, notlar, tur_adi="dril"):
    if LR["n"] < 2 and pg.locator(f"{kap} [data-test=drill-listen_and_respond]").count():
        LR["n"] += 1
        try: pg.screenshot(path=os.path.join(oa.OUT, f"lr-once-{LR['n']}.jpg"), type="jpeg", quality=60)
        except Exception: pass
    return _dril(pg, kap, notlar, tur_adi)
oa.dril = dril2

# boş yer tutucu art arda aynı görünebilir: ekran imzasına tıklama sayacı (D-1)
SAY = {"n": 0}
_imza, _tikla = oa.imza, oa.tikla
def tikla2(pg, sel):
    if sel == "[data-test=akis-devam]": SAY["n"] += 1
    return _tikla(pg, sel)
oa.tikla = tikla2
oa.imza = lambda pg: _imza(pg) + "#" + str(SAY["n"])
oa.main()
