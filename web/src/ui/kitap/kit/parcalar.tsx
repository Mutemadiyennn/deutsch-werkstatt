/**
 * Hedef kiti, temel parçalar (K-13 md. 1; HEDEF "Değişmez parçalar"). Saf sunum: iç durum yalnız açılır yönergede; olay çağırana
 * bildirilir. Stil yalnız `kit.css`'te ve yalnız belirteçlerle. Bundan sonraki ekranlar bu parçaları kullanır, kendi stilini yazmaz.
 */
import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { Simge, type SimgeAd } from "../../tasarim/simge.tsx";
import { dugmeBoyut, metinGenisligi, tuvalOlcer, type Olcer } from "./almancaBoyut.ts";
import "./kit.css";
import "./yonergeDili.css";
import { kalipParcala, type KalipYeri, type YonergeKalibi } from "../../../core/yonergeSozluk.ts";
import type { YonergeKip } from "../../../core/yonergeDili.ts";

/* ---------- Üst sıra: kapat · çentikli ilerleme · seri rozeti ---------- */
export type UstSiraP = {
  /** 0..1 */
  ilerleme: number;
  /** bölüm sınırları, 0..1 (Raute çentiği; geçilen altın) */
  centikler?: number[];
  seri: number;
  /** seri bu adımda arttı: rozet dolu turuncu */
  seriArtti?: boolean;
  /** son cevap doğru: çubuk yeşil ve parlak */
  dogru?: boolean;
  /** kapat düğmesi; `href` verilirse bağlantı olur (kabuk: dersten çıkış adresi) */
  onKapat?: () => void;
  href?: string;
  /** ekran okuyucu için "26 adımın 10'u" */
  etiket?: string;
  /** çubuğun kabı: kabuk ölçü kancaları (data-test, data-seri, data-centik) ve kutlama sınıfları buradan verilir */
  cubuk?: { test?: string; sinif?: string; seriParilti?: boolean; centikGecti?: boolean; centikSinif?: string };
  /** seri rozetinden sonra (kabukta adım menüsü) */
  ek?: ComponentChildren;
};
export function UstSira({ ilerleme, centikler = [], seri, seriArtti = false, dogru = false, onKapat, href, etiket, cubuk = {}, ek }: UstSiraP) {
  const yuzde = Math.round(Math.max(0, Math.min(1, ilerleme)) * 100);
  const kapat = href
    ? <a class="kit-kapat" href={href} aria-label="Dersi kapat" data-test="kapat"><Simge ad="kapat" boy={20} /></a>
    : <button type="button" class="kit-kapat" aria-label="Dersi kapat" data-test="kapat" onClick={() => onKapat?.()}><Simge ad="kapat" boy={20} /></button>;
  const ek2 = cubuk.centikSinif ? ` ${cubuk.centikSinif}` : "";
  return (
    <div class="kit kit-ust" data-test="kit-ust">
      {kapat}
      <div class={`kit-cubuk-sar${cubuk.sinif ? ` ${cubuk.sinif}` : ""}${cubuk.seriParilti ? " seri" : ""}${cubuk.centikGecti ? " centik-gecti" : ""}`}
        data-test={cubuk.test} data-tur={cubuk.test ? "cubuk" : undefined} data-seri={cubuk.seriParilti ? "1" : undefined} data-centik={cubuk.centikGecti ? "gecti" : undefined}>
        <div class="kit-cubuk" role="progressbar" aria-label={etiket ?? "Bölüm ilerlemesi"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={yuzde}>
          <div class={`kit-cubuk-dolu${dogru ? " dogru" : ""}`} style={{ width: `${yuzde}%` }} />
          {centikler.map((c) => <i key={c} class={`kit-centik${c * 100 <= yuzde ? " gecildi" : ""}${ek2}`} style={{ left: `calc(${c * 100}% - 7px)` }} aria-hidden="true" />)}
        </div>
      </div>
      <SeriRozeti seri={seri} artti={seriArtti} />
      {ek}
    </div>
  );
}
export function SeriRozeti({ seri, artti = false }: { seri: number; artti?: boolean }) {
  return <span class={`kit-seri${artti ? " artti" : ""}`} data-test="seri" role="img" aria-label={`Seri ${seri}`}>
    <Simge ad="alev" boy={16} /><span aria-hidden="true">{seri}</span></span>;
}

/* ---------- Yönerge: bölüm rozeti + tek satır; Almancası başlığa dokununca, uyarlama bilgi simgesinin arkasında ---------- */
/** başlık tek satıra sığsın diye 24 → 20 px; 20'de de sığmazsa 17 px ve en çok iki satır (kesilmez; kitap yönergesi uzun olabilir) */
export function yonergeBoyut(metin: string, genislik: number, olcer: Olcer = metinGenisligi): { px: 24 | 20 | 17; tekSatir: boolean } {
  for (const px of [24, 20] as const) if (olcer(metin, px) <= genislik) return { px, tekSatir: true };
  return { px: 17, tekSatir: olcer(metin, 17) <= genislik };
}
/**
 * Başlık tek satır (K-13 md. 4): tek cümleli ama virgülle bağlanmış yönerge 17 px'te de tek satıra sığmıyorsa ("Sorulara sesli cevap
 * ver, kaydını dinle.") virgül sınırından ikiye ayrılır: sığan en uzun baş başlık olur (noktayla), kalan cümle başlığın altındaki
 * düz satıra büyük harfle geçer. Sığan virgül sınırı yoksa başlık olduğu gibi kalır (17 px, en çok iki satır).
 */
export function baslikSigdir(baslik: string, devam: string | null, genislik: number, olcer: Olcer = metinGenisligi): { baslik: string; devam: string | null } {
  if (yonergeBoyut(baslik, genislik, olcer).tekSatir) return { baslik, devam };
  const son = /[.!?]$/u.exec(baslik)?.[0] ?? ".";
  // sınırlar: virgül ve noktalı virgül; baş en az iki kelime ve 8 harf ("A, B ve C'deki…" "A." diye bölünmez). İki nokta sınır değil:
  // "Videoyu izle: …" bölününce alt satır iki satıra uzuyor, 375×667'de video + kırpım + döküm olan konuşma adımında gövde eziliyordu
  const sinirlar = [...baslik.matchAll(/[,;]\s+/gu)].map((m) => ({ i: m.index!, n: m[0].length })).reverse();
  for (const { i, n } of sinirlar) {
    const bas0 = baslik.slice(0, i);
    if (bas0.length < 8 || bas0.trim().split(/\s+/u).length < 2) continue;
    // K-74 md. 4: sayı listesi ("1., 3. ve 4. konuşmanın", "fotoğraf 3, 4, 7 ve 8") madde imi ya da cümle sonu değildir: "…yaz: 1.." diye bölünmez
    if (/\d\.$/u.test(bas0) || /^\d/u.test(baslik.slice(i + n))) continue;
    // K-97: sayma listesinin virgülü cümle sınırı değildir ("Bu benim: ad, ülke, şehir ve dil satırlarını doldur" → "Bu benim: ad, ülke." diye
    // bölünüyor, anlam kopuyordu; "…çözeceğiz: kelime, dil bilgisi ve iletişim", "…aç: A1 kitabı, Lektion 1, Film 2" de öyle). Liste öğesi:
    // virgülden önceki parça en çok iki sözcük ve (başlıkta ondan önce iki nokta var, ya da sonraki parça da kısa, ya da "ve / ya da" ile bitiyor).
    const onceki = bas0.slice(Math.max(bas0.lastIndexOf(","), bas0.lastIndexOf(";"), bas0.lastIndexOf(":")) + 1).trim();
    const sonraki = (/^[^,;]*/u.exec(baslik.slice(i + n))?.[0] ?? "").replace(/[.!?]+$/u, "").trim();
    const soz = (x: string) => x.split(/\s+/u).filter(Boolean).length;
    if (soz(onceki) <= 2 && (bas0.includes(":") || soz(sonraki) <= 2 || /^(\S+\s+){0,2}(ve|veya|ya da|und|oder)\s/u.test(`${sonraki} `))) continue;
    // K-106 md. 2: Almanca tırnak („…“) içindeki virgül sınır değildir; "x, y ya da z" sayımı bölünmez ("…boşluğa er, Sie ya da Sie yaz");
    // soru cümlesinin içindeki virgül de sınır değildir ("A nasıl, B nasıl?" ilk yarısı noktalı düz cümleye dönüyordu)
    const tirnak = bas0.lastIndexOf("„");
    if (tirnak >= 0 && !/[“”]/u.test(bas0.slice(tirnak + 1))) continue;
    if (/^(\S+\s+){0,2}(ya da|veya|oder)\s/u.test(`${sonraki} `)) continue;
    if (/^[^.!?]*\?/u.test(baslik.slice(i + n))) continue;
    const bas = /[.!?]$/u.test(bas0) ? bas0 : `${bas0}.`;
    if (!yonergeBoyut(bas, genislik, olcer).tekSatir) continue;
    let kalan = baslik.slice(i + n);
    if (!/[.!?]$/u.test(kalan)) kalan += son;
    kalan = kalan.charAt(0).toLocaleUpperCase("tr") + kalan.slice(1);
    return { baslik: bas, devam: devam ? `${kalan} ${devam}` : kalan };
  }
  return { baslik, devam };
}
export function Yonerge({ harf, baslik: baslik0, de, uyarlama, devam: devam0 = null, kip = "turkce", kaliplar = [], cip = [], onTurkce }: { harf?: string | null; baslik: string; de?: string | null; uyarlama?: string | null;
  /** uzun yönergenin başlıktan sonraki kısmı: düz yazı, başlığın altında (K-13 Ek md. 4d) */ devam?: string | null;
  /** K-41a: `turkce` bugünkü hâl · `iki_dil` Almanca üstte, Türkçesi altında soluk tek satır · `almanca_once` yalnız Almanca, dokununca Türkçesi */ kip?: YonergeKip;
  /** K-41a: Almanca yönergede geçen sözlük kalıpları (noktalı altçizgi; yalnız `almanca_once`) */ kaliplar?: readonly KalipYeri[];
  /** K-41a: Türkçesi çipte duran kalıplar (ilk beş görüş) */ cip?: readonly YonergeKalibi[];
  /** K-41a: öğrenci Türkçesini açtı (ölçü kaydı) */ onTurkce?: () => void }) {
  const [acik, setAcik] = useState<null | "de" | "not">(null);
  const degis = (k: "de" | "not") => setAcik((a) => (a === k ? null : k));
  const ref = useRef<HTMLDivElement>(null);
  const [olcu, setOlcu] = useState<{ w: number; o: Olcer }>({ w: 300, o: metinGenisligi });
  useLayoutEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>(".kit-baslik");
    if (!el || typeof getComputedStyle === "undefined") return;
    const st = getComputedStyle(el);
    const o = tuvalOlcer(st.fontFamily, 900, -0.2);
    const al = () => { if (el.clientWidth > 0) setOlcu({ w: el.clientWidth, o }); };
    al();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(al); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const almanca = kip !== "turkce" && !!de?.trim();
  const sig = almanca ? { baslik: baslik0, devam: devam0 } : baslikSigdir(baslik0, devam0, olcu.w, olcu.o);
  const baslik = sig.baslik, devam = sig.devam;
  // K-41a: Almanca yönerge aynı yerde ve aynı boy kuralıyla; 17 px'te de sığmıyorsa iki satır ve üç nokta, dokununca tamamı
  const b = yonergeBoyut(almanca ? de! : baslik, olcu.w, olcu.o);
  const trTam = [baslik0, devam0].filter(Boolean).join(" ");
  const turkceAc = () => { if (acik !== "de") onTurkce?.(); degis("de"); };
  const yazi = almanca
    ? <h1 class="kit-baslik-yazi" lang="de" data-test="yonerge" data-kip={kip} data-px={b.px} style={{ fontSize: `${b.px}px` }}>
      <button type="button" class="kit-baslik-dugme yd-de" aria-expanded={acik === "de"} aria-label={acik === "de" ? undefined : `${de} (Türkçesi için dokun)`}
        data-test="yonerge-baslik" data-kisa={acik !== "de" && !b.tekSatir ? "1" : undefined} onClick={turkceAc}>
        <span class="yd-de-metin">{kalipParcala(de!, kip === "almanca_once" ? kaliplar : []).map((p, i) => (p.kalip ? <span key={i} class="yd-kalip" data-test="yonerge-kalip">{p.metin}</span> : p.metin))}</span>
      </button></h1>
    : <h1 class="kit-baslik-yazi" data-test="yonerge" data-kip="turkce" data-px={b.px} style={{ fontSize: `${b.px}px` }}>
      {de ? <button type="button" class="kit-baslik-dugme" aria-expanded={acik === "de"} data-test="yonerge-baslik" onClick={() => degis("de")}>{baslik}</button> : baslik}</h1>;
  // çip: ilk beş görüşte; Türkçesi açıkken bütün kalıplar (kalıba dokununca yine görünür)
  const cipler = kip === "almanca_once" ? (acik === "de" ? kaliplar.map((k) => k.kalip) : cip) : [];
  return (
    <div class="kit kit-yonerge" data-test="kit-yonerge" data-kip={almanca ? kip : "turkce"} ref={ref}>
      <div class="kit-yonerge-sira">
        {harf && <span class="kit-bolum" data-test="bolum-rozeti" data-uzun={harf.length > 1 ? "1" : undefined} aria-label={`Bölüm ${harf}`}>{harf}</span>}
        <div class="kit-baslik">{yazi}</div>
        {uyarlama && <button type="button" class="kit-bilgi" aria-label="Kitaptan farkı" aria-expanded={acik === "not"} data-test="uyarlama-ac" onClick={() => degis("not")}><Simge ad="soru" boy={20} /></button>}
      </div>
      {/* iki dil: Türkçe satır yalnız metindir (44 pt altı dokunma hedefi olmasın); başlığa dokununca ikisi de tam açılır */}
      {almanca && kip === "iki_dil" && <p class="yd-tr" data-acik={acik === "de" ? "1" : undefined} data-test="yonerge-tr-satir">{trTam}</p>}
      {!almanca && devam && <p class="kit-yonerge-devam" data-test="yonerge-devam">{devam}</p>}
      {!almanca && acik === "de" && de && <p class="kit-yonerge-ek" lang="de" data-test="yonerge-de">{de}</p>}
      {almanca && kip === "almanca_once" && acik === "de" && <p class="kit-yonerge-ek" data-test="yonerge-tr">{trTam}</p>}
      {/* tek küçük çip, kalıpların Türkçesi yönergedeki sırayla (Almancası başlıkta altı çizili; çipte yinelenmez) */}
      {cipler.length > 0 && <div class="yd-cipler"><span class="yd-cip" data-test="yonerge-cip" aria-label={cipler.map((k) => `${k.de}: ${k.tr}`).join(", ")}>
        {cipler.map((k, i) => <span key={k.id} data-kalip={k.id}>{i ? " · " : ""}{k.tr}</span>)}</span></div>}
      {acik === "not" && uyarlama && <p class="kit-yonerge-ek" data-test="uyarlama">{uyarlama}</p>}
    </div>
  );
}

/* ---------- Ana eylem ve ikincil düğme ---------- */
export type EylemTur = "eylem" | "dogru" | "yanlis";
/** Tam genişlik 60 px, köşe 20, altında 5 px koyu kenar. Boşken soluk ve aynı yazıyla. Yazı tek satır (17 → 15 px). */
export function AnaEylem({ metin = "Kontrol et", hazir = true, tur = "eylem", onClick, test = "kontrol", genislik = 350 }: {
  metin?: string; hazir?: boolean; tur?: EylemTur; onClick: () => void; test?: string; genislik?: number;
}) {
  return <button type="button" class={`kit kit-ana ${tur}${hazir ? "" : " bos"}`} data-test={test} data-hazir={hazir ? "1" : "0"} aria-disabled={!hazir || undefined}
    style={{ fontSize: `${dugmeBoyut(metin, genislik - 40)}px` }} onClick={() => { if (hazir) onClick(); }}>{metin}</button>;
}
export function IkincilDugme({ metin, simge, onClick, basili, test, kucuk = false }: {
  metin: string; simge?: SimgeAd; onClick: () => void; basili?: boolean; test?: string; kucuk?: boolean;
}) {
  return <button type="button" class={`kit kit-ikincil${kucuk ? " kucuk" : ""}`} aria-pressed={basili} data-test={test} onClick={onClick}>
    {simge && <Simge ad={simge} boy={kucuk ? 16 : 20} />}<span>{metin}</span></button>;
}

/* ---------- Çip, karo, yuva (kabartmalı) ---------- */
export type CipTur = "notr" | "dogru" | "secili" | "soluk";
/** `ek`: çipin sonunda soluk ek yazı (eşleştirmede bulunan Türkçe karşılık); `kapali`: dokunulmaz (çözüldü ya da eşi yok); `kanca`: test sınıfı */
export function Cip({ metin, tur = "notr", simge, onClick, de = false, test, ek, kapali = false, veri, kanca = "" }: { metin: string; tur?: CipTur; simge?: SimgeAd; onClick?: () => void; de?: boolean; test?: string;
  ek?: string | null; kapali?: boolean; veri?: Veri; kanca?: string }) {
  const ic = <>{(simge ?? (tur === "dogru" ? "tik" : undefined)) && <Simge ad={(simge ?? "tik") as SimgeAd} boy={14} />}<span lang={de ? "de" : undefined}>{metin}</span>
    {ek && <span class="kit-cip-ek" lang="tr">{ek}</span>}</>;
  const sinif = `kit kit-cip ${tur}${kanca ? ` ${kanca}` : ""}`;
  return onClick
    ? <button type="button" class={sinif} data-test={test} aria-pressed={tur === "secili"} disabled={kapali} {...veri} onClick={onClick}>{ic}</button>
    : <span class={sinif} data-test={test} {...veri}>{ic}</span>;
}
export type KaroDurum = "normal" | "secili" | "soluk" | "yerlesti";
/** Harf ya da kelime karosu. `soluk`: seçilip yerine kesik çizgili boşluk kalmış (dokunulmaz). `egim` derece (oyun tahtası). */
/** `veri`: ekranın kancaları (`data-*`; e2e ve tabaka testleri), parçanın görünüşünü değiştirmez */
export type Veri = Record<`data-${string}`, string | number | undefined>;
export function Karo({ metin, durum = "normal", egim = 0, onClick, test, buyuk = false, kelime = false, veri, kanca = "" }: { metin: string; durum?: KaroDurum; egim?: number; onClick?: () => void; test?: string; buyuk?: boolean;
  /** kelime karosu (boşluğa giden kelime havuzu): 52 px, 21 px yazı; üç kelime tek sırada kalır */ kelime?: boolean; veri?: Veri;
  /** ekranın test sınıfı (ör. `kt-tas`); stil taşımaz */ kanca?: string }) {
  const k = `${kelime ? " kelime" : ""}${kanca ? ` ${kanca}` : ""}`;
  /* seçilip yerine kesik boşluk kalmış karo düğme değildir (dokunulmaz, okunmaz); ölçüsünü gizli yazı tutar */
  if (durum === "soluk") return <span class={`kit kit-karo soluk${buyuk ? " buyuk" : ""}${k}`} data-test={test} aria-hidden="true"><span class="kit-gizli">{metin}</span></span>;
  return <button type="button" class={`kit kit-karo ${durum}${buyuk ? " buyuk" : ""}${k}`} lang="de" data-test={test} aria-pressed={durum === "secili"} {...veri}
    style={egim ? { transform: `rotate(${egim}deg)` } : undefined} onClick={() => onClick?.()}>{metin}</button>;
}
export type YuvaDurum = "bos" | "aktif" | "dolu" | "dogru" | "yanlis";
export function Yuva({ metin, durum = metin ? "dolu" : "bos", onClick, test, buyuk = false, veri, etiket }: { metin?: string | null; durum?: YuvaDurum; onClick?: () => void; test?: string; buyuk?: boolean; veri?: Veri;
  /** dolu yuvanın ekran okuyucu adı (ör. "geri al") */ etiket?: string }) {
  return <button type="button" class={`kit kit-yuva ${durum}${buyuk ? " buyuk" : ""}`} lang="de" data-test={test} aria-label={metin ? (etiket ? `${metin}, ${etiket}` : undefined) : "Boş yer"} {...veri} onClick={() => onClick?.()}>{metin ?? ""}</button>;
}

/**
 * Cümlenin içindeki boşluk (hedef 3; yarım 9): boşken kesik çerçeve, seçilince mavi çip (henüz doğru sayılmaz), kontrolden sonra doğru
 * (yeşil çip) ya da yanlış (sıcak zemin). Dokunulmaz (cevap seçeneklerden gelir); satırın yazı boyunu izler. `kanca`: test sınıfı.
 */
export type BoslukDurum = "bos" | "secili" | "dogru" | "yanlis";
export type BoslukBitisik = "once" | "sonra" | "iki";
export function BoslukYeri({ metin, durum = metin ? "secili" : "bos", test = "bosluk", bitisik, no }: { metin?: string | null; durum?: BoslukDurum; test?: string;
  /** Ek 8: kutu bu yandaki sözcüğe boşluksuz yapışır (kelimenin parçası) */ bitisik?: BoslukBitisik;
  /** K-101 md. 3: boş kutuda öğenin kitaptaki numarası (kitaptaki numaralı boşluk gibi; kutunun genişliğini ve cümlenin satırını değiştirmez) */ no?: string }) {
  const yap = bitisik === "iki" ? " yap-sol yap-sag" : bitisik === "once" ? " yap-sol" : bitisik === "sonra" ? " yap-sag" : "";
  return <span class={`kit-bosluk-yer ${durum}${yap}`} lang="de" data-test={test} data-durum={durum} data-bitisik={bitisik} aria-label={metin ? undefined : no ? `Boş yer ${no}` : "Boş yer"}>{metin || (no ? <span class="kit-bosluk-no" data-test="oge-no" aria-hidden="true">{no}</span> : "\u00a0")}</span>;
}

/**
 * Boşluklu cümle (K-13 Ek 8, bitişik yazım): `bitisik` yoksa "önce [kutu] sonra" (bugünkü düzen); varsa kutu o yandaki sözcüğe boşluksuz
 * yapışır ve sözcükle birlikte bölünmez („du komm[st]“, „[ein]kaufen“). `children` kutunun kendisidir (`BoslukYeri`).
 */
export function BoslukCumle({ once = "", sonra = "", bitisik, children }: { once?: string; sonra?: string; bitisik?: BoslukBitisik; children: ComponentChildren }) {
  const sol = bitisik === "once" || bitisik === "iki", sag = bitisik === "sonra" || bitisik === "iki";
  // K-114 md. 5: kutudan sonra gelen noktalama („[…], es ist warm.“) kutuyla aynı satırda kalır; tek başına satır başına düşmez
  const nk = !sol && !sag ? /^\s*([.,!?;:]+)([\s\S]*)$/.exec(sonra) : null;
  if (nk) return <>{once} <span class="kit-bitisik">{children}{nk[1]}</span>{nk[2]}</>;
  if (!sol && !sag) return <>{once} {children} {sonra}</>;
  const o = sol ? /^([\s\S]*?)(\S*)$/.exec(once.replace(/\s+$/, ""))! : null;
  const s = sag ? /^(\S*)([\s\S]*)$/.exec(sonra.replace(/^\s+/, ""))! : null;
  return <>{o ? o[1] : once ? `${once} ` : ""}<span class="kit-bitisik">{o?.[2]}{children}{s?.[1]}</span>{s ? s[2] : sonra ? (/^[.,!?;:]/.test(sonra) ? sonra : ` ${sonra}`) : ""}</>;
}

/** Metinde işaretlenen kelime (metinde_isaretle; oyunlarda "resimde bul" metni). Seçilince dolu ve kabarık; kontrolden sonra doğru
 *  (yeşil dolu), yanlış (sıcak zemin, üstü çizili), eksik (seçilmemiş hedef: kesik yeşil çerçeve). `kanca`: test sınıfı, stil taşımaz. */
export type IsaretDurum = "normal" | "secili" | "dogru" | "yanlis" | "eksik";
export function IsaretKelime({ metin, durum = "normal", kapali = false, onClick, kanca = "", veri }: { metin: string; durum?: IsaretDurum; kapali?: boolean;
  onClick?: () => void; kanca?: string; veri?: Veri }) {
  return <button type="button" class={`kit kit-isaret ${durum}${kanca ? ` ${kanca}` : ""}`} aria-pressed={durum === "secili" || durum === "dogru" || durum === "yanlis"}
    disabled={kapali} {...veri} onClick={() => onClick?.()}>{metin}</button>;
}

/* ---------- Seçenek (seç, boşluk seçimi, eşleştirmenin karşılıkları): kabartmalı kart düğme ---------- */
/** Seçenek durumu. `secili`: çoklu seçimde işaretli (mavi); kontrolden sonra `dogru` (yeşil dolu, tik) ya da `yanlis` (sıcak zemin,
 *  üstü çizili); `kapali` + `normal`: kontrol sonrası seçilmemiş, soluk. `yeni` doğru eşleşme anı (kısa kabarma), `salla` yanlış dokunuş. */
export type SecenekDurum = "normal" | "secili" | "dogru" | "yanlis";
/** K-106 md. 1: metindeki en uzun sözcüğün harf sayısı. İki sütunlu taşta bu sayı 10'u bulursa yazı sözcük taşa sığacak kadar
 *  küçülür (`kit-uzun-sozcuk`, `--uz`); Almanca taş hece yerinden bölünür, harf ortasından bölünmez */
export const enUzunSozcuk = (metin: string): number => Math.max(0, ...metin.split(/[\s\-–/]+/u).map((w) => [...w.replace(/[^\p{L}\p{N}]/gu, "")].length));
export function Secenek({ metin, durum = "normal", de = true, kapali = false, yeni = false, salla = false, basili, onClick, veri }: {
  metin: string; durum?: SecenekDurum; de?: boolean; kapali?: boolean; yeni?: boolean; salla?: boolean;
  /** çoklu seçimde basılı mı (ekran okuyucu) */ basili?: boolean; onClick?: () => void; veri?: Veri }) {
  /* `opt`: ekranların ve testlerin kancası (seçenek); görünüş yalnız `kit-secenek` */
  const uz = enUzunSozcuk(metin);
  return <button type="button" class={`kit kit-secenek opt ${durum}${kapali ? " kapali" : ""}${yeni ? " yeni" : ""}${salla ? " salla" : ""}${uz >= 10 ? " kit-uzun-sozcuk" : ""}`} lang={de ? "de" : "tr"}
    style={uz >= 10 ? { "--uz": String(uz) } : undefined} aria-pressed={basili} disabled={kapali} {...veri} onClick={() => onClick?.()}>
    {durum === "dogru" && <Simge ad="tik" boy={18} />}<span>{metin}</span></button>;
}
/** Seçenek kümesi: kısa seçenekler iki sütun (`izgara`), dokuz ve fazlası sık ızgara (`sik`; ekran kaydırmasız kalır) */
export function Secenekler({ children, izgara = false, sik = false, buyuk = false, etiket = "Seçenekler", test, kanca = "" }: { children: ComponentChildren;
  izgara?: boolean; sik?: boolean; buyuk?: boolean; etiket?: string; test?: string; /** ekranın düzen kancası */ kanca?: string }) {
  return <div class={`kit kit-secenekler kt-secenek${izgara ? " izgara" : ""}${sik ? " sik" : ""}${buyuk ? " buyuk" : ""}${kanca ? ` ${kanca}` : ""}`} role="group" aria-label={etiket}
    data-test={test} data-sik={sik ? "1" : undefined}>{children}</div>;
}

/* ---------- Puan hapı ve sayı kutusu ---------- */
export function PuanHapi({ puan, buyuk = false }: { puan: number; buyuk?: boolean }) {
  return <span class={`kit kit-puan${buyuk ? " buyuk" : ""}`} data-test="puan"><i class="kit-raute" aria-hidden="true" />{puan} puan</span>;
}
export type SayiRenk = "wiese" | "himmel" | "kehribar" | "altin";
export function SayiKutusu({ deger, etiket, renk = "himmel", children }: { deger: string | number; etiket: string; renk?: SayiRenk; children?: ComponentChildren }) {
  return <div class={`kit kit-sayi ${renk}`} data-test="sayi-kutusu"><b>{deger}</b><span>{etiket}</span>{children}</div>;
}
