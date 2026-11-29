/**
 * Yapboz taşının altındaki Türkçe ipucu (K10): kartsız çerçeve sözcükleri (als, denn, sie…). Eş yazılışlı sözcüğün bütün
 * anlamları içerikteki sırayla birleşir ("olarak / -dığında"); eskiden son anlam öncekini eziyordu (D-2b P1-2).
 */
import type { Lexeme } from "@dw/shared";

/** "veya, ya da, değil mi" → "veya"; parantezli açıklama atılır */
export const ilkAnlam = (tr: string) => tr.split(/[,;/]|\s\(/)[0]!.trim() || tr.trim();

/** küçük harfli yazılış → ipucu (her anlamın ilk karşılığı, " / " ile) */
export function cerceveIpuclari(lexemes: readonly Lexeme[]): Map<string, string> {
  const m = new Map<string, string[]>();
  for (const l of lexemes) if (l.card === false) { const k = l.de.toLowerCase(), a = ilkAnlam(l.tr); const v = m.get(k) ?? m.set(k, []).get(k)!; if (!v.includes(a)) v.push(a); }
  return new Map([...m].map(([k, v]) => [k, v.join(" / ")]));
}
