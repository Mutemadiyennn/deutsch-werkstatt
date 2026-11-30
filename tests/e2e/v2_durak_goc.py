"""
PM-192 durak bölme — göç (sahibin telefonundaki gerçek ilerleme): 1. gün kapalı, 2. günün ortasında, uzun halkanın içinde yarım.
Cihazda BÖLÜNMEMİŞ (eski biçim) akış kaydı varken yeni kod açılır:
  - akış, kaldığı maddenin düştüğü parçadan sürer (aynı madde; parça kimliği `<halka>/<n>`); önceki parçalar biter
  - kayıt bir kez çevrilir (plan.bolum = BOLME_SURUM, şu an 2: #352 Y7-1 gevşeyen bağ); hiçbir sonuç silinmez; puan yalnız göçle biten parçaların payı kadar artar, ikinci açılışta artmaz
  - Bugün: kaldığın yer parçanın adıyla ("Ad 2/3"), durak sayacı parçalı plandan; 1. gün kapalı kalır
  - PM P2-c: Akış'a GİRMEDEN Bugün aynı parçayı ve doğru "durak k/N"yi gösterir (özet saf göçle; Bugün kaydı yazmaz)
  - PM P2-b: göç seriyi, bugünkü puanı, bugünkü dakikayı ve bugünkü adım kaydını değiştirmez (pay tarihsiz, yalnız toplamda)
  - PM P2-a: bozuk / eksik / tanınmayan kayıtla da akış açılır (hata ekranı yok); bozuk kayıt yazılmadan önce yedeklenir
  python3 tests/e2e/v2_durak_goc.py [--browser webkit] [--device "iPhone 15"] [--scheme dark] [--shots DIR]
"""
import re
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg, no_overflow
from ogrenci_devam import tohumla

PORT = 4257
# bölme kuralının sürümü (plan.bolum) tek kaynaktan: web/src/core/durakBol.ts BOLME_SURUM (#352 Y7-1 ile 2)
import pathlib
BOLME_SURUM = int(re.search(r"export const BOLME_SURUM = (\d+);", (pathlib.Path(__file__).resolve().parents[2] / "web/src/core/durakBol.ts").read_text(encoding="utf-8")).group(1))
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
    pay: Math.floor(10 / p1.bolum.toplam) + (1 <= 10 % p1.bolum.toplam ? 1 : 0), toplam: k.plan.duraklar.length, sira: k.plan.duraklar.findIndex((p) => p.id === plan.duraklar[i].id + '/2') + 1, baslik: p1.title_tr.replace(/ 1\\/(\\d+)$/, ' 2/$1') };
}"""

SAYAC = """async () => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
  const al = (k) => new Promise((ok) => { const t = d.transaction('meta').objectStore('meta').get(k); t.onsuccess = () => ok(t.result && t.result.value); });
  const n = new Date(), g = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
  const xp = (await al('xp')) || { gunler: {} }, ku = (await al('kullanim:' + g)) || { olaylar: [] }; d.close();
  return { gunler: JSON.stringify(xp.gunler || {}), bugun_xp: (xp.gunler || {})[g] || 0, bugun_bitti: (ku.olaylar || []).filter((o) => o.t === 'bitti').length };
}"""

def sayaclar(pg):
    """seri ve bugünkü dakika durum çubuğundan (öğrencinin gördüğü), bugünkü puan ve adım kaydı cihazdan"""
    pg.wait_for_selector("[data-test=durum-seri]", timeout=20000)
    x = pg.evaluate(SAYAC)
    x["seri"] = pg.get_attribute("[data-test=durum-seri]", "aria-label")
    x["dk"] = pg.get_attribute("[data-test=durum-dk]", "aria-label")
    return x

def bozuklar(pg, base, s):
    """PM P2-a: eksik, yanlış türde, boş, gelecekteki sürüm ve yarım yazılmış kayıtla akış açılır; bozuk kayıt yedeklenir"""
    e = s["eski"]
    yarim = {**e, "plan": {**e["plan"], "duraklar": e["plan"]["duraklar"][:2] + [{"id": "h9", "tur": "halka"}]}}
    durumlar = [
        ("biten eksik", {k: v for k, v in e.items() if k != "biten"}, False),
        ("geri eksik", {k: v for k, v in e.items() if k != "geri"}, False),
        ("geri yanlış türde", {**e, "geri": ["lx:test"]}, True),
        ("adim yanlış türde", {**e, "adim": "7"}, True),
        ("boş nesne", {}, True),
        ("gelecekteki sürüm", {**e, "surum": 2}, True),
        ("yarım yazılmış plan", yarim, True),
    ]
    for ad, kayit, yedek in durumlar:
        pg.evaluate(YAZ, ["goc:akis:2", None])
        pg.evaluate(YAZ, ["akis:2", kayit])
        pg.goto(base + "#/today"); pg.reload(); pg.wait_for_selector("[data-tab=today]", timeout=20000)
        pg.goto(base + "#/akis/2")
        try: pg.wait_for_selector("[data-test=akis]", timeout=20000); acildi = True
        except Exception: acildi = False
        check(acildi and pg.get_attribute("[data-test=akis]", "data-adim"), f"{ad}: akış açıldı ve bir maddede ({pg.get_attribute('[data-test=akis]', 'data-adim') if acildi else 'açılmadı'})")
        if yedek:
            y = pg.evaluate(OKU, "goc:akis:2")
            check(y == kayit, f"{ad}: eski kayıt değişmeden yedeklendi (goc:akis:2)")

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
        check(yeni and yeni["plan"].get("bolum") == BOLME_SURUM, f"yeni plan parçalı kuruldu (plan.bolum = {BOLME_SURUM})")
        uzun = [d for d in yeni["plan"]["duraklar"] if d["tur"] in ("halka", "dil", "isinma") and len(d["adimlar"]) > 14]
        check(not uzun, f"yeni planda 14 maddeden uzun madde dizisi durağı yok ({[(d['id'], len(d['adimlar'])) for d in uzun]})")
        s = pg.evaluate(ESKI, yeni)
        check(s is not None, "2. günde en az 3 parçalı bir halka var (göç senaryosu kurulabildi)")
        if not s: b.close(); srv.shutdown(); finish(); return
        pg.evaluate(YAZ, ["akis:2", s["eski"]])
        xp0 = (pg.evaluate(OKU, "xp") or {}).get("toplam", 0)
        # eski kayıtla yeni kod açılır; önce Bugün (Akış'a girmeden): göçlü sayım, kayıt yazılmaz
        pg.goto(base + "#/today"); pg.reload(); pg.wait_for_selector("[data-test=akis-konum]", timeout=20000)
        konum0 = pg.inner_text("[data-test=akis-konum]")
        check(s["baslik"] in konum0 and f"durak {s['sira']}/{s['toplam']}" in konum0, f"Akış'a girmeden Bugün: aynı parça ve 'durak {s['sira']}/{s['toplam']}' ({konum0!r})")
        check("bolum" not in (pg.evaluate(OKU, "akis:2") or {}).get("plan", {}), "Bugün kaydı yazmaz (göç Akış'ta bir kez)")
        once = sayaclar(pg)
        pg.goto(base + "#/akis/2"); pg.wait_for_selector("[data-test=akis]", timeout=20000)
        dr, ad = pg.get_attribute("[data-test=akis]", "data-durak"), pg.get_attribute("[data-test=akis]", "data-adim")
        check(dr == s["hedefDurak"] and ad == s["hedefAdim"], f"göç: kaldığı maddeden, o maddenin parçasında sürer ({dr} · {ad}; beklenen {s['hedefDurak']} · {s['hedefAdim']})")
        k = pg.evaluate(OKU, "akis:2")
        check(k["plan"].get("bolum") == BOLME_SURUM and len(k["plan"]["duraklar"]) == s["toplam"], f"göç: kayıt bir kez parçalı plana çevrildi ({len(k['plan']['duraklar'])} durak)")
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
        check(konum == konum0, f"Bugün göçten önce ve sonra aynı yeri gösterir ({konum0!r} → {konum!r})")
        sonra = sayaclar(pg)
        for ad in ("seri", "dk", "bugun_xp", "gunler", "bugun_bitti"):
            check(once[ad] == sonra[ad], f"göç {ad} değiştirmedi ({once[ad]!r} → {sonra[ad]!r})")
        no_overflow(pg, "Bugün (parçalı gün)")
        shot(pg, f"bugun-parcali-{sema}", full=False)
        pg.goto(base + "#/yol"); pg.wait_for_selector("[data-test=yol]", timeout=20000)
        check(pg.get_attribute("[data-test=gun-1]", "data-durum") == "bitti", "1. gün kapalı kaldı")
        bozuklar(pg, base, s)
        b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
