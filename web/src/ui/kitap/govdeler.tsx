/**
 * Kitap oynatıcısının 11 gövdesi (K-4). Her gövde yalnız etkileşimi çizer ve cevabı `onCevap` ile verir; değerlendirme
 * (`core/kitapOyna.ts`), efekt ve titreşim (`oturum.ts`) ve sonuç paneli ekranda. `kilit`: cevap verildi, gövde sonucu
 * gösterir. Kapalı türlerde bir öğe bir ekran. Almanca metin `lang="de"`.
 */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Govde } from "../../core/kitapTur.ts";
import {
  boslukCumlesi, boslukHavuzu, boslukSecenekleri, diyalogMu, ilkHarf, karistir, kelimeler, konusanAyir, partnerBitebilir, kullanilanKaliplar,
  type Basamak, type Cevap, type Hukum
} from "../../core/kitapOyna.ts";
import { norm } from "../../core/grading.ts";
import { AnswerField, MicButton } from "../kit.tsx";
import { AltCekmece, IpucuKarti, KonusmaBalonu, MikrofonDugmesi, Simge } from "../tasarim/index.ts";
import { haptic } from "../../services/haptics.ts";
import { speak, sttAvailable } from "../../services/speech.ts";
import type { Api } from "../../services/api.ts";
import { cevrimici, partnerRaporu, partnerYanit, yazGeriBildirim, yerelKalip, type Kisi, type PartnerRapor, type Satir, type YazSonuc } from "./yz.ts";

type G<T extends Govde["tur"]> = Extract<Govde, { tur: T }>;
type Ortak = { oge: number; tohum: string; kilit: boolean; hukum: Hukum | null; onCevap: (c: Cevap) => void };

/** Gövdenin altındaki tek ana eylem (gövdeyle birlikte kayar; sonuçtan sonra kalkar) */
function Alt({ children }: { children: preact.ComponentChildren }) { return <div class="kt-alt kt-yapis">{children}</div>; }
const Kontrol = ({ hazir, onClick, metin = "Kontrol et" }: { hazir: boolean; onClick: () => void; metin?: string }) =>
  <Alt><button type="button" class="btn primary kt-birincil" data-test="kontrol" disabled={!hazir} onClick={onClick}>{metin}</button></Alt>;

/* 1. bilgi */
export function BilgiGovde({ g, kilit, onCevap }: Ortak & { g: G<"bilgi"> }) {
  return <>
    {g.metin_tr && <div class="kt-kart" data-test="bilgi-metin"><p>{g.metin_tr}</p></div>}
    {!kilit && <Kontrol hazir onClick={() => onCevap({ tur: "bilgi" })} metin="Anladım" />}
  </>;
}

/* 2. bosluk: dört destek basamağı; diyalogda sohbet balonları */
export function BoslukGovde({ g, oge, tohum, kilit, hukum, onCevap, basamak }: Ortak & { g: G<"bosluk">; basamak: Basamak }) {
  const o = g.ogeler[oge]!;
  const [secili, setSecili] = useState<string | null>(null);
  const diyalog = diyalogMu(g);
  const { kim, metin: once } = konusanAyir(o.once);
  const secenek = useMemo(() => (basamak === 0 ? boslukSecenekleri(g, oge, `${tohum}:${oge}`) : null), [g, oge, basamak, tohum]);
  const havuz = useMemo(() => (basamak === 1 ? boslukHavuzu(g, tohum) : null), [g, basamak, tohum]);
  const dolu = kilit ? (hukum?.dogru ? hukum.dogrusu : secili ?? "…") : secili;
  const bosluk = <span class={`kt-bosluk${kilit ? (hukum?.dogru ? " dolu" : " yanlis") : dolu ? " dolu" : ""}`} data-test="bosluk">{dolu || " "}</span>;
  const cumle = <p class={`kt-de${diyalog ? " kucuk" : ""}`} lang="de">{once} {bosluk} {o.sonra ?? ""}</p>;
  return <>
    {diyalog
      ? <div class="kt-sohbet" data-test="sohbet">
          {g.ogeler.slice(Math.max(0, oge - 2), oge).map((x) => { const k = konusanAyir(x.once); return <KonusmaBalonu key={x.no} de={boslukCumlesi({ once: k.metin, sonra: x.sonra }, x.kabul[0]!)} ad={k.kim ?? undefined} />; })}
          <div class="ds-satir"><div class="ds-balon-kol">{kim && <p class="ds-ad">{kim}</p>}<div class="ds-balon">{cumle}</div></div></div>
        </div>
      : cumle}
    {!kilit && basamak === 0 && secenek && <div class="kt-secenek" role="group" aria-label="Seçenekler" data-test="basamak-sec">
      {secenek.map((s) => <button type="button" key={s} class="opt" lang="de" data-secenek={s} onClick={() => { setSecili(s); onCevap({ tur: "bosluk", metin: s }); }}>{s}</button>)}</div>}
    {!kilit && basamak === 1 && havuz && <>
      <div class="kt-taslar" lang="de" data-test="basamak-yerlestir">{havuz.map((s) => <button type="button" key={s} class={`kt-tas${secili === s ? " sec" : ""}`} data-tas={s} onClick={() => { haptic("selection"); setSecili(s); }}>{s}</button>)}</div>
      <Kontrol hazir={!!secili} onClick={() => onCevap({ tur: "bosluk", metin: secili! })} />
    </>}
    {!kilit && basamak >= 2 && <>
      {basamak === 2 && <p class="kt-ipucu" lang="de" data-test="basamak-ipucu" aria-label="İlk harf ipucu">{ilkHarf(o.kabul[0]!)}</p>}
      <Alt><div data-test={basamak === 3 ? "basamak-serbest" : undefined}><AnswerField voice={false} placeholder="Boşluğa gelen kelime" onSubmit={(s) => { setSecili(s); onCevap({ tur: "bosluk", metin: s }); }} /></div></Alt>
    </>}
  </>;
}

/* 3. sec */
export function SecGovde({ g, oge, tohum, kilit, onCevap }: Ortak & { g: G<"sec"> }) {
  const o = g.ogeler[oge]!;
  const coklu = o.dogru.length > 1;
  const [sec, setSec] = useState<number[]>([]);
  const sira = useMemo(() => (o.secenekler.length > 2 && !o.secenekler.every((s) => /^(richtig|falsch|ja|nein)$/i.test(s)) ? karistir(o.secenekler.map((_, i) => i), `${tohum}:${oge}`) : o.secenekler.map((_, i) => i)), [o, tohum, oge]);
  const soru = o.soru_de?.split(/_{2,}/);
  return <>
    {soru && <p class="kt-de" lang="de">{soru.map((p, i) => <>{i > 0 && <span class="kt-bosluk">{kilit ? o.secenekler[o.dogru[0]!] : " "}</span>}{p}</>)}</p>}
    <div class="kt-secenek" role="group" aria-label="Seçenekler">
      {sira.map((i) => {
        const durum = kilit ? (o.dogru.includes(i) ? " right" : sec.includes(i) ? " wrong" : "") : sec.includes(i) ? " sel" : "";
        return <button type="button" key={i} class={`opt${durum}`} lang="de" aria-pressed={coklu ? sec.includes(i) : undefined} disabled={kilit} data-secenek={i}
          onClick={() => { if (coklu) { haptic("selection"); setSec((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i])); } else { setSec([i]); onCevap({ tur: "sec", secilen: [i] }); } }}>{o.secenekler[i]}</button>;
      })}
    </div>
    {coklu && !kilit && <Kontrol hazir={sec.length > 0} onClick={() => onCevap({ tur: "sec", secilen: sec })} />}
  </>;
}

/* 4. esle */
export function EsleGovde({ g, tohum, kilit, onCevap }: Ortak & { g: G<"esle"> }) {
  const sag = useMemo(() => karistir(g.sag.map((_, i) => i), `${tohum}:sag`), [g, tohum]);
  const [sol, setSol] = useState<number | null>(null);
  const [bitti, setBitti] = useState<[number, number][]>([]);
  const [hata, setHata] = useState<[number, number][]>([]);
  const [salla, setSalla] = useState<number | null>(null);
  const dogruMu = (l: number, r: number) => g.ciftler.some(([a, b]) => a === l && b === r);
  const solBitti = (l: number) => bitti.some(([a]) => a === l), sagBitti = (r: number) => bitti.some(([, b]) => b === r);
  const toplam = new Set(g.ciftler.map(([a]) => a)).size;
  const sagDokun = (r: number) => {
    if (sol === null || sagBitti(r)) return;
    if (dogruMu(sol, r)) {
      haptic("success");
      const yeni = [...bitti, [sol, r] as [number, number]]; setBitti(yeni); setSol(null);
      if (yeni.length >= toplam) onCevap({ tur: "esle", ciftler: [...yeni, ...hata] });
    } else { haptic("error"); setHata([...hata, [sol, r]]); setSalla(r); setSol(null); }
  };
  return <div class="kt-esle" data-test="esle">
    <div class="kt-secenek">{g.sol.map((s, l) => <button type="button" key={l} lang="de" class={`kt-tas${solBitti(l) ? " dogru" : sol === l ? " sec" : ""}`} disabled={kilit || solBitti(l)} aria-pressed={sol === l} data-sol={l}
      onClick={() => { haptic("selection"); setSol(l); void speak(s, "de"); }}>{s}</button>)}</div>
    <div class="kt-secenek">{sag.map((r) => <button type="button" key={`${r}${salla === r ? hata.length : ""}`} class={`kt-tas${sagBitti(r) ? " dogru" : ""}${salla === r ? " salla" : ""}`} disabled={kilit || sagBitti(r)} data-sag={r}
      onClick={() => sagDokun(r)}>{g.sag[r]}</button>)}</div>
  </div>;
}

/* 5. sirala */
export function SiralaGovde({ g, tohum, kilit, onCevap }: Ortak & { g: G<"sirala"> }) {
  const karisik = useMemo(() => { const k = karistir(g.parcalar.map((_, i) => i), `${tohum}:sir`); return k.every((x, i) => x === g.dogru[i]) ? [...k].reverse() : k; }, [g, tohum]);
  const [dizi, setDizi] = useState<number[]>([]);
  return <>
    <div class="kt-dizi" lang="de" data-test="dizi" aria-label="Kurduğun cümle">{dizi.map((i, j) => (
      <button type="button" key={`${i}-${j}`} class={`kt-tas${kilit ? (g.parcalar[i] === g.parcalar[g.dogru[j]!] ? " dogru" : " yanlis") : ""}`} disabled={kilit} onClick={() => setDizi(dizi.filter((_, x) => x !== j))}>{g.parcalar[i]}</button>))}</div>
    <div class="kt-taslar" lang="de">{karisik.map((i) => <button type="button" key={i} class="kt-tas" disabled={kilit || dizi.includes(i)} data-parca={i}
      onClick={() => { haptic("selection"); setDizi((d) => (d.includes(i) ? d : [...d, i])); }}>{g.parcalar[i]}</button>)}</div>
    {!kilit && <Kontrol hazir={dizi.length === g.parcalar.length} onClick={() => onCevap({ tur: "sirala", sira: dizi })} />}
  </>;
}

/* 6. metinde_isaretle */
export function IsaretleGovde({ g, kilit, onCevap }: Ortak & { g: G<"metinde_isaretle"> }) {
  const [sec, setSec] = useState<number[]>([]);
  const parca = useMemo(() => g.metin_de.split(/(\s+)/), [g]);
  const hedef = useMemo(() => new Set(g.hedefler.flatMap((h) => kelimeler(h).map(norm))), [g]);
  let n = -1;
  return <>
    <p class="kt-metin" lang="de" data-test="metin">{parca.map((p) => {
      if (/^\s+$/.test(p) || !p) return p;
      const i = ++n; const w = kelimeler(p)[0] ?? p; const s = sec.includes(i); const h = hedef.has(norm(w));
      const durum = kilit ? (s && h ? " dogru" : s ? " yanlis" : h ? " eksik" : "") : s ? " sec" : "";
      return <button type="button" key={i} class={`kt-kelime${durum}`} aria-pressed={s} disabled={kilit} data-kelime={w}
        onClick={() => { haptic("selection"); setSec((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i])); }}>{p}</button>;
    })}</p>
    {!kilit && <Kontrol hazir={sec.length > 0} onClick={() => { const w = parca.filter((p) => p && !/^\s+$/.test(p)); onCevap({ tur: "metinde_isaretle", secilen: sec.map((i) => kelimeler(w[i]!)[0] ?? w[i]!) }); }} />}
  </>;
}

/* 7. dikte (dikte merdiveninin "duyduğun cümleyi yaz" basamağı; dinleme medya çubuğunda) */
export function DikteGovde({ kilit, onCevap }: Ortak & { g: G<"dikte"> }) {
  return <>
    <IpucuKarti simge="kulaklik">Dinle, duyduğun cümleyi yaz. Gerekirse yavaşlat.</IpucuKarti>
    {!kilit && <Alt><AnswerField voice={false} placeholder="Duyduğun cümle" onSubmit={(s) => onCevap({ tur: "dikte", metin: s })} /></Alt>}
  </>;
}

/* 8. tekrarla: dinle, söyle, tanıma puanı */
export function TekrarlaGovde({ g, oge, kilit, onCevap }: Ortak & { g: G<"tekrarla"> }) {
  const satir = g.satirlar[oge]!;
  return <>
    <p class="kt-de" lang="de" data-test="satir">{satir}</p>
    {!kilit && <Alt>
      {sttAvailable() ? <MicButton wide label="Söyle" onText={(t) => onCevap({ tur: "tekrarla", duyulan: t })} />
        : <button type="button" class="btn primary kt-birincil" data-test="soyledim" onClick={() => onCevap({ tur: "tekrarla", duyulan: "" })}>Sesli söyledim</button>}
    </Alt>}
  </>;
}

/* 9. yaz: cevap alanı, hazır kalıp çekmecesi; gönderince model cevap ve geri bildirim */
export function YazGovde({ g, adimYonerge, kilit, onCevap, api, kisi }: Ortak & { g: G<"yaz">; adimYonerge: string; api: Api; kisi: Kisi }) {
  const [metin, setMetin] = useState("");
  const [cekmece, setCekmece] = useState(false);
  const [sonuc, setSonuc] = useState<YazSonuc | "bekliyor" | null>(null);
  const alan = useRef<HTMLTextAreaElement>(null);
  const ekle = (k: string) => { const t = k.replace(/\s*…\s*$/, " "); setMetin((m) => (m && !/\s$/.test(m) ? `${m} ${t}` : m + t)); setCekmece(false); requestAnimationFrame(() => alan.current?.focus()); };
  const gonder = async () => { onCevap({ tur: "yaz", metin }); setSonuc("bekliyor"); setSonuc(await yazGeriBildirim(api, g, adimYonerge, metin, kisi)); };
  return <>
    {!kilit && <>
      <textarea ref={alan} class="kt-girdi" lang="de" rows={4} value={metin} placeholder="Almanca yaz…" aria-label="Almanca metnin" autoCorrect="off" autoCapitalize="sentences" spellcheck={false} data-test="yaz-alan"
        onInput={(e) => setMetin((e.target as HTMLTextAreaElement).value)} />
      {!!g.kalip_de?.length && <button type="button" class="kt-dugme" data-test="kalip-ac" onClick={() => setCekmece(true)}><Simge ad="liste" boy={20} />Hazır kalıplar</button>}
      {cekmece && <AltCekmece baslik="Hazır kalıplar" onKapat={() => setCekmece(false)}>
        <div class="kt-kaliplar" lang="de" data-test="kaliplar">{g.kalip_de!.map((k) => <button type="button" key={k} class="kt-kalip" onClick={() => ekle(k)}>{k}</button>)}</div>
      </AltCekmece>}
      <Kontrol hazir={metin.trim().length > 0} onClick={() => void gonder()} metin="Gönder" />
    </>}
    {kilit && <div class="kt-kart" data-test="yaz-sonuc">
      <h3>Senin metnin</h3><p lang="de">{metin}</p>
      {sonuc === "bekliyor" && <p class="kt-not">Geri bildirim hazırlanıyor…</p>}
      {sonuc && sonuc !== "bekliyor" && (sonuc.geri
        ? <>{sonuc.geri.ozet && <p>{sonuc.geri.ozet}</p>}{sonuc.geri.duzeltmeler.map((d) => <p key={d.said} class="kt-not"><span lang="de">{d.better}</span> · {d.why_tr}</p>)}</>
        : <p class="kt-not" data-test="yaz-cevrimdisi">{cevrimici() ? "Geri bildirim şu an alınamadı; model cevapla karşılaştır." : "Çevrimdışısın: model cevapla karşılaştır; ayrıntılı geri bildirim çevrimiçi olunca."}</p>)}
    </div>}
  </>;
}

/* 10. konus: kayıt al, dinle, modelle karşılaştır */
export function KonusGovde({ g, kilit, onCevap }: Ortak & { g: G<"konus"> }) {
  const [durum, setDurum] = useState<"bos" | "dinliyor" | "hazir" | "yok">(() => (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia ? "yok" : "bos"));
  const [kayit, setKayit] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  useEffect(() => () => { rec.current?.stream.getTracks().forEach((t) => t.stop()); if (kayit) URL.revokeObjectURL(kayit); }, []);
  const bas = async () => {
    if (durum === "dinliyor") { rec.current?.stop(); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(s); const par: Blob[] = [];
      r.ondataavailable = (e) => par.push(e.data);
      r.onstop = () => { s.getTracks().forEach((t) => t.stop()); setKayit(URL.createObjectURL(new Blob(par, { type: r.mimeType }))); setDurum("hazir"); };
      rec.current = r; r.start(); setDurum("dinliyor"); haptic("selection");
    } catch { setDurum("yok"); }
  };
  return <>
    {g.sorular_de?.map((s) => <p key={s} class="kt-de kucuk" lang="de">{s}</p>)}
    {durum !== "yok" && !kilit && <MikrofonDugmesi durum={durum === "dinliyor" ? "dinliyor" : "bos"} etiket={durum === "dinliyor" ? "Kaydediyorum; bitince dokun" : durum === "hazir" ? "Yeniden kaydet" : "Dokun ve söyle"} onBas={() => void bas()} />}
    {durum === "yok" && !kilit && <p class="kt-not" data-test="kayit-yok">Bu cihazda kayıt alınamıyor; sesli söyle, sonra modeli dinle.</p>}
    <div class="kt-medya">
      {kayit && <button type="button" class="kt-dugme" data-test="kaydi-dinle" onClick={() => void new Audio(kayit).play()}><Simge ad="oynat" boy={20} />Kaydımı dinle</button>}
      {g.model_de && (kayit || durum === "yok" || kilit) && <button type="button" class="kt-dugme" data-test="model-dinle" onClick={() => void speak(g.model_de!, "de")}><Simge ad="hoparlor" boy={20} />Modeli dinle</button>}
    </div>
    {g.model_de && (kayit || durum === "yok" || kilit) && <div class="kt-kart"><p class="kt-not">Model</p><p lang="de" class="kt-de kucuk">{g.model_de}</p></div>}
    {!kilit && <Kontrol hazir={!!kayit || durum === "yok"} onClick={() => onCevap({ tur: "konus", kaydedildi: !!kayit })} metin="Tamam" />}
  </>;
}

/* 11. partner: görev kartı → sohbet → rapor */
export function PartnerGovde({ g, kilit, onCevap, api, kisi }: Ortak & { g: G<"partner">; api: Api; kisi: Kisi }) {
  const [evre, setEvre] = useState<"kart" | "sohbet" | "rapor">("kart");
  const [gecmis, setGecmis] = useState<Satir[]>([{ r: "partner", de: g.acilis_de }]);
  const [bekliyor, setBekliyor] = useState(false);
  const [cevrimdisi, setCevrimdisi] = useState(() => !cevrimici());
  const [yazarak, setYazarak] = useState(() => !sttAvailable());
  const [rapor, setRapor] = useState<PartnerRapor | null>(null);
  const ogrenciTur = gecmis.filter((s) => s.r === "learner").length;
  const kullanilan = kullanilanKaliplar(g.hedef_kalip_de, gecmis.filter((s) => s.r === "learner").map((s) => s.de));
  const soyle = async (de: string) => {
    if (!de.trim() || bekliyor) return;
    const yeni: Satir[] = [...gecmis, { r: "learner", de: de.trim() }];
    setGecmis(yeni); haptic("selection");
    if (cevrimdisi) return;
    setBekliyor(true);
    const y = await partnerYanit(api, g, yeni, kisi);
    setBekliyor(false);
    if (y.durum === "cevrimdisi") { setCevrimdisi(true); return; }
    setGecmis([...yeni, { r: "partner", de: y.reply_de }]); void speak(y.reply_de, "de");
  };
  const bitir = async () => { setEvre("rapor"); setRapor(await partnerRaporu(api, g, gecmis, kisi)); };
  if (evre === "kart") return <>
    <div class="kt-kart" data-test="gorev-karti">
      <h3>Durum</h3><p>{g.durum_tr}</p>
      <p><b>Sen:</b> {g.rol_ogrenci_tr} <b>Karşındaki:</b> {g.rol_partner_tr}</p>
      <h3>Bu kalıpları kullan</h3>
      <div class="kt-kaliplar" lang="de">{g.hedef_kalip_de.map((k) => <span key={k} class="kt-kalip">{k}</span>)}</div>
    </div>
    {cevrimdisi && <IpucuKarti simge="wifiyok">İnternet yok: karşı taraf yalnız açılışı söyler, sen kalıpları sırayla kullanırsın. Rapor yerel olur.</IpucuKarti>}
    <Kontrol hazir onClick={() => { setEvre("sohbet"); if (!cevrimdisi) void speak(g.acilis_de, "de"); }} metin="Başla" />
  </>;
  if (evre === "rapor" || kilit) return <div class="kt-kart" data-test="partner-rapor">
    <h3>Konuşma raporu</h3>
    {!rapor ? <p class="kt-not">Rapor hazırlanıyor…</p> : <>
      <div class="kt-kaliplar" lang="de">{rapor.kaliplar.map((k) => <span key={k.kalip} class={`kt-kalip${k.kullandi ? " kullandi" : ""}`}>{k.kalip}</span>)}</div>
      {rapor.ozet && <p>{rapor.ozet}</p>}
      {rapor.duzeltmeler.map((d) => <p key={d.said} class="kt-not" data-test="duzeltme"><span lang="de">{d.better}</span> · {d.why_tr}</p>)}
      {rapor.cevrimdisi && <p class="kt-not" data-test="rapor-yerel">Düzeltmeler çevrimiçi olunca gelir.</p>}
      {!kilit && <Kontrol hazir onClick={() => onCevap({ tur: "partner", ogrenciTur })} metin="Devam" />}
    </>}
  </div>;
  return <>
    <div class="kt-kaliplar" lang="de" data-test="hedef-kaliplar">{kullanilan.map((k) => <span key={k.kalip} class={`kt-kalip${k.kullandi ? " kullandi" : ""}`}>{k.kalip}</span>)}</div>
    <div class="kt-sohbet" data-test="partner-sohbet" aria-live="polite">
      {gecmis.slice(-3).map((s, i) => <KonusmaBalonu key={`${gecmis.length}-${i}`} kimin={s.r === "learner" ? "ogrenci" : "karakter"} de={s.de} ad={s.r === "partner" ? g.rol_partner_tr : undefined} />)}
      {bekliyor && <KonusmaBalonu durum="yaziliyor" de="…" ad={g.rol_partner_tr} />}
    </div>
    {cevrimdisi && <IpucuKarti simge="wifiyok"><>Şu kalıpla bir cümle kur: <span lang="de">{yerelKalip(g, ogrenciTur)}</span></></IpucuKarti>}
    <Alt>
      {yazarak ? <AnswerField voice={false} submitLabel="Gönder" placeholder="Cevabını yaz" onSubmit={(s) => void soyle(s)} disabled={bekliyor} />
        : <MicButton wide label="Sesli söyle" disabled={bekliyor} onText={(t) => void soyle(t)} />}
      <div class="kt-satir">
        <button type="button" class="kt-ikincil grow" data-test="yazarak" onClick={() => setYazarak(!yazarak)}>{yazarak ? "Sesli söyle" : "Yazarak cevapla"}</button>
        {partnerBitebilir(g, ogrenciTur) && <button type="button" class="kt-ikincil" data-test="partner-bitir" onClick={() => void bitir()}>Bitir</button>}
      </div>
    </Alt>
  </>;
}
