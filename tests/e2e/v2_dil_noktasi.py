"""
Dil noktası durağı (PM-092 md. 1, PM 7087668356 md. 7; inceleme #231 P1-1/P1-2): paketteki BÜTÜN dil noktalarının (grammar.json `gr:`
+ dn.json `dn:`) durak gövdesi telefonda okunur.
  - tablo ekrana sığar (sol ≥ 8, sağ ≤ genişlik − 8), sayfa yatay kaymaz; tablo bölünmez (sütun seçici yok, bütün sütunlar görünür)
  - "örnek…" sütunu satırın altında; başlık, açıklama, her örnekte dinle düğmesi, tek birincil "Anladım", soru yok
  - ekranda ham ** ya da çıplak yer tutucu yok
Gövde e2e paketinin `#/__dil-noktasi/<id>` rotasıyla tek başına çizilir (planlayıcıdaki yeri akis.test.ts sınar).
python3 tests/e2e/v2_dil_noktasi.py [--browser webkit] [--device "iPhone 15"] [--scheme dark] [--shots DIR] [--seviye A1] [--ts 1.3] [--genislik 320]  (CI: dördü de; %130 + 320 pt ölçüm döngüsünü yakalar)
"""
import json, os
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg, DIST

PORT = 4251
SEVIYE = (arg("--seviye") or "").lower()
TS = float(arg("--ts") or 1)
GENISLIK = int(arg("--genislik") or 0)

def notlar():
    v = json.load(open(os.path.join(DIST, "content", "current.json")))["version"]
    kok = os.path.join(DIST, "content", v)
    gr = json.load(open(os.path.join(kok, "grammar.json")))
    dn = json.load(open(os.path.join(kok, "dn.json"))) if os.path.exists(os.path.join(kok, "dn.json")) else []
    hepsi = gr + dn
    if SEVIYE: hepsi = [n for n in hepsi if not n["id"].startswith("gr:") or n["id"].startswith(f"gr:{SEVIYE}-")]
    return hepsi

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    sema = arg("--scheme") or "light"
    liste = notlar()
    check(len(liste) > 0, f"pakette dil noktası var ({len(liste)})")
    tasan, bolunen, govde, ham, dongu = [], [], [], [], []
    tablolu = 0
    with sync_playwright() as p:
        b, ctx = launch(p, color_scheme=sema, viewport={"width": GENISLIK, "height": 568} if GENISLIK else None); pg = new_page(ctx)
        # ResizeObserver döngüsü (KAPI-İŞ 7118350740): WebKit sayfa hatası verir, Chromium yalnız pencereye 'error' olayı yollar; ikisinde de sayılır
        pg.add_init_script("window.__roDongu = 0; addEventListener('error', (e) => { if (/ResizeObserver loop/.test(e.message || '')) window.__roDongu++; });")
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        for i, n in enumerate(liste):
            # seçici o konunun kimliğini taşır: rota her konuda yeniden kurulur (key = adres), önceki konunun gövdesi yeni konu
            # yerine yakalanmasın (WebKit'te bekleme eski gövdeyi bulup evaluate'te null'a düşüyordu; KAPI-İŞ 7114613762)
            sec = '[data-dil-noktasi="%s"] [data-test=akis-dil-noktasi]' % n["id"]
            pg.goto(base + "#/__dil-noktasi/" + n["id"]); pg.wait_for_selector(sec, timeout=15000)
            # uygulamanın yazı boyutu ayarı (--ts; v2_baslik/v2_ders ile aynı yöntem): EK2 md. 3 büyük yazıda da taşma yok
            if TS != 1: pg.evaluate("(ts) => { document.documentElement.classList.remove('dyn'); document.documentElement.style.setProperty('--ts', String(ts)); }", TS); pg.wait_for_timeout(80)
            r = pg.evaluate("""(sec) => { const s = document.querySelector(sec); const t = s.querySelector('[data-test=akis-tablo-t], [data-test=akis-tablo-kart]'); const kart = !!s.querySelector('[data-test=akis-tablo-kart]');
              const tr = t ? t.getBoundingClientRect() : null;
              return { w: innerWidth, sw: document.documentElement.scrollWidth, sol: tr ? tr.left : null, sag: tr ? tr.right : null,
                kart, kartSay: s.querySelectorAll('[data-test=tablo-kart]').length, satir: s.querySelectorAll('[data-test=akis-tablo-t] tbody tr:not(.alt)').length,
                tdinle: s.querySelectorAll('[data-test=tablo-dinle]').length,
                th: t ? t.querySelectorAll('thead th').length : 0, alt: t ? t.querySelectorAll('tr.alt').length : 0, secici: s.querySelectorAll('[data-test=akis-tablo-sec]').length,
                baslik: (s.querySelector('h2')?.innerText || '').length, ornek: s.querySelectorAll('[data-test=dil-noktasi-ornek]').length,
                dinle: s.querySelectorAll('[data-test=dil-noktasi-ornek] button').length, birincil: s.querySelectorAll('.btn.primary').length,
                soru: s.querySelectorAll('button.opt, input, textarea').length, metin: s.innerText, ro: window.__roDongu || 0 }; }""", sec)
            if r["ro"]: dongu.append(n["id"]); pg.evaluate("window.__roDongu = 0")
            tab = n.get("table") or {}
            if tab.get("rows"):
                tablolu += 1
                head = tab.get("head") or []
                ornek = [j for j, h in enumerate(head) if h.strip().lower().startswith("örnek")]
                beklenen = len(head) - (1 if ornek else 0)
                if r["sol"] < 8 or r["sag"] > r["w"] - 8 or r["sw"] > r["w"]: tasan.append(f"{n['id']} ({round(r['sag'])}/{r['w']})")
                # G-11: tablo ya bütün sütunlarıyla sığar ya da satır kartına döner (her satır bir kart); sütun seçici yok; Almanca hücre dinlenir
                if r["secici"] or (not r["kart"] and r["th"] != beklenen) or (r["kart"] and r["kartSay"] != len(tab["rows"])) or not r["tdinle"]:
                    bolunen.append(f"{n['id']} (kart {r['kart']}, sütun {r['th']}/{beklenen}, kart sayısı {r['kartSay']}/{len(tab['rows'])}, seçici {r['secici']}, dinle {r['tdinle']})")
                if len(tasan) == 1 and tasan[-1].startswith(n["id"]): shot(pg, f"dil-noktasi-tasan-{sema}")
            if not (r["baslik"] and r["dinle"] >= r["ornek"] and r["birincil"] == 1 and r["soru"] == 0): govde.append(f"{n['id']} {dict((k, r[k]) for k in ('baslik', 'ornek', 'dinle', 'birincil', 'soru'))}")
            if "**" in r["metin"] or ("{" in r["metin"] and "}" in r["metin"]): ham.append(n["id"])
            if n["id"] == "gr:a1-05:t5": shot(pg, f"dil-noktasi-cumle-dizilisi-{sema}", full=False)
        b.close()
    check(not tasan, f"yazı %{round(TS * 100)}{f', {GENISLIK} pt' if GENISLIK else ''}: {tablolu} tablonun hepsi ekrana sığar, sayfa yatay kaymaz (taşan {len(tasan)}: {tasan[:8]})")
    check(not bolunen, f"tablo bölünmez: sütun seçici yok, bütün sütunlar ya da satır kartları görünür, Almanca hücre dinlenir (bölünen {len(bolunen)}: {bolunen[:8]})")
    check(not govde, f"her durakta başlık, sesli örnekler, tek 'Anladım', soru yok (eksik {len(govde)}: {govde[:5]})")
    check(not dongu, f"ölçüm döngüsü yok: hiçbir durakta 'ResizeObserver loop' ({len(dongu)}: {dongu[:5]})")
    check(not ham, f"ekranda ham ** ya da yer tutucu yok ({ham[:5]})")
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
