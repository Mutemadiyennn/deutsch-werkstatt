"""
PM-191 md. 1: kapanmış günün "Gün sonu" ucu dokunulur ve tiklidir (Yol ve Bugün aynı bileşen). 1. gün bitmiş öğrenci (tohumla):
Yol'da 1. günün "Gün sonu" düğümü bağlantı, tik var, merkezine dokunulunca düğümün kendisi (elementFromPoint), açınca günün özeti.
  python3 tests/e2e/v2_gunsonu_dugum.py [--browser webkit] [--device "iPhone 15"]
"""
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg
from ogrenci_devam import tohumla

PORT = 4256

def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        b, ctx = launch(p, color_scheme=arg("--scheme") or "light"); pg = new_page(ctx)
        shots = arg("--shots")
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        tohumla(pg, 2, 0)
        pg.goto(base + "#/yol"); pg.reload(); pg.wait_for_selector("[data-test=yol] [data-test=gun-hap-1]", timeout=20000)
        # A1 (G5-3): Yol'da hafta kartı; geçmiş günün haritası hapına dokununca kartın altında açılır
        pg.click("[data-test=gun-hap-1]")
        sel = "[data-test=gun-1] [data-test=gun-sonu-tamam]"
        pg.wait_for_selector(sel, timeout=8000)
        d = pg.evaluate("""(s) => { const a = document.querySelector(s); a.scrollIntoView({ block: 'center' }); const r = a.getBoundingClientRect();
          const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return { href: a.getAttribute('href'), tik: !!a.querySelector('.hr-tik'), vurus: !!e && a.contains(e) }; }""", sel)
        check(d["href"] == "#/rehber/1" and d["tik"], f"1. günün Gün sonu ucu bağlantı ve tikli ({d})")
        check(d["vurus"], "Gün sonu düğümünün merkezine dokunuş düğümün kendisine gider (örten öğe yok)")
        pg.click(sel); pg.wait_for_function("() => location.hash.startsWith('#/rehber/1')", timeout=5000)
        check(True, "akışsız eski gün: Gün sonu düğümü günün rehberini açtı")
        # göç (PM-191 md. 1 kararı c): akış günü eski kuralla kapanmış (m1:gun:1 var), gün sonu durağı yapılmamış → kapalı kalır,
        # uç tiksiz ama dokunulur "Gün sonunu yap" (akışı açar), Bugün 2. günde kalır
        pg.evaluate("""async () => { sessionStorage.setItem('e2e-akis-gunler', '"hepsi"');
          const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
          const kayit = { surum: 1, durak: 1, adim: 0, sonuclar: [], geri: {}, biten: ['m1:01:h1'],
            plan: { gun: 1, surum: 1, tohum: 't', toplam_dk: 10, neden: [], gevseme: [], duraklar: [
              { id: 'm1:01:h1', tur: 'halka', seans: 1, title_tr: 'x', tahmini_dk: 5, adimlar: [], neden: '' },
              { id: 'gunsonu:1', tur: 'gunsonu', seans: 4, title_tr: 'Gün sonu', tahmini_dk: 3, adimlar: [], neden: '', eski_anahtar: 'm1:gun:1' }] } };
          await new Promise((ok) => { const t = d.transaction('meta', 'readwrite'); const s = t.objectStore('meta');
            s.put({ key: 'akis:1', value: kayit }); s.put({ key: 'm1:gun:1', value: new Date().toISOString() }); t.oncomplete = ok; });
          d.close(); }""")
        pg.goto(base + "#/yol"); pg.reload(); pg.wait_for_selector("[data-test=yol] [data-test=gun-hap-1]", timeout=20000)
        pg.click("[data-test=gun-hap-1]")
        b2 = "[data-test=gun-1] [data-test=gun-sonu-bekliyor]"
        pg.wait_for_selector(b2, timeout=8000)
        d = pg.evaluate("(s) => { const a = document.querySelector(s); return { href: a.getAttribute('href'), tik: !!a.querySelector('.hr-tik'), ad: a.parentElement.innerText }; }", b2)
        check(d["href"] == "#/akis/1" and not d["tik"] and "Gün sonunu yap" in d["ad"], f"göç: kapanmış günün yapılmamış gün sonu tiksiz, dokunulur, 'Gün sonunu yap' ({d})")
        check(pg.get_attribute("[data-test=gun-hap-2]", "data-durum") == "e", "göç: öğrenci geri itilmedi (2. gün bugünkü gün)")
        if shots: pg.evaluate("(s) => document.querySelector(s).scrollIntoView({ block: 'center' })", b2); shot(pg, f"gunsonu-bekliyor-{arg('--scheme') or 'light'}", full=False)
        b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
