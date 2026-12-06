/**
 * Tasarım kataloğunun (`#/tasarim`) kitap oynatıcısı bölümü (K-4): kırpım, medya çubuğu, sonuç paneli, 11 gövde, `bosluk`un
 * dört destek basamağı, bölüm sonu ve ünite sonu. Sahte ünitenin adımlarıyla; yapay zekâ yok (çevrimdışı yollar).
 */
import { yonergeMetni } from "../../core/kitapYonerge.ts";
import { KitapYolKatalogu } from "../../screens/KitapYol.tsx";
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import "./kitap.css";
import type { Adim } from "../../core/kitapTur.ts";
import type { Basamak, Cevap, Hukum } from "../../core/kitapOyna.ts";
import type { Api } from "../../services/api.ts";
import { Kirpim } from "./Kirpim.tsx";
import { MedyaCubugu, SonucPaneli } from "./AdimKabugu.tsx";
import { AnaDugme, BilgiGovde, BoslukGovde, DikteGovde, EsleGovde, IsaretleGovde, KonusGovde, PartnerGovde, SecGovde, SiralaGovde, TekrarlaGovde, YazGovde, KitapGirdi } from "./govdeler.tsx";
import { BolumSonu, UniteSonu } from "./sonlar.tsx";
import { ORNEK_UNITE } from "./ornekUnite.ts";
import { KitKatalogu } from "./kit/katalog.tsx";

type OrnekT = (p: { id: string; ad: string; children: ComponentChildren; genis?: boolean }) => preact.JSX.Element;
type BolumT = (p: { id: string; baslik: string; children: ComponentChildren }) => preact.JSX.Element;
const bos = () => {};
const API_YOK = { configured: false } as unknown as Api;
const ADIMLAR = ORNEK_UNITE.bolumler.flatMap((b) => b.adimlar);
const adimBul = (tur: Adim["govde"]["tur"]) => ADIMLAR.find((a) => a.govde.tur === tur)!;
const ortak = (a: Adim) => ({ oge: 0, tohum: a.id, kilit: false, hukum: null as Hukum | null, onCevap: (_c: Cevap) => {} });

function Govde({ a, basamak = 1, oge = 0 }: { a: Adim; basamak?: Basamak; oge?: number }) {
  const o = { ...ortak(a), oge }; const g = a.govde;
  switch (g.tur) {
    case "bilgi": return <BilgiGovde {...o} g={g} />;
    case "bosluk": return <BoslukGovde {...o} g={g} basamak={basamak} />;
    case "sec": return <SecGovde {...o} g={g} />;
    case "esle": return <EsleGovde {...o} g={g} />;
    case "sirala": return <SiralaGovde {...o} g={g} />;
    case "metinde_isaretle": return <IsaretleGovde {...o} g={g} />;
    case "dikte": return <DikteGovde {...o} g={g} />;
    case "tekrarla": return <TekrarlaGovde {...o} g={g} />;
    case "yaz": return <YazGovde {...o} g={g} adimYonerge={yonergeMetni(a)} api={API_YOK} kisi={{}} />;
    case "konus": return <KonusGovde {...o} g={g} />;
    case "partner": return <PartnerGovde {...o} g={g} api={API_YOK} kisi={{}} />;
  }
}
const TUR_AD: [Adim["govde"]["tur"], string][] = [["bilgi", "Bilgi"], ["bosluk", "Boşluk"], ["sec", "Seç"], ["esle", "Eşle"], ["sirala", "Sırala"], ["metinde_isaretle", "Metinde işaretle"],
  ["dikte", "Dikte"], ["tekrarla", "Tekrarla"], ["yaz", "Yaz"], ["konus", "Konuş"], ["partner", "Partner"]];
const BASAMAK_AD: [Basamak, string][] = [[0, "Şıktan seç"], [1, "Havuzdan yerleştir"], [2, "İlk harf ipucu"], [3, "Serbest yaz"]];

/**
 * Kitap bölümü kapalı başlar (düğmeyle ya da `?kitap` adresiyle açılır): A0 kataloğunun denetimi (`v2_tasarim.py`) sayfadaki
 * bütün mikrofonları ve geri bildirim panellerini sayar; kitap parçalarının denetimi `v2_kitap.py`'de, açık hâliyle.
 */
export function KitapKatalogu({ Ornek, Bolum }: { Ornek: OrnekT; Bolum: BolumT }) {
  const [acik, setAcik] = useState(() => typeof location !== "undefined" && new URLSearchParams(location.search).has("kitap"));
  if (!acik) return <section class="kat-bolum" data-bolum="kitap-kapali"><h2>Kitap dersi</h2>
    <button type="button" class="btn ghost" data-test="kitap-katalog-ac" onClick={() => setAcik(true)}>Kitap dersi parçalarını göster</button></section>;
  return <><KitapParcalari Ornek={Ornek} Bolum={Bolum} /><KitapYolKatalogu Ornek={Ornek} Bolum={Bolum} /></>;
}
/** Destek basamakları: her basamak ayrı cümleyle (katalogda aynı cümle dört kez görünmesin) */
const BASAMAK_ADIMI: Adim = { id: "ek-01-K-01", kaynak: "ek", evre: "alistir", kulvar: "dil", sure_sn: 60, yonerge_tr: "Boşluğa uyan kelimeyi koy.",
  govde: { tur: "bosluk", havuz: ["gehen", "hört", "kommt", "trinke"], ogeler: [
    { no: "a", once: "Wir", sonra: "heute ins Kino.", kabul: ["gehen"] }, { no: "b", once: "Er", sonra: "gern laute Musik.", kabul: ["hört"] },
    { no: "c", once: "Sie", sonra: "aus Ankara.", kabul: ["kommt"] }, { no: "d", once: "Ich", sonra: "einen Tee.", kabul: ["trinke"] }] } };
function KitapParcalari({ Ornek, Bolum }: { Ornek: OrnekT; Bolum: BolumT }) {
  return <>
    <KitKatalogu Ornek={Ornek} Bolum={Bolum} />
    <Bolum id="kitap-parca" baslik="Kitap dersi: kırpım, medya, sonuç">
      <Ornek id="kitap-kirpim" ad="Kırpım (dokununca sayfanın tamamı)" genis><Kirpim src={null} kutu={[0.06, 0.1, 0.88, 0.22]} sayfa={8} /></Ornek>
      <Ornek id="kitap-medya-ses" ad="Medya çubuğu: ses, yavaş/normal" genis><MedyaCubugu medya={{ ses: "a2/ses/ornek.mp3" }} src={{ ses: null, video: null, altyazi: null }} tts="Die Rechnung, bitte." /></Ornek>
      <Ornek id="kitap-medya-video" ad="Medya çubuğu: video (önce altyazısız)" genis><MedyaCubugu medya={{ video: "a2/video/ornek.mp4", altyazi: "a2/video/ornek.vtt" }} src={{ ses: null, video: null, altyazi: null }} /></Ornek>
      <Ornek id="kitap-sonuc-dogru" ad="Sonuç: doğru" genis><SonucPaneli h={{ dogru: true, dogrusu: "möchten", cumle: "Was möchten Sie trinken?" }} puan={10} ustUste={3} onDevam={bos} sesli={bos} /></Ornek>
      <Ornek id="kitap-sonuc-yanlis" ad="Sonuç: yanlış, Neden?" genis><SonucPaneli h={{ dogru: false, dogrusu: "hätte" }} puan={0} ustUste={0} onDevam={bos} onNeden={async () => ({ durum: "cevrimdisi" })} /></Ornek>
      <Ornek id="kitap-sonuc-cevrimdisi" ad="Sonuç: Neden? çevrimdışı" genis><SonucPaneli baslik="Olmadı; açıklama sonra gelir" h={{ dogru: false, dogrusu: "gehen" }} puan={0} ustUste={0} onDevam={bos} onNeden={async () => ({ durum: "cevrimdisi" })} nedenBaslangic={{ durum: "cevrimdisi" }} /></Ornek>
      <Ornek id="kitap-anadugme-bos" ad="Ana eylem: boş (soluk)" genis><div class="kt-alt"><AnaDugme hazir={false} onClick={bos} /></div></Ornek>
      <Ornek id="kitap-anadugme-hazir" ad="Ana eylem: hazır" genis><div class="kt-alt"><AnaDugme hazir onClick={bos} /></div></Ornek>
      <Ornek id="kitap-girdi" ad="Cevap alanı (büyük Almanca, harf şeridi)" genis><div class="kt-alt"><KitapGirdi placeholder="Cümleyi yaz" onSubmit={bos} /></div></Ornek>
      <Ornek id="kitap-sonuc-ornek" ad="Sonuç: açık uçlu (model)" genis><SonucPaneli h={{ dogru: null, dogrusu: "Ich hätte gern einen Kaffee.", not: "Şunları da kullanmayı dene: hätte gern" }} puan={0} ustUste={0} onDevam={bos} /></Ornek>
    </Bolum>
    <Bolum id="kitap-govde" baslik="Kitap dersi: 11 gövde">
      {TUR_AD.map(([t, ad]) => <Ornek key={t} id={`kitap-govde-${t}`} ad={ad} genis><div class="kt-govde kt-katalog"><Govde a={adimBul(t)} /></div></Ornek>)}
      {BASAMAK_AD.map(([b, ad]) => <Ornek key={b} id={`kitap-basamak-${b}`} ad={`Boşluk desteği: ${ad}`} genis><div class="kt-govde kt-katalog"><Govde a={BASAMAK_ADIMI} basamak={b} oge={b} /></div></Ornek>)}
    </Bolum>
    <Bolum id="kitap-son" baslik="Kitap dersi: bölüm ve ünite sonu">
      <Ornek id="kitap-bolum-sonu" ad="Bölüm sonu (alt çekmece)" genis>
        <BolumSonu baslik="Was darf es sein?" o={{ dogru: 9, toplam: 11, oran: 9 / 11, puan: 110 }} cumleler={["Was möchten Sie trinken?", "Ich hätte gern einen Tee.", "Die Rechnung, bitte.", "Ich zahle mit Karte."]} sonraki="TEST" onBitir={bos} onKapat={bos} yerinde />
      </Ornek>
      <Ornek id="kitap-unite-sonu" ad="Ünite sonu (kutlama ve sandık)" genis><UniteSonu baslik="Im Café" puan={160} onGec={bos} yerinde /></Ornek>
    </Bolum>
  </>;
}
