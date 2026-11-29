"""D-1 sarmalayıcı: ogrenci_akis'i önceki günler ogrenci_devam.tohumla ile bitmiş olarak koşar.
Bilgi durumu: önceki günlerin içeriğindeki bütün Almanca ('de', 'accepted', yeni_kartlar sözcükleri) bilinir sayılır (yaklaşım)."""
import sys, os
E2E = "/home/claude/deutsch-werkstatt/tests/e2e"
sys.path.insert(0, E2E); os.chdir(E2E)
import ogrenci_akis as oa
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
print(f"önceki günlerden bilinen sözcük: {on}")

orig = oa.login_onboard
def lo(pg, port, **k):
    orig(pg, port, **k); pg.wait_for_selector("[data-tab=today]")
    pg.evaluate("() => sessionStorage.setItem('e2e-akis-gunler', '\"hepsi\"')")  # yayındaki policy.akis.gunler = "hepsi"
    y = tohumla(pg, oa.GUN, 0)
    print(f"tohumlanan adım: {len(y)}")
    base = f"http://127.0.0.1:{port}/"
    pg.goto(base + "#/learn"); pg.goto(base + "#/today")
    pg.wait_for_selector("[data-test=m1-devam]", timeout=15000)
oa.login_onboard = lo
# boş yer tutucu ("tekrar" adımı) art arda aynı görünür: ekran imzasına tıklama sayacı eklenir ki betik "değişmedi" sanmasın
SAY = {"n": 0}; YT = []
_imza, _tikla = oa.imza, oa.tikla
def tikla2(pg, sel):
    if sel == "[data-test=akis-devam]": SAY["n"] += 1
    return _tikla(pg, sel)
oa.tikla = tikla2
oa.imza = lambda pg: _imza(pg) + "#" + str(SAY["n"])
_med = oa.medya_adim
HATA = {"n": 0}
def med2(pg):
    try: return _med(pg)
    except Exception:
        HATA["n"] += 1
        if HATA["n"] <= 2:
            pg.screenshot(path=os.path.join(oa.OUT, f"takilma-{HATA['n']}.png"))
            print("   [takılma] data-test:", pg.evaluate("() => [...document.querySelectorAll('[data-test]')].map(e => e.dataset.test).join(' ')")[:600])
            print("   [takılma] main:", pg.inner_text("main")[:900].replace(chr(10), " | "))
        # betiğin içerikten okuduğu dikte basamağı ekrandakinden farklı (uygulama basamağı uyarlıyor): ekrandaki basamağa göre geç
        for sev in ("usta", "orta", "gercek", "zor", "kolay"):
            k = f"[data-test=dikte-{sev}]"
            if pg.locator(k).count():
                ALT["n"] += 1; ALT["sev"].append(sev)
                if pg.locator(f"{k} [data-test=answer]").count():
                    pg.locator(f"{k} [data-test=answer]").first.fill("ich weiß nicht"); pg.locator(f"{k} [data-test=submit]").first.click()
                elif pg.locator(f"{k} [data-test=banka]").count():
                    while pg.locator(f"{k} [data-test=banka]:not([disabled])").count(): pg.locator(f"{k} [data-test=banka]:not([disabled])").first.click()
                    pg.locator(f"{k} [data-test=submit]").first.click()
                elif pg.locator(f"{k} button.opt").count(): pg.locator(f"{k} button.opt").first.click()
                oa.bekle(pg, lambda: oa.var(pg, f"{k} [data-test=next]"), 5)
                pg.locator(f"{k} [data-test=next]").first.click()
                print(f"   [dikte basamağı ekranda {sev}: betik yedeğiyle geçildi]")
                return oa.kaydet("m-dikte", f"dikte-{sev}", cevap="yedek")
        raise
ALT = {"n": 0, "sev": []}
oa.medya_adim = med2
oa.main()
