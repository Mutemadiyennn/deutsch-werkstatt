"""
K-25a canlı ses deneme ekranı (#/canli-deneme), sahte taşıyıcıyla dört denetim:
  1) konuşma turu: Ayarlar'dan tek satırla açılır, bağlanır, açılış cümlesi, bas-konuş, iki satır, ilk ses gecikmesi, bitir
  2) mikrofon izni yok: ham hata, izin "verilmedi", yeniden başlat düğmesi
  3) bağlantı yok: kip "yazılı partner"
  4) pay doldu: kip "yazılı partner", öğrenci dili
  (K-83) bağlıyken durum satırında "Biçim: A", bitince yok
  python3 tests/e2e/v2_canli.py [--browser webkit] [--device "iPhone 15 Pro Max"] [--shots DIR]
"""
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg, no_overflow

PORT = 4231

def senaryo(pg, base, ad):
    pg.evaluate(f"sessionStorage.setItem('e2e-canli', '{ad}')")
    pg.goto(f"{base}#/canli-deneme"); pg.wait_for_selector("[data-test=canli-baslat]")
    pg.click("[data-test=canli-baslat]")

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    shots = arg("--shots")
    with sync_playwright() as p:
        b, ctx = launch(p); pg = new_page(ctx)
        konsol = []
        pg.on("console", lambda m: konsol.append(m.text) if m.type == "error" else None)
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")

        # 1) konuşma turu
        pg.goto(f"{base}#/ben/ayarlar"); pg.wait_for_selector("[data-test=canli-deneme-ac]")
        pg.evaluate("sessionStorage.setItem('e2e-canli', 'tur')")
        pg.click("[data-test=canli-deneme-ac]"); pg.wait_for_selector("[data-test=canli-baslat]")
        check(pg.evaluate("location.hash") == "#/canli-deneme", "Ayarlar → 'Canlı konuşma denemesi' tek satırla #/canli-deneme'yi açar")
        if shots: shot(pg, "canli-01-giris", full=False)
        pg.click("[data-test=canli-baslat]")
        pg.wait_for_function("() => document.querySelector('[data-test=canli-dedigi] b')?.textContent === 'Guten Tag! Was darf es sein?'", timeout=5000)
        pg.wait_for_selector("[data-test=canli-deneme][data-kip=hazir]", timeout=5000)
        durum = pg.locator("[data-test=canli-durum]")
        ilk = durum.get_attribute("data-ilk")
        bicim = pg.locator("[data-test=canli-bicim]").inner_text() if pg.locator("[data-test=canli-bicim]").count() else ""
        btn = pg.locator("[data-test=canli-bas] button"); bb = btn.bounding_box()
        pg.mouse.move(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2); pg.mouse.down()
        pg.wait_for_selector("[data-test=canli-deneme][data-kip=dinliyor]", timeout=3000)
        dinliyor = pg.locator("[data-test=mikrofon]").get_attribute("data-durum")
        if shots: shot(pg, "canli-02-dinliyor", full=False)
        pg.mouse.up()
        pg.wait_for_function("() => document.querySelector('[data-test=canli-dedigi] b')?.textContent === 'Gern. Sonst noch etwas?'", timeout=5000)
        duydu = pg.locator("[data-test=canli-duydugu] b").inner_text()
        pg.wait_for_selector("[data-test=canli-deneme][data-kip=hazir]", timeout=3000)
        kip = pg.locator("[data-test=canli-kip]").inner_text()
        if shots: shot(pg, "canli-03-tur", full=False)
        no_overflow(pg, "canlı deneme")
        pg.click("[data-test=canli-bitir]"); pg.wait_for_selector("[data-test=canli-baslat]")
        check(durum.get_attribute("data-izin") == "verildi" and ilk not in ("", None) and dinliyor == "dinliyor" and duydu == "Ich hätte gern zwei Brezen, bitte." and kip == "canlı ses"
              and pg.locator("[data-test=canli-baslat]").inner_text() == "Yeniden başlat",
              f"konuşma turu: bağlandı, açılış duyuldu, basılıyken dinliyor, bırakınca iki satır doldu, ilk ses {ilk} ms, kip '{kip}', bitir → yeniden başlat")
        # K-83: bağlantı kurulunca durum satırında anahtarı açan gövde biçimi; bitince kalkar
        check(bicim == "A" and pg.locator("[data-test=canli-bicim]").count() == 0, f"biçim satırı: bağlıyken 'Biçim: {bicim}', bitince yok")

        # 2) izin yok
        senaryo(pg, base, "izin-yok"); pg.wait_for_selector("[data-test=canli-ham]", timeout=5000)
        ham = pg.locator("[data-test=canli-ham]").inner_text()
        check(durum.get_attribute("data-izin") == "verilmedi" and "NotAllowedError" in ham and "izin verilmedi" in pg.locator("[data-test=durum-satiri]").inner_text()
              and pg.locator("[data-test=canli-baslat]").count() == 1, f"izin yok: Türkçe uyarı, ham hata ({ham}), yeniden başlat düğmesi")
        if shots: shot(pg, "canli-04-izin-yok", full=False)

        # 3) bağlantı yok
        senaryo(pg, base, "baglanti-yok"); pg.wait_for_selector("[data-test=canli-ham]", timeout=5000)
        check(pg.locator("[data-test=canli-kip]").inner_text() == "yazılı partner" and durum.get_attribute("data-baglanti") == "yok" and "Bağlantı kurulamadı" in pg.locator("[data-test=durum-satiri]").inner_text(),
              "bağlantı yok: kip 'yazılı partner', bağlantı 'yok', tek satır uyarı")

        # 4) pay doldu
        senaryo(pg, base, "pay-doldu"); pg.wait_for_selector("[data-test=canli-ham]", timeout=5000)
        check(pg.locator("[data-test=canli-kip]").inner_text() == "yazılı partner" and "payın doldu" in pg.locator("[data-test=durum-satiri]").inner_text()
              and "pay_doldu" in pg.locator("[data-test=canli-ham]").inner_text(), "pay doldu: kip 'yazılı partner', öğrenci dilinde uyarı, ham hata")
        if shots: shot(pg, "canli-05-pay-doldu", full=False)
        if shots:
            pg.emulate_media(color_scheme="dark"); shot(pg, "canli-06-koyu", full=False)
        check(not konsol, f"konsol hatası 0 ({konsol[:3]})")
        # K-90 (konsol denetiminden sonra: kapatılan deneme soketi konsola satır düşürür): gerçek soket kurucusu güvenlik kuralına (CSP connect-src) takılmaz. Sahte soket bunu göremez; WebKit'te
        # kural adresi kapsamıyorsa kurucu "SecurityError: The operation is insecure." fırlatır (sahibinin telefonu, 12 Aralık).
        kurucu = pg.evaluate("""() => { try { const w = new WebSocket('wss://generativelanguage.googleapis.com/ws/k90?access_token=x');
            w.onerror = () => {}; try { w.close(); } catch (e) {} return 'tamam'; } catch (e) { return e.name + ': ' + e.message; } }""")
        check(kurucu == "tamam", f"canlı ses adresine gerçek soket kurucusu güvenlik kuralına takılmıyor ({kurucu})")
        b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
