/**
 * Bölüm sonu (alt çekmece: doğru oranı, puan sayımı, "bugünün üç cümlesi" seçimi) ve ünite sonu (tam ekran kutlama:
 * büyüyen Brezi ve sandık, puan sayımı; düzeltme md. 5). Puan sayacı durak sonunun sayacıdır (`useSayac`; "hareketi
 * azalt"ta değer hemen gelir, büyüme hareketi yoktur).
 */
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { TEST_ALANI_TR, ucSec, type Ozet, type TestPuani } from "../../core/kitapOyna.ts";
import type { UniteSonuOzeti } from "../../core/kitapYol.ts";
import { yuzdeEki } from "../../core/kitapYol.ts";
import { hedefCumlesi, tekHedef } from "../../core/kitapYonerge.ts";
import "./kutlama.css";
import { Brezi, Simge } from "../tasarim/index.ts";
import { useKatman } from "../tasarim/katman.ts";
import { Sandik } from "../gorev.tsx";
import { useSayac } from "../durakSonu.tsx";
import { efekt, hareketAzalt, kutlamaAcik } from "../../services/efekt.ts";
import { haptic } from "../../services/haptics.ts";
import { speak } from "../../services/speech.ts";

const sayi = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
const ISIK_TR = { yesil: "iyi", sari: "biraz daha", kirmizi: "tekrar et" } as const;
/** Test sonucu: kitap puanı ve eşik; A1'de üç alan ayrı (yeşil, sarı, kırmızı); geçilemezse açıkça söylenir (K-4b md. 5) */
export function TestSonucu({ t }: { t: TestPuani }) {
  return (
    <div class="kt-test" data-test="test-sonucu" data-gecti={t.gecti ? "1" : "0"} data-puan={t.puan} data-toplam={t.toplam} data-esik={t.esik}>
      <p class="kt-test-cumle" data-test="test-cumle">{t.gecti
        ? `Testi geçtin: ${sayi(t.puan)} / ${t.toplam} puan (geçmek için ${t.esik}).`
        : `Testi bu sefer geçemedin: ${sayi(t.puan)} / ${t.toplam} puan, geçmek için ${t.esik} gerekiyor. Eksik kalan alıştırmalara dönüp yeniden dene.`}</p>
      {t.alanlar.length > 0 && <ul class="kt-test-alan" data-test="test-alanlar">
        {t.alanlar.map((a) => <li key={a.alan} data-alan={a.alan} data-isik={a.isik}><span class={`kt-isik ${a.isik}`} aria-hidden="true" /><b>{TEST_ALANI_TR[a.alan]}</b><span>{sayi(a.puan)} / {a.toplam}</span><span class="kt-not">{ISIK_TR[a.isik]}</span></li>)}
      </ul>}
    </div>
  );
}

/** Bölüm ve gün sonunda ilk karede yazılan puan (sayaç 0'dan başlamaz; K-6c3 Ek 6) */
export const gunSonuPuani = (o: Pick<Ozet, "puan">) => Math.max(0, Math.round(o.puan));

/** K-12 md. 2: Brezi'nin bölüm ve gün sonundaki tepkisi */
export type BolumTepki = "hepsi" | "karisik" | "zor";
export function bolumTepkisi(oran: number, gecti?: boolean): BolumTepki {
  if (gecti === false || oran < 0.6) return "zor";
  return oran >= 0.999 ? "hepsi" : "karisik";
}
const TEPKI_POZ = { hepsi: "sevinen", karisik: "isaretEden", zor: "cesaretVeren" } as const;

/**
 * Bölüm ve gün sonu (K-12 md. 2): tam ekran, boş örtü yok. Üstte Brezi tam görünür ve sonuca göre tepki verir, puan uçar,
 * üst üste gün rozeti; Almanca başlık en büyük yazı; ilk denemede doğru ve puan; test varsa kitabın puanı; "bugünün üç
 * cümlesi" Almanca 20 px kartlarla (seçilenler yarın tekrar gelir); tek ana eylem. Geri, Esc ve Kapat `onKapat`.
 */
export function BolumSonu({ baslik, ust = "Bölüm bitti", o, test, cumleler, secili: ilk = [], sonraki, sonrakiMetin = "Sonraki bölüm", onBitir, onKapat, yerinde = false, not, seri = 0 }: {
  baslik: string; o: Ozet; cumleler: string[]; secili?: string[]; /** K-5: tek satır not (yedek hatırlatması) */ not?: ComponentChildren;
  /** başlığın üstündeki kısa Türkçe satır ("3. gün bitti") */ ust?: string;
  /** TEST adımı varsa kitap puanı */ test?: TestPuani | null; sonrakiMetin?: string;
  /** sıradaki bölüm varsa düğme metni */ sonraki?: string | null;
  /** üst üste çalışılan gün (2 ve üstünde rozet) */ seri?: number;
  onBitir: (uc: string[]) => void; onKapat?: () => void; yerinde?: boolean;
}) {
  const [uc, setUc] = useState<string[]>(ilk.length ? ilk : cumleler.slice(0, 3));
  const yuzde = Math.round(o.oran * 100);
  // K-6c3 (Ek 6): puan ilk karede gerçek değeriyle yazılır. Sayaç 0'dan saydığında ekran açıldığı an (yürüyüşte okunan, kutlama
  // sesi ve konfetiyle ana iş parçacığı meşgulken uzayan ilk kareler) "0 puan" yazıyordu; hareket uçan "+N"dadır.
  const puan = gunSonuPuani(o);
  const tepki = bolumTepkisi(o.oran, test ? test.gecti : o.gecti);
  const kok = useKatman<HTMLDivElement>(!yerinde, onKapat);
  const hareket = !yerinde && kutlamaAcik() && !hareketAzalt();
  useEffect(() => { if (yerinde) return; if (tepki === "hepsi") { efekt("kutlama"); haptic("kutlama"); } else haptic("centik"); }, []);
  // uzun ekranda (iPhone 16 Pro Max, 956 px) sahne büyür; Brezi aynı kalırsa üstünde ve altında 120 px'i aşan boş bant kalıyordu
  const uzunEkran = typeof window !== "undefined" && window.innerHeight >= 940;
  return (
    <div class={`ds kk-bolum${yerinde ? " yerinde" : ""}`} data-test="bolum-ozet-kok" data-tepki={tepki} role="dialog" aria-modal={yerinde ? undefined : "true"}
      aria-label={`${baslik}: ${ust}`} tabIndex={-1} ref={kok}>
      {onKapat && <button type="button" class="ds-ikon-dugme kk-kapat" aria-label="Kapat" data-test="bolum-kapat" onClick={onKapat}><Simge ad="kapat" boy={22} /></button>}
      <div class={`kk-bolum-sahne ${tepki}`}>
        {kutlamaAcik() && <div class="kk-brezi" data-test="brezi" data-poz={TEPKI_POZ[tepki]}><Brezi poz={TEPKI_POZ[tepki]} boy={cumleler.length > 3 ? 176 : cumleler.length ? 220 : uzunEkran ? 304 : 272} /></div>}
        {o.puan > 0 && hareket && <span class="kk-ucan" aria-hidden="true">+{o.puan}</span>}
        {seri >= 2 && <span class="kk-seri" data-test="seri-rozet"><Simge ad="alev" boy={18} />{seri} gün üst üste</span>}
      </div>
      <div class="kk-bolum-govde">
        <p class="kk-ust">{ust}</p>
        <h1 class="kk-kutlama-baslik kucuk" lang="de">{baslik}</h1>
        <div class="kk-ozet" data-test="bolum-ozet">
          <div><b data-test="oran">%{yuzde}</b><span>ilk denemede doğru</span></div>
          <div class="puan"><b data-test="puan" data-puan={o.puan}><Simge ad="puan" boy={20} />{puan}</b><span>puan</span></div>
        </div>
        {test && <TestSonucu t={test} />}
        {cumleler.length > 0 && <section class="kk-uc-alan" aria-label="Bugünün üç cümlesi">
          <h2>Bugünün üç cümlesi <small>seçtiklerin yarın karşına çıkacak</small></h2>
          {cumleler.length > 3 && <p class="kk-uc-ipucu" data-test="uc-ipucu">{uc.length >= 3 ? "Değiştirmek için başka bir cümleye dokun." : `${3 - uc.length} cümle daha seçebilirsin.`}</p>}
          <div class="kt-uc kk-uc" role="group" aria-label="Bugünün üç cümlesi" data-test="uc-cumle">
            {cumleler.map((c) => <button type="button" key={c} lang="de" aria-pressed={uc.includes(c)}
              onClick={() => { haptic("selection"); if (!uc.includes(c)) void speak(c, "de"); setUc(ucSec(uc, c)); }}>{uc.includes(c) && <Simge ad="tik" boy={20} />}{c}</button>)}
          </div>
        </section>}
        {not}
      </div>
      <div class="kk-eylem">
        <button type="button" class="btn primary kt-birincil" data-test="bolum-bitir" onClick={() => onBitir(uc)}>{sonraki ? sonrakiMetin : "Bitir"}</button>
      </div>
    </div>
  );
}

/** Kitap yüzdesi halkası (ünite sonu ve Yol üstü): dolu yay hareketle gelir, "hareketi azalt"ta sabit */
export function KitapHalkasi({ yuzde, boy = 96, etiket = "kitabın" }: { yuzde: number; boy?: number; etiket?: string }) {
  const r = 42, c = 2 * Math.PI * r, y = Math.max(0, Math.min(100, Math.round(yuzde)));
  return (
    <div class="kk-halka" style={{ width: boy, height: boy }} data-test="kitap-halkasi" data-yuzde={y} role="img" aria-label={`${etiket} ${yuzdeEki(y)} sende`.trim()}>
      <svg viewBox="0 0 100 100" width={boy} height={boy} aria-hidden="true">
        <circle cx="50" cy="50" r={r} class="kk-halka-iz" />
        <circle cx="50" cy="50" r={r} class="kk-halka-dolu" style={{ strokeDasharray: c, "--bos": c * (1 - y / 100), "--tam": c } as Record<string, string | number>} />
      </svg>
      <span aria-hidden="true"><b>%{y}</b><small>{etiket}</small></span>
    </div>
  );
}

const KONFETI_RENK = ["var(--kk-altin)", "var(--himmel)", "var(--wiese)", "var(--brezel)", "var(--kk-mor)", "var(--rot)"];
/** Raute biçimli konfeti (hedef kural 6): üst yarıda, yazının arkasına düşmez; hareketle düşer, "hareketi azalt"ta yerinde durur */
function Konfeti({ hareket }: { hareket: boolean }) {
  return <div class={`kk-konfeti${hareket ? " duser" : ""}`} aria-hidden="true">{Array.from({ length: 24 }, (_, i) => {
    const x = (i * 83 + 17) % 400, y = (i * 53 + 11) % 300, k = 8 + (i % 4) * 2;
    return <i key={i} style={{ left: `${x}px`, top: `${y}px`, width: `${k}px`, height: `${k}px`, "--r": `${45 + (i * 23) % 40}deg`, "--g": `${(i % 8) * 70}ms`, background: KONFETI_RENK[i % KONFETI_RENK.length] } as Record<string, string>} />;
  })}</div>;
}

export interface UniteSonuVeri {
  /** ünite numarası ("Ünite 3") */ unite?: number;
  /** ilk denemede doğru %, kelime, kurulan cümle, hedefler, test */ ozet?: UniteSonuOzeti;
  /** kitabın yüzde kaçı bitti */ kitapYuzde?: number;
  /** K-6c3: ünite sonu karışık tekrarın sonucu; varsa üçüncü sayı "eski konulardan 10/12" olur */ karisik?: { dogru: number; toplam: number };
}
/**
 * K-12 md. 1: ünite sonu tam ekran kutlama. Üst yarı: büyük Brezi ve açılan sandık (600–900 ms), puan sayar, konfeti, başarı
 * titreşimi. Altta Almanca ünite adı (en büyük yazı), kitap halkası ve üç sayı, "artık yapabiliyorsun" tikli hedefler; tek ana
 * eylem (sıradaki ünite), ikincil eylem (hatalarımı temizle). Test eşiğinin altında: Brezi cesaret verir, sandık kapalı kalır,
 * ana eylem testi yeniden açar. `yerinde`: katalog ve tabaka (hareketsiz, son kare).
 */
export function UniteSonu({ baslik, puan, onGec, yerinde = false, unite, birimAdi = "Ünite", ozet, kitapYuzde, karisik, anaMetin = "Sıradaki ünite", onIkincil, ikincilMetin = "Hatalarımı temizle",
  testBaslik, onTest }: {
  baslik: string; puan: number; onGec: () => void; yerinde?: boolean; anaMetin?: string; /** A1 "Ders", A2 "Ünite" */ birimAdi?: string;
  onIkincil?: () => void; ikincilMetin?: string;
  /** eşik altı hâlinin ana eylemi: test bölümünün Almanca adı ve açılışı */ testBaslik?: string; onTest?: () => void;
} & UniteSonuVeri) {
  const kaldi = !!ozet?.test && !ozet.test.gecti;
  const hareket = !yerinde && kutlamaAcik() && !hareketAzalt();
  const [evre, setEvre] = useState<"gel" | "salla" | "acik">(yerinde || !hareket ? "acik" : "gel");
  const kok = useKatman<HTMLDivElement>(!yerinde, onGec);
  useEffect(() => {
    if (yerinde) return;
    if (kaldi) { haptic("selection"); return; }
    if (!hareket) { efekt("kutlama"); haptic("kutlama"); return; }
    const t1 = setTimeout(() => setEvre("salla"), 250);
    const t2 = setTimeout(() => { setEvre("acik"); efekt("kutlama"); haptic("kutlama"); }, 900);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);
  const acik = evre === "acik" && !kaldi;
  const n = useSayac(acik ? puan : 0);
  const brezi = kutlamaAcik();
  const hedef = ozet ? tekHedef(ozet.hedefler) : "";
  return (
    <div class={`ds kk-unite${yerinde ? " yerinde" : ""}${kaldi ? " kaldi" : ""}`} data-test="unite-sonu" data-hal={kaldi ? "kaldi" : "gecti"} data-evre={evre}
      role="dialog" aria-modal={yerinde ? undefined : "true"} aria-label={`${baslik}: ünite bitti`} tabIndex={-1} ref={kok}>
      {!kaldi && (acik || !hareket) && <Konfeti hareket={hareket} />}
      <div class="kk-sahne">
        <span class="kk-hale" aria-hidden="true" />
        {brezi && <div class="kk-brezi" data-test="brezi" data-poz={kaldi ? "cesaretVeren" : "sevinen"}><Brezi poz={kaldi ? "cesaretVeren" : "sevinen"} boy={172} /></div>}
      </div>
      <div class="kk-govde">
        <p class="kk-ust">{unite ? `${birimAdi} ${unite} ` : ""}{kaldi ? "· test eşiğin altında" : "tamam"}</p>
        <h1 class="kk-kutlama-baslik" lang="de" data-test="unite-baslik">{baslik}</h1>
      </div>
      {kaldi && ozet?.test
        ? <p class="kk-hap notr" data-test="unite-esik"><span class={`kk-sandik ${evre}`} data-test="sandik" data-durum="kilitli"><Sandik durum="kilitli" boy={30} /></span>
          <span>Test {sayi(ozet.test.puan)} / {ozet.test.toplam} · geçmek için {ozet.test.esik}</span></p>
        : <p class="kk-hap" data-test="unite-puan" data-puan={puan}>
          <span class={`kk-sandik ${evre}`} data-test="sandik" data-durum={acik ? "acik" : "hazir"}><Sandik durum={acik ? "acik" : "hazir"} boy={34} /></span>
          <b aria-hidden="true" class="kk-arti">{n} puan</b><span class="sr-only">{`${puan} puan topladın`}</span></p>}
      {ozet && <div class="kk-kutular" data-test="unite-sayilar">
        <div class="yesil"><b>%{ozet.ilkDogru}</b><span>ilk denemede</span></div>
        <div class="mavi"><b>{ozet.kelime}</b><span>yeni kelime</span></div>
        {karisik
          ? <div class="mor" data-test="unite-karisik" data-dogru={karisik.dogru} data-toplam={karisik.toplam}><b>{karisik.dogru}/{karisik.toplam}</b><span>eski konulardan</span></div>
          : <div class="mor"><b>{ozet.cumle}</b><span>cümle kurdun</span></div>}
      </div>}
      {(kitapYuzde !== undefined || hedef) && <section class="kk-kitap" data-test="unite-hedefler" aria-label={kaldi ? "Testi geçince tamam" : "Artık yapabiliyorsun"}>
        {kitapYuzde !== undefined && <KitapHalkasi yuzde={kitapYuzde} boy={64} etiket="" />}
        <div>
          <p class="kk-kitap-bas">{kitapYuzde !== undefined ? `Kitabın ${yuzdeEki(kitapYuzde)} sende` : kaldi ? "Testi geçince tamam" : "Artık yapabiliyorsun"}</p>
          {hedef && <p class="kk-kitap-alt">{kaldi ? `Testi geçince ${hedefCumlesi(hedef, "yeterlilikGelecek", false)}` : `Artık ${hedefCumlesi(hedef, "yeterlilik", false)}`}</p>}
        </div>
      </section>}
      <div class="kk-bosluk" />
      <div class="kk-eylem">
        {kaldi && onTest
          ? <>
            <button type="button" class="btn primary kt-birincil kk-ana" data-test="unite-tekrar" onClick={onTest}><span><span lang="de">{(testBaslik ?? "Test").trim()}</span> yeniden</span></button>
            <button type="button" class="kk-ikincil" data-test="unite-devam" onClick={onGec}>Yola dön</button>
          </>
          : <>
            <button type="button" class="btn primary kt-birincil kk-ana" data-test="unite-devam" onClick={onGec}>{anaMetin}</button>
            {onIkincil && <button type="button" class="kk-ikincil" data-test="unite-hata" onClick={onIkincil}>{ikincilMetin}</button>}
          </>}
      </div>
    </div>
  );
}
