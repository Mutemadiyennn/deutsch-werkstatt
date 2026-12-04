/**
 * Konuşma provası, yapay zekâsız (#58 A7, Seans 4). Akış: hazırlık (atlanamaz) → dallanan konuşma → Türkçe geri bildirim.
 * Karşı taraf öğrencinin cevabına göre tepki verir (içerikteki dallar). Sesli cevapta "Duyduğum: …", "Tekrar söyle",
 * "Doğru söyledim" (PM-054.3, D-097). Sonda 1 iyi şey + en fazla 3 düzeltme. Bitiş cihazda `m1:prova:<gün>` olarak kalır.
 */
import { useIcEkran } from "../ui/icEkran.ts";
import { akisaDonus } from "../services/gezinme.ts";
import { cumleKaydet } from "../services/kullanim.ts";
import { useEffect, useRef, useState } from "preact/hooks";
import { useApp } from "../state.ts";
import { loadKesin, loadLexicon, loadM1Gun } from "../services/content.ts";
import { ai, aiState } from "../services/ai.ts";
import { adimXpVer } from "../services/ilerleme.ts";
import { personalizeDeep, profilGeriAl, redact } from "../core/persona.ts";
import { adayKaydet } from "../services/provaAday.ts";
import { YONLENDIRME_EN_COK, beyanSecenegi, kanitMi, dogruSecenek, dogrusuylaGecAcik, dugumBul, eslestir, hazirlikCumleleri, ipucuBasi, ogretilmisKelimeler, provaKelimeleri, rapor, sapmaKarari, sonMu, sonrakiDugum, yzSecenekleri, type Eslesme, type Kayit, type ProvaT, type Sapma, type YzKarari } from "../core/prova.ts";
import { addClaimTekil, delMeta, getMeta, setMeta } from "../data/db.ts";
import { konusanAta, speak, stopSpeaking } from "../services/speech.ts";
import { ActionBar, AnswerField, FeedbackBand, KonusanAd, ListenButton, ProgressHeader } from "../ui/kit.tsx";
import { ErrorPanel, FocusChip, Loading } from "../ui/components.tsx";
import { useGunIzi } from "../ui/gunIzi.tsx";
import { Rich } from "../ui/rich.tsx";
import { Icon } from "../ui/icons.tsx";

const E2E = import.meta.env.MODE === "e2e";
export const provaAnahtari = (day: number) => `m1:prova:${day}`;
/** Kaldığı yerden devam (bölüm düzeyi): hazırlık bittiyse prova konuşmadan sürer */
export const provaKonumAnahtari = (day: number) => `konum:prova:${day}`;

export function ProvaEkrani({ day }: { day: number }) {
  useIcEkran();
  const gunIzi = useGunIzi();
  const { profile } = useApp();
  const [p, setP] = useState<ProvaT | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [asama, setAsama] = useState<"hazirlik" | "konusma" | "bitti">("hazirlik");
  const [kayitlar, setKayitlar] = useState<Kayit[]>([]);
  /** yönlendirme cümlesinin izinli kelimeleri: provanın kendi Almancası + o güne kadar öğretilmiş kartlar (prova esnekliği) */
  const [izinli, setIzinli] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    (async () => {
      // sözlük: adsız profilde bilinen kelime ad sayılmasın (persona.fillName)
      const [gun, lex, kesin] = await Promise.all([loadM1Gun(day), loadLexicon().catch(() => null), loadKesin().catch(() => new Map<number, { kartlar: string[]; dersler: string[] }>())]);
      const g = personalizeDeep(gun, { name: profile.displayName, address: profile.address });
      if (!g.prova) throw new Error("Bu günün konuşma provası henüz hazır değil.");
      // devam kaydı yalnız "konusma" olabilir; başka bir değer bozuktur: sessizce silinir, prova baştan (inceleme #341)
      const k = await getMeta<unknown>(provaKonumAnahtari(day)).catch(() => undefined);
      if (k === "konusma") setAsama("konusma"); else if (k !== undefined) await delMeta(provaKonumAnahtari(day)).catch(() => undefined);
      setIzinli(new Set([...provaKelimeleri(g.prova), ...ogretilmisKelimeler(kesin, lex?.lexemes ?? [], day)]));
      setP(g.prova);
    })().catch((e) => setErr(String(e?.message || e)));
    return () => stopSpeaking();
  }, [day]);
  if (err) return <div class="stack"><ProgressHeader title="Konuşma provası" back="#/today" /><ErrorPanel message={err} onRetry={() => location.reload()} /></div>;
  if (!p) return <Loading />;
  const sub = asama === "hazirlik" ? "Hazırlık" : asama === "konusma" ? "Konuşma" : "Geri bildirim";
  const sira = asama === "hazirlik" ? 0 : asama === "konusma" ? 1 : 3; // geri bildirim: iki aşama bitti, çubuk dolu
  return (
    <div class="stack" data-test="prova" data-asama={asama}>
      <ProgressHeader title={p.title_tr} back="#/today" right={<FocusChip seans={gunIzi?.seans} />} sub={sub} ilerleme={{ n: sira, toplam: 3 }} gunIzi={gunIzi} />
      {asama === "hazirlik" && <Hazirlik p={p} onBasla={() => { setAsama("konusma"); void setMeta(provaKonumAnahtari(day), "konusma"); }} />}
      {asama === "konusma" && <Konusma p={p} izinli={izinli} onBitti={(k) => {
        setKayitlar(k); setAsama("bitti"); void delMeta(provaKonumAnahtari(day));
        void setMeta(provaAnahtari(day), { bitti: new Date().toISOString() }).then(() => adimXpVer(`prova:${day}`));
      }} />}
      {asama === "bitti" && <Rapor p={p} kayitlar={kayitlar} again={() => { setKayitlar([]); setAsama("konusma"); }} />}
    </div>
  );
}

/** Hazırlık: durum + provada gereken cümleler; hepsi dinlenmeden prova açılmaz (bölüm kilidi, #58 A7) */
function Hazirlik({ p, onBasla }: { p: ProvaT; onBasla: () => void }) {
  const cumleler = hazirlikCumleleri(p);
  const [dinlenen, setDinlenen] = useState<Set<number>>(new Set());
  const kalan = cumleler.length - dinlenen.size;
  // cümle dinlenmiş sayılır: seslendirme bittiğinde (art arda dokunmak kilidi açmaz)
  const dinle = async (i: number) => { await speak(cumleler[i]!.de, "de", "normal"); setDinlenen((s) => new Set(s).add(i)); };
  return (
    <>
      <section class="card stack fade" data-test="prova-hazirlik">
        <div class="kicker etiket">Durum</div>
        <p><Rich text={p.durum_tr} /></p>
        <p class="yonerge">Konuşmada bunları söyleyeceksin. Her birini dinle, yüksek sesle bir kez tekrar et.</p>
        <ul class="list">{cumleler.map((c, i) => (
          <li class="row" style={{ flexWrap: "nowrap" }} data-test="hazirlik-cumle" data-dinlendi={dinlenen.has(i) ? "1" : "0"}>
            <button class={`iconbtn${dinlenen.has(i) ? " done" : ""}`} aria-label={`Dinle: ${c.de}`} data-test="hazirlik-dinle" onClick={() => void dinle(i)}>
              <Icon name={dinlenen.has(i) ? "check" : "volume"} /></button>
            <span class="grow"><span class="de" lang="de">{c.de}</span><br /><span class="small muted">{c.tr}</span></span>
          </li>))}</ul>
      </section>
      <ActionBar>
        <button class="btn primary block" data-test="prova-basla" disabled={kalan > 0} onClick={onBasla}>
          {kalan > 0 ? `Önce dinle (${kalan} cümle kaldı)` : "Provaya başla"}</button>
      </ActionBar>
    </>
  );
}

type Satir = { kim: "karsi" | "sen"; de: string; tr?: string };
/** gönderilen cevap; `sapma`: hiçbir seçenekle eşleşmeyen cevapta yapay zekânın kararı ("bekliyor": soruluyor) */
type Cevap = { a: string; mode: "typed" | "voice"; e: Eslesme; deneme: number; sapma?: Sapma | "bekliyor" };

function Konusma({ p, izinli, onBitti }: { p: ProvaT; izinli: ReadonlySet<string>; onBitti: (k: Kayit[]) => void }) {
  const { api, profile } = useApp();
  const persona = { name: profile.displayName, address: profile.address };
  const [id, setId] = useState(p.baslangic);
  const [satirlar, setSatirlar] = useState<Satir[]>([]);
  const [kayitlar, setKayitlar] = useState<Kayit[]>([]);
  const [cevap, setCevap] = useState<Cevap | null>(null);
  /** son yapay zekâ isteğinin sırası: geç gelen eski yanıt yeni cevabın üstüne yazılmaz */
  const istek = useRef(0);
  /** düğüm başına tanınmayan cevap sayısı ("Doğrusuyla geç" ikinci denemeden sonra; D-1 P1-1) */
  const taninmayan = useRef(new Map<string, number>());
  const [ipucu, setIpucu] = useState(false);
  const [ceviri, setCeviri] = useState(false);
  const ziyaret = useRef(new Map<string, number>());
  /** düğüm başına yönlendirme sayısı (P1-3) */
  const yonSay = useRef(new Map<string, number>());
  const once = useRef<string | null>(null);
  const dugum = dugumBul(p, id);
  // T-0 (PM-153 md. 1 satır 2): "doğrusunu söyleyip geç"te okunan cümle öğrencinin; karşıdakinden farklı ses (aynı sahne eşlemesi)
  const kimler = [p.karsi, "ogrenci"];
  const senSesi = () => konusanAta(kimler).get("ogrenci");
  const son = sonMu(dugum);
  useEffect(() => {
    if (!dugum) return;
    ziyaret.current.set(id, (ziyaret.current.get(id) ?? 0) + 1);
    setSatirlar((s) => [...s, { kim: "karsi", de: dugum.de, tr: dugum.tr }]);
    // "Doğrusunu söyleyip geç": önce doğru cümle duyulur, sonra karşı tarafın sözü (biri ötekini kesmez)
    const ilk = once.current; once.current = null;
    void (async () => { if (ilk) await speak(ilk, "de", "normal", false, senSesi()); await speak(dugum.de, "de", "normal", false, p.karsi); })();
    setIpucu(false);
  }, [id]);
  useEffect(() => { window.scrollTo(0, document.body.scrollHeight); }, [satirlar.length, !!cevap]);

  const ilerle = (i: number, k: Kayit) => {
    const s = dugum!.secenekler[i]!;
    const yeni = [...kayitlar, k];
    setKayitlar(yeni);
    // #58 B3: anlaşılan kendi cümlesi gün sonu özetine — yalnız kabul listesiyle eşleşen (üretim kanıtı); YZ onayı, beyan, denetlenmeyen
    // ve doğrusu gösterilip geçilen yazılmaz (PM kalıcı kararı md. 1)
    if (kanitMi(k) && k.cevap) void cumleKaydet(k.cevap, "prova");
    // "Doğrusunu söyleyip geç": balonda doğru cümle görünür ve okunur
    setSatirlar((x) => [...x, { kim: "sen", de: k.dogrusu ?? (k.cevap || s.de) }]);
    if (k.dogrusu) once.current = k.dogrusu;
    setCevap(null);
    // aynı düğüme dönüş sınırı (kendine dönen dal dahil): sınır dolunca uygun dal seçilir
    const hedef = sonrakiDugum(dugum!, i, ziyaret.current);
    if (hedef === id) {
      ziyaret.current.set(id, (ziyaret.current.get(id) ?? 0) + 1);
      setSatirlar((x) => [...x, { kim: "karsi", de: dugum!.de, tr: dugum!.tr }]);
      const ilk = once.current; once.current = null;
      void (async () => { if (ilk) await speak(ilk, "de", "normal", false, senSesi()); await speak(dugum!.de, "de", "normal", false, p.karsi); })();
    } else setId(hedef);
    if (!dugumBul(p, hedef)) onBitti(yeni);
  };
  const uygunI = () => (dugum ? dogruSecenek(dugum) : null) ?? 0;
  const beyanI = cevap && dugum ? beyanSecenegi(dugum, cevap.e, cevap.a, cevap.mode === "voice") : null;
  /** Senaryo dışı cevap (prova esnekliği): yapay zekâya üçlü soru (beklenenle aynı mı / Almancası doğru mu / yönlendirme); YZ yoksa,
   *  12 sn'de yanıt yoksa ya da hata: null (nötr). Öğrencinin adı ve profil değerleri gitmez (D-061, redact). */
  const yzSor = async (d: NonNullable<typeof dugum>, a: string): Promise<YzKarari> => {
    if (!aiState(api).available) return null;
    const secenekler = yzSecenekleri(d);
    const kabul = secenekler.map((x) => redact(x.de, persona, { profil: true }).slice(0, 300));
    if (!kabul.length) return null;
    const ilk = d.secenekler[secenekler[0]!.i]!;
    try {
      return await ai(api, "equiv_check", { mode: "prova", prompt_tr: redact(`${p.durum_tr} ${ilk.tr}`, persona, { profil: true }).slice(0, 300),
        situation_de: redact(d.de, persona, { profil: true }).slice(0, 300), expected: kabul, answer: redact(a, persona, { profil: true }).slice(0, 300) });
    } catch { return null; }
  };
  const gonder = (a: string, mode: "typed" | "voice") => {
    const e = eslestir(dugum!, a, mode === "typed", p.durum_tr);
    const deneme = e.kind === "correct" ? 0 : (taninmayan.current.get(id) ?? 0) + 1;
    if (e.kind !== "correct") taninmayan.current.set(id, deneme);
    const n = ++istek.current;
    if (e.kind !== "wrong") { setCevap({ a, mode, e, deneme }); return; }
    setCevap({ a, mode, e, deneme, sapma: "bekliyor" });
    void yzSor(dugum!, a).then((yz) => { if (istek.current === n) setCevap((c) => (c ? { ...c, sapma: sapmaKarari(dugum!, e, a, yz, izinli, redact(a, persona).replace(/\[Name\]/g, " ")) } : c)); });
  };
  /**
   * Almancası doğru, niyeti farklı senaryo dışı cevap (P1-1): kanıt YAZILMAZ (PM kalıcı kararı md. 4; nötr); karakter
   * YZ'nin doğrulanmış yönlendirmesini (tepki + kendi sözü) ya da yalnız kendi sözünü yeniden söyler. Ziyaret sayacı artmaz (dal sınırı
   * yalnız gerçek dönüşlerde); düğüm başına yönlendirme sayılır (P1-3).
   */
  const yonlendir = (c: Cevap, cumle: string | null) => {
    setKayitlar((k) => [...k, { dugum: id, cevap: c.a, secenek: null, uygun: true, yz: true }]);
    yonSay.current.set(id, (yonSay.current.get(id) ?? 0) + 1);
    setSatirlar((x) => [...x, { kim: "sen", de: c.a }, cumle ? { kim: "karsi", de: cumle } : { kim: "karsi", de: dugum!.de, tr: dugum!.tr }]);
    setCevap(null);
    void speak(cumle ?? dugum!.de, "de", "normal", false, p.karsi);
  };
  const sapma = cevap?.sapma;
  const notr = sapma !== undefined && sapma !== "bekliyor" && sapma.kind === "notr";
  /** P1-3: bu düğümde yönlendirme sınırı doldu: yönlendirme yerine ipucu + "Doğrusunu söyleyip geç" */
  const yonSinir = sapma !== undefined && sapma !== "bekliyor" && sapma.kind === "yonlendir" && (yonSay.current.get(id) ?? 0) >= YONLENDIRME_EN_COK;

  return (
    <>
      <section class="card stack fade" data-test="prova-konusma">
        <div class="row" style={{ justifyContent: "space-between" }}>
          <div class="kicker">Konuşma</div>
          <button class="btn sm ghost" data-test="ceviri" onClick={() => setCeviri(!ceviri)}>{ceviri ? "Türkçeyi gizle" : "Türkçesini göster"}</button>
        </div>
        <div class="chat" aria-live="polite" data-test="prova-chat">{satirlar.map((s) => (
          <div class={`bubble ${s.kim === "sen" ? "me" : "them"}`} data-kim={s.kim}>
            {/* T-0 (K-00c md. 2): balonda konuşanın adı ve rengi; tek satır düğmesi karşıdakinin sahnedeki sesiyle */}
            <KonusanAd kim={s.kim === "sen" ? "ogrenci" : p.karsi} kimler={kimler} />
            <div class="dline"><div class="grow"><div lang="de">{s.de}</div>{ceviri && s.tr && <div class="tr2">{s.tr}</div>}</div>
              {s.kim === "karsi" && <ListenButton text={s.de} small slowToggle={false} kim={p.karsi} sahne={kimler} />}</div>
          </div>))}</div>
        {E2E && <span hidden data-test="kanit-sayisi">{kayitlar.filter(kanitMi).length}</span>}
      </section>
      {son ? (
        <ActionBar><button class="btn primary block" data-test="prova-bitir" onClick={() => onBitti(kayitlar)}>Konuşmayı bitir</button></ActionBar>
      ) : cevap ? (
        <ActionBar>
          <Sonuc d={dugum!} c={cevap} sinir={yonSinir} />
          {sapma === "bekliyor" ? null : sapma?.kind === "yonlendir" && !yonSinir ? (
            <button class="btn primary block" data-test="next" data-sapma="yonlendir" onClick={() => yonlendir(cevap, sapma.yonlendirme)}>Devam</button>
          ) : sapma?.kind === "esdeger" ? (
            // YZ "aynı anlam" + cihaz içi dal denetimi tuttu: konuşma o seçeneğin dalına ilerler; kanıt YAZILMAZ, cevap aday günlüğüne (PM kalıcı kararı md. 1–2)
            <button class="btn primary block" data-test="next" data-sapma="esdeger" onClick={() => {
              void adayKaydet(`${p.id}:${id}`, sapma.i, redact(cevap.a, persona, { profil: true }));
              ilerle(sapma.i, { dugum: id, cevap: cevap.a, secenek: sapma.i, uygun: dugum!.secenekler[sapma.i]!.uygun, yz: true });
            }}>Devam</button>
          ) : cevap.e.kind === "correct" && cevap.e.i !== null ? (
            <button class="btn primary block" data-test="next" onClick={() => ilerle(cevap.e.i!, { dugum: id, cevap: cevap.a, secenek: cevap.e.i, uygun: dugum!.secenekler[cevap.e.i!]!.uygun })}>Devam</button>
          ) : (
            <div class="stack" style={{ gap: 8 }}>
              <button class="btn primary block" data-test="tekrar" onClick={() => {
                // tanınmayan deneme sondaki düzeltmelere girer (konuşma ilerlemez); denetlenemeyen (nötr) cevap kanıt yazmaz
                // (b) yolunda düzeltme YZ'nin doğrulanmış düzeltmesi; yönlendirme sınırında düzeltme yok (cümle doğruydu)
                if (cevap.e.kind === "wrong" && !notr && !yonSinir) setKayitlar((k) => [...k, { dugum: id, cevap: cevap.a, secenek: null, uygun: false, dogrusu: typeof sapma === "object" && sapma.kind === "yanlis" ? sapma.dogrusu : cevap.e.best }]);
                setCevap(null);
              }}>{cevap.mode === "voice" ? "Tekrar söyle" : "Tekrar yaz"}</button>
              {/* konuşma tanıma yanlış duyabilir ya da kurallar cevabı tanımaz: karar öğrencinin (PM-054.3, D-097); olumsuz cevap
                  olumlu dala beyanla gidemez (beyanSecenegi) */}
              {/* YZ yokken (nötr) beyan geri gelir (D-097, #334: kanıt yazmaz, ilerlemeye izin verir); yönlendirme sınırında yok */}
              {(notr || (beyanI !== null && !yonSinir)) && <button class="btn block" data-test="dogru-soyledim" onClick={() => {
                const i = beyanI ?? uygunI();
                const s = dugum!.secenekler[i]!;
                void addClaimTekil({ at: new Date().toISOString(), scenarioId: "m1:prova", itemId: `${p.id}:${id}`, prompt: profilGeriAl(dugum!.de), answer: profilGeriAl(cevap.a), expected: (s.accepted.length ? s.accepted : [s.de]).map((x) => profilGeriAl(x)) });
                ilerle(i, { dugum: id, cevap: cevap.a, secenek: i, uygun: s.uygun, beyan: true, ...(notr ? { denetlenmedi: true } : {}) });
              }}>{cevap.mode === "voice" ? "Doğru söyledim" : "Benimki de doğru"}</button>}
              {dogrusuylaGecAcik(cevap.e, cevap.deneme) && <button class="btn block ghost" data-test="dogrusuyla-gec" onClick={() => {
                const i = uygunI();
                ilerle(i, { dugum: id, cevap: cevap.a, secenek: null, uygun: false, dogrusu: dugum!.secenekler[i]!.de });
              }}>Doğrusunu söyleyip geç</button>}
            </div>
          )}
        </ActionBar>
      ) : (
        <ActionBar>
          {ipucu && <div class="card tint stack" data-test="ipucu" style={{ gap: 4 }}>
            <div class="small muted">Şunlardan birini söyleyebilirsin:</div>
            {dugum!.secenekler.filter((s) => s.uygun).map((s) => <div class="small">{s.tr}</div>)}
          </div>}
          <AnswerField onSubmit={gonder} placeholder="Cevabını söyle ya da yaz…" submitLabel="Gönder" />
          {!ipucu && <button class="btn sm ghost" data-test="ipucu-ac" onClick={() => setIpucu(true)}>Ne diyeyim?</button>}
          {E2E && <span hidden data-test="beklenen">{dugum!.secenekler.find((s) => s.uygun)?.accepted[0] ?? ""}</span>}
        </ActionBar>
      )}
    </>
  );
}

function Sonuc({ d, c, sinir = false }: { d: NonNullable<ReturnType<typeof dugumBul>>; c: Cevap; sinir?: boolean }) {
  const bas = c.mode === "voice" ? `Duyduğum: ${c.a}` : `Yazdığın: ${c.a}`;
  const s = c.sapma;
  if (s === "bekliyor") return <FeedbackBand kind="info" title={bas}><span data-test="denetleniyor">Cevabını denetliyorum…</span></FeedbackBand>;
  // YZ onayı kanıt değil: doğru-üst üste sayacı ve XP işlemez (sayac kapalı)
  if (s?.kind === "yonlendir") return <FeedbackBand kind="ok" sayac={false} title={bas}>Cümlen doğru. Burada senaryo başka bir şey bekliyor.
    {sinir && <><br /><span data-test="yon-ipucu">İpucu: <b lang="de">{ipucuBasi(d)}</b></span></>}</FeedbackBand>;
  if (s?.kind === "esdeger") { const o = d.secenekler[s.i]!; return <FeedbackBand kind="ok" sayac={false} title="Bunu da söyleyebilirsin.">
    <span data-test="yz-onay">{bas}<br />Senaryodaki cümle: <b lang="de">{o.accepted[0] ?? o.de}</b></span></FeedbackBand>; }
  if (s?.kind === "notr") return <FeedbackBand kind="info" title={bas}>Bunu denetleyemedim; senaryoda beklenen: <b lang="de">{c.e.best}</b></FeedbackBand>;
  if (s?.kind === "yanlis") return <FeedbackBand kind="bad" title={bas}>{s.neden && <>{s.neden} </>}Doğrusu: <b lang="de">{s.dogrusu}</b>
    {s.dogrusu !== c.e.best && <><br />Bu konuşmada şöyle diyebilirsin: <b lang="de">{c.e.best}</b></>}</FeedbackBand>;
  if (c.e.kind === "correct" && c.e.i !== null) {
    const s = d.secenekler[c.e.i]!;
    return <FeedbackBand kind={s.uygun ? "ok" : "warn"} title={s.uygun ? "Anlaşıldı." : "Karşı taraf şaşırdı."}><Rich text={s.geri_bildirim_tr} /></FeedbackBand>;
  }
  if (c.e.kind === "unchecked") return <FeedbackBand kind="info" title={bas}>Bunu tam tanıyamadım. Şunu mu demek istedin: <b lang="de">{c.e.best}</b></FeedbackBand>;
  return <FeedbackBand kind="bad" title={bas}>{c.e.note ? <Rich text={c.e.note} /> : <>Bu konuşmada buna uyan bir cevap yok. Şöyle diyebilirsin: <b lang="de">{c.e.best}</b></>}</FeedbackBand>;
}

/** Sondaki Türkçe geri bildirim: 1 iyi şey, en fazla 3 düzeltme (#58 A7) */
function Rapor({ p, kayitlar, again }: { p: ProvaT; kayitlar: Kayit[]; again: () => void }) {
  const r = rapor(p, kayitlar);
  return (
    <section class="card stack fade" data-test="prova-rapor">
      <h2>Prova bitti</h2>
      <p><Rich text={p.kapanis_tr} /></p>
      <FeedbackBand kind="ok" title="İyi yaptığın" sayac={false}><Rich text={r.iyi} /></FeedbackBand>
      {r.duzeltmeler.length > 0 && <div class="stack" data-test="duzeltmeler" style={{ gap: 6 }}>
        <div class="kicker">Bir dahaki sefere</div>
        <ol class="list">{r.duzeltmeler.map((d) => <li class="small" data-test="duzeltme"><Rich text={d} /></li>)}</ol>
      </div>}
      <div class="row"><a class="btn primary grow" href={akisaDonus("#/today")} data-test="prova-sonraki">Sıradaki adım</a>
        <button class="btn grow" data-test="prova-tekrar" onClick={again}>Bir daha prova et</button></div>
    </section>
  );
}
