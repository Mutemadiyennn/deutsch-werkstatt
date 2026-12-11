/**
 * K-26 sınıf kipi `#/kitap/<seviye>/<ünite>/sinif`: kitabı sınıfta numarayla ("1d", "2.1") işleyen öğrenci o anki alıştırmayı
 * açar; görev, kitaptaki yeri, kelimeler, ses, cevap ve hazır örnek tek kartta. Kip yalnız okur: ilerleme, puan, tekrar kaydı
 * yazmaz; yapay zekâ yalnız "Öğretmene sor"a dokununca çağrılır. Son açılan bölüm ve numara yalnız bellekte (bu oturum).
 * Mantık `core/sinifKipi.ts`'te; görünüm kit parçalarıyla, stil `sinif.css` (önek `sk-`).
 */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import "../kitap.css";
import "../yol.css";
import "./sinif.css";
import type { Adim, KitapBolumT, Paket } from "../../../core/kitapTur.ts";
import {
  acikMi, adimKelimeleri, bolumMaddeleri, cevapVerisi, gorevMetni, kartSirasi, kelimeDe, komsular, sinifBolumleri, sonAcilan, sonAcilanYaz,
  type CevapSatiri, type SinifMadde
} from "../../../core/sinifKipi.ts";
import { kitapPaketi, adimSayfaYolu } from "../../../services/kitap.ts";
import { paketYukle, rafAdresi, ORNEK } from "../yukle.ts";
import { Kirpim } from "../Kirpim.tsx";
import { AlmancaMetin, AnaEylem, Cip, IkincilDugme, Kagit, OgretmeneSor, SesKahramani } from "../kit/index.ts";
import { BosDurumKarti, Simge } from "../../tasarim/index.ts";
import { haptic } from "../../../services/haptics.ts";
import { speak, stopSpeaking } from "../../../services/speech.ts";
import { cevrimici, ogretmeneSor } from "../yz.ts";
import { soruGirdisi } from "../../../core/kitapYardim.ts";
import { useApp } from "../../../state.ts";

type Yuk = { durum: "bekliyor" } | { durum: "hazir"; paket: Paket; ornek: boolean } | { durum: "yok" };
const KITAP_AD = { kb: "Ders kitabı", ub: "Alıştırma kitabı" } as const;

async function yukle(seviye: string, unite: number): Promise<Yuk> {
  if (seviye === ORNEK) { const y = await paketYukle(seviye, unite); return y.durum === "hazir" ? y : { durum: "yok" }; }
  if (seviye !== "A1" && seviye !== "A2") return { durum: "yok" };
  const p = await kitapPaketi(seviye, unite).catch(() => null);
  return p ? { durum: "hazir", paket: p, ornek: false } : { durum: "yok" };
}

export function SinifEkrani({ seviye, unite }: { seviye: string; unite: number }) {
  const [y, setY] = useState<Yuk>({ durum: "bekliyor" });
  const son = sonAcilan(seviye, unite);
  const [harf, setHarf] = useState<string | null>(son?.harf ?? null);
  const [acik, setAcik] = useState<string | null>(son?.id ?? null);
  useEffect(() => {
    let canli = true;
    void yukle(seviye, unite).then((x) => { if (canli) setY(x); }).catch(() => { if (canli) setY({ durum: "yok" }); });
    return () => { canli = false; };
  }, [seviye, unite]);
  const uniteAdres = seviye === ORNEK ? "#/yol" : `#/kitap/${encodeURIComponent(seviye)}/${unite}`;
  if (y.durum === "bekliyor") return <div class="ds ku sk" data-test="sinif-yukleniyor" aria-busy="true"><header class="ku-bas"><span class="skeleton ky-isk-satir" /></header></div>;
  if (y.durum === "yok") {
    return (
      <div class="ds ku ku-bos sk" data-test="sinif-bos">
        <header class="ku-bas"><a class="kt-ikon" href={uniteAdres} aria-label="Üniteye dön"><Simge ad="geri" boy={24} /></a></header>
        <div class="ku-bos-orta"><BosDurumKarti baslik="Bu ünite açılamadı" aciklama={cevrimici() ? "Paket raftan gelmedi. Raf bağlantını kontrol edip yeniden dene." : "Çevrimdışısın ve bu ünite cihazda yok. Ünite ekranından indirirsen sınıfta bağlantısız da açılır."} /></div>
      </div>
    );
  }
  const bolumler = sinifBolumleri(y.paket);
  const b = bolumler.find((x) => x.harf === harf) ?? bolumler[0];
  if (!b) return <div class="ds ku sk" data-test="sinif-bos"><header class="ku-bas"><a class="kt-ikon" href={uniteAdres} aria-label="Üniteye dön"><Simge ad="geri" boy={24} /></a></header><p>Bu ünitede kitap alıştırması yok.</p></div>;
  const madde = acik ? kartSirasi(b).find((m) => m.id === acik) : undefined;
  const ac = (m: SinifMadde) => { haptic("selection"); sonAcilanYaz(seviye, unite, b.harf, m.id); setAcik(m.id); };
  const bolumSec = (h: string) => { haptic("selection"); sonAcilanYaz(seviye, unite, h); setHarf(h); setAcik(null); };
  if (madde) return <YardimKarti key={madde.id} paket={y.paket} ornek={y.ornek} seviye={seviye} bolum={b} madde={madde} onListe={() => { sonAcilanYaz(seviye, unite, b.harf); setAcik(null); }} onAc={ac} />;
  return <Liste paket={y.paket} bolumler={bolumler} bolum={b} geri={uniteAdres} onBolum={bolumSec} onAc={ac} />;
}

function Liste({ paket, bolumler, bolum, geri, onBolum, onAc }: { paket: Paket; bolumler: KitapBolumT[]; bolum: KitapBolumT; geri: string;
  onBolum: (h: string) => void; onAc: (m: SinifMadde) => void }) {
  const m = bolumMaddeleri(bolum);
  return (
    <div class="ds ku sk" data-test="sinif-liste" data-harf={bolum.harf}>
      <header class="ku-bas"><a class="kt-ikon ku-geri" href={geri} aria-label="Üniteye dön" data-test="sinif-geri"><Simge ad="geri" boy={24} /></a>
        <span class="ku-cip">{`Sınıfta · ${paket.seviye === "A1" ? "Ders" : "Ünite"} ${paket.unite}`}</span></header>
      <nav class="sk-harfler" aria-label="Bölümler">
        {bolumler.map((x) => <Cip key={x.harf} metin={x.harf} tur={x.harf === bolum.harf ? "secili" : "notr"} onClick={() => onBolum(x.harf)} test="sinif-bolum" veri={{ "data-harf": x.harf }} />)}
      </nav>
      <section class="ku-kahraman"><h1 lang="de" data-test="sinif-baslik">{bolum.baslik_de}</h1></section>
      <p class="sk-not">Kitapta hangi alıştırmadaysan numarasına dokun.</p>
      {(["kb", "ub"] as const).map((k) => m[k].length > 0 && (
        <section key={k} class="ku-hedefler" aria-label={KITAP_AD[k]} data-test={`sinif-obek-${k}`}>
          <h2>{KITAP_AD[k]}</h2>
          <div class="sk-izgara">
            {m[k].map((x) => (
              <button key={x.id} type="button" class="kit kit-karo kelime sk-karo" data-test="sinif-numara" data-id={x.id} data-numara={x.numara} onClick={() => onAc(x)}
                aria-label={`${KITAP_AD[k]} ${x.numara}${x.sayfa ? `, sayfa ${x.sayfa}` : ""}`}>
                <span>{x.numara}</span>{x.sayfa !== undefined && <small aria-hidden="true">{`s. ${x.sayfa}`}</small>}
              </button>))}
          </div>
        </section>))}
    </div>
  );
}

/** Cevap ya da örnek satırı: numara rozeti, Almanca (cevap vurgulu), dinlenen satırda hoparlör */
function Satir({ s, i }: { s: CevapSatiri; i: number }) {
  const metin = s.parcalar.map((p) => p.t).join("");
  return (
    <li class="kit-madde cozuldu sk-satir" data-test="sinif-cevap-satiri">
      <span class="kit-madde-no" aria-hidden="true">{s.no ?? i + 1}</span>
      <AlmancaMetin metin={metin} baglam="liste" parcalar={s.parcalar.some((p) => p.kalin) ? s.parcalar.map((p) => (p.kalin ? { t: p.t, tur: "ek" as const } : { t: p.t })) : undefined} />
      {s.dinlenir && <button type="button" class="kt-ikon kt-dinle" aria-label="Dinle" data-test="sinif-satir-dinle" onClick={() => void speak(metin, "de")}><Simge ad="hoparlor" boy={22} /></button>}
    </li>
  );
}

function YardimKarti({ paket, ornek, seviye, bolum, madde, onListe, onAc }: { paket: Paket; ornek: boolean; seviye: string; bolum: KitapBolumT; madde: SinifMadde;
  onListe: () => void; onAc: (m: SinifMadde) => void }) {
  const a: Adim = madde.adim;
  const { api } = useApp();
  const kelimeler = useMemo(() => adimKelimeleri(paket, a), [paket, a]);
  const cevap = useMemo(() => cevapVerisi(a), [a]);
  const { onceki, sonraki } = komsular(bolum, a.id);
  const [cevapAcik, setCevapAcik] = useState(false);
  const [dokum, setDokum] = useState(false);
  const [sorAcik, setSorAcik] = useState(false);
  const [src, setSrc] = useState<{ sayfa: string | null; ses: string | null; hazir: boolean }>({ sayfa: null, ses: null, hazir: false });
  const [caliyor, setCaliyor] = useState(false);
  const ses = useRef<HTMLAudioElement | null>(null);
  const cevapRef = useRef<HTMLElement>(null);
  useEffect(() => {
    let canli = true;
    void Promise.all([rafAdresi(adimSayfaYolu(paket, a), ornek).catch(() => null), rafAdresi(a.medya?.ses, ornek).catch(() => null)])
      .then(([sayfa, s]) => { if (canli) setSrc({ sayfa, ses: s, hazir: true }); });
    return () => { canli = false; ses.current?.pause(); stopSpeaking(); };
  }, [a.id]);
  const dinlenir = !!a.medya?.ses || !!a.medya?.dokum_de;
  const cal = () => {
    haptic("selection");
    if (caliyor) { ses.current?.pause(); stopSpeaking(); setCaliyor(false); return; }
    if (src.ses) {
      const el = ses.current ?? (ses.current = new Audio(src.ses));
      el.onended = () => setCaliyor(false); el.onerror = () => setCaliyor(false);
      setCaliyor(true); void el.play().catch(() => setCaliyor(false));
    } else if (a.medya?.dokum_de) { setCaliyor(true); void speak(a.medya.dokum_de, "de").finally(() => setCaliyor(false)); }
  };
  const cevapDegis = () => {
    haptic("selection");
    setCevapAcik((x) => !x);
    if (!cevapAcik) requestAnimationFrame(() => cevapRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }));
  };
  const dogruDuz = cevap.tur === "yok" ? "" : cevap.satirlar.map((s) => s.parcalar.map((p) => p.t).join("")).join(" / ");
  const kitapAdi = KITAP_AD[madde.kitap];
  return (
    <div class="ds ku sk sk-kart" data-test="sinif-kart" data-id={a.id} data-numara={madde.numara} data-tur={a.govde.tur}>
      <header class="ku-bas">
        <button type="button" class="kt-ikon ku-geri" aria-label="Numara listesine dön" data-test="sinif-listeye" onClick={onListe}><Simge ad="geri" boy={24} /></button>
        <span class="ku-cip" data-test="sinif-kart-cip">{`${kitapAdi} ${madde.numara}${madde.sayfa ? `, sayfa ${madde.sayfa}` : ""}`}</span>
      </header>
      <section class="sk-gorev" aria-label="Görev">
        <p data-test="sinif-gorev">{gorevMetni(a)}</p>
        {a.yonerge_de && <p lang="de" class="sk-de" data-test="sinif-gorev-de">{a.yonerge_de}</p>}
      </section>
      {a.kutu && <div class="sk-kirpim"><Kirpim src={src.sayfa} kutu={a.kutu} sayfa={a.sayfa} etiket={a.sayfa ? `${kitapAdi}, sayfa ${a.sayfa}` : undefined} yukleniyor={!src.hazir && !ornek} /></div>}
      {kelimeler.length > 0 && (
        <section class="sk-kelimeler" aria-label="Kelimeler" data-test="sinif-kelimeler">
          {kelimeler.map((k) => <Cip key={k.id} metin={kelimeDe(k)} de ek={k.tr} test="sinif-kelime" />)}
        </section>)}
      {dinlenir && (
        <section class="sk-dinle" aria-label="Dinle" data-test="sinif-dinle">
          <SesKahramani tohum={a.id} kucuk oynuyor={caliyor} onCal={cal} />
          {a.medya?.dokum_de && <IkincilDugme kucuk metin={dokum ? "Dökümü gizle" : "Dökümü göster"} basili={dokum} test="sinif-dokum-ac" onClick={() => setDokum((d) => !d)} />}
          {dokum && a.medya?.dokum_de && <Kagit test="sinif-dokum"><p lang="de" class="kit-metin-parca">{a.medya.dokum_de}</p></Kagit>}
        </section>)}
      {cevap.tur !== "yok" && cevapAcik && (
        <section ref={cevapRef} class="sk-cevap" aria-label={cevap.tur === "anahtar" ? "Cevap" : "Hazır örnek"} data-test="sinif-cevap" data-tur={cevap.tur}>
          <h2>{cevap.tur === "anahtar" ? "Cevap" : acikMi(a) ? "Hazır örnek" : "Örnek"}</h2>
          <ol class="sk-liste">{cevap.satirlar.map((s, i) => <Satir key={i} s={s} i={i} />)}</ol>
        </section>)}
      <div class="sk-ikincil">
        <IkincilDugme kucuk simge="soru" metin="Öğretmene sor" test="sinif-sor" onClick={() => setSorAcik(true)} />
        <a class="kit kit-ikincil kucuk" href={`#/kitap/${encodeURIComponent(seviye)}/${paket.unite}/${bolum.harf}`} data-test="sinif-coz"><Simge ad="kalem" boy={16} /><span>Bu alıştırmayı uygulamada çöz</span></a>
      </div>
      <div class="ku-alt sk-alt">
        {onceki && <Cip metin={onceki.numara} simge="geri" onClick={() => onAc(onceki)} test="sinif-onceki" veri={{ "data-id": onceki.id }} />}
        {cevap.tur !== "yok"
          ? <AnaEylem metin={cevapAcik ? "Cevabı gizle" : "Cevabı göster"} test="sinif-cevap-ac" genislik={230} onClick={cevapDegis} />
          : <AnaEylem metin={sonraki ? "Sonraki numara" : "Listeye dön"} test="sinif-ileri" genislik={230} onClick={() => (sonraki ? onAc(sonraki) : onListe())} />}
        {sonraki && <Cip metin={sonraki.numara} simge="ileri" onClick={() => onAc(sonraki)} test="sinif-sonraki" veri={{ "data-id": sonraki.id }} />}
      </div>
      {sorAcik && <OgretmeneSor cevrimici={cevrimici()} onKapat={() => setSorAcik(false)} dinle={(de) => void speak(de, "de")}
        sor={(soru) => ogretmeneSor(api, soruGirdisi(a, 0, soru, dogruDuz))} />}
    </div>
  );
}
