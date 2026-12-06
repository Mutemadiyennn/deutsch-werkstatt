/**
 * Kitap paketi denetleyicisinin komut satırı (K-3; ayrıntı kitap-denetle.ts).
 *   npm run kitap:denetle -- <paket.json> --raf <raf kökü> [--beklenen <json>] [--yasak <txt>] [--cumleler <json|txt>]
 * Çıkış: 0 geçti · 1 bulgu var · 2 girdi yok ya da okunamadı.
 */
import { kitapDenetleKos } from "./kitap-denetle.ts";

const argv = process.argv.slice(2);
const deger = (ad: string) => { const i = argv.indexOf(ad); return i >= 0 ? argv[i + 1] : undefined; };
const secenekli = new Set(["--raf", "--beklenen", "--yasak", "--cumleler"]);
const paket = argv.find((a, i) => !a.startsWith("--") && !secenekli.has(argv[i - 1] ?? ""));
const raf = deger("--raf");
if (!paket || !raf) { console.error("HATA: kullanım: kitap-denetle-kos.ts <paket.json> --raf <raf kökü> [--beklenen <json>] [--yasak <txt>] [--cumleler <json|txt>]"); process.exit(2); }
const k = kitapDenetleKos({ paket, raf, beklenen: deger("--beklenen"), yasak: deger("--yasak"), cumleler: deger("--cumleler") });
for (const s of k.satirlar) (k.kod === 0 ? console.log : console.error)(s);
process.exit(k.kod);
