"""
PM-192 durak bölme — göç (sahibin telefonundaki gerçek ilerleme): 1. gün kapalı, 2. günün ortasında, uzun halkanın içinde yarım.
Cihazda BÖLÜNMEMİŞ (eski biçim) akış kaydı varken yeni kod açılır:
  - akış, kaldığı maddenin düştüğü parçadan sürer (aynı madde; parça kimliği `<halka>/<n>`); önceki parçalar biter
  - kayıt bir kez çevrilir (plan.bolum = 1); hiçbir sonuç silinmez; puan yalnız göçle biten parçaların payı kadar artar, ikinci açılışta artmaz
  - Bugün: kaldığın yer parçanın adıyla ("Ad 2/3"), durak sayacı parçalı plandan; 1. gün kapalı kalır
  python3 tests/e2e/v2_durak_goc.py [--browser webkit] [--device "iPhone 15"] [--scheme dark] [--shots DIR]
"""
import re
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg, no_overflow
from ogrenci_devam import tohumla

PORT = 4257
OKU = """async (k) => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
  const m = await new Promise((ok) => { const t = d.transaction('meta').objectStore('meta').get(k); t.onsuccess = () => ok(t.result && t.result.value); }); d.close(); return m ?? null; }"""
YAZ = """async ([k, v]) => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
  await new Promise((ok) => { const t = d.transaction('meta', 'readwrite'); t.objectStore('meta').put({ key: k, value: v }); t.oncomplete = ok; }); d.close(); }"""
# parçalı plandan eski biçim kayıt: parçalar kaynak kimliğiyle birleşir (adımlar aynı sırada), `bolum` işaretleri kalkar;
# öğrenci `i`. durağın (en az 3 parçalı ilk halka) 2. parçasının 3. maddesinde, öncekiler bitmiş
ESKI = """(k) => {
  const plan = { ...k.plan, duraklar: [] }; delete plan.bolum;
  for (const d of k.plan.duraklar) {
    const kok = d.bolum ? d.bolum.kaynak : d.id, son = plan.duraklar[plan.duraklar.length - 1];
    if (d.bolum && d.bolum.no > 1 && son && son.id === kok) { son.adimlar.push(...d.adimlar); son.tahmini_dk = Math.round((son.tahmini_dk + d.tahmini_dk) * 10) / 10; if (d.eski_anahtar) son.eski_anahtar = d.eski_anahtar; continue; }
    const x = { ...d, id: kok, adimlar: [...d.adimlar], title_tr: d.bolum ? d.title_tr.replace(/ \\d+\\/\\d+$/, '') : d.title_tr }; delete x.bolum; delete x.asim;
    plan.duraklar.push(x);
  }
  const i = plan.duraklar.findIndex((d) => k.plan.duraklar.filter((p) => p.bolum && p.bolum.kaynak === d.id).length >= 3 && d.tur === 'halka');
  if (i < 0) return null;
  const p1 = k.plan.duraklar.find((p) => p.bolum && p.bolum.kaynak === plan.duraklar[i].id && p.bolum.no === 1);
  const adim = p1.adimlar.length + 2;
  return { eski: { surum: 1, plan, durak: i, adim, sonuclar: [{ adim: plan.duraklar[i].adimlar[0].id, kart: 'lx:test', dogru: true }], geri: {}, biten: plan.duraklar.slice(0, i).map((d) => d.id) },
    hedefAdim: plan.duraklar[i].adimlar[adim].id, hedefDurak: plan.duraklar[i].id + '/2', ilkParca: p1.id, kaynak: plan.duraklar[i].id,
    pay: Math.floor(10 / p1.bolum.toplam) + (1 <= 10 % p1.bolum.toplam ? 1 : 0), toplam: k.plan.duraklar.length, baslik: p1.title_tr.replace(/ 1\\/(\\d+)$/, ' 2/$1') };
}"""

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    sema = arg("--scheme") or "light"
    with sync_playwright() as p:
        b, ctx = launch(p, color_scheme=sema); pg = new_page(ctx)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        pg.evaluate("() => sessionStorage.setItem('e2e-akis-gunler', '\"hepsi\"')")   # üretimdeki bayrak (policy.akis.gunler = "hepsi")
        tohumla(pg, 2, 0)   # 1. gün kapalı (m1:gun:1), 2. günün başı
        pg.goto(base + "#/akis/2"); pg.wait_for_selector("[data-test=akis]", timeout=20000)
        yeni = pg.evaluate(OKU, "akis:2")
        check(yeni and yeni["plan"].get("bolum") == 1, "yeni plan parçalı kuruldu (plan.bolum = 1)")
        uzun = [d for d in yeni["plan"]["duraklar"] if d["tur"] in ("halka", "dil", "isinma") and len(d["adimlar"]) > 14]
        check(not uzun, f"yeni planda 14 maddeden uzun madde dizisi durağı yok ({[(d['id'], len(d['adimlar'])) for d in uzun]})")
        s = pg.evaluate(ESKI, yeni)
        check(s is not None, "2. günde en az 3 parçalı bir halka var (göç senaryosu kurulabildi)")
        if not s: b.close(); srv.shutdown(); finish(); return
        pg.evaluate(YAZ, ["akis:2", s["eski"]])
        xp0 = (pg.evaluate(OKU, "xp") or {}).get("toplam", 0)
        # eski kayıtla yeni kod açılır
        pg.goto(base + "#/today"); pg.reload(); pg.wait_for_selector("[data-tab=today]", timeout=20000)
        pg.goto(base + "#/akis/2"); pg.wait_for_selector("[data-test=akis]", timeout=20000)
        dr, ad = pg.get_attribute("[data-test=akis]", "data-durak"), pg.get_attribute("[data-test=akis]", "data-adim")
        check(dr == s["hedefDurak"] and ad == s["hedefAdim"], f"göç: kaldığı maddeden, o maddenin parçasında sürer ({dr} · {ad}; beklenen {s['hedefDurak']} · {s['hedefAdim']})")
        k = pg.evaluate(OKU, "akis:2")
        check(k["plan"].get("bolum") == 1 and len(k["plan"]["duraklar"]) == s["toplam"], f"göç: kayıt bir kez parçalı plana çevrildi ({len(k['plan']['duraklar'])} durak)")
        check(s["ilkParca"] in k["biten"] and s["kaynak"] not in k["biten"] and all(x in k["biten"] for x in s["eski"]["biten"]), "göç: önceki duraklar ve yarım halkanın önceki parçası bitti; yarım parça bitmedi")
        check(k["sonuclar"] == s["eski"]["sonuclar"], "göç: sonuçlar aynen (silinmedi, iki kez yazılmadı)")
        pg.wait_for_timeout(600)
        xp1 = (pg.evaluate(OKU, "xp") or {}).get("toplam", 0)
        check(xp1 - xp0 == s["pay"], f"göç: puan yalnız göçle biten parçanın payı kadar arttı ({xp0} → {xp1}, pay {s['pay']})")
        pg.reload(); pg.wait_for_selector("[data-test=akis]", timeout=20000); pg.wait_for_timeout(600)
        xp2 = (pg.evaluate(OKU, "xp") or {}).get("toplam", 0)
        check(xp2 == xp1 and pg.get_attribute("[data-test=akis]", "data-adim") == s["hedefAdim"], f"ikinci açılış: puan değişmedi, aynı madde ({xp1} → {xp2})")
        shot(pg, f"akis-parca-{sema}", full=False)
        # Bugün: kaldığın yer parçanın adıyla; 1. gün kapalı
        pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=akis-konum]", timeout=20000)
        konum = pg.inner_text("[data-test=akis-konum]")
        check(s["baslik"] in konum and re.search(rf"durak \d+/{s['toplam']}", konum) is not None, f"Bugün: kaldığın yer parçanın adıyla, sayaç parçalı plandan ({konum!r})")
        no_overflow(pg, "Bugün (parçalı gün)")
        shot(pg, f"bugun-parcali-{sema}", full=False)
        pg.goto(base + "#/yol"); pg.wait_for_selector("[data-test=yol]", timeout=20000)
        check(pg.get_attribute("[data-test=gun-1]", "data-durum") == "bitti", "1. gün kapalı kaldı")
        b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
