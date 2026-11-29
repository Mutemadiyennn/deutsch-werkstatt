/**
 * Kurs kipi kaydı (K-02): ayar cihazda (`meta` "kurs:ayar"), bugünkü elle hat seçimi oturumda (`sessionStorage`, güne bağlı).
 * Değişince dinleyenler (Bugün, Ben) yeniden çizer. Kurallar `core/kurs.ts`.
 */
import { useEffect, useState } from "preact/hooks";
import { getMeta, setMeta } from "../data/db.ts";
import { ayarOku, type Hat, type KursAyar } from "../core/kurs.ts";

const ANAHTAR = "kurs:ayar";
const dinleyen = new Set<() => void>();
let bellek: KursAyar | null = null;

export async function kursAyarOku(): Promise<KursAyar> {
  if (bellek) return bellek;
  bellek = ayarOku(await getMeta<unknown>(ANAHTAR).catch(() => undefined));
  return bellek;
}
export async function kursAyarYaz(a: KursAyar): Promise<void> {
  const v = ayarOku(a);
  await setMeta(ANAHTAR, v);
  bellek = v;
  for (const f of dinleyen) f();
}
/** null: henüz okunmadı */
export function useKursAyar(): KursAyar | null {
  const [a, setA] = useState<KursAyar | null>(bellek);
  useEffect(() => {
    let canli = true;
    const oku = () => void kursAyarOku().then((x) => canli && setA(x), () => canli && setA(ayarOku(null)));
    oku();
    dinleyen.add(oku);
    return () => { canli = false; dinleyen.delete(oku); };
  }, []);
  return a;
}

const hatAnahtari = (t = new Date()) => `kurs-hat:${t.toLocaleDateString("sv-SE")}`;
export function hatSecimiOku(t = new Date()): Hat | null {
  try { const x = sessionStorage.getItem(hatAnahtari(t)); return x === "kurs" || x === "temel" ? x : null; } catch { return null; }
}
export function hatSecimiYaz(h: Hat, t = new Date()): void {
  try { sessionStorage.setItem(hatAnahtari(t), h); } catch { /* özel kipte yazılamazsa kural geçerli kalır */ }
  for (const f of dinleyen) f();
}
/** test: bellek kaydını unut */
export const kursBellekSifirla = () => { bellek = null; };
