/**
 * K-6c2 (2/2): Kelime Bahçesi ve günlük ısınma (hedef 12, `Bahce.dc.html`). Bahçe: ısınma kartı (Başla / Kısa: 5 soru), üç sayı
 * (kalıcı, pekişiyor, unutuluyor), bugün geri gelenler (artikel çizgisi ve altı basamaklı merdiven), Hatalarım satırı.
 * Oynatıcı: görev türüne göre dört yüz (duyup anlam seç · cümlede seç · yaz: boşluk, dikte, Türkçesinden · kendi cümlen).
 * Cevap öğrenci üretmeden görünmez; yanlışta doğrusu ve kitaptaki cümle. Atlamak serbest, ceza yok. Kit ve `AlmancaMetin` ile kurulur.
 */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { AlmancaMetin, AnaEylem, BoslukYeri, IkincilDugme, Secenek, Secenekler, SonucCekmecesi, UstSira } from "../kit/index.ts";
import { BoslukCumle } from "../kit/parcalar.tsx";
import { TekrarMerdiven, TekrarSayi, TekrarSayilari } from "../kit/tekrar.tsx";
import { Simge } from "../../tasarim/simge.tsx";
import { Brezi } from "../../tasarim/brezi.tsx";
import { speak } from "../../../services/speech.ts";
import { efekt, kutlamaAcik } from "../../../services/efekt.ts";
import { haptic } from "../../../services/haptics.ts";
import { xpVer } from "../../../services/ilerleme.ts";
import { getMeta, setMeta } from "../../../data/db.ts";
import { dikteKarar } from "../../../core/answer.ts";
import { adYazimi } from "../../../core/kitapOyna.ts";
import { bekleyenSayisi, isinmaSuresi, olcu, type Olcu, type Soru } from "../../../core/merdiven.ts";
import { ISINMA_GUN, bugunAdi, bugunGelenler, hatalarOku, isinmaCevap, isinmaHazirla, isinmaSorulari, merdivenOku, ucCumleOku, type IsinmaSoru } from "../../../services/tekrar.ts";
import { zayifOnekleri } from "./karisik.ts";
import "../kit/kit.css";
import "./isinma.css";

/** Basamak atlama puanı (ödül hatırlamaya bağlı) ve temizlenen hata puanı */
export const BASAMAK_PUAN = 5;
export const TEMIZ_PUAN = 15;

type Ozet = { olcu: Olcu; sayi: number; dakika: number; bekleyen: number; hata: number; gelen: Awaited<ReturnType<typeof bugunGelenler>>; bitti: boolean };

async function ozetOku(): Promise<Ozet> {
  const simdi = new Date();
  const [l, m, h, gelen, g] = await Promise.all([isinmaHazirla(await ucCumleOku(simdi), {}, simdi), merdivenOku(), hatalarOku(), bugunGelenler(simdi), getMeta<string>(ISINMA_GUN).catch(() => undefined)]);
  return { olcu: olcu(m, simdi), sayi: l.length, dakika: Math.max(1, Math.round(isinmaSuresi(l) / 60)), bekleyen: bekleyenSayisi({ merdiven: m, hatalar: h, simdi }),
    hata: Object.keys(h).length, gelen, bitti: g === bugunAdi(simdi) };
}

const YONERGE: Record<Soru["gorev"], string> = {
  duy_tani: "Dinle ve anlamını seç.",
  baska_sec: "Cümleyi tamamlayan kelimeyi seç.",
  bosluk_yaz: "Boşluğa gelen kelimeyi yaz.",
  dinle_yaz: "Dinle ve duyduğunu yaz.",
  tr_de: "Bu cümleyi Almanca yaz.",
  hata: "Derste takıldığın yeri yeniden dene.",
  kendi_cumle: "Kendi cümleni yaz, sonra örnekle karşılaştır.",
};

/** Soru, öğrenci cevap vermeden ekranda neyi Almanca gösterir (cevap değil) */
function dogruCevap(s: Soru): string {
  switch (s.gorev) {
    case "duy_tani": return s.secenekler[s.dogru] ?? "";
    case "baska_sec": return s.secenekler[s.dogru] ?? "";
    case "bosluk_yaz": return s.cevap;
    case "dinle_yaz": return s.cumle.de;
    case "tr_de": return s.cevap;
    case "hata": return s.cevap;
    case "kendi_cumle": return s.model?.de ?? "";
  }
}
/** kitaptaki tam cümle (yanlışta gösterilir) */
function kitapCumlesi(s: Soru): string | null {
  if (s.gorev === "duy_tani") return s.cumle?.de ?? s.ses;
  if (s.gorev === "bosluk_yaz" || s.gorev === "baska_sec") return `${s.once} ${dogruCevap(s)} ${s.sonra}`.replace(/\s+([.,!?;:])/g, "$1").replace(/\s+/g, " ").trim();
  if (s.gorev === "hata") return s.cumle ?? null;
  return null;
}
function hataBoslugu(s: Extract<Soru, { gorev: "hata" }>): { once: string; sonra: string } | null {
  if (!s.cumle || !s.cevap) return null;
  const i = s.cumle.indexOf(s.cevap);
  return i < 0 || s.cumle === s.cevap ? null : { once: s.cumle.slice(0, i).trim(), sonra: s.cumle.slice(i + s.cevap.length).trim() };
}

/** K-6c3: ünite sonu karışık tekrarda zayıf çıkan ünitelerin merdiven maddeleri ısınmada öne alınır */
async function oncelikliMaddeler(): Promise<Set<string>> {
  const [onek, m] = await Promise.all([zayifOnekleri(), merdivenOku()]);
  return onek.length ? new Set(Object.keys(m).filter((id) => onek.some((o) => id.startsWith(o)))) : new Set();
}

export function Isinma() {
  const [oz, setOz] = useState<Ozet | null>(null);
  const [hata, setHata] = useState(false);
  const [tur, setTur] = useState<{ sorular: IsinmaSoru[]; i: number; dogru: number; basamak: number; temiz: number; puan: number; seri: number } | null>(null);
  const [son, setSon] = useState<{ dogru: number; toplam: number; basamak: number; temiz: number; puan: number } | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const yenile = () => { setHata(false); void ozetOku().then(setOz, () => setHata(true)); };
  useEffect(yenile, []);

  const basla = async (kip: "tam" | "kisa" | "hata") => {
    if (yukleniyor) return;
    setYukleniyor(true);
    try {
      const simdi = new Date();
      const maddeler = kip === "hata"
        ? Object.values(await hatalarOku()).sort((a, b) => a.vade.localeCompare(b.vade)).slice(0, 20).map((x) => ({ kaynak: "hata" as const, id: x.id, gorev: "hata" as const }))
        : await isinmaHazirla(await ucCumleOku(simdi), { kisa: kip === "kisa", oncelikli: await oncelikliMaddeler() }, simdi);
      const sorular = await isinmaSorulari(maddeler);
      if (sorular.length) { setSon(null); setTur({ sorular, i: 0, dogru: 0, basamak: 0, temiz: 0, puan: 0, seri: 0 }); }
      else yenile();
    } catch { setHata(true); } finally { setYukleniyor(false); }
  };

  if (tur) {
    const s = tur.sorular[tur.i]!;
    return <IsinmaSorusu key={`${tur.i}:${s.soru.id}`} s={s} ilerleme={tur.i / tur.sorular.length} sira={`${tur.sorular.length} sorunun ${tur.i + 1}.`} seri={tur.seri}
      onKapat={() => { setTur(null); yenile(); }}
      onSonuc={async (dogru) => {
        const r = await isinmaCevap(s.madde, dogru).catch(() => ({} as { basamak?: number; temiz?: boolean }));
        const yukseldi = dogru && s.madde.kaynak === "merdiven" && (r.basamak ?? 0) > s.madde.basamak;
        const ek = (yukseldi ? BASAMAK_PUAN : 0) + (r.temiz ? TEMIZ_PUAN : 0);
        if (ek) void xpVer(ek).catch(() => { /* yok */ });
        return { yukseldi, temiz: !!r.temiz, ek };
      }}
      onDevam={(x) => {
        const t = { ...tur, dogru: tur.dogru + (x.dogru ? 1 : 0), basamak: tur.basamak + (x.yukseldi ? 1 : 0), temiz: tur.temiz + (x.temiz ? 1 : 0), puan: tur.puan + x.ek, seri: x.dogru ? tur.seri + 1 : 0 };
        if (t.i + 1 >= t.sorular.length) {
          setTur(null); setSon({ dogru: t.dogru, toplam: t.sorular.length, basamak: t.basamak, temiz: t.temiz, puan: t.puan });
          void setMeta(ISINMA_GUN, bugunAdi()).catch(() => { /* yok */ });
          if (kutlamaAcik()) efekt("kutlama"); haptic("success");
          yenile();
        } else setTur({ ...t, i: t.i + 1 });
      }} />;
  }

  if (son) return (
    <div class="ds isn isn-son" data-test="isinma-son">
      <div class="isn-son-brezi"><Brezi poz="sevinen" boy={132} /></div>
      <h1 class="isn-son-baslik">Isınma bitti</h1>
      <p class="isn-son-alt">{son.dogru === son.toplam ? "Hepsini hatırladın." : `${son.toplam} sorudan ${son.dogru} tanesini hatırladın.`} Yanlış olanlar yarın yeniden gelir.</p>
      <TekrarSayilari>
        <TekrarSayi renk="mavi" test="son-dogru" deger={`${son.dogru}/${son.toplam}`} ad="hatırladın" />
        <TekrarSayi renk="mor" test="son-basamak" deger={son.basamak} ad="basamak çıktı" />
        <TekrarSayi renk="altin" test="son-puan" deger={son.puan} ad="puan" />
      </TekrarSayilari>
      {son.temiz > 0 && <p class="isn-son-temiz" data-test="son-temiz"><Simge ad="yildiz" boy={20} />{son.temiz} hatayı temizledin.</p>}
      <div class="isn-son-eylem"><AnaEylem metin="Derse geç" onClick={() => { location.hash = "#/"; }} test="derse-gec" /></div>
      <a class="isn-son-bahce" href="#/isinma" data-test="bahceye-don" onClick={(e) => { e.preventDefault(); setSon(null); }}>Bahçeye dön</a>
    </div>
  );

  return (
    <div class="ds isn" data-test="bahce">
      <header class="isn-bas">
        <a class="isn-geri" href="#/" aria-label="Bugün'e dön" data-test="bahce-geri"><Simge ad="geri" boy={22} /></a>
        <h1>Kelime Bahçesi</h1>
      </header>
      {hata ? <section class="isn-kart bos" data-test="bahce-hata"><p class="isn-kart-baslik">Tekrar kaydın okunamadı</p><p class="isn-kart-alt">Uygulamayı kapatıp açınca genellikle düzelir.</p>
        <div class="isn-kart-eylem"><button type="button" class="isn-dugme ana" onClick={yenile}>Yeniden dene</button></div></section>
        : !oz ? <section class="isn-kart iskelet" aria-busy="true" data-test="bahce-yukleniyor"><span class="skeleton" /><span class="skeleton" /></section>
        : oz.sayi > 0 ? <section class="isn-kart" data-test="isinma-karti" data-sayi={oz.sayi}>
            <div class="isn-kart-ust"><span class="isn-kart-simge" aria-hidden="true"><Simge ad="filiz" boy={34} /></span>
              <div><p class="isn-kart-baslik">{oz.bitti ? "Bir tur daha var" : "Isınma hazır"}</p><p class="isn-kart-alt">{oz.sayi} soru, yaklaşık {oz.dakika} dakika</p></div></div>
            <div class="isn-kart-eylem">
              <button type="button" class="isn-dugme ana" data-test="isinma-basla" aria-busy={yukleniyor || undefined} onClick={() => void basla("tam")}>Başla</button>
              {oz.sayi > 5 && <button type="button" class="isn-dugme ikincil" data-test="isinma-kisa" onClick={() => void basla("kisa")}>Kısa: 5 soru</button>}
            </div>
            {oz.bekleyen > oz.sayi && <p class="isn-kart-not" data-test="bekleyen">Bekleyen {oz.bekleyen}; sığmayanlar yarına kalır.</p>}
          </section>
        : <section class="isn-kart bos" data-test="isinma-bos"><div class="isn-kart-ust"><span class="isn-kart-simge" aria-hidden="true"><Simge ad="tik" boy={30} /></span>
            <div><p class="isn-kart-baslik">{oz.bitti ? "Bugünün ısınması bitti" : "Bugün tekrar yok"}</p><p class="isn-kart-alt">Ders bitirdikçe kelimeler buraya gelir.</p></div></div></section>}
      {oz && <>
        <TekrarSayilari test="bahce-olcu">
          <TekrarSayi renk="mavi" test="olcu-kalici" deger={oz.olcu.kalici} ad="kalıcı" />
          <TekrarSayi renk="mor" test="olcu-pekisiyor" deger={oz.olcu.pekisiyor} ad="pekişiyor" />
          <TekrarSayi renk="turuncu" test="olcu-unutulmak" deger={oz.olcu.unutulmak} ad="unutuluyor" />
        </TekrarSayilari>
        {oz.gelen.length > 0 && <>
          <h2 class="isn-alt-baslik">Bugün geri gelenler</h2>
          <ul class="isn-liste" data-test="geri-gelenler">
            {oz.gelen.map((w) => <li key={w.id} class="isn-satir">
              <i class={`isn-art ${w.artikel ?? "yok"}`} aria-hidden="true" />
              <div class="isn-satir-yazi"><p lang="de">{w.artikel ? `${w.artikel} ${w.de}` : w.de}</p><p>{w.tr}</p></div>
              <TekrarMerdiven basamak={w.basamak} sinif="isn-merdiven" />
            </li>)}
          </ul>
        </>}
        <button type="button" class="isn-hatalar" data-test="hatalarim" disabled={!oz.hata} onClick={() => void basla("hata")}>
          <span class="isn-hata-sayi" aria-hidden="true">{oz.hata}</span>
          <span class="isn-hata-ad">Hatalarım</span>
          <span class="isn-hata-not">{oz.hata ? "Temizle, puan kazan" : "Şu an hata yok"}</span>
          {oz.hata > 0 && <Simge ad="ileri" boy={18} />}
        </button>
      </>}
    </div>
  );
}

export type SonucBilgi = { dogru: boolean; yukseldi: boolean; temiz: boolean; ek: number };

export function IsinmaSorusu({ s, ilerleme, sira, seri, onKapat, onSonuc, onDevam, yonerge, kaynak }: {
  s: Pick<IsinmaSoru, "soru" | "anlam">; ilerleme: number; sira: string; seri: number; onKapat: () => void;
  /** K-6c3: kitabın yönergesi (karışık tekrar); yoksa görev türünün yönergesi */ yonerge?: string; /** e2e ve kayıt için soru kaynağı */ kaynak?: string;
  onSonuc: (dogru: boolean) => Promise<{ yukseldi: boolean; temiz: boolean; ek: number }>; onDevam: (x: SonucBilgi) => void;
}) {
  const q = s.soru;
  const [secili, setSecili] = useState<number | null>(null);
  const [yazi, setYazi] = useState("");
  const [sonuc, setSonuc] = useState<SonucBilgi | null>(null);
  const [kendiBak, setKendiBak] = useState(false);
  const girdi = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const ses = q.gorev === "duy_tani" ? q.ses : q.gorev === "dinle_yaz" ? q.cumle.de : q.gorev === "hata" && !hataBoslugu(q) ? q.cevap : null;
  useEffect(() => { if (ses) void speak(ses, "de").catch(() => { /* ses yok: düğmeyle yeniden */ }); }, []);
  // klavye kapanınca ve sonuç çekmecesi açılınca sayfa kaymış kalmasın: üst sıra ve yönerge görünür (öz eleştiri 1. tur)
  useEffect(() => { if (sonuc) { (document.activeElement as HTMLElement | null)?.blur?.(); } }, [sonuc]);
  // K-6c3: boşluğu olmayan kitap sorusu (soru cümlesi + seçenekler) düz cümle olarak durur
  const duzSoru = q.gorev === "baska_sec" && !q.sonra && /[.?!:]$/.test(q.once.trim()) ? q.once : null;
  const bosluk = duzSoru ? null : q.gorev === "bosluk_yaz" || q.gorev === "baska_sec" ? { once: q.once, sonra: q.sonra } : q.gorev === "hata" ? hataBoslugu(q) : null;
  const secmeli = q.gorev === "duy_tani" || q.gorev === "baska_sec";
  const hazir = secmeli ? secili !== null : yazi.trim().length > 0;
  const bitir = async (dogru: boolean) => {
    efekt(dogru ? "dogru" : "yanlis"); haptic(dogru ? "success" : "error");
    const r = await onSonuc(dogru);
    setSonuc({ dogru, ...r });
    if (dogru) void speak(kitapCumlesi(q) ?? dogruCevap(q), "de").catch(() => { /* yok */ });
  };
  const kontrol = () => {
    if (!hazir || sonuc) return;
    if (q.gorev === "kendi_cumle") { setKendiBak(true); return; }
    if (secmeli) { void bitir(secili === q.dogru); return; }
    // kişi adının yazımı cümleyi yanlış yapmaz (dersteki kuralın aynısı: `adYazimi`)
    void bitir(dikteKarar(dogruCevap(q), yazi).kind === "correct" || adYazimi([dogruCevap(q)], yazi) !== null);
  };
  const secenekler = useMemo(() => (secmeli ? q.secenekler : []), [q]);
  const durum = (i: number) => (!sonuc ? (secili === i ? "secili" : "normal") : i === (q as { dogru: number }).dogru ? "dogru" : secili === i ? "yanlis" : "normal") as "normal" | "secili" | "dogru" | "yanlis";
  const kitap = kitapCumlesi(q);
  return (
    <div class="ds isn isn-oyna" data-test="isinma-soru" data-gorev={q.gorev} data-kaynak={kaynak ?? (s as IsinmaSoru).madde?.kaynak}>
      <UstSira ilerleme={ilerleme} seri={seri} onKapat={onKapat} etiket={sira} />
      <p class="isn-yonerge" data-test="yonerge">{yonerge ?? (q.gorev === "kendi_cumle" ? q.yonerge_tr : YONERGE[q.gorev])}</p>
      <section class="isn-govde">
        {ses && <button type="button" class="isn-ses" data-test="dinle" aria-label="Yeniden dinle" onClick={() => void speak(ses, "de").catch(() => { /* yok */ })}>
          <Simge ad="hoparlor" boy={40} /><span>Dinle</span></button>}
        {duzSoru && <div class="isn-cumle" data-test="cumle"><AlmancaMetin metin={duzSoru} baglam="kahraman" /></div>}
        {bosluk && <p class="isn-cumle" lang="de" data-test="cumle">
          <BoslukCumle once={bosluk.once} sonra={bosluk.sonra}><BoslukYeri metin={secmeli && secili !== null ? secenekler[secili] : sonuc ? dogruCevap(q) : yazi || null}
            durum={sonuc ? (sonuc.dogru ? "dogru" : "yanlis") : secili !== null || yazi ? "secili" : "bos"} /></BoslukCumle></p>}
        {(q.gorev === "bosluk_yaz" || q.gorev === "baska_sec") && q.tr && <p class="isn-tr" data-test="tr">{q.tr}</p>}
        {q.gorev === "tr_de" && <p class="isn-tr buyuk" data-test="tr">{q.tr}</p>}
        {q.gorev === "kendi_cumle" && <div class="isn-kelime"><AlmancaMetin metin={q.kelime} baglam="kahraman" /></div>}
        {secmeli && <Secenekler izgara={secenekler.every((x) => x.length < 16)} etiket="Seçenekler">
          {secenekler.map((x, i) => <Secenek key={i} metin={x} de={q.gorev === "baska_sec"} durum={durum(i)} kapali={!!sonuc} onClick={() => setSecili(i)} />)}
        </Secenekler>}
        {!secmeli && (q.gorev === "kendi_cumle"
          ? <textarea ref={girdi as never} class="isn-girdi cok" lang="de" rows={3} data-test="girdi" placeholder="Almanca cümleni yaz" value={yazi} disabled={kendiBak || !!sonuc}
              onInput={(e) => setYazi((e.target as HTMLTextAreaElement).value)} />
          : <input ref={girdi as never} class="isn-girdi" lang="de" data-test="girdi" autocomplete="off" autocapitalize="off" spellcheck={false} placeholder="Almanca yaz"
              value={yazi} disabled={!!sonuc} onInput={(e) => setYazi((e.target as HTMLInputElement).value)} onKeyDown={(e) => { if (e.key === "Enter") kontrol(); }} />)}
        {kendiBak && !sonuc && q.gorev === "kendi_cumle" && <div class="isn-model" data-test="model">
          <p class="isn-model-ad">Kitaptan bir örnek</p>
          {q.model ? <AlmancaMetin metin={q.model.de} baglam="liste" tr={q.model.tr || null} /> : <p>Bu kelimenin örneği yok; cümleni sesli oku.</p>}
          <p class="isn-model-soru">Senin cümlende kelime doğru yerde mi?</p>
          <div class="isn-model-eylem">
            <IkincilDugme metin="Biraz daha çalışayım" onClick={() => void bitir(false)} test="kendi-hayir" />
            <AnaEylem metin="Evet, doğru kurdum" onClick={() => void bitir(true)} test="kendi-evet" genislik={200} />
          </div>
        </div>}
      </section>
      {!sonuc && !kendiBak && <div class="isn-eylem"><AnaEylem metin="Kontrol et" hazir={hazir} onClick={kontrol} /></div>}
      {sonuc && <SonucCekmecesi tur={sonuc.dogru ? "dogru" : "yanlis"}
        baslik={sonuc.dogru ? (sonuc.temiz ? "Bu hatayı temizledin" : sonuc.yukseldi ? "Bir basamak çıktın" : "Doğru") : "Bu sefer olmadı"}
        alt={sonuc.dogru ? (q.gorev === "duy_tani" ? `${q.ses} = ${dogruCevap(q)}` : s.anlam ?? null) : q.gorev === "kendi_cumle" ? "Yarın yeniden deneyeceğiz." : kitap && kitap !== dogruCevap(q) ? `Kitaptaki cümle: ${kitap}` : "Yarın yeniden sorulacak."}
        dogrusu={sonuc.dogru ? null : q.gorev === "duy_tani" ? `${q.ses} = ${dogruCevap(q)}` : q.gorev === "kendi_cumle" ? null : dogruCevap(q)}
        {...(sonuc.ek ? { puan: sonuc.ek } : {})}
        onDevam={() => onDevam(sonuc)} />}
    </div>
  );
}
