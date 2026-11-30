/**
 * Dil noktası tablosu (PM-199 G-11 / yürüyüş Y5-1): tablo hiçbir zaman yatay kesilmez.
 *  - Önce tablo: hücre satır kırar (sözcük içinden bölünmez, tire yok).
 *  - Tablo yine de kabından genişse (390 pt'ye 3 sütun sığmıyor, büyük yazı, dar ekran) satır karta döner: üstte anahtar (ilk sütun),
 *    altında öbür sütunlar başlıklarıyla alt alta. Geçiş tek yönlüdür (ölçüm bir kez karta düşürür, titreme yok);
 *    karar her yerleşimde boyamadan önce verilir (taşan tablo bir kare bile görünmez; KAPI-İŞ 7286930541).
 *  - Tablo yalnız okunmaz, duyulur: her Almanca hücre dokununca söylenir (hücre bir dinleme düğmesi, alt çizgisiz; sağında küçük hoparlör).
 *    Türkçe hücre Almanca sesle okunmaz (dil hücre içeriğinden; inceleme #351 P1-2).
 *  - Sözcük ortadan bölünmez: tablodaki düğme ve içindeki metin `overflow-wrap: normal` (inceleme #351 P1-1); sığmayan tablo gerçekten taşar ve karta döner.
 * Sütun seçici (PM 7059008858 md. 1) kalktı: kart düzeni bütün sütunları gösterir.
 */
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { sutunDili, tabloDilleri, type HucreDili } from "../core/tablo.ts";
import { speak } from "../services/speech.ts";
import { Icon } from "./icons.tsx";

/**
 * Almanca hücre: metnin kendisi dinleme düğmesi. Alt çizgi yok (PM 7268208867 md. 2: bağlantı sanılıyordu); dinlenebilirlik yalnız
 * hoparlör simgesiyle belli olur. Simge son sözcüğe yapışık (satır kırılsa da sözcüğün hemen sağında kalır); dokunma alanı ≥ 44 pt.
 */
function DeHucre({ metin, soz = metin }: { metin: string; /** söylenecek (parantez içi Türkçe atılmış) */ soz?: string }) {
  if (!metin.trim()) return null;
  const m = /^([\s\S]*\s)?(\S+)\s*$/.exec(metin);
  const bas = m?.[1] ?? "", son = m?.[2] ?? metin;
  return (
    <button type="button" class="tablo-dinle" lang="de" data-test="tablo-dinle" aria-label={`${soz}: dinle`} onClick={() => void speak(soz, "de", "normal")}>
      <span class="tablo-dinle-metin">{bas}<span class="tablo-dinle-son">{son}<Icon name="volume" size={14} /></span></span>
    </button>
  );
}

/**
 * Hücre (inceleme #351 P1-2): dil hücre içeriğinden (`tabloDilleri`). Yalnız emin olunan Almanca hücre dinleme düğmesidir; Türkçe hücre
 * `lang="tr"` taşır ve sesle okunmaz; belirsiz hücre düğmesiz ve dilsiz (sayfa dili) kalır. Parantez içi Türkçe düğmenin dışında.
 */
function Hucre({ metin, d }: { metin: string; d: HucreDili | undefined }) {
  if (!metin.trim()) return null;
  if (d?.ses) return d.ek ? <><DeHucre metin={d.soz} /> <span class="small muted" lang="tr">{d.ek}</span></> : <DeHucre metin={metin} soz={d.soz} />;
  return d?.dil ? <span lang={d.dil}>{metin}</span> : <>{metin}</>;
}

export function AkisTablo({ sutunlar, satirlar, alt, dar }: { sutunlar: string[]; satirlar: string[][]; /** dil noktası: hücre boşluğu dar */ dar?: boolean; /** bu sütun (dil noktasının "örnek" cümlesi) satırın altında tam genişlikte */ alt?: number }) {
  const goster = sutunlar.map((_, i) => i).filter((i) => i !== alt);
  const diller = useMemo(() => tabloDilleri(sutunlar, satirlar), [sutunlar, satirlar]);
  const tref = useRef<HTMLTableElement>(null);
  const [kart, setKart] = useState(false);
  // Tablo → kart kararı (KAPI-İŞ 7286930541): karar her yerleşimde BOYAMADAN ÖNCE verilir; taşan tablo bir kare bile görünmez.
  //  - takılırken: useLayoutEffect (DOM'a yazıldı, henüz boyanmadı) ölçer;
  //  - sonra (yazı ölçeği, kap genişliği, yönlendirme, yazı tipi): ResizeObserver geri çağrısı o karenin yerleşiminden SONRA, boyamasından
  //    ÖNCE çalışır; ölçüm orada, beklemeden yapılır. Eskiden ölçüm sonraki kareye (requestAnimationFrame) ertelenirdi: taşan tablo en az
  //    bir kare boyanır, karar 2 kare sonra gelirdi (WebKit'in geç karesinde 80 ms'yi aşıyordu; KAPI'da gr:a1-01:t1 410/393 kararsızlığı).
  //  - Taşma yoksa DOM'a dokunulmaz (gözlemci döngüsü olmaz); taşarsa önce gözlemci kesilir, sonra karta geçilir (Preact mikro görevde,
  //    yine boyamadan önce çizer): kesilmiş gözlemcinin teslim edilmemiş bildirimi kalmaz, WebKit 'ResizeObserver loop' vermez (7118350740).
  useLayoutEffect(() => {
    const t = tref.current; const ust = t?.parentElement;
    if (kart || !t || !ust) return;
    const tasar = () => t.getBoundingClientRect().width > ust.getBoundingClientRect().width + 0.5 || t.scrollWidth > t.clientWidth + 1;
    if (tasar()) { setKart(true); return; }
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => { if (tasar()) { ro.disconnect(); setKart(true); } });
    ro.observe(t); ro.observe(ust);
    return () => ro.disconnect();
  }, [kart]);
  // PM 7268208867 md. 1: kartta sözcük bölünmez. Tam satıra bile sığmayan tek uzun sözcük (ör. "neunzehnhundertfünfundachtzig" 320 pt / %130)
  // taşmasın diye yalnız o öğe küçülür (en az normal yazının 0,7'si); o da yetmezse son çare sözcük kırılır (.sigmaz).
  const kref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const k = kref.current;
    if (!kart || !k) return;
    const sigdir = () => {
      // taban: normal yazı boyutunun (17 px, %100) 0,7'si. Büyük yazıda (%150) oran 0,47'ye iner: ekrandaki boyut yine %100'ün 0,7'sidir;
      // böylece 320 pt / %150'de "neunzehnhundertfünfundachtzig" bölünmeden sığar (eski sabit 0,7 tabanı sözcüğü taşırıyordu; KAPI-İŞ 7286930541)
      const taban = Math.min(0.7, Math.floor((0.7 * 17 / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 17)) * 100) / 100);
      for (const kart of k.querySelectorAll<HTMLElement>("[data-test=tablo-kart]")) {
        const cs = getComputedStyle(kart);
        const sag = kart.getBoundingClientRect().right - parseFloat(cs.paddingRight || "0") - parseFloat(cs.borderRightWidth || "0");
        for (const e of kart.querySelectorAll<HTMLElement>(".tablo-dinle, .tablo-anahtar > [lang], dd > [lang]")) {
          e.style.fontSize = ""; e.classList.remove("sigmaz");
          // düğme max-width: 100% ile kırpılır; taşan iç metindir. Simge ölçeklenmez: oran tahmin, sonra sığana dek küçültülür
          const ic = () => (e.querySelector(".tablo-dinle-metin") ?? e).getBoundingClientRect();
          let r = ic();
          if (r.right <= sag + 0.5 || r.width <= 0) continue;
          let oran = Math.floor(((sag - r.left) / r.width) * 100) / 100;
          for (; oran >= taban; oran -= 0.02) { e.style.fontSize = `${oran.toFixed(2)}em`; r = ic(); if (r.right <= sag + 0.5) break; }
          if (oran < taban) { e.style.fontSize = `${taban}em`; e.classList.add("sigmaz"); }
        }
      }
    };
    sigdir();
    if (typeof ResizeObserver === "undefined") return;
    // yazı ölçeği ya da kap genişliği sonradan değişirse boyamadan önce yeniden sığdırılır (KAPI-İŞ 7286930541: rAF ertelemesi bir kare taşma
    // gösteriyordu). Gözlenen kap değil, ölçü öğesidir (kabın genişliği × 1em): sigdir yalnız kartların içindeki yazıyı küçültür, ölçü öğesi
    // değişmez → gözlemci döngüsü olmaz. Gözlem bir kare sonra başlar: tablo→kart geçişi başka bir gözlemcinin teslimi içinde olabilir; aynı
    // teslimde yeni gözlem 'ResizeObserver loop' verirdi. Bu karede sigdir zaten yukarıda koştu; gözlemin ilk bildirimi aynı sonucu verir.
    const olcu = k.querySelector<HTMLElement>(".tablo-olcu");
    const ro = new ResizeObserver(() => sigdir());
    const kare = requestAnimationFrame(() => ro.observe(olcu ?? k));
    return () => { ro.disconnect(); cancelAnimationFrame(kare); };
  }, [kart]);
  const h = (i: number, j: number) => <Hucre metin={satirlar[i]?.[j] ?? ""} d={diller[i]?.[j]} />;
  const tr = goster.slice(1).find((j) => sutunDili(diller, j) === "tr");
  // inceleme #351 P2-11: kart düzeninde başlık–değer ilişkisi tanım listesiyle (dl/dt/dd) korunur
  if (kart) return (
    <div ref={kref} class="tablo-kartlar stack" data-test="akis-tablo-kart">
      {satirlar.map((r, i) => (
        <section class="card tablo-kart" data-test="tablo-kart">
          {/* üstte anahtar (ilk sütun) ve varsa Türkçesi yanında; altta öbür sütunlar: başlık değerin üstünde (PM 7268208867 md. 1: etiket bölünmez) */}
          <div class="tablo-anahtar">{h(i, goster[0]!)}{tr !== undefined && r[tr]?.trim() && <span class="small muted" lang="tr"> · {r[tr]}</span>}</div>
          <dl class="tablo-dl">
            {goster.slice(1).filter((j) => j !== tr).map((j) => r[j]?.trim() ? <div class="tablo-soyleyis"><dt class="small muted">{sutunlar[j]}</dt><dd>{h(i, j)}</dd></div> : null)}
            {alt !== undefined && r[alt] && <div class="tablo-soyleyis ornek" data-test="akis-tablo-ornek"><dt class="small muted">{sutunlar[alt]}</dt><dd>{h(i, alt)}</dd></div>}
          </dl>
        </section>
      ))}
      <span class="tablo-olcu" aria-hidden="true" />
    </div>
  );
  return (
    <div class="tablo-kap">
      <table ref={tref} class={`akis-tablo-t${dar ? " dar" : ""}`} data-test="akis-tablo-t"><thead><tr>{goster.map((j) => <th>{sutunlar[j]}</th>)}</tr></thead>
        <tbody>{satirlar.map((r, i) => alt !== undefined && r[alt]
          ? <><tr class="ust">{goster.map((j) => <td>{h(i, j)}</td>)}</tr>
              <tr class="alt"><td colSpan={goster.length} data-test="akis-tablo-ornek">{h(i, alt)}</td></tr></>
          : <tr>{goster.map((j) => <td>{h(i, j)}</td>)}</tr>)}</tbody></table>
    </div>
  );
}
