/**
 * K-106 md. 7: tek satıra inmiş konuşma (boşluk ve seçim maddesi) kitaptaki gibi sıra sıra: her sıra kendi balonunda, iki konuşan
 * dönüşümlü (iki ayrı yüz, karşılıklı hiza), baştaki „a – “ harfi küçük etiket (sesli okunmaz). Biten madde ve sonuç çekmecesindeki
 * hoparlör `cumleOku` ile okur: konuşmaysa `speakDizi`, iki ayrı `kim` (kayıt #425 aynı girişten geçer).
 */
import type { ComponentChildren } from "preact";
import { Balon } from "./kit/sahne.tsx";
import type { KonusmaSirasi, OkumaSatiri } from "../../core/konusmaSira.ts";
import { speak, speakDizi } from "../../services/speech.ts";

export function KonusmaBalonlari({ etiket, siralar, parca }: {
  etiket: string | null; siralar: readonly KonusmaSirasi[];
  /** sıranın içi (boşluk kutusu bu sıradaysa kutuyla); verilmezse düz metin */ parca?: (metin: string, i: number) => ComponentChildren;
}) {
  return <div class="kit-konusma" data-test="konusma" data-sira={siralar.length}>
    {etiket && <span class="kit-konusma-etiket" data-test="konusma-etiket" aria-hidden="true">{etiket}</span>}
    {siralar.map((s, i) => <div key={i} class={`kit-konusma-sira${s.kim ? " sag" : ""}`} data-test="konusma-balon" data-kim={s.kim}>
      <Balon test="konusma-sira" rol={s.kim ? "partner" : "karsi"} ad={s.kim ? "İkinci konuşan" : "Birinci konuşan"}><span class="kt-de" lang="de">{parca ? parca(s.metin, i) : s.metin}</span></Balon>
    </div>)}
  </div>;
}

/** Biten maddenin okunuşu: konuşma satırları varsa sıra sıra iki sesle, yoksa tek cümle */
export function cumleOku(cumle: string, satirlar: OkumaSatiri[] | null): Promise<void> {
  return satirlar ? speakDizi(satirlar) : speak(cumle, "de");
}
