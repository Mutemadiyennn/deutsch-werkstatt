/**
 * Brezi (A0; PM-198 "gözlüklü simit" A): simidin iki üst deliği gözdür, uçlar kol olur. Beş duruş: bekleyen, isaretEden
 * (yön sol/sağ, aynalanır), sevinen, cesaretVeren, dinleyen. ≤ 32 px sade sürüm. Saf sunum.
 * Nerede (DESIGN.md §5): Bugün/Yol'da etkin düğümün yanında, sonuç ekranlarında, boş/yükleniyor durumlarında;
 * ders içinde yalnız dinleyen duruşu. Ayardan kapatılınca (`acik={false}`) alan kapanır, sözü sade satır olarak kalır (PM kararı 5).
 */
import { breziSecim, type BreziPoz, type Yon } from "./secim.ts";

const C = "#14233B", HAMUR = "#C98234", KENAR = "#6B3A10", TUZ = "#FFF7EA";
const GOVDE = "M60 50C50 28 18 26 16 54C14 82 38 100 60 100C82 100 106 82 104 54C102 26 70 28 60 50";
const UCLAR = "M60 50C56 64 44 80 24 98M60 50C64 64 76 80 96 98";
const KOLLAR = {
  bekleyen: "M17 68C11 76 10 84 12 92M103 68C109 76 110 84 108 92",
  isaret: "M17 68C11 76 10 84 12 92M103 62C116 60 126 58 138 52",
  sevinen: "M18 50C9 42 7 32 10 22M102 50C111 42 113 32 110 22",
  cesaret: "M17 68C11 76 10 84 12 92M103 56C114 48 118 38 116 24",
  dusunen: "M17 68C11 76 10 84 12 92M103 66C112 80 96 92 84 88"
} as const;
const yuvarlak = { fill: "none", "stroke-linecap": "round" } as const;

function Gozler({ cizim, sade }: { cizim: keyof typeof KOLLAR; sade: boolean }) {
  const bebek = (dx: number, dy: number) => <>
    <circle cx={37 + dx} cy={58 + dy} r="5" fill={C} /><circle cx={83 + dx} cy={58 + dy} r="5" fill={C} />
    {!sade && <><circle cx={38.5 + dx} cy={56 + dy} r="1.6" fill="#fff" /><circle cx={84.5 + dx} cy={56 + dy} r="1.6" fill="#fff" /></>}
  </>;
  const beyaz = <><circle cx="37" cy="58" r="10" fill="#fff" stroke={KENAR} stroke-width="2.5" /><circle cx="83" cy="58" r="10" fill="#fff" stroke={KENAR} stroke-width="2.5" /></>;
  if (cizim === "sevinen") return <path d="M29 60c3-7 13-7 16 0M75 60c3-7 13-7 16 0" stroke={C} stroke-width="4.5" {...yuvarlak} />;
  if (cizim === "isaret") return <>{beyaz}{bebek(4, -1)}</>;
  if (cizim === "cesaret") return <><path d="M29 61c3-5 13-5 16 0M75 61c3-5 13-5 16 0" stroke={C} stroke-width="4.5" {...yuvarlak} /><path d="M28 47l13-3M92 47l-13-3" stroke={KENAR} stroke-width="3.5" stroke-linecap="round" /></>;
  if (cizim === "dusunen") return <>{beyaz}{bebek(-3, -4)}<path d="M76 44l14 2" stroke={KENAR} stroke-width="3.5" stroke-linecap="round" /></>;
  return <>{beyaz}{bebek(0, 1)}</>;
}

function Agiz({ cizim }: { cizim: keyof typeof KOLLAR }) {
  if (cizim === "sevinen") return <path d="M52 82c3 8 13 8 16 0z" fill="#8C2B1E" stroke={KENAR} stroke-width="2.5" stroke-linejoin="round" />;
  if (cizim === "cesaret") return <path d="M51 81c3 7 15 7 18 0z" fill="#8C2B1E" stroke={KENAR} stroke-width="2.5" stroke-linejoin="round" />;
  if (cizim === "dusunen") return <path d="M55 85h10" stroke={KENAR} stroke-width="3.2" stroke-linecap="round" />;
  return <path d="M53 83c3 4 11 4 14 0" stroke={KENAR} stroke-width="3.2" {...yuvarlak} />;
}

/** Brezi çizimi. `etiket` verilirse görüntü (role=img) olarak okunur; verilmezse süs (aria-hidden). */
export function Brezi({ poz = "bekleyen", boy = 64, yon = "sag", etiket }: { poz?: BreziPoz; boy?: number; yon?: Yon; etiket?: string }) {
  const s = breziSecim(poz, boy, yon);
  const c = s.cizim;
  const yol = `${GOVDE} ${UCLAR} ${KOLLAR[c]}`;
  const icerik = <>
    {c === "sevinen" && <g stroke="#F2B705" stroke-width="3" stroke-linecap="round"><path d="M6 8v8M2 12h8M112 6v6M109 9h6" /></g>}
    {c === "dusunen" && <g fill={KENAR} opacity=".55"><circle cx="112" cy="20" r="3.5" /><circle cx="122" cy="12" r="4.5" /><circle cx="134" cy="2" r="5.5" /></g>}
    <g transform={c === "cesaret" ? "rotate(-7 60 60)" : undefined}>
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d={yol} stroke={KENAR} stroke-width={s.sade ? 24 : 20} />
        <path d={yol} stroke={HAMUR} stroke-width={s.sade ? 15 : 13} />
      </g>
      {c === "cesaret" && <circle cx="116" cy="20" r="9" fill={HAMUR} stroke={KENAR} stroke-width="3.5" />}
      {!s.sade && <path d="M24 46C28 36 36 33 44 35M78 35C86 33 94 37 97 45" stroke="#E7A75C" stroke-width="3.5" {...yuvarlak} />}
      {!s.sade && <g fill={TUZ}>
        <rect x="22" y="36" width="4" height="3" rx="1" transform="rotate(-30 24 37)" /><rect x="94" y="38" width="4" height="3" rx="1" transform="rotate(20 96 39)" />
        <rect x="58" y="96" width="4" height="3" rx="1" /><rect x="36" y="93" width="3.5" height="3" rx="1" transform="rotate(15 38 94)" />
        <rect x="80" y="92" width="3.5" height="3" rx="1" transform="rotate(-15 82 93)" />
      </g>}
      <Gozler cizim={c} sade={s.sade} />
      <Agiz cizim={c} />
    </g>
  </>;
  const erisim = etiket ? { role: "img" as const, "aria-label": etiket } : { "aria-hidden": "true" as const };
  return (
    <svg class="ds-brezi" width={s.boy} height={s.boy} viewBox="-16 -8 156 136" data-poz={poz} data-sade={s.sade ? "1" : "0"} data-ayna={s.ayna ? "1" : "0"} {...erisim}>
      {s.ayna ? <g transform="translate(124 0) scale(-1 1)">{icerik}</g> : icerik}
    </svg>
  );
}

/**
 * Brezi + kısa sözü (balon). `acik={false}` (Ayarlar → Kutlamalar → "Brezi görünsün" kapalı): çizim alanı kapanır,
 * söz sade satır olarak kalır; söz yoksa hiçbir şey çizilmez (PM kararı 5).
 */
export function BreziSoz({ poz = "bekleyen", boy = 64, yon = "sag", soz, acik = true }: { poz?: BreziPoz; boy?: number; yon?: Yon; soz?: string; acik?: boolean }) {
  if (!acik) return soz ? <p class="ds ds-brezi-satir" data-test="brezi-soz" data-brezi="kapali">{soz}</p> : null;
  return (
    <div class="ds ds-brezi-alan" data-test="brezi" data-brezi="acik">
      <Brezi poz={poz} boy={boy} yon={yon} />
      {soz && <p class="ds-brezi-balon" data-test="brezi-soz">{soz}</p>}
    </div>
  );
}
