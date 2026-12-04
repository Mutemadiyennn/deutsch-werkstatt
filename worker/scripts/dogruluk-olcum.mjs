#!/usr/bin/env node
/**
 * PM-208 Kod-1 kabul 4–6: yapay zekâ eşdeğerlik denetiminin (equiv_check) doğruluk ve süre ölçümü.
 * Veri: worker/scripts/dogruluk-veri.json — doğrusu önceden yazılmış 200 öğrenci cevabı (100 doğru başka kuruluş,
 * 100 Türkçe konuşana özgü hata: fiil sonda, artikel/hâl, sein/haben, olumsuzluk).
 *
 * İki kip (anahtar hiçbir zaman günlüğe ya da dosyaya yazılmaz):
 *   node worker/scripts/dogruluk-olcum.mjs --adres <worker-kök-adresi>      # canlı Worker; DW_ID_TOKEN ortam değişkeni (izinli hesabın Firebase kimlik jetonu)
 *   node worker/scripts/dogruluk-olcum.mjs --yerel   # Worker kodu (esbuild paketi) bu süreçte; GEMINI_KEY ortam değişkeni (yalnız CI gizlisinden)
 * Seçenekler: --aralik <ms> (istekler arası, varsayılan 4500: ücretsiz katman dakikada ~15 istek) · --sinir <n> (ilk n madde)
 *
 * Rapor (stdout; GITHUB_STEP_SUMMARY tanımlıysa oraya da): doğruya "yanlış" oranı, yanlışa "doğru" oranı, hata türüne göre
 * döküm, p50/p95 süre, kabul 6'nın iki zorunlu cevabı. Çıkış: 0 = iki oran ≤ %5, p95 ≤ 8 sn ve zorunlular doğru · 1 = eşik tutmadı ·
 * 2 = kullanım/erişim hatası. Cevaplanamayan istek (zaman aşımı, kota) ayrı sayılır, orana girmez; %5'i geçerse çıkış 1.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const KOK = dirname(fileURLToPath(import.meta.url));
const arg = (ad) => { const i = process.argv.indexOf(ad); return i >= 0 ? process.argv[i + 1] : undefined; };
const adres = arg("--adres"), yerel = process.argv.includes("--yerel");
const aralik = Number(arg("--aralik") ?? 4500), sinir = Number(arg("--sinir") ?? Infinity);
const yaz = (s) => { console.log(s); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, s + "\n"); };
const cik = (kod, msj) => { console.error(msj); process.exit(kod); };

if (!adres === !yerel) cik(2, "kullanım: --adres <worker-adresi> (DW_ID_TOKEN ile) ya da --yerel (GEMINI_KEY ile)");
const veri = JSON.parse(readFileSync(join(KOK, "dogruluk-veri.json"), "utf8")).maddeler.slice(0, sinir);

/** tek soru → { ok, ms, model } ya da { hata } */
let sor;
if (adres) {
  const jeton = process.env.DW_ID_TOKEN;
  if (!jeton) cik(2, "DW_ID_TOKEN tanımlı değil");
  const uc = adres.replace(/\/$/, "") + "/v1/ai/run";
  sor = async (vars) => {
    const t0 = Date.now();
    const r = await fetch(uc, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${jeton}` }, body: JSON.stringify({ task: "equiv_check", vars }), signal: AbortSignal.timeout(30_000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { hata: j?.error?.code || `HTTP ${r.status}`, ms: Date.now() - t0 };
    return { ok: !!j.output?.ok, ms: Date.now() - t0, model: j.model };
  };
} else {
  if (!process.env.GEMINI_KEY) cik(2, "GEMINI_KEY tanımlı değil");
  // Worker kodu TypeScript + JSON içe aktarımı: esbuild ile tek dosyaya paketlenir (geçici klasör), sonra yüklenir
  const { build } = await import("esbuild");
  const { mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const cikti = join(mkdtempSync(join(tmpdir(), "dw-olcum-")), "tasks.mjs");
  await build({ entryPoints: [join(KOK, "../src/ai/tasks.ts")], bundle: true, platform: "node", format: "esm", outfile: cikti, logLevel: "error" });
  const { runTask } = await import(cikti);
  const env = { AI_PROVIDER: "gemini", GEMINI_KEY: process.env.GEMINI_KEY, ...(process.env.GEMINI_MODELS ? { GEMINI_MODELS: process.env.GEMINI_MODELS } : {}) };
  sor = async (vars) => {
    const t0 = Date.now();
    try { const r = await runTask(env, "equiv_check", vars); return { ok: !!r.output.ok, ms: Date.now() - t0, model: r.model }; }
    catch (e) { return { hata: e?.code || e?.message || "hata", ms: Date.now() - t0 }; }
  };
}

const sonuc = [];
for (const [i, m] of veri.entries()) {
  if (i) await new Promise((r) => setTimeout(r, aralik));
  let s;
  try { s = await sor({ prompt_tr: m.prompt_tr, expected: m.expected, answer: m.answer }); } catch (e) { s = { hata: e?.name === "TimeoutError" ? "timeout" : "ag", ms: 30_000 }; }
  // ilk 3 madde de erişilemiyorsa (yapılandırma yok, anahtar reddedildi) boşuna sürdürme
  if (i === 2 && sonuc.length === 2 && [...sonuc, s].every((x) => x.hata)) cik(2, `ilk üç istek de cevapsız: ${s.hata}`);
  sonuc.push({ ...m, ...s });
  process.stderr.write(`${i + 1}/${veri.length}\r`);
}

const cevapli = sonuc.filter((x) => !x.hata), cevapsiz = sonuc.length - cevapli.length;
const dogrular = cevapli.filter((x) => x.dogru), yanlislar = cevapli.filter((x) => !x.dogru);
const dogruyaYanlis = dogrular.filter((x) => !x.ok), yanlisaDogru = yanlislar.filter((x) => x.ok);
const oran = (a, b) => (b ? (100 * a.length) / b.length : 0);
const yuzde = (n) => `%${n.toFixed(1)}`;
const ms = cevapli.map((x) => x.ms).sort((a, b) => a - b);
const yuzdelik = (p) => (ms.length ? ms[Math.min(ms.length - 1, Math.ceil((p / 100) * ms.length) - 1)] : 0);
const zorunlu = sonuc.filter((x) => x.zorunlu);
const zorunluTamam = zorunlu.every((x) => x.ok === true);
const r1 = oran(dogruyaYanlis, dogrular), r2 = oran(yanlisaDogru, yanlislar), p95 = yuzdelik(95);
const gecti = r1 <= 5 && r2 <= 5 && p95 <= 8000 && zorunluTamam && cevapsiz <= sonuc.length * 0.05;
const temiz = (v) => String(v ?? "—").replace(/[|\n]/g, " ").slice(0, 120);

yaz("### Yapay zekâ doğruluk ölçümü (equiv_check)");
yaz(`- kip: ${adres ? "canlı Worker" : "yerel (Gemini)"} · madde: ${sonuc.length} · cevapsız: ${cevapsiz} · model: \`${temiz([...new Set(cevapli.map((x) => x.model))].join(", "))}\``);
yaz(`- doğruya "yanlış": **${yuzde(r1)}** (${dogruyaYanlis.length}/${dogrular.length}) · yanlışa "doğru": **${yuzde(r2)}** (${yanlisaDogru.length}/${yanlislar.length}) · eşik ikisi de ≤ %5`);
yaz(`- süre: p50 ${yuzdelik(50)} ms · p95 **${p95} ms** (eşik 8000) · zorunlu iki cevap: ${zorunlu.map((x) => `„${temiz(x.answer)}“ ${x.ok ? "✅" : "❌"}`).join(" · ")}`);
yaz(`- sonuç: ${gecti ? "✅ geçti" : "❌ kaldı"}`);
yaz("\n| hata türü | yakalanan / toplam |\n|---|---|");
for (const t of ["fiil_sonda", "artikel_hal", "sein_haben", "olumsuzluk"]) { const g = yanlislar.filter((x) => x.tur === t); yaz(`| ${t} | ${g.filter((x) => !x.ok).length}/${g.length} |`); }
if (dogruyaYanlis.length || yanlisaDogru.length) {
  yaz("\n| madde | beklenen | cevap | doğrusu | yapay zekâ |\n|---|---|---|---|---|");
  for (const x of [...dogruyaYanlis, ...yanlisaDogru]) yaz(`| ${x.id} | ${temiz(x.expected[0])} | ${temiz(x.answer)} | ${x.dogru ? "doğru" : "yanlış"} | ${x.ok ? "doğru" : "yanlış"} |`);
}
if (cevapsiz) yaz(`\nCevapsız: ${[...new Set(sonuc.filter((x) => x.hata).map((x) => temiz(x.hata)))].join(", ")}`);
process.exit(gecti ? 0 : 1);
