/**
 * 12 kalıcı karakterin yüz çizimi (A0; taslak `parca.js` K, PM-198 onaylı): 96×96, düz renk, kalın çizgi, tek ayrıntı.
 * Anahtar çizim anahtarıdır (taslaktaki ad); WORLD kimliğiyle eşleme `secim.ts` KARAKTERLER'de. Gerçek kişi yok.
 * `agiz: null`: ağız çizimde başka parçada (sakal); yoksa varsayılan ağız çizilir.
 */
import type { JSX } from "preact";
import type { CizimAnahtari } from "./secim.ts";

export const CIZGI = "#14233B";
export type YuzCizim = { z: string; ten: string; sac: string; giy: string; arka?: JSX.Element; on?: JSX.Element; ek?: JSX.Element; agiz?: JSX.Element | null };

export const YUZLER: Record<CizimAnahtari, YuzCizim> = {
  rosa: { z: "#B5577A", ten: "#F2CDB4", sac: "#ECEFF3", giy: "#7C4A8C",
    arka: <><circle cx="48" cy="17" r="11"/></>,
    on: <><path d="M29 42c0-14 8-21 19-21s19 7 19 21c-4-8-10-11-19-11s-15 3-19 11z"/></>,
    ek: <><path d="M35 52c2 1.5 4 1.5 6 0M55 52c2 1.5 4 1.5 6 0" stroke="#14233B" stroke-width="1.6" fill="none" opacity=".45"/><path d="M34 74c6 6 22 6 28 0" stroke="#F4E6D8" stroke-width="4" fill="none" stroke-dasharray="0.1 5.5" stroke-linecap="round"/></> },
  weber: { z: "#2BA89A", ten: "#E9B99A", sac: "#A7ADB4", giy: "#F4F6F8",
    on: <><path d="M29 40c0-13 8-19 19-19s19 6 19 19c-2-6-6-9-9-9-5 3-14 3-22 1-4 1-6 4-7 8z"/></>,
    ek: <><path d="M38 70c-2 8 0 14 6 16M58 70c2 8 0 14-6 16" stroke="#14233B" stroke-width="3" fill="none"/><circle cx="48" cy="88" r="4" fill="#9AA6B2" stroke="#14233B" stroke-width="2.5"/></> },
  huber: { z: "#2BA89A", ten: "#F0C7A8", sac: "#9C4421", giy: "#3E7CB1",
    arka: <><path d="M27 44c0-16 9-24 21-24s21 8 21 24v14H27z"/></>,
    on: <><path d="M28 42c1-13 9-20 20-20s19 7 20 20c-8-2-17-8-21-14-3 7-10 12-19 14z"/></>,
    ek: <><path d="M27 46a21 21 0 0 1 42 0" stroke="#14233B" stroke-width="3.5" fill="none"/><rect x="23" y="42" width="7" height="12" rx="3" fill="#2A3346" stroke="#14233B" stroke-width="2.5"/><path d="M27 54c2 6 7 8 13 8" stroke="#14233B" stroke-width="2.5" fill="none"/><circle cx="41" cy="62" r="2.2" fill="#14233B"/></> },
  tobi: { z: "#4F6683", ten: "#F3CFB2", sac: "#E2B23C", giy: "#E06A3B",
    on: <><path d="M28 42c-2-10 4-18 12-19 2-4 8-5 11-2 4-3 10-2 12 2 6 0 10 6 9 13-3-4-8-6-12-5-4-3-10-3-14 0-6-1-12 4-18 11z"/></>,
    agiz: <><path d="M40 53c3 7 13 7 16 0z" fill="#fff" stroke="#14233B" stroke-width="2.5" stroke-linejoin="round"/></> },
  derya: { z: "#4F6683", ten: "#D9A27E", sac: "#2B1D18", giy: "#2F7E86",
    arka: <><path d="M26 44c0-17 10-24 22-24s22 7 22 24v30H26z"/></>,
    on: <><path d="M28 44c0-14 8-21 20-21s20 7 20 21c-10 0-19-6-22-13-2 7-9 13-18 13z"/></>,
    ek: <><circle cx="28.5" cy="56" r="3.4" fill="none" stroke="#F2B705" stroke-width="2.4"/><circle cx="67.5" cy="56" r="3.4" fill="none" stroke="#F2B705" stroke-width="2.4"/></> },
  wimmer: { z: "#4F6683", ten: "#EDC2A3", sac: "#5E5E66", giy: "#F4F6F8",
    on: <><path d="M28 44c-1-8 1-14 5-18 1 5 3 8 3 12h-8zM68 44c1-8-1-14-5-18-1 5-3 8-3 12h8z"/></>,
    ek: <><rect x="34" y="40" width="12" height="9" rx="3" fill="none" stroke="#14233B" stroke-width="2.4"/><rect x="50" y="40" width="12" height="9" rx="3" fill="none" stroke="#14233B" stroke-width="2.4"/><path d="M46 44h4" stroke="#14233B" stroke-width="2.4"/><path d="M45 71l3 4 3-4 3 25h-12z" fill="#1C3F7A" stroke="#14233B" stroke-width="2.5" stroke-linejoin="round"/></> },
  gerti: { z: "#C27A2C", ten: "#F0C4A4", sac: "#D9C08A", giy: "#F7F3EC",
    on: <><path d="M27 40c0-14 9-22 21-22s21 8 21 22c-6-3-13-5-21-5s-15 2-21 5z" fill="#FFFFFF"/></>,
    ek: <><path d="M27 40c0-14 9-22 21-22s21 8 21 22c-6-3-13-5-21-5s-15 2-21 5z" fill="#fff" stroke="#14233B" stroke-width="3" stroke-linejoin="round"/><path d="M33 33c4-2 9-3 15-3s11 1 15 3" stroke="#C27A2C" stroke-width="2" fill="none"/><path d="M35 50c2 1 4 1 6 0M55 50c2 1 4 1 6 0" stroke="#E07D6A" stroke-width="3" fill="none" opacity=".5"/></> },
  luka: { z: "#9A5BB0", ten: "#D8A07A", sac: "#1E1A1A", giy: "#2E2E3A",
    on: <><path d="M28 40c-2-12 6-22 18-22 9 0 18 3 22 10-6-1-10 0-13 3-6 0-14 2-17 9z"/></>,
    ek: <><path d="M30 48c1 13 8 20 18 20s17-7 18-20c-3 5-7 6-10 5-2 3-14 3-16 0-3 1-7 0-10-5z" fill="#1E1A1A" stroke="#14233B" stroke-width="2.5" stroke-linejoin="round"/><path d="M43 57c3 2 7 2 10 0" stroke="#fff" stroke-width="2.4" fill="none"/></>,
    agiz: null },
  basti: { z: "#D39A1B", ten: "#F1C6A0", sac: "#7A4A26", giy: "#1C6FD6",
    on: <><path d="M29 38c0-11 8-17 19-17s19 6 19 17c-6-3-12-4-19-4s-13 1-19 4z"/></>,
    ek: <><path d="M28 38c6-4 13-5 20-5s14 1 20 5v6c-6-3-13-4-20-4s-14 1-20 4z" fill="#D6453D" stroke="#14233B" stroke-width="2.5" stroke-linejoin="round"/></> },
  pichler: { z: "#6B7A3A", ten: "#E6B392", sac: "#B9B9B9", giy: "#3E5C8A",
    ek: <><path d="M26 36c2-10 11-15 22-15s21 4 23 12l4 3c-12-3-32-4-49 0z" fill="#5A4632" stroke="#14233B" stroke-width="3" stroke-linejoin="round"/><path d="M38 52c3-3 7-3 10-1 3-2 7-2 10 1-3 3-7 3-10 1-3 2-7 2-10-1z" fill="#C9C9C9" stroke="#14233B" stroke-width="2.2" stroke-linejoin="round"/></>,
    agiz: <><path d="M44 58c2 1.5 6 1.5 8 0" stroke="#14233B" stroke-width="2.4" fill="none" stroke-linecap="round"/></> },
  anja: { z: "#6E5BC7", ten: "#F2D0B8", sac: "#B48A4E", giy: "#3D4A63",
    arka: <><path d="M26 44c0-16 10-23 22-23s22 7 22 23v14c-4 2-8 2-11 0H37c-3 2-7 2-11 0z"/></>,
    on: <><path d="M28 42c0-13 8-20 20-20s20 7 20 20c-4 0-8-2-10-5-6 3-18 3-24-3-2 5-4 7-6 8z"/></>,
    ek: <><path d="M40 72l8 16 8-16" stroke="#F2B705" stroke-width="2.5" fill="none"/><rect x="42" y="84" width="12" height="9" rx="2" fill="#fff" stroke="#14233B" stroke-width="2.2"/></> },
  ioana: { z: "#E8735A", ten: "#EBC0A0", sac: "#A3401E", giy: "#2F9E6B",
    arka: <><path d="M22 50c-6-10 0-22 8-26 4-9 14-12 22-9 9-1 17 5 19 13 7 6 8 16 2 24-1 8-8 12-14 10H34c-7 2-13-4-12-12z"/></>,
    on: <><path d="M29 40c2-11 9-17 19-17s17 6 19 17c-5-5-9-6-12-5-3-3-9-4-13 0-5-1-9 1-13 5z"/></>,
    ek: <><path d="M30 76c10 7 26 7 36 0l2 8c-13 6-27 6-40 0z" fill="#F2B705" stroke="#14233B" stroke-width="2.5" stroke-linejoin="round"/></> },
};
