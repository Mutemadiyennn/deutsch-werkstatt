/**
 * "Bu adımda hata var" (K-13 md. 5): adım menüsü düğmesi (üst sırada, 44 px) ve açılan çekmece. Tek dokunuş yeter
 * ("Hata var, kaydet"); not isteğe bağlı. Kayıt cihazda; ağ gerekmez. Kaydedilemezse cihazdaki ders sürer, ileti söyler.
 */
import { useEffect, useState } from "preact/hooks";
import { AltCekmece } from "../../tasarim/parcalar.tsx";
import { Simge } from "../../tasarim/simge.tsx";
import { NOT_EN_COK } from "../../../core/kitapHata.ts";
import { AnaEylem } from "./parcalar.tsx";

export type HataKaydet = (not: string) => Promise<unknown>;
export function AdimMenusu({ kaydet, isaretli = false, sorgula }: { kaydet: HataKaydet; isaretli?: boolean;
  /** daha önce işaretlendi mi (cihazdaki kayıt); düğme işaretli görünür */ sorgula?: () => Promise<boolean> }) {
  const [acik, setAcik] = useState(false);
  const [hal, setHal] = useState<"bos" | "kaydediliyor" | "tamam" | "hata">(isaretli ? "tamam" : "bos");
  const [not, setNot] = useState("");
  useEffect(() => { let canli = true; void sorgula?.().then((v) => { if (canli && v) setHal("tamam"); }).catch(() => {}); return () => { canli = false; }; }, []); // adım değişince bileşen yeniden kurulur (key)
  const gonder = async () => {
    setHal("kaydediliyor");
    try { await kaydet(not); setHal("tamam"); } catch { setHal("hata"); }
  };
  return <>
    <button type="button" class={`kit kit-menu${hal === "tamam" ? " isaretli" : ""}`} aria-label={hal === "tamam" ? "Adım menüsü: hata işaretlendi" : "Adım menüsü"} data-test="adim-menu"
      onClick={() => setAcik(true)}><Simge ad="bayrak" boy={20} /></button>
    {acik && <AltCekmece baslik="Bu adımda hata var" onKapat={() => setAcik(false)}>
      <div class="kit kit-hata" data-test="hata-bildir">
        {hal === "tamam"
          ? <p class="kit-hata-ileti" role="status" data-test="hata-tamam">Kaydedildi. Bu adımı düzeltilecekler listesine aldık.</p>
          : <>
            <label class="kit-hata-etiket" for="kit-hata-not">Ne yanlış? (isteğe bağlı)</label>
            <textarea id="kit-hata-not" class="kit-hata-not" data-test="hata-not" maxLength={NOT_EN_COK} rows={2} value={not}
              onInput={(e) => setNot(e.currentTarget.value)} />
            {hal === "hata" && <p class="kit-hata-ileti bad" role="alert" data-test="hata-hata">Kaydedilemedi. Yeniden dene.</p>}
          </>}
        <AnaEylem metin={hal === "tamam" ? "Derse dön" : "Hata var, kaydet"} hazir={hal !== "kaydediliyor"} test="hata-kaydet"
          onClick={() => { if (hal === "tamam") setAcik(false); else void gonder(); }} />
      </div>
    </AltCekmece>}
  </>;
}
