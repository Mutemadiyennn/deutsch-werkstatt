/**
 * PM kararı (sıraya koy kabul taraması, md. c): yalnız yazım farkıyla çoğaltılmış kabuller "accepted ≥ 3" sayımını (D-064) şişirmesin.
 * "Tekil" = değerlendiricinin ayırt ettiği: karşılaştırma değerlendiricinin kendi `norm()`'uyla (web/src/core/grading.ts; harf büyüklüğü,
 * noktalama, ümlaut ae/oe/ue, ß/ss, kesme işareti, 1–99 rakam = sözcük). Kopya yok, içe aktarılır (inceleme #337 P1-2).
 * Kapsam (inceleme #337 P1-1): yalnız D-064 üretim maddeleri — tr_de, transform, guided_response, listen_and_respond (dikte değil),
 * senaryo `build` maddeleri, halka `gorev_cumleleri`. Rol oyunu seçenekleri, form alanları, sıraya koy, boşluk ve dikte sayılmaz.
 * Şimdilik uyarı: ham sayısı ≥ 3 ama tekil sayısı < 3 olan maddeler (hata yapılması PM kararıyla).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { norm } from "../../web/src/core/grading.ts";

export const kabulNorm = norm;
export const tekilSay = (acc: string[]) => new Set(acc.map(norm).filter(Boolean)).size;

const URETIM = new Set(["tr_de", "transform", "guided_response", "listen_and_respond"]);
export interface Sisen { dosya: string; id: string; ham: number; tekil: number }
/** D-064 kapsamındaki üretim maddesi mi (`yol`: JSON içindeki konum) */
function uretimMi(o: Record<string, unknown>, yol: string, acc: string[]): boolean {
  if (typeof o.k === "string") {
    if (!URETIM.has(o.k)) return false;
    // dikte ("Duyduğunu yaz"): kabuller duyulanın yazım biçimleri; tek doğru cevap
    if (o.k === "listen_and_respond" && typeof o.audio_de === "string" && acc.every((a) => norm(a) === norm(o.audio_de as string))) return false;
    return true;
  }
  return /\.gorev_cumleleri\[\d+\]$/.test(yol) || /\.build\[\d+\]$/.test(yol);
}
/** JSON ağacında D-064 kapsamındaki maddeler; kimlik `id`'den, yoksa yoldan */
export function sisenKabuller(veri: unknown, dosya: string): Sisen[] {
  const out: Sisen[] = [];
  const gez = (x: unknown, yol: string) => {
    if (Array.isArray(x)) { x.forEach((y, i) => gez(y, `${yol}[${i}]`)); return; }
    if (!x || typeof x !== "object") return;
    const o = x as Record<string, unknown>;
    const acc = o.accepted;
    if (Array.isArray(acc) && acc.every((a) => typeof a === "string") && uretimMi(o, yol, acc as string[])) {
      const ham = acc.length, tekil = tekilSay(acc as string[]);
      if (ham >= 3 && tekil < 3) out.push({ dosya, id: typeof o.id === "string" ? o.id : yol, ham, tekil });
    }
    for (const [k, v] of Object.entries(o)) if (k !== "accepted") gez(v, `${yol}.${k}`);
  };
  gez(veri, "");
  return out;
}
/** `tam`: her madde ayrı satır (içerik hattı için; `--strict`) */
export function kabulTekilDenetle(kok: string, tam = false): { uyarilar: string[]; sisen: Sisen[] } {
  const sisen: Sisen[] = [];
  const dolas = (d: string) => {
    for (const ad of readdirSync(d).sort()) {
      const p = join(d, ad);
      if (statSync(p).isDirectory()) { dolas(p); continue; }
      if (!ad.endsWith(".json")) continue;
      let v: unknown; try { v = JSON.parse(readFileSync(p, "utf8")); } catch { continue; }
      sisen.push(...sisenKabuller(v, relative(kok, p)));
    }
  };
  dolas(kok);
  if (!sisen.length) return { uyarilar: [], sisen };
  const dosyalar = new Map<string, number>(); for (const s of sisen) dosyalar.set(s.dosya, (dosyalar.get(s.dosya) ?? 0) + 1);
  const ozet = `kabul tekilliği (D-064): ${sisen.length} üretim maddesinde kabul listesi yalnız yazım farkıyla ≥ 3 görünüyor, değerlendiricinin ayırt ettiği sayı < 3 (${[...dosyalar].map(([d, n]) => `${d} ${n}`).join(", ")})`;
  return { uyarilar: tam ? [ozet, ...sisen.map((s) => `kabul tekilliği: ${s.dosya} ${s.id} ${s.tekil}/${s.ham}`)] : [ozet], sisen };
}
