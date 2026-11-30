/**
 * inceleme #351 P1-2: bütün içerik tablolarında (dil noktası `gr:`/`dn:`, temel dersin tablosu) hiçbir Türkçe hücre Almanca sesle
 * okunmaz (dinleme düğmesi yok, `lang="de"` yok) ve açıkça Almanca hücre Türkçe sayılmaz.
 *
 * Bağımsız hakem (sınıflayıcının kurallarını kullanmaz): içeriğin geri kalanından (tablolar hariç) iki derlem kurulur: Almanca
 * alanlar (`de`, `accepted`, `*_de`) ve Türkçe alanlar (`tr`, `*_tr`). Hücrenin her sözcüğü yalnız bir derlemde geçiyorsa o dilin
 * oyudur; iki derlemde de geçen (ad, Sie, Café) ve hiçbirinde geçmeyen sözcük yansızdır. Kırmızı:
 *  - dinleme düğmesi olan hücrenin söylenecek metninde Türkçe oy > Almanca oy (Türkçe Almanca sesle okunur)
 *  - `tr` sayılan hücrede Almanca oy ≥ 2 ve Türkçe oy 0
 * Ek olarak Türkçeye özgü harf (ı ş ğ ç) taşıyan hiçbir sözcük dinleme düğmesinde değildir.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tabloDilleri, type HucreDili } from "./tablo.ts";

const KOK = join(import.meta.dirname, "../../../content/v2");
interface Tablo { yer: string; head: string[]; rows: string[][] }

function dosyalar(d: string): string[] {
  return readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? dosyalar(p) : p.endsWith(".json") ? [p] : []; });
}
const tablolar: Tablo[] = [];
const deD = new Map<string, number>(), trD = new Map<string, number>();
const sozler = (s: string) => s.toLocaleLowerCase("tr").split(/[^\p{L}']+/u).map((w) => w.replace(/'.*$/, "")).filter((w) => w.length > 1);
const ekle = (m: Map<string, number>, s: string) => { for (const w of sozler(s)) m.set(w, (m.get(w) ?? 0) + 1); };
function gez(x: unknown, yer: string, anahtar = "") {
  if (typeof x === "string") {
    if (/(^|_)de$|^accepted$/.test(anahtar)) ekle(deD, x);
    // Türkçe açıklamanın tırnak ve kalın içindeki Almanca örnekleri ('sein', „…“, **Sie**) Türkçe derleme girmez
    else if (/(^|_)tr$/.test(anahtar)) ekle(trD, x.replace(/\*\*[^*]*\*\*|'[^']*'|„[^“]*“|"[^"]*"|“[^”]*”|‚[^‘]*‘/g, " "));
    return;
  }
  if (Array.isArray(x)) { x.forEach((y) => gez(y, yer, anahtar)); return; }
  if (!x || typeof x !== "object") return;
  const o = x as Record<string, unknown>;
  const id = typeof o.id === "string" ? o.id : yer;
  for (const [k, v] of Object.entries(o)) {
    const t = v as { head?: unknown; rows?: unknown } | null;
    if (t && typeof t === "object" && Array.isArray(t.head) && Array.isArray(t.rows)) { tablolar.push({ yer: `${id}.${k}`, head: t.head as string[], rows: t.rows as string[][] }); continue; }
    gez(v, id, k);
  }
}
for (const f of dosyalar(KOK)) { try { gez(JSON.parse(readFileSync(f, "utf8")), f.slice(KOK.length + 1)); } catch { /* JSON olmayan */ } }

/** hakemin elle bakılmış yanılgıları: Türkçe açıklamada tırnaksız geçen Almanca sözcük (hücre Almanca, düğme doğru) */
const HAKEM_YANILGISI = new Set(["starb"]);
function hakem(s: string): { de: number; tr: number } {
  let de = 0, tr = 0;
  // sözcük bir derlemde ötekinin en az 4 katı sık geçiyorsa o dilin oyudur; Türkçe oyu için en az 2 geçiş (tek geçiş gürültü olabilir)
  for (const w of sozler(s)) { const a = deD.get(w) ?? 0, b = trD.get(w) ?? 0; if (HAKEM_YANILGISI.has(w)) de++; else if (a > 0 && a >= 4 * b) de++; else if (b >= 2 && b >= 4 * a) tr++; }
  return { de, tr };
}

describe("tablo hücresinin dili içerikten (inceleme #351 P1-2)", () => {
  const sonuc = tablolar.map((t) => ({ t, d: tabloDilleri(t.head, t.rows) }));
  it("içerikte tablo var", () => { expect(tablolar.length).toBeGreaterThan(150); });

  it("Türkçe hücre Almanca sesle okunmaz; Almanca hücre Türkçe sayılmaz (bağımsız derlem hakemi)", () => {
    const kirmizi: string[] = [];
    let ses = 0, tr = 0, bos = 0, hucre = 0;
    for (const { t, d } of sonuc) d.forEach((r, i) => r.forEach((c: HucreDili, j) => {
      const m = t.rows[i]![j] ?? "";
      if (!m.trim()) return;
      hucre++;
      if (c.ses) { ses++; const h = hakem(c.soz); if (h.tr > h.de) kirmizi.push(`${t.yer} [${t.head[j]}] düğme ama Türkçe: "${c.soz}" (${h.de}/${h.tr})`); }
      if (c.ses && /[ıışğçİŞĞÇ]/.test(c.soz)) kirmizi.push(`${t.yer} [${t.head[j]}] düğmede Türkçe harf: "${c.soz}"`);
      if (c.dil === "tr") { tr++; const h = hakem(m); if (h.de >= 2 && h.tr === 0) kirmizi.push(`${t.yer} [${t.head[j]}] Türkçe sayıldı ama Almanca: "${m}" (${h.de}/${h.tr})`); }
      if (!c.dil) bos++;
    }));
    // sınıflama dökümü (elle bakış için): TABLO_DOKUM=/tmp/d.tsv
    if (process.env.TABLO_DOKUM) writeFileSync(process.env.TABLO_DOKUM, sonuc.flatMap(({ t, d }) => d.flatMap((r, i) => r.map((c, j) => `${c.ses ? "SES" : c.dil ?? "---"}\t${t.yer}\t[${t.head[j]}]\t${t.rows[i]![j]}${c.ek ? `\t→ ${c.soz} + ${c.ek}` : ""}`))).join("\n"));
    console.log(`tablo ${tablolar.length}, hücre ${hucre}: dinleme düğmesi ${ses}, Türkçe ${tr}, belirsiz (düğmesiz, lang yok) ${bos}; kırmızı ${kirmizi.length}`);
    if (kirmizi.length) console.log(kirmizi.join("\n"));
    expect(kirmizi).toEqual([]);
  });

  it("inceleme örnekleri: gr:a1-01:t1 'resmi/samimi/telefonda' ve 'saat', 'günler', 'tercih' düğme değil", () => {
    const bul = (id: string) => sonuc.find((x) => x.t.yer.startsWith(`${id}.`))!;
    const t1 = bul("gr:a1-01:t1");
    expect(t1.d.map((r) => r[0]!.ses)).toEqual([false, false, false]);
    expect(t1.d.map((r) => r[0]!.dil)).toEqual(["tr", "tr", "tr"]);
    expect(t1.d.every((r) => r[1]!.ses && r[2]!.ses)).toBe(true);
    const yasak = new Set(["saat", "günler", "tercih", "resmi", "samimi", "telefonda"]);
    for (const { t, d } of sonuc) d.forEach((r) => r.forEach((c, j) => { if (c.ses && yasak.has(c.soz.trim())) throw new Error(`${t.yer} [${t.head[j]}] "${c.soz}" düğme`); }));
  });

  it("parantez içi Türkçe söylenmez: 'groß (büyük)' → düğme 'groß', ek '(büyük)'", () => {
    const d = tabloDilleri(["sıfat"], [["groß (büyük)"], ["hell (aydınlık)"], ["neu (yeni)"]]);
    expect(d[0]![0]).toMatchObject({ dil: "de", ses: true, soz: "groß", ek: "(büyük)" });
    expect(d[1]![0]).toMatchObject({ dil: "de", ses: true, soz: "hell" });
    const e = tabloDilleri(["bir …", "Almanca"], [["Äpfel (ein yok)", "zwei (zwo)"], ["ein Apfel", "drei"]]);
    expect(e[0]![0]).toMatchObject({ ses: true, soz: "Äpfel", ek: "(ein yok)" });
    expect(e[0]![1]).toMatchObject({ ses: true, soz: "zwei (zwo)" });
  });

  it("formül hücresi söylenmez; sayılar düğme değil", () => {
    const d = tabloDilleri(["kalıp", "sayı"], [["weil + özne + …", "13"], ["ge-…-t", "20"]]);
    expect(d.flat().some((c) => c.ses)).toBe(false);
  });

  it("çoğu Almanca hücre yine dinlenir (sezgi her şeyi susturmaz)", () => {
    let de = 0, ses = 0;
    for (const { t, d } of sonuc) d.forEach((r, i) => r.forEach((c, j) => { const h = hakem(t.rows[i]![j] ?? ""); if (h.de >= 2 && h.tr === 0) { de++; if (c.ses) ses++; } }));
    console.log(`açıkça Almanca hücre ${de}, dinlenen ${ses}`);
    expect(ses / de).toBeGreaterThan(0.9);
  });
});
