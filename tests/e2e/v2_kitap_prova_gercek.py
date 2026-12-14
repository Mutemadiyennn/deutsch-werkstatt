"""
K-19b gerçek veriyle prova yürüyüşü: gizli raftaki A1 ders 1 paketinin ve rol dosyasının (`kitap/rol/a1-u01.json`) yedi günü.
Her gün son adımdan açılır (e2e bayrağı), gün biter, tanımalı sayfa yeniden açılır: günün sahnesi varsa "Bugünün sahnesi" kartı,
beş tur baştan sona sahte tanıma ile. Yollar günlere dağılır: tanındı (çoğu gün), tutmadı → kendin karar ver (2. gün ilk satır),
izin yok (3. gün bütün prova). Ölçümler: gün başına sahne, tur başına öğrencinin söylediği sıra, kilitleyen satır 0, metinsiz turda
Almanca yok, 44 px altı hedef yok, konsol hatası 0; sonda konuşma sayacının satır toplamı ve öğrenci sıralarının kelime sayısı
(sesli konuşma süresinin hesabı için). Açık depoda kitap içeriği yoktur: `--raf` verilmezse "atlandı" der ve başarıyla biter.
  python3 tests/e2e/v2_kitap_prova_gercek.py --raf ../dw-medya [--browser webkit] [--out DIR]
"""
import os, sys, json, mimetypes, re, time

_yol = os.path.join(os.path.dirname(os.path.abspath(__file__)), "v2_kitap_prova.py")
_g = {"__file__": _yol, "__name__": "k19_prova"}
exec(compile(open(_yol, encoding="utf-8").read().split("\nwith sync_playwright() as p:")[0], _yol, "exec"), _g)
from common import serve, new_page, login_onboard, check, finish, arg, raf_bagla, default_ai
from playwright.sync_api import sync_playwright
gun_bitir, sira_oyna, olc, SAHTE_SR, SES_SAHTE, BAYRAK, gez = (_g[k] for k in ("gun_bitir", "sira_oyna", "olc", "SAHTE_SR", "SES_SAHTE", "BAYRAK", "gez"))
SIGMA_STIL, SIGMA_OLC = _g["SIGMA_STIL"], _g["SIGMA_OLC"]
# K-130: gerçek rafta karşı rolün satırı kitabın kaydından çalınır (K-27c), 5 sn'yi geçebilir: karşı sıra 30 sn bekler, süresi ölçülür
KARSI_SN = []
def sira_oyna(pg, kip, kare=None):
    if pg.get_attribute("[data-test=prova]", "data-hal") != "karsi": return _g["sira_oyna"](pg, kip, kare)
    s, t0 = pg.get_attribute("[data-test=prova]", "data-sira"), time.time()
    pg.wait_for_function("(s) => { const e = document.querySelector('[data-test=prova]'); return !e || e.dataset.sira !== s || e.dataset.hal === 'tur-sonu'; }", arg=s, timeout=30000)
    KARSI_SN.append(time.time() - t0); return "gecti"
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

# K-93: uzun satır parça parça: büyük yazı yalnız o anki parça (≤ 15 kelime, parçadan parçaya değişir), aynı metni taşıyan iki balon
# yok, komşu balon o anki satırı göstermez; karşı tarafın uzun satırı 20 px ve ekranın yarısını geçmez; güvenli alan 59 / 34 iken taşma 0
EKRAN = """() => { const t = (s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\\s+/g, ' ').trim() : ''; };
  const h = document.querySelector('[data-test=e2e-prova-hedef]');
  const ku = document.querySelector('[data-test=prova-karsi-uzun]');
  const kb = ku && ku.querySelector('.kit-balon'), kd = ku && ku.querySelector('.kit-de');
  return { parca: h ? +h.dataset.parca : 0, parcalar: h ? +h.dataset.parcalar : 1, buyuk: t('[data-test=prova-satir-de]'), soylenen: t('[data-test=prova-soylenen]'),
    onceki: t('[data-test=prova-onceki] .kit-balon'), siradaki: t('[data-test=prova-siradaki] .kit-balon'), karsi: t('[data-test=prova-karsi] .kit-balon'),
    karsi_uzun: ku ? { px: parseFloat(getComputedStyle(kd).fontSize), boy: Math.round(kb.getBoundingClientRect().height), h: innerHeight } : null }; }"""
temiz = lambda x: x.replace("…", "").strip()

def ekran_olc(pg, t, olcum):
    e = pg.evaluate(EKRAN)
    if e["karsi_uzun"]: olcum["karsi_uzun"].append(e["karsi_uzun"])
    if e["parcalar"] > 1 and e["buyuk"]:
        olcum["parcalar"].append((t, e["parca"], e["parcalar"], len(e["buyuk"].split()), hash(e["buyuk"])))  # kitabın metni çıktıya yazılmaz
    balonlar = [b for b in (e["onceki"], e["siradaki"], e["karsi"], e["buyuk"]) if b]
    if len(set(balonlar)) != len(balonlar) or (e["buyuk"] and any(temiz(e["buyuk"]) in temiz(b) for b in (e["onceki"], e["siradaki"]) if b)):
        olcum["ayni"].append((t, e["parca"], len(balonlar)))
    pg.evaluate(SIGMA_STIL)
    o = pg.evaluate(SIGMA_OLC, "[data-test=prova]")
    if o and max(o["sayfa"], o["ic"]) > 0: olcum["tasma"].append((t, e["parca"], o["sayfa"], o["ic"]))

def tur(pg, t, kip, olcum):
    if pg.get_attribute("[data-test=prova]", "data-tur") != str(t): check(False, f"tur {t} açılmadı"); return False
    if t == 1: pg.click("[data-test=prova-devam]"); return True
    ogr, kelime, kendin, ilk, goruldu = 0, 0, 0, True, set()
    for _ in range(120):
        hal = pg.get_attribute("[data-test=prova]", "data-hal")
        if hal == "tur-sonu": break
        if hal in ("sira", "karsi"): ekran_olc(pg, t, olcum)
        if olcum.get("kare") and hal == "sira" and t in (2, 3) and pg.get_attribute("[data-test=e2e-prova-hedef]", "data-parcalar") not in (None, "1"):
            olcum["kare"](f"tur{t}-parca{pg.get_attribute('[data-test=e2e-prova-hedef]', 'data-parca')}")
        if ilk and hal in ("sira", "kendin"): olc(pg, f"{olcum['ad']} tur {t}", metinsiz=(t == 5)); ilk = False
        sira = pg.get_attribute("[data-test=prova]", "data-sira")
        if hal in ("sira", "kendin") and sira not in goruldu:
            goruldu.add(sira)
            h = pg.locator("[data-test=e2e-prova-hedef]")
            if h.count(): kelime += len(re.findall(r"[\wÄÖÜäöüß]+", h.get_attribute("data-de") or ""))
            ogr += 1
        k = kip(ogr) if callable(kip) else kip
        r = sira_oyna(pg, k, olcum.get("kare_dinliyor") if t == 3 else None)
        if r == "tanindi" and t == 3 and olcum.get("kare_dinliyor"): olcum["kare_dinliyor"]("dogru"); olcum["kare_dinliyor"] = None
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
    # K-130: sayfa hatası o anki adımla ve saatle yazılır (sayfadaki dinleyici bağlamı hata anında konsola bırakır)
    ctx.add_init_script("""addEventListener('error', () => { const a = document.querySelector('[data-test=kitap-adim]'), p = document.querySelector('[data-test=prova]');
      console.debug('[k130] ' + (a ? 'adım ' + a.dataset.adim : p ? 'prova tur ' + p.dataset.tur + ' ' + p.dataset.hal : location.hash)); }, true)""")
    baglam = ["?"]
    pg.on("console", lambda m: baglam.__setitem__(0, m.text[7:]) if m.text.startswith("[k130] ") else None)
    pg.on("pageerror", lambda e: (hatalar.append(f"{e} [{baglam[0]} · {time.strftime('%H:%M:%S')}]"), print("  sayfa hatası:", hatalar[-1], flush=True)))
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
        o = {"ad": f"gün {gun}", "turlar": [], "kilit": 0, "parcalar": [], "ayni": [], "tasma": [], "karsi_uzun": []}
        if i == 0:
            pg.evaluate(SIGMA_STIL)
            o["kare"] = lambda ad: pg.screenshot(path=os.path.join(OUT, f"a1-u01-g{gun}-{ad}.png"))
            o["kare_dinliyor"] = lambda ad: pg.screenshot(path=os.path.join(OUT, f"a1-u01-g{gun}-{ad}.png"))
        for t in (1, 2, 3, 4, 5):
            if not tur(pg, t, kip, o): break
            if i == 0 and t in (3, 5): pg.screenshot(path=os.path.join(OUT, f"a1-u01-g{gun}-tur{t}.png"))
        pg.wait_for_selector("[data-test=bolum-sonu]", timeout=8000)
        check(o["kilit"] == 0 and len(o["turlar"]) == 4, f"gün {gun}: beş tur bitti, kilitleyen satır {o['kilit']}")
        uzun = [x for x in o["parcalar"] if x[3] > 15]
        check(not uzun, f"gün {gun}: parça görünümünde büyük yazı ≤ 15 kelime ({len(o['parcalar'])} parça ekranı; uzun: {[x[:4] for x in uzun[:2]]})")
        for tt in sorted({x[0] for x in o["parcalar"]}):
            ps = [x for x in o["parcalar"] if x[0] == tt]
            check(all(a[4] != b[4] for a, b in zip(ps, ps[1:]) if a[1] != b[1]), f"gün {gun} tur {tt}: büyük yazı parçadan parçaya değişir ({[(x[1], x[2], x[3]) for x in ps]})")
        check(not o["ayni"], f"gün {gun}: aynı metni taşıyan iki balon yok ({o['ayni'][:2]})")
        check(not o["tasma"], f"gün {gun}: güvenli alan 59 / 34 iken taşma yok ({o['tasma'][:3]})")
        check(all(k["px"] <= 20 and k["boy"] <= k["h"] / 2 for k in o["karsi_uzun"]), f"gün {gun}: karşı tarafın uzun satırı 20 px, balon ekranın yarısını geçmez ({o['karsi_uzun'][:2]})")
        if i == 0: print(f"  K-93 gün {gun}: parça ekranı {len(o['parcalar'])}, karşı uzun ölçü {len(o['karsi_uzun'])}: {[x[:4] for x in o['parcalar']]}")
        rapor.append({"gun": gun, "sahne": ROL["gunler"][str(gun)], "kendi_bilgisi": gun in ROL["kendi_bilgisi_gunler"], "turlar": o["turlar"]})
    k = pg.evaluate("""async () => { const d = await new Promise((ok, no) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); q.onerror = no; });
      const v = await new Promise((ok, no) => { const r = d.transaction('meta').objectStore('meta').get('kitap:konusma'); r.onsuccess = () => ok(r.result); r.onerror = no; }); d.close(); return v ? v.value : null; }""")
    toplam = sum(g.get("satir", 0) for g in (k or {}).values())
    beklenen = sum(t[1] for r in rapor for t in r["turlar"])
    check(toplam == beklenen, f"konuşma sayacı satır toplamı {toplam} = söylenen sıra {beklenen}")
    json.dump({"gunler": rapor, "sayac": k}, open(os.path.join(OUT, "prova-gercek.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"karşı satır: {len(KARSI_SN)}, en uzun {max(KARSI_SN, default=0):.1f} sn")
    print("ÖZET:", json.dumps([(r["gun"], [t[1] for t in r["turlar"]], sum(t[2] for t in r["turlar"])) for r in rapor]))
    check(not [h for h in hatalar if "ResizeObserver" in h], "ResizeObserver döngüsü yok (K-130: balondaki Almanca metnin ölçümü sonraki karede)")
    check(not hatalar, f"konsol hatası yok ({hatalar[:3]})")
    ctx.close(); tarayici.close()
finish()
