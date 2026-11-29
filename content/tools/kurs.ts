/**
 * Kurs kipi (K-02, PM-144 md. 2, PM-145 md. 2): A2 kurs izlencesinden (`curriculum/a2-kurs.json`) uygulamanın seçtirebileceği
 * üniteler. Bir ünite yalnız bütün günlerinin dosyası paketteyse girer (yarım ünite seçtirilmez; e2e fikstür günü üniteyi açmaz).
 */
import { existsSync, readFileSync } from "node:fs";

export interface KursUnite { unite: number; hafta: number; ilk: number; son: number; konu_tr: string }

export function kursUniteleriKur(izlence: unknown, gunler: ReadonlySet<number>): KursUnite[] {
  const u = (izlence as { uniteler?: unknown })?.uniteler;
  if (!Array.isArray(u)) return [];
  const out: KursUnite[] = [];
  for (const x of u as { unite?: unknown; hafta?: unknown; gunler?: unknown; konu_tr?: unknown }[]) {
    const g = x.gunler;
    if (!Number.isInteger(x.unite) || !Number.isInteger(x.hafta) || typeof x.konu_tr !== "string" || !Array.isArray(g) || g.length !== 2) continue;
    const [ilk, son] = g as number[];
    if (!Number.isInteger(ilk) || !Number.isInteger(son) || son < ilk) continue;
    let tam = true;
    for (let d = ilk!; d <= son!; d++) if (!gunler.has(d)) { tam = false; break; }
    if (tam) out.push({ unite: x.unite as number, hafta: x.hafta as number, ilk: ilk!, son: son!, konu_tr: x.konu_tr });
  }
  return out.sort((a, b) => a.unite - b.unite);
}

export function kursUniteleri(yol: string, gunler: ReadonlySet<number>): KursUnite[] {
  if (!existsSync(yol)) return [];
  return kursUniteleriKur(JSON.parse(readFileSync(yol, "utf8")), gunler);
}
