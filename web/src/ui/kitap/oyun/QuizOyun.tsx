/**
 * K-8b md. 5: quiz (gövde `sec`). Soru başına 20 sn süre halkası; süre biterse doğrusu gösterilir, ceza yok (puansız sonuç,
 * üst üste sayacı bozulmaz). Üst üste doğru çarpanı (×1, ×2, ×3) şeritte; puanı kabuk çarpanla yazar. Süre yalnız bu oyunda;
 * destek basamağı 2 ve üstünde süre kapalı. Yapay zekâ çağrısı yok; çevrimdışı tam çalışır.
 * K-8c1: soru ve şıklar tahta panelinin içinde tek blok (aralarında boş bant yok); son sorudan sonra tahtada tur özeti
 * (doğru sayısı, puan) ve "Yeniden oyna" (tur baştan; ilk denemenin puanı korunur, yeniden oynamak puan yazmaz).
 */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Govde } from "../../../core/kitapTur.ts";
import type { Cevap, Hukum } from "../../../core/kitapOyna.ts";
import { secimSirasi } from "../../../core/kitapOyna.ts";
import { quizCarpan, QUIZ_SURE_SN } from "../../../core/kitapOyun.ts";
import { haptic } from "../../../services/haptics.ts";
import { Rauten, type RState } from "../../raute.tsx";
import { OyunKutlama, SureHalkasi } from "../kit/oyun.tsx";
import { AnaEylem, BoslukYeri, IkincilDugme, Secenek, Secenekler, type SecenekDurum } from "../kit/parcalar.tsx";
import { Alt, Sahne } from "../govdeler.tsx";
import type { Gorunum } from "../../../core/kitapYonerge.ts";

type G = Extract<Govde, { tur: "sec" }>;

/** Turun sonuçları (adım başına; soru dizinine göre): doğru mu (null: süre bitti) ve kazanılan puan. Yeni tur ilk soruda sıfırlanır. */
type TurSonuc = { dogru: boolean | null; puan: number };
const turlar = new Map<string, TurSonuc[]>();

export function QuizOyun({ g, oge, tohum, kilit, hukum, onCevap, onSure, ustUste, sureli, onYeniden }: {
  g: G; oge: number; tohum: string; kilit: boolean; hukum: Hukum | null; onCevap: (c: Cevap) => void;
  /** süre bitti: kabuk doğrusunu puansız gösterir */ onSure: () => void;
  /** üst üste doğru (kabuğun sayacı) */ ustUste: number;
  /** süre açık mı (destek basamağı 2 ve üstünde kapalı) */ sureli: boolean;
  /** tur baştan (kabuk adımın ilk sorusuna döner) */ onYeniden?: () => void;
  gorunum?: Gorunum | null;
}) {
  const [kalan, setKalan] = useState(QUIZ_SURE_SN);
  const [sec, setSec] = useState<number[]>([]);
  const bitti = useRef(false);
  const o = g.ogeler[oge]!;
  const coklu = o.dogru.length > 1;
  const sira = useMemo(() => secimSirasi(o.secenekler, `${tohum}:${oge}`), [o, tohum, oge]);
  if (oge === 0 && !kilit && turlar.get(tohum)?.length) turlar.set(tohum, []);
  useEffect(() => {
    if (!sureli || kilit) return;
    const bas = Date.now() - (QUIZ_SURE_SN - kalan) * 1000;
    const t = setInterval(() => {
      const k = Math.max(0, QUIZ_SURE_SN - (Date.now() - bas) / 1000);
      setKalan(k);
      if (k <= 0 && !bitti.current) { bitti.current = true; clearInterval(t); haptic("error"); onSure(); }
    }, 250);
    return () => clearInterval(t);
    // kalan yalnız başlangıçta okunur (kilit açılınca kaldığı yerden)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sureli, kilit]);
  // sorunun sonucu tura yazılır (soru dizinine; kaldığı yerden açılan turda da)
  const simdi: TurSonuc | null = kilit && hukum ? { dogru: hukum.dogru, puan: hukum.dogru ? 10 * quizCarpan(ustUste - 1) : 0 } : null;
  useEffect(() => {
    if (!simdi) return;
    const t = [...(turlar.get(tohum) ?? [])]; t[oge] = simdi; turlar.set(tohum, t);
  }, [kilit, hukum]);
  const carpan = quizCarpan(ustUste);
  const states: RState[] = g.ogeler.slice(0, 12).map((_, i) => (i < oge + (kilit ? 1 : 0) ? 1 : 0));
  const sonSoru = oge === g.ogeler.length - 1;
  const tur = [...(turlar.get(tohum) ?? [])]; if (simdi) tur[oge] = simdi;
  const dogruSay = tur.filter((x) => x?.dogru === true).length;
  const puan = tur.reduce((t, x) => t + (x?.puan ?? 0), 0);
  const soru = o.soru_de?.split(/_{2,}/);
  const durumu = (i: number): SecenekDurum => kilit ? (o.dogru.includes(i) ? "dogru" : sec.includes(i) ? "yanlis" : "normal") : sec.includes(i) ? "secili" : "normal";
  const ozet = kilit && sonSoru;
  return <>
    <Sahne kendi test="oyun-tahta">
      <div class="kit-oyun" data-test="oyun-quiz" data-carpan={carpan} data-sureli={sureli ? "1" : "0"}>
        <div class="kit-oyun-serit">
          <SureHalkasi kalan={kalan} toplam={QUIZ_SURE_SN} kapali={!sureli || (kilit && hukum?.dogru !== null)} />
          {g.ogeler.length > 1 && <Rauten states={states} label={`${g.ogeler.length} sorunun ${oge + (kilit ? 1 : 0)}. sorusu bitti`} size={18} test="oyun-rauten" />}
          <span class={`kit-oyun-carpan${carpan > 1 ? " etkin" : ""}`} data-test="oyun-carpan" aria-label={`Puan çarpanı ${carpan}`}>×{carpan}</span>
        </div>
        <div class={`kit-oyun-tahta${kilit && hukum?.dogru ? " dogru" : ""}`}>
          <div class="kit-quiz-blok" data-test="quiz-blok">
            {soru ? <p class="kt-de" lang="de" data-test="cumle">{soru.map((p, i) => <>{i > 0 && <BoslukYeri test="soru-bosluk" metin={kilit ? o.secenekler[o.dogru[0]!] : null} durum={kilit ? "dogru" : "bos"} />}{p}</>)}</p>
              : <p class="kt-de orta" data-test="madde-sec">{o.no}</p>}
            <Secenekler izgara={o.secenekler.length > 4 && o.secenekler.every((x) => x.length <= 14)} buyuk={o.secenekler.length <= 4} etiket="Doğru biçimi seç" test="quiz-secenekler">
              {sira.map((i) => <Secenek key={i} metin={o.secenekler[i]!} durum={durumu(i)} basili={coklu ? sec.includes(i) : undefined} kapali={kilit} veri={{ "data-secenek": i }}
                onClick={() => { if (coklu) { haptic("selection"); setSec((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i])); } else { setSec([i]); onCevap({ tur: "sec", secilen: [i] }); } }} />)}
            </Secenekler>
          </div>
          {ozet && <div class="kit-quiz-ozet" data-test="quiz-ozet" data-dogru={dogruSay} data-toplam={g.ogeler.length}>
            <OyunKutlama baslik={dogruSay === g.ogeler.length ? "Hepsi doğru!" : "Tur bitti"} skor={`${dogruSay}/${g.ogeler.length}`} sevindi={dogruSay * 2 >= g.ogeler.length} test="quiz-kutlama" />
            <div class="kit-quiz-ozet-sag">
              <span data-test="quiz-puan">{puan} puan</span>
              {onYeniden && <IkincilDugme metin="Yeniden oyna" simge="yenile" onClick={() => { haptic("selection"); onYeniden(); }} test="quiz-yeniden" />}
            </div>
          </div>}
        </div>
      </div>
    </Sahne>
    {coklu && !kilit && <Alt><AnaEylem hazir={sec.length > 0} onClick={() => onCevap({ tur: "sec", secilen: sec })} /></Alt>}
  </>;
}
