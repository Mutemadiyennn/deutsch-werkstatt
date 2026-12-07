"""
K-19b gerçek veriyle prova yürüyüşü: gizli raftaki A1 ders 1 paketinin ve rol dosyasının (`kitap/rol/a1-u01.json`) yedi günü.
Her gün son adımdan açılır (e2e bayrağı), gün biter, tanımalı sayfa yeniden açılır: günün sahnesi varsa "Bugünün sahnesi" kartı,
beş tur baştan sona sahte tanıma ile. Yollar günlere dağılır: tanındı (çoğu gün), tutmadı → kendin karar ver (2. gün ilk satır),
izin yok (3. gün bütün prova). Ölçümler: gün başına sahne, tur başına öğrencinin söylediği sıra, kilitleyen satır 0, metinsiz turda
Almanca yok, 44 px altı hedef yok, konsol hatası 0; sonda konuşma sayacının satır toplamı ve öğrenci sıralarının kelime sayısı
(sesli konuşma süresinin hesabı için). Açık depoda kitap içeriği yoktur: `--raf` verilmezse "atlandı" der ve başarıyla biter.
  python3 tests/e2e/v2_kitap_prova_gercek.py --raf ../dw-medya [--browser webkit] [--out DIR]
"""
import os, sys, json, mimetypes, re

_yol = os.path.join(os.path.dirname(os.path.abspath(__file__)), "v2_kitap_prova.py")
_g = {"__file__": _yol, "__name__": "k19_prova"}
exec(compile(open(_yol, encoding="utf-8").read().split("\nwith sync_playwright() as p:")[0], _yol, "exec"), _g)
from common import serve, new_page, login_onboard, check, finish, arg, raf_bagla, default_ai
from playwright.sync_api import sync_playwright
gun_bitir, sira_oyna, olc, SAHTE_SR, SES_SAHTE, BAYRAK, gez = (_g[k] for k in ("gun_bitir", "sira_oyna", "olc", "SAHTE_SR", "SES_SAHTE", "BAYRAK", "gez"))
from v2_kitap_ortak import yoksun_ekle

RAF_KOK = arg("--raf")
if not RAF_KOK:
    print("v2_kitap_prova_gercek: atlandı (--raf verilmedi; açık depoda kitap paketi yok)")
    sys.exit(0)
RAF_KOK = os.path.abspath(RAF_KOK)
PORT = int(os.environ.get("PORT", "4273")); _g["PORT"] = PORT
OUT = arg("--out", "/tmp/kitap-prova-gercek")
TARAYICI = arg("--browser", "chromium")
W, H = 430, 932
RAF = "https://raf.test"
mimetypes.add_type("image/webp", ".webp"); mimetypes.add_type("text/vtt", ".vtt")
CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization, Range", "Access-Control-Expose-Headers": "X-Raf, Content-Length"}
def raf(route):
    req = route.request
    if req.method == "OPTIONS": return route.fulfill(status=204, headers=CORS)
    yol = req.url[len(RAF) + 1:].split("?")[0]
    if yol == "saglik.txt": return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "text/plain"}, body="ok")
    tam = os.path.normpath(os.path.join(RAF_KOK, yol))
    if not tam.startswith(RAF_KOK + os.sep) or not os.path.isfile(tam): return route.fulfill(status=404, headers={**CORS, "X-Raf": "1"}, body="")
    with open(tam, "rb") as f: govde = f.read()
    return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": mimetypes.guess_type(tam)[0] or "application/octet-stream"}, body=govde)

ROL = json.load(open(os.path.join(RAF_KOK, "kitap", "rol", "a1-u01.json"), encoding="utf-8"))
PAKET = json.load(open(os.path.join(RAF_KOK, "a1", "u01", "paket.json"), encoding="utf-8"))
GUNLER = sorted(g["gun"] for g in PAKET["gunler"])

def gun_sonuna(pg, gun):
    """günü son ekranından aç, bitir; tanımalı belgeyle yeniden aç → kart ya da gün sonu"""
    pg.evaluate("() => { sessionStorage.setItem('e2e-sr', '0'); sessionStorage.setItem('e2e-kitap-ekran', '9999'); }")
    gez(pg, f"http://127.0.0.1:{PORT}/#/kitap/A1/1/gun/{gun}")
    if not gun_bitir(pg): return False
    pg.evaluate("() => sessionStorage.setItem('e2e-sr', '1')")
    gez(pg, f"http://127.0.0.1:{PORT}/#/kitap/A1/1/gun/{gun}")
    pg.wait_for_selector("[data-test=bolum-sonu], [data-test=prova-karti]", timeout=20000)
    return True

def tur(pg, t, kip, olcum):
    if pg.get_attribute("[data-test=prova]", "data-tur") != str(t): check(False, f"tur {t} açılmadı"); return False
    if t == 1: pg.click("[data-test=prova-devam]"); return True
    ogr, kelime, kendin, ilk, goruldu = 0, 0, 0, True, set()
    for _ in range(120):
        hal = pg.get_attribute("[data-test=prova]", "data-hal")
        if hal == "tur-sonu": break
        if ilk and hal in ("sira", "kendin"): olc(pg, f"{olcum['ad']} tur {t}", metinsiz=(t == 5)); ilk = False
        sira = pg.get_attribute("[data-test=prova]", "data-sira")
        if hal in ("sira", "kendin") and sira not in goruldu:
            goruldu.add(sira)
            h = pg.locator("[data-test=e2e-prova-hedef]")
            if h.count(): kelime += len(re.findall(r"[\wÄÖÜäöüß]+", h.get_attribute("data-de") or ""))
            ogr += 1
        k = kip(ogr) if callable(kip) else kip
        r = sira_oyna(pg, k)
        if r == "kendin": kendin += 1; sira_oyna(pg, k)  # "Oldu" ile geçer
        if r == "tanindi": pg.wait_for_function("() => { const e = document.querySelector('[data-test=prova]'); return !e || e.dataset.hal !== 'tanindi'; }", timeout=4000)
    ok = pg.get_attribute("[data-test=prova]", "data-hal") == "tur-sonu"
    olcum["turlar"].append((t, ogr, kelime, kendin)); olcum["kilit"] += 0 if ok else 1
    if ok: pg.click("[data-test=prova-sonraki-tur]")
    return ok

with sync_playwright() as p:
    serve(PORT)
    os.makedirs(OUT, exist_ok=True)
    tarayici = getattr(p, TARAYICI).launch()
    ctx = tarayici.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, has_touch=True, color_scheme="light", reduced_motion="reduce", locale="tr-TR", service_workers="block")
    yoksun_ekle(ctx); ctx.add_init_script(SAHTE_SR); ctx.add_init_script(SES_SAHTE); ctx.add_init_script(BAYRAK)
    hatalar = []
    pg = new_page(ctx, default_ai)
    pg.on("console", lambda m: hatalar.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    pg.route(f"{RAF}/**", raf)
    login_onboard(pg, PORT)
    check(raf_bagla(pg, f"http://127.0.0.1:{PORT}/", RAF) == "bagli", "sahte raf bağlandı")
    rapor = []
    for i, gun in enumerate(GUNLER):
        if not gun_sonuna(pg, gun): check(False, f"gün {gun}: gün sonuna gelinemedi"); continue
        sahneli = str(gun) in ROL["gunler"]
        kart = pg.locator("[data-test=prova-karti]").count() == 1
        check(kart == sahneli, f"gün {gun}: kart {'var' if kart else 'yok'} (rol dosyasında sahne {'var' if sahneli else 'yok'})")
        if not kart: continue
        if i < 2: pg.screenshot(path=os.path.join(OUT, f"a1-u01-g{gun}-kart.png"))
        pg.click("[data-test=prova-basla]"); pg.wait_for_selector("[data-test=prova]")
        kip = "izin" if i == 2 else (lambda n: "yanlis" if n <= 2 else "aynen") if i == 1 else "aynen"
        o = {"ad": f"gün {gun}", "turlar": [], "kilit": 0}
        for t in (1, 2, 3, 4, 5):
            if not tur(pg, t, kip, o): break
            if i == 0 and t in (3, 5): pg.screenshot(path=os.path.join(OUT, f"a1-u01-g{gun}-tur{t}.png"))
        pg.wait_for_selector("[data-test=bolum-sonu]", timeout=8000)
        check(o["kilit"] == 0 and len(o["turlar"]) == 4, f"gün {gun}: beş tur bitti, kilitleyen satır {o['kilit']}")
        rapor.append({"gun": gun, "sahne": ROL["gunler"][str(gun)], "kendi_bilgisi": gun in ROL["kendi_bilgisi_gunler"], "turlar": o["turlar"]})
    k = pg.evaluate("""async () => { const d = await new Promise((ok, no) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); q.onerror = no; });
      const v = await new Promise((ok, no) => { const r = d.transaction('meta').objectStore('meta').get('kitap:konusma'); r.onsuccess = () => ok(r.result); r.onerror = no; }); d.close(); return v ? v.value : null; }""")
    toplam = sum(g.get("satir", 0) for g in (k or {}).values())
    beklenen = sum(t[1] for r in rapor for t in r["turlar"])
    check(toplam == beklenen, f"konuşma sayacı satır toplamı {toplam} = söylenen sıra {beklenen}")
    json.dump({"gunler": rapor, "sayac": k}, open(os.path.join(OUT, "prova-gercek.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("ÖZET:", json.dumps([(r["gun"], [t[1] for t in r["turlar"]], sum(t[2] for t in r["turlar"])) for r in rapor]))
    check(not hatalar, f"konsol hatası yok ({hatalar[:3]})")
    ctx.close(); tarayici.close()
finish()
