/**
 * K-19b Ben'de "Sesim" satırı: konuşma sayıları ("Bugün N dakika Almanca konuştun", "Bu hafta …", "Metinsiz söyleyebildiğin satır")
 * ve ünite ünite kayıt listesi; her hedefte "ilk gün" ile "bugün" art arda dinlenir. "Kayıtlarımı indir" kayıtları ayrı dosya olarak
 * verir (ilerleme yedeğine girmez). Süre yalnız ölçülen konuşmadandır; tahmin yazılmaz. Kayıt ya da sayı yoksa satır sade kalır.
 */
import { useEffect, useState } from "preact/hooks";
import { konusmaOzeti, sesimAltYazi, sureMetni, type KonusmaOzeti } from "../../../core/rolProva.ts";
import { IkincilDugme } from "../kit/index.ts";
import { Simge } from "../../tasarim/simge.tsx";
import { konusmaKaydi } from "./veri.ts";
import { kayitlariIndir, sesKayitlari, type SesKaydi } from "./sesGunlugu.ts";
import { SesinKarti } from "./UniteSahnesi.tsx";
import "./prova.css";

export function SesimBolumu() {
  const [acik, setAcik] = useState(false);
  const [oz, setOz] = useState<KonusmaOzeti | null>(null);
  const [kayitlar, setKayitlar] = useState<SesKaydi[]>([]);
  const [indiriliyor, setIndiriliyor] = useState(false);
  useEffect(() => {
    let c = true;
    void Promise.all([konusmaKaydi(), sesKayitlari()]).then(([k, l]) => { if (c) { setOz(konusmaOzeti(k, new Date())); setKayitlar(l); } });
    return () => { c = false; };
  }, []);
  if (!oz) return null;
  // hedef başına tek giriş (ilk ve son kayıt kartın içinde), ünite sırasıyla
  const hedefler = [...new Map(kayitlar.map((k) => [k.hedef, k] as const)).values()].sort((a, b) => a.seviye.localeCompare(b.seviye) || a.unite - b.unite || a.hedefNo - b.hedefNo);
  return (
    <section class="pv-sm" data-test="sesim">
      <button type="button" class="ben-satir pv-sm-satir" aria-expanded={acik} data-test="sesim-ac" onClick={() => setAcik(!acik)}>
        <span class="ben-ic pv-sm-ic" aria-hidden="true"><Simge ad="mik" boy={22} /></span>
        <span class="grow"><b>Sesim</b><span data-test="sesim-alt">{sesimAltYazi(oz)}</span></span>
        <span aria-hidden="true">{acik ? "˅" : "›"}</span>
      </button>
      {acik && <div class="pv-sm-ic-bolum" data-test="sesim-liste">
        <div class="pv-sm-sayilar">
          <p data-test="sesim-bugun"><b>{sureMetni(oz.bugunMs)}</b> bugün</p>
          <p data-test="sesim-hafta"><b>{sureMetni(oz.haftaMs)}</b> bu hafta</p>
          <p data-test="sesim-metinsiz"><b>{oz.metinsizToplam}</b> metinsiz satır</p>
        </div>
        {hedefler.length === 0 && <p class="pv-ss-not" data-test="sesim-bos">Ünite sonunda konuştuğunda kayıtların burada olacak. İlk günkü sesinle bugünkünü karşılaştırabileceksin.</p>}
        {hedefler.map((k) => <div class="pv-sm-hedef" key={k.hedef} data-test="sesim-hedef">
          <p class="pv-sm-baslik">{k.seviye === "A1" ? "Ders" : "Ünite"} {k.unite} · {k.hedef_tr}</p>
          <SesinKarti hedef={k.hedef} durum="kaydedildi" />
        </div>)}
        {hedefler.length > 0 && <IkincilDugme metin={indiriliyor ? "İndiriliyor…" : "Kayıtlarımı indir"} simge="asagi" test="sesim-indir"
          onClick={() => { if (indiriliyor) return; setIndiriliyor(true); void kayitlariIndir().finally(() => setIndiriliyor(false)); }} />}
      </div>}
    </section>
  );
}
