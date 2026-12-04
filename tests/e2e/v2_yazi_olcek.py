"""
PM-209 Kod-2: iç ekranlarda yazı ölçeği. 8 iç ekranda (Akış, Medya, Prova, Okuma, Bahçe, Sınav, Hafta testi, Seviye tespiti)
gövdedeki metin düğümlerinin boyutu ve kalınlığı ölçülür (başlık çubuğu ve sığdırılan uzun sözcük sayım dışı, PM-211); yalnız 5 basamak bulunmalı:
  Almanca hedef cümle 24/800 · yönerge 17/600 · Türkçe açıklama 17/400 · yardımcı bilgi 15/400 · etiket 13/600.
Ek: yönerge (.yonerge) ≥ 17 px ve ana metin rengi; yatay taşma yok (390 ve 430 px, açık + koyu).
  python3 tests/e2e/v2_yazi_olcek.py [--browser webkit] [--out DIR] [--olc]   # --olc: yalnız ölç, denetleme (önce/sonra karşılaştırması)
Çıktı: DIR/olcek.json (ekran → bulunan basamaklar ve örnekler), DIR/<ekran>-<genişlik>-<tema>.png
"""
import json, os, sys
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, arg

PORT = 4231
OUT = arg("--out", "/tmp/yazi-olcek")
SADECE_OLC = "--olc" in sys.argv
BASAMAK = {(24, 800): "Almanca hedef", (17, 600): "yönerge", (17, 400): "Türkçe açıklama", (15, 400): "yardımcı", (13, 600): "etiket"}
BITIR = """async (n) => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
  await new Promise((ok, no) => { const t = d.transaction('meta', 'readwrite'); const s = t.objectStore('meta'); for (let g = 1; g <= n; g++) s.put({ key: 'm1:gun:' + g, value: new Date().toISOString() }); t.oncomplete = ok; t.onerror = no; }); d.close(); }"""

# ekrandaki her görünür metin düğümü (harf ya da rakam içeren; simge/emoji ve ekran okuyucu metni hariç): üst öğenin boyutu ve kalınlığı
OLC = r"""() => {
  const sonuc = {}, yonerge = [];
  const gez = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = gez.nextNode(); n; n = gez.nextNode()) {
    const t = n.textContent.replace(/\s+/g, ' ').trim();
    if (!/[\p{L}\p{N}]/u.test(t)) continue;
    const e = n.parentElement; if (!e || e.closest('.sr-only, svg, script, style, template, .tabbar, [aria-hidden=true]')) continue;
    // PM-211 (#361): sayım dışı — üst başlık çubuğu (.pbar, ölçeğin dışında) ve sığdırma kuralının küçülttüğü uzun sözcük (satır içi boyutlu .kk-baslik)
    if (e.closest('.pbar, .kk-baslik[style*="font-size"]')) continue;
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.opacity === '0') continue;
    const k = `${Math.round(parseFloat(cs.fontSize))}/${cs.fontWeight}`;
    (sonuc[k] ??= { n: 0, ornek: [] }).n++;
    if (sonuc[k].ornek.length < 4) sonuc[k].ornek.push(`${e.tagName.toLowerCase()}.${[...e.classList].join('.')}: ${t.slice(0, 40)}`);
  }
  for (const e of document.querySelectorAll('main .yonerge, main .sinav-yonerge, main .kicker:not(.etiket)')) { const cs = getComputedStyle(e); if (e.getBoundingClientRect().height) yonerge.push({ px: parseFloat(cs.fontSize), renk: cs.color, govde: getComputedStyle(document.body).color, metin: e.textContent.trim().slice(0, 40) }); }
  return { sonuc, yonerge, sw: document.documentElement.scrollWidth, iw: innerWidth };
}"""


def akis(pg, base): pg.goto(base + "#/akis/1"); pg.wait_for_selector("[data-test=akis]", timeout=20000)
def medya(pg, base):
    pg.goto(base + "#/m1/1"); pg.wait_for_selector("[data-test=m1-gun]")
    pg.locator("[data-test=medya-ses]").first.click(); pg.wait_for_selector("[data-test=medya]")
def prova(pg, base): pg.goto(base + "#/prova/1"); pg.wait_for_selector("[data-test=prova-hazirlik]")
def okuma(pg, base): pg.goto(base + "#/okuma/1"); pg.wait_for_selector("[data-test=okuma-metin]")
def bahce(pg, base):
    pg.goto(base + "#/koy/bahce"); pg.wait_for_selector("[data-test=tekrar-bahce]")
    pg.click("[data-test=tekrar-bahce]"); pg.wait_for_selector("[data-test=garden]")
def sinav(pg, base):
    pg.evaluate(BITIR, 54); pg.goto(base + "#/today"); pg.reload(); pg.wait_for_selector("[data-tab=today]")
    pg.goto(base + "#/sinav/55"); pg.wait_for_selector("[data-test=sinav-giris]", timeout=15000)
def hafta(pg, base): pg.goto(base + "#/hafta/1"); pg.wait_for_selector(".pbar", timeout=15000)
def seviye(pg, base): pg.goto(base + "#/seviye"); pg.wait_for_selector("[data-test=tespit-giris], [data-test=tespit-madde]", timeout=20000)

# ikinci hâl: girişten sonraki ilk görev ekranı (soru, kart, madde)
def akis2(pg, base): pg.click("main .btn.primary"); pg.wait_for_timeout(900)
def okuma2(pg, base): pg.click("[data-test=next]"); pg.wait_for_selector("[data-test=okuma-soru], [data-test=okuma-ornek], [data-test=okuma-kontrol], main .card")
def bahce2(pg, base): pg.click("main .btn.primary"); pg.wait_for_timeout(900)
def sinav2(pg, base): pg.click("[data-test=bolum-basla]"); pg.wait_for_selector("[data-test=sinav-coz]", timeout=15000)
def seviye2(pg, base): pg.click("[data-test=tespit-basla], [data-test=tespit-surdur]"); pg.wait_for_selector("[data-test=tespit-madde]", timeout=20000)

EKRANLAR = [("akis", akis), ("akis-gorev", akis2), ("medya", medya), ("prova", prova), ("okuma", okuma), ("okuma-soru", okuma2), ("bahce", bahce), ("bahce-kart", bahce2),
            ("sinav", sinav), ("sinav-soru", sinav2), ("hafta", hafta), ("seviye", seviye), ("seviye-madde", seviye2)]


def main():
    os.makedirs(OUT, exist_ok=True)
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    rapor = {}
    with sync_playwright() as p:
        for gen in (390, 430):
            for tema in ("light", "dark"):
                b, ctx = launch(p, color_scheme=tema, viewport={"width": gen, "height": 844})
                ctx.add_init_script("sessionStorage.setItem('e2e-akis-gunler', '[]')")  # 1. gün tam merdiven: Radyo'da günün kayıtları (v2_medya ile aynı)
                pg = new_page(ctx)
                login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
                for ad, git in EKRANLAR:
                    try:
                        git(pg, base); pg.wait_for_timeout(500)
                    except Exception as e:  # noqa: BLE001
                        check(False, f"{ad} {gen} {tema}: ekran açılamadı ({str(e)[:80]})"); continue
                    o = pg.evaluate(OLC)
                    pg.screenshot(path=os.path.join(OUT, f"{ad}-{gen}-{tema}.png"))
                    rapor[f"{ad}-{gen}-{tema}"] = o
                    if SADECE_OLC: continue
                    disari = {k: v for k, v in o["sonuc"].items() if (round(float(k.split("/")[0])), int(k.split("/")[1])) not in BASAMAK}
                    check(not disari, f"{ad} {gen} {tema}: yalnız 5 basamak ({sorted(o['sonuc'])}{'; dışarıda: ' + json.dumps(disari, ensure_ascii=False)[:400] if disari else ''})")
                    kucuk = [y for y in o["yonerge"] if y["px"] < 17 or y["renk"] != y["govde"]]
                    check(not kucuk, f"{ad} {gen} {tema}: yönerge ≥ 17 px, ana metin rengi ({len(o['yonerge'])} yönerge{'; ' + str(kucuk[:2]) if kucuk else ''})")
                    check(o["sw"] <= o["iw"], f"{ad} {gen} {tema}: yatay taşma yok ({o['sw']} ≤ {o['iw']})")
                b.close()
    with open(os.path.join(OUT, "olcek.json"), "w", encoding="utf-8") as f: json.dump(rapor, f, ensure_ascii=False, indent=1)
    boyutlar = sorted({k for v in rapor.values() for k in v["sonuc"]}, key=lambda k: (-float(k.split("/")[0]), k))
    print(f"8 ekranda bulunan boyut/kalınlık: {len(boyutlar)} → {', '.join(boyutlar)}")
    srv.shutdown()
    finish()


if __name__ == "__main__":
    main()
