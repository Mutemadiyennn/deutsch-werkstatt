/**
 * Ortak alıştırma maddesi (#58 A5; temel ders, ileride prova ve okuma soruları): `Drill` şemasının bütün türleri.
 * Değerlendirme yapay zekâsız ve iki yönlü doğru (RQ-Ş21): kurallar → tanınmayan cevapta karar öğrencinin (D-097),
 * dönüşümde verilen cümlenin tekrarı doğru değil, `strictNumberWords` maddede yazılan rakam kabul edilmez (yalnızca yazıda).
 */
import { useMemo, useState } from "preact/hooks";
import type { Drill } from "@dw/shared";
import { isSameAsGiven, kabaDenetim, kapaliYanlis, ruleVerdict } from "../core/answer.ts";
import { esEsit, esNorm, saat12, yazimNotu } from "../core/esdeger.ts";
import { judgeWord, lev, norm, numberWordHint } from "../core/grading.ts";
import { boslukDolu } from "../core/garden.ts";
import { dinleBasligi } from "../core/dinle.ts";
import { fillName } from "../core/persona.ts";
import { addClaim } from "../data/db.ts";
import { haptic } from "../services/haptics.ts";
import { sttAvailable } from "../services/speech.ts";
import { ActionBar, AnswerField, BilmiyorumSatiri, FeedbackBand, ListenButton, YanlisIci } from "./kit.tsx";
import { Rich } from "./rich.tsx";

const E2E = import.meta.env.MODE === "e2e";
/** "claimed": öğrenci "Benimki de aynı anlamda" dedi — madde sayılmaz (ne doğru ne yanlış), kanıt yazılmaz, kart yakın tekrara girer (PM-185 P0-6) */
export type DrillSonuc = "correct" | "wrong" | "claimed";

/**
 * Sayı, gün, ay ve saat kelimeleri (norm() sonrası yazımla: ü→ue, ß→ss; rakamlar norm'da yazıya döner).
 * Cevabın bu kelimelerden oluşan kümesi kabul biçimlerinden HİÇBİRİNİNKİYLE aynı değilse cevap "yakın" değil, yanlıştır
 * (on yedi ≠ on altı); kelime sırası ya da biçim farkı (Donnerstag ist heute.) karar öğrencide kalır — inceleme #65 2. tur.
 */
const ANAHTAR = new RegExp("^(o\\d+|null|eins?|zwei|zwo|drei|vier|fuenf|sechs|sieben|acht|neun|zehn|elf|zwoelf|\\w*zehn|\\w*zig|\\w*und\\w*zig|\\w*ssig|hundert|tausend|halb|viertel|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|januar|februar|maerz|april|mai|juni|juli|august|september|oktober|november|dezember|heute|morgen|gestern|uebermorgen|vorgestern)$");
const SAYI_KELIME = /\b(null|eins|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf|\w+zehn|\w+zig|hundert)\b/i;
// esNorm: saat/tarih/sıra sayısı tek biçimde (halb zehn = 9:30, 3. Mai = dritten Mai); saat12: 14:30 ↔ halb drei açık yanlış değil
const anahtarlar = (s: string) => [...new Set(saat12(esNorm(s)).split(" ").filter((w) => ANAHTAR.test(w)))].sort().join(" ");

/**
 * Bir maddeyi değerlendirir (saf; test edilir).
 *  - {name} yuvası öğrencinin cevabındaki adla doldurulur (ad girilmemiş profil; fillName)
 *  - kabul listesinde birebir olan cevap her zaman doğru (ör. "Du bist müde?" tonlamalı soru, dönüşümde de)
 *  - sayı kelimesiyle cevaplanan maddede yazılan rakam kabul edilmez (strictNumberWords; içerikte işaret yoksa kabul
 *    cevabında sayı kelimesi ve rakam yoksa kendiliğinden) — yalnızca yazıda
 *  - sayı/gün/ay kelimesi farklıysa "kontrol edemedim" değil yanlış
 */
/** Kapalı uçlu madde: cevap verilen parçalardan kurulur ya da duyulanın aynısıdır (sıraya koy, boşluk, dikte) */
export const kapaliMi = (d: Drill): boolean => d.k === "order" || d.k === "gap" || d.k === "pick" || (d.k === "listen_and_respond" && d.accepted.some((a) => norm(a) === norm(d.audio_de)));
/**
 * PM-185 eki 5 md. 5 (P0-9): görev türü → izinli giriş kipi.
 * | görev | giriş |
 * |---|---|
 * | dikte ("Duyduğunu yaz": cevap duyulanın aynısı) | yalnız yazı — duyduğunu yazma konuşarak yapılamaz |
 * | söyle / gölge konuşma (Akış, Medya gölge) | yalnız mikrofon (kendi bileşenleri) |
 * | cevap ver (guided_response, listen_and_respond yanıt), Türkçeden Almanca, dönüştür, boşluk | mikrofon + yazı |
 * | sıraya koy, seçmeli | taş / seçenek |
 */
export const dikteMi = (d: Drill): boolean => d.k === "listen_and_respond" && d.accepted.some((a) => norm(a) === norm(d.audio_de));
export function girisKipi(d: Drill): "yazi" | "ikisi" | "tas" | "secim" {
  if (d.k === "pick") return "secim";
  if (d.k === "order") return "tas";
  return dikteMi(d) ? "yazi" : "ikisi";
}
/**
 * Geri bildirimde basılan Almanca cümle (PM-199 G-1/G-2): her zaman içerikteki tam hâliyle (büyük harf, son noktalama).
 * Doğru cevapta öğrencinin cevabına denk gelen kabul biçimi (boşlukta cümleye yerleşmiş hâli); denk gelen yoksa ilk kabul.
 * Sıraya koy taşları noktalamasız birleşir; bant onu değil içerikteki cümleyi yazar.
 */
export function bantCumlesi(d: Exclude<Drill, { k: "pick" }>, answer: string): string {
  const acc = d.accepted.map((a) => fillName(a, answer));
  const tam = (x: string) => norm(x) === norm(answer) || esEsit(x, answer);
  if (d.k === "gap") {
    // inceleme #351 P2-1: sondaki ipucu parantezi ("(müssen)") bantta görünmez; bütün boşluklar doldurulur ("sage … ab")
    const govde = bantGovdesi(d.de);
    const doldur = (a: string) => boslukDolu({ de: govde, answer: a });
    const kisa = acc.find(tam);
    if (kisa) return doldur(kisa);
    const uzun = acc.find((a) => tam(doldur(a)) || tam(d.de.replace(/___/g, a)));
    return doldur(uzun ?? enYakin(acc, answer, doldur));
  }
  return acc.find(tam) ?? enYakin(acc, answer);
}
/** boşluk cümlesinin bantta basılan gövdesi: sondaki ipucu parantezi atılır */
export const bantGovdesi = (de: string): string => de.replace(/\s*\([^()]*\)\s*$/, "").trim();
/**
 * inceleme #351 P2-2: yazım toleransıyla doğru sayılan cevapta ("Vilen Dank") bant öğrencinin yazdığına en yakın kabul biçimini basar
 * ("Danke." değil "Vielen Dank."). Boş cevapta ("Bilmiyorum") ilk kabul.
 */
export function enYakin(acc: readonly string[], answer: string, bicim: (a: string) => string = (a) => a): string {
  const c = norm(answer);
  if (!c) return acc[0]!;
  let best = acc[0]!, uzak = Infinity;
  for (const a of acc) { const u = Math.min(lev(norm(a), c), lev(norm(bicim(a)), c)); if (u < uzak) { uzak = u; best = a; } }
  return best;
}
/** yanlış bandının "Doğrusu:" cümlesi: boşlukta ipucu parantezi atılır (P2-1); değerlendirme (drillVerdict) değişmez */
export const dogrusuGorunum = (d: Drill, best: string): string => (d.k === "gap" ? bantGovdesi(best) : best);
/** Bantta Almanca cümlenin altındaki Türkçesi (içerikte varsa) */
export const bantTr = (d: Drill): string | undefined => (d.k === "gap" || d.k === "order" || d.k === "tr_de" ? d.tr : undefined);

export function drillVerdict(d: Drill, answer: string, typed = true, artikel?: { de: string; art: string }): { kind: "correct" | "wrong" | "unchecked"; best: string; note?: string } {
  if (d.k === "pick") return { kind: "wrong", best: d.opts[d.ans] ?? "" };
  const acc = d.accepted.map((a) => fillName(a, answer));
  const best = d.k === "gap" ? d.de.replace("___", acc[0]!) : acc[0]!;
  const list = d.k === "gap" ? [...acc, ...acc.map((a) => d.de.replace("___", a))] : acc;
  // rakam kuralı norm() karşılaştırmasından ÖNCE: norm rakamı yazıya çevirir ("17" = "siebzehn")
  // istemde rakam varsa (ör. adres "Brunnengasse 7") kendiliğinden rakam yasağı yok; içerikte açık işaret her zaman geçerli
  const istem = d.k === "gap" ? d.de : d.k === "transform" ? d.from_de : d.k === "guided_response" ? d.situation_tr + d.prompt_de : d.k === "listen_and_respond" ? (d.situation_tr ?? "") + d.audio_de : d.tr;
  const strict = d.strictNumberWords ?? (!/\d/.test(istem) && acc.every((x) => !/\d/.test(x)) && acc.some((x) => SAYI_KELIME.test(x)));
  if (typed && strict && acc.every((x) => !/\d/.test(x))) { const h = numberWordHint(answer); if (h) return { kind: "wrong", best, note: h }; }
  const tam = list.find((a) => norm(a) === norm(answer) || esEsit(a, answer));
  if (tam) return { kind: "correct", best, note: yazimNotu(tam, answer) };
  // isim kartı (hatırlama turu): artikel zorunlu; kelime doğru ama artikel eksik/yanlışsa açıklamalı yanlış
  if (artikel) { const j = judgeWord(answer, artikel.de, artikel.art); if (j.ok) return { kind: "correct", best }; if (j.why_tr) return { kind: "wrong", best, note: j.why_tr }; }
  if (d.k === "transform" && isSameAsGiven(d.from_de, answer)) return { kind: "wrong", best, note: "Verilen cümleyi tekrarladın; istenen biçimde söyle." };
  const v = ruleVerdict(list, answer);
  if (v.kind === "correct") return { kind: "correct", best, note: v.note };
  if (v.kind === "wrong" && v.note) return { kind: "wrong", best: v.best, note: v.note };
  // PM P0-6: kapalı uçlu madde (sıraya koy, boşluk, dikte) "denetleyemedi"ye düşmez: kurallar tanımadıysa yanlış
  if (v.kind === "ask_ai" && kapaliMi(d)) { const y = kapaliYanlis(list, answer, best); return { kind: "wrong", best, ...(y.kind === "wrong" && y.note ? { note: y.note } : {}) }; }
  if (v.kind === "ask_ai") {
    // PM-185 P0-6: serbest üretimde önce cihaz içi kaba denetim (aynı sözcükler başka sıra, eksik ya da fazla sözcük)
    const kaba = kabaDenetim(list, answer, best);
    if (kaba?.kind === "wrong") return { kind: "wrong", best: kaba.best, ...(kaba.note ? { note: kaba.note } : {}) };
    // anahtar kelime (sayı, gün, ay) kümesi hiçbir kabul biçimininkiyle aynı değilse açık bir yanlıştır
    const k = anahtarlar(answer);
    if (!list.some((x) => anahtarlar(x) === k)) return { kind: "wrong", best, note: undefined };
    return { kind: "unchecked", best };
  }
  return { kind: "wrong", best, note: undefined };
}

export const KICKER: Record<Drill["k"], string> = {
  pick: "Seç", gap: "Boşluğu doldur", order: "Sıraya koy", transform: "Dönüştür", guided_response: "Cevap ver",
  listen_and_respond: "Dinle ve cevap ver", tr_de: "Almanca söyle"
};
/** Maddenin başlığı: dinle maddesinde dikte mi cevap mı, maddenin kendisinden (D-2a P1-1) */
export const drillBasligi = (d: Drill): string => (d.k === "listen_and_respond" ? dinleBasligi(d) : KICKER[d.k]);

/** Maddenin istemi (seçmeli hariç): DrillView ve seviye tespiti ortak */
export function DrillIstem({ d }: { d: Exclude<Drill, { k: "pick" }> }) {
  return d.k === "gap" ? <><div class="de-lg" lang="de">{d.de.split("___").map((p, j) => <>{j > 0 && <span class="gapblank" aria-label="boşluk" />}{p}</>)}</div><p class="small muted">{d.tr}</p><p class="tiny muted">Boşluğa gelen kelimeyi ya da bütün cümleyi yaz.</p></>
    : d.k === "order" ? <><div class="de-lg">{d.tr}</div></>
    : d.k === "transform" ? <><p class="small"><Rich text={d.instr_tr} /></p><div class="de-lg" lang="de">{d.from_de}</div></>
    : d.k === "guided_response" ? <><p class="yonerge"><Rich text={d.situation_tr} /></p><div class="row"><ListenButton text={d.prompt_de} small /><span class="de" lang="de">„{d.prompt_de}“</span></div></>
    : d.k === "listen_and_respond" ? <>{d.situation_tr && <p class="yonerge"><Rich text={d.situation_tr} /></p>}<div class="row"><ListenButton text={d.audio_de} speed={d.speed} /></div><p class="tiny muted">Metin gösterilmiyor: yalnızca dinle.</p></>
    : <div class="de-lg">{d.tr}</div>;
}

export function DrillView({ d, sira, onDone, artikel }: { d: Drill; sira?: string; onDone: (s: DrillSonuc) => void; artikel?: { de: string; art: string } }) {
  const [v, setV] = useState<{ kind: "correct" | "wrong" | "unchecked"; best: string; note?: string; a: string } | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  // mikrofon yoksa "söyle" denmez: cevap yazarak verilir (PM 7055715440 md. 10)
  const kicker = `${d.k === "tr_de" && !sttAvailable() ? "Almanca yaz" : drillBasligi(d)}${sira ? ` · ${sira}` : ""}`;
  const done = (s: DrillSonuc) => { setV(null); setPicked(null); onDone(s); };

  if (d.k === "pick") return (
    <section class="card stack fade" data-test="drill-pick">
      <div class="kicker">{kicker}</div>
      <h3><Rich text={d.q_tr} /></h3>
      <div role="group">{d.opts.map((o, k) => <button class={`opt${picked === null ? "" : k === d.ans ? " right" : k === picked ? " wrong" : ""}`} disabled={picked !== null} data-opt={k}
        {...(E2E ? { "data-right": k === d.ans ? "1" : undefined } : {})} onClick={() => { setPicked(k); haptic(k === d.ans ? "success" : "error"); }}>{o}</button>)}</div>
      {picked !== null && <ActionBar>
        <FeedbackBand kind={picked === d.ans ? "ok" : "bad"} title={picked === d.ans ? "Doğru." : `Doğrusu: ${d.opts[d.ans]}`}>{d.why_tr && <Rich text={d.why_tr} />}</FeedbackBand>
        <button class="btn primary block" data-test="next" onClick={() => done(picked === d.ans ? "correct" : "wrong")}>Devam</button></ActionBar>}
    </section>
  );

  const prompt = <DrillIstem d={d} />;
  const cevap = d.k === "gap" ? d.accepted[0] : d.accepted[0];
  const submit = (a: string, mode: "typed" | "voice") => { const r = drillVerdict(d, a, mode === "typed", artikel); setV({ ...r, a }); haptic(r.kind === "correct" ? "success" : r.kind === "wrong" ? "error" : "selection"); };
  /** "Bilmiyorum": yanlış sayılır, doğrusu gösterilir (PM-199 G-10: her üretim görevinde girişin altında aynı yerde) */
  const bilmiyorum = () => { setV({ kind: "wrong", best: bantCumlesi(d, ""), a: "" }); haptic("error"); };
  const tr = bantTr(d);
  return (
    <section class="card stack fade" data-test={`drill-${d.k}`} {...(E2E ? { "data-cevap": cevap } : {})}>
      <div class="kicker">{kicker}</div>
      {prompt}
      {/* PM-199 G-3: cevaptan sonra öğrencinin dizdiği taşlar / yazdığı cevap yerinde kalır */}
      {d.k === "order"
        ? <OrderChips target={d.accepted[0]!} given={d.de} bitti={!!v} altta bilmiyorum={bilmiyorum} onSubmit={(a) => submit(a, "typed")} />
        : !v ? <ActionBar><AnswerField onSubmit={submit} voice={girisKipi(d) === "ikisi"} /><BilmiyorumSatiri test="drill-bilmiyorum" onClick={bilmiyorum} /></ActionBar>
          : v.a && <div class="cevap-izi" lang="de" data-test="cevap-izi"><span class="tiny muted">Senin cevabın</span>{v.a}</div>}
      {v && <ActionBar>
        {v.kind === "correct" ? <FeedbackBand kind="ok" title="Doğru."><div class="fb-dogrusu" lang="de" data-test="fb-dogrusu">{bantCumlesi(d, v.a)}</div>{tr && <div class="fb-tr" data-test="fb-tr">{tr}</div>}{v.note && <div class="small" data-test="yazim-notu">{v.note}</div>}</FeedbackBand>
          : v.kind === "unchecked" ? <FeedbackBand kind="info" title="Uygulama bu cevabı denetleyemedi.">
              <div class="small">Senin cevabın: <span lang="de">{v.a}</span></div><div>Örnek: <b lang="de">{dogrusuGorunum(d, v.best)}</b></div>
              <div class="small">Senin cümlen ile örnek aynı şeyi söylüyor mu? Emin değilsen örneği öğren.</div></FeedbackBand>
          : <FeedbackBand kind="bad" title={v.a ? "Doğrusu:" : "Şöyle denir:"}><YanlisIci dogrusu={dogrusuGorunum(d, v.best)} cevap={v.a} tr={tr}>
              {v.note && <div class="small">{v.note}</div>}{d.why_tr && <div class="small"><Rich text={d.why_tr} /></div>}</YanlisIci></FeedbackBand>}
        {v.kind === "unchecked"
          ? <><button class="btn primary block" data-test="next" onClick={() => done("wrong")}>Örneği öğrendim, devam</button>
              <button class="btn block" data-test="claim" onClick={() => { void addClaim({ at: new Date().toISOString(), scenarioId: "temel", itemId: d.id, prompt: d.k === "tr_de" ? d.tr : d.k === "transform" ? d.instr_tr : d.k === "gap" || d.k === "order" ? d.tr : d.situation_tr ?? "", answer: v.a, expected: d.accepted }); done("claimed"); }}>Benimki de aynı anlamda</button></>
          : <button class="btn primary block" data-test="next" onClick={() => done(v.kind === "correct" ? "correct" : "wrong")}>Devam</button>}
      </ActionBar>}
    </section>
  );
}

/** Sıraya koy: içerik karışık sırayı "a / b / c" olarak verir (d.de); vermezse hedef cümle karıştırılır */
export function OrderChips({ target, given, onSubmit, bitti = false, altta = false, bilmiyorum }: { target: string; given?: string; onSubmit: (s: string) => void;
  /** cevaplandı: dizilen taşlar yerinde kalır, dokunulmaz; havuz ve "Kontrol et" kalkar (PM-199 G-3) */ bitti?: boolean;
  /** "Kontrol et" (ve "Bilmiyorum") alttaki eylem çubuğunda (öbür üretim görevleriyle aynı yer; G-10) */ altta?: boolean; bilmiyorum?: () => void }) {
  const chips = useMemo(() => {
    if (given && given.includes(" / ")) return given.split(" / ").map((w) => w.trim()).filter(Boolean);
    const t = target.split(/\s+/).map((w) => w.replace(/[.,!?;:„“"]/g, "")).filter(Boolean);
    let h = 0; for (const c of target) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return t.map((w, i) => ({ w, k: ((h ^ (i * 2654435761)) >>> 0) % 997 })).sort((x, y) => x.k - y.k).map((x) => x.w);
  }, [target, given]);
  const [sel, setSel] = useState<number[]>([]);
  const kontrol = <button class="btn primary block" disabled={sel.length !== chips.length} onClick={() => onSubmit(sel.map((k) => chips[k]).join(" "))} data-test="submit">Kontrol et</button>;
  return (
    <div class="stack">
      <div class={`slot${bitti ? " kilitli" : ""}`} aria-label="Kurduğun cümle" lang="de" data-test="order-cumle">{sel.map((k, p) => <button class="wchip" disabled={bitti} onClick={() => setSel(sel.filter((_, j) => j !== p))}>{chips[k]}</button>)}</div>
      {!bitti && <div class="row" lang="de">{chips.map((c, k) => <button class={`wchip${sel.includes(k) ? " used" : ""}`} disabled={sel.includes(k)} data-chip={c} onClick={() => { haptic("selection"); setSel([...sel, k]); }}>{c}</button>)}</div>}
      {!bitti && (altta ? <ActionBar>{kontrol}{bilmiyorum && <BilmiyorumSatiri test="drill-bilmiyorum" onClick={bilmiyorum} />}</ActionBar> : kontrol)}
    </div>
  );
}
