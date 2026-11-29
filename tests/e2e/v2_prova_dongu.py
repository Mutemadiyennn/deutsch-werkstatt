"""
D-1 P1-1 (issue #12 7248884519): provada "Benimki de doğru" döngüsü. Telafi cümlesi (kendine dönen uygun dal, ör. "Wie bitte?")
tanınmayan cevaba beyanla seçilmez; aynı düğümde ikinci tanınmayan cevaptan sonra "Doğrusuyla geç" (doğru cümleyi gösterip ilerletir) var.
Gün 5'in provası (kuaför; n2'de "Wie bitte?" telafi dalı), içerikten okunur:
  - uygun cevaplarla telafi düğümüne gelinir; orada önceki düğümün cevabı yazılır (D-1'deki tanınmayan cevap)
  - öğrenci: beyan düğmesi varsa ona, yoksa "Doğrusuyla geç"e, o da yoksa "Tekrar yaz" ile aynı cevaba basar
  - düğümden en çok 2 denemede çıkılır; karşı taraf aynı cümleyi yinelemez; balon sayısı sınırlı (D-1: 8 turda 2 → 30)
python3 tests/e2e/v2_prova_dongu.py [--browser webkit] [--device "iPhone 15"] [--shots DIR]
"""
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg, content_file

PORT = 4253
GUN = 5
AD = "Ayşe"


def telafi_dugumu(p):
    """kendine dönen uygun seçeneği olan ilk düğüm ve ondan önceki düğüm (onun cevabı burada tanınmaz)"""
    for k, d in enumerate(p["dugumler"]):
        if any(s["uygun"] and s["sonraki"] == d["id"] for s in d.get("secenekler", [])) and k > 0:
            return d, p["dugumler"][k - 1]
    return None, None


def baloncuk(pg): return pg.locator("[data-test=prova-chat] .bubble[data-kim]").count()
def karsi_son(pg): return pg.locator("[data-test=prova-chat] .bubble[data-kim=karsi]").last.inner_text()
def karsi_say(pg): return pg.locator("[data-test=prova-chat] .bubble[data-kim=karsi]").count()
BEKLE_KARSI = "(n) => document.querySelectorAll('[data-test=prova-chat] .bubble[data-kim=karsi]').length > n || !!document.querySelector('[data-test=prova-rapor]')"


def main():
    p = content_file(f"m1/gun-{GUN:02d}.json").get("prova")
    hedef, onceki = telafi_dugumu(p) if p else (None, None)
    check(bool(hedef), f"{GUN}. günün provasında telafi düğümü var ({hedef and hedef['id']})")
    if not hedef: finish(); return
    yabanci = next(s for s in onceki["secenekler"] if s["uygun"])["accepted"][0].replace("{name}", AD)
    serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as pw:
        b, ctx = launch(pw, color_scheme=arg("--scheme") or "light"); pg = new_page(ctx)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        pg.goto(base + f"#/prova/{GUN}"); pg.wait_for_selector("[data-test=prova-hazirlik]")
        for i in range(pg.locator("[data-test=hazirlik-dinle]").count()): pg.locator("[data-test=hazirlik-dinle]").nth(i).click()
        pg.wait_for_function("() => !document.querySelector('[data-test=prova-basla]').disabled", timeout=60_000)
        pg.click("[data-test=prova-basla]"); pg.wait_for_selector("[data-test=prova-konusma]")
        # uygun cevaplarla telafi düğümüne
        for _ in range(10):
            if hedef["de"].split("{")[0][:20] in karsi_son(pg): break
            cevap = (pg.locator("[data-test=beklenen]").text_content() or "").replace("{name}", AD)
            n = karsi_say(pg); pg.fill("[data-test=answer]", cevap); pg.click("[data-test=submit]"); pg.wait_for_selector("[data-test=feedback]")
            pg.click("[data-test=next]" if pg.locator("[data-test=next]").count() else "[data-test=dogru-soyledim]")
            pg.wait_for_function(BEKLE_KARSI, arg=n)
        check(hedef["de"][:20] in karsi_son(pg), f"telafi düğümüne gelindi ({karsi_son(pg)[:40]!r})")
        bas = baloncuk(pg); karsi_n = karsi_say(pg)
        cikti, adimlar = 0, []
        for deneme in range(1, 5):
            pg.fill("[data-test=answer]", yabanci); pg.click("[data-test=submit]"); pg.wait_for_selector("[data-test=feedback]")
            fb = pg.inner_text("[data-test=feedback]")
            if deneme == 1: check("Wie bitte" not in fb, f"tanınmayan cevaba telafi cümlesi önerilmiyor ({fb[:90]!r})")
            n = karsi_say(pg)
            if pg.locator("[data-test=dogru-soyledim]").count(): adimlar.append("beyan"); pg.click("[data-test=dogru-soyledim]")
            elif pg.locator("[data-test=dogrusuyla-gec]").count(): adimlar.append("doğrusuyla geç"); pg.click("[data-test=dogrusuyla-gec]")
            else: adimlar.append("tekrar"); pg.click("[data-test=tekrar]"); continue
            # karşı tarafın yeni sözü (öğrencinin balonu önce eklenir)
            pg.wait_for_function(BEKLE_KARSI, arg=n)
            if hedef["de"][:20] not in karsi_son(pg): cikti = deneme; break
        check(0 < cikti <= 2, f"telafi düğümünden en çok 2 denemede çıkıldı (çıkış: {cikti}. deneme; {adimlar})")
        tekrarlanan = karsi_say(pg) - karsi_n - 1
        check(tekrarlanan <= 0, f"karşı taraf aynı cümleyi yinelemedi ({tekrarlanan} yineleme)")
        check(baloncuk(pg) - bas <= 4, f"balon sayısı sınırlı (en çok 2 tur) ({bas} → {baloncuk(pg)})")
        if adimlar and adimlar[-1] == "doğrusuyla geç":
            son_sen = pg.locator("[data-test=prova-chat] .bubble[data-kim=sen]").last.inner_text()
            check(any(s["uygun"] and s["sonraki"] != hedef["id"] and s["de"].split("?")[0][:12] in son_sen for s in hedef["secenekler"]), f"'Doğrusuyla geç' doğru cümleyi gösterdi ({son_sen[:50]!r})")
        # yakın ama tanınmayan cevap (kurallar "şunu mu demek istedin" der): 1. denemede "Tekrar yaz" + beyan, 2. denemede "Doğrusuyla geç" de
        if not pg.locator("[data-test=prova-rapor], [data-test=prova-bitir]").count():
            yakin = "Ja, passt gut."
            check("Passt das" in karsi_son(pg), f"telafiden sonraki düğüm: 'Passt das?' ({karsi_son(pg)[:40]!r})")
            pg.fill("[data-test=answer]", yakin); pg.click("[data-test=submit]"); pg.wait_for_selector("[data-test=feedback]")
            fb2 = pg.inner_text("[data-test=feedback]")
            if "tam tanıyamadım" not in fb2: yakin = None
            if yakin:
                check(pg.locator("[data-test=dogrusuyla-gec]").count() == 0, "yakın cevapta 1. denemede 'Doğrusuyla geç' yok (önce tekrar ya da beyan)")
                pg.click("[data-test=tekrar]"); pg.fill("[data-test=answer]", yakin); pg.click("[data-test=submit]"); pg.wait_for_selector("[data-test=feedback]")
                check(pg.locator("[data-test=dogrusuyla-gec]").count() == 1, "aynı düğümde 2. tanınmayan cevaptan sonra 'Doğrusuyla geç' var")
                if arg("--shots"): pg.wait_for_timeout(4000); shot(pg, f"prova-dogrusuyla-gec-{arg('--scheme') or 'light'}", full=False)
            else: check(False, "yakın (tanınmayan) cevap örneği bulunamadı (içerik değişmiş olabilir)")
        b.close()
    finish()


if __name__ == "__main__":
    main()
