"""
PM-185 P0-6 / inceleme #334 P1-5: kapalı uçlu görev gerçek kullanımda — yanlış sıra "denetleyemedi"ye düşmez, itiraz düğmesi yok.
  A) Ders (DrillView): sıraya koyda taşlar ters sırada → "Doğrusu" + "Sözcükler doğru, sıra yanlış.", [data-test=claim] yok;
     Türkçeden Almancada aynı sözcükler başka sırada → yanlış (cihaz içi kaba denetim), panel yok.
  B) Senaryo oynatıcısı: sıraya koy YAZMA kipinde (Yaz / söyle) ve taşlarla, boşluk doldurmada yanlış → yanlış, itiraz düğmesi yok.
  python3 tests/e2e/v2_kapali.py [--browser webkit] [--device "iPhone 15"] [--shots DIR]
"""
import re
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg, content_file
from v2_ders import step, state, wait_change
from v2_player import file_of, chip_tokens, SC

PORT = 4197

def ters(c):
    w = [x.strip(".,!?;:„“\"") for x in c.split()]
    w = [x for x in w if x]
    return list(reversed(w))

def kapali_kontrol(pg, ad):
    pg.wait_for_selector("[data-test=next]")
    metin = pg.inner_text("body")
    check(pg.locator("[data-test=claim]").count() == 0, f"{ad}: itiraz düğmesi yok")
    check("denetleyemedi" not in metin, f"{ad}: 'denetleyemedi' paneli yok")
    check("Doğrusu" in metin or "Şöyle olmalı" in metin, f"{ad}: doğrusu gösteriliyor")
    return metin

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    shots = arg("--shots")
    with sync_playwright() as p:
        b, ctx = launch(p); pg = new_page(ctx)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")

        print("A) Ders: sıraya koy ve Türkçeden Almanca")
        order_ok = trde_ok = False
        for ders in range(4):
            if order_ok and trde_ok: break
            pg.goto(base + "#/koy/kutuphane"); pg.wait_for_selector("[data-test=temel-liste]")
            if pg.locator("[data-test=temel-ders]").count() <= ders: break
            pg.locator("[data-test=temel-ders]").nth(ders).click(); pg.wait_for_selector("[data-test=ders]")
            k = 0
            while not pg.locator("[data-test=ders-bitti]").count() and k < 220 and not (order_ok and trde_ok):
                k += 1
                if not order_ok and pg.locator("[data-test=drill-order]").count():
                    cev = pg.get_attribute("[data-test=drill-order]", "data-cevap") or ""
                    tt = ters(cev)
                    if len(tt) >= 3 and tt != [x.strip(".,!?;:„“\"") for x in cev.split()]:
                        before = state(pg)
                        for w in tt: pg.locator(f"[data-test=drill-order] .wchip[data-chip='{w}']:not([disabled])").first.click()
                        pg.click("[data-test=submit]")
                        m = kapali_kontrol(pg, f"ders sıraya koy ({cev})")
                        check("Sözcükler doğru, sıra yanlış." in m, "ders sıraya koy: 'Sözcükler doğru, sıra yanlış.' notu")
                        if shots: shot(pg, "k01-ders-siraya-koy-yanlis", full=False)
                        pg.locator("[data-test=next]").first.click(); wait_change(pg, before)
                        order_ok = True; continue
                if not trde_ok and pg.locator("[data-test=drill-tr_de]").count():
                    cev = (pg.get_attribute("[data-test=drill-tr_de]", "data-cevap") or "").replace("{name}", "Ayşe")
                    tt = ters(cev)
                    if len(tt) >= 3 and "{" not in cev:
                        before = state(pg)
                        pg.fill("[data-test=answer]", " ".join(tt)); pg.click("[data-test=submit]")
                        pg.wait_for_selector("[data-test=next]")
                        m = pg.inner_text("[data-test=drill-tr_de]")
                        # PM kararı (#334 2. tur): serbest üretimde kaba denetim yalnız kesin durumda "yanlış" der; ters dizi doğru sayılmaz
                        check(not m.startswith("Doğru") and "Doğru." not in m.split("\n")[:6], f"ders Türkçeden Almanca, sözcükler ters sırada doğru sayılmadı ({' '.join(tt)})")
                        pg.locator("[data-test=next]").first.click(); wait_change(pg, before)
                        trde_ok = True; continue
                step(pg)
        check(order_ok, "derslerde sıraya koy maddesi bulundu ve denendi")
        check(trde_ok, "derslerde Türkçeden Almanca maddesi bulundu ve denendi")

        print("B) Senaryo oynatıcısı: alıştırma")
        s = content_file(file_of(SC))
        pg.goto(f"{base}#/scenario/{SC}/drills"); pg.wait_for_selector(".pbar h1")
        gorulen = set()
        for i, d in enumerate(s["drills"]):
            if d["k"] == "pick":
                pg.wait_for_selector("button.opt[data-opt]"); pg.locator(f"button.opt[data-opt='{d['ans']}']").click(); pg.click("[data-test=next]"); continue
            pg.wait_for_selector("[data-test=answer], [data-chip]")
            hedef = (d.get("accepted") or [d["de"]])[0]
            if d["k"] == "order" and "order-yaz" not in gorulen:
                # düğmenin adı konuşma tanımaya bağlı: tanıma varsa "Yaz / söyle", yoksa (WebKit, yoksunluk kipi) "Yaz" (Player.tsx; K-21 düzeltme)
                yaz = pg.locator(".seg button", has_text=re.compile(r"^\s*Yaz( / söyle)?\s*$"))
                check(yaz.count() == 1, f"sıraya koy maddesinde yazma kipi var ({hedef}; '{yaz.first.inner_text() if yaz.count() else '-'}')")
                yaz.click(); pg.wait_for_selector("[data-test=answer]")
                pg.fill("[data-test=answer]", " ".join(ters(hedef))); pg.click("[data-test=submit]"); pg.wait_for_selector("[data-test=verdict]")
                kapali_kontrol(pg, f"senaryo sıraya koy, yazma kipi ({hedef})")
                check(pg.locator("[data-test=verdict] .fb.bad").count() == 1, "senaryo sıraya koy yazma kipi: yanlış bandı")
                if shots: shot(pg, "k02-senaryo-siraya-koy-yazma", full=False)
                gorulen.add("order-yaz")
            elif d["k"] == "order" and "order-tas" not in gorulen:
                if pg.locator(".seg button", has_text="Kelimelerle kur").count(): pg.locator(".seg button", has_text="Kelimelerle kur").click()
                for w in reversed(chip_tokens(hedef)): pg.locator(f'[data-chip="{w}"]:not([disabled])').first.click()
                pg.click("[data-test=submit]"); pg.wait_for_selector("[data-test=verdict]")
                kapali_kontrol(pg, f"senaryo sıraya koy, taşlar ({hedef})")
                gorulen.add("order-tas")
            elif d["k"] == "gap" and "gap" not in gorulen and pg.locator("[data-test=answer]").count():
                pg.fill("[data-test=answer]", d["de"].replace("___", "Haus Katze")); pg.click("[data-test=submit]"); pg.wait_for_selector("[data-test=verdict]")
                kapali_kontrol(pg, "senaryo boşluk doldur")
                gorulen.add("gap")
            else:
                ans = (hedef if d["k"] != "gap" else d["de"].replace("___", d["accepted"][0])).replace("{name}", "Ayşe")
                if pg.locator("[data-test=answer]").count(): pg.fill("[data-test=answer]", ans)
                else:
                    for w in chip_tokens(ans): pg.locator(f'[data-chip="{w}"]:not([disabled])').first.click()
                pg.click("[data-test=submit]"); pg.wait_for_selector("[data-test=verdict]")
            pg.click("[data-test=verdict] [data-test=next]")
        check({"order-yaz", "order-tas", "gap"} <= gorulen, f"senaryoda kapalı türler denendi, yazma kipindeki sıraya koy dahil ({sorted(gorulen)})")
        b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
