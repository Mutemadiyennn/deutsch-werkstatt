#!/usr/bin/env node
/**
 * K-6b geri bildirim doğruluk ölçümü (40 cümle, `kume.json`). Her cümle sunucuya tek başına `feedback_tr` olarak gider
 * (öğrencinin adı yok; kafe sahnesi). Ölçülen:
 *   - yanlış düzeltme: doğru ya da farklı ama doğru cümleye düzeltme önerildi (said ≠ better). Hedef 0; değilse geri bildirim
 *     "şöyle de denir"e iner.
 *   - kaçan hata: hatalı cümlede hiç düzeltme yok.
 * Kullanım (anahtar depoda yok; kimlik belirteci ortamdan):
 *   DW_API=https://… DW_TOKEN=<Firebase kimlik belirteci> node scripts/geri_bildirim/olc.mjs [--cikti sonuc.json]
 *   node scripts/geri_bildirim/olc.mjs --kuru     # sunucusuz: sayımın kendisini sahte yanıtlarla sınar
 */
import { readFileSync, writeFileSync } from "node:fs";

const kume = JSON.parse(readFileSync(new URL("./kume.json", import.meta.url), "utf8"));
const arg = (ad) => { const i = process.argv.indexOf(ad); return i > 0 ? process.argv[i + 1] : undefined; };
const norm = (s) => s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();

/** Bir cümlenin sonucu: gerçek düzeltme var mı (said ile better aynıysa düzeltme sayılmaz) */
export const duzeltmeVar = (o) => (o?.fixes ?? []).some((f) => norm(f.better ?? "") && norm(f.better) !== norm(f.said ?? ""));
export function puanla(sonuclar) {
  const say = { dogru: 0, farkli: 0, hata: 0, yanlis_duzeltme: 0, kacan: 0, hatasiz_cevap: 0 };
  const ayrinti = [];
  for (const { c, o, hata } of sonuclar) {
    if (hata) { say.hatasiz_cevap++; ayrinti.push({ no: c.no, tur: c.tur, sonuc: `istek hatası: ${hata}` }); continue; }
    say[c.tur]++;
    const d = duzeltmeVar(o);
    if (c.tur !== "hata" && d) { say.yanlis_duzeltme++; ayrinti.push({ no: c.no, tur: c.tur, sonuc: "yanlış düzeltme", fixes: o.fixes }); }
    if (c.tur === "hata" && !d) { say.kacan++; ayrinti.push({ no: c.no, tur: c.tur, sonuc: "kaçan hata", beklenen: c.beklenen }); }
  }
  const dogruTop = say.dogru + say.farkli;
  return { say, oran: { yanlis_duzeltme: dogruTop ? say.yanlis_duzeltme / dogruTop : 0, kacan: say.hata ? say.kacan / say.hata : 0 },
    karar: say.yanlis_duzeltme === 0 ? "geri bildirim düzeltme olarak kalır" : "geri bildirim \"şöyle de denir\"e iner", ayrinti };
}

async function sor(c) {
  const vars = { scene_tr: kume.sahne_tr, goals: kume.hedefler.map((de, i) => ({ id: `h${i + 1}`, de })), transcript: [{ r: "learner", de: c.de }] };
  if (process.argv.includes("--kuru")) {
    // sahte sunucu: hatalı cümleye beklenen düzeltmeyi, 31. cümleye bilerek yanlış düzeltme, 30. cümleye hiçbir şey döndürür
    const fixes = c.tur === "hata" && c.no !== 30 ? [{ said: c.de, better: c.beklenen, why_tr: "." }] : c.no === 31 ? [{ said: c.de, better: "Ich hätte gern einen Kaffee.", why_tr: "." }] : c.no === 2 ? [{ said: c.de, better: c.de, why_tr: "." }] : [];
    return { fixes };
  }
  const r = await fetch(`${process.env.DW_API.replace(/\/$/, "")}/v1/ai/run`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.DW_TOKEN}` }, body: JSON.stringify({ task: "feedback_tr", vars }) });
  const b = await r.json().catch(() => null);
  if (!r.ok || !b?.output) throw new Error(b?.error?.code ?? `durum ${r.status}`);
  return b.output;
}

if (!process.argv.includes("--kuru") && (!process.env.DW_API || !process.env.DW_TOKEN)) {
  console.error("DW_API ve DW_TOKEN gerekli (ya da --kuru)."); process.exit(2);
}
const sonuclar = [];
for (const c of kume.cumleler) {
  try { sonuclar.push({ c, o: await sor(c) }); } catch (e) { sonuclar.push({ c, hata: String(e.message ?? e) }); }
}
const p = puanla(sonuclar);
console.log(`cümle ${kume.cumleler.length} · doğru ${p.say.dogru} · farklı ${p.say.farkli} · hatalı ${p.say.hata} · istek hatası ${p.say.hatasiz_cevap}`);
console.log(`yanlış düzeltme ${p.say.yanlis_duzeltme} (%${Math.round(p.oran.yanlis_duzeltme * 100)}) · kaçan hata ${p.say.kacan} (%${Math.round(p.oran.kacan * 100)}) · karar: ${p.karar}`);
const cikti = arg("--cikti"); if (cikti) writeFileSync(cikti, JSON.stringify(p, null, 2));
if (process.argv.includes("--kuru")) {
  const tamam = p.say.yanlis_duzeltme === 1 && p.say.kacan === 1 && p.say.dogru === 14 && p.say.farkli === 10 && p.say.hata === 16;
  console.log(tamam ? "kuru sınama: sayım doğru" : "kuru sınama: SAYIM YANLIŞ"); process.exit(tamam ? 0 : 1);
}
