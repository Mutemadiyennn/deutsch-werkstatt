/**
 * Dil noktası tablosu (PM-199 G-11 / yürüyüş Y5-1): tablo hiçbir zaman yatay kesilmez.
 *  - Önce tablo: hücre satır kırar (sözcük içinden bölünmez, tire yok).
 *  - Tablo yine de kabından genişse (390 pt'ye 3 sütun sığmıyor, büyük yazı, dar ekran) satır karta döner: üstte anahtar (ilk sütun),
 *    altında öbür sütunlar başlıklarıyla alt alta. Geçiş tek yönlüdür (ölçüm bir kez karta düşürür, titreme yok).
 *  - Tablo yalnız okunmaz, duyulur: her Almanca hücre dokununca söylenir (hücre bir dinleme düğmesi, yanında küçük hoparlör).
 * Sütun seçici (PM 7059008858 md. 1) kalktı: kart düzeni bütün sütunları gösterir.
 */
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { hucreDili } from "../core/tablo.ts";
import { speak } from "../services/speech.ts";
import { Icon } from "./icons.tsx";

/** Almanca hücre: metnin kendisi dinleme düğmesi (genişlik eklemesin diye küçük hoparlör simgesi metnin sonunda) */
function DeHucre({ metin }: { metin: string }) {
  if (!metin.trim()) return null;
  return (
    <button type="button" class="tablo-dinle" lang="de" data-test="tablo-dinle" aria-label={`${metin}: dinle`} onClick={() => void speak(metin, "de", "normal")}>
      <span>{metin}</span><Icon name="volume" size={14} />
    </button>
  );
}

const hucre = (baslik: string, metin: string) => (hucreDili(baslik) === "de" ? <DeHucre metin={metin} /> : metin);

export function AkisTablo({ sutunlar, satirlar, alt, dar }: { sutunlar: string[]; satirlar: string[][]; /** dil noktası: hücre boşluğu dar */ dar?: boolean; /** bu sütun (dil noktasının "örnek" cümlesi) satırın altında tam genişlikte */ alt?: number }) {
  const goster = sutunlar.map((_, i) => i).filter((i) => i !== alt);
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
  const tr = goster.slice(1).find((i) => hucreDili(sutunlar[i] ?? "") === "tr");
  if (kart) return (
    <div class="tablo-kartlar stack" data-test="akis-tablo-kart">
      {satirlar.map((r) => (
        <section class="card tablo-kart" data-test="tablo-kart">
          {/* üstte anahtar (ilk sütun) ve varsa Türkçesi yanında; altta öbür sütunlar: solda başlık, sağda söyleyiş */}
          <div class="tablo-anahtar">{hucre(sutunlar[goster[0]!] ?? "", r[goster[0]!] ?? "")}{tr !== undefined && r[tr]?.trim() && <span class="small muted"> · {r[tr]}</span>}</div>
          {goster.slice(1).filter((i) => i !== tr).map((i) => r[i]?.trim() ? <div class="tablo-soyleyis"><span class="small muted">{sutunlar[i]}</span>{hucre(sutunlar[i] ?? "", r[i] ?? "")}</div> : null)}
          {alt !== undefined && r[alt] && <div class="tablo-soyleyis ornek" data-test="akis-tablo-ornek"><span class="small muted">{sutunlar[alt]}</span><DeHucre metin={r[alt]!} /></div>}
        </section>
      ))}
    </div>
  );
  return (
    <div class="tablo-kap">
      <table ref={tref} class={`akis-tablo-t${dar ? " dar" : ""}`} data-test="akis-tablo-t"><thead><tr>{goster.map((i) => <th>{sutunlar[i]}</th>)}</tr></thead>
        <tbody>{satirlar.map((r) => alt !== undefined && r[alt]
          ? <><tr class="ust">{goster.map((i) => <td lang={hucreDili(sutunlar[i] ?? "")}>{hucre(sutunlar[i] ?? "", r[i] ?? "")}</td>)}</tr>
              <tr class="alt"><td colSpan={goster.length} data-test="akis-tablo-ornek"><DeHucre metin={r[alt]!} /></td></tr></>
          : <tr>{goster.map((i) => <td lang={hucreDili(sutunlar[i] ?? "")}>{hucre(sutunlar[i] ?? "", r[i] ?? "")}</td>)}</tr>)}</tbody></table>
    </div>
  );
}
