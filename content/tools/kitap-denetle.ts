/**
 * Kitap paketi denetiminin dosya tarafı (K-3): paketi, rafın dosya listesini, beklenen maddeleri, yasak sözcükleri ve ünite
 * cümlelerini diskten okur, saf `paketDenetle`'ye verir. Komut satırı: kitap-denetle-kos.ts.
 * Varsayılanlar (rafın köküne göre; `<sv>` paketin `seviye` alanı küçük harfle: a1 ya da a2): `<sv>/sicil/beklenen-uNN.json`,
 * `<sv>/sicil/cumleler-uNN.json`; yasak listesi `belge/yasak.txt` (tek dosya), yoksa eski yol `<sv>/sicil/yasak.txt`.
 * Hiçbiri yoksa o denetim atlanır ve çıktıda "atlandı" satırı olur (sessiz geçmez).
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { paketDenetle, type KitapBeklenen, type KitapBulgu, type KitapCumle } from "../../packages/shared/src/index.ts";

/** Rafın bütün dosyaları (köke göre, `/` ayraçlı); `.git` ve `node_modules` atlanır */
export function rafDosyalari(kok: string): string[] {
  const out: string[] = [];
  const gez = (d: string) => {
    for (const ad of readdirSync(d)) {
      if (ad === ".git" || ad === "node_modules") continue;
      const y = join(d, ad);
      if (statSync(y).isDirectory()) gez(y); else out.push(relative(kok, y).split(sep).join("/"));
    }
  };
  gez(kok);
  return out;
}
/** Yasak listesi: satır başına bir sözcük; boş satır ve `#` yorum atlanır */
export const yasakOku = (metin: string) => metin.split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith("#"));
/** Cümle dosyası: JSON dizi (`"…"` ya da `{de, tr}`) ya da metin (satır başına `de<TAB>tr`) */
export function cumleOku(metin: string, json: boolean): KitapCumle[] {
  if (json) return JSON.parse(metin) as KitapCumle[];
  return metin.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).map((s) => {
    const [de = "", tr] = s.split("\t");
    return tr?.trim() ? { de: de.trim(), tr: tr.trim() } : de.trim();
  });
}

export interface KitapKosu { kod: 0 | 1 | 2; satirlar: string[]; bulgular: KitapBulgu[] }
export interface KitapKosSecenek { paket: string; raf: string; beklenen?: string; yasak?: string; cumleler?: string }

export function kitapDenetleKos(o: KitapKosSecenek): KitapKosu {
  const satirlar: string[] = [];
  const hata = (s: string): KitapKosu => ({ kod: 2, satirlar: [`HATA: ${s}`], bulgular: [] });
  if (!existsSync(o.paket)) return hata(`paket yok: ${o.paket}`);
  if (!existsSync(o.raf) || !statSync(o.raf).isDirectory()) return hata(`raf kökü yok: ${o.raf}`);
  let paket: unknown;
  try { paket = JSON.parse(readFileSync(o.paket, "utf8")); } catch (e) { return hata(`paket okunamadı: ${(e as Error).message}`); }
  const p = paket as { seviye?: unknown; unite?: unknown };
  const sv = typeof p.seviye === "string" ? p.seviye.toLowerCase() : "a2";
  const nn = String(typeof p.unite === "number" ? p.unite : 0).padStart(2, "0");
  const yolBul = (verilen: string | undefined, varsayilan: string | string[], ad: string) => {
    if (verilen) { if (!existsSync(verilen)) throw new Error(`${ad} yok: ${verilen}`); return verilen; }
    const adaylar = Array.isArray(varsayilan) ? varsayilan : [varsayilan];
    for (const a of adaylar) { const v = join(o.raf, a); if (existsSync(v)) return v; }
    satirlar.push(`atlandı: ${ad} (${adaylar.join(", ")} yok)`);
    return undefined;
  };
  let beklenen: KitapBeklenen | undefined, yasak: string[] | undefined, cumleler: KitapCumle[] | undefined;
  try {
    const b = yolBul(o.beklenen, `${sv}/sicil/beklenen-u${nn}.json`, "beklenen");
    if (b) beklenen = JSON.parse(readFileSync(b, "utf8")) as KitapBeklenen;
    if (beklenen && !Array.isArray(beklenen.maddeler)) return hata(`beklenen dosyasında maddeler[] yok: ${b}`);
    const y = yolBul(o.yasak, ["belge/yasak.txt", `${sv}/sicil/yasak.txt`], "yasak sözcük listesi");
    if (y) yasak = yasakOku(readFileSync(y, "utf8"));
    const c = yolBul(o.cumleler, `${sv}/sicil/cumleler-u${nn}.json`, "cümle listesi");
    if (c) cumleler = cumleOku(readFileSync(c, "utf8"), c.endsWith(".json"));
  } catch (e) { return hata((e as Error).message); }
  const bulgular = paketDenetle(paket, { dosyalar: rafDosyalari(o.raf), ...(beklenen ? { beklenen } : {}), ...(yasak ? { yasak } : {}), ...(cumleler ? { cumleler } : {}) });
  for (const b of bulgular) satirlar.push(`kural ${b.kural}${b.adim ? ` [${b.adim}]` : ""}: ${b.ileti}`);
  satirlar.push(bulgular.length ? `KALDI: ${bulgular.length} bulgu` : "GEÇTİ: 0 bulgu");
  return { kod: bulgular.length ? 1 : 0, satirlar, bulgular };
}
