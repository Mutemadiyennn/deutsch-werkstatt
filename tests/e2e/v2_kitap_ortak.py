"""K-5: kitap oynatıcısında e2e cevabıyla bir ekranı geçmek (v2_kitap_gercek.py'deki cevaplama kuralı; dokunma bulgusu toplamaz)."""
import json
from common import check

def cevapla_basit(pg, tur, c, basamak):
    if tur == "bilgi":
        # K-13 Ek md. 5: "Ders: …" kartı sayfa sayfa ("Devam"), son sayfada "Anladım"
        while pg.locator(".kt-govde [data-test=ders-devam]").count(): pg.click(".kt-govde [data-test=ders-devam]")
        pg.click("[data-test=kontrol]"); return
    if tur == "bosluk":
        m = c["metin"]
        if basamak == 0: pg.click(f".opt[data-secenek={json.dumps(m, ensure_ascii=False)}]")
        elif basamak == 1: pg.click(f".kt-tas[data-tas={json.dumps(m, ensure_ascii=False)}]"); pg.click("[data-test=kontrol]")
        else: pg.fill("[data-test=answer]", m); pg.click("[data-test=submit]")
        return
    if tur == "sec":
        for i in c["secilen"]: pg.click(f".opt[data-secenek='{i}']")
        if pg.locator("[data-test=kontrol]").count(): pg.click("[data-test=kontrol]")
        return
    if tur == "esle":
        for l, r in c["ciftler"]:
            if pg.get_attribute(f"[data-sol='{l}']", "aria-pressed") != "true": pg.click(f"[data-sol='{l}']")
            pg.click(f"[data-sag='{r}']")
        return
    if tur == "sirala":
        for i in c["sira"]: pg.click(f".kt-taslar [data-parca='{i}']")
        pg.click("[data-test=kontrol]"); return
    if tur == "metinde_isaretle":
        pg.evaluate("""(h) => { const n = (s) => s.toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss');
          for (const b of document.querySelectorAll('.kt-kelime')) if (h.includes(n(b.dataset.kelime))) b.click(); }""", c["secilen"])
        pg.click("[data-test=kontrol]"); return
    if tur == "dikte": pg.fill("[data-test=answer]", c["metin"]); pg.click("[data-test=submit]"); return
    if tur == "tekrarla": pg.click("[data-test=soyledim]"); return
    if tur == "yaz": pg.fill("[data-test=yaz-alan]", "Ich hätte gern einen Tee. Was kostet der Kuchen?"); pg.click("[data-test=kontrol]"); return
    if tur == "konus":
        # kayıt alınamayan ortamda gövde baştan "kayıt yok" hâlinde açılır: mikrofon düğmesi yoktur
        pg.wait_for_selector("[data-test=mikrofon] button, [data-test=kayit-yok]", timeout=10000)
        if pg.locator("[data-test=kayit-yok]").count() == 0:
            pg.click("[data-test=mikrofon] button"); pg.wait_for_selector("[data-test=kayit-yok], [data-test=kaydi-dinle]", timeout=5000)
        pg.click("[data-test=kontrol]"); return
    if tur == "partner":
        pg.click("[data-test=kontrol]")
        cumleler = ["Ich hätte gern einen Tee.", "Was kostet der Tee?", "Zahlen, bitte.", "Na klar, mache ich.", "Das finde ich prima.", "Super, danke dir.", "Wir sehen uns später.", "Keine Ahnung, ehrlich."]
        for i in range(max(3, c["ogrenciTur"]) + 2):
            if i >= 3 and pg.locator("[data-test=partner-bitir]").count(): break
            n = pg.locator("[data-test=partner-sohbet] [data-test=balon]").count()
            pg.fill("[data-test=answer]", cumleler[i % len(cumleler)]); pg.click("[data-test=submit]")
            pg.wait_for_function("(n) => document.querySelectorAll('[data-test=partner-sohbet] [data-test=balon]').length >= Math.min(3, n + 1)", arg=n)
            pg.wait_for_timeout(150)
        pg.click("[data-test=partner-bitir]"); pg.wait_for_selector("[data-test=partner-rapor] [data-test=duzeltme], [data-test=rapor-yerel]"); pg.wait_for_selector("[data-test=kontrol]")
        pg.click("[data-test=kontrol]"); return
    raise RuntimeError("bilinmeyen tür " + tur)
