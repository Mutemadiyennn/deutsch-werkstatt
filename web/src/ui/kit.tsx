/**
 * Tasarım sistemi bileşenleri (EK 1 + EK 2 §7): ekranlar yalnızca bunlardan kurulur.
 * Kart, Düğme, Ses düğmesi (yavaş/normal), Cevap alanı + harf şeridi, Geri bildirim bandı, İlerleme çubuğu, Hata paneli, Ana eylem çubuğu, Boş/yükleniyor durumları.
 */
import { createContext, type ComponentChildren } from "preact";
import { useContext, useEffect, useRef, useState } from "preact/hooks";
import type { Speed } from "@dw/shared";
import { dugmeHizi, stopSpeaking, gozcuyleCal, listenOnce, sttAvailable, audioActive, STT_HATA_TR, sttHataMetni, konusanAta, konusanAdi, konusanKimi, adCevapMi } from "../services/speech.ts";
import { haptic } from "../services/haptics.ts";
import { SonucSatiri } from "./sonuc.tsx";
import { efekt, ustUsteDizi, ustUsteSay, xpUcur } from "../services/efekt.ts";
import { Icon } from "./icons.tsx";
import { useAcilisBekle } from "./components.tsx";
import { gorevSay } from "../services/gorev.ts";
import { cikisMi, donus } from "../services/gezinme.ts";
import { Mucevher } from "./solen.tsx";

/* ---------- Ses düğmesi: büyük, tek dokunuşla yavaş/normal ---------- */
export function ListenButton({ text, speed = "normal", label = "Dinle", slowToggle = true, small = false, kim, sahne, metinGizli = false }: { text: string; /** erişilebilirlik etiketinde Almanca metin yok (cevabı ele vermesin; PM 7052062209 md. 4) */ metinGizli?: boolean; speed?: Speed; label?: string; slowToggle?: boolean; small?: boolean; /** konuşan: karakterin sabit sesi (PM-064) */ kim?: string; /** sahnedeki bütün konuşanlar: aynı sahnede iki kişi aynı sesi almasın (2. tur P1-B) */ sahne?: (string | undefined)[] }) {
  const [busy, setBusy] = useState<false | "n" | "s">(false);
  const [calmadi, setCalmadi] = useState(false);
  // PM P0-8 / inceleme #335 P1-1: gözcü (gozcuyleCal) sabit süre kullanmaz; beklenen süre × 2 + 4 sn, ilerledikçe yenilenir.
  // "Ses çalınamadı" yalnız hiç ilerleme olayı gelmediyse; kullanıcı durdurunca ya da yeni çalma başlayınca uyarı yok.
  // Hız D-129 düğme kuralıyla (dugmeHizi; #333)
  const calNo = useRef(0);
  const play = async (s: Speed, k: "n" | "s") => { if (busy) { calNo.current++; stopSpeaking(); setBusy(false); return; } setBusy(k); setCalmadi(false);
    const no = ++calNo.current;
    const h = dugmeHizi(k === "s" ? "yavas" : "normal", text, s);
    const r = await gozcuyleCal(text, h.speed, kim && sahne ? konusanAta(sahne.some(Boolean) ? sahne.map(konusanKimi) : sahne).get(kim) ?? kim : kim, undefined, h.kesin, h.oran);
    if (no !== calNo.current) return;   // bu düğmede durdurulmuş ya da yeniden başlatılmış: eski sonuç yeni çalmayı sıfırlamaz
    setBusy(false); if (r === "calinamadi") setCalmadi(true); };
  return (
    <span class={`listen${small ? " sm" : ""}`} role="group" aria-label={label}>
      <button type="button" onClick={() => play(speed, "n")} aria-label={metinGizli ? label : `${label}: ${text}`} data-test="listen">{busy === "n" ? <Icon name="stop" /> : <Icon name="volume" />}</button>
      {slowToggle && <button type="button" class="spd" onClick={() => play("slow", "s")} aria-label={metinGizli ? "Yavaş dinle" : `Yavaş dinle: ${text}`} data-test="listen-slow">{busy === "s" ? <Icon name="stop" /> : "Yavaş"}</button>}
    {calmadi && <span class="tiny muted" role="status" data-test="ses-calinamadi" style={{ marginLeft: 6 }}>Ses çalınamadı, tekrar dene</span>}</span>
  );
}

/** Almanca satır: büyük metin + ses; Türkçe ikincil; isteğe bağlı katman rozeti */
export function DeLine({ de, tr, layer, size = "lg", speed, showTr = true, kim, sahne }: { de: string; tr?: string; layer?: "hd" | "alltag" | "bair"; size?: "md" | "lg" | "xl"; speed?: Speed; showTr?: boolean; /** T-0: konuşan ve sahnesi (ListenButton'a) */ kim?: string; sahne?: (string | undefined)[] }) {
  return (
    <div class="row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
      <div class="grow">
        {layer && <span class={`badge ${layer}`} lang="de">{layer === "hd" ? "Hochdeutsch" : layer === "alltag" ? "Alltag" : "Bairisch"}</span>}
        <div lang="de" class={size === "xl" ? "de-xl" : size === "lg" ? "de-lg" : "de"}>{de}</div>
        {showTr && tr && <div class="tr2">{tr}</div>}
      </div>
      <ListenButton text={de} speed={speed} kim={kim} sahne={sahne} />
    </div>
  );
}

/* ---------- Cevap alanı: iOS düzeltmesi kapalı, harf şeridi, klavyede görünür kalır, mikrofon ---------- */
const UML = ["ä", "ö", "ü", "ß", "Ä", "Ö", "Ü"];
/**
 * PM-185 eki 5 (P0-9): mikrofon uyarısı yazı kutusunu ve "Kontrol et"i hiçbir zaman örtmez — kutunun altında, akışta yer kaplayan
 * küçük not; yazı kutusuna dokununca ya da yazınca dinleme iptal edilir ve uyarı anında kaybolur; 4 sn sonra da kendiliğinden kaybolur.
 */
export function AnswerField({ onSubmit, placeholder = "Almanca yaz…", disabled, voice = true, submitLabel = "Kontrol et" }: { onSubmit: (s: string, mode: "typed" | "voice") => void; placeholder?: string; disabled?: boolean; voice?: boolean; submitLabel?: string }) {
  const [v, setV] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  const [hata, setHata] = useState<string | null>(null);
  const iptal = useRef<(() => void) | null>(null);
  const yaziyaGec = () => { iptal.current?.(); setHata(null); };
  const [kayit, setKayit] = useState<{ kayitta: boolean; sil: () => void }>({ kayitta: false, sil: () => {} });
  useKeyboardSafe(ref);
  const ins = (ch: string) => {
    const el = ref.current; if (!el) return;
    const a = el.selectionStart ?? v.length, b = el.selectionEnd ?? v.length;
    const nv = v.slice(0, a) + ch + v.slice(b); setV(nv);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + 1, a + 1); });
    haptic("selection");
  };
  return (
    <form class="stack" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); if (v.trim()) onSubmit(v.trim(), "typed"); }}>
      <div class="umlauts" role="group" aria-label="Almanca harfler">
        {UML.map((c) => <button type="button" tabIndex={-1} onPointerDown={(e) => e.preventDefault()} onClick={() => ins(c)} aria-label={`${c} harfi ekle`}>{c}</button>)}
      </div>
      <div class="row" style={{ flexWrap: "nowrap" }}>
        <input ref={ref} class="input" lang="de" inputMode="text" enterKeyHint="send" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellcheck={false}
          value={v} placeholder={placeholder} disabled={disabled} onFocus={yaziyaGec} onInput={(e) => { yaziyaGec(); setV((e.target as HTMLInputElement).value); }} aria-label="Almanca cevabın" data-test="answer" />
        {voice && <MicButton disabled={disabled} iptalRef={iptal} onHata={setHata} onAra={setV} onKayit={setKayit} onText={(t) => { setV(t); onSubmit(t, "voice"); }} />}
      </div>
      {kayit.kayitta && <button type="button" class="btn sm ghost" data-mic-ic="" data-test="mic-sil" onClick={kayit.sil}>Sil, baştan söyle</button>}
      {hata && <div role="status" data-test="mic-hata" class="fb warn small mic-not">{hata}</div>}
      <button class="btn primary block" type="submit" disabled={!v.trim() || disabled} data-test="submit">{submitLabel}</button>
    </form>
  );
}

/** Klavye açılınca alanı ve düğmeyi görünür tut (visualViewport) */
export function useKeyboardSafe(ref: { current: HTMLElement | null }) {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const on = () => {
      const kb = window.innerHeight - vv.height > 120;
      document.body.classList.toggle("kb", kb);
      if (kb && ref.current && document.activeElement === ref.current) {
        // P0-9 md. 4: yalnız kutu değil, altındaki "Kontrol et" de klavyenin üstünde kalsın (form)
        const r = (ref.current.closest("form") ?? ref.current).getBoundingClientRect();
        if (r.bottom + 90 > vv.height) window.scrollBy({ top: r.bottom + 90 - vv.height, behavior: "auto" });
      }
    };
    vv.addEventListener("resize", on); vv.addEventListener("scroll", on);
    return () => { vv.removeEventListener("resize", on); vv.removeEventListener("scroll", on); document.body.classList.remove("kb"); };
  }, []);
}

/* ---------- Mikrofon: önce Türkçe açıklama, görünür kayıt göstergesi, bas-konuş ya da dokun-başlat/bitir, kesinti yönetimi ---------- */
const MIC_OK_KEY = "dw2-mic-explained";
/**
 * PM-209 Kod-2: (a) dinlerken tanınan sözcükler anında görünür (geniş düğmede düğmenin altında, satır içi düğmede `onAra` ile yazı
 * kutusunda); (b) kapatma dokunuşundan sonra 600 ms daha dinlenir (speech.ts SON_DINLEME_MS); (c) dinlerken görünür
 * "Sil, baştan söyle": duyulan atılır, dinleme yeniden başlar. Satır içi düğmede (c) çağıran yerde çizilir (`onKayit`).
 */
export function MicButton({ onText, disabled, wide = false, label = "Sesli söyle", birincil = true, iptalRef, onHata, onAra, onKayit }: { onText: (t: string) => void; disabled?: boolean; wide?: boolean; label?: string; /** geniş düğme ekranın birincil eylemi mi (tek birincil eylem; PM-074 G2) */ birincil?: boolean;
  /** dışarıdan sessiz iptal (yazı kutusuna dokunuldu; P0-9) */ iptalRef?: { current: (() => void) | null }; /** uyarıyı çağıran akışta gösterir (yüzen kutu yok) */ onHata?: (e: string | null) => void;
  /** dinlerken duyulan metin (satır içi düğme: yazı kutusuna yazılır) */ onAra?: (t: string) => void;
  /** kayıt durumu ve "Sil, baştan söyle" eylemi (satır içi düğmede düğmeyi çağıran çizer) */ onKayit?: (k: { kayitta: boolean; sil: () => void }) => void }) {
  const [state, setState] = useState<"idle" | "explain" | "rec">("idle");
  const [ara, setAra] = useState("");
  const iptalH = useRef<() => void>(() => {});
  const yeniden = useRef(false);
  const [err, setErr0] = useState<string | null>(null);
  const hataT = useRef<ReturnType<typeof setTimeout>>();
  // P0-9 md. 2: uyarı 4 sn sonra kendiliğinden kaybolur
  const setErr = (e: string | null) => { clearTimeout(hataT.current); setErr0(e); onHata?.(e); if (e) hataT.current = setTimeout(() => { setErr0(null); onHata?.(null); }, 4000); };
  /** sessiz iptal: dinleme durur, boş sonuç uyarı vermez (P0-9 md. 2–3) */
  const iptalEdildi = useRef(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const sessizIptal = () => { if (state !== "rec") { setErr(null); return; } iptalEdildi.current = true; iptalH.current(); setErr(null); };
  /** (c) Sil, baştan söyle: duyulan atılır, sonuç gelince dinleme yeniden başlar */
  // K-0: işleyici hiçbir durumda fırlatmaz; yeniden başlatma önceki oturum kapanınca (speech.ts sırası) olur
  const sil = () => { if (state !== "rec") return; yeniden.current = true; iptalEdildi.current = true; setAra(""); onAra?.(""); try { iptalH.current(); } catch { /* oturum zaten kapalı */ } haptic("selection"); };
  /** K-0: ekrandan çıkınca bekleyen "baştan söyle" yeni oturum açmaz */
  const bagli = useRef(true);
  useEffect(() => { onKayit?.({ kayitta: state === "rec", sil }); }, [state]);
  if (iptalRef) iptalRef.current = sessizIptal;
  const stopRef = useRef<() => void>(() => {});
  const holdRef = useRef(false);
  /** başlatan dokunuşun click'i yutulur: tek dokunuş başlatır, kaydı hemen durdurmaz (PM-137: 1 sn'de "kullanılamadı") */
  const basRef = useRef(false);
  const holdT = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    // kesinti: uygulama arka plana giderse kaydı güvenle durdur
    const vis = () => { if (document.visibilityState === "hidden") stopRef.current(); };
    const mola = () => stopRef.current();
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("dw:mola", mola);
    bagli.current = true;
    return () => { bagli.current = false; yeniden.current = false; document.removeEventListener("visibilitychange", vis); window.removeEventListener("dw:mola", mola); try { iptalH.current(); } catch { /* yok */ } clearTimeout(hataT.current); };
  }, []);
  // P0-9 md. 3: dinlerken başka bir yere dokunmak = iptal (hata mesajı yok)
  useEffect(() => {
    if (state !== "rec") return;
    // "Sil, baştan söyle" düğmesi ([data-mic-ic]) dışarısı sayılmaz
    const dis = (e: PointerEvent) => { if (btnRef.current && e.target instanceof Node && btnRef.current.contains(e.target)) return; if (e.target instanceof Element && e.target.closest("[data-mic-ic]")) return; iptalEdildi.current = true; iptalH.current(); };
    document.addEventListener("pointerdown", dis, true);
    return () => document.removeEventListener("pointerdown", dis, true);
  }, [state]);
  if (!sttAvailable()) return null;
  const start = async () => {
    if (!localStorage.getItem(MIC_OK_KEY)) { setState("explain"); return; }
    iptalEdildi.current = false; yeniden.current = false;
    setErr(null); setAra(""); setState("rec"); stopSpeaking();
    let h: ReturnType<typeof listenOnce>;
    try { h = listenOnce("de-DE", 12000, { onAra: (t) => { if (bagli.current) { setAra(t); onAra?.(t); } } }); }
    catch (e) { setState("idle"); setAra(""); setErr(sttHataMetni(e)); return; }
    stopRef.current = h.stop; iptalH.current = h.iptal;
    try {
      const alts = await h.result;
      if (!bagli.current) return;
      if (yeniden.current) { void start(); return; }
      setState("idle"); setAra("");
      if (iptalEdildi.current) return; if (alts[0]) { haptic("selection"); onText(alts[0]); } else setErr(STT_HATA_TR.sessiz);
    }
    catch (e) { if (!bagli.current) return; setState("idle"); setAra(""); if (yeniden.current) { void start(); return; } if (!iptalEdildi.current) setErr(sttHataMetni(e)); }
  };
  return (
    <>
      <button ref={btnRef} type="button" class={wide ? `btn${birincil ? " primary" : ""} block micwide${state === "rec" ? " on" : ""}` : `micbtn${state === "rec" ? " on" : ""}`} disabled={disabled} aria-label={state === "rec" ? "Kaydı bitir" : "Konuşarak cevapla (basılı tut ya da dokun)"} aria-pressed={state === "rec"} data-test="mic"
        onPointerDown={() => { holdRef.current = false; clearTimeout(holdT.current); holdT.current = setTimeout(() => { holdRef.current = true; }, 350); if (state !== "rec") { basRef.current = true; void start(); } else basRef.current = false; }}
        onPointerUp={() => { if (state === "rec" && holdRef.current) stopRef.current(); }}
        onClick={() => { if (basRef.current) basRef.current = false; else if (state !== "rec") void start(); else if (!holdRef.current) stopRef.current(); }}>
        {state === "rec" ? <><span class="recdot" aria-hidden="true" />{wide && <span>Dinliyorum · bitince dokun</span>}</> : <><Icon name="mic" />{wide && <span>{label}</span>}</>}
      </button>
      {state === "explain" && (
        <div class="card fade" role="dialog" aria-label="Mikrofon izni" style={{ position: "fixed", left: 16, right: 16, bottom: "calc(16px + var(--safe-bottom))", zIndex: 60 }}>
          <h3>Mikrofonu kullanalım mı?</h3>
          <p class="small">Söylediğin Almanca cümleyi yazıya çevirip kontrol etmek için mikrofon gerekiyor. Ses kaydedilmez ve saklanmaz; yalnızca bu cevap için kullanılır. Şimdi telefon izin isteyecek.</p>
          <div class="row"><button class="btn primary grow" onClick={() => { localStorage.setItem(MIC_OK_KEY, "1"); setState("idle"); void start(); }}>Tamam, izin ver</button><button class="btn grow" onClick={() => setState("idle")}>Şimdi değil</button></div>
        </div>
      )}
      {state === "rec" && <span class="sr-only" aria-live="assertive">Kayıt yapılıyor</span>}
      {/* (a) + (c) geniş düğmede: duyulan metin ve "Sil, baştan söyle" düğmenin hemen altında */}
      {state === "rec" && wide && <div class="mic-canli" data-mic-ic="" data-test="mic-canli-kutu">
        <p class="mic-canli-metin de" lang="de" data-test="mic-canli" aria-live="polite">{ara || "…"}</p>
        <button type="button" class="btn sm ghost" data-mic-ic="" data-test="mic-sil" onClick={sil}>Sil, baştan söyle</button>
      </div>}
      {/* PM-137 md. 3: kutu sağdan taşmasın; geniş düğmede akışta, satır içi düğmede iki kenara 16 px bağlı */}
      {/* P0-9: uyarı hiçbir zaman yüzmez; çağıran akışta gösteriyorsa (onHata) burada çizilmez */}
      {err && !onHata && <div role="status" data-test="mic-hata" class="fb warn small mic-not">{err}</div>}
    </>
  );
}

/**
 * PM-132 md. 2b: dinlerken konuşanın adı ve rengi (metin kapalıyken de); renk sahnedeki sırasından, aynı sahnede iki konuşan
 * aynı rengi almaz. `gizle`: sonra sorulacak soruların seçenekleri; ad (unvansız) orada geçiyorsa cevabı önceden vermesin diye "Konuşan N"
 * (RQ-Ş18; inceleme #274 Ö-3). aria-live yok: ekran okuyucu adı diyalog sesinin üstüne okumasın (Ö-2)
 */
export function KonusanRozet({ kim, kimler, gizle = "" }: { kim?: string; kimler: (string | undefined)[]; gizle?: string }) {
  const i = [...new Set(kimler)].indexOf(kim), ad = kim ? konusanAdi(kim) : "";
  return <p class="konusan" data-test="konusan" data-kim={kim}>{kim && <><i data-i={i % 6} />{adCevapMi(ad, gizle) ? `Konuşan ${i + 1}` : ad}</>}</p>;
}
/** T-0 (K-00c md. 2): dökümde satır başında konuşanın adı ve rengi (KonusanRozet'le aynı renk sırası) */
/** `gizle`: aynı ekranda sorulacak seçenekler; ad orada geçiyorsa "Konuşan N" (RQ-Ş18; inceleme #291 P2-6) */
export function KonusanAd({ kim, kimler, gizle = "" }: { kim?: string; kimler: (string | undefined)[]; gizle?: string }) {
  if (!kim) return null;
  const i = [...new Set(kimler)].indexOf(kim), ad = konusanAdi(kim);
  return <span class="konusan konusan-ad" data-test="konusan-ad" data-kim={kim}><i data-i={i % 6} />{adCevapMi(ad, gizle) ? `Konuşan ${i + 1}` : ad}</span>;
}

/* ---------- Geri bildirim bandı: renk + titreşim + kısa Türkçe açıklama ---------- */
/**
 * Cevap anı (Şölen 1, #58 B10): doğru → yeşile yumuşak geçiş, yaylanan onay işareti, kısa ton, üst üste 3+ rozeti;
 * yanlış → hafif sallanma, sakin mercan tonu (azarlamaz). Ses Profil'deki "Efekt sesleri" ile kapanır.
 */
/**
 * Doğru cevabın XP'si (ekran sağlar): Ders/Medya ilk çalışmada XP.dogru, tekrar çalışmada 0; Bahçe XP.dogru; Okuma sorusu
 * daha önce XP almadıysa XP.dogru. Bağlam yoksa 0 (Prova, rapor, kontrol).
 */
export const CevapXp = createContext(0);

/**
 * Cevap bandı. Doğru cevapta XP uçuşu cevap anında başlar (miktar `xp` ya da CevapXp bağlamı), kayıt ekranın "Devam"ında
 * (inceleme #87 P1-2).
 * `sayac={false}`: cevap olmayan bantlar (rapor, kontrol) "üst üste" sayacına ve efekt sesine karışmaz.
 */
/** Öğe sabit alt çubuğun (eylem çubuğu, sekme çubuğu) içinde değilse ve altında kalıyorsa, alt kenarı çubuğun 12 px üstüne gelecek kadar kaydırılır */
export function cubugunUstuneKaydir(el: HTMLElement): void {
  if (el.closest(".actionbar, .tabbar")) return;
  const cubuklar = [...document.querySelectorAll<HTMLElement>(".actionbar, .tabbar")].filter((c) => c.getBoundingClientRect().height > 0);
  if (!cubuklar.length) return;
  const ust = Math.min(...cubuklar.map((c) => c.getBoundingClientRect().top));
  const r = el.getBoundingClientRect();
  const fark = r.bottom - (ust - 12);
  // bant ekrandan büyükse üst kenarı görünür kalır
  if (fark > 0) window.scrollBy({ top: Math.min(fark, Math.max(0, r.top - 72)), behavior: "smooth" });
}
export function FeedbackBand({ kind, title, children, xp, sayac = true }: { kind: "ok" | "bad" | "info" | "warn"; title: string; children?: ComponentChildren; xp?: number; sayac?: boolean }) {
  const baglamXp = useContext(CevapXp);
  const [ust] = useState(() => (!sayac ? 0 : kind === "ok" ? ustUsteSay(true) : kind === "bad" ? ustUsteSay(false) : 0));
  useEffect(() => {
    if (!sayac) return;
    if (kind === "ok") { haptic("success"); efekt("dogru"); xpUcur(xp ?? baglamXp); if (ust > 0 && ust % 5 === 0 && (xp ?? baglamXp) > 0) void gorevSay("ustuste5", `${ustUsteDizi()}:${ust}`); } else if (kind === "bad") { haptic("error"); efekt("yanlis"); }
  }, [kind, title]);
  // "+N XP" bandın içinde, başlığın yanında: hiçbir metnin üstüne binmez (PM 7011722598 madde 1)
  const n = kind === "ok" && sayac ? (xp ?? baglamXp) : 0;
  // eşik (3, 5, 10, 15…): ünlemli ve parlak (madde 4)
  const esik = ust === 3 || ust === 5 || (ust >= 10 && ust % 5 === 0);
  // PM P0 (gerçek telefon, gölge adımı): bant sabit alt çubuğun dışındaysa ve çubuğun altında kalıyorsa görünür alana kaydırılır
  const kok = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = kok.current; if (el) requestAnimationFrame(() => cubugunUstuneKaydir(el)); }, [kind, title]);
  return (
    <div class={`fb ${kind}`} role="status" aria-live="polite" data-test="feedback" ref={kok}>
      <div class="fb-bas">{kind === "ok" && sayac && <span class="fb-isaret" aria-hidden="true"><Icon name="check" size={18} stroke={3} /></span>}<b>{title}</b>
        {n > 0 && <span class="xp-rozet" data-test="xp-ucus"><Mucevher boy={14} />+{n} XP</span>}
        {kind === "ok" && ust >= 3 && <span class={`ustuste${esik ? " esik" : ""}`} data-test="ustuste">{ust} üst üste{esik ? "!" : ""}</span>}</div>
      {children && <div class="small" style={{ marginTop: 2 }}>{children}</div>}
    </div>
  );
}

/** Yanlış cevap bandının içi (PM-059 madde 1): önce doğrusu (metin renginde, büyük) ve Türkçesi, sonra açıklama, en sonda öğrencinin cevabı.
 * `cevap === ""`: öğrenci "Bilmiyorum" dedi; "Senin cevabın" satırı yok. */
export function YanlisIci({ dogrusu, cevap, tr, children }: { dogrusu: string; cevap?: string; tr?: string; children?: ComponentChildren }) {
  return <>
    <div class="fb-dogrusu" lang="de" data-test="fb-dogrusu">{dogrusu}</div>
    {tr && <div class="fb-tr" data-test="fb-tr">{tr}</div>}
    {children}
    {cevap !== "" && <div class="fb-seninki">Senin cevabın: <span lang="de">{cevap || "—"}</span></div>}
  </>;
}

/** "Bilmiyorum" (PM-199 G-10): her üretim görevinde aynı yer — eylem çubuğunda, birincil düğmenin altında, ortada */
export function BilmiyorumSatiri({ onClick, test = "akis-bilmiyorum" }: { onClick: () => void; test?: string }) {
  return <div class="bilmiyorum-satir"><button type="button" class="ikincil-eylem" data-test={test} onClick={onClick}>Bilmiyorum</button></div>;
}

/* ---------- Üst ilerleme: aşama x/6 · seans x/4 · kalan süre ---------- */
/** `right`: başlık satırının sağı (#58 A6: öğrenme ekranlarında seans ve kalan dakika çipi) */
export function ProgressHeader({ title, back, step, steps = 7, doneSteps = [], right, sub, ilerleme, gunIzi }: { title: string; back: string; step?: number; steps?: number; doneSteps?: number[]; right?: ComponentChildren; sub?: ComponentChildren; ilerleme?: { n: number; toplam: number };
  /** akıştan açılan durak ekranı: günün akışındaki yer (P2-6; "akışın çerçevesi": X + ilerleme) */
  gunIzi?: { sira: number; toplam: number } | null }) {
  // PM-133: hedef giriş noktasıdır; tam ekran akıştan çıkış X, akışın içinde bir üst adım ‹
  const hedef = donus(back), cik = cikisMi(hedef);
  return (
    <header class="pbar">
      <div class="row" style={{ gap: 8 }}>
        <a class="iconbtn plain" href={hedef} aria-label={cik ? "Kapat" : "Geri"} data-test={cik ? "kapat" : "geri"}><Icon name={cik ? "x" : "back"} /></a>
        {title ? <h1>{title}</h1> : <span class="grow" />}
        {right}
      </div>
      {/* DESIGN §1: ekran başına tek ilerleme göstergesi — ekranın kendi göstergesi (sub) varsa bölüm noktaları ve sayaç gizlenir */}
      {/* Şölen 1: "3 / 10" yazısı yerine dolan çubuk; sayı ekran okuyucu ve testler için (sr-only) */}
      {/* `n`: bitmiş madde sayısı; çubuk bitmişi gösterir (ilk soruda boş, cevaplanıp geçilince dolar; inceleme #87 P2) */}
      {ilerleme && ilerleme.toplam > 0 && <div class={`ilerleme${ilerleme.n >= ilerleme.toplam ? " son" : ""}`} data-test="ilerleme" role="progressbar" aria-valuemin={0} aria-valuemax={ilerleme.toplam} aria-valuenow={Math.min(Math.floor(ilerleme.n) + 1, ilerleme.toplam)}>
        <i style={{ width: `${Math.min(100, (ilerleme.n / ilerleme.toplam) * 100)}%` }} /><span class="sr-only">{Math.min(Math.floor(ilerleme.n) + 1, ilerleme.toplam)} / {ilerleme.toplam}</span></div>}
      {sub && <div class="sub">{sub}</div>}
      {gunIzi && <div class="gun-izi" data-test="gun-izi"><span>Bugün · durak {gunIzi.sira}/{gunIzi.toplam}</span><i aria-hidden="true"><b style={{ width: `${Math.round(((gunIzi.sira - 1) / gunIzi.toplam) * 100)}%` }} /></i></div>}
      {!sub && step !== undefined && <div class="steps" data-progress="" aria-label={`Aşama ${Math.min(step, 6)}/6`}>{Array.from({ length: steps }, (_, i) => <i class={doneSteps.includes(i) ? "done" : i === step ? "cur" : ""} />)}</div>}
      <SonucSatiri yer="bas" />
    </header>
  );
}

/* ---------- Başparmak bölgesindeki tek ana eylem ---------- */
export function ActionBar({ children }: { children: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const app = document.querySelector<HTMLElement>(".app"); if (!app) return;
    app.classList.add("hasbar");
    // içerik eylem çubuğunun altında kalmasın: yükseklik ölçülür (cevap alanı + harf şeridi gibi yüksek çubuklar için)
    // aynı ölçü yeniden yazılmaz (gözlemci içinden gereksiz düzen değişikliği yok; KAPI-İŞ 7118350740)
    // bildirim (.app'in kardeşi) eylem çubuğunun tam yüksekliğini kökten okur: --bildirim-ab (#343 P1-2; .app'teki değişken ona miras gelmez)
    const kok = document.documentElement;
    let son = "", sonKok = "", onceki = 0;
    const olc = () => {
      if (!ref.current) return;
      const tam = Math.ceil(ref.current.getBoundingClientRect().height);
      // işlem sonucu satırı çubuğu büyüttüyse sayfa aynı kadar kaydırılır: çubuğun üstünde görünen giriş/düğme örtülmez (#343, PM kararı)
      const buyudu = onceki > 0 && tam > onceki && !!ref.current.querySelector("[data-test=sonuc]") ? tam - onceki : 0;
      onceki = tam;
      const h = `${tam - 12}px`, k = `${tam}px`;
      if (h !== son) { son = h; app.style.setProperty("--actionbar-h", h); }
      if (k !== sonKok) { sonKok = k; kok.style.setProperty("--bildirim-ab", k); }
      if (buyudu) window.scrollBy(0, buyudu);
    };
    olc();
    // gözlemci içinden kök değişkeni yazmak ve sayfayı kaydırmak düzeni aynı karede yeniden değiştirir; WebKit bunu "ResizeObserver loop"
    // sayfa hatası olarak bildirir (KAPI toplu u, v2_baslik #/garden/1). Ölçüm bir sonraki kareye ertelenir, kare başına tek ölçüm.
    let kare = 0;
    const sonra = () => { if (!kare) kare = requestAnimationFrame(() => { kare = 0; olc(); }); };
    const ro = typeof ResizeObserver !== "undefined" && ref.current ? new ResizeObserver(sonra) : null;
    if (ro && ref.current) ro.observe(ref.current);
    return () => { ro?.disconnect(); cancelAnimationFrame(kare); app.classList.remove("hasbar"); app.style.removeProperty("--actionbar-h"); kok.style.removeProperty("--bildirim-ab"); };
  }, []);
  return <div class="actionbar" ref={ref}><div><SonucSatiri yer="ab" />{children}</div></div>;
}

/* ---------- Durumlar ---------- */
export function LoadingCard({ lines = 3 }: { lines?: number }) {
  useAcilisBekle(true, "kart");   // K-48: açılışta ilk ekranın verisi gelene dek perde kalkmaz
  return <div class="card stack" aria-busy="true" aria-label="Yükleniyor">{Array.from({ length: lines }, (_, i) => <div class="skeleton" style={{ width: `${90 - i * 15}%` }} />)}</div>;
}
export function Empty({ icon = "○", title, text, action }: { icon?: string; title: string; text?: string; action?: ComponentChildren }) {
  return <div class="card empty"><span class="ic" aria-hidden="true">{icon}</span><b>{title}</b>{text && <p class="small">{text}</p>}{action}</div>;
}
export { audioActive };
