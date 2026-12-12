/** Ortak bileşenler: sekme çubuğu, üst çubuk, odak halkası, hata paneli, konuş düğmesi */
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { acilis } from "../core/acilis.ts";
import { sekme, type Route } from "../state.ts";
import { SonucSatiri } from "./sonuc.tsx";
import { cikisMi, donus, sekmeHref } from "../services/gezinme.ts";
export { sekme };
import { focus, subscribeFocus } from "../services/focusRuntime.ts";
import { speak } from "../services/speech.ts";
import type { Speed } from "@dw/shared";
import { Icon } from "./icons.tsx";
import { Simge, type SimgeAd } from "./tasarim/simge.tsx";

/** Hedef 3 sekmeleri (TARGET3; PM-084 md. 3): Bugün · Yol · Köy · Ben; simgeler TARGET4 G5 (güneş, yol, köy, kişi; PM-205 md. 1) */
const SEKMELER: [string, string, SimgeAd, string][] = [
  ["today", "#/today", "gunes", "Bugün"],
  ["yol", "#/yol", "yol", "Yol"],
  ["koy", "#/koy", "koy", "Köy"],
  ["ben", "#/ben", "kisi", "Ben"]
];

export function TabBar({ route }: { route: Route }) {
  const tab = sekme(route.name);
  return (
    <div class="tabbar" role="navigation" aria-label="Ana menü">
      <nav>
        {SEKMELER.map(([k, href, ic, label]) => (
          <a href={sekmeHref(k, href, tab === k)} aria-current={tab === k ? "page" : undefined} data-tab={k}>
            <span class="ic" aria-hidden="true"><Simge ad={ic} boy={26} /></span>
            <span>{label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}

/** PM-133: hedef giriş noktası; tam ekran akıştan çıkış X, öbür her yerde ‹ */
function GeriDugme({ back }: { back: string }) {
  const hedef = donus(back), cik = cikisMi(hedef);
  return <a class="iconbtn plain" href={hedef} aria-label={cik ? "Kapat" : "Geri"} data-test={cik ? "kapat" : "geri"}><Icon name={cik ? "x" : "back"} /></a>;
}

export function TopBar({ title, back, children }: { title: string; back?: string; children?: ComponentChildren }) {
  return (
    <><header class="topbar">
      {back && <GeriDugme back={back} />}
      <h1>{title}</h1>
      {children}
    </header><SonucSatiri yer="bas" /></>
  );
}

/** Saniyede bir odak durumuyla yeniden çizilir */
export function useFocusTick() {
  const [, set] = useState(0);
  useEffect(() => subscribeFocus(() => set((n) => n + 1)), []);
  return focus();
}

/** TS-4: ekranda saniyeli sayaç yok; kalan süre dakika olarak ("4 dk") */
export const minLeft = (sec: number) => `${Math.max(1, Math.ceil(sec / 60))} dk`;
export const mmss = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

/** Öğrenme ekranlarındaki küçük odak göstergesi: seans x/4 ve kalan süre */
/** Başlıktaki seans çipi (#58 A6: "ders başlığında seans ve kalan dakika"); mola sürerken kalan mola */
/** `seans`: ekran akıştan açıldıysa durağın gerçek seansı (Y1-1; akış planından, `useGunIzi`); yoksa odak sayacının seansı */
export function FocusChip({ seans }: { seans?: { n: number; toplam: number } | null } = {}) {
  const e = useFocusTick();
  if (!e) return null;
  const now = Date.now();
  const sn = (n: number) => (seans ? `${seans.n}/${seans.toplam}` : n <= 4 ? `${n}/4` : `${n}`);
  if (e.rt.phase === "break") return <span class="focuschip" data-test="focus-chip" title="Mola">Mola · {minLeft(e.breakLeftSec(now))}</span>;
  if (e.rt.phase === "focus" && e.current) return <span class="focuschip" data-test="focus-chip" title={`Seans ${seans?.n ?? e.current.n}`}>Seans {sn(e.current.n)} · {e.rt.paused ? "duraklatıldı" : minLeft(e.focusLeftSec())}</span>;
  return <span class="focuschip" data-test="focus-chip">{e.focusMin()}/{e.cfg.dailyGoalMin} dk</span>;
}

export function Ring({ value, max, size = 92, label }: { value: number; max: number; size?: number; label: string }) {
  const r = size / 2 - 8, c = 2 * Math.PI * r, p = Math.min(1, max ? value / max : 0);
  return (
    <svg class="ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" stroke-width="9" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" stroke-width="9" stroke-linecap="round"
        stroke-dasharray={`${c * p} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="48%" text-anchor="middle" dominant-baseline="middle" font-size={size / 4.2} font-weight="700" fill="var(--ink)">{value}</text>
      <text x="50%" y="70%" text-anchor="middle" font-size={size / 9} fill="var(--muted)">/ {max} dk</text>
    </svg>
  );
}

/** Ortak hata deseni: hata aynı ekranda kalır, "Tekrar dene" sunulur (v1'deki "menüye atma" hatasının çözümü) */
export function ErrorPanel({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div class="card err" role="alert">
      <p><b>Bir sorun oldu.</b> {message}</p>
      {onRetry && <button class="btn sm" onClick={onRetry}>Tekrar dene</button>}
    </div>
  );
}

export function SpeakBtn({ text, speed = "normal", label = "Dinle" }: { text: string; speed?: Speed; label?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button class="iconbtn" aria-label={`${label}: ${text}`} disabled={busy}
      onClick={async () => { setBusy(true); try { await speak(text, "de", speed); } finally { setBusy(false); } }}>
      {busy ? <Icon name="stop" /> : <Icon name="volume" />}
    </button>
  );
}

export function Art({ art, de }: { art?: string; de: string }) {
  // PM-035 §3: sözlükte artikel bazen `de` içinde de duruyor; iki kez basılmaz ("der der Tisch" yok)
  const has = !!art && new RegExp(`^${art}\\s`, "i").test(de);
  const word = has ? de.slice(art!.length + 1) : de;
  return <span class="de">{art && <span class={`tag-${art}`}>{art} </span>}{word}</span>;
}

/** K-48: açılış sürerken bekleyen parça açılış kapısını tutar (perde ilk ekran bitmiş çizilene dek kalkmaz). Kapı açıldıktan
 *  sonra etkisiz. `bekle` false olunca ya da parça kalkınca bırakır. */
export function useAcilisBekle(bekle: boolean, ad: string) {
  const birak = useRef<(() => void) | null>(null);
  if (bekle && !birak.current && !acilis.acik()) birak.current = acilis.tut(ad);
  useLayoutEffect(() => { if (!bekle && birak.current) { birak.current(); birak.current = null; } }, [bekle]);
  // K-84: bırakma yerleşim etkisinin temizliğinde. Sonraki karede kurulan etkinin temizliği, parça o kare gelmeden kalkarsa hiç kurulmaz
  // (dizin hemen inince `Loading` öyle kalkar); kapı tutulu kalır, perde 10 sn'lik üst sınıra dek ekranı örterdi (WebKit, doğrudan açılış)
  useLayoutEffect(() => () => { birak.current?.(); birak.current = null; }, []);
}
/** K-48 md. 7: yazı 300 ms'den önce görünmez (parça çoğunlukla önbellekte; yanıp sönmesin) */
export function Loading({ text = "Yükleniyor…" }: { text?: string }) {
  useAcilisBekle(true, "yukleniyor");
  return <p class="muted perde-gec" aria-live="polite" aria-busy="true" data-loading>{text}</p>;
}
/** Kabuk açılışı (K-48): giriş ve profil beklenirken öğrenci index.html'deki perdeyi görür; burası yalnız açılış kapısını tutar ve
 *  ekran okuyucuya durumu söyler (görünür iskelet yok: perdeden sonra ikinci bir bekleme görüntüsü çizilmez) */
export function KabukYukleniyor({ text }: { text?: string }) {
  useAcilisBekle(true, "kabuk");
  // .kabuk: giriş animasyonu yok. role=status dış kapta (VoiceOver rolsüz kaptaki aria-label'ı okumaz; görünür metin okunur)
  return <div class="stack kabuk" role="status" aria-live="polite"><p class="sr-only" data-loading>{text ?? "Yükleniyor…"}</p></div>;
}
