/**
 * KarakterYuzu (A0; PM-198): kalıcı 12 karakterin yüzü. `kim` içerikteki konuşan kimliği (`ch:huber`); bilinmeyen kimlikte
 * nötr yüz. Hâl: normal / konuşuyor (ağız açık) / gülümsüyor (göz kapanır, gülüş). Saf sunum.
 */
import { useId } from "preact/hooks";
import { karakterBul, type YuzHal } from "./secim.ts";
import { CIZGI as C, YUZLER } from "./karakterVeri.tsx";

const S = { stroke: C, "stroke-width": "3", "stroke-linejoin": "round" } as const;

export function KarakterYuzu({ kim, hal = "normal", boy = 40, ad, susle = false }: {
  kim?: string | null; hal?: YuzHal; boy?: number;
  /** ekranda görünen ad varsa erişilebilir ad olarak o verilir; yoksa karakterin kısa adı */
  ad?: string;
  /** yanında adı zaten yazılıysa süs (aria-hidden) */
  susle?: boolean;
}) {
  const id = useId();
  const k = karakterBul(kim);
  const etiket = susle ? undefined : (ad ?? k?.ad ?? "Konuşan");
  const erisim = susle ? { "aria-hidden": "true" as const } : { role: "img" as const, "aria-label": etiket };
  if (!k) {
    return (
      <svg class="ds-yuz ds-yuz-notr" width={boy} height={boy} viewBox="0 0 96 96" data-kim={kim ?? ""} data-yuz="notr" data-hal={hal} {...erisim}>
        <circle cx="48" cy="48" r="46" fill="#8A97AA" />
        <circle cx="48" cy="40" r="17" fill="#E9EDF3" {...S} />
        <path d="M18 92c3-17 15-26 30-26s27 9 30 26" fill="#E9EDF3" {...S} />
        <circle cx="48" cy="48" r="46" fill="none" stroke={C} stroke-width="3" />
      </svg>
    );
  }
  const y = YUZLER[k.cizim];
  const cid = `dsy${id.replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg class="ds-yuz" width={boy} height={boy} viewBox="0 0 96 96" data-kim={k.kim} data-yuz={k.cizim} data-hal={hal} {...erisim}>
      <defs><clipPath id={cid}><circle cx="48" cy="48" r="46" /></clipPath></defs>
      <circle cx="48" cy="48" r="46" fill={y.z} />
      <g clip-path={`url(#${cid})`}>
        {y.arka && <g fill={y.sac} {...S}>{y.arka}</g>}
        <path d="M12 100c2-20 16-30 36-30s34 10 36 30z" fill={y.giy} {...S} />
        <path d="M41 60h14v12c-4 3-10 3-14 0z" fill={y.ten} {...S} />
        <ellipse cx="48" cy="45" rx="19" ry="22" fill={y.ten} {...S} />
        {y.on && <g fill={y.sac} {...S}>{y.on}</g>}
        {hal === "gulumsuyor"
          ? <path d="M37.5 47c2-3 5-3 7 0M51.5 47c2-3 5-3 7 0" stroke={C} stroke-width="2.6" fill="none" stroke-linecap="round" />
          : <><circle cx="41" cy="46" r="2.7" fill={C} /><circle cx="55" cy="46" r="2.7" fill={C} /></>}
        {hal === "normal" && (y.agiz !== undefined ? y.agiz : <path d="M43 55c3 3 7 3 10 0" stroke={C} stroke-width="2.6" fill="none" stroke-linecap="round" />)}
        {y.ek}
        {hal === "konusuyor" && <ellipse cx="48" cy="56.5" rx="4.2" ry="3.6" fill="#7A2A20" stroke={C} stroke-width="2.4" />}
        {hal === "gulumsuyor" && <path d="M41 53.5c3 6 11 6 14 0z" fill="#fff" stroke={C} stroke-width="2.4" stroke-linejoin="round" />}
      </g>
      <circle cx="48" cy="48" r="46" fill="none" stroke={C} stroke-width="3" />
    </svg>
  );
}
