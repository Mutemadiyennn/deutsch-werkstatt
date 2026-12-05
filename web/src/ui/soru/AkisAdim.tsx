/**
 * AKIS AK-10 4a: halka cümlesiyle çalışan adım gövdeleri (hedef TARGET3c 1–3). Cümle, Türkçesi ve kabul listesi planın `cumle`sinden
 * ekranda çözülür (`CumleBilgi`: halka görev cümleleri → kart örnekleri). Bahçe'nin soru bileşeni kartın kendi örneğini sorar;
 * bunlar ise planlayıcının kapıdan geçirdiği cümleyi sorar (bilinmeyen 0, AK-3).
 */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Speed } from "@dw/shared";
import { dikteKarar, ruleVerdict, type Verdict } from "../../core/answer.ts";
import { tohumluRng } from "../../core/halkaTur.ts";
import { boslukGorunumu } from "../../core/ikiParca.ts";
import { speak, speakDizi, stopSpeaking, sttAvailable } from "../../services/speech.ts";
import { haptic } from "../../services/haptics.ts";
import { ActionBar, AnswerField, BilmiyorumSatiri, FeedbackBand, KonusanAd, KonusanRozet, ListenButton, MicButton } from "../kit.tsx";
import { Icon } from "../icons.tsx";
import { YuvaAlani } from "../hakkimda.tsx";
import { yapbozSozcukleri, yapbozYuvalari, yuvaCoz } from "../../core/yapbozYuva.ts";
import { tasCumleBaslari } from "../../core/ipucu.ts";
import type { Hakkimda } from "../../core/persona.ts";
import type { ProfilYuvasi } from "@dw/shared";
import { hakkimdaKaydet, hakkimdaYukle } from "../../services/hakkimda.ts";
import { serbestKonusAcik } from "../../services/konusma.ts";
import type { Gun } from "@dw/shared";
import { baglamKur, type Kisi } from "../../core/gunsonuKonus.ts";
import { GunSonuKonusAdimi } from "./GunSonuKonus.tsx";

export interface CumleBilgi { de: string; tr: string; accepted: string[]; /** kabul listesi elle yazılmamış, sözlük örneğinden üretilmiş (tek sıra): yapbozda başka sıra "yanlış" değil nötr (PM, #334 karar d) */ dinamik?: boolean; /** kalıp örneğinde yuvaya giren sözcükler (vurgulu) */ vurgu?: string[]; /** yuvaya giren, henüz öğretilmemiş tek sözcük: altında Türkçesi, sorulmaz (PM 7059008858 md. 2) */ yeni?: { sozcuk: string; tr?: string } }

const sozcukler = (de: string) => de.replace(/[.,!?;:„“"»«]/g, " ").split(/\s+/).filter(Boolean);

/**
 * Sonuç bandı + Devam: doğru da yanlış da aynı kalıp (PM-199 G-1): içerikteki tam cümle + Türkçesi; yanlışta öğrencinin cevabı.
 * `iz`: öğrencinin yazdığı cevap gövdede yerinde kalır (G-3; yapbozda taşlar zaten yerinde kalır, iz verilmez).
 */
function Sonuc({ v, cevap, bilgi, iz = false, onDevam }: { v: Verdict | "bilmiyorum"; cevap: string; bilgi: CumleBilgi; iz?: boolean; onDevam: () => void }) {
  const ok = v !== "bilmiyorum" && v.kind === "correct";
  // nötr (dinamik yapbozda başka sıra): yanlış denmez, beklenen sıra gösterilir
  const notr = v !== "bilmiyorum" && v.kind === "unchecked";
  return (
    <>
      {iz && v !== "bilmiyorum" && cevap && <div class="cevap-izi" lang="de" data-test="cevap-izi"><span class="tiny muted">Senin cevabın</span>{cevap}</div>}
      <ActionBar><div data-test="akis-sonuc" data-dogru={ok ? "1" : "0"} {...(notr ? { "data-notr": "1" } : {})}>
        <FeedbackBand kind={ok ? "ok" : notr ? "info" : "bad"} title={ok ? "Doğru" : notr ? "Beklenen sıra şu:" : v === "bilmiyorum" ? "Şöyle denir" : "Doğrusu"}>
          <div class="row" style={{ flexWrap: "nowrap", gap: 10, alignItems: "center" }}>
            <span class="grow"><b lang="de" class="fb-dogrusu" data-test="fb-dogrusu">{bilgi.de}</b>{bilgi.tr && <><br /><span class="fb-tr" data-test="fb-tr">{bilgi.tr}</span></>}{!ok && v !== "bilmiyorum" && cevap && <><br /><span class="small">Senin cevabın: <span lang="de">{cevap}</span></span></>}</span>
            <ListenButton text={bilgi.de} small slowToggle={false} />
          </div>
        </FeedbackBand>
        <button class="btn primary" style={{ width: "100%" }} data-test="akis-devam" onClick={onDevam}>Devam</button>
      </div></ActionBar>
    </>
  );
}

/** TR→DE yaz ya da sesli söyle (`soyle`; TARGET3c 3: büyük mikrofon, "Yazarak cevapla") */
export function UretAdimi({ bilgi, kip, onBitti }: { bilgi: CumleBilgi; /** yaz: TR→DE · soyle: TR→DE sesli · duy: dikte (önce duy, sonra yaz; Türkçesi yoksa da) */ kip: "yaz" | "soyle" | "duy"; onBitti: (dogru: boolean) => void }) {
  // mikrofon yoksa "söyle" adımı yazarak oynanır ve etiket bunu söyler (PM 7055715440 md. 10)
  const sesli = kip === "soyle" && sttAvailable();
  const [v, setV] = useState<Verdict | "bilmiyorum" | null>(null);
  const [cevap, setCevap] = useState("");
  const [yazarak, setYazarak] = useState(!sesli);
  useEffect(() => { if (kip === "duy") void speak(bilgi.de, "de", "normal"); }, [bilgi.de]);
  // dikte yalnız duyulan cümleyi kabul eder; görev cümlesinin öbür kabulleri ve eşdeğerlikler dikte cevabı değildir (PM-102 md. 4, İÇ-4 U-1)
  const kontrol = (s: string) => { const r = kip === "duy" ? dikteKarar(bilgi.de, s) : ruleVerdict(bilgi.accepted, s); setCevap(s); setV(r); haptic(r.kind === "correct" ? "success" : "error"); };
  return (
    <section class="stack fade" data-test={kip === "duy" ? "akis-dikte" : sesli ? "akis-soyle" : "akis-tr-de"} {...(import.meta.env.MODE === "e2e" ? { "data-cevap": kip === "duy" ? bilgi.de : bilgi.accepted[0] } : {})}>
      <div>
        <div class="kicker icerik" style={{ color: "var(--accent)" }}>{kip === "duy" ? "Duyduğunu yaz" : sesli ? "Sen söyle" : "Almanca yaz"}</div>
        {kip === "duy"
          ? <div class="row" style={{ justifyContent: "center", marginTop: 8 }}><ListenButton text={bilgi.de} label="Cümleyi dinle" metinGizli={v === null} /></div>
          : <h2 style={{ margin: 0 }}>{bilgi.tr}</h2>}
      </div>
      {v === null && !yazarak && (
        <div class="stack" style={{ alignItems: "center", gap: 8 }}>
          <MicButton wide onText={kontrol} label="Dokun ve konuş" />
          <button class="ikincil-eylem" style={{ alignSelf: "center" }} data-test="akis-yazarak" onClick={() => setYazarak(true)}>Yazarak cevapla</button>
        </div>
      )}
      {/* PM-199 G-10: giriş alanı ve "Bilmiyorum" her üretim görevinde altta, eylem çubuğunda */}
      {v === null && <ActionBar>{yazarak && <AnswerField onSubmit={(s) => kontrol(s)} voice={sesli} />}<BilmiyorumSatiri onClick={() => setV("bilmiyorum")} /></ActionBar>}
      {v !== null && <Sonuc v={v} cevap={cevap} bilgi={bilgi} iz onDevam={() => onBitti(v !== "bilmiyorum" && v.kind === "correct")} />}
    </section>
  );
}

/**
 * Boşluk: cümle kartın iki parçalı bir biçiminden geliyorsa (`formlar`) boşluklar o biçimin iki "___" yeridir,
 * cevap iki parça sırayla ("stelle vor" ya da "stelle … vor"; DENETİM-A1 P1-1). Gelmiyorsa kartın sözcüğü (planlayıcının `haric`
 * sözcükleri yerine kartın yüzeyi) cümlede boş bırakılır. Öğrenci yazar.
 */
export function BoslukAdimi({ bilgi, bosluk, formlar = [], onBitti }: { bilgi: CumleBilgi; bosluk: string[]; formlar?: { de: string; answer: string; also_ok?: string[] }[]; onBitti: (dogru: boolean) => void }) {
  const [v, setV] = useState<Verdict | "bilmiyorum" | null>(null);
  const [cevap, setCevap] = useState("");
  const parca = useMemo(() => boslukGorunumu(bilgi.de, bosluk, formlar), [bilgi.de]);
  if (!parca) return <UretAdimi bilgi={bilgi} kip={bilgi.tr ? "yaz" : "duy"} onBitti={onBitti} />;
  const iki = parca.dogru.length > 1;
  const kontrol = (s: string) => { const r = ruleVerdict(parca.kabul, s.trim()); setCevap(s); setV(r); haptic(r.kind === "correct" ? "success" : "error"); };
  return (
    <section class="stack fade" data-test="akis-bosluk" {...(import.meta.env.MODE === "e2e" ? { "data-cevap": parca.dogru.join(" ") } : {})}>
      <div>
        <div class="kicker icerik" style={{ color: "var(--accent)" }}>{iki ? "Boşlukları doldur" : "Boşluğu doldur"}</div>
        <div class="de-lg" lang="de">{parca.metin.flatMap((m, n) => (n < parca.metin.length - 1 ? [m, <span key={n} class="bosluk" aria-label="boşluk">____</span>] : [m]))}</div>
        {bilgi.tr && <p class="small muted" style={{ margin: 0 }}>{bilgi.tr}</p>}
        {iki && <p class="small muted" style={{ margin: 0 }} data-test="bosluk-iki">İki boşluk var: iki kelimeyi sırayla yaz.</p>}
      </div>
      {v === null && <ActionBar><AnswerField onSubmit={(s) => kontrol(s)} voice={false} placeholder={iki ? "Eksik kelimeler…" : "Eksik kelime…"} /><BilmiyorumSatiri onClick={() => setV("bilmiyorum")} /></ActionBar>}
      {v !== null && <Sonuc v={v} cevap={cevap} bilgi={bilgi} iz onDevam={() => onBitti(v !== "bilmiyorum" && v.kind === "correct")} />}
    </section>
  );
}

/**
 * Yapboz (TARGET3c 2): sözcük taşları karışık; dokununca cümleye. Küçük sözcüğün altında Türkçesi (K10: ilk iki görüş, çağıran verir).
 * O-1b md. 2 (D-1 P1-3): profil boşken yuva ("(ülken)") taş olmaz. Cihazda değer varsa yerleşir; yoksa bayrak açıkken (PM-148 karar 2)
 * alan o an isteğe bağlı sorulur; sorulmazsa ya da geçilirse yuva "…" kalır, taş ve karşılaştırma dışında.
 */
export function YapbozAdimi({ bilgi: ham, tohum, ipucu, onBitti }: { bilgi: CumleBilgi; tohum: string; ipucu: (sozcuk: string, cumle?: { de: string; tr: string }, basta?: boolean, konum?: number) => string | undefined; onBitti: (dogru: boolean, notr?: boolean) => void }) {
  const yuvalar = useMemo(() => yapbozYuvalari(ham.de).filter((y): y is ProfilYuvasi => y !== "name"), [ham.de]);
  const [ek, setEk] = useState<Hakkimda>({});
  const [taslakP, setTaslakP] = useState<Hakkimda>({});
  const [sor, setSor] = useState(() => yuvalar.length > 0 && serbestKonusAcik());
  // cihazdaki değer gelmeden taş gösterilmez: sonradan gelirse taşlar seçim varken yeniden karılmasın (inceleme #317 P2-2)
  const [hazir, setHazir] = useState(!yuvalar.length);
  useEffect(() => {
    if (!yuvalar.length) return;
    void hakkimdaYukle().then((v) => { setEk(v); if (yuvalar.every((y) => v[y]?.trim())) setSor(false); }).catch(() => undefined).finally(() => setHazir(true));
  }, [ham.de]);
  const bilgi = useMemo(() => yuvaCoz(ham, ek), [ham, ek]);
  const taslar = useMemo(() => {
    const s = yapbozSozcukleri(bilgi.de); const r = tohumluRng(tohum);
    const x = s.map((t, i) => ({ t, i }));
    for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)) % (i + 1); [x[i], x[j]] = [x[j]!, x[i]!]; }
    if (x.every((y, i) => y.i === i) && x.length > 1) x.push(x.shift()!);
    return x;
  }, [bilgi.de]);
  // cümle başı taşlar: ilk taş ve . ? ! : sonrası (#342 inceleme P1-2: ikinci cümlenin "Sie"si de cümle başıdır)
  const baslar = useMemo(() => tasCumleBaslari(bilgi.de), [bilgi.de]);
  const [secilen, setSecilen] = useState<number[]>([]);
  useEffect(() => { setSecilen([]); }, [bilgi.de]);
  const [v, setV] = useState<Verdict | "bilmiyorum" | null>(null);
  const cumle = secilen.map((k) => taslar[k]!.t).join(" ");
  // boş yuva "…": taş değil; kurulan sırada yerinde sabit, dokunulmaz çip (inceleme #317 P2-1)
  const bosYer = bilgi.de.replace(/[.,!?;:„“"»«]/g, " ").split(/\s+/).filter(Boolean).indexOf("…");
  const sabit = <span class="wchip" lang="de" data-test="yapboz-yuva-sabit" aria-label="kendi bilgin (boş)" style={{ opacity: 0.6, pointerEvents: "none" }}>…</span>;
  // PM kararı (#334 d): sabit maddede (accepted[] elle yazılmış) kural birebir; dinamik yapbozda bütün taşlar kullanılmış ama sıra
  // beklenenden farklıysa hüküm nötr: "Beklenen sıra şu: …", olumsuz kanıt yazılmaz, kart yakın tekrara girer
  const kontrol = () => {
    const ok = bilgi.accepted.some((a) => yapbozSozcukleri(a).join(" ").toLowerCase() === cumle.toLowerCase());
    const r: Verdict = ok ? ruleVerdict([cumle], cumle) : bilgi.dinamik && secilen.length === taslar.length ? { kind: "unchecked", best: bilgi.de, note: "Beklenen sıra" } : ruleVerdict([bilgi.de], cumle);
    setV(r); haptic(ok ? "success" : r.kind === "unchecked" ? "selection" : "error");
  };
  return (
    <section class="stack fade" data-test="akis-yapboz">
      <div>
        <div class="kicker icerik" style={{ color: "var(--accent)" }}>{bilgi.tr ? "Cümleyi kur" : "Dinle, sonra kur"}</div>
        {bilgi.tr ? <h2 style={{ margin: 0 }}>{bilgi.tr}</h2> : <div class="row" style={{ justifyContent: "center", marginTop: 8 }}><ListenButton text={bilgi.de} label="Cümleyi dinle" metinGizli={v === null} /></div>}
      </div>
      {sor && <section class="card stack" style={{ gap: 8 }} data-test="yapboz-profil">
        <p class="small" style={{ margin: 0 }}>Bu cümleyi kendi bilginle kuracaksın. İstersen yaz; yalnız bu cihazda kalır.</p>
        {yuvalar.map((y) => <YuvaAlani y={y} deger={taslakP[y] ?? ""} degis={(v) => setTaslakP({ ...taslakP, [y]: v })} />)}
        <button class={yuvalar.some((y) => taslakP[y]?.trim()) ? "btn primary" : "btn"} style={{ width: "100%" }} data-test="yapboz-profil-kaydet" disabled={!yuvalar.some((y) => taslakP[y]?.trim())} onClick={async () => {
          const once = await hakkimdaYukle().catch((): Hakkimda => ({}));
          setEk(await hakkimdaKaydet({ ...once, ...taslakP }).catch(() => ({ ...once, ...taslakP }))); setSor(false);
        }}>Kaydet</button>
        <div style={{ textAlign: "center" }}><button class="ikincil-eylem" data-test="yapboz-profil-gec" onClick={() => setSor(false)}>Şimdilik geç</button></div>
      </section>}
      {!sor && hazir && <>
      <div class="slot" data-test="yapboz-cumle" aria-label="Kurduğun cümle">
        {secilen.flatMap((k, n) => [...(n === bosYer ? [sabit] : []), <button type="button" class="wchip" lang="de" disabled={v !== null} onClick={() => setSecilen(secilen.filter((_, m) => m !== n))}>{taslar[k]!.t}</button>])}
        {bosYer >= 0 && secilen.length === bosYer && sabit}
      </div>
      <div class="row" style={{ gap: 8, flexWrap: "wrap", justifyContent: "center" }} data-test="yapboz-taslar">
        {taslar.map((x, k) => { const tr = ipucu(x.t, bilgi, baslar[x.i] ?? x.i === 0, x.i); return (
          <button type="button" class={`wchip${secilen.includes(k) ? " used" : ""}`} disabled={secilen.includes(k) || v !== null} data-test="yapboz-tas"
            style={{ flexDirection: "column", lineHeight: 1.1 }} onClick={() => { setSecilen([...secilen, k]); void speak(x.t, "de", "normal" as Speed); }}>
            <span lang="de">{x.t}</span>{tr && <span class="tiny muted" style={{ fontWeight: 600 }}>{tr}</span>}
          </button>); })}
      </div>
      {v === null && <ActionBar>
        <button class="btn primary" style={{ width: "100%" }} data-test="akis-kontrol" disabled={secilen.length !== taslar.length} onClick={kontrol}>Kontrol et</button>
        <div class="bilmiyorum-satir">
          <button class="ikincil-eylem" data-test="akis-dinle" onClick={() => void speak(bilgi.de, "de", "normal")}>Dinle</button>
          <button class="ikincil-eylem" data-test="akis-bilmiyorum" onClick={() => setV("bilmiyorum")}>Bilmiyorum</button>
        </div>
      </ActionBar>}
      {v !== null && <Sonuc v={v} cevap={cumle} bilgi={bilgi} onDevam={() => onBitti(v !== "bilmiyorum" && v.kind === "correct", v !== "bilmiyorum" && v.kind === "unchecked")} />}
      </>}
    </section>
  );
}

/** Yeni kalıp (TARGET3c 1): kalıp büyük, yuva vurgulu; Türkçesi; örnekler sesli; tek birincil "Anladım" */
export function KalipAdimi({ kalip, ornekler, onBitti }: { kalip: { de: string; tr: string }[]; ornekler: CumleBilgi[]; onBitti: () => void }) {
  // yuva: altı çizili boşluk (TARGET3c 1); "…" hapı yükleniyor göstergesine benziyordu (PM 7055715440 md. 2)
  const yuvali = (s: string) => s.split(/(…|\{[^}]*\})/).map((p) => (p === "…" || /^\{/.test(p) ? <span class="kalip-yuva" aria-label="boşluk">{"\u00A0".repeat(6)}</span> : p));
  // "önce duy": girişte ilk örnek kendiliğinden okunur
  useEffect(() => { if (ornekler[0]) void speak(ornekler[0].de, "de", "normal"); }, []);
  const vurgulu = (o: CumleBilgi) => { const v = new Set(o.vurgu ?? []); return o.de.split(/(\s+|[.,!?;:„“"»«]+)/).filter((w) => w !== "").map((w) => (v.has(w) ? <mark class="tanit-vurgu">{w}</mark> : w)); };
  return (
    <section class="stack fade" data-test="akis-kalip">
      <div class="kicker icerik etiket" style={{ color: "var(--accent)" }}>Yeni kalıp</div>
      {kalip.map((k) => <div data-test="kalip-cerceve"><div class="de-lg" lang="de">{yuvali(k.de)}</div><p class="small muted" style={{ margin: 0 }}>{k.tr}</p></div>)}
      {ornekler.length > 0 && <section class="card stack" style={{ gap: 6 }} data-test="kalip-ornekler">
        {ornekler.slice(0, 3).map((o) => <div class="row" data-test="kalip-ornek" style={{ flexWrap: "nowrap", gap: 10, alignItems: "center" }}><span class="grow"><b lang="de">{vurgulu(o)}</b><br /><span class="small muted">{o.tr}</span>{o.yeni && <><br /><span class="small" data-test="kalip-yeni"><b lang="de">{o.yeni.sozcuk}</b>: {o.yeni.tr ?? "yeni sözcük"}</span></>}</span><ListenButton text={o.de} small slowToggle={false} /></div>)}
      </section>}
      <ActionBar><button class="btn primary" style={{ width: "100%" }} data-test="akis-devam" onClick={onBitti}>Anladım</button></ActionBar>
    </section>
  );
}

/**
 * Yeni kelime (TARGET3b 2, K10): Almanca cümle en büyük öğe; kartın sözcüğü vurgulu; K(t) dışındaki tek sözcük altı noktalı,
 * dokununca Türkçesi (sorulmaz). Altta kelime kutusu: Almanca + Türkçe + ses (Yavaş). "Anladım" tek birincil düğme.
 */
export function TanitAdimi({ bilgi, kelime, tr, vurgu, isaretli, onBitti }: { bilgi: CumleBilgi; kelime: string; tr: string; vurgu: string[]; isaretli: { sozcuk: string; tr?: string }[]; onBitti: () => void }) {
  const [acik, setAcik] = useState<string | null>(null);
  const v = new Set(vurgu.map((x) => x.toLowerCase())), isr = new Map(isaretli.map((x) => [x.sozcuk.toLowerCase(), x.tr]));
  const parcalar = bilgi.de.split(/(\s+|[.,!?;:„“"»«]+)/).filter((x) => x !== "");
  // "önce duy": cümle girişte kendiliğinden okunur; yanında cümlenin, kartta kelimenin dinle düğmesi (PM 7055715440 md. 11)
  useEffect(() => { void speak(bilgi.de, "de", "normal"); }, [bilgi.de]);
  return (
    <section class="stack fade" data-test="akis-tanit">
      <div class="kicker icerik etiket" style={{ color: "var(--accent)" }}>Yeni kelime</div>
      <div class="row" style={{ flexWrap: "nowrap", gap: 10, alignItems: "flex-start" }}>
      <div class="de-lg grow" lang="de" style={{ fontSize: "1.7rem" }} data-test="tanit-cumle">
        {parcalar.map((p) => {
          const k = p.toLowerCase();
          if (v.has(k)) return <mark class="tanit-vurgu">{p}</mark>;
          if (isr.has(k)) return <button type="button" class="tanit-isaret" data-test="tanit-isaret" aria-label={`${p}: Türkçesini göster`} onClick={() => setAcik(acik === k ? null : k)}>{p}</button>;
          return p;
        })}
      </div>
      <span style={{ flex: "none", marginTop: 6 }} data-test="tanit-cumle-dinle"><ListenButton text={bilgi.de} small slowToggle={false} /></span>
      </div>
      {acik && <p class="small" style={{ margin: 0 }} data-test="tanit-isaret-tr"><b lang="de">{acik}</b>: {isr.get(acik) ?? "—"}</p>}
      <p class="small muted" style={{ margin: 0 }}>{bilgi.tr}</p>
      <section class="card row" style={{ flexWrap: "nowrap", gap: 10, alignItems: "center" }} data-test="tanit-kelime">
        <span class="grow"><b lang="de" style={{ fontSize: "1.15rem" }}>{kelime}</b><br /><span class="small muted">{tr}</span></span>
        <ListenButton text={kelime} small />
      </section>
      {isaretli.length > 0 && <p class="tiny muted" style={{ margin: 0 }}>Altı noktalı kelimeyi henüz öğrenmedin. Dokununca Türkçesini görürsün; sana sorulmaz.</p>}
      <ActionBar><button class="btn primary" style={{ width: "100%" }} data-test="akis-devam" onClick={onBitti}>Anladım</button></ActionBar>
    </section>
  );
}

export interface SahneVeri { ortam_tr?: string; satirlar: { r: string; de: string; tr: string }[]; soru: { q_tr: string; opts: string[]; ans: number } }

/** Mini sahne (TARGET3b 5, K6): önce ses (karakter sesleriyle), metin sonra açılır; tek anlama sorusu, seçilince "Kontrol et" */
export function SahneAdimi({ sahne, onBitti }: { sahne: SahneVeri; onBitti: (dogru: boolean) => void }) {
  const [dinledi, setDinledi] = useState(false);
  const [calisiyor, setCalisiyor] = useState(false);
  const [metin, setMetin] = useState(false);
  const [secim, setSecim] = useState<number | null>(null);
  const [bitti, setBitti] = useState(false);
  const kimler = sahne.satirlar.map((s) => s.r);
  // PM-132 md. 2b: dinlerken konuşanın adı; DENETİM-1 P1-2: ekranda ham kimlik (ch:…, ogrenci) değil ad
  const [kim, setKim] = useState<string>();
  // ekrandan çıkınca (ya da sesler beklenirken adım değişince) dizi sonraki ekranda çalmaz (inceleme #291 P2-7)
  const kosu = useRef(0);
  useEffect(() => () => { kosu.current++; stopSpeaking(); }, []);
  const dinle = async () => { const k = ++kosu.current; setCalisiyor(true); try { await speakDizi(sahne.satirlar.map((s) => ({ de: s.de, kim: s.r })), "normal", 400, () => kosu.current !== k, (i) => setKim(kimler[i])); } finally { if (kosu.current === k) { setKim(undefined); setCalisiyor(false); setDinledi(true); } } };
  const ok = secim === sahne.soru.ans;
  return (
    <section class="stack fade" data-test="akis-sahne" data-dinledi={dinledi ? "1" : "0"}>
      {sahne.ortam_tr && <p class="small" style={{ margin: 0 }} data-test="sahne-ortam">{sahne.ortam_tr} Önce dinle, sonra oku.</p>}
      {/* T-0 (PM-153 md. 1 satır 2): sahnenin tek dinleme yolu konuşanların sesleriyle; bütün satırları tek sesle okuyan düğme kalktı */}
      <div class="row" style={{ justifyContent: "center", gap: 12 }}>
        <button class="btn sm" data-test="sahne-dinle" disabled={calisiyor} onClick={() => void dinle()}><Icon name="volume" /> {calisiyor ? "Dinleniyor…" : dinledi ? "Yeniden dinle" : "Dinle"}</button>
      </div>
      {calisiyor && <KonusanRozet kim={kim} kimler={kimler} gizle={JSON.stringify(sahne.soru.opts)} />}
      {(dinledi || metin) ? (
        <section class="card stack" style={{ gap: 8 }} data-test="sahne-metin">
          {sahne.satirlar.map((s) => (
            <div class="row" style={{ flexWrap: "nowrap", gap: 8, alignItems: "flex-start" }}>
              <span class="grow"><KonusanAd kim={s.r} kimler={kimler} gizle={JSON.stringify(sahne.soru.opts)} /><b lang="de">{s.de}</b><br /><span class="small muted">{s.tr}</span></span>
              <ListenButton text={s.de} small slowToggle={false} kim={s.r} sahne={kimler} />
            </div>))}
        </section>
      ) : <div style={{ textAlign: "center" }}><button class="ikincil-eylem" style={{ alignSelf: "center" }} data-test="sahne-metni-ac" onClick={() => setMetin(true)}>Metni göster</button></div>}
      <section class="stack" style={{ gap: 8 }} data-test="sahne-soru">
        <div class="kicker icerik" style={{ color: "var(--accent)" }}>Sahne bitti. Anladın mı?</div>
        <h2 style={{ margin: 0 }}>{sahne.soru.q_tr}</h2>
        <div role="group">{sahne.soru.opts.map((o, k) => (
          <button class={`opt${!bitti ? (secim === k ? " sel" : "") : k === sahne.soru.ans ? " right" : k === secim ? " wrong" : ""}`} disabled={bitti} data-opt={k}
            {...(import.meta.env.MODE === "e2e" ? { "data-right": k === sahne.soru.ans ? "1" : undefined } : {})} onClick={() => setSecim(k)}>{o}</button>))}</div>
      </section>
      {bitti && <FeedbackBand kind={ok ? "ok" : "bad"} title={ok ? "Doğru" : `Doğrusu: ${sahne.soru.opts[sahne.soru.ans]}`} />}
      <ActionBar>
        {!bitti
          ? <button class="btn primary" style={{ width: "100%" }} data-test="sahne-kontrol" disabled={secim === null} onClick={() => { setBitti(true); setMetin(true); haptic(ok ? "success" : "error"); }}>Kontrol et</button>
          : <button class="btn primary" style={{ width: "100%" }} data-test="akis-devam" onClick={() => onBitti(ok)}>Devam</button>}
      </ActionBar>
    </section>
  );
}

/**
 * Kod-3 gün sonu sesli konuşması (`Adim.ders.id === GUNSONU_KONUS`): bağlam günün `prova`sından (kişiselleştirilmiş: ekranda ad yerinde;
 * yapay zekâya giderken `gunsonuKonus.ts` adı "[Name]" yapar). Prova içerikten kalktıysa ya da açılışı yoksa adım kendiliğinden geçer.
 */
export function GunSonuKonusYonlendir({ gun, karakter, kisi, onBitti }: { gun: Pick<Gun, "day" | "level" | "prova"> | undefined; karakter?: { name: string; role_tr?: string }; kisi: Kisi; onBitti: () => void }) {
  const b = gun ? baglamKur(gun, karakter) : null;
  useEffect(() => { if (!b) onBitti(); }, []);
  if (!b || !gun) return null;
  return <GunSonuKonusAdimi b={b} kim={gun.prova?.karsi} kisi={kisi} gun={gun.day} onBitti={onBitti} />;
}
