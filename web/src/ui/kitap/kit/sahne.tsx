/**
 * Hedef kiti, sahne ve sonuç parçaları (K-13 md. 1; HEDEF kural 1–4, 6): yüz, balon, ses kahramanı, sahne şeridi, sonuç çekmecesi,
 * mikrofon, konfeti. Saf sunum; stil `kit.css`'te, yalnız belirteçlerle.
 */
import type { ComponentChildren } from "preact";
import { Simge } from "../../tasarim/simge.tsx";
import { KarakterYuzu } from "../../tasarim/karakter.tsx";
import { Brezi } from "../../tasarim/brezi.tsx";
import { karakterBul } from "../../tasarim/secim.ts";
import { MEKANLAR } from "../../tasarim/sahne.tsx";
import { AlmancaMetin } from "./AlmancaMetin.tsx";
import { AnaEylem } from "./parcalar.tsx";
import type { Ayrinti } from "../../../core/kitapOyna.ts";
import "./kit.css";

/* ---------- Yüz: bilinen karakterin çizimi; bilinmeyende role göre renkli nötr yüz (gri kişi simgesi yok) ---------- */
export type Rol = "karsi" | "ogrenci" | "partner" | "anlatici";
export function Yuz({ kim, rol = "karsi", boy = 44, ad, konusuyor = false }: { kim?: string | null; rol?: Rol; boy?: 44 | 124 | number; ad?: string; konusuyor?: boolean }) {
  // K-6b2: rol için karakter yoksa partner Brezi'dir (yüz halkasının içinde, gri kişi simgesi yok)
  if (kim === "brezi") return <span class={`kit-yuz ${rol} kit-partner-brezi`} style={{ "--yuz": `${boy}px` }} data-yuz="brezi"><Brezi poz={konusuyor ? "isaretEden" : "bekleyen"} boy={Math.round(boy * 0.92)} etiket={ad ?? "Brezi"} /></span>;
  if (karakterBul(kim)) return <span class={`kit-yuz ${rol}`} style={{ "--yuz": `${boy}px` }}><KarakterYuzu kim={kim} boy={boy} ad={ad} hal={konusuyor ? "konusuyor" : "normal"} /></span>;
  return (
    <span class={`kit-yuz ${rol}`} style={{ "--yuz": `${boy}px` }} role="img" aria-label={ad ?? (rol === "ogrenci" ? "Sen" : "Konuşan")} data-yuz="notr-renkli">
      <svg viewBox="0 0 96 96" width={boy} height={boy} aria-hidden="true">
        <circle class="kit-yuz-zemin" cx="48" cy="48" r="48" />
        <circle class="kit-yuz-ten" cx="48" cy="52" r="26" />
        <path class="kit-yuz-sac" d={rol === "ogrenci" ? "M22 46c0-16 12-24 26-24s26 8 26 24c-8-6-18-9-26-9s-18 3-26 9z" : "M24 44c2-14 12-21 24-21s22 7 24 21c-6-4-12-10-14-14-6 6-20 10-34 14z"} />
        <circle class="kit-yuz-goz" cx="39" cy="52" r="3.4" /><circle class="kit-yuz-goz" cx="57" cy="52" r="3.4" />
        <path class="kit-yuz-agiz" d={konusuyor ? "M42 62q6 8 12 0z" : "M41 62q7 6 14 0"} />
      </svg>
    </span>
  );
}

/* ---------- Balon (HEDEF kural 3): öğrenci sağda, mavi çerçeveli; sıradaki soluk; boşluk balonun içinde ---------- */
export type BalonHal = "normal" | "aktif" | "siradaki" | "dogru" | "yanlis" | "yaziliyor";
export function Balon({ kimin = "karsi", hal = "normal", kim, ad, adGoster = false, rol, de, tr, children, ek, kucuk = false, test = "kit-balon" }: {
  kimin?: "karsi" | "ogrenci"; hal?: BalonHal; kim?: string | null; ad?: string;
  /** konuşanın adı balonun üstünde (sohbette birden çok konuşan varsa) */ adGoster?: boolean;
  /** yüzün rengi (bilinmeyen konuşanda sırasına göre); verilmezse karşı taraf */ rol?: Rol;
  /** düz Almanca söz (`AlmancaMetin`, balon bağlamı); içinde yuva varsa `children` */
  de?: string; tr?: string | null; children?: ComponentChildren;
  /** balonun yanında (dinle düğmesi) */ ek?: ComponentChildren;
  /** geçmiş satır: küçük ve düz yazı (o anki satırla yarışmaz) */ kucuk?: boolean;
  test?: string;
}) {
  const ben = kimin === "ogrenci";
  const ic = hal === "yaziliyor"
    ? <div class="kit-balon-ic kit-yaziyor" aria-label="Yazıyor"><i /><i /><i /></div>
    : de && kucuk ? <p class="kit-balon-ic kucuk" lang="de">{de}</p>
    : de ? <AlmancaMetin metin={de} baglam="balon" tr={tr} /> : <div class="kit-balon-ic" lang="de">{children}</div>;
  return (
    <div class={`kit kit-balon-sira${ben ? " ben" : ""} ${hal}`} data-test={test} data-kimin={ben ? "ogrenci" : "karakter"} data-hal={hal} data-durum={hal}>
      {!ben && <Yuz kim={kim} rol={rol ?? "karsi"} ad={ad} konusuyor={hal === "aktif" || hal === "yaziliyor"} />}
      <div class="kit-balon-kol">
        {adGoster && ad && !ben && <p class="kit-balon-ad">{ad}</p>}
        <div class={`kit-balon${ben ? " ben" : ""}${kucuk ? " kucuk" : ""} ${hal}`}>{ic}</div>
      </div>
      {ek}
      {ben && <Yuz rol="ogrenci" />}
    </div>
  );
}

/* ---------- Ses kahramanı (HEDEF kural 2: diktede büyük çal 104 px, halkalı + dalga + Yavaş + Kelime kelime) ---------- */
/** dalga çubukları metinden türetilir (aynı cümle aynı dalga; rastgele değil) */
export function dalga(tohum: string, n: number): number[] {
  let h = 2166136261;
  for (const c of tohum) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return Array.from({ length: n }, (_, i) => { h = Math.imul(h ^ (i + 1), 16777619); return 10 + (Math.abs(h) % 30); });
}
export function SesKahramani({ tohum, oynuyor = false, ilerleme = 0, yavas = false, kelime = false, kucuk = false, onCal, onYavas, onKelime }: {
  tohum: string; oynuyor?: boolean; ilerleme?: number; yavas?: boolean; kelime?: boolean; kucuk?: boolean;
  onCal: () => void; onYavas?: () => void; onKelime?: () => void;
}) {
  const cubuk = dalga(tohum, kucuk ? 26 : 24);
  const dolu = Math.round(Math.max(0, Math.min(1, ilerleme)) * cubuk.length);
  return (
    <div class={`kit kit-ses${kucuk ? " kucuk" : ""}${oynuyor ? " oynuyor" : ""}`} data-test="ses-kahramani">
      <button type="button" class="kit-ses-cal" data-test="medya-oynat" aria-label={oynuyor ? "Durdur" : "Dinle"} onClick={onCal}>
        <Simge ad={oynuyor ? "dur" : "oynat"} boy={kucuk ? 24 : 40} />
      </button>
      <div class="kit-dalga" aria-hidden="true">{cubuk.map((h, i) => <i key={i} class={i < dolu ? "dolu" : ""} style={{ height: `${kucuk ? h : h * 0.9}px` }} />)}</div>
      {kucuk && onYavas && <button type="button" class="kit-ikincil kucuk" aria-pressed={yavas} data-test="medya-yavas" onClick={onYavas}><Simge ad="saat" boy={16} /><span>Yavaş</span></button>}
      {!kucuk && (onYavas || onKelime) && <div class="kit-ses-alt">
        {onYavas && <button type="button" class="kit-ikincil kucuk" aria-pressed={yavas} data-test="yavas" onClick={onYavas}><Simge ad="saat" boy={16} /><span>Yavaş</span></button>}
        {onKelime && <button type="button" class="kit-ikincil kucuk" aria-pressed={kelime} data-test="kelime-kelime" onClick={onKelime}><Simge ad="yenile" boy={16} /><span>Kelime kelime</span></button>}
      </div>}
    </div>
  );
}

/* ---------- Sahne şeridi (HEDEF kural 1): görsel üstte kendi alanında; başlık ve dinle düz zeminli şeritte ---------- */
export function SahneSeridi({ gorsel, baslik, alt, onDinle, mekan }: { gorsel: ComponentChildren; baslik: string; alt?: string; onDinle?: () => void; mekan?: string }) {
  return (
    <figure class="kit kit-sahne" data-test="sahne-seridi" data-mekan={mekan}>
      <div class="kit-sahne-gorsel">{gorsel}</div>
      <figcaption class="kit-sahne-serit">
        <div class="kit-sahne-yazi"><b lang="de">{baslik}</b>{alt && <span>{alt}</span>}</div>
        {onDinle && <button type="button" class="kit-sahne-dinle" aria-label="Sahneyi dinle" data-test="dinle" onClick={onDinle}><Simge ad="hoparlor" boy={22} /></button>}
      </figcaption>
    </figure>
  );
}

/* ---------- Konuşan şeridi (HEDEF kural 2–3, hedef 5): karşıdakinin yüzü, adı ve yeri; yazı yüzün üstüne binmez ---------- */
/** Büyük biçim konuşmanın kahramanıdır (124 px yüz, altında ad ve yer); küçük biçim konuşma sürerken tek satırdır (44 px). */
export function KonusanSeridi({ kim, ad, yer, mekan, rol = "partner", kucuk = false, konusuyor = false, boy = 124, yatay = false }: {
  kim?: string | null; ad: string; yer?: string; mekan?: string; rol?: Rol; kucuk?: boolean; konusuyor?: boolean;
  /** büyük biçimde yüzün boyu */ boy?: number;
  /** büyük biçim yan yana (görev kartı gibi alçak yer): yüz solda, ad ve yer sağda */ yatay?: boolean;
}) {
  const yerAd = yer ?? (mekan && mekan in MEKANLAR ? MEKANLAR[mekan as keyof typeof MEKANLAR] : undefined);
  return (
    <div class={`kit kit-konusan${kucuk ? " kucuk" : yatay ? " yatay" : ""}`} data-test="sahne" data-kucuk={kucuk ? "1" : "0"} data-mekan={mekan}>
      <Yuz kim={kim} rol={rol} boy={kucuk ? 44 : boy} ad={ad} konusuyor={konusuyor} />
      <div class="kit-konusan-yazi"><b>{ad}</b>{yerAd && <span>{yerAd}</span>}</div>
    </div>
  );
}

/* ---------- Sonuç çekmecesi (HEDEF kural 4) ---------- */
export type SonucTur = "dogru" | "yanlis" | "bilgi";
export function SonucCekmecesi({ tur, baslik, alt, puan, seri, dogrusu, onNeden, onDevam, devamMetin, children, brezi = true, testler = {}, kutuEk, yardim }: {
  tur: SonucTur; baslik: string; alt?: string | null; puan?: number; seri?: number;
  /** yanlışta doğru cevap (Almanca) */
  dogrusu?: string | null; onNeden?: () => void; onDevam: () => void; devamMetin?: string; children?: ComponentChildren; brezi?: boolean;
  /** ekranın ölçü kancaları (kitap oynatıcısı eski adlarını korur) */ testler?: { puan?: string; seri?: string };
  /** puan ve seri kutularının yanında kare ek düğme (ör. tamamlanan cümleyi dinle); ana eylemin yeri değişmez */ kutuEk?: ComponentChildren;
  /** K-6b: ikincil yardım düğmeleri ("Öğretmene sor", "Bir tane daha"); hep ana eylemin hemen üstünde, aynı yerde */ yardim?: ComponentChildren;
}) {
  return (
    <section class={`kit kit-cekmece ${tur}`} data-test="geri-bildirim" data-tur={tur} role="status" aria-live="polite">
      {/* HEDEF kural 4: Brezi yalnız doğru anında, çekmecenin kenarında sevinir; yanlışta içeriğin üstüne binmez */}
      {brezi && tur === "dogru" && <span class="kit-cekmece-brezi"><Brezi poz="sevinen" boy={72} /></span>}
      <div class="kit-cekmece-bas">
        <span class="kit-cekmece-rozet" aria-hidden="true"><Simge ad={tur === "dogru" ? "tik" : tur === "yanlis" ? "kapat" : "ampul"} boy={28} /></span>
        <div class="kit-cekmece-yazi"><p class="kit-cekmece-baslik">{baslik}</p>{alt && <p class="kit-cekmece-alt">{alt}</p>}</div>
      </div>
      {dogrusu && <div class="kit-cekmece-dogrusu"><span>{tur === "bilgi" ? "Örnek cevap" : "Doğrusu"}</span><AlmancaMetin metin={dogrusu} baglam="liste" /></div>}
      {children}
      {(puan !== undefined || seri !== undefined) && <div class="kit-cekmece-kutular">
        {puan !== undefined && <span class="kit-cekmece-kutu altin" data-test={testler.puan ?? "puan"}><i class="kit-raute" aria-hidden="true" />{puan} puan</span>}
        {seri !== undefined && seri > 0 && <span class="kit-cekmece-kutu kehribar" data-test={testler.seri ?? "ust-uste"}><Simge ad="alev" boy={16} />{seri} üst üste</span>}
        {kutuEk}
      </div>}
      {yardim && <div class="kit-cekmece-yardim" data-test="yardim">{yardim}</div>}
      <div class="kit-cekmece-eylem">
        {onNeden && <button type="button" class="kit-ikincil" data-test="neden" onClick={onNeden}><Simge ad="soru" boy={18} /><span>Neden?</span></button>}
        <AnaEylem metin={devamMetin ?? (tur === "yanlis" ? "Anladım" : "Devam")} tur={tur === "bilgi" ? "eylem" : tur} onClick={onDevam} test="devam" />
      </div>
    </section>
  );
}

/* ---------- K-46a: neyin yanlış olduğu (sonuç çekmecesinin içi; bütün anahtar dökülmez) ---------- */
/**
 * Eşleştirmede yalnız yanlış eşlenen çiftler (öğrencinin eşlemesi üstü çizili → doğrusu; en çok `satir`, fazlası "ve N çift daha")
 * ve doğru çift sayısı; boşlukta öğrencinin yazdığı üstü çizili, yanında doğrusu (birden çok kabulde "ya da"); çoklu seçimde
 * "İşaretledin ama yanlış" ve "Kaçırdın". Almanca `lang="de"`.
 */
export function SonucAyrinti({ a, satir = 4, duzeltildi = false }: { a: Ayrinti; satir?: number;
  /** öğrenci yanlışını aynı adımda düzeltti: satırlar ilk denemede karıştırılanlardır */ duzeltildi?: boolean }) {
  if (a.tur === "esle") {
    const fazla = Math.max(0, a.yanlis.length - satir);
    return <div class="kit-cekmece-dogrusu kit-ayrinti" data-test="ayrinti" data-tur="esle" data-duzeltildi={duzeltildi ? "1" : undefined}>
      <span>{duzeltildi ? "İlk denemede karıştırdıkların" : "Yanlış eşlediklerin"}</span>
      <ul class="kit-ayrinti-liste">{a.yanlis.slice(0, satir).map((x) => <li key={x.sol} data-test="ayrinti-satir">
        <b lang="de">{x.sol}</b><span class="kit-ayrinti-cift"><s data-test="ayrinti-senin">{x.senin}</s><i aria-hidden="true">→</i><em data-test="ayrinti-dogrusu">{x.dogru}</em></span></li>)}</ul>
      {(fazla > 0 || a.dogruSayi > 0) && <p class="kit-ayrinti-alt">
        {fazla > 0 && <span data-test="ayrinti-fazla">ve {fazla} çift daha</span>}
        {a.dogruSayi > 0 && <span class="kit-ayrinti-iyi" data-test="ayrinti-dogru-sayi">{a.dogruSayi} çift {duzeltildi ? "ilk denemede " : ""}doğru</span>}</p>}
    </div>;
  }
  if (a.tur === "bosluk") return <div class="kit-cekmece-dogrusu kit-ayrinti" data-test="ayrinti" data-tur="bosluk">
    <span>Doğrusu</span>
    <p class="kit-ayrinti-cumle" lang="de">{a.once && <>{a.once} </>}<s data-test="ayrinti-senin">{a.senin}</s>{" "}
      {a.dogrular.map((d, i) => <span key={d}>{i > 0 && <span class="kit-ayrinti-veya" lang="tr"> ya da </span>}<em data-test="ayrinti-dogrusu">{d}</em></span>)}{a.fazla && " …"}
      {a.sonra && <> {a.sonra}</>}</p>
  </div>;
  return <div class="kit-cekmece-dogrusu kit-ayrinti" data-test="ayrinti" data-tur="sec">
    {a.yanlis.length > 0 && <p class="kit-ayrinti-satir" data-test="ayrinti-yanlis"><span>İşaretledin ama yanlış:</span> <s lang="de">{a.yanlis.join(", ")}</s></p>}
    {a.kacan.length > 0 && <p class="kit-ayrinti-satir" data-test="ayrinti-kacan"><span>Kaçırdın:</span> <em lang="de">{a.kacan.join(", ")}</em></p>}
  </div>;
}

/* ---------- Mikrofon (108 px halkalı; hazır, dinliyor, işliyor, izin yok) ---------- */
export type MikHal = "hazir" | "dinliyor" | "isliyor" | "izinYok";
const MIK_YAZI: Record<MikHal, [string, string]> = {
  hazir: ["Dokun ve cevap ver", "Konuşmaya başla"],
  dinliyor: ["Dinliyorum… bitince dokun", "Konuşmayı bitir"],
  isliyor: ["Anlamaya çalışıyorum", "İşleniyor"],
  izinYok: ["Mikrofon izni yok; yazarak cevap ver", "Mikrofon kapalı"],
};
export function Mikrofon({ hal = "hazir", onBas, yazi: ozel }: { hal?: MikHal; onBas: () => void; /** ekranın görevine göre alt yazı */ yazi?: string }) {
  const [yazi0, aria] = MIK_YAZI[hal];
  const yazi = ozel ?? yazi0;
  const pasif = hal === "isliyor" || hal === "izinYok";
  return (
    <div class={`kit kit-mik-alan ${hal}`} data-test="mikrofon" data-durum={hal}>
      <button type="button" class={`kit-mik ${hal}`} aria-label={aria} aria-disabled={pasif || undefined} aria-busy={hal === "isliyor" || undefined} onClick={() => { if (!pasif) onBas(); }}>
        {hal === "isliyor" ? <span class="kit-donen" aria-hidden="true" /> : <Simge ad={hal === "dinliyor" ? "dur" : "mik"} boy={40} />}
      </button>
      <p class="kit-mik-yazi" aria-live="polite">{yazi}</p>
    </div>
  );
}

/* ---------- Konfeti (HEDEF kural 6): Raute biçimli, üst yarıda, yazının arkasına düşmez ---------- */
const KONFETI_RENK = ["altin", "himmel", "wiese", "kehribar", "mor"] as const;
export function Konfeti({ adet = 22, tohum = "kutlama" }: { adet?: number; tohum?: string }) {
  const d = dalga(tohum, adet * 3);
  return <div class="kit-konfeti" aria-hidden="true" data-test="konfeti">
    {Array.from({ length: adet }, (_, i) => <i key={i} class={KONFETI_RENK[i % KONFETI_RENK.length]}
      style={{ left: `${(d[i * 3]! - 10) * 3.4}%`, top: `${(d[i * 3 + 1]! - 10) * 1.5}%`, transform: `rotate(${45 + d[i * 3 + 2]!}deg)`, animationDelay: `${(i % 7) * 90}ms` }} />)}
  </div>;
}
