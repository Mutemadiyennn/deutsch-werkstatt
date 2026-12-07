/**
 * K-8a düzeltme md. 3: A1 foto-hikâye şeridi (A1'in imzası; her ders bununla açılır). Hikâyenin kareleri yatay kayan bir
 * şeritte, altında numara; o anki kare (sesi çalınan) öne gelir ve görünür alana kayar. Kare küçük resmi kitap sayfasının
 * kutusudur (sayfa yüklenmeden sade kutu). Kahraman kırpım kabukta kalır; şerit yalnız yerini gösterir.
 */
import { useEffect, useRef } from "preact/hooks";
import { SAYFA_ORAN, type Kutu } from "./Kirpim.tsx";

export interface Kare { id: string; no: number; kutu: Kutu; src: string | null }
/** Hikâye karesi adımı: "…-HIKAYE-B<n>" (paketlerde hikâyenin resim resim dinlenen adımları) */
export const hikayeKaresiNo = (id: string): number | null => { const m = /-HIKAYE-B(\d+)$/.exec(id); return m ? Number(m[1]) : null; };

const BOY = 64;
export function FotoSerit({ kareler, simdi }: { kareler: Kare[]; simdi: string }) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const k = ref.current?.querySelector<HTMLElement>("[data-simdi='1']");
    const s = ref.current;
    if (k && s) s.scrollLeft = Math.max(0, k.offsetLeft - (s.clientWidth - k.offsetWidth) / 2);
  }, [simdi]);
  return <ol class="kt-serit" ref={ref} data-test="foto-serit" aria-label="Foto-hikâye">
    {kareler.map((k) => {
      const [x, y, w, h] = k.kutu;
      const gen = Math.round(Math.min(120, Math.max(48, (BOY * w) / (h * SAYFA_ORAN))));
      const stil = k.src ? { backgroundImage: `url("${k.src}")`, backgroundSize: `${100 / w}% auto`, backgroundPosition: `${w < 1 ? (100 * x) / (1 - w) : 0}% ${h < 1 ? (100 * y) / (1 - h) : 0}%` } : {};
      const simdiMi = k.id === simdi;
      return <li key={k.id} class={`kt-kare${simdiMi ? " simdi" : ""}`} data-simdi={simdiMi ? "1" : undefined} aria-current={simdiMi ? "step" : undefined}>
        <span class={`kt-kare-resim${k.src ? "" : " bos"}`} style={{ width: `${gen}px`, height: `${BOY}px`, ...stil }} aria-hidden="true" />
        <span class="kt-kare-no">{k.no}</span>
      </li>;
    })}
  </ol>;
}
