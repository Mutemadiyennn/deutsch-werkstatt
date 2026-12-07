/**
 * K-8b md. 2: bulmaca ailesi — harf ve hece karoları (HEDEF kural 5, hedef 4 "oyun: harf karoları"). Cevabın birimleri karışık
 * karo olarak altta durur; öğrenci dokunarak sıraya dizer. Yanlış karo sallanır ve yerinde kalır (hamle sayılır), doğru karo
 * sıradaki yuvaya oturur. "İpucu" sıradaki birimi yerleştirir, "Geri al" son birimi karoya döndürür. Bütün yuvalar dolunca cevap
 * gövdenin kendi cevabı olarak (`bosluk`) gider; değerlendirme ve sonuç çekmecesi kabuktadır (kumanda sabit kalır).
 * Kit parçaları: Karo, Yuva, Cip, IkincilDugme, BoslukCumle. Yapay zekâ çağrısı yok; çevrimdışı tam çalışır.
 */
import { useMemo, useState } from "preact/hooks";
import type { Govde } from "../../../core/kitapTur.ts";
import type { Cevap, Hukum } from "../../../core/kitapOyna.ts";
import { bulmacaKur, karoDogru, type BulmacaAlt } from "../../../core/kitapOyun.ts";
import { haptic } from "../../../services/haptics.ts";
import { speak } from "../../../services/speech.ts";
import { hareketAzalt } from "../../../services/efekt.ts";
import { BoslukCumle, BoslukYeri, IkincilDugme, Karo, Yuva } from "../kit/parcalar.tsx";
import { OyunSeridi } from "../kit/oyun.tsx";
import { Simge } from "../../tasarim/index.ts";
import { Alt, Sahne } from "../govdeler.tsx";

type G = Extract<Govde, { tur: "bosluk" }>;

/** Karonun hafif eğimi (hedef 4: "hafifçe eğik duran karolar"); tohumlu ve küçük, hareket azaltılınca düz */
const egim = (i: number) => (hareketAzalt() ? 0 : ((i * 37) % 7) - 3);

export function BulmacaOyun({ g, oge, tohum, kilit, hukum, onCevap, alt, cozulen = [], anlam = null }: {
  g: G; oge: number; tohum: string; kilit: boolean; hukum: Hukum | null; onCevap: (c: Cevap) => void; alt: BulmacaAlt;
  /** bu adımda önceki öğelerde çözülen kelimeler (yeşil çip olarak birikir) */ cozulen?: readonly string[];
  /** paketin sözlüğünden cevabın Türkçesi (ipucu kartı; yoksa kartta yalnız "Dinle") */ anlam?: string | null;
}) {
  const o = g.ogeler[oge]!;
  const b = useMemo(() => bulmacaKur(o, alt, `${tohum}:${oge}`), [o, alt, tohum, oge]);
  /** dizilen karoların sırası (karo dizinleri) */
  const [dizi, setDizi] = useState<number[]>([]);
  const [salla, setSalla] = useState<number | null>(null);
  const [hamle, setHamle] = useState(0);
  const [ipucu, setIpucu] = useState(0);
  if (!b) return null;
  const bitti = dizi.length === b.hedef.length;
  const gonder = (d: number[]) => {
    const metin = d.map((i) => b.hedef[i]!).reduce((s: string, p: string, k: number) => s + p + (b.ara[k] ? " " : ""), "");
    onCevap({ tur: "bosluk", metin: metin + (/[.!?]$/u.exec(b.cevap)?.[0] ?? "") });
  };
  const koy = (i: number) => {
    if (kilit || bitti || dizi.includes(i)) return;
    setHamle((h) => h + 1);
    if (!karoDogru(b, dizi.length, i)) {
      haptic("error"); setSalla(i); setTimeout(() => setSalla((s) => (s === i ? null : s)), 320);
      return;
    }
    haptic("selection");
    const d = [...dizi, i];
    setDizi(d);
    if (d.length === b.hedef.length) gonder(d);
  };
  const ipucuVer = () => {
    if (kilit || bitti) return;
    const i = b.karo.find((k) => !dizi.includes(k) && karoDogru(b, dizi.length, k));
    if (i === undefined) return;
    setIpucu((n) => n + 1); haptic("selection");
    const d = [...dizi, i];
    setDizi(d);
    if (d.length === b.hedef.length) gonder(d);
  };
  const geriAl = () => { if (!kilit && dizi.length) { haptic("selection"); setDizi(dizi.slice(0, -1)); } };
  const dogru = kilit && hukum?.dogru === true;
  // yuvalar: kelime sınırında ara; dolu yuva birimini gösterir, sıradaki boş yuva etkin
  const yuvalar = b.hedef.map((_, k) => {
    const dolu = k < dizi.length ? b.hedef[dizi[k]!]! : null;
    const durum = kilit ? (dogru ? "dogru" : "yanlis") : dolu ? "dolu" : k === dizi.length ? "aktif" : "bos";
    return <>
      <Yuva key={k} metin={dolu} durum={durum} buyuk={b.birim !== "kelime"} test="oyun-yuva" veri={{ "data-sira": k }}
        onClick={k === dizi.length - 1 ? geriAl : undefined} etiket="geri al" />
      {b.ara[k] && <span class="kit-oyun-ara" aria-hidden="true" />}
    </>;
  });
  const bag = b.ipucu;
  // yuva ölçüsü harf sayısına göre: kısa sözcükte büyük, uzunda sık (yuva dokunma hedefi değildir; geri al düğmesi vardır)
  const olcu = b.birim !== "harf" ? "" : b.hedef.length <= 7 ? " genis" : b.hedef.length > 9 ? " sik" : "";
  return <>
    <Sahne kendi test="oyun-tahta">
      <div class="kit-oyun" data-test="oyun-bulmaca" data-alt={alt} data-birim={b.birim} data-bitti={bitti ? "1" : "0"}>
        <OyunSeridi toplam={g.ogeler.length} cozulen={oge + (dogru ? 1 : 0)} hamle={hamle} ipucu={ipucu} />
        <div class={`kit-oyun-tahta${dogru ? " dogru" : ""}`}>
          {/* HEDEF kural 5: ipucu kartı (Türkçe + dinle); Türkçe yoksa ve bağlam varsa kart çizilmez (yönerge tek yerde) */}
          {(anlam || !bag) && <div class="kit-oyun-ipucu-kart" data-test="oyun-ipucu-kart">
            <Simge ad="ampul" boy={22} />
            <span class="kit-oyun-ipucu-tr">{anlam ?? "Önce dinle, sonra diz."}</span>
            <button type="button" class="kit kit-oyun-dinle-yuvarlak" aria-label="Kelimeyi dinle" data-test="oyun-dinle-ipucu" onClick={() => void speak(b.cevap, "de", "slow")}><Simge ad="hoparlor" boy={22} /></button>
          </div>}
          {bag && <p class="kt-de kit-oyun-ipucu" lang="de" data-test="oyun-ipucu">
            {bag.sonra ? <BoslukCumle once={bag.once} sonra={bag.sonra}><BoslukYeri metin={bitti ? b.cevap.replace(/[.!?]$/u, "") : null} durum={dogru ? "dogru" : bitti ? "secili" : "bos"} /></BoslukCumle> : bag.once}
          </p>}
          <div class={`kit-yuva-dizi kit-oyun-yuvalar ${b.birim}${olcu}`} lang="de" data-test="oyun-yuvalar" aria-label="Çözüm">{yuvalar}</div>
          {!kilit && <div class={`kit-karo-dizi kit-oyun-karolar ${b.birim}`} lang="de" data-test="oyun-karolar">
            {b.karo.map((i, n) => <Karo key={i} metin={b.hedef[i]!} durum={dizi.includes(i) ? "soluk" : "normal"} egim={egim(n)} buyuk={b.birim !== "kelime"} kelime={b.birim === "kelime"}
              kanca={`kt-oyun-karo${salla === i ? " salla" : ""}`} veri={{ "data-karo": b.hedef[i] }} onClick={() => koy(i)} />)}
          </div>}
        </div>
        {cozulen.length > 0 && <div class="kit-oyun-cozulen" data-test="oyun-cozulen">{cozulen.map((c) => <span key={c} class="kit kit-cip dogru" lang="de">{c}</span>)}</div>}
      </div>
    </Sahne>
    {!kilit && <Alt test="oyun-alt">
      <div class="kit-oyun-kumanda">
        <IkincilDugme metin="İpucu" simge="ampul" onClick={ipucuVer} test="oyun-ipucu-ver" />
        <IkincilDugme metin="Geri al" simge="geri" onClick={geriAl} test="oyun-geri-al" />
      </div>
    </Alt>}
  </>;
}
