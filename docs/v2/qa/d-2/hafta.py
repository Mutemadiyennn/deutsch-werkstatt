"""D-2a hafta sonu testi yürüyüşü: H. haftanın günleri (1..7H) tohumla bitmiş; Bugün'de test kartı aranır, #/hafta/H baştan sona çözülür.
Bilgi: 1..7H günlerinin bütün Almancası bilinir (yuru.py ile aynı yaklaşım); cevap ancak bilinen sözcüklerle kurulabiliyorsa verilir (ogrenci_akis.dril).
  E2E_DIST=web/dist-e2e-gercek python3 docs/v2/qa/d-2/hafta.py --hafta 2 --port 4480 --out /tmp/d2a/h02 --browser chromium --device "iPhone 15"
"""
import sys, os, json, time
KOK = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
E2E = os.path.join(KOK, "tests", "e2e"); sys.path.insert(0, E2E); os.chdir(E2E)
H = int(sys.argv[sys.argv.index("--hafta") + 1])
sys.argv += ["--gun", str(7 * H + 1)]
import ogrenci_akis as oa
from common import serve, launch, new_page, login_onboard, ERR, content_file
from playwright.sync_api import sync_playwright
from ogrenci_devam import tohumla, gun_dosyasi
sys.path.insert(0, os.path.dirname(__file__))

def topla(o, out):
    if isinstance(o, dict):
        for k, v in o.items():
            if k in ("de", "text_de") and isinstance(v, str): out.append(v)
            elif k == "accepted" and isinstance(v, list): out += [x for x in v if isinstance(x, str)]
            else: topla(v, out)
    elif isinstance(o, list):
        for x in o: topla(x, out)
for g_no in range(1, 7 * H + 1):
    g = gun_dosyasi(g_no); s = []; topla(g, s)
    for did in g.get("dersler", []):
        try: topla(content_file("temel/" + did.replace(":", "_") + ".json"), s)
        except FileNotFoundError: pass
    for lid in g.get("yeni_kartlar", []):
        if oa.LEX.get(lid): topla(oa.LEX[lid], s)
    for t in s:
        for tk in oa.toks(t): oa.BILINEN.setdefault(tk, {"ekran": -1, "kaynak": "ogretim"})
T = content_file(f"hafta/hafta-{H:02d}.json")
oa.DRILLER = list(T.get("maddeler", []))
print(f"hafta {H}: madde {len(oa.DRILLER)}; bilinen {len(oa.BILINEN)}")
os.makedirs(oa.OUT, exist_ok=True)
srv = serve(oa.PORT); base = f"http://127.0.0.1:{oa.PORT}/"
out = {"hafta": H, "madde": len(oa.DRILLER)}
with sync_playwright() as p:
    b, ctx = launch(p); pg = new_page(ctx)
    login_onboard(pg, oa.PORT); pg.wait_for_selector("[data-tab=today]")
    pg.evaluate("() => sessionStorage.setItem('e2e-akis-gunler', '\"hepsi\"')")
    tohumla(pg, 7 * H + 1, 0)
    pg.goto(base + "#/learn"); pg.goto(base + "#/today"); pg.wait_for_timeout(2500)
    out["bugun_kart"] = pg.locator("[data-test=hafta-testi-hazir], [data-test^=hafta-testi-]").count()
    out["bugun_linkler"] = pg.evaluate("() => [...document.querySelectorAll('main a[href*=\"hafta\"]')].map((a) => [a.getAttribute('href'), a.innerText.slice(0, 60)])")
    pg.screenshot(path=os.path.join(oa.OUT, "bugun.jpg"), type="jpeg", quality=60, full_page=True)
    pg.goto(base + "#/learn"); pg.wait_for_timeout(1500)
    out["yol_linkler"] = pg.evaluate("() => [...document.querySelectorAll('main a[href*=\"hafta\"]')].map((a) => [a.getAttribute('href'), a.innerText.slice(0, 60)])")
    t0 = time.time(); pg.goto(base + f"#/hafta/{H}")
    pg.wait_for_selector("[data-test=hafta-testi], [data-test=hafta-testi-sonuc], .card", timeout=20000); out["acilis_sn"] = round(time.time() - t0, 1)
    pg.screenshot(path=os.path.join(oa.OUT, "ilk.jpg"), type="jpeg", quality=60, full_page=True)
    sorular = []
    for i in range(80):
        if pg.locator("[data-test=hafta-testi-sonuc]").count() or not pg.locator("[data-test=hafta-testi]").count(): break
        oa.N["ekran"] = i; oa.DURUM.update(yer="hafta", durak=f"hafta{H}", seans=0)
        notlar = oa.ekran_not(pg)
        once = pg.get_attribute("[data-test=hafta-testi]", "data-q")
        try: r = oa.dril(pg, "[data-test=hafta-testi]", notlar, "h-soru")
        except Exception as e:
            pg.screenshot(path=os.path.join(oa.OUT, f"takilma-{i}.jpg"), type="jpeg", quality=60, full_page=True)
            out["takilma"] = f"{i}: {str(e)[:200]}"; break
        if r.get("cevap") == "REDDEDİLDİ" or r.get("kesin"): pg.screenshot(path=os.path.join(oa.OUT, f"s{i:02d}.jpg"), type="jpeg", quality=60, full_page=True)
        sorular.append(r)
        oa.bekle(pg, lambda: pg.locator("[data-test=hafta-testi-sonuc]").count() > 0 or (pg.get_attribute("[data-test=hafta-testi]", "data-q") or "") != once, 6)
    out["bitti"] = pg.locator("[data-test=hafta-testi-sonuc]").count() > 0
    if out["bitti"]:
        e = pg.locator("[data-test=hafta-testi-sonuc]")
        out["sonuc"] = [e.get_attribute("data-dogru"), e.get_attribute("data-toplam"), e.get_attribute("data-gecti")]
        out["sonuc_metin"] = pg.inner_text("[data-test=hafta-testi-sonuc]")[:600]
    pg.screenshot(path=os.path.join(oa.OUT, "son.jpg"), type="jpeg", quality=60, full_page=True)
    out["ekran"] = len(sorular); out["sayfa_hatasi"] = list(ERR)
    out["kesin"] = [(r["n"], r.get("govde"), r.get("kesin"), r.get("soru") or r.get("yazilan")) for r in sorular if r.get("kesin")]
    out["sinirda"] = [(r["n"], r.get("govde"), r.get("sinirda")) for r in sorular if r.get("sinirda") and not r.get("kesin")]
    out["reddedilen"] = [(r["n"], r.get("govde"), r.get("yazilan"), r.get("geri")) for r in sorular if r.get("cevap") == "REDDEDİLDİ"]
    out["cevap"] = [r.get("cevap") for r in sorular]
    out["geri"] = [(r["n"], r.get("govde"), (r.get("yazilan") or "")[:70], (r.get("geri") or "").replace("\n", " ")[:90]) for r in sorular]
    b.close()
srv.shutdown()
json.dump(out, open(os.path.join(oa.OUT, "hafta.json"), "w"), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in out.items() if k != "cevap"}, ensure_ascii=False, indent=1))
