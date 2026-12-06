/**
 * Bölüm sonu (alt çekmece: doğru oranı, puan, "bugünün üç cümlesi" seçimi) ve ünite sonu (tam ekran kutlama ve sandık).
 */
import { useEffect, useState } from "preact/hooks";
import { ucSec, type Ozet } from "../../core/kitapOyna.ts";
import { AltCekmece, KutlamaKatmani } from "../tasarim/index.ts";
import { Sandik } from "../gorev.tsx";
import { efekt, kutlamaAcik } from "../../services/efekt.ts";
import { haptic } from "../../services/haptics.ts";
import { speak } from "../../services/speech.ts";

export function BolumSonu({ baslik, o, cumleler, secili: ilk = [], sonraki, onBitir, onKapat, yerinde = false }: {
  baslik: string; o: Ozet; cumleler: string[]; secili?: string[];
  /** sıradaki bölüm varsa düğme metni */ sonraki?: string | null;
  onBitir: (uc: string[]) => void; onKapat?: () => void; yerinde?: boolean;
}) {
  const [uc, setUc] = useState<string[]>(ilk.length ? ilk : cumleler.slice(0, 3));
  const yuzde = Math.round(o.oran * 100);
  return (
    <AltCekmece baslik={`${baslik} bitti`} onKapat={onKapat} yerinde={yerinde}>
      <div class="ds kt-ozet" data-test="bolum-ozet">
        <div><b data-test="oran">%{yuzde}</b><span>ilk denemede doğru</span></div>
        <div><b data-test="puan">{o.puan}</b><span>puan</span></div>
        {o.gecti !== undefined && <div><b>{o.gecti ? "Geçtin" : "Tekrar"}</b><span>{o.gecti ? "eşiği aştın" : "biraz daha çalış"}</span></div>}
      </div>
      {cumleler.length > 0 && <>
        <p class="kt-yonerge" style={{ margin: "12px 0 8px" }}>Bugünün üç cümlesini seç</p>
        <div class="kt-uc" role="group" aria-label="Bugünün üç cümlesi" data-test="uc-cumle">
          {cumleler.map((c) => <button type="button" key={c} lang="de" aria-pressed={uc.includes(c)} disabled={!uc.includes(c) && uc.length >= 3}
            onClick={() => { haptic("selection"); if (!uc.includes(c)) void speak(c, "de"); setUc(ucSec(uc, c)); }}>{c}</button>)}
        </div>
      </>}
      <div class="kt-alt" style={{ marginTop: 12 }}>
        <button type="button" class="btn primary kt-birincil" data-test="bolum-bitir" onClick={() => onBitir(uc)}>{sonraki ? "Sonraki bölüm" : "Bitir"}</button>
      </div>
    </AltCekmece>
  );
}

export function UniteSonu({ baslik, puan, onGec, yerinde = false }: { baslik: string; puan: number; onGec: () => void; yerinde?: boolean }) {
  const [acik, setAcik] = useState(false);
  useEffect(() => { if (yerinde) return; efekt("kutlama"); haptic("success"); const t = setTimeout(() => setAcik(true), 350); return () => clearTimeout(t); }, []);
  return (
    <KutlamaKatmani baslik="Ünite bitti" alt={`${baslik}: bütün bölümler tamam. ${puan} puan topladın.`} brezi={kutlamaAcik()} yerinde={yerinde} onGec={onGec}>
      <div class="kt-sandik" data-test="sandik"><Sandik durum={acik || yerinde ? "acik" : "hazir"} boy={96} /></div>
      <button type="button" class="btn primary kt-birincil" data-test="unite-devam" onClick={onGec}>Devam</button>
    </KutlamaKatmani>
  );
}
