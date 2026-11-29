/**
 * Aşama A simge seti (A0; taslak `parca.js`, projeye özgü çizim): 24×24, çizgi 2,2, yuvarlak uç. Eski ekranlar
 * `ui/icons.tsx`'i kullanmaya devam eder; aileler A1… ile geçtikçe bu sete taşınır. Süs simgesi `aria-hidden`.
 */
export const SIMGE_YOL = {
  kapat: <><path d="M6 6l12 12M18 6L6 18"/></>,
  soru: <><circle cx="12" cy="12" r="9.5"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.7.3-1 .8-1 1.5v.5"/><circle cx="12" cy="16.9" r=".9" fill="currentColor" stroke="none"/></>,
  mik: <><rect x="9" y="3" width="6" height="11.5" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></>,
  dur: <><rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" stroke="none"/></>,
  hoparlor: <><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18.2 6.5a7.6 7.6 0 0 1 0 11"/></>,
  kulaklik: <><path d="M4 15.5V12a8 8 0 0 1 16 0v3.5"/><rect x="3.5" y="14" width="4.5" height="6.5" rx="1.8"/><rect x="16" y="14" width="4.5" height="6.5" rx="1.8"/></>,
  filiz: <><path d="M12 21v-8.5"/><path d="M12 12.5C12 8.5 9 6.3 5 6.3c0 4 3 6.2 7 6.2zM12 14.5c0-3.5 2.6-5.6 6.6-5.6 0 3.5-2.6 5.6-6.6 5.6z"/></>,
  kitap: <><path d="M3.5 5.5c3-1.3 5.8-1 8.5.8 2.7-1.8 5.5-2.1 8.5-.8V19c-3-1.3-5.8-1-8.5.8-2.7-1.8-5.5-2.1-8.5-.8zM12 6.3v13.5"/></>,
  kamera: <><rect x="3" y="7" width="12.5" height="10" rx="2.2"/><path d="M15.5 10.6l5-3.1v9l-5-3.1z"/></>,
  balon: <><path d="M5 4.5h14a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-7.5L7 20.5V17H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z"/></>,
  tik: <><path d="M5 12.5l4.5 4.5L19 7.5" stroke-width="3"/></>,
  yildiz: <><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="currentColor"/></>,
  sandik: <><path d="M4 10.5h16V19a1.2 1.2 0 0 1-1.2 1.2H5.2A1.2 1.2 0 0 1 4 19zM4 10.5V8.3A3.3 3.3 0 0 1 7.3 5h9.4A3.3 3.3 0 0 1 20 8.3v2.2"/><rect x="10.3" y="9" width="3.4" height="4.2" rx="1"/></>,
  alev: <><path d="M12 21.2c-3.9 0-6.6-2.7-6.6-6.2 0-3.6 3-5.6 3.6-9.3 2 1.3 3 3 3.1 4.7 1-.9 1.7-2.1 1.8-3.3 2.4 1.9 4.7 4.8 4.7 7.9 0 3.5-2.7 6.2-6.6 6.2z" fill="currentColor"/></>,
  puan: <><path d="M12 3.2l7.2 6.1L12 20.8 4.8 9.3z" fill="currentColor"/><path d="M4.8 9.3h14.4M9 9.3l3 11.5 3-11.5" stroke="rgba(255,255,255,.55)" stroke-width="1.4"/></>,
  geri: <><path d="M15 5l-7 7 7 7"/></>,
  ileri: <><path d="M9.5 5.5l6.5 6.5-6.5 6.5"/></>,
  asagi: <><path d="M6 9.5l6 6 6-6"/></>,
  koy: <><path d="M3.5 11L12 4.5l8.5 6.5M6 9.5V20h12V9.5M10 20v-5h4v5"/></>,
  yol: <><path d="M7 20.5c-.6-4.6 10-4.4 10-8.8S7 8.4 7 4"/><circle cx="7" cy="4" r="1.6" fill="currentColor"/><circle cx="17" cy="11.7" r="1.6" fill="currentColor"/><circle cx="7" cy="20.5" r="1.6" fill="currentColor"/></>,
  gunes: <><circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/></>,
  kisi: <><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6"/></>,
  klavye: <><rect x="2.5" y="6" width="19" height="12" rx="2.2"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M7.5 14.5h9"/></>,
  kilit: <><rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></>,
  kupa: <><path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4.5a3 3 0 0 0 3 4M17 6h2.5a3 3 0 0 1-3 4M12 14v3.5M8.5 20.5h7M9.5 17.5h5"/></>,
  rehber: <><path d="M6.5 3.5h11v17l-5.5-3.8-5.5 3.8z"/></>,
  yenile: <><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4.6h-4.6"/></>,
  wifiyok: <><path d="M2.5 8.8a14.5 14.5 0 0 1 19 0M5.8 12.2a9.6 9.6 0 0 1 12.4 0M9.2 15.6a4.8 4.8 0 0 1 5.6 0M3.5 3.5l17 17"/><circle cx="12" cy="19" r="1" fill="currentColor" stroke="none"/></>,
  cark: <><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.8M12 18.4v2.8M2.8 12h2.8M18.4 12h2.8M5.5 5.5l2 2M16.5 16.5l2 2M5.5 18.5l2-2M16.5 7.5l2-2"/></>,
  hedef: <><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/></>,
  dalga: <><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/></>,
  raf: <><rect x="3" y="5" width="18" height="14" rx="2.2"/><circle cx="8.5" cy="10" r="1.6"/><path d="M21 15.5l-5-5L6 19"/></>,
  liste: <><path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.8" cy="6.5" r="1" fill="currentColor"/><circle cx="4.8" cy="12" r="1" fill="currentColor"/><circle cx="4.8" cy="17.5" r="1" fill="currentColor"/></>,
  saat: <><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></>,
  ampul: <><path d="M9.2 17.5h5.6M10.2 20.5h3.6M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2v1.7h5.2v-1.7c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></>,
  gonder: <><path d="M4.5 12l15-7.5-5.5 15-2.6-6z"/></>,
  bayrak: <><path d="M5.5 21V4M5.5 4.5h11.5l-2.5 4 2.5 4H5.5"/></>,
  telefon: <><rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M11 18.5h2"/></>,
  ekmek: <><path d="M4 12.5c0-3.3 3.6-5.5 8-5.5s8 2.2 8 5.5V18a1.2 1.2 0 0 1-1.2 1.2H5.2A1.2 1.2 0 0 1 4 18zM9 10v3M12 9v3M15 10v3"/></>,
  fincan: <><path d="M4 9.5h12V14a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 11h1.6a2.4 2.4 0 0 1 0 4.8H16M8 3.8v2.5M12 3.8v2.5"/></>,
  bina: <><rect x="5" y="3.5" width="14" height="17" rx="1.2"/><path d="M9 7.5h1.5M13.5 7.5H15M9 11.5h1.5M13.5 11.5H15M10.5 20.5v-4h3v4"/></>,
  canta: <><rect x="3" y="7.5" width="18" height="12.5" rx="2.2"/><path d="M9 7.5V5.6A1.6 1.6 0 0 1 10.6 4h2.8A1.6 1.6 0 0 1 15 5.6v1.9M3 12.5h18"/></>,
  kalp: <><path d="M12 20s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/></>,
  tren: <><rect x="6" y="3.5" width="12" height="13" rx="3"/><path d="M6 10.5h12M8.5 20.5l2-4M15.5 20.5l-2-4"/><circle cx="9.5" cy="13.5" r=".9" fill="currentColor"/><circle cx="14.5" cy="13.5" r=".9" fill="currentColor"/></>,
  agac: <><path d="M12 3l5 7h-3l4 6H6l4-6H7zM12 16v5"/></>,
  daire: <><path d="M3.5 9.5L12 4l8.5 5.5M5.5 10.5v7M10 10.5v7M14 10.5v7M18.5 10.5v7M3.5 20h17"/></>,
  makas: <><circle cx="6.5" cy="17" r="2.8"/><circle cx="17.5" cy="17" r="2.8"/><path d="M8.5 15L18 4M15.5 15L6 4"/></>,
  dambil: <><path d="M7 7v10M17 7v10M4 9.5v5M20 9.5v5M7 12h10"/></>,
  oynat: <><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></>,
  yardim: <><circle cx="12" cy="12" r="8.5"/><path d="M8.5 13.5s1.2 2 3.5 2 3.5-2 3.5-2M9 9.5h.01M15 9.5h.01"/></>,
  bitir: <><path d="M5 5h14v14H5z"/></>,
  kalem: <><path d="M4 20l1-4.5L15.5 5a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L8.5 19z"/></>,
  pil: <><rect x="2.5" y="7.5" width="17" height="9" rx="2.5"/><rect x="4.5" y="9.5" width="11" height="5" rx="1" fill="currentColor"/><path d="M21.5 10.5v3"/></>,
  sinyal: <><path d="M4 18v-2M8.5 18v-5M13 18v-8M17.5 18V7" stroke-width="2.6"/></>,
  wifi: <><path d="M3 9.5a13.5 13.5 0 0 1 18 0M6.5 13a8.5 8.5 0 0 1 11 0M10 16.4a3.5 3.5 0 0 1 4 0"/></>,
};
export type SimgeAd = keyof typeof SIMGE_YOL;
export const SIMGE_ADLARI = Object.keys(SIMGE_YOL) as SimgeAd[];

export function Simge({ ad, boy = 24, class: sinif }: { ad: SimgeAd; boy?: number; class?: string }) {
  return (
    <svg class={sinif ? `ds-simge ${sinif}` : "ds-simge"} width={boy} height={boy} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" data-simge={ad}>
      {SIMGE_YOL[ad]}
    </svg>
  );
}
