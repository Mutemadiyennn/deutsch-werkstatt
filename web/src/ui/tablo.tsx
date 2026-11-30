/**
 * Dil noktası tablosu (PM-199 G-11 / yürüyüş Y5-1): tablo hiçbir zaman yatay kesilmez.
 *  - Önce tablo: hücre satır kırar (sözcük içinden bölünmez, tire yok).
 *  - Tablo yine de kabından genişse (390 pt'ye 3 sütun sığmıyor, büyük yazı, dar ekran) satır karta döner: üstte anahtar (ilk sütun),
 *    altında öbür sütunlar başlıklarıyla alt alta. Geçiş tek yönlüdür (ölçüm bir kez karta düşürür, titreme yok).
 *  - Tablo yalnız okunmaz, duyulur: her Almanca hücre dokununca söylenir (hücre bir dinleme düğmesi, yanında küçük hoparlör).
 *    Türkçe hücre Almanca sesle okunmaz (dil hücre içeriğinden; inceleme #351 P1-2).
 *  - Sözcük ortadan bölünmez: tablodaki düğme ve içindeki metin `overflow-wrap: normal` (inceleme #351 P1-1); sığmayan tablo gerçekten taşar ve karta döner.
 * Sütun seçici (PM 7059008858 md. 1) kalktı: kart düzeni bütün sütunları gösterir.
 */
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { sutunDili, tabloDilleri, type HucreDili } from "../core/tablo.ts";
import { speak } from "../services/speech.ts";
import { Icon } from "./icons.tsx";

/** Almanca hücre: metnin kendisi dinleme düğmesi (genişlik eklemesin diye küçük hoparlör simgesi metnin sonunda) */
function DeHucre({ metin, soz = metin }: { metin: string; /** söylenecek (parantez içi Türkçe atılmış) */ soz?: string }) {
  if (!metin.trim()) return null;
  return (
    <button type="button" class="tablo-dinle" lang="de" data-test="tablo-dinle" aria-label={`${soz}: dinle`} onClick={() => void speak(soz, "de", "normal")}>
      <span>{metin}</span><Icon name="volume" size={14} />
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
  useLayoutEffect(() => {
    const t = tref.current; const ust = t?.parentElement;
    if (kart || !t || !ust) return;
    const tasar = () => t.getBoundingClientRect().width > ust.getBoundingClientRect().width + 0.5 || t.scrollWidth > t.clientWidth + 1;
    if (tasar()) { setKart(true); return; }
    if (typeof ResizeObserver === "undefined") return;
    // gözlemci içinden düzen değiştirmek WebKit'te "ResizeObserver loop" verir (KAPI-İŞ 7118350740): ölçüm sonraki kareye ertelenir
    let kare = 0;
    const ro = new ResizeObserver(() => {
      if (kare) return;
      kare = requestAnimationFrame(() => { kare = 0; if (tasar()) { ro.disconnect(); setKart(true); } });
    });
    ro.observe(t); ro.observe(ust);
    return () => { ro.disconnect(); cancelAnimationFrame(kare); };
  }, [kart]);
  const h = (i: number, j: number) => <Hucre metin={satirlar[i]?.[j] ?? ""} d={diller[i]?.[j]} />;
  const tr = goster.slice(1).find((j) => sutunDili(diller, j) === "tr");
  // inceleme #351 P2-11: kart düzeninde başlık–değer ilişkisi tanım listesiyle (dl/dt/dd) korunur
  if (kart) return (
    <div class="tablo-kartlar stack" data-test="akis-tablo-kart">
      {satirlar.map((r, i) => (
        <section class="card tablo-kart" data-test="tablo-kart">
          {/* üstte anahtar (ilk sütun) ve varsa Türkçesi yanında; altta öbür sütunlar: solda başlık, sağda söyleyiş */}
          <div class="tablo-anahtar">{h(i, goster[0]!)}{tr !== undefined && r[tr]?.trim() && <span class="small muted" lang="tr"> · {r[tr]}</span>}</div>
          <dl class="tablo-dl">
            {goster.slice(1).filter((j) => j !== tr).map((j) => r[j]?.trim() ? <div class="tablo-soyleyis"><dt class="small muted">{sutunlar[j]}</dt><dd>{h(i, j)}</dd></div> : null)}
            {alt !== undefined && r[alt] && <div class="tablo-soyleyis ornek" data-test="akis-tablo-ornek"><dt class="small muted">{sutunlar[alt]}</dt><dd>{h(i, alt)}</dd></div>}
          </dl>
        </section>
      ))}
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
