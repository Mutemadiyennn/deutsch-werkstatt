import { render } from "preact";
import "./styles.css";
import { App } from "./app.tsx";
import { RootBoundary } from "./ui/ErrorBoundary.tsx";

// D-130: index.html'deki kabuk iskeleti ilk çizimle aynı görevde kalkar (arada boş kare yok)
const kok = document.getElementById("app")!;
kok.replaceChildren();
// Tasarım kataloğu (A0, PM-198): yalnız geliştirme ve e2e derlemesinde `#/tasarim`; ayrı parça. Koşul satır içinde kalmalı:
// üretimde derleyici dalı (ve parçayı) ancak böyle atar.
if ((import.meta.env.DEV || import.meta.env.MODE === "e2e") && location.hash === "#/tasarim") {
  void import("./screens/TasarimKatalog.tsx").then((m) => render(<m.TasarimKatalog />, kok));
} else render(<RootBoundary><App /></RootBoundary>, kok);
if (import.meta.env.DEV || import.meta.env.MODE === "e2e") {
  const ilk = location.hash === "#/tasarim";
  window.addEventListener("hashchange", () => { if ((location.hash === "#/tasarim") !== ilk) location.reload(); });
}

// PM 7061304527 Bulgu 2: kaydırılınca içerik durum çubuğunun (üst güvenli alan) altından okunmasın: opak şerit (styles.css
// `html.kaydi .app::before`). Yalnız kaydırılmışken: Bugün'ün gökyüzü başlığı ilk konumda durum çubuğunun arkasına uzanır.
const kaydiMi = () => document.documentElement.classList.toggle("kaydi", window.scrollY > 2);
window.addEventListener("scroll", kaydiMi, { passive: true }); kaydiMi();

// D-130 + inceleme #348 P2-2: iskeletten ilk gerçek ekrana geçiş tek adımdır. İlk ekran giriş animasyonunu (opaklık 0'dan) almaz;
// yoksa iskelet kalkınca 200 ms ekran boş görünür (KAPI toplu u, yukleme.py "yeniden açılış"). Sonraki ekranlar her zamanki gibi
// solarak gelir. Gözlemci boyamadan önce çalışır (mikro görev), ilk ekranı bulunca bırakılır.
const ilkEkran = () => { const s = kok.querySelector<HTMLElement>("main > .stack:not(.kabuk)"); if (s) s.style.animation = "none"; return !!s; };
if (!ilkEkran()) { const devir = new MutationObserver(() => { if (ilkEkran()) devir.disconnect(); }); devir.observe(kok, { childList: true, subtree: true }); }

// Uçak modu (DN-2 §5): servis işçisi bu klasörü ve içerik paketini çevrimdışı tutar
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "127.0.0.1" || location.hostname === "localhost")) {
  // Her derleme farklı adres → yeni işçi kurulur (D-096). Her açılışta "sync": eksik ya da silinmiş önbellek yeniden kurulur.
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`./sw.js?b=${__BUILD__}`, { scope: "./" })
      .then(() => navigator.serviceWorker.ready).then((r) => r.active?.postMessage("sync")).catch(() => {});
  });
}

// e2e derlemesi: öğrenci devam betiği kartları uygulamanın kendi tekrar işleviyle üretir (inceleme #149 P1-1); üretimde yok
if (import.meta.env.MODE === "e2e") void import("./core/srs.ts").then((m) => { (window as unknown as { __dwTest: unknown }).__dwTest = { review: m.review }; });
