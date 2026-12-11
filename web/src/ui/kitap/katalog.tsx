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
import { duzeltmeAdimi, oncekiYazi, type Basamak, type Cevap, type Hukum } from "../../core/kitapOyna.ts";
import type { Api } from "../../services/api.ts";
import { Kirpim } from "./Kirpim.tsx";
import { MedyaCubugu, SonucPaneli } from "./AdimKabugu.tsx";
import { AnaDugme, BilgiGovde, DersGovde, BoslukGovde, DikteGovde, EsleGovde, IsaretleGovde, KonusGovde, PartnerGovde, SecGovde, SiralaGovde, TekrarlaGovde, YazGovde, KitapGirdi } from "./govdeler.tsx";
import { BolumSonu, UniteSonu } from "./sonlar.tsx";
import { ORNEK_UNITE } from "./ornekUnite.ts";
import { ORNEK_YAZI } from "./ornekYazi.ts";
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
/** Soru soru yazma (K-13 Ek md. 1, hedef 17): üç soru, iki kalıp; örnek cevabın cümle sayısı sorudan farklı (eşleme kökle) */
const YAZ_SORU_ADIMI: Adim = { id: "ek-01-K-02", kaynak: "ek", evre: "uret", kulvar: "uretim", sure_sn: 180, yonerge_tr: "[biçim: liste] Soruları tek tek cevapla.",
  govde: { tur: "yaz", model_de: "Ich habe zwei Kinder. Mein Lieblingswort auf Deutsch ist Schmetterling. Am Wochenende koche ich gern mit meiner Familie. Ich spreche Türkisch und ein bisschen Deutsch.",
    kalip_de: ["Mein Lieblingswort ist …", "Ich mag das Wort …", "Am Wochenende …"],
    sorular_de: ["Hast du Kinder?", "Was ist dein Lieblingswort auf Deutsch?", "Was machst du gern am Wochenende?"] } };
/** "Ders: …" kartı (K-13 Ek md. 5, hedef 16): sahte ders, beş sayfa (örnek, kural + biçimler, Türkçeyle farkı, sık hata, ne zaman) */
const DERS_ADIMI: Adim = { id: "ek-01-K-03", kaynak: "ek", evre: "kesfet", kulvar: "dil", sure_sn: 60, yonerge_tr: "[biçim: kart] Ders: du mu, Sie mi?",
  govde: { tur: "bilgi", metin_tr: "„Wie heißt du?“ – „Wie heißen Sie?“ Ne fark ediyorsun?\nKural: yakınına „du“, tanımadığın yetişkine „Sie“ dersin; „Sie“ ile fiilin sonu „-en“ olur.\nBiçimler: „du kommst · Sie kommen · du wohnst · Sie wohnen“\nTürkçedeki „sen“ ve „siz“ gibi; ama Almancada „Sie“ büyük harfle yazılır.\nSık hata: „Wie heißt Sie?“ demek; „Sie“ ile fiil hep „-en“ alır.\nNe zaman: doktorda, resmî dairede, işte „Sie“; arkadaşa ve çocuğa „du“." } };
function DersOrnek({ sayfa = 0, sor = false }: { sayfa?: number; /** K-6b3: "Öğretmene sor" düğmesiyle */ sor?: boolean }) {
  const [bitti, setBitti] = useState(false);
  const [soruldu, setSoruldu] = useState(false);
  const g = DERS_ADIMI.govde as Extract<Adim["govde"], { tur: "bilgi" }>;
  if (bitti) return <p class="kt-not" data-test="ders-bitti">Ders bitti.</p>;
  if (!sor) return <DersGovde {...ortak(DERS_ADIMI)} g={g} baslangic={sayfa} onCevap={() => setBitti(true)} />;
  return <div data-test="ders-sor-ornek" data-soruldu={soruldu ? "1" : "0"} style={{ display: "contents" }}>
    <DersGovde {...ortak(DERS_ADIMI)} g={g} baslangic={sayfa} onCevap={() => setBitti(true)} onSor={() => setSoruldu(true)} /></div>;
}
/** katalogda gönderince adım kilitlenir (oynatıcıdaki gibi): e2e baştan sona yürür */
function YazSoruOrnek({ baslangic }: { baslangic?: { soru?: number; cevaplar?: string[]; metin?: string; ornekAcik?: boolean } }) {
  const [kilit, setKilit] = useState(false);
  const g = YAZ_SORU_ADIMI.govde as Extract<Adim["govde"], { tur: "yaz" }>;
  return <YazGovde {...ortak(YAZ_SORU_ADIMI)} kilit={kilit} onCevap={() => setKilit(true)} g={g} adimYonerge={yonergeMetni(YAZ_SORU_ADIMI)} api={API_YOK} kisi={{}} baslangic={baslangic} />;
}
/** K-23 (Y-kuralları y4): düzeltme adımı; önceki yazı üstte (öğrencinin metni ya da modeli "Örnek") */
const YAZ_ONCEKI_ADIMI = ORNEK_YAZI.bolumler[0]!.adimlar[1]!;
const ONCEKI_KENDI = "Am Samstag ich war im Park mit meine Freundin. Am Sonntag habe ich gekocht Suppe.";
function YazOncekiOrnek({ ornek }: { ornek: boolean }) {
  const [kilit, setKilit] = useState(false);
  const g = YAZ_ONCEKI_ADIMI.govde as Extract<Adim["govde"], { tur: "yaz" }>;
  const onceki = oncekiYazi(g, ORNEK_YAZI.bolumler[0]!.adimlar, ornek ? null : ONCEKI_KENDI);
  return <YazGovde {...ortak(YAZ_ONCEKI_ADIMI)} kilit={kilit} onCevap={() => setKilit(true)} g={g} adimYonerge={yonergeMetni(YAZ_ONCEKI_ADIMI)} api={API_YOK} kisi={{}}
    onceki={onceki} duzeltme={duzeltmeAdimi(YAZ_ONCEKI_ADIMI.yonerge_tr)} />;
}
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
      <Ornek id="kitap-ders-ornek" ad="Ders kartı: örnek sayfası" genis><div class="kt-govde kt-katalog"><DersOrnek /></div></Ornek>
      <Ornek id="kitap-ders-kural" ad="Ders kartı: kural ve biçimler" genis><div class="kt-govde kt-katalog"><DersOrnek sayfa={1} /></div></Ornek>
      <Ornek id="kitap-ders-sor" ad="Ders kartı: Öğretmene sor (K-6b3)" genis><div class="kt-govde kt-katalog"><DersOrnek sayfa={2} sor /></div></Ornek>
      <Ornek id="kitap-ders-hata" ad="Ders kartı: sık hata" genis><div class="kt-govde kt-katalog"><DersOrnek sayfa={3} /></div></Ornek>
      <Ornek id="kitap-yaz-soru-ilk" ad="Yaz: soru soru (ilk soru)" genis><div class="kt-govde kt-katalog"><YazSoruOrnek /></div></Ornek>
      <Ornek id="kitap-yaz-soru-orta" ad="Yaz: soru soru (ikinci soru, kalıp kullanıldı, örnek açık)" genis><div class="kt-govde kt-katalog">
        <YazSoruOrnek baslangic={{ soru: 1, cevaplar: ["Ja, ich habe zwei Kinder."], metin: "Mein Lieblingswort ist ", ornekAcik: true }} /></div></Ornek>
      <Ornek id="kitap-yaz-onceki-kendi" ad="Yaz: önceki yazı üstte (kendi metni, düzeltme: alan dolu)" genis><div class="kt-govde kt-katalog"><YazOncekiOrnek ornek={false} /></div></Ornek>
      <Ornek id="kitap-yaz-onceki-ornek" ad="Yaz: önceki yazı üstte (yazmamış: Örnek)" genis><div class="kt-govde kt-katalog"><YazOncekiOrnek ornek /></div></Ornek>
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
