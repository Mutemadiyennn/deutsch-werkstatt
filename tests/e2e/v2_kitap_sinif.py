"""
K-26 sınıf kipi uçtan uca (sahte raf, sahte ünite; açık depoda kitap içeriği yok). Yedi denetim:
  1. ünite ekranından giriş ("Sınıfta: numarayla aç" → numara listesi)
  2. bölüm değiştir (harf çipi → o bölümün numaraları; ek adım listede yok)
  3. numara aç (yardım kartı: görev, kırpım, kelimeler)
  4. cevap kapalı gelir, "Cevabı göster"e dokununca açılır
  5. sonraki numara (kitap sırasıyla)
  6. kipten çıkınca ilerleme, puan ve tekrar kaydı aynı bayt (IndexedDB'nin raf önbelleği dışındaki her şeyi)
  7. çevrimdışı açılır (paket cihazda: liste ve kart)
Ek ölçümler: 44 px altı hedef, yatay taşma, Almanca başlık en büyük yazı, 375×667'de "Cevabı göster" kaydırmasız görünür; konsol hatası 0.
  python3 tests/e2e/v2_kitap_sinif.py [--tabaka docs/v2/qa/kitap/tabaka] [--browser webkit] [--device "iPhone 15 Pro Max"]
"""
import json, os
from playwright.sync_api import sync_playwright

_yol = os.path.join(os.path.dirname(os.path.abspath(__file__)), "v2_kitap_yol.py")
_g = {"__file__": _yol, "__name__": "k5_yol"}
_kaynak = open(_yol, encoding="utf-8").read().split("\ndef main():")[0]
exec(compile(_kaynak, _yol, "exec"), _g)
check, finish, arg, serve, login_onboard, raf_bagla, ERR = (_g[k] for k in ("check", "finish", "arg", "serve", "login_onboard", "raf_bagla", "ERR"))
Raf, baglam, PAKETLER, RAF, olc, DENETIM, META_YAZ, ilerleme_yaz = (_g[k] for k in ("Raf", "baglam", "PAKETLER", "RAF", "olc", "DENETIM", "META_YAZ", "ilerleme_yaz"))
PORT = int(os.environ.get("PORT", "4277")); BASE = f"http://127.0.0.1:{PORT}/"
_g["PORT"] = PORT; _g["BASE"] = BASE
TABAKA = arg("--tabaka")
P = PAKETLER["a2/u01/paket.json"]
UNITE = "#/kitap/A2/1"

# IndexedDB'nin tamamı: ilerleme (`kitap:<seviye>:uNN`), konum ve puan (`kitap-oyna:`), XP, tekrar (`tekrar:`, `items`), ayarlar.
# Dışarıda kalan yalnız önbellek ve saat: raf önbelleği (`raf:`), ünitenin indirme durumu (kırpım sayfası önbelleğe girince "kısmi" olur),
# dizin kopyası ve odak sayacı (`focusRuntime`, `focusDays`: kitap yolunun her ekranında süre sayar; bu kipin yazdığı bir kayıt değildir)
DOKUM = """async () => { const HARIC = ['"raf:', '"kitap:indirme:', '"kitap:dizin:', '"focusRuntime"'];
  const d = await new Promise((ok, no) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); q.onerror = no; });
  const out = {};
  for (const ad of [...d.objectStoreNames].sort()) {
    if (ad === 'focusDays') continue;
    const t = d.transaction(ad).objectStore(ad);
    const k = await new Promise((ok) => { const r = t.getAllKeys(); r.onsuccess = () => ok(r.result); });
    const v = await new Promise((ok) => { const r = d.transaction(ad).objectStore(ad).getAll(); r.onsuccess = () => ok(r.result); });
    out[ad] = k.map((x, i) => [JSON.stringify(x), JSON.stringify(v[i])]).filter(([x]) => !(ad === 'meta' && HARIC.some((h) => x.startsWith(h))));
  }
  d.close(); return JSON.stringify(out); }"""

def kitap_maddeleri(harf):
    b = next(x for x in P["bolumler"] if x["harf"] == harf)
    return [a["id"] for a in b["adimlar"] if a["kaynak"] != "ek"]

def main():
    with sync_playwright() as p:
        serve(PORT)
        raf = Raf()
        b, ctx, pg, konsol = baglam(p, raf)
        hatalar = []; pg.on("pageerror", lambda e: hatalar.append(str(e)[:160]))
        login_onboard(pg, PORT)
        check(raf_bagla(pg, BASE, RAF) == "bagli", "sahte raf bağlandı")
        # kayıtlı bir öğrenci: iki adım bitmiş, A bölümünde kaldığı yer ve puan, XP, bir tekrar kaydı (6. denetim bunların değişmediğini ölçer)
        ilerleme_yaz(pg, "A2", 1, ["kb-01-A-1a", "kb-01-A-1b"])
        pg.evaluate(META_YAZ, ["kitap-oyna:A2:u01:A", {"surum": 1, "ekran": 2, "sonuc": {"kb-01-A-1b#0": True}, "puan": 10, "basamak": 1, "cumleler": [], "bitti": False}])
        pg.evaluate(META_YAZ, ["xp", {"toplam": 30, "gunler": {"2026-12-01": 30}}])
        pg.evaluate(META_YAZ, ["tekrar:isinma-gun", "2026-12-01"])
        # 1. ünite ekranından giriş
        pg.goto(BASE + UNITE); pg.wait_for_selector("[data-test=unite-ekrani]", timeout=20000)
        once = pg.evaluate(DOKUM)
        check(pg.locator("[data-test=unite-sinif]").count() == 1, "ünite ekranında tek giriş satırı")
        pg.click("[data-test=unite-sinif]"); pg.wait_for_selector("[data-test=sinif-liste]", timeout=15000)
        a_ids = pg.eval_on_selector_all("[data-test=sinif-numara]", "(l) => l.map((e) => e.dataset.id)")
        check(pg.url.endswith(UNITE + "/sinif") and set(a_ids) == set(kitap_maddeleri("A")), f"1. giriş: ünite ekranından liste açıldı, A bölümünün kitap maddeleri ({len(a_ids)})")
        olc(pg, "[data-test=sinif-liste]", "liste")
        if TABAKA: os.makedirs(TABAKA, exist_ok=True); pg.screenshot(path=os.path.join(TABAKA, "k26-sinif-liste.png"))
        # 2. bölüm değiştir
        pg.click("[data-test=sinif-bolum][data-harf=B]"); pg.wait_for_selector("[data-test=sinif-liste][data-harf=B]")
        b_ids = pg.eval_on_selector_all("[data-test=sinif-numara]", "(l) => l.map((e) => e.dataset.id)")
        numaralar = pg.eval_on_selector_all("[data-test=sinif-numara]", "(l) => l.map((e) => e.dataset.numara)")
        check(set(b_ids) == set(kitap_maddeleri("B")) and not any(x.startswith("ek-") for x in b_ids), f"2. bölüm değişti: B'nin numaraları {numaralar}, ek adım yok")
        # 3. numara aç
        pg.click("[data-test=sinif-bolum][data-harf=A]"); pg.wait_for_selector("[data-test=sinif-liste][data-harf=A]")
        pg.click("[data-test=sinif-numara][data-id='kb-01-A-1b']"); pg.wait_for_selector("[data-test=sinif-kart]")
        kart = pg.get_attribute("[data-test=sinif-kart]", "data-id")
        gorev = pg.inner_text("[data-test=sinif-gorev]")
        check(kart == "kb-01-A-1b" and gorev.strip() and "[biçim" not in gorev and pg.locator("[data-test=sinif-dinle]").count() == 1,
              f"3. numara açıldı: kart 1b, görev yazılı, ses oynatıcısı var ({gorev[:40]})")
        olc(pg, "[data-test=sinif-kart]", "kart (cevap kapalı)", almanca=False)
        # 4. cevap kapalı gelir, dokununca açılır
        kapali = pg.locator("[data-test=sinif-cevap]").count() == 0
        pg.click("[data-test=sinif-cevap-ac]"); pg.wait_for_selector("[data-test=sinif-cevap]")
        satir = pg.locator("[data-test=sinif-cevap-satiri]").count()
        check(kapali and satir >= 1 and pg.inner_text("[data-test=sinif-cevap-ac]") == "Cevabı gizle", f"4. cevap kapalı geldi, dokununca açıldı ({satir} satır)")
        pg.wait_for_timeout(400)  # açılma hareketi bitsin (görüntü ve ölçü son hâlde)
        olc(pg, "[data-test=sinif-kart]", "kart (cevap açık)")
        if TABAKA: pg.screenshot(path=os.path.join(TABAKA, "k26-sinif-kart.png"))
        # 5. sonraki numara (kitap sırası: ders kitabı, sonra alıştırma kitabı)
        sira = [a["id"] for a in sorted([a for a in P["bolumler"][0]["adimlar"] if a["kaynak"] == "kb"], key=lambda a: a.get("sayfa", 0))] + \
               [a["id"] for a in sorted([a for a in P["bolumler"][0]["adimlar"] if a["kaynak"] == "ub"], key=lambda a: a.get("sayfa", 0))]
        beklenen = sira[sira.index("kb-01-A-1b") + 1]
        pg.click("[data-test=sinif-sonraki]"); pg.wait_for_selector(f"[data-test=sinif-kart][data-id='{beklenen}']")
        check(pg.locator("[data-test=sinif-cevap]").count() == 0, f"5. sonraki numara açıldı ({beklenen}); cevap yine kapalı")
        # 375×667: "Cevabı göster" kaydırmasız görünür (her numara)
        pg.set_viewport_size({"width": 375, "height": 667})
        gorunur = []
        for i in sira:
            pg.click("[data-test=sinif-listeye]"); pg.wait_for_selector("[data-test=sinif-liste]")
            pg.click(f"[data-test=sinif-numara][data-id='{i}']"); pg.wait_for_selector(f"[data-test=sinif-kart][data-id='{i}']")
            d = pg.evaluate("() => { const e = document.querySelector('[data-test=sinif-cevap-ac], [data-test=sinif-ileri]'); if (!e) return null; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && scrollY === 0; }")
            gorunur.append(bool(d))
        check(all(gorunur), f"375×667: alttaki düğme {len(gorunur)} kartın hepsinde kaydırmasız görünür ({gorunur.count(True)}/{len(gorunur)})")
        olc(pg, "[data-test=sinif-kart]", "kart 375", almanca=False)
        pg.set_viewport_size({"width": 430, "height": 932})
        # 6. kipten çıkınca kayıtlar aynı bayt
        pg.click("[data-test=sinif-listeye]"); pg.click("[data-test=sinif-geri]"); pg.wait_for_selector("[data-test=unite-ekrani]", timeout=15000)
        sonra = pg.evaluate(DOKUM)
        if once != sonra:
            a, s = json.loads(once), json.loads(sonra)
            for ad in a:
                fark = set(map(tuple, a[ad])) ^ set(map(tuple, s.get(ad, [])))
                if fark: print("    tanı: değişen", ad, sorted(fark)[:4])
        check(once == sonra, f"6. kipten çıkınca ilerleme, puan, tekrar ve bütün kayıtlar aynı bayt ({len(once)} bayt)")
        # 7. çevrimdışı açılır
        raf.kapali = True; ctx.set_offline(True)
        # sayfa yeniden yüklenmez (sunucu da çevrimdışı); adres değişir, ekran paketi yeniden ister ve cihazdaki kopyadan açar
        pg.evaluate("() => { location.hash = '#/yol'; }"); pg.wait_for_timeout(300)
        pg.evaluate("(h) => { location.hash = h; }", UNITE + "/sinif")
        pg.wait_for_selector("[data-test=sinif-liste], [data-test=sinif-bos]", timeout=20000)
        liste = pg.locator("[data-test=sinif-liste]").count() == 1
        if liste: pg.click("[data-test=sinif-numara] >> nth=0"); pg.wait_for_selector("[data-test=sinif-kart]", timeout=10000)
        check(liste and pg.locator("[data-test=sinif-kart]").count() == 1, "7. çevrimdışı: liste ve kart açıldı")
        ctx.set_offline(False); raf.kapali = False
        # ölçümler ve konsol
        check(not DENETIM["kucuk"], f"44 px altı hedef 0 {DENETIM['kucuk'][:3]}")
        check(not DENETIM["yatay"], f"yatay taşma 0 {DENETIM['yatay']}")
        check(not DENETIM["yapim"], "yapım notu görünmüyor")
        check(not DENETIM["kontrast"], f"kontrast AA {DENETIM['kontrast'][:3]}")
        kons = [x for x in konsol if "internetdisconnected" not in x.lower() and "network" not in x.lower()]
        check(not kons and not hatalar, f"konsol ve sayfa hatası 0 {kons[:2]} {hatalar[:2]}")
        b.close()
    finish()

if __name__ == "__main__":
    main()
