"""
Geri gezinme grafiği (PM P0-5, gerçek telefon: alt sayfalar arasında geri döngüsü). Turun her ekranı (yerleşim bekçisinin listesi,
state.ts'in bütün dalları) için: önce başka bir alt sayfaya gidilir (giriş noktası farklı olsun), sonra ekran açılır ve geri/X'e
basılır. Sekme içi ekranda en çok 3 basışta bir sekme köküne (#/today, #/yol, #/koy, #/ben) varılmalı ve yol üstünde hiçbir ekran
iki kez görülmemeli (döngü yok). Sekme çubuğundaki her sekme, alt sayfadayken de o sekmenin kökünü açar.
  python3 tests/e2e/v2_geri_grafik.py [--browser webkit] [--out /tmp/shots/geri.json]
"""
import json, os
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, arg, content_file
import gezgin

PORT = 4255
KOK = {"#/today", "#/yol", "#/koy", "#/ben"}
ONCE = ["#/sozluk", "#/ben/ayarlar", "#/koy/kutuphane"]
# serbest konuşma bayrağı kapalıyken #/ben/hakkimda Ben kökünü çizer (geri oku yok, kök gibi davranır; app.tsx)
# İstisnalar (adıyla ve gerekçesiyle): serbest konuşma bayrağı kapalıyken #/ben/hakkimda Ben kökünü çizer (geri oku yok; app.tsx)
ISTISNA = {"#/ben/hakkimda": "bayrak kapalıyken Ben kökü çizilir",
           # iki adımlı tam ekran zincir (tekrar → sonuç → X giriş noktasına); testte giriş bir alt sayfa olduğundan 4 basış, kökten girişte 2
           "#/hafta/1/tekrar/1,2": "tekrar → sonuç → giriş (alt sayfa) → kök", "#/seviye/tekrar/1,2": "tekrar → rapor → giriş (alt sayfa) → kök"}

def tur_ekranlari():
    """Gezginin ekranları + rotası olan öbür ekranlar (state.ts parseHash dalları; yerleşim bekçisinin listesiyle aynı)"""
    idx = content_file("index.json")
    gunler = sorted(int(k) for k in idx["files"]["m1"])
    g = 2 if 2 in gunler else gunler[0]
    gun = content_file(idx["files"]["m1"][str(g)])
    ses = (gun.get("sesler") or [{}])[0].get("id")
    ek = ["#/ses", "#/ben/kurs", "#/ben/hakkimda", "#/ben/ayarlar/raf", "#/odak", "#/gorevler", "#/sozluk", f"#/rehber/{g}",
          "#/harita", "#/hafta/1", "#/hafta/1/sonuc", "#/hafta/1/tekrar/1,2", f"#/prova/{g}", f"#/okuma/{g}", f"#/sinav/{g}", f"#/m1/{g}",
          "#/garden", f"#/garden/{g}", f"#/ders/{idx['temel'][0]['id']}", "#/assess/result", "#/seviye/tekrar/1,2"]
    if ses: ek += [f"#/m1/{g}/{ses}", f"#/m1/{g}/{ses}/1", f"#/m1/{g}/{ses}/2"]
    out = list(gezgin.screens())
    return out + [x for x in ek if x not in out]

def hash_(pg):
    h = pg.evaluate("location.hash") or "#/today"
    return "#/today" if h in ("#/", "#") else h

def main():
    ekranlar = [e for e in tur_ekranlari() if e not in KOK]
    serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    rap = {"ekran": 0, "sorun": [], "yol": {}}
    with sync_playwright() as p:
        b, ctx = launch(p); pg = new_page(ctx)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        for scr in ekranlar:
            once = next(x for x in ONCE if x != scr)
            pg.goto(base + "#/koy"); pg.wait_for_timeout(150)
            pg.evaluate("(h) => { location.hash = h; }", once); pg.wait_for_timeout(300)
            pg.evaluate("(h) => { location.hash = h; }", scr); pg.wait_for_timeout(700)
            yol = [hash_(pg)]; tik = []
            for _ in range(3):
                if yol[-1] in KOK: break
                d = pg.locator("[data-test=geri], [data-test=kapat], [data-test=akis-cik], [data-test=call-later]").first
                if not d.count(): break
                tik.append(d.get_attribute("data-test")); d.click(); pg.wait_for_timeout(450); yol.append(hash_(pg))
            rap["yol"][scr] = {"yol": yol, "tik": tik}; rap["ekran"] += 1
            # inceleme #339 P1-1: tam ekran ekranlar da muaf değil; çıkışı olmayan ekran da sorun (istisna yalnız adıyla ve gerekçesiyle)
            if len(set(yol)) < len(yol): rap["sorun"].append(f"{scr}: döngü {yol}")
            elif yol[-1] not in KOK and scr not in ISTISNA: rap["sorun"].append(f"{scr}: 3 basışta sekme kökü yok {yol} ({tik or 'çıkış düğmesi yok'})")
        # Kelime haritam (Ben → #/harita): tek basışla Köy (PM, #339)
        pg.goto(base + "#/ben"); pg.wait_for_selector("[data-test=kelime-haritam]"); pg.click("[data-test=kelime-haritam]"); pg.wait_for_timeout(500)
        pg.locator("[data-test=geri]").first.click(); pg.wait_for_timeout(450)
        if hash_(pg) != "#/koy": rap["sorun"].append(f"Kelime haritam → geri: {hash_(pg)} (beklenen #/koy)")
        # kökten giriş + X: Köy → Kütüphane → ders → X → Kütüphane → geri → Köy
        pg.goto(base + "#/koy"); pg.wait_for_timeout(200); pg.evaluate("(h) => { location.hash = h; }", "#/koy/kutuphane"); pg.wait_for_timeout(400)
        pg.locator("[data-test=temel-ders]").first.click(); pg.wait_for_timeout(700)
        x = pg.locator("[data-test=geri], [data-test=kapat], [data-test=akis-cik]").first
        if x.count(): x.click(); pg.wait_for_timeout(450)
        if hash_(pg) != "#/koy/kutuphane": rap["sorun"].append(f"Kütüphane → ders → X: {hash_(pg)} (beklenen #/koy/kutuphane)")
        # derin bağlantı ve yeniden yükleme: sabit üst sayfa
        pg.goto(base + "#/sozluk"); pg.reload(); pg.wait_for_timeout(700); pg.locator("[data-test=geri]").first.click(); pg.wait_for_timeout(450)
        if hash_(pg) != "#/koy/kutuphane": rap["sorun"].append(f"derin bağlantı + yeniden yükleme Sözlük → geri: {hash_(pg)}")
        # sekme çubuğu: alt sayfadayken her sekme kendi köküne
        for alt in ("#/sozluk", "#/ben/ayarlar", "#/koy/radyo"):
            for tab, kok in (("today", "#/today"), ("yol", "#/yol"), ("koy", "#/koy"), ("ben", "#/ben")):
                pg.evaluate("(h) => { location.hash = h; }", alt); pg.wait_for_timeout(350)
                pg.click(f"[data-tab={tab}]"); pg.wait_for_timeout(350)
                if hash_(pg) != kok: rap["sorun"].append(f"sekme {tab} {alt}'tan: {hash_(pg)} (beklenen {kok})")
        b.close()
    out = arg("--out", "/tmp/shots/geri.json"); os.makedirs(os.path.dirname(out) or ".", exist_ok=True); json.dump(rap, open(out, "w"), ensure_ascii=False, indent=1)
    for s in rap["sorun"]: print("  ", s)
    check(not rap["sorun"], f"geri grafiği: {rap['ekran']} ekran, döngü ya da köke varmayan yol yok ({len(rap['sorun'])})")
    finish()

if __name__ == "__main__":
    main()
