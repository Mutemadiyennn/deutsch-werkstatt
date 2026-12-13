/**
 * K-41a: adımın yönergesi, dil dengesiyle. Kip ayardan ve adımdan (`core/yonergeDili.ts`); kalıp sayacı ve gün kaydı cihazda
 * (`services/yonergeDili.ts`). Ayar değişince açık adım hemen uyar. Çizim kitin `Yonerge` parçasıdır.
 */
import { useEffect, useMemo, useState } from "preact/hooks";
import type { Adim } from "../../core/kitapTur.ts";
import { cipKaliplari, kipSec } from "../../core/yonergeDili.ts";
import { kalipBul, type YonergeKalibi } from "../../core/yonergeSozluk.ts";
import { kalipGorus, yonergeAyari, yonergeAyariDinle, yonergeOlay } from "../../services/yonergeDili.ts";
import { Yonerge } from "./kit/parcalar.tsx";
import { seviyeliAdim } from "../../core/kitapHata.ts";

export function useYonergeAyari() {
  const [ayar, setAyar] = useState(yonergeAyari);
  useEffect(() => yonergeAyariDinle(() => setAyar(yonergeAyari())), []);
  return ayar;
}

export function AdimYonergesi({ adim, seviye, harf, baslik, devam }: { adim: Adim; seviye?: string; harf?: string | null; baslik: string; devam?: string | null }) {
  const ayar = useYonergeAyari();
  const kip = kipSec(adim, seviye, ayar);
  const kaliplar = useMemo(() => (kip === "almanca_once" ? kalipBul(adim.yonerge_de) : []), [kip, adim.yonerge_de]);
  const [cip, setCip] = useState<YonergeKalibi[]>([]);
  useEffect(() => {
    setCip([]);
    if (kip !== "almanca_once") return;
    let canli = true;
    void yonergeOlay("gorulen", seviyeliAdim(seviye, adim.id));
    const ks = kaliplar.map((k) => k.kalip);
    void kalipGorus(ks.map((k) => k.id)).then((once) => { if (canli) setCip(cipKaliplari(ks, once)); }).catch(() => {});
    return () => { canli = false; };
  }, [adim.id, kip]);
  return <Yonerge key={`${adim.id}:${kip}`} harf={harf} baslik={baslik} devam={devam} de={adim.yonerge_de} uyarlama={adim.uyarlama?.not_tr}
    kip={kip} kaliplar={kaliplar} cip={cip} onTurkce={kip === "almanca_once" ? () => void yonergeOlay("bakilan", seviyeliAdim(seviye, adim.id)) : undefined} />;
}
