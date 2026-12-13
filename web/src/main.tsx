import { render } from "preact";
import "./styles.css";
import { App } from "./app.tsx";
import { RootBoundary } from "./ui/ErrorBoundary.tsx";

import { acilis, TEMA_ANAHTARI } from "./core/acilis.ts";

// K-48 md. 4: seçili tema ilk karede doğru: profil IndexedDB'den gelmeden önce cihazdaki küçük anahtardan (app.tsx `applyTheme`
// profil her uygulandığında yazar). CSP satır içi betiğe izin vermediğinden burada, uygulama çizilmeden önce; perde her temada aynı.
try { const t = localStorage.getItem(TEMA_ANAHTARI); if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t); } catch { /* erişim yok */ }
const kok = document.getElementById("app")!;
kok.replaceChildren();
// K-48: açılış perdesi (index.html `#perde`) ilk ekran bitmiş çizilene dek kalır; kapı açılınca tek 180 ms solmayla kalkar. Üst sınır
// 10 sn: takılan bir parça perdeyi sonsuza dek tutmasın (giriş 8 sn'de gelmezse uygulama zaten hata panelini çizer ve kapı açılır).
const perde = document.getElementById("perde");
if (perde) {
  // 8 sn uyarısı: betik inmezse index.html'deki hâli (role=alert, CSS 8 sn'de gösterir) geçerli. Betik indiyse uyarı ancak gerçekten
  // göründüğü an uyarı olur (CSS gecikmesi bitince `animationstart`); perde altında ekran çizilirken ya da perde solarken
  // görünmeyen bir "alert" DOM'da durmaz (K-58: uçak modunda ilk ekranlar hata paneli sayılıyordu).
  const uyari = perde.querySelector("[data-kabuk-uyari]");
  if (uyari) {
    uyari.removeAttribute("role");
    uyari.addEventListener("animationstart", () => { if (!acilis.acik()) uyari.setAttribute("role", "alert"); }, { once: true });
  }
  acilis.acilinca(() => {
    perde.classList.add("kalkiyor"); perde.removeAttribute("aria-busy"); perde.setAttribute("aria-hidden", "true");
    uyari?.removeAttribute("role");
    const kaldir = () => perde.remove();
    perde.addEventListener("transitionend", kaldir, { once: true }); setTimeout(kaldir, 400);
  });
  setTimeout(() => acilis.zorla(), 10_000);
} else acilis.zorla();
// Tasarım kataloğu (A0, PM-198): yalnız geliştirme ve e2e derlemesinde `#/tasarim`; ayrı parça. Koşul satır içinde kalmalı:
// üretimde derleyici dalı (ve parçayı) ancak böyle atar.
if ((import.meta.env.DEV || import.meta.env.MODE === "e2e") && location.hash === "#/tasarim") {
  void import("./screens/TasarimKatalog.tsx").then((m) => { render(<m.TasarimKatalog />, kok); acilis.zorla(); });
} else render(<RootBoundary><App /></RootBoundary>, kok);
if (import.meta.env.DEV || import.meta.env.MODE === "e2e") {
  const ilk = location.hash === "#/tasarim";
  window.addEventListener("hashchange", () => { if ((location.hash === "#/tasarim") !== ilk) location.reload(); });
}

// PM 7061304527 Bulgu 2: kaydırılınca içerik durum çubuğunun (üst güvenli alan) altından okunmasın: opak şerit (styles.css
// `html.kaydi .app::before`). Yalnız kaydırılmışken: Bugün'ün gökyüzü başlığı ilk konumda durum çubuğunun arkasına uzanır.
const kaydiMi = () => document.documentElement.classList.toggle("kaydi", window.scrollY > 2);
window.addEventListener("scroll", kaydiMi, { passive: true }); kaydiMi();

// D-130 + K-48 md. 3: perdeden ilk gerçek ekrana geçiş tek adımdır. Perde kalkana dek çizilen ekranlar giriş animasyonunu (opaklık
// 0'dan) almaz: perde solarken altındaki ekran bitmiş durur. Sonraki ekranlar her zamanki gibi solarak gelir. Gözlemci boyamadan önce
// çalışır (mikro görev); perde kalkınca bırakılır.
const ilkEkran = () => { kok.querySelectorAll<HTMLElement>("main > .stack").forEach((s) => { s.style.animation = "none"; }); };
ilkEkran();
const devir = new MutationObserver(ilkEkran); devir.observe(kok, { childList: true, subtree: true });
acilis.acilinca(() => devir.disconnect());

// Uçak modu (DN-2 §5): servis işçisi bu klasörü ve içerik paketini çevrimdışı tutar
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "127.0.0.1" || location.hostname === "localhost")) {
  // Her derleme farklı adres → yeni işçi kurulur (D-096). Her açılışta "sync": eksik ya da silinmiş önbellek yeniden kurulur.
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`./sw.js?b=${__BUILD__}`, { scope: "./" })
      .then(() => navigator.serviceWorker.ready).then((r) => r.active?.postMessage("sync")).catch(() => {});
  });
}

// e2e derlemesi: öğrenci devam betiği kartları uygulamanın kendi tekrar işleviyle üretir (inceleme #149 P1-1); üretimde yok
// e2e: açılış kapısını tutanlar (acilis_film.py tanı satırı)
if (import.meta.env.MODE === "e2e") (window as unknown as { __acilisKapi: unknown }).__acilisKapi = acilis;
// e2e: kesit çaları doğrudan sınanır (gerçek motorda çözme ve aralık; v2_kitap_ses)
if (import.meta.env.MODE === "e2e") void import("./services/kesit.ts").then((m) => { (window as unknown as { __dwKesit: unknown }).__dwKesit = { baglam: m.kesitBaglami, cal: m.kesitCal, sayac: m.kesitSayaci }; });
if (import.meta.env.MODE === "e2e") void import("./core/srs.ts").then((m) => { (window as unknown as { __dwTest: unknown }).__dwTest = { review: m.review }; });
