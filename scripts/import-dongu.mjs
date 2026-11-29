#!/usr/bin/env node
/**
 * Döngüsel içe aktarma denetimi (KAPI toplu t sonrası kalıcı koruma). Bağımlılık kurmadan çalışır.
 * web/src, worker/src, packages/shared/src altındaki .ts/.tsx dosyalarının DEĞER içe aktarmalarını (`import ... from`,
 * `export ... from`, yan etkili `import "x"`) okur; `import type` / `export type` ve dinamik `import()` sayılmaz
 * (tip içe aktarması derlemede silinir; dinamik içe aktarma modül başlatma sırasını kurmaz). `@dw/shared` packages/shared/src/index.ts'ye çözülür.
 * Döngü (güçlü bağlı bileşen) bulursa izinli listeyle (scripts/import-dongu-izinli.json) karşılaştırır:
 * listede olmayan döngü → kırmızı (çıkış 1). Listede olup artık olmayan döngü → uyarı (listeden çıkarın: sayı yalnız düşer).
 *   node scripts/import-dongu.mjs [kök]
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, relative, resolve } from "node:path";

const KOK = resolve(process.argv[2] ?? join(dirname(new URL(import.meta.url).pathname), ".."));
const DIZINLER = ["web/src", "worker/src", "packages/shared/src"];
const IZINLI = join(KOK, "scripts/import-dongu-izinli.json");
const TAKMA = { "@dw/shared": "packages/shared/src/index.ts" };

const dosyalar = [];
const gez = (d) => { for (const a of readdirSync(d)) { const p = join(d, a); const s = statSync(p);
  if (s.isDirectory()) { if (a !== "node_modules" && a !== "dist") gez(p); }
  else if (/\.(ts|tsx)$/.test(a) && !/\.(test|spec)\.tsx?$/.test(a) && !a.endsWith(".d.ts")) dosyalar.push(p); } };
for (const d of DIZINLER) if (existsSync(join(KOK, d))) gez(join(KOK, d));

const coz = (kimden, hedef) => {
  if (TAKMA[hedef]) return join(KOK, TAKMA[hedef]);
  if (!hedef.startsWith(".")) return undefined;   // paket: grafiğin dışında
  const t = resolve(dirname(kimden), hedef);
  for (const a of [t, t + ".ts", t + ".tsx", join(t, "index.ts"), join(t, "index.tsx"), t.replace(/\.js$/, ".ts")]) if (existsSync(a) && statSync(a).isFile()) return a;
  return undefined;
};
// yorumları sil (dize içindeki // yaklaşık; içe aktarma satırları için yeterli)
const yorumsuz = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const RE = /(?:^|[;\n])\s*(import|export)\s+(type\s+)?([^;'"`]*?)\s*from\s*["']([^"']+)["']|(?:^|[;\n])\s*import\s*["']([^"']+)["']/g;

const kenar = new Map();
for (const f of dosyalar) {
  const s = yorumsuz(readFileSync(f, "utf8")); const out = new Set();
  for (const m of s.matchAll(RE)) {
    const hedef = m[4] ?? m[5]; if (m[2]) continue;               // import type / export type
    const bag = m[3] ?? "";
    // `import { type A, type B } from` ya da yalnız tip adları: değer yoksa sayılmaz
    const ic = bag.match(/^\{([\s\S]*)\}$/);
    if (ic && ic[1].split(",").map((x) => x.trim()).filter(Boolean).every((x) => x.startsWith("type "))) continue;
    const r = coz(f, hedef); if (r) out.add(r);
  }
  kenar.set(f, [...out]);
}

// Tarjan: güçlü bağlı bileşenler
let sayac = 0; const idx = new Map(), low = new Map(), yigin = [], yiginda = new Set(), bilesen = [];
const bag = (v) => {
  idx.set(v, sayac); low.set(v, sayac); sayac++; yigin.push(v); yiginda.add(v);
  for (const w of kenar.get(v) ?? []) {
    if (!idx.has(w)) { bag(w); low.set(v, Math.min(low.get(v), low.get(w))); }
    else if (yiginda.has(w)) low.set(v, Math.min(low.get(v), idx.get(w)));
  }
  if (low.get(v) === idx.get(v)) { const c = []; let w; do { w = yigin.pop(); yiginda.delete(w); c.push(w); } while (w !== v); if (c.length > 1 || (kenar.get(v) ?? []).includes(v)) bilesen.push(c); }
};
for (const v of kenar.keys()) if (!idx.has(v)) bag(v);

const goreli = (p) => relative(KOK, p).split("\\").join("/");
const anahtar = (c) => c.map(goreli).sort().join(" ↔ ");
const bulunan = bilesen.map(anahtar).sort();
const izinli = existsSync(IZINLI) ? JSON.parse(readFileSync(IZINLI, "utf8")).donguler ?? [] : [];
const yeni = bulunan.filter((b) => !izinli.includes(b));
const giden = izinli.filter((b) => !bulunan.includes(b));

console.log(`içe aktarma döngüsü: ${dosyalar.length} dosya, ${bulunan.length} döngü (izinli ${izinli.length})`);
for (const b of giden) console.log(`  uyarı: izinli listedeki döngü artık yok, listeden çıkarın: ${b}`);
for (const b of yeni) {
  console.log(`  YENİ DÖNGÜ: ${b}`);
  // döngüyü kuran kenarları göster
  const uye = new Set(bilesen.find((c) => anahtar(c) === b));
  for (const v of uye) for (const w of kenar.get(v) ?? []) if (uye.has(w)) console.log(`    ${goreli(v)} → ${goreli(w)}`);
}
if (yeni.length) { console.log("::error::yeni döngüsel içe aktarma (modül başlatma sırası / TDZ riski); döngüyü kırın ya da gerekçeyle scripts/import-dongu-izinli.json'a ekleyin"); process.exit(1); }
