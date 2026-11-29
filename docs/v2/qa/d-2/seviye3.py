"""D-2b (PM ek işi): seviye tespiti GERÇEK havuzla, üç öğrenci. Paket: DW_E2E_TESPIT=gercek ile derlenen web/dist-e2e-gercek.
  hic   : her maddede "Bilmiyorum"
  orta  : 1.–4. haftanın maddeleri doğru, 5.–8. hafta "Bilmiyorum"; haftasız çekirdek maddeler sırayla bir doğru bir bilmiyorum
  bilen : hepsi doğru
Her biri: bitiyor mu, madde sayısı, süre (madde × 25 sn tahmini + gerçek koşu), karar, birincil eylem, eylemden sonra Bugün (hangi gün,
içerikte var mı, açılıyor mu). 'orta' yolunda yarıda bırak (yeniden yükleme) → Sürdür.
  E2E_DIST=web/dist-e2e-gercek python3 seviye3.py --profil hic --port 4680 --out /tmp/d2b/sv-hic"""
import sys, os, json, time
E2E = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "..", "tests", "e2e"))
os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", "/opt/pw-browsers"); os.environ.setdefault("E2E_DIST", "web/dist-e2e-gercek")
def arg(n, d=None): return sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
PROFIL = arg("--profil", "hic"); PORT = int(arg("--port", 4680)); OUT = arg("--out", f"/tmp/d2b/sv-{PROFIL}"); os.makedirs(OUT, exist_ok=True)
sys.argv += ["--browser", "chromium", "--device", "iPhone 15", "--shots", OUT]
sys.path.insert(0, E2E); os.chdir(E2E)
import common
from common import serve, launch, new_page, login_onboard, content_file
import v2_seviye as sv
from playwright.sync_api import sync_playwright
GUNLER = {g["day"] for g in content_file("index.json")["m1"]}
R = {"profil": PROFIL, "paket_gunleri": [min(GUNLER), max(GUNLER), sorted(GUNLER)[-15:]]}
say = {"n": 0}
def kip(m):
    say["n"] += 1
    if PROFIL == "hic": return "bilmiyorum"
    if PROFIL == "bilen": return "dogru"
    h = int(m["hafta"]) if m.get("hafta") else 0
    if h: return "dogru" if h <= 4 else "bilmiyorum"
    return "dogru" if say["n"] % 2 else "bilmiyorum"
def sot(pg, ad): pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT, ad + ".png"))
srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
with sync_playwright() as p:
    b, ctx = launch(p)
    ctx.add_init_script("try { sessionStorage.setItem('e2e-akis-gunler', '\"hepsi\"'); sessionStorage.setItem('e2e-gun-kilidi', 'acik'); } catch (e) {}")
    pg = new_page(ctx); login_onboard(pg, PORT, tespit=True); t0 = time.time()
    pg.click("[data-test=tespit-basla]")
    import inspect, textwrap
    kaynak = textwrap.dedent(inspect.getsource(sv.coz)).replace("while n < 200", "while n < 600")
    ns = dict(sv.__dict__); exec(kaynak, ns)
    goruldu, aralar = ns["coz"](pg, kip, "light", "x", reload_at=8 if PROFIL == "orta" else None)
    R["sure_sn_kosu"] = round(time.time() - t0); R["madde"] = len(goruldu); R["tahmini_dk"] = round(len(goruldu) * 25 / 60, 1)
    R["haftalar"] = sorted({m["hafta"] for m in goruldu if m["hafta"]}, key=int); R["derin"] = sorted({m["hafta"] for m in goruldu if m["asama"] == "derin"}, key=int)
    R["aralar"] = [(a["h"], a["d"]) for a in aralar]
    r = sv.rapor(pg); R["karar"] = r["karar"]; R["genel"] = r["genel"]; R["birincil"] = r["birincil"]; R["rapor_metin"] = r["metin"][:900]; R["hafta_oran"] = r["hafta"]
    sot(pg, "rapor"); pg.screenshot(path=os.path.join(OUT, "rapor-tam.png"), full_page=True)
    eylem = pg.locator(".actionbar .btn.primary, [class*=actionbar] .btn.primary").first
    R["eylem"] = eylem.inner_text().strip() if eylem.count() else None
    R["eylem_acik"] = bool(eylem.count() and eylem.is_enabled())
    R["rapor_alt_baglantilar"] = pg.evaluate("() => [...document.querySelectorAll('main a, .actionbar a, .actionbar button')].map(a => [(a.innerText||'').trim().slice(0,50), a.getAttribute('href'), a.disabled || false])")
    if R["eylem_acik"]: eylem.click()
    pg.wait_for_timeout(2500); R["eylem_sonrasi_hash"] = pg.evaluate("location.hash"); R["eylem_sonrasi_metin"] = pg.inner_text("main")[:700]; sot(pg, "eylem-sonrasi")
    if "plan" in R["eylem_sonrasi_hash"]:
        pg.screenshot(path=os.path.join(OUT, "plan-tam.png"), full_page=True)
    pg.goto(base + "#/today"); pg.wait_for_timeout(2500)
    R["bugun_metin"] = pg.inner_text("main")[:700]
    R["bugun_basla"] = pg.get_attribute("[data-test=m1-devam]", "href") if pg.locator("[data-test=m1-devam]").count() else None
    R["bugun_yolgun"] = pg.evaluate("() => [...document.querySelectorAll('[data-test=yol] section.yolgun, [data-test^=gun-]')].map((s) => s.dataset.test).slice(0, 8)")
    R["baslangic"] = pg.evaluate(sv.META, "seviye:baslangic")
    sot(pg, "bugun")
    if R["bugun_basla"]:
        import re
        g = int(re.sub(r"\D", "", R["bugun_basla"].split("/")[-1]) or 0); R["basla_gun_icerikte"] = g in GUNLER
        pg.click("[data-test=m1-devam]"); pg.wait_for_timeout(3500)
        R["basla_sonrasi_hash"] = pg.evaluate("location.hash"); R["basla_sonrasi_metin"] = pg.inner_text("main")[:400]; sot(pg, "basla-sonrasi")
    R["sayfa_hatasi"] = common.ERR
    b.close()
srv.shutdown()
json.dump(R, open(os.path.join(OUT, "sonuc.json"), "w"), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in R.items() if k not in ("rapor_metin",)}, ensure_ascii=False, indent=1))
