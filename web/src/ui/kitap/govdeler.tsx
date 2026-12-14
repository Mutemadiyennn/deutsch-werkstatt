/**
 * Kitap oynatıcısının 11 gövdesi (K-4; düzeltme 1. tur). Her gövde iki parçadır: üstte "sahne" (asıl Almanca metin,
 * 28–32 px 800, `kt-de`), altta başparmak bölgesinde `Alt` (seçenekler, taşlar, cevap alanı ve tek ana eylem). Gövde yalnız
 * etkileşimi çizer ve cevabı `onCevap` ile verir; değerlendirme (`core/kitapOyna.ts`), efekt ve titreşim (`oturum.ts`) ve
 * sonuç paneli ekranda. `kilit`: cevap verildi, gövde sonucu gösterir. Kapalı türlerde bir öğe bir ekran. Almanca `lang="de"`.
 * Ana düğme cevapsızken soluk değil, çerçeveli "boş hâl"dir ve ne beklendiğini söyler (md. 7).
 */
import type { ComponentChildren } from "preact";
import { useContext, useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Govde } from "../../core/kitapTur.ts";
import {
  alintilar, dokumAlintilari, boslukCumlesi, dikteIpucu, ekBitisik, ekCevabi, boslukHavuzu, boslukSecenekleri, diyalogMu, esleSiradaki, etiketliMi, ilkHarf, ipucuylaTamamla, karistir, kumeKullanilan, kumeTekrar, KUME_TEKRAR_NOT, ogeCevabi, secimSirasi, kelimeler, konusanAyir, mekanBul, partnerBitebilir,
  kullanilanKaliplar, yaziBaslangic, type Basamak, type Cevap, type Hukum, type OncekiYazi
} from "../../core/kitapOyna.ts";
import { norm } from "../../core/grading.ts";
import { AltCekmece, IpucuKarti, Simge } from "../tasarim/index.ts";
import { haptic } from "../../services/haptics.ts";
import { cihazSesleri, speak, speakDizi, stopSpeaking, sttAvailable } from "../../services/speech.ts";
import { partnerAtamasi } from "../../services/ayarlar.ts";
import type { Api } from "../../services/api.ts";
import type { Gorunum } from "../../core/kitapGorunum.ts";
import { girdiBaglami, numaraliParagraflar, tabloHucre, tabloSatirlari } from "../../core/kitapGorunum.ts";
import { GirdiDurum } from "./AdimKabugu.tsx";
import { BilgiKarti, BilgiMetni, CerceveGorunum, GorunumCercevesi, OgeBaglami, baglamli, konusanRolu, type BaglamSatir } from "./gorunumler.tsx";
import { Balon, KonusanSeridi, Mikrofon, SesKahramani } from "./kit/sahne.tsx";
import { BoslukCumle, BoslukYeri, Cip, IsaretKelime, Karo, Secenek, Secenekler, Yuva, type IsaretDurum, type SecenekDurum, type YuvaDurum } from "./kit/parcalar.tsx";
import { kalipKullanildi, soruOrnekleri, yazMetni } from "../../core/yazSoru.ts";
import { dersSayfalari, dersZamirleri, fiilEkleri, satirParcalari, vurguParcalari, zamirEkleri } from "../../core/dersKarti.ts";
import { AlmancaMetin } from "./kit/AlmancaMetin.tsx";
import { OncekiYaziKarti } from "./kit/kagit.tsx";
import { cumleDevami, enUzunParca, esleSagKapali, isaretSatirlari, UZUN_ISARET_METNI, UZUN_PARCA } from "../../core/kitapOyna.ts";
import { TaniMikrofonu } from "./kit/TaniMikrofonu.tsx";
import { AnaEylem } from "./kit/parcalar.tsx";
import { IzgaraKutu, type IzgaraDurum } from "./kit/baglam.tsx";
import { cumleler } from "../../core/okuma.ts";
import { BOSLUK_IMI, boslukSiralari, konusmaSiralari } from "../../core/konusmaSira.ts";
import { KonusmaBalonlari } from "./konusma.tsx";
import type { OkumaSatiri } from "../../core/konusmaSira.ts";
import { HazirNot } from "./kit/PayHalka.tsx";
import { CanliMikrofon, DuzeltmeSatiri, KalipOdulu, KayitDalgasi, PartnerBekleme, PartnerKipYazisi, PartnerRaporu, PartnerSahnesi, canliKart, canliSonrasi, canliYaz, enIyiCumle, haziraDuser, partnerKimlik, yeniKaliplar, type BeklemeHal } from "./kit/partner.tsx";
import { canliKonusma, SahteKonusma, type CanliHataTur, type CanliKip, type CanliOlaylar, type SahteSenaryo, type SesliKonusma } from "../../services/canliSes.ts";
import { IkincilDugme } from "./kit/parcalar.tsx";
import { uzunKartBol } from "../../core/yonergeDili.ts";
import { SOFT_WAIT_MS } from "../../services/ai.ts";
import { hazirKonusmaMi, kalanYuzde } from "../../services/yzPay.ts";
import { cevrimici, hazirEslesir, partnerRaporu, partnerYanit, yazGeriBildirim, yerelKalip, type Kisi, type PartnerDuzeltme, type PartnerRapor, type Satir, type YazSonuc } from "./yz.ts";

type G<T extends Govde["tur"]> = Extract<Govde, { tur: T }>;
type Ortak = { oge: number; tohum: string; kilit: boolean; hukum: Hukum | null; onCevap: (c: Cevap) => void;
  /** K-8a: kitaptaki biçim (yoksa bugünkü gövde) */ gorunum?: Gorunum | null };

/** Gövdenin altındaki başparmak bölgesi (seçenekler ve tek ana eylem); gövdeyle birlikte en alta yapışır */
export function Alt({ children, test }: { children: ComponentChildren; test?: string }) { return <div class="kt-alt kt-yapis" data-test={test}>{children}</div>; }
/** Gövdenin üst parçası: asıl Almanca metin (sahne); boş alanda dikeyde ortalanır */
/**
 * K-8a düzeltme md. 1: kendi kitap düzeni olmayan gövdenin sahnesi kitabın biçimiyle çerçevelenir (sohbet: balonlu sahne ve
 * öğrencinin boş balonu; liste: madde kartı; metin: kâğıt; kart: kural kartı; tablo: ızgara hücresi). Görünümü ekran verir
 * (`CerceveGorunum`); kendi düzenini çizen gövde `kendi` ile çerçeveyi atlar. Resimli görünümün kahramanı kabuktaki kırpımdır.
 */
export function Sahne({ children, test, kendi = false }: { children: ComponentChildren; test?: string; kendi?: boolean }) {
  const g = useContext(CerceveGorunum);
  // içi boş sahne (ör. kalıpsız yazma adımı) çerçeve çizmez: boş kutu, boş bant yok (K-13 Ek md. 3; A2 ünite 1 tablo + yaz)
  return <div class="kt-govde-sahne" data-test={test}>{!kendi && g && g !== "resimli" && !bosCocuk(children) ? <GorunumCercevesi gorunum={g}>{children}</GorunumCercevesi> : children}</div>;
}
/** çocukların hepsi boş mu (false, null, undefined, boş metin; iç içe diziler) */
export function bosCocuk(c: ComponentChildren): boolean {
  return Array.isArray(c) ? c.every((x) => bosCocuk(x as ComponentChildren)) : c === null || c === undefined || c === false || c === true || c === "";
}

/**
 * Tek ana eylem. Hazır değilken soluk ve aynı yazıyla ("Kontrol et"; HEDEF "Ana eylem", K-8a inceleme md. 7: boş düğme
 * yönergeyi yinelemez); hazırken dolu birincil düğme.
 */
export function AnaDugme({ hazir, onClick, metin = "Kontrol et", test = "kontrol" }: { hazir: boolean; onClick: () => void; metin?: string; test?: string }) {
  return <button type="button" class={`btn primary kt-birincil${hazir ? "" : " bos"}`} data-test={test} data-hazir={hazir ? "1" : "0"} disabled={!hazir}
    onClick={() => { if (hazir) onClick(); }}>{metin}</button>;
}
const Kontrol = (p: { hazir: boolean; onClick: () => void; metin?: string }) => <Alt><AnaDugme {...p} /></Alt>;

/** Küçük dinle düğmesi (44 px dokunma alanı); ses yalnız dokunuşla */
const Dinle = ({ de, etiket = "Dinle" }: { de: string; etiket?: string }) =>
  <button type="button" class="kt-ikon kt-dinle" aria-label={etiket} data-test="dinle" onClick={() => void speak(de.replace(/\s*…\s*$/, ""), "de")}><Simge ad="hoparlor" boy={24} /></button>;

const UML = ["ä", "ö", "ü", "ß"];
/**
 * Kitap cevap alanı: büyük Almanca yazı (28 px), Almanca harf şeridi, tek ana eylem (boş hâlli). `cok`: çok satırlı.
 * `data-test` adları eski cevap alanıyla aynı (`answer`, `submit`).
 */
export function KitapGirdi({ placeholder, onSubmit, submit = "Kontrol et", disabled = false, cok = false, deger, onDeger, alanRef, satir }: {
  placeholder: string; onSubmit: (s: string) => void; submit?: string; disabled?: boolean; cok?: boolean;
  /** denetimli kullanım (yaz) */ deger?: string; onDeger?: (s: string) => void; alanRef?: { current: HTMLTextAreaElement | HTMLInputElement | null };
  /** çok satırlı alanın satır sayısı (K-23: düzeltme adımında öğrencinin metni sığsın) */ satir?: number;
}) {
  const [ic, setIc] = useState("");
  const v = deger ?? ic;
  const yaz = (s: string) => { if (onDeger) onDeger(s); else setIc(s); };
  const ref = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const ins = (ch: string) => {
    const el = ref.current; if (!el) return;
    const a = el.selectionStart ?? v.length, b = el.selectionEnd ?? v.length;
    yaz(v.slice(0, a) + ch + v.slice(b));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + 1, a + 1); });
    haptic("selection");
  };
  // gönderilen metin alandan silinir (sohbette sıradaki söz için; denetimli kullanımda çağıran karar verir)
  const gonder = () => { if (v.trim() && !disabled) { onSubmit(v.trim()); if (!onDeger) setIc(""); } };
  const sinif = `kt-girdi buyuk${cok ? " cok" : ""}`;
  const giris = (e: Event) => yaz((e.target as HTMLInputElement).value);
  return (
    <form class="kt-girdi-form" onSubmit={(e) => { e.preventDefault(); gonder(); }}>
      {cok
        ? <textarea class={sinif} lang="de" rows={satir ?? 3} value={v} placeholder={placeholder} disabled={disabled} aria-label="Almanca metnin" data-test="yaz-alan"
            autoCorrect="off" autoCapitalize="sentences" spellcheck={false} onInput={giris} ref={(el) => { ref.current = el; if (alanRef) alanRef.current = el; }} />
        : <input class={sinif} lang="de" value={v} placeholder={placeholder} disabled={disabled} aria-label="Almanca cevabın" data-test="answer" inputMode="text" enterKeyHint="send"
            autoComplete="off" autoCorrect="off" autoCapitalize="off" spellcheck={false} onInput={giris} ref={(el) => { ref.current = el; if (alanRef) alanRef.current = el; }} />}
      <div class="kt-harfler" role="group" aria-label="Almanca harfler">
        {UML.map((c) => <button type="button" key={c} tabIndex={-1} lang="de" onPointerDown={(e) => e.preventDefault()} onClick={() => ins(c)} aria-label={`${c} harfi ekle`}>{c}</button>)}
      </div>
      <button type="submit" class={`btn primary kt-birincil${v.trim() && !disabled ? "" : " bos"}`} data-test={cok ? "kontrol" : "submit"} data-hazir={v.trim() && !disabled ? "1" : "0"} disabled={!v.trim() || disabled}>
        {submit}</button>
    </form>
  );
}

/* 1. bilgi: Türkçe açıklama kartı; içindeki Almanca alıntılar büyük satır olarak (dinlenebilir) */
/** satır içi Almanca („…“) kalın ve `lang="de"`; tek başına ek („-en“) hedef 16 gibi vurgulu; kalan Türkçe */
function DersSatiri({ metin }: { metin: string }) {
  return <>{satirParcalari(metin).map((p, i) => (p.de ? <b key={i} lang="de" class={`kt-ders-de${/^-\p{L}{1,4}$/u.test(p.t) ? " kit-vurgu-ek" : ""}`}>{p.t}</b> : <span key={i}>{p.t}</span>))}</>;
}

/**
 * "Ders: …" kartı (K-13 Ek md. 5, hedef 16): açıklama sayfa sayfa, her sayfa bir fikir. Üstte sayfa çizgileri; örnek sayfasında kitabın
 * cümleleri büyük ve dinlenir; kural sayfası altın çerçeveli, biçimler dokunulur ve dinlenir karolar; altta "Sırada: …" ve tek ana eylem.
 */
export function DersGovde({ g, kilit, onCevap, baslangic = 0, onSor }: Ortak & { g: G<"bilgi">; /** katalog ve tabaka */ baslangic?: number;
  /** K-6b3 md. 3: "Ders:" kartında "Öğretmene sor" (ikincil; ana eylem tek kalır) */ onSor?: () => void }) {
  const sayfalar = useMemo(() => dersSayfalari(g.metin_tr ?? ""), [g]);
  // hedef 16 vurguları: dersin bütün biçimlerinden fiil ekleri ve zamirler (örnekte ek ve zamir, karoda ek)
  const vurgu = useMemo(() => { const b = sayfalar.flatMap((x) => x.bicimler); return { ek: fiilEkleri(b), zamir: dersZamirleri(b), zamirEk: zamirEkleri(b) }; }, [sayfalar]);
  const [i, setI] = useState(Math.min(baslangic, Math.max(0, sayfalar.length - 1)));
  const s = sayfalar[i];
  const son = i >= sayfalar.length - 1;
  const sonraki = sayfalar[i + 1];
  return <>
    <Sahne test="bilgi-metin" kendi>
      {/* kitabın kart biçimi: ders kartı kart görünümünün kendisidir (gerçek paket yürüyüşünün görünüm sayımı) */}
      <div data-test="gorunum-kart"><div class="kt-ders" data-test="ders" data-sayfa={i} data-toplam={sayfalar.length}>
        {sayfalar.length > 1 && <div class="kt-ders-sayfalar" role="img" aria-label={`Sayfa ${i + 1} / ${sayfalar.length}`}>
          {sayfalar.map((_, j) => <i key={j} class={j <= i ? "dolu" : ""} />)}</div>}
        {s && <div class="kt-ders-sayfa" key={i} data-tur={s.tur} data-test="ders-sayfa">
          {s.tur === "ornek" ? <>
            {s.ornekler.map((o) => <div key={o} class="kt-ders-ornek" data-test="ders-ornek"><div class="grow"><AlmancaMetin metin={o} baglam="balon" parcalar={vurguParcalari(o, vurgu.ek, vurgu.zamir, vurgu.zamirEk)} /></div><Dinle de={o} /></div>)}
            {s.metin && <p class="kt-ders-soru"><DersSatiri metin={s.metin} /></p>}
          </> : <div class={`kt-ders-kart ${s.tur}`} data-test="ders-kart">
            <p class="kt-ders-etiket">{s.tur === "kural" && <Simge ad="ampul" boy={20} />}{s.tur === "hata" && <Simge ad="yardim" boy={20} />}{s.baslik}</p>
            {s.metin && <p class="kt-ders-metin"><DersSatiri metin={s.metin} /></p>}
            {s.bicimler.length > 0 && <div class="kt-ders-bicimler">{s.bicimler.map((b) =>
              <button type="button" key={b} class="kt-ders-bicim" lang="de" data-test="ders-bicim" aria-label={`${b} — dinle`} onClick={() => void speak(b.replace(/\s*…\s*$/u, ""), "de")}>
                {vurguParcalari(b, vurgu.ek).map((p, j) => (p.tur ? <span key={j} class="kit-vurgu-ek" data-vurgu="ek">{p.t}</span> : p.t))}</button>)}</div>}
          </div>}
        </div>}
      </div></div>
    </Sahne>
    {!kilit && <Alt>
      {!onSor && sonraki && <p class="kt-ders-sirada" data-test="ders-sirada">Sırada: {sonraki.baslik}</p>}
      {onSor && <div class="kt-satir">
        {sonraki ? <p class="kt-ders-sirada grow" data-test="ders-sirada">Sırada: {sonraki.baslik}</p> : <span class="grow" />}
        <IkincilDugme kucuk metin="Öğretmene sor" simge="soru" test="ogretmene-sor" onClick={onSor} />
      </div>}
      <AnaDugme hazir test={son ? "kontrol" : "ders-devam"} metin={son ? "Anladım" : "Devam"} onClick={() => { if (son) onCevap({ tur: "bilgi" }); else { setI(i + 1); haptic("selection"); } }} />
    </Alt>}
  </>;
}

export function BilgiGovde({ g, kilit, onCevap, gorunum, ders = null, onSor, dokum = null }: Ortak & { g: G<"bilgi">; /** yönerge "Ders:" ile başlıyorsa (K-13 Ek md. 5) */ ders?: string | null;
  /** K-6b3: ders kartında "Öğretmene sor" */ onSor?: () => void;
  /** K-106 md. 3: adımın dökümü; varsa yalnız dökümde geçen alıntı Almanca satır olur */ dokum?: string | null }) {
  const al = dokumAlintilari(alintilar(g.metin_tr), dokum);
  const girdi = useContext(GirdiDurum);
  const [ozetAcik, setOzetAcik] = useState(false);
  const [devamAcik, setDevamAcik] = useState(false);
  // K-8a md. 5: girdi adımında Türkçe kapalı; ses bitmeden düğme yok, bitince "Özeti göster", açınca adım boyunca açık kalır
  if (girdi.kapali && !ozetAcik) {
    const baglam = girdiBaglami(g.metin_tr);
    return <>
      <Sahne test="bilgi-metin">
        {al.map((x) => <div key={x} class="kt-satir"><p class="kt-de grow" lang="de">{x}</p><Dinle de={x} /></div>)}
        <div class="kt-ozet-kapali" data-test="ozet-kapali">
          <Simge ad={girdi.dinlendi ? "kitap" : "hoparlor"} boy={22} />
          <div class="grow">
            {baglam && <p class="kt-ozet-baglam" data-test="ozet-baglam">{baglam}</p>}
            {girdi.dinlendi
              ? <button type="button" class="kt-dugme kt-ozet-goster" data-test="ozet-goster" onClick={() => setOzetAcik(true)}>Özeti göster</button>
              : <p class="kt-not" data-test="ozet-bekle">Türkçe özet · dinleyince açılır</p>}
          </div>
        </div>
      </Sahne>
      {!kilit && <Kontrol hazir onClick={() => onCevap({ tur: "bilgi" })} metin="Anladım" />}
    </>;
  }
  if (ders !== null && dersSayfalari(g.metin_tr ?? "").length > 0) return <DersGovde g={g} kilit={kilit} onCevap={onCevap} oge={0} tohum="" hukum={null} onSor={onSor} />;
  // K-41a md. 5: 450 harfi aşan kartta ilk iki paragraf; kalanı "Devamını göster" ile (Almanca örnekler hep görünen kısımda)
  const bol = uzunKartBol(g.metin_tr);
  const kisa = !!bol.kalan && !devamAcik;
  const metin = kisa ? [bol.gorunen, bol.ornek.map((a) => `„${a}“`).join(" ")].filter(Boolean).join("\n") : g.metin_tr;
  const devamDugmesi = kisa && <IkincilDugme kucuk metin="Devamını göster" simge="kitap" test="kart-devam" onClick={() => setDevamAcik(true)} />;
  if (gorunum === "kart" || gorunum === "metin") return <>
    {/* K-108 md. 2: metni olmayan bilgi adımında boş kâğıt çizilmez (yönerge ve "Anladım" kalır) */}
    <Sahne test="bilgi-metin" kendi>{!(metin ?? "").trim() ? null : gorunum === "kart" ? <BilgiKarti metin={metin} dinle={(a) => <Dinle de={a} />} /> : <BilgiMetni metin={metin} dinle={(a) => <Dinle de={a} />} />}{devamDugmesi}</Sahne>
    {!kilit && <Kontrol hazir onClick={() => onCevap({ tur: "bilgi" })} metin="Anladım" />}
  </>;
  return <>
    <Sahne test="bilgi-metin">
      {al.map((a) => <div key={a} class="kt-satir"><p class="kt-de grow" lang="de">{a}</p><Dinle de={a} /></div>)}
      {g.metin_tr && <div class="kt-kart" data-test="bilgi-kart">{numaraliParagraflar(kisa ? bol.gorunen : g.metin_tr).map((p, i) => <p key={i}>{p}</p>)}</div>}
      {devamDugmesi}
    </Sahne>
    {!kilit && <Kontrol hazir onClick={() => onCevap({ tur: "bilgi" })} metin="Anladım" />}
  </>;
}

const kisaMi = (xs: readonly string[]) => xs.length >= 2 && xs.length <= 6 && xs.every((s) => s.length <= 14);

/* 2. bosluk: dört destek basamağı; diyalogda sohbet balonları */
/** K-106 md. 7: konuşma balonları bağlamsız adımda, sohbette ve listede (tablo ve düz metin kendi biçiminde kalır; diyalog zaten balonda) */
const konusmaYeri = (baglam: string | null, diyalog: boolean) => !diyalog && (baglam === null || baglam === "sohbet" || baglam === "liste");
const konusmaVar = (r: ReturnType<typeof konusmaSiralari>) => (r.siralar.length > 1 ? r : null);
/** sıranın metni: boşluk imi varsa iki yanı ile kutu, yoksa düz metin */
const imliParca = (m: string, kutu: (sol: string, sag: string) => ComponentChildren): ComponentChildren => {
  const i = m.indexOf(BOSLUK_IMI);
  return i < 0 ? m : kutu(m.slice(0, i).trimEnd(), m.slice(i + BOSLUK_IMI.length).trimStart());
};
export function BoslukGovde({ g, oge, tohum, kilit, hukum, onCevap: cevapVer, basamak, gorunum = null, kumeCevap = {} }: Ortak & { g: G<"bosluk">; basamak: Basamak;
  /** K-46a md. 3: sıra bağımsız kümede doğru verilmiş cevaplar (öğe sırası → biçim) */ kumeCevap?: Readonly<Record<number, string>> }) {
  const o = g.ogeler[oge]!;
  const kullanilan = kumeKullanilan(g, oge, kumeCevap);
  const [secili, setSecili] = useState<string | null>(null);
  // kümede aynı cevap ikinci kez: yanlış sayılmaz, öğe açık kalır, tek satır söylenir
  const [tekrar, setTekrar] = useState(false);
  const onCevap = (c: Cevap) => {
    if (c.tur === "bosluk" && kumeTekrar(g, oge, c.metin, kullanilan)) { haptic("selection"); setSecili(null); setTekrar(true); return; }
    setTekrar(false); cevapVer(c);
  };
  // K-8a: kitap biçimi bağlam ister (sohbet her zaman; liste, tablo, metin birden çok maddede)
  const baglam = baglamli(gorunum) && (gorunum === "sohbet" || g.ogeler.length > 1) ? gorunum : null;
  const diyalog = !baglam && diyalogMu(g);
  // K-101 md. 2: "Etiket:" yalnız sohbette konuşandır; tablo, liste, metin ve tek cümlede boşluğun önünde kalır
  const sohbet = baglam === "sohbet" || diyalog;
  // K-74 md. 1: tablo satırları birlikte ayrışır (kitabın "A:" / "B:" sütun başlığı korunur, başlıksız satır sütununu sürdürür)
  const tablo = useMemo(() => (baglam === "tablo" ? tabloSatirlari(g.ogeler.map((x) => x.once), (t) => tabloHucre(konusanAyir(t, false).metin)) : null), [g, baglam]);
  const ayir = (x: { once?: string }) => {
    const t = tablo?.[g.ogeler.indexOf(x as G<"bosluk">["ogeler"][number])];
    if (t) return { kim: null, bas: t.bas, metin: t.hucre };
    const k = konusanAyir(x.once, sohbet); return { kim: k.kim, bas: "", metin: k.metin };
  };
  const { kim, metin: once } = ayir(o);
  const rol = useMemo(() => konusanRolu(g.ogeler.map((x) => konusanAyir(x.once).kim)), [g]);
  const devam = useMemo(() => cumleDevami(g.ogeler.map((x) => x.once)), [g]);
  const satirlar: BaglamSatir[] = baglam ? g.ogeler.map((x, i) => { const a = ayir(x); return { no: x.no, kim: a.kim, bas: a.bas, devam: devam[i], de: boslukCumlesi({ once: a.metin, sonra: x.sonra, bitisik: x.bitisik, kabul: x.kabul }, ogeCevabi(g, g.ogeler.indexOf(x), kumeCevap)), bos: ekBitisik({ once: a.metin, kabul: x.kabul, bitisik: x.bitisik }) ? boslukCumlesi({ once: a.metin, sonra: x.sonra, bitisik: x.bitisik, kabul: x.kabul }, "…") : `${a.metin} … ${x.sonra ?? ""}`.trim() }; }) : [];
  const secenek = useMemo(() => (basamak === 0 ? boslukSecenekleri(g, oge, `${tohum}:${oge}`, kullanilan) : null), [g, oge, basamak, tohum, kullanilan.join("|")]);
  const havuz = useMemo(() => (basamak === 1 ? boslukHavuzu(g, tohum, kullanilan) : null), [g, basamak, tohum, kullanilan.join("\u0001")]);
  // K-119 B1–B2: ek maddesinde (fiil tablosu "du wohn" + "st") kutu köke yapışır; tam kelime yazıldıysa kök yinelenmez
  const ekli = { once, kabul: o.kabul, bitisik: o.bitisik }, bitisik = ekBitisik(ekli);
  const dolu0 = kilit ? (hukum?.dogru ? hukum.dogrusu : secili ?? "…") : secili;
  const dolu = dolu0 ? ekCevabi(ekli, dolu0) : dolu0;
  // K-101 md. 3: bağlamsız çok maddeli adımda (resimli, düz) öğenin kitaptaki numarası boş kutunun içinde: hangi resmin sırası belli olsun.
  // Cümlenin önüne yazılınca satırı uzatıyordu (gerçek turda resimli adımda gövde iç kaydırmaya düştü); kutunun içi genişliği değiştirmez.
  const numara = !baglam && !diyalog && g.ogeler.length > 1 && o.no ? o.no : undefined;
  const bosluk = <BoslukYeri metin={dolu} durum={kilit ? (hukum?.dogru ? "dogru" : "yanlis") : dolu ? "secili" : "bos"} bitisik={bitisik} no={numara} />;
  // K-106 md. 7: maddenin konuşması (cümle sonundan sonra „ – “) sıra sıra balonda; boşluk kendi sırasının içinde
  const konusma = konusmaYeri(baglam, diyalog) && !bitisik ? konusmaVar(boslukSiralari(once, o.sonra)) : null;
  const uz = enUzunParca(once, o.sonra);
  const cumle = konusma
    ? <div class="kit-konusma-kap" lang="de" data-test="cumle"><KonusmaBalonlari etiket={konusma.etiket} siralar={konusma.siralar} parca={(m) => imliParca(m, (sol, sag) =>
        <BoslukCumle once={sol} sonra={sag}>{bosluk}</BoslukCumle>)} /></div>
    : uz >= UZUN_PARCA
      // K-114 md. 5: uzun sözcük („Vorstellungsgespräch.“) satıra sığmıyorsa harf ortasından bölünmez; punto satır genişliğine göre küçülür
      ? <p class="kt-de kit-bc-uzun" lang="de" data-test="cumle" style={{ "--uz": uz }}><span class="kit-bc-ic"><BoslukCumle once={once} sonra={o.sonra ?? ""} bitisik={bitisik}>{bosluk}</BoslukCumle></span></p>
      : <p class="kt-de" lang="de" data-test="cumle"><BoslukCumle once={once} sonra={o.sonra ?? ""} bitisik={bitisik}>{bosluk}</BoslukCumle></p>;
  // sohbet görünümünde konuşmalı madde kendi sahnesidir (balon içinde balon olmaz); listede madde satırının içinde kalır
  const tekBasina = !!konusma && baglam !== "liste";
  return <>
    <Sahne kendi={!!baglam || tekBasina}>
      {baglam && !tekBasina ? <OgeBaglami gorunum={baglam} satirlar={satirlar} simdiki={oge} kilit={kilit}>{cumle}</OgeBaglami>
      : tekBasina ? cumle
      : diyalog
        ? <div class="kt-sohbet" data-test="sohbet">
            {g.ogeler.slice(Math.max(0, oge - 2), oge).map((x) => { const k = konusanAyir(x.once); return <Balon key={x.no} test="balon" kim={k.kim} rol={rol(k.kim)} ad={k.kim ?? undefined} adGoster kucuk de={boslukCumlesi({ once: k.metin, sonra: x.sonra, bitisik: x.bitisik, kabul: x.kabul }, ogeCevabi(g, g.ogeler.indexOf(x), kumeCevap))} />; })}
            <div class="kt-son"><Balon test="balon" hal="aktif" kim={kim} rol={rol(kim)} ad={kim ?? undefined} adGoster>{cumle}</Balon></div>
          </div>
        : cumle}
      {!kilit && basamak === 2 && <p class="kt-ipucu" lang="de" data-test="basamak-ipucu" aria-label="İlk harf ipucu">{ilkHarf((o.kabul.find((k) => !kullanilan.includes(k)) ?? o.kabul[0])!)}</p>}
      {!kilit && tekrar && <p class="kt-not" role="status" data-test="kume-tekrar">{KUME_TEKRAR_NOT}</p>}
    </Sahne>
    {!kilit && basamak === 0 && secenek && <Alt><Secenekler izgara={kisaMi(secenek)} test="basamak-sec">
      {secenek.map((s) => <Secenek key={s} metin={s} veri={{ "data-secenek": s }} onClick={() => { setSecili(s); onCevap({ tur: "bosluk", metin: s }); }} />)}</Secenekler></Alt>}
    {!kilit && basamak === 1 && havuz && <Alt>
      <div class="kt-taslar kit-karo-dizi" lang="de" data-test="basamak-yerlestir">{havuz.map((s) => <Karo key={s} metin={s} kelime kanca="kt-tas" durum={secili === s ? "secili" : "normal"} veri={{ "data-tas": s }}
        onClick={() => { haptic("selection"); setSecili(s); }} />)}</div>
      <AnaDugme hazir={!!secili} onClick={() => onCevap({ tur: "bosluk", metin: secili! })} />
    </Alt>}
    {!kilit && basamak >= 2 && <Alt test={basamak === 3 ? "basamak-serbest" : undefined}>
      <KitapGirdi placeholder="Boşluğa gelen kelime" onSubmit={(s) => { const t = basamak === 2 ? ipucuylaTamamla(o.kabul, s) : s; setSecili(t); onCevap({ tur: "bosluk", metin: t }); }} />
    </Alt>}
  </>;
}

/* 3. sec */
/** K-74 md. 5: seçimde sorunun yeri: bağlamda (tablo, sohbet) satırın içinde; değilse seçeneklerle aynı blokta, hep üstlerinde */
export const soruYeri = (baglam: boolean, soru: boolean): "baglam" | "secenek-ustu" | null => (baglam ? "baglam" : soru ? "secenek-ustu" : null);
/** K-119 A4: ızgaranın biten satırlarında öğrencinin son seçimi (gövde her satırda yeniden kurulur; adımın verisine bağlı) */
const izgaraSecim = new WeakMap<object, Map<number, number[]>>();
export function SecGovde({ g, oge, tohum, kilit, hukum, onCevap: onCevap0, gorunum = null, soru: yonerge }: Ortak & { g: G<"sec">;
  /** K-119 A2: adımın Türkçe yönergesinin tamamı ("kim söylüyor" ızgarasının üstünde, kesilmeden) */ soru?: string }) {
  const o = g.ogeler[oge]!;
  const [sec, setSec] = useState<number[]>([]);
  const sira = useMemo(() => secimSirasi(o.secenekler, `${tohum}:${oge}`), [o, tohum, oge]);
  const soru = o.soru_de?.split(/_{2,}/);
  const soruBosluk = () => <BoslukYeri test="soru-bosluk" metin={kilit ? o.secenekler[o.dogru[0]!] : null} durum={kilit ? "dogru" : "bos"} />;
  const soruP = soru && <p class="kt-de" lang="de" data-test="cumle">{soru.map((p, i) => <>{i > 0 && soruBosluk()}{p}</>)}</p>;
  // K-8a: soru metni olan çok maddeli seçimde kitap biçimi; tabloda ortak seçenekler sütun başlığı olur ("kim neyi söylüyor?")
  // soru metni olmayan çok maddeli seçim liste görünümünde madde kartı olur (o anki madde numarasıyla; düzeltme md. 1)
  const baglam = baglamli(gorunum) && g.ogeler.length > 1 && (g.ogeler.every((x) => x.soru_de) || gorunum === "liste") ? gorunum : null;
  // K-106 md. 7: sorunun konuşması sıra sıra balonda (ızgara ve tablo değişmez)
  const konusma = o.soru_de && konusmaYeri(baglam, false) ? konusmaVar(konusmaSiralari(o.soru_de.replace(/_{2,}/, BOSLUK_IMI))) : null;
  const konusmaP = konusma && <div class="kit-konusma-kap" lang="de" data-test="cumle"><KonusmaBalonlari etiket={konusma.etiket} siralar={konusma.siralar}
    parca={(m) => imliParca(m, (sol, sag) => <>{sol}{sol && " "}{soruBosluk()}{sag && !/^[.,!?;:]/u.test(sag) ? " " : ""}{sag}</>)} /></div>;
  const ortakSutun = baglam === "tablo" && o.secenekler.length <= 4 && g.ogeler.every((x) => x.secenekler.join("|") === o.secenekler.join("|")) ? o.secenekler : undefined;
  // K-119 A: ortak sütunlu tablo kitabın ızgarasıdır: kutuya dokunulur, alttaki seçenek düğmeleri çizilmez. Tablonun bir satırında
  // birden çok doğru varsa her satır çoklu seçimdir (kutu sayısı cevabın kaç kişi olduğunu ele vermesin)
  const izgara = !!ortakSutun;
  const coklu = izgara ? g.ogeler.some((x) => x.dogru.length > 1) : o.dogru.length > 1;
  const onCevap = (c: Cevap) => {
    if (izgara && c.tur === "sec") { const m = izgaraSecim.get(g) ?? new Map<number, number[]>(); m.set(oge, c.secilen); izgaraSecim.set(g, m); }
    onCevap0(c);
  };
  const kutu = (i: number, k: number) => {
    const x = g.ogeler[i]!; const etiket = `${x.soru_de ?? x.no}: ${x.secenekler[k] ?? ""}`;
    if (i !== oge) {
      const s = i < oge ? izgaraSecim.get(g)?.get(i) ?? [] : [];
      return <IzgaraKutu etkin={false} etiket={etiket} durum={i < oge && x.dogru.includes(k) ? "dogru" : s.includes(k) ? "yanlis" : "bos"} />;
    }
    // etkin satır: kontrolden sonra seçilen doğrular yeşil, yanlış seçilen kırmızı; seçilmemiş doğru yalnız cevap doğruysa (K-100: ilk yanlışta ele verilmez)
    const durum: IzgaraDurum = kilit ? (sec.includes(k) ? (o.dogru.includes(k) ? "dogru" : "yanlis") : hukum?.dogru === true && o.dogru.includes(k) ? "dogru" : "bos") : sec.includes(k) ? "secili" : "bos";
    return <IzgaraKutu etkin={!kilit} etiket={etiket} durum={durum} veri={{ "data-secenek": k }} onClick={() => {
      haptic("selection");
      if (coklu) setSec((y) => (y.includes(k) ? y.filter((z) => z !== k) : [...y, k]));
      else { setSec([k]); onCevap({ tur: "sec", secilen: [k] }); }
    }} />;
  };
  const satirlar: BaglamSatir[] = baglam ? g.ogeler.map((x) => {
    const k = konusanAyir(x.soru_de); const cevap = x.dogru.map((d) => x.secenekler[d]).join(", ");
    const de = /_{2,}/.test(k.metin) ? k.metin.replace(/_{2,}/, cevap) : `${k.metin} ${cevap}`;
    return { no: x.no, kim: k.kim, bas: ortakSutun ? k.metin : tabloHucre(k.metin).bas, de: ortakSutun ? cevap : de, bos: k.metin.replace(/_{2,}/, "…"), sutun: x.dogru };
  }) : [];
  return <>
    {izgara ? <Sahne kendi>{yonerge && <p class="kit-izgara-soru" data-test="izgara-soru">{yonerge}</p>}
      <OgeBaglami gorunum="tablo" satirlar={satirlar} simdiki={oge} kilit={kilit} sutunlar={ortakSutun} izgara={kutu}>{null}</OgeBaglami></Sahne>
      : konusmaP && baglam !== "liste" ? <Sahne kendi>{konusmaP}</Sahne>
      : baglam ? <Sahne kendi><OgeBaglami gorunum={baglam} satirlar={satirlar} simdiki={oge} kilit={kilit} sutunlar={ortakSutun}>{konusmaP ?? soruP ?? <p class="kt-de orta" data-test="madde-sec">{o.no}</p>}</OgeBaglami></Sahne>
      : soruYeri(!!baglam, !!soru) === "secenek-ustu" ? null : gorunum && gorunum !== "resimli" && <Sahne><p class="kt-de orta" data-test="madde-sec">{o.no}</p></Sahne>}
    {izgara ? (coklu && !kilit && <Alt><AnaDugme hazir={sec.length > 0} onClick={() => onCevap({ tur: "sec", secilen: sec })} /></Alt>) : <Alt>
      {/* K-74 md. 5: soru seçeneklerle tek blokta (yapışkan seçenek bloğu uzun listede soruyu örtüyordu); başlık hep seçeneklerin üstünde */}
      {!konusmaP && soruYeri(!!baglam, !!soru) === "secenek-ustu" && <div class="kt-soru-bas" data-test="soru-basligi">{soruP}</div>}
      <Secenekler izgara={kisaMi(o.secenekler)} buyuk={!soru}>
        {sira.map((i) => {
          const durum: SecenekDurum = kilit ? (o.dogru.includes(i) ? "dogru" : sec.includes(i) ? "yanlis" : "normal") : sec.includes(i) ? "secili" : "normal";
          return <Secenek key={i} metin={o.secenekler[i]!} durum={durum} basili={coklu ? sec.includes(i) : undefined} kapali={kilit} veri={{ "data-secenek": i }}
            onClick={() => { if (coklu) { haptic("selection"); setSec((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i])); } else { setSec([i]); onCevap({ tur: "sec", secilen: [i] }); } }} />;
        })}
      </Secenekler>
      {coklu && !kilit && <AnaDugme hazir={sec.length > 0} onClick={() => onCevap({ tur: "sec", secilen: sec })} />}
    </Alt>}
  </>;
}

/* 4. esle: kitabın sol sütunu sırayla; o anki Almanca kelime büyük, karşılıkları altta (dokun-seç) */
/** K-74 md. 6: sol taraf uzun metin mi (cümle, konuşma satırı): o zaman tam genişlik liste */
export const esleUzunMu = (sol: readonly string[]) => sol.some((s) => s.length > 24);
/** K-128: sağ öğelerden biri 25 harften uzunsa (tam cevap cümlesi) sağ küme tek sütundur; iki sütunda yazı karttan taşıyordu.
 *  Ayraç içindeki açıklama sayılmaz ("yan giderler (ısınma, su)" kısa karşılıktır; sekiz kısa kart iki sütunda kalır) */
export const esleSagUzunMu = (sag: readonly string[]) => sag.some((s) => s.replace(/\s*\([^()]*\)/gu, "").trim().length > 25);
const TR_IZ = /[çğışİĞŞÇ]|(?<![\p{L}])(?:ve|bir|bu|için|değil|evet|hayır|ile|gibi|ama|çok|yok|nasıl|neden|hangi|lütfen|merhaba|nerede)(?![\p{L}])/iu;
const DE_IZ = /[äßÄ]|(?<![\p{L}'’\-…])(?:ich|du|er|es|wir|ihr|sie|ist|bin|sind|hat|habe|der|die|das|den|dem|ein|eine|nicht|kein|und|oder|mit|zu|auf|im|am|mein|wie|wo|was|für|von|aus|bei|nach|ja|nein|gern|kann|bitte|danke)(?![\p{L}])/iu;
/** K-128: sağ kartın dili. Türkçe işareti (harf ya da sık sözcük) önce gelir: varsa `tr`; yoksa Almanca işareti (ä, ß ya da sık sözcük) varsa `de`.
 *  ö ve ü işaret sayılmaz: iki dilde de var ("lütfen", "güzel", "süt" Türkçedir); kesme ya da tireden sonraki ek ("-den", "…'den") Almanca sözcük değildir. Hiçbiri yoksa adımın öteki kartlarına bakılır
 *  (çoğu Almancaysa `de`), o da yoksa `tr` (eşleştirmenin karşılıkları çoğunlukla Türkçe) */
export function esleSagDili(sag: readonly string[], i: number): "de" | "tr" {
  const dil = (s: string): "de" | "tr" | null => (TR_IZ.test(s) ? "tr" : DE_IZ.test(s) ? "de" : null);
  const kendi = dil(sag[i] ?? "");
  if (kendi) return kendi;
  const say = sag.map(dil);
  return say.filter((d) => d === "de").length > say.filter((d) => d === "tr").length ? "de" : "tr";
}
export function EsleGovde({ g, tohum, kilit, onCevap }: Ortak & { g: G<"esle"> }) {
  // K-46a md. 4: "a)", "1." gibi etiketli karşılıklar kitaptaki sırada kalır
  const sag = useMemo(() => (etiketliMi(g.sag) ? g.sag.map((_, i) => i) : karistir(g.sag.map((_, i) => i), `${tohum}:sag`)), [g, tohum]);
  const [tercih, setTercih] = useState<number | null>(null);
  const [bitti, setBitti] = useState<[number, number][]>([]);
  const [hata, setHata] = useState<[number, number][]>([]);
  const [salla, setSalla] = useState<number | null>(null);
  const [son, setSon] = useState<number | null>(null);
  const dogruMu = (l: number, r: number) => g.ciftler.some(([a, b]) => a === l && b === r);
  const eslesir = useMemo(() => new Set(g.ciftler.map(([a]) => a)), [g]);
  const atla = g.sol.map((_, i) => i).filter((i) => !eslesir.has(i));
  // sağdaki öğe birden çok sola gidebilir (kitabın gruplama görevi: "a" sütununa üç kelime): o öğeye giden bütün çiftler bitince kapanır
  const solBitti = (l: number) => bitti.some(([a]) => a === l);
  const sagBitti = (r: number) => esleSagKapali(g.ciftler, bitti, r);
  const simdiki = kilit ? null : esleSiradaki(g.sol.length, [...bitti.map(([a]) => a), ...atla], tercih);
  const sagDokun = (r: number) => {
    if (simdiki === null || sagBitti(r)) return;
    if (dogruMu(simdiki, r)) {
      haptic("success");
      const yeni = [...bitti, [simdiki, r] as [number, number]]; setBitti(yeni); setTercih(null); setSon(r);
      if (yeni.length >= eslesir.size) onCevap({ tur: "esle", ciftler: [...yeni, ...hata] });
    } else { haptic("error"); setHata([...hata, [simdiki, r]]); setSalla(r); }
  };
  const cift = (l: number) => bitti.find(([a]) => a === l)?.[1];
  // K-74 md. 6: uzun metinli sol taraf tam genişlik listedir; o anki madde listede işaretli (büyük kopyası yinelenmez)
  const uzun = esleUzunMu(g.sol);
  const sagUzun = esleSagUzunMu(g.sag);
  return <>
    <Sahne test="esle">
      {uzun ? null : simdiki !== null
        ? <div class="kt-satir kt-esle-simdiki"><div class="grow" aria-live="polite"><AlmancaMetin metin={g.sol[simdiki]!} test="esle-simdiki" /></div><Dinle de={g.sol[simdiki]!} /></div>
        : <AlmancaMetin metin={g.sol[g.ciftler[g.ciftler.length - 1]![0]]!} test="esle-simdiki" />}
      <div class={`kt-esle-liste${uzun ? " uzun" : ""}`} role="group" aria-label="Kitaptaki sıra" data-test="esle-liste">
        {g.sol.map((s, l) => {
          const c = cift(l);
          return <Cip key={l} metin={s} de kanca="kt-cift" tur={solBitti(l) ? "dogru" : simdiki === l ? "secili" : "notr"} ek={c !== undefined ? g.sag[c] : null}
            kapali={kilit || solBitti(l) || !eslesir.has(l)} veri={{ "data-sol": l }} onClick={() => { haptic("selection"); setTercih(l); void speak(s, "de"); }} />;
        })}
      </div>
    </Sahne>
    <Alt>
      <Secenekler izgara={!sagUzun} sik={!sagUzun && g.sag.length > 8} etiket="Türkçe karşılıklar" kanca={`kt-esle-sag-kume${sagUzun ? " kt-esle-sag-uzun" : ""}`}>{sag.map((r) => <Secenek key={`${r}${salla === r ? hata.length : ""}`}
        metin={g.sag[r]!} de={esleSagDili(g.sag, r) === "de"} durum={sagBitti(r) ? "dogru" : "normal"} salla={salla === r} yeni={son === r} kapali={kilit || sagBitti(r)} veri={{ "data-sag": r }}
        onClick={() => sagDokun(r)} />)}</Secenekler>
    </Alt>
  </>;
}

/* 5. sirala: kurulan cümle büyük; kitin yuvaları (her parça için bir yer, sıradaki yer etkin) ve karoları (kullanılan karonun yerinde
   kesik çizgili boşluk kalır). Dolu yuvaya dokununca parça geri döner. Kontrolden sonra yuva yuva doğru/yanlış. */
/** K-118: sıralama parçaları cümle mi (en az üç sözcük ya da 18 harf): kelime ve harf sıralaması kutu kalıbında kalır */
export const siralaCumleMi = (parcalar: readonly string[]): boolean => parcalar.some((p) => p.trim().length >= 18 || p.trim().split(/\s+/u).length >= 3);
export function SiralaGovde({ g, tohum, kilit, onCevap }: Ortak & { g: G<"sirala"> }) {
  const karisik = useMemo(() => { const k = karistir(g.parcalar.map((_, i) => i), `${tohum}:sir`); return k.every((x, i) => x === g.dogru[i]) ? [...k].reverse() : k; }, [g, tohum]);
  // kelime parçaları kitin kelime boyunda (52 px, 21 px): daha çok karo bir sıraya sığar; harf parçaları büyük karoda kalır
  const kelimeParca = g.parcalar.some((p) => [...p].length > 2);
  // K-118: parçalar tam cümleyse (konuşmayı sıraya koy) kutu ve karo kalıbı taşıyordu; numaralı liste satırı olur
  const cumleParca = siralaCumleMi(g.parcalar);
  const [dizi, setDizi] = useState<number[]>([]);
  const yuvaDurum = (j: number): YuvaDurum => {
    const i = dizi[j];
    if (i === undefined) return !kilit && j === dizi.length ? "aktif" : "bos";
    if (!kilit) return "dolu";
    return g.parcalar[i] === g.parcalar[g.dogru[j]!] ? "dogru" : "yanlis";
  };
  return <>
    <Sahne>
      <div class={`kt-dizi kit-yuva-dizi${cumleParca ? " cumle" : ""}`} lang="de" data-test="dizi" data-dolu={dizi.length} data-cumle={cumleParca ? "1" : undefined} role="group" aria-label={cumleParca ? "Kurduğun sıra" : "Kurduğun cümle"}>
        {g.parcalar.map((_, j) => <Yuva key={j} buyuk={!cumleParca} metin={dizi[j] !== undefined ? g.parcalar[dizi[j]!] : null} durum={yuvaDurum(j)} etiket={kilit ? undefined : "geri al"}
          veri={{ "data-yuva": j }} onClick={() => { if (!kilit && dizi[j] !== undefined) { haptic("selection"); setDizi(dizi.filter((_, x) => x !== j)); } }} />)}
      </div>
    </Sahne>
    {/* kontrolden sonra karolar kalkar: hepsi kullanıldı, geriye yalnız kesik çizgili boşluk ızgarası kalırdı */}
    {!kilit && <Alt>
      <div class={`kt-taslar kit-karo-dizi${cumleParca ? " cumle" : ""}`} lang="de">{karisik.map((i) => <Karo key={i} metin={g.parcalar[i]!} kelime={kelimeParca} durum={dizi.includes(i) ? "soluk" : "normal"} veri={{ "data-parca": i }}
        onClick={() => { haptic("selection"); setDizi((d) => (d.includes(i) ? d : [...d, i])); }} />)}</div>
      <AnaDugme hazir={dizi.length === g.parcalar.length} onClick={() => onCevap({ tur: "sirala", sira: dizi })} />
    </Alt>}
  </>;
}

/* 6. metinde_isaretle: metin büyük; kelimeye dokununca işaretlenir */
export function IsaretleGovde({ g, kilit, onCevap }: Ortak & { g: G<"metinde_isaretle"> }) {
  const [sec, setSec] = useState<number[]>([]);
  const parca = useMemo(() => g.metin_de.split(/(\s+)/), [g]);
  const hedef = useMemo(() => new Set(g.hedefler.flatMap((h) => kelimeler(h).map(norm))), [g]);
  // K-114 md. 8: uzun metinde (üç kısa konuşma) gövde punto ve her „soru – cevap“ çifti kendi satırında; kısa metin değişmez
  const uzun = g.metin_de.length > UZUN_ISARET_METNI;
  const satir = useMemo(() => (uzun ? isaretSatirlari(parca) : null), [parca, uzun]);
  let n = -1;
  const kelime = (p: string) => {
    if (/^\s+$/.test(p) || !p) return p;
    const i = ++n; const w = kelimeler(p)[0] ?? p; const s = sec.includes(i); const h = hedef.has(norm(w));
    const durum: IsaretDurum = kilit ? (s && h ? "dogru" : s ? "yanlis" : h ? "eksik" : "normal") : s ? "secili" : "normal";
    return <IsaretKelime key={i} metin={p} durum={durum} kapali={kilit} kanca="kt-kelime" veri={{ "data-kelime": w }}
      onClick={() => { haptic("selection"); setSec((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i])); }} />;
  };
  const satirlar: string[][] = [];
  if (satir) parca.forEach((p, j) => { const k = satir[j] ?? 0; (satirlar[k] ??= []).push(p); });
  return <>
    <Sahne>
      {satir
        ? <p class="kt-metin kt-metin-uzun" lang="de" data-test="metin">{satirlar.map((sp, k) => <span key={k} class="kt-metin-satir" data-test="metin-satir">{sp.map((p, j) => (j === 0 && /^\s+$/.test(p) ? null : kelime(p)))}</span>)}</p>
        : <p class="kt-metin" lang="de" data-test="metin">{parca.map(kelime)}</p>}
    </Sahne>
    {!kilit && <Kontrol hazir={sec.length > 0} onClick={() => { const w = parca.filter((p) => p && !/^\s+$/.test(p)); onCevap({ tur: "metinde_isaretle", secilen: sec.map((i) => kelimeler(w[i]!)[0] ?? w[i]!) }); }} />}
  </>;
}

/* 7. dikte (dikte merdiveninin "duyduğun cümleyi yaz" basamağı; dinleme medya çubuğunda) */
export function DikteGovde({ g, oge, kilit, onCevap }: Ortak & { g: G<"dikte"> }) {
  // yönerge başlıkta (tek yerde; K-8a inceleme md. 7); burada yalnız başlıkta olmayan bilgi: kaç kelime duyulacak (HEDEF ekran 1)
  // K-74 md. 3: sayı o anki cümleden; birden çok cümlede hangi cümlenin istendiği
  const { kelime: n, sira } = dikteIpucu(g, oge);
  return <>
    {/* K-101 md. 4: ipucu tek satırdır; çerçeve kalır (gövde kendi görünümüyle), ama düz yazı ve tek sütun (kitap.css `:has(.kt-dikte-ipucu)`) */}
    {(n > 0 || sira) && <Sahne><p class="kt-dikte-ipucu" data-test="dikte-ipucu">{sira && <span class="kt-dikte-sira" data-test="dikte-sira">{sira}</span>}{sira && n > 0 && " · "}{n > 0 && `${n} kelime duyacaksın`}</p></Sahne>}
    {!kilit && <Alt><KitapGirdi placeholder="Duyduğun cümle" onSubmit={(s) => onCevap({ tur: "dikte", metin: s })} /></Alt>}
  </>;
}

/* 8. tekrarla: dinle, söyle, tanıma puanı */
/**
 * K-133: kaydı olmayan konuşmalı satırın okunuşu: sıra sıra, iki konuşan iki ayrı cihaz sesiyle (`speakDizi`, iki `kim`). Çalarken
 * dokunuş durdurur. Kaydı olan satır kabuğun ses düğmesiyle kayıttan çalar (bu düğme çizilmez).
 */
export function ikiSesleOku(okuma: readonly OkumaSatiri[], iptal?: () => boolean, yavas = false): Promise<void> {
  return speakDizi(okuma.map((s) => ({ de: s.de, kim: s.kim })), yavas ? "slow" : "normal", 0, iptal);
}
export function TekrarlaGovde({ g, oge, kilit, onCevap, gorunum = null, okuma = null }: Ortak & { g: G<"tekrarla">;
  /** K-133: kaydı olmayan konuşmalı satırın iki sesli okuma satırları (ekran verir; kabuk o zaman tek sesle okumaz) */ okuma?: OkumaSatiri[] | null }) {
  const satir = g.satirlar[oge]!;
  const [tanima] = useState(() => sttAvailable());
  const [izinYok, setIzinYok] = useState(false);
  const baglam = baglamli(gorunum) && (gorunum === "sohbet" || g.satirlar.length > 1) ? gorunum : null;
  const satirlar: BaglamSatir[] = baglam ? g.satirlar.map((x, i) => { const k = konusanAyir(x); const t = baglam === "tablo" ? tabloHucre(k.metin) : { bas: "", hucre: k.metin }; return { no: String(i + 1), kim: k.kim, bas: t.bas, de: t.hucre, bos: t.hucre }; }) : [];
  const simdiki = baglam ? konusanAyir(satir).metin : satir;
  // K-133: satır birden çok konuşma sırasıysa („Wer möchte …? – Ich! …“) her sıra kendi balonunda, iki konuşan dönüşümlü (boşluk gövdesinin çizimi);
  // sohbet görünümünde balon içinde balon olmaz: konuşmalı satır kendi sahnesidir. Tek sıralı satır değişmez.
  const konusma = useMemo(() => { const r = konusmaSiralari(konusanAyir(satir).metin); return r.siralar.length > 1 ? r : null; }, [satir]);
  const tekBasina = !!konusma && baglam !== "liste";
  const [caliyor, setCaliyor] = useState(false);
  const [yavas, setYavas] = useState(false);
  const calNo = useRef(0);
  useEffect(() => () => { if (calNo.current) stopSpeaking(); }, []);
  const cal = async () => {
    const no = ++calNo.current;
    if (caliyor) { stopSpeaking(); setCaliyor(false); return; }
    if (!okuma) return;
    setCaliyor(true);
    await ikiSesleOku(okuma, () => no !== calNo.current, yavas);
    if (no === calNo.current) setCaliyor(false);
  };
  const balonlar = konusma && <div class="kit-konusma-kap" lang="de" data-test="satir"><KonusmaBalonlari etiket={konusma.etiket} siralar={konusma.siralar} />
    {okuma && <SesKahramani tohum={satir} kucuk oynuyor={caliyor} yavas={yavas} onYavas={() => setYavas(!yavas)} onCal={() => void cal()} />}</div>;
  return <>
    <Sahne kendi={!!baglam || tekBasina}>{tekBasina ? balonlar : baglam
      ? <OgeBaglami gorunum={baglam} satirlar={satirlar} simdiki={oge} kilit={kilit}>{/* K-13 md. 2: o anki satır duruma göre boy seçer (yetim satır yok; 375–393 px'te "Abend!" tek başına kalıyordu) */}
        {balonlar || <AlmancaMetin metin={baglam === "tablo" ? tabloHucre(simdiki).hucre : simdiki} baglam="liste" test="satir" />}</OgeBaglami>
      : <AlmancaMetin metin={satir} test="satir" />}</Sahne>
    {!kilit && <Alt>
      {/* kitin mikrofonu (108 px halkalı); tanıma yoksa ya da izin verilmediyse öğrenci yine söyler ve "Sesli söyledim" der */}
      {tanima && <TaniMikrofonu onText={(t) => onCevap({ tur: "tekrarla", duyulan: t })} onIzinYok={() => setIzinYok(true)}
        yazilar={{ hazir: "Dokun ve cümleyi söyle", izinYok: "Mikrofon izni yok" }} />}
      {(!tanima || izinYok) && <AnaEylem metin="Sesli söyledim" test="soyledim" onClick={() => onCevap({ tur: "tekrarla", duyulan: "" })} />}
    </Alt>}
  </>;
}

/* 9. yaz: büyük cevap alanı, hazır kalıp çekmecesi; gönderince model cevap ve geri bildirim.
   `sorular_de` varsa soru soru (K-13 Ek md. 1, hedef 17): soru karşıdakinin balonunda, cevap alanı altta, kalıplar ve kapalı örnek cevap */
export function YazGovde({ g, adimYonerge, kilit, onCevap, api, kisi, baslangic, onceki = null, duzeltme = false }: Ortak & { g: G<"yaz">; adimYonerge: string; api: Api; kisi: Kisi;
  /** katalog ve tabaka: hazır metin ve sonuç; soru soru kipinde hangi soruda, önceki cevaplar, örnek açık mı */
  baslangic?: { metin?: string; sonuc?: YazSonuc | "bekliyor"; soru?: number; cevaplar?: string[]; ornekAcik?: boolean };
  /** K-23 (`yaz.onceki`): önceki adımın metni (öğrencinin ya da "Örnek"); düzeltme adımında alan öğrencinin metniyle dolu açılır */
  onceki?: OncekiYazi | null; duzeltme?: boolean }) {
  const [metin, setMetin] = useState(baslangic?.metin ?? yaziBaslangic(onceki, duzeltme));
  // önceki yazı depodan sonradan gelirse (ilk çizimde yoktu) ve öğrenci henüz yazmadıysa alan bir kez doldurulur
  const doldu = useRef(!!baslangic?.metin || !!yaziBaslangic(onceki, duzeltme));
  useEffect(() => {
    if (doldu.current || kilit) return;
    const ilk = yaziBaslangic(onceki, duzeltme);
    if (!ilk) return;
    doldu.current = true;
    setMetin((m) => (m.trim() ? m : ilk));
  }, [onceki, duzeltme]);
  const oncekiKart = onceki && !kilit ? <OncekiYaziKarti metin={onceki.metin} ornek={onceki.ornek} onDinle={() => void speak(onceki.metin, "de")} /> : null;
  const [cekmece, setCekmece] = useState(false);
  const [sonuc, setSonuc] = useState<YazSonuc | "bekliyor" | null>(baslangic?.sonuc ?? null);
  const alan = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);
  const sorular = g.sorular_de ?? [];
  const soruKipi = sorular.length > 0;
  const ornekler = useMemo(() => (soruKipi ? soruOrnekleri(g.model_de, sorular) : []), [g]);
  const [soru, setSoru] = useState(Math.min(baslangic?.soru ?? 0, Math.max(0, sorular.length - 1)));
  const [cevaplar, setCevaplar] = useState<string[]>(baslangic?.cevaplar ?? []);
  const [ornekAcik, setOrnekAcik] = useState(baslangic?.ornekAcik ?? false);
  const ekle = (k: string) => { const t = k.includes("…") ? `${k.slice(0, k.indexOf("…")).trimEnd()} ` : `${k} `; setMetin((m) => (m && !/\s$/.test(m) ? `${m} ${t}` : m + t)); setCekmece(false); requestAnimationFrame(() => alan.current?.focus()); };
  const gonder = async (m: string) => { onCevap({ tur: "yaz", metin: m }); setSonuc("bekliyor"); setSonuc(await yazGeriBildirim(api, g, adimYonerge, m, kisi)); };
  const sonSoru = soru >= sorular.length - 1;
  const soruCevapla = (m: string) => {
    const yeni = [...cevaplar.slice(0, soru), m];
    setCevaplar(yeni);
    if (!sonSoru) { setMetin(""); setOrnekAcik(false); setSoru(soru + 1); haptic("selection"); requestAnimationFrame(() => alan.current?.focus()); return; }
    const tum = yazMetni(yeni); setMetin(tum); void gonder(tum);
  };
  if (kilit) return <Sahne test="yaz-sonuc" kendi>
    <div class="kt-kart">
      <h3>Senin metnin</h3><p class="kt-de orta kt-yaz-metin" lang="de">{metin}</p>
      {sonuc === "bekliyor" && <p class="kt-not kt-bekle" data-test="yaz-bekliyor"><span class="ds-donen" aria-hidden="true" />Geri bildirim hazırlanıyor…</p>}
      {sonuc && sonuc !== "bekliyor" && (sonuc.geri
        ? <>{sonuc.geri.ozet && <p>{sonuc.geri.ozet}</p>}{sonuc.geri.duzeltmeler.map((d) => <p key={d.said} class="kt-not"><span lang="de">{d.better}</span> · {d.why_tr}</p>)}</>
        : <p class="kt-not" data-test="yaz-cevrimdisi">{cevrimici() ? "Geri bildirim şu an alınamadı; model cevapla karşılaştır." : "Çevrimdışısın: model cevapla karşılaştır; ayrıntılı geri bildirim çevrimiçi olunca."}</p>)}
    </div>
  </Sahne>;
  if (soruKipi) {
    const ornek = ornekler[soru] ?? "";
    return <>
      <Sahne>
        {oncekiKart}
        <div class="kt-soru-serit" data-test="soru-serit" data-soru={soru} data-toplam={sorular.length} role="group" aria-label={`Soru ${soru + 1} / ${sorular.length}`}>
          {sorular.map((_, i) => <Cip key={i} test="soru-cip" metin={i === soru ? `Soru ${i + 1}` : String(i + 1)} tur={i < soru ? "dogru" : i === soru ? "secili" : "notr"} />)}
        </div>
        <div class="kt-sohbet kt-sorular" data-test="sorular">
          {soru > 0 && cevaplar[soru - 1] && <Balon test="onceki-cevap" kimin="ogrenci" kucuk hal="dogru" de={cevaplar[soru - 1]!} />}
          <div class="kt-son" key={sorular[soru]}><Balon test="soru" hal="aktif" rol="karsi" de={sorular[soru]!} ek={<Dinle de={sorular[soru]!} etiket="Soruyu dinle" />} /></div>
        </div>
        {(!!g.kalip_de?.length || !!ornek) && <div class="kt-kaliplar kt-yaz-yardim" data-test="kalip-satiri">
          {(g.kalip_de ?? []).slice(0, 4).map((k) => { const kul = kalipKullanildi(k, metin);
            return <button type="button" key={k} lang="de" class={`kt-kalip${kul ? " kullanildi" : ""}`} data-test="kalip" data-kullanildi={kul ? "1" : "0"} aria-pressed={kul} onClick={() => ekle(k)}>{k}</button>; })}
          {!!ornek && <Cip test="ornek-ac" simge="ampul" tur={ornekAcik ? "secili" : "notr"} metin={ornekAcik ? "Örneği gizle" : "Örnek cevap"} onClick={() => setOrnekAcik(!ornekAcik)} />}
        </div>}
        {ornekAcik && !!ornek && <div class="kt-kart kt-model" data-test="model"><div class="kt-satir"><p class="kt-not grow">Örnek cevap</p>
          <button type="button" class="kt-ikon" data-test="model-dinle" aria-label="Örnek cevabı dinle" onClick={() => void speak(ornek, "de")}><Simge ad="hoparlor" boy={22} /></button></div>
          <p lang="de" class="kt-de orta">{ornek}</p></div>}
      </Sahne>
      <Alt><KitapGirdi cok placeholder="Cevabını Almanca yaz…" deger={metin} onDeger={setMetin} alanRef={alan} submit={sonSoru ? "Gönder" : "Sıradaki soru"} onSubmit={soruCevapla} /></Alt>
    </>;
  }
  return <>
    <Sahne>
      {oncekiKart}
      {!!g.kalip_de?.length && <div class="kt-kart kt-kalip-kart" data-test="kalip-satiri">
        <p class="kt-not">Hazır kalıplar: dokun, metnine eklensin.</p>
        <div class="kt-kaliplar" lang="de">{g.kalip_de.slice(0, 4).map((k) => <button type="button" key={k} class="kt-kalip" data-test="kalip" onClick={() => ekle(k)}>{k}</button>)}</div>
        {g.kalip_de.length > 4 && <button type="button" class="kt-dugme kt-kalip-ac" data-test="kalip-ac" onClick={() => setCekmece(true)}><Simge ad="liste" boy={20} />Bütün kalıplar</button>}
      </div>}
      {cekmece && <AltCekmece baslik="Hazır kalıplar" onKapat={() => setCekmece(false)}>
        <div class="kt-kaliplar" lang="de" data-test="kaliplar">{g.kalip_de!.map((k) => <button type="button" key={k} class="kt-kalip" onClick={() => ekle(k)}>{k}</button>)}</div>
      </AltCekmece>}
    </Sahne>
    <Alt><KitapGirdi cok placeholder="Almanca yaz…" deger={metin} onDeger={setMetin} alanRef={alan} submit="Gönder" onSubmit={(m) => void gonder(m)}
      satir={duzeltme && onceki && !onceki.ornek ? 5 : 3} /></Alt>
  </>;
}

/* 10. konus: soruları soran karakter (sahne bandı + balon), kayıt al, dinle, modelle karşılaştır */
export function KonusGovde({ g, kilit, onCevap, adimYonerge = "", baslangic }: Ortak & { g: G<"konus">; adimYonerge?: string;
  /** katalog ve tabaka */ baslangic?: "dinliyor" | "hazir" | "yok" }) {
  const ilkDurum = (): "bos" | "yok" => (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia ? "yok" : "bos");
  const [durum, setDurum] = useState<"bos" | "dinliyor" | "hazir" | "yok">(() => baslangic ?? ilkDurum());
  const [kayit, setKayit] = useState<string | null>(null);
  const [kaydedildi, setKaydedildi] = useState(false);
  // K-13 md. 3: sorular tek tek gelir (karşıdaki sorar, öğrenci cevaplar, örnekle karşılaştırır, sonra sıradaki soru)
  const sorular = g.sorular_de ?? [];
  const [soru, setSoru] = useState(0);
  const son = sorular.length === 0 || soru >= sorular.length - 1;
  // örnek cevap soru başına bölünebiliyorsa o sorunun cümlesi, bölünemiyorsa bütünü son soruda
  const modelParca = useMemo(() => { const c = g.model_de ? cumleler(g.model_de) : []; return c.length === sorular.length ? c : null; }, [g]);
  const ornek = modelParca ? modelParca[soru] : son ? g.model_de : undefined;
  const rec = useRef<MediaRecorder | null>(null);
  useEffect(() => () => { rec.current?.stream.getTracks().forEach((t) => t.stop()); if (kayit) URL.revokeObjectURL(kayit); }, []);
  const bas = async () => {
    if (durum === "dinliyor") { rec.current?.stop(); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(s); const par: Blob[] = [];
      r.ondataavailable = (e) => par.push(e.data);
      r.onstop = () => { s.getTracks().forEach((t) => t.stop()); setKayit(URL.createObjectURL(new Blob(par, { type: r.mimeType }))); setKaydedildi(true); setDurum("hazir"); };
      rec.current = r; r.start(); setDurum("dinliyor"); haptic("selection");
    } catch { setDurum("yok"); }
  };
  // kayıt alınamıyorsa da örnek cevap ancak öğrenci dokununca açılır: önce kendisi söyler (#373'ün düzeltmesi; ekran o hâlde de
  // kaydırmasız kalır, 393×852). Soru soru akışta ilk dokunuş o sorunun örneğini açar, ikincisi sıradaki soruya geçer.
  const [yokAcik, setYokAcik] = useState(false);
  const cevaplandi = !!kayit || durum === "yok" || durum === "hazir";
  const modelGorunur = !!ornek && (!!kayit || durum === "hazir" || kilit || (durum === "yok" && yokAcik));
  const ilerle = () => {
    if (!son && durum === "yok" && ornek && !yokAcik) { setYokAcik(true); haptic("selection"); return; }
    if (!son) { if (kayit) URL.revokeObjectURL(kayit); setKayit(null); setYokAcik(false); setDurum(ilkDurum()); setSoru(soru + 1); haptic("selection"); return; }
    onCevap({ tur: "konus", kaydedildi: kaydedildi || !!kayit });
  };
  const mekan = mekanBul(adimYonerge, g.model_de, ...sorular);
  return <>
    <Sahne>
      {/* soran kişinin yüzü balonda; ayrı "sana soruyor" şeridi aynı kişiyi ikinci kez gösteriyordu (yalnız sorusuz adımda şerit) */}
      {sorular.length === 0 && <KonusanSeridi kucuk mekan={mekan} ad="Sana soruyor" rol="karsi" konusuyor={durum !== "dinliyor"} />}
      {sorular.length > 0 && <div class="kt-sohbet kt-sorular" data-test="sorular" data-soru={soru} data-toplam={sorular.length}>
        {sorular.slice(0, soru).map((q) => <Balon key={q} test="balon" kucuk hal="dogru" rol="karsi" de={q} />)}
        <div class="kt-son" key={sorular[soru]}><Balon test="balon" hal="aktif" rol="karsi" de={sorular[soru]!} ek={<Dinle de={sorular[soru]!} etiket="Soruyu dinle" />} /></div>
      </div>}
      {modelGorunur && <div class="kt-kart kt-model" data-test="model"><div class="kt-satir"><p class="kt-not grow">Örnek cevap</p>
        <button type="button" class="kt-ikon" data-test="model-dinle" aria-label="Örnek cevabı dinle" onClick={() => void speak(ornek!, "de")}><Simge ad="hoparlor" boy={22} /></button></div>
        <p lang="de" class="kt-de orta">{ornek}</p></div>}
    </Sahne>
    {!kilit && <Alt>
      {/* kitin 108 px halkalı mikrofonu (hedef 4; tekrarla ile aynı parça) */}
      {(durum === "bos" || durum === "dinliyor") && <Mikrofon hal={durum === "dinliyor" ? "dinliyor" : "hazir"} yazi={durum === "dinliyor" ? "Kaydediyorum; bitince dokun" : "Dokun ve söyle"} onBas={() => void bas()} />}
      {durum === "yok" && <p class="kt-not" data-test="kayit-yok">Bu cihazda kayıt alınamıyor; sesli söyle, sonra örneği dinle.</p>}
      {durum === "hazir" && <div class="kt-satir kt-orta" data-test="kayit-hazir">
        {kayit && <button type="button" class="kt-dugme" data-test="kaydi-dinle" onClick={() => void new Audio(kayit).play()}><Simge ad="oynat" boy={20} />Kaydımı dinle</button>}
        <button type="button" class="kt-dugme" data-test="yeniden-kaydet" onClick={() => void bas()}><Simge ad="mik" boy={20} />Yeniden kaydet</button>
      </div>}
      <AnaDugme hazir={cevaplandi} metin={son ? "Tamam" : durum === "yok" && ornek && !yokAcik ? "Örneği göster" : "Sıradaki soru"} onClick={ilerle} />
    </Alt>}
  </>;
}

/* K-25b: canlı ses taşıyıcısı. e2e kipinde yalnız `sessionStorage["e2e-canli"]` (tur | izin-yok | baglanti-yok | pay-doldu) varsa sahte
 * taşıyıcı; yoksa canlı ses yok (var olan partner testleri bugünkü yazılı ekranı görür). Birim testinde yok. */
function canliTasiyici(api: Api, o: CanliOlaylar): SesliKonusma | null {
  if (import.meta.env.MODE === "e2e") {
    try {
      const x = sessionStorage.getItem("e2e-canli");
      if (x !== "tur" && x !== "izin-yok" && x !== "baglanti-yok" && x !== "pay-doldu") return null;
      const gec = Number(sessionStorage.getItem("e2e-canli-gecikme")) || 120;
      return new SahteKonusma(x as SahteSenaryo, o, gec);
    } catch { return null; }
  }
  if (import.meta.env.MODE === "test" || typeof WebSocket === "undefined" || typeof api.canli !== "function") return null;
  return canliKonusma(api, o);
}

/* 11. partner: görev kartı (büyük sahne) → sohbet (küçük sahne bandı, balonlar; son söz büyük) → rapor */
export function PartnerGovde({ g, kilit, onCevap, api, kisi, baslangic }: Ortak & { g: G<"partner">; api: Api; kisi: Kisi;
  /** katalog ve tabaka: hazır evre ve geçmiş */ baslangic?: { evre?: "kart" | "sohbet" | "rapor"; gecmis?: Satir[]; bekliyor?: boolean; rapor?: PartnerRapor | null; cevrimdisi?: boolean;
    hazir?: boolean; gecilen?: string[]; yanlis?: string | null; pay?: number | null; bekleme?: BeklemeHal | null; duzeltme?: PartnerDuzeltme | null;
    /** K-25b: canlı kipin hâli (katalog ve tabaka) ve yazılıya düşüşün nedeni */ canli?: CanliKip; neden?: CanliHataTur | null } }) {
  const [evre, setEvre] = useState<"kart" | "sohbet" | "rapor">(baslangic?.evre ?? "kart");
  const [gecmis, setGecmis] = useState<Satir[]>(baslangic?.gecmis ?? [{ r: "partner", de: g.acilis_de }]);
  const [bekliyor, setBekliyor] = useState(baslangic?.bekliyor ?? false);
  const [cevrimdisi, setCevrimdisi] = useState(() => baslangic?.cevrimdisi ?? !cevrimici());
  const [yazarak, setYazarak] = useState(() => !sttAvailable());
  const [rapor, setRapor] = useState<PartnerRapor | null>(baslangic?.rapor ?? null);
  // K-6b md. 3: pay doldu ya da %20'nin altında → hazır konuşma (açılış + hedef kalıplar sırayla; yapay zekâ çağrısı 0)
  const [hazir, setHazir] = useState(() => baslangic?.hazir ?? hazirKonusmaMi());
  const [gecilen, setGecilen] = useState<string[]>(baslangic?.gecilen ?? []);
  const [yanlis, setYanlis] = useState<string | null>(baslangic?.yanlis ?? null);
  const pay = baslangic?.pay !== undefined ? baslangic.pay : kalanYuzde();
  const ogrenciTur = gecmis.filter((s) => s.r === "learner").length;
  const kullanilan = kullanilanKaliplar(g.hedef_kalip_de, gecmis.filter((s) => s.r === "learner").map((s) => s.de));
  const hazirSira = kullanilan.find((k) => !k.kullandi && !gecilen.includes(k.kalip))?.kalip ?? null;
  const mekan = mekanBul(g.durum_tr, g.rol_partner_tr);
  // K-6b2: rolden yüz ve kısa ad (uzun rol yönergesi ad olarak görünmez; yönerge ekranda bir kez)
  const kisiP = useMemo(() => partnerKimlik(g.rol_partner_tr), [g.rol_partner_tr]);
  const [mikHal, setMikHal] = useState<string>("hazir");
  const ogrenciSoz = gecmis.filter((s) => s.r === "learner").map((s) => s.de);
  const yeniler = yeniKaliplar(g.hedef_kalip_de, ogrenciSoz, kullanilanKaliplar);
  const hazirSoyle = (de: string) => {
    if (!hazirSira) return;
    if (hazirEslesir(hazirSira, de)) { setYanlis(null); setGecmis([...gecmis, { r: "learner", de: de.trim() }]); haptic("success"); return; }
    // tanıma öğrenciyi cezalandırmaz: ne duyulduğu yazılır, bir daha dene ya da sıradakine geç
    setYanlis(de.trim()); haptic("selection");
  };
  // K-6b3: 12 sn kuralı ve hata yolları. İstek kesilmez; "Tekrar dene" yeni istek açar, eski istek geç gelirse yok sayılır (istek no).
  const [bekleme, setBekleme] = useState<BeklemeHal | null>(baslangic?.bekleme ?? null);
  const [secim, setSecim] = useState(false);
  // öğrencinin sözüne düzeltme notu (öğrenci sözünün sırasıyla; tur başına en çok bir)
  const [duzeltmeler, setDuzeltmeler] = useState<Record<number, PartnerDuzeltme>>(() => {
    const n = (baslangic?.gecmis ?? []).filter((s) => s.r === "learner").length - 1;
    return baslangic?.duzeltme && n >= 0 ? { [n]: baslangic.duzeltme } : {};
  });
  const istekNo = useRef(0);
  const bagli = useRef(true);
  // K-25b: canlı ses (düşüş zinciri canlı → yazılı → hazır; geçişte balonlar kalır). `canliKip` null: canlı hiç açılmadı.
  const [canli, setCanli] = useState(baslangic?.canli !== undefined);
  const [canliKip, setCanliKip] = useState<CanliKip | null>(baslangic?.canli ?? null);
  const [neden, setNeden] = useState<CanliHataTur | null>(baslangic?.neden ?? null);
  const sk = useRef<SesliKonusma | null>(null);
  const canliSonu = useRef(false);
  const duyuldu = useRef(false);
  // yeni tur bayrakları: öğrenci basınca onun, bırakınca karşıdakinin bir sonraki yazısı yeni balon açar
  const yeniTur = useRef({ learner: false, partner: false });
  const gecmisRef = useRef(gecmis); gecmisRef.current = gecmis;
  const hazirRef = useRef(hazir); hazirRef.current = hazir;
  useEffect(() => {
    bagli.current = true;
    // ağ geri gelince sohbet yapay zekâyla sürer (yerel prova kalıcı değil)
    const geldi = () => setCevrimdisi(false);
    window.addEventListener("online", geldi);
    return () => { bagli.current = false; istekNo.current++; window.removeEventListener("online", geldi); canliSonu.current = true; void sk.current?.bitir(); };
  }, []);
  const canliKapat = () => { if (canliSonu.current) return; canliSonu.current = true; void sk.current?.bitir(); };
  const canliBitti = (h: CanliHataTur | null) => {
    if (!bagli.current || canliSonu.current) return;
    canliSonu.current = true;
    if (canliSonrasi(h) === "rapor") { void bitir(); return; }
    // yazılı partnere düş: o ana kadarki balonlar kalır; açılışı hiç duymadıysa cihaz sesi okur
    setCanli(false); setNeden(h); haptic("selection");
    if (!duyuldu.current && gecmisRef.current.length === 1) void speak(g.acilis_de, "de", "normal", false, partnerAtamasi(cihazSesleri()));
  };
  const canliBaslat = (): boolean => {
    const o: CanliOlaylar = {
      kipDegisti: (k) => { if (!bagli.current) return; setCanliKip(k); if (k === "bitti") canliBitti(null); },
      hata: (h) => canliBitti(h.tur),
      karsiKonusuyor: () => { duyuldu.current = true; },
      karsiYazisi: (m) => { if (!bagli.current) return; const y = yeniTur.current.partner; yeniTur.current.partner = false; setGecmis((x) => canliYaz(x, "partner", m, y)); },
      ogrenciYazisi: (m) => { if (!bagli.current) return; const y = yeniTur.current.learner; yeniTur.current.learner = false; setGecmis((x) => canliYaz(x, "learner", m, y)); }
    };
    const t = canliTasiyici(api, o);
    if (!t) return false;
    sk.current = t; canliSonu.current = false; duyuldu.current = false;
    // ilk konuşma açılış cümlesidir: ekrandaki açılış balonunu yazısıyla günceller (yeni balon açmaz)
    yeniTur.current = { learner: false, partner: false };
    setCanli(true); setCanliKip("baglaniyor"); setNeden(null);
    void t.baslat(canliKart(g, kisiP.kim, kisi.address));
    return true;
  };
  const canliBas = () => {
    const t = sk.current; if (!t || canliSonu.current) return;
    if (t.kip !== "hazir" && t.kip !== "karsi_konusuyor") return;
    yeniTur.current.learner = true; t.basildi(); haptic("selection");
  };
  const canliBirak = () => {
    const t = sk.current; if (!t || t.kip !== "dinliyor") return;
    yeniTur.current.partner = true; t.birakildi();
  };
  const canliYaziya = () => { canliKapat(); setCanli(false); setNeden(null); setYazarak(true); };
  const iste = async (yeni: readonly Satir[]) => {
    const no = ++istekNo.current;
    setBekliyor(true); setBekleme(null);
    const sure = setTimeout(() => { if (bagli.current && istekNo.current === no) setBekleme((b) => b ?? "uzun"); }, SOFT_WAIT_MS);
    const y = await partnerYanit(api, g, yeni, kisi);
    clearTimeout(sure);
    if (!bagli.current || istekNo.current !== no) return;
    setBekliyor(false); setBekleme(null);
    if (y.durum === "cevrimdisi") { setCevrimdisi(true); return; }
    if (haziraDuser(y)) { setHazir(true); return; }
    if (y.durum === "hata") { setBekleme(y.neden); haptic("selection"); return; }
    const oi = yeni.filter((s) => s.r === "learner").length - 1;
    if (y.duzeltme) setDuzeltmeler((d) => ({ ...d, [oi]: y.duzeltme! }));
    setGecmis([...yeni, { r: "partner", de: y.reply_de }]); void speak(y.reply_de, "de", "normal", false, partnerAtamasi(cihazSesleri()));
  };
  const yapayZekasiz = () => { istekNo.current++; setBekliyor(false); setBekleme(null); setSecim(true); setHazir(true); haptic("selection"); };
  const soyle = async (de: string) => {
    if (!de.trim() || bekliyor) return;
    if (hazir) { hazirSoyle(de); return; }
    const yeni: Satir[] = [...gecmis, { r: "learner", de: de.trim() }];
    setGecmis(yeni); haptic("selection");
    if (cevrimdisi) return;
    await iste(yeni);
  };
  // tek rapor çağrısı, yazı dökümüyle (canlı kipte de; süre dolunca da buraya gelinir)
  const bitir = async () => { canliKapat(); setEvre("rapor"); setRapor(await partnerRaporu(api, g, gecmisRef.current, kisi, hazirRef.current)); };
  // yeni söz gelince sohbetin sonu görünür kalır
  const sohbetRef = useRef<HTMLDivElement>(null);
  useEffect(() => { const gv = sohbetRef.current?.closest(".kt-govde"); if (gv) gv.scrollTop = gv.scrollHeight; }, [gecmis.length, bekliyor, cevrimdisi]);
  if (evre === "kart") return <>
    <Sahne test="gorev-karti">
      <KonusanSeridi yatay boy={96} kim={kisiP.kim} mekan={mekan} ad={kisiP.ad} />
      <div class="kt-kart">
        <p>{g.durum_tr}</p>
        <p><b>Sen:</b> {g.rol_ogrenci_tr}</p>
        <p class="kt-not">Bu kalıpları kullan:</p>
        <ul class="kt-hedefler" lang="de" data-test="hedefler">{g.hedef_kalip_de.map((k) => <li key={k} class="kt-de orta">{k}</li>)}</ul>
      </div>
      {cevrimdisi ? <IpucuKarti simge="wifiyok">İnternet yok: karşı taraf yalnız açılışı söyler, sen kalıpları sırayla kullanırsın. Rapor yerel olur.</IpucuKarti>
        : hazir && <HazirNot />}
    </Sahne>
    <Kontrol hazir onClick={() => { setEvre("sohbet"); if (cevrimdisi) return; if (!hazir && canliBaslat()) return; void speak(g.acilis_de, "de", "normal", false, partnerAtamasi(cihazSesleri())); }} metin="Başla" />
  </>;
  if (evre === "rapor" || kilit) {
    const kullanilmayan = (rapor?.kaliplar ?? kullanilan).find((k) => !k.kullandi)?.kalip;
    const iyi = rapor?.guclu?.[0] ?? (kullanilan.some((k) => k.kullandi) ? `${kullanilan.filter((k) => k.kullandi).length} hedef kalıbı yerinde kullandın.` : "Konuşmayı sonuna kadar sürdürdün.");
    return <>
    <Sahne test="partner-rapor" kendi>
      <div class="kt-kart kit-partner-rapor-bas">
        <h3>Konuşma raporu</h3>
        {!rapor ? <p class="kt-not kt-bekle" data-test="rapor-bekliyor"><span class="ds-donen" aria-hidden="true" />Rapor hazırlanıyor…</p> : <>
          <div class="kt-kaliplar" lang="de">{rapor.kaliplar.map((k) => <span key={k.kalip} class={`kt-kalip${k.kullandi ? " kullandi" : ""}`}>{k.kullandi && <Simge ad="tik" boy={16} />}{k.kalip}</span>)}</div>
          {rapor.ozet && <p>{rapor.ozet}</p>}
          {rapor.cevrimdisi && <p class="kt-not" data-test="rapor-yerel">Düzeltmeler çevrimiçi olunca gelir.</p>}
        </>}
      </div>
      {rapor && <PartnerRaporu enIyi={enIyiCumle(ogrenciSoz, ogrenciSoz.map((x) => kullanilanKaliplar(g.hedef_kalip_de, [x]).filter((k) => k.kullandi).length))} iyi={iyi} duzeltmeler={rapor.duzeltmeler} yerel={rapor.cevrimdisi}
        dene={kullanilmayan ? { de: kullanilmayan, tr: "Bu kalıbı bir dahaki konuşmada kullan." } : { tr: "Bir dahaki sefere cevaplarına bir soru ekle: konuşma uzar." }} />}
    </Sahne>
    {rapor && !kilit && <Kontrol hazir onClick={() => { haptic("success"); onCevap({ tur: "partner", ogrenciTur, kullanilan: (rapor.kaliplar ?? kullanilan).filter((k) => k.kullandi).map((k) => k.kalip) }); }} metin="Devam" />}
  </>;
  }
  const son = gecmis.slice(-3);
  const sonPartner = son.map((x) => x.r).lastIndexOf("partner");
  const bitti = hazir && !hazirSira;
  // öğrencinin balonları: her söz için o sözle ilk kez kullanılan kalıp sayısı (tik); en son söz yeni kalıp getirdiyse puan uçar
  const ogrenciSira = (i: number) => gecmis.slice(0, gecmis.length - son.length + i + 1).filter((x) => x.r === "learner").length - 1;
  return <>
    <Sahne test="partner-sohbet-alani" kendi>
      {hazir && !cevrimdisi && <HazirNot secim={secim} />}
      <PartnerSahnesi kim={kisiP.kim} ad={kisiP.ad} mekan={mekan} tur={ogrenciTur} pay={cevrimdisi || canli ? null : pay} konusuyor={bekliyor || (canli && canliKip === "karsi_konusuyor")}
        durum={<PartnerKipYazisi kip={hazir ? "hazir" : canli ? "canli" : "yazili"} canli={canliKip} neden={neden} />} />
      <div class="kt-kaliplar kit-partner-kaliplar" lang="de" data-test="hedef-kaliplar">{kullanilan.map((k) => <span key={k.kalip} class={`kt-kalip${k.kullandi ? " kullandi" : ""}${k.kalip === hazirSira ? " sirada" : ""}`}>{k.kullandi && <Simge ad="tik" boy={16} />}{k.kalip}</span>)}</div>
      <div class="kt-sohbet kit-partner-sohbet" data-test="partner-sohbet" aria-live="polite" ref={sohbetRef}>
        {son.map((s, i) => {
          const ben = s.r === "learner";
          const oi = ben ? ogrenciSira(i) : -1;
          const yeni = ben ? (yeniler[oi]?.length ?? 0) : 0;
          // karşı taraf turda tek şey sorar: önceki sorusu ekranda durmaz (yalnız son söz ve öğrencinin son cevabı görünür)
          const eskiSoru = !ben && i !== sonPartner;
          return <div key={`${gecmis.length}-${i}`} class={i === sonPartner ? "kt-son" : eskiSoru ? "kit-partner-gecmis" : undefined} aria-hidden={eskiSoru || undefined}>
            <Balon test="balon" kimin={ben ? "ogrenci" : "karsi"} kucuk={i !== sonPartner} hal={i === sonPartner ? "aktif" : yeni > 0 ? "dogru" : "normal"} rol="partner"
              kim={ben ? undefined : kisiP.kim} ad={ben ? undefined : kisiP.ad} de={s.de}
              ek={ben ? <KalipOdulu yeni={yeni} uc={oi === ogrenciSoz.length - 1} /> : undefined} />
            {/* K-6b3: düzeltme yalnız öğrencinin son sözünün altında, tek satır (rol bozulmaz) */}
            {ben && oi === ogrenciSoz.length - 1 && duzeltmeler[oi] && <DuzeltmeSatiri d={duzeltmeler[oi]!} dinle={(x) => void speak(x, "de")}
              onSec={hazir || bekliyor ? undefined : (x) => void soyle(x)} />}</div>;
        })}
        {bekliyor && <Balon test="balon" hal="yaziliyor" rol="partner" kim={kisiP.kim} ad={kisiP.ad} />}
      </div>
      {cevrimdisi && <IpucuKarti simge="wifiyok"><>Şu kalıpla bir cümle kur: <span lang="de">{yerelKalip(g, ogrenciTur)}</span></></IpucuKarti>}
      {hazir && !cevrimdisi && (hazirSira
        ? <div class="kit-hazir-kalip" data-test="hazir-tur" data-kalip={hazirSira}>
            <p class="kit-hazir-etiket">Sıra sende. Bu kalıpla bir cümle söyle:</p>
            <AlmancaMetin metin={hazirSira} baglam="kahraman" test="hazir-kalip" />
            {yanlis !== null && <p class="kit-hazir-yanlis" data-test="hazir-yanlis">Duyduğum: „{yanlis}“. Kalıp bunda yok; bir daha söyle ya da yaz.</p>}
          </div>
        : <div class="kit-hazir-kalip dogru" data-test="hazir-bitti"><p class="kit-hazir-etiket">Bütün kalıpları kullandın. Şimdi raporuna bak.</p></div>)}
    </Sahne>
    {bitti ? <Kontrol hazir onClick={() => void bitir()} metin="Raporu gör" /> : <Alt>
      {(() => {
        // K-6b3: 12 sn ya da hata: karar alanı mikrofonun yerinde (ana eylem bölgesi; sohbetin altında kırpılmaz)
        if (canli && canliKip) {
          // K-25b: bas-konuş; tur içinde düzeltme satırı yok (rolü bozmaz, ek çağrı yok), düzeltmeler raporda
          const dinliyor = canliKip === "dinliyor";
          return <div class="kit-partner-mik" data-test="partner-mik" data-durum={dinliyor ? "dinliyor" : "hazir"} data-canli={canliKip}>
            <div class="kit-partner-kenar">{dinliyor ? <KayitDalgasi tohum={g.acilis_de} />
              : <button type="button" class="kit-partner-yan" data-test="yazarak" onClick={canliYaziya}><Simge ad="klavye" boy={22} />Yazarak</button>}</div>
            <CanliMikrofon kip={canliKip} ad={kisiP.ad} onBas={canliBas} onBirak={canliBirak} />
            <div class="kit-partner-kenar">{dinliyor ? <KayitDalgasi tohum={g.rol_ogrenci_tr} />
              : partnerBitebilir(g, ogrenciTur) ? <button type="button" class="kit-partner-yan" data-test="partner-bitir" onClick={() => void bitir()}><Simge ad="bitir" boy={22} />Bitir</button>
              : <button type="button" class="kit-partner-yan" data-test="partner-tekrar-dinle" disabled={canliKip === "karsi_konusuyor"} onClick={() => { const d = [...gecmis].reverse().find((x) => x.r === "partner")?.de; if (d) void speak(d, "de", "normal", false, partnerAtamasi(cihazSesleri())); }}><Simge ad="hoparlor" boy={22} />Tekrar dinle</button>}</div>
          </div>;
        }
        if (bekleme && !hazir) return <PartnerBekleme hal={bekleme} onBekle={() => setBekleme(null)} onTekrar={() => void iste(gecmis)} onYapayZekasiz={yapayZekasiz} />;
        const gec = hazir && yanlis !== null && hazirSira ? <button type="button" class={yazarak ? "kt-ikincil" : "kit-partner-yan"} data-test="hazir-gec" onClick={() => { setGecilen([...gecilen, hazirSira]); setYanlis(null); }}>{!yazarak && <Simge ad="ileri" boy={22} />}Sıradakine geç</button> : null;
        const bit = !hazir && partnerBitebilir(g, ogrenciTur) ? <button type="button" class={yazarak ? "kt-ikincil" : "kit-partner-yan"} data-test="partner-bitir" onClick={() => void bitir()}>{!yazarak && <Simge ad="bitir" boy={22} />}Bitir</button> : null;
        if (yazarak) return <>
          <KitapGirdi submit="Gönder" placeholder="Cevabını yaz" onSubmit={(s) => void soyle(s)} disabled={bekliyor} />
          <div class="kt-satir">
            <button type="button" class="kt-ikincil grow" data-test="yazarak" onClick={() => setYazarak(false)}>Sesli söyle</button>
            {gec}{bit}
          </div>
        </>;
        // hedef: mikrofon ana eylem (108 px; kısa ekranda 80), yanında "Yazarak" ve "Bitir"; kayıtta yanlar dalgaya döner
        const dinliyor = mikHal === "dinliyor";
        return <div class={`kit-partner-mik${bekliyor ? " bekle" : ""}`} data-test="partner-mik" data-durum={mikHal} aria-disabled={bekliyor || undefined}>
          <div class="kit-partner-kenar">{dinliyor ? <KayitDalgasi tohum={g.acilis_de} />
            : <button type="button" class="kit-partner-yan" data-test="yazarak" onClick={() => setYazarak(true)}><Simge ad="klavye" boy={22} />Yazarak</button>}</div>
          <TaniMikrofonu onText={(t) => void soyle(t)} onIzinYok={() => setYazarak(true)} onHal={setMikHal}
            yazilar={{ hazir: bekliyor ? `${kisiP.ad} cevap veriyor…` : "Dokun ve cevap ver", dinliyor: "Dinliyorum… bitince dokun" }} />
          <div class="kit-partner-kenar">{dinliyor ? <KayitDalgasi tohum={g.rol_ogrenci_tr} /> : gec ?? bit ?? <button type="button" class="kit-partner-yan" data-test="partner-tekrar-dinle" onClick={() => { const d = [...gecmis].reverse().find((x) => x.r === "partner")?.de; if (d) void speak(d, "de"); }}><Simge ad="hoparlor" boy={22} />Tekrar dinle</button>}</div>
        </div>;
      })()}
    </Alt>}
  </>;
}
