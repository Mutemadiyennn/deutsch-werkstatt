/**
 * PM kararı (sıraya koy kabul taraması, md. c): yalnız noktalama ya da büyük/küçük harf farkıyla çoğaltılmış kabuller "accepted ≥ 3"
 * sayımını (D-064) şişirmesin. Karşılaştırma biçiminde (küçük harf, ümlaut ae/oe/ue/ss, noktalama ve fazla boşluk yok) aynı olan kabuller TEK sayılır.
 * Kapsam: üretim maddeleri (D-064); dikte ve boşluk (tek doğru cevap, kabuller yazım biçimi) sayılmaz.
 * Şimdilik uyarı: ham sayısı ≥ 3 ama tekil sayısı < 3 olan maddeler listelenir (sayı PM'e; hata yapılması PM kararıyla).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export const kabulNorm = (s: string) => s.toLocaleLowerCase("de").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[.,!?;:„“”"»«'’()…–—-]/g, " ").replace(/\s+/g, " ").trim();
export const tekilSay = (acc: string[]) => new Set(acc.map(kabulNorm).filter(Boolean)).size;

export interface Sisen { dosya: string; id: string; ham: number; tekil: number }
/** JSON ağacında `accepted` (metin dizisi) taşıyan her nesne; kimlik `id`'den, yoksa yoldan */
export function sisenKabuller(veri: unknown, dosya: string): Sisen[] {
  const out: Sisen[] = [];
  const gez = (x: unknown, yol: string) => {
    if (Array.isArray(x)) { x.forEach((y, i) => gez(y, `${yol}[${i}]`)); return; }
    if (!x || typeof x !== "object") return;
    const o = x as Record<string, unknown>;
    const acc = o.accepted;
    // tek doğru cevaplı görevler kapsam dışı: dikte ("Duyduğunu yaz"; kabuller yazım biçimleri) ve boşluk (tek sözcük)
    const dikte = /\.dikte\[\d+\]$/.test(yol) || (typeof o.audio_de === "string" && Array.isArray(acc) && acc.every((a) => typeof a === "string" && kabulNorm(a) === kabulNorm(o.audio_de as string)));
    const bosluk = typeof o.de === "string" && o.de.includes("___");
    if (!dikte && !bosluk && Array.isArray(acc) && acc.every((a) => typeof a === "string")) {
      const ham = acc.length, tekil = tekilSay(acc as string[]);
      if (ham >= 3 && tekil < 3) out.push({ dosya, id: typeof o.id === "string" ? o.id : yol, ham, tekil });
    }
    for (const [k, v] of Object.entries(o)) if (k !== "accepted") gez(v, `${yol}.${k}`);
  };
  gez(veri, "");
  return out;
}
export function kabulTekilDenetle(kok: string): { uyarilar: string[]; sisen: Sisen[] } {
  const sisen: Sisen[] = [];
  const dolas = (d: string) => {
    for (const ad of readdirSync(d)) {
      const p = join(d, ad);
      if (statSync(p).isDirectory()) { dolas(p); continue; }
      if (!ad.endsWith(".json")) continue;
      let v: unknown; try { v = JSON.parse(readFileSync(p, "utf8")); } catch { continue; }
      sisen.push(...sisenKabuller(v, relative(kok, p)));
    }
  };
  dolas(kok);
  const dosyalar = new Map<string, number>(); for (const s of sisen) dosyalar.set(s.dosya, (dosyalar.get(s.dosya) ?? 0) + 1);
  const uyarilar = sisen.length ? [`kabul tekilliği: ${sisen.length} maddede kabul listesi yalnız noktalama/harf büyüklüğü farkıyla ≥ 3 görünüyor, tekil sayısı < 3 (${[...dosyalar].map(([d, n]) => `${d} ${n}`).join(", ")}; ilk: ${sisen.slice(0, 8).map((s) => `${s.id} ${s.tekil}/${s.ham}`).join(", ")})`] : [];
  return { uyarilar, sisen };
}
