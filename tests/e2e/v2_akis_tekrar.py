"""
D-1 P0-1 (issue #12 7248884519): akışın `tekrar` adımı (AK-2.6, FSRS vadesi gelen kart) gerçek bir soru olarak gelir; sonuç öğrencinin
cevabından yazılır. İskelet kart ("Sıradaki adım / Devam et") hiçbir türde "doğru" kanıtı yazmaz.
1. gün tohumla bitmiş sayılır (ogrenci_devam.tohumla; kartların vadesi uygulamanın kendi srs.review'iyle), bayrak "hepsi", 2. gün açılır:
  - planda en az bir `tekrar` adımı var; her `tekrar` adımında iskelet kart yok, Bahçe soru bileşeni var (şık ya da yazma alanı)
  - ilk `tekrar` adımı yanlış cevaplanır → kartın kaydına "wrong" yazılır (kanıt öğrencinin cevabı; sahte "doğru" yok)
  - ikinci `tekrar` adımı doğru cevaplanır → "correct"
  - bilinmeyen türde bir adım (kayda elle konur) iskelete düşer; "Devam et" kart kaydına hiçbir şey yazmaz
  - #353 P0-1/P1-1: cevap kartındaki örnek yalnız planın kapıdan geçirdiği örneklerden (`tekrar.ornekler`; boşsa örnek yok), soru türü
    planın türü (`tekrar.tip`)
  - #353 P2-7 (PM-192 md. 3): parçalara bölünmüş Isınma'nın her parçasından sonra durak sonu ekranı ("Isınma 1/3 tamam")
python3 tests/e2e/v2_akis_tekrar.py [--browser webkit] [--device "iPhone 15"] [--scheme dark] [--shots DIR]
"""
from playwright.sync_api import sync_playwright
import re
from common import serve, launch, new_page, login_onboard, check, finish, content_file, shot, arg
from ogrenci_devam import tohumla

PORT = 4251
DB = """const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
  const al = (st, k) => new Promise((ok) => { const t = d.transaction(st).objectStore(st).get(k); t.onsuccess = () => ok(t.result); });"""
KAYIT = "async () => { " + DB + " const m = await al('meta', 'akis:2'); d.close(); return m && m.value; }"
KART = "async (id) => { " + DB + " const it = await al('items', id); d.close(); return it || null; }"
YAZ = """async (v) => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
  await new Promise((ok) => { const t = d.transaction('meta', 'readwrite'); t.objectStore('meta').put({ key: 'akis:2', value: v }); t.oncomplete = ok; }); d.close(); }"""


def son_gap(it):
    g = (it or {}).get("gaps") or []
    return g[-1] if g else None


def sayac(it):
    """kartın iki yolundaki toplam cevap sayısı ve doğru sayısı"""
    it = it or {}
    p, a = it.get("passive") or {}, it.get("active") or {}
    return (p.get("n", 0) + a.get("n", 0), p.get("ok", 0) + a.get("ok", 0))


LEXJ = content_file("lexemes.json")
LEX = {l["id"]: l for l in (LEXJ["lexemes"] if isinstance(LEXJ, dict) else LEXJ)}


def tr_de_cevap(kart):
    """TR→DE sorusunun kabul edilen cevabı (garden.ts accepted "tr_de" ile aynı kural, ilk biçim)"""
    l = LEX[kart]; de = re.sub(r"\s*\(.*?\)\s*", " ", l["de"].split(",")[0]).strip()
    return f"{l['art']} {de}" if l.get("pos") == "noun" and l.get("art") else de


def yazili_dogru_bilinir(pg):
    """yazma sorusunun doğru cevabı testte bilinir mi (TR→DE evet; boşluk ve ayrılan fiil biçim seçimine bağlı: hayır)"""
    return not pg.locator("[data-test=gap-cumle]").count() and not pg.locator("[data-test=akis] [data-test=foto-soru-baslik]").count()


ORNEK = []   # cevap kartında görülen örnek cümle (yoksa None), adım sırasıyla


def ornek_oku(pg):
    pg.wait_for_selector("[data-test=after-card]", timeout=5000)
    e = pg.locator("[data-test=after-card] [data-test=after-ex]")
    ORNEK.append(e.inner_text().strip() if e.count() else None)


def cevapla(pg, dogru, kart=None):
    """Bahçe soru bileşeni: şık (e2e derlemesinde doğru şık data-right) ya da yazma alanı"""
    if pg.locator("[data-test=akis-yazarak]").count(): pg.click("[data-test=akis-yazarak]"); pg.wait_for_timeout(100)
    if pg.locator("[data-test=akis] button.opt[data-right]").count():
        pg.click("[data-test=akis] button.opt[data-right]" if dogru else "[data-test=akis] button.opt:not([data-right])")
        pg.wait_for_timeout(150); ornek_oku(pg); pg.locator(".actionbar .btn.primary").first.click(); return "şık"
    if pg.locator("[data-test=answer]").count():
        pg.fill("[data-test=answer]", tr_de_cevap(kart) if dogru else "xyzq"); pg.click("[data-test=submit]")
        pg.wait_for_selector("[data-test=next]", timeout=5000); ornek_oku(pg); pg.click("[data-test=next]"); return "yazı"
    return None


def main():
    serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        sema = arg("--scheme") or "light"
        b, ctx = launch(p, color_scheme=sema); pg = new_page(ctx)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        pg.evaluate("() => sessionStorage.setItem('e2e-akis-gunler', '\"hepsi\"')")
        tohumla(pg, 2, 0)
        pg.goto(base + "#/today"); pg.goto(base + "#/akis/2"); pg.wait_for_selector("[data-test=akis]", timeout=20000)
        k = pg.evaluate(KAYIT)
        tekrarlar = [a for d in k["plan"]["duraklar"] for a in d["adimlar"] if a["tur"] == "tekrar"]
        check(len(tekrarlar) >= 2, f"2. günün planında vadesi gelen kartların tekrar adımları var ({len(tekrarlar)})")
        ilk = k["plan"]["duraklar"][k["durak"]]["adimlar"][k["adim"]] if k["plan"]["duraklar"][k["durak"]]["adimlar"] else None
        check(bool(ilk) and ilk["tur"] == "tekrar", f"akış ısınmanın tekrar adımıyla açılıyor ({ilk and ilk['tur']})")
        bos, sorulu, sonuc, denetlenen = 0, 0, [], {"yanlis": False, "dogru": False}
        isinma_parca = [d for d in k["plan"]["duraklar"] if d["tur"] == "isinma"]
        sonlar, adimlar_sirali = [], []
        for n in range(len(tekrarlar) + len(isinma_parca)):
            if pg.locator("[data-test=halka-sonu]").count():
                bas = pg.inner_text("[data-test=halka-sonu-baslik]"); sonlar.append(bas)
                if len(sonlar) == 1:
                    # A1 (G6-2): ısınma parçası da aynı alt çekmece (başlık, sıradaki durak)
                    check(pg.locator("[data-test=halka-sonu] [data-test=alt-cekmece]").count() == 1 and pg.locator("[data-test=halka-sonu-sonraki]").count() == 1, f"ısınma parça sonu: alt çekmece ve sıradaki durak ({bas!r})")
                    shot(pg, f"isinma-parca-sonu-{'acik' if sema == 'light' else 'koyu'}", full=False)
                pg.click("[data-test=halka-sonu-devam]"); pg.wait_for_selector("[data-test=akis]", timeout=8000); continue
            if pg.get_attribute("[data-test=akis]", "data-tur") != "tekrar": break
            aid = pg.get_attribute("[data-test=akis]", "data-adim")
            kart = next(a["kartlar"][0] for a in tekrarlar if a["id"] == aid)
            adimlar_sirali.append(next(a for a in tekrarlar if a["id"] == aid))
            if pg.locator("[data-test^=gq-]").count():
                tur = (pg.get_attribute("[data-test^=gq-]", "data-test") or "")[3:]
                sp = adimlar_sirali[-1].get("tekrar") or {}
                check(tur == sp.get("tip") or (sp.get("tip") == "listen_meaning" and tur == sp.get("yedek")), f"tekrar {n + 1}: soru türü planın türü ({tur} / {sp.get('tip')})")
            once = pg.evaluate(KART, kart)
            if pg.locator("[data-test=akis-yer-tutucu]").count():
                bos += 1
                if n >= 2: break
                pg.click("[data-test=akis-devam]")
            else:
                sorulu += 1
                sik = pg.locator("[data-test=akis] button.opt[data-right]").count() > 0
                # ilk soru yanlış; doğru cevabı testte bilinen ilk sonraki soru doğru cevaplanır (yanlışlar halkada geri gelmez: ısınma halka değil)
                # (denetimden sonra da doğrusu bilinen sorular doğru cevaplanır: ısınma parça sonu dolu noktalarla görünsün)
                dogru = denetlenen["yanlis"] and (sik or yazili_dogru_bilinir(pg))
                denetle = not denetlenen["yanlis"] or (dogru and not denetlenen["dogru"])
                yol = cevapla(pg, dogru, kart)
                if n < 2: check(yol is not None, f"tekrar {n + 1}: Bahçe soru bileşeni (şık ya da yazma) var ({yol})")
                if yol is None: break
            pg.wait_for_function("(id) => document.querySelector('[data-test=akis]')?.dataset.adim !== id || !!document.querySelector('[data-test=halka-sonu]')", arg=aid, timeout=8000)
            if not bos and denetle:
                denetlenen["dogru" if dogru else "yanlis"] = True
                sonra = pg.evaluate(KART, kart)
                g = son_gap(sonra); (n0, ok0), (n1, ok1) = sayac(once), sayac(sonra)
                beklenen = dogru
                check(n1 == n0 + 1 and (ok1 == ok0 + 1) == beklenen and (beklenen or (g or {}).get("ctx") == "tekrar"),
                      f"tekrar {n + 1}: kart kaydı öğrencinin cevabından ({'doğru' if beklenen else 'yanlış'}; n {n0}→{n1}, ok {ok0}→{ok1}, {g})")
                sonuc.append((kart, ok1 - ok0))
        check(bos == 0, f"tekrar adımlarında boş iskelet kart yok ({bos} boş, {sorulu} sorulu)")
        # #353 P1-1/P1-2: cevap kartındaki örnek yalnız planın kapıdan geçirdiği örneklerden; planda örnek yoksa kartta örnek yok
        uyan, ornekyok = 0, 0
        for a, ex in zip(adimlar_sirali, ORNEK):
            izin = [LEX[a["kartlar"][0]]["examples"][i]["de"] for i in (a.get("tekrar") or {}).get("ornekler", [])]
            if ex is None: ornekyok += 1; continue
            if "{" in "".join(izin) or ex in izin: uyan += 1
            else: check(False, f"cevap kartındaki örnek planın kapıdan geçirdiği örneklerden değil ({a['kartlar'][0]}: {ex!r} ∉ {izin})")
        bos_plan = sum(1 for a, ex in zip(adimlar_sirali, ORNEK) if not (a.get("tekrar") or {}).get("ornekler"))
        check(len(ORNEK) > 0 and ornekyok == bos_plan, f"cevap kartı örneği planla uyumlu ({uyan} kapılı örnek, {ornekyok} örneksiz; planda örneksiz {bos_plan})")
        if len(isinma_parca) > 1:
            check(len(sonlar) >= 1 and all(s.startswith("Isınma") for s in sonlar), f"ısınma parçaları arasında durak sonu ekranı ({sonlar}; {len(isinma_parca)} parça)")
        check(denetlenen["yanlis"] and denetlenen["dogru"], f"yanlış ve doğru cevabın ikisi de kart kaydında denetlendi ({denetlenen})")
        # bilinmeyen tür: iskelet kanıt yazmaz
        pg.goto(base + "#/today"); pg.wait_for_timeout(300)
        k = pg.evaluate(KAYIT); d = k["plan"]["duraklar"][k["durak"]]
        if not d["adimlar"]: d["adimlar"] = []
        kart = tekrarlar[-1]["kartlar"][0]
        d["adimlar"].insert(k["adim"], {"id": f"{d['id']}:bilinmeyen", "tur": "bilinmeyen_tur", "kip": "gor", "kartlar": [kart], "kaynak": "bahce", "sn": 5, "neden": "test"})
        pg.evaluate(YAZ, k)
        once = pg.evaluate(KART, kart)
        pg.goto(base + "#/akis/2"); pg.wait_for_selector("[data-test=akis-yer-tutucu]", timeout=15000)
        pg.click("[data-test=akis-devam]"); pg.wait_for_timeout(600)
        sonra = pg.evaluate(KART, kart)
        check(sayac(once) == sayac(sonra) and (once or {}).get("gaps") == (sonra or {}).get("gaps"),
              f"bilinmeyen türde iskelet kart kanıt yazmıyor ({sayac(once)} → {sayac(sonra)})")
        b.close()
    finish()


if __name__ == "__main__":
    main()
