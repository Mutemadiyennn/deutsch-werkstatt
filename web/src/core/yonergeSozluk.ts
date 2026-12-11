/**
 * K-41a md. 2: yönerge sözlüğü. Kitabın Almanca yönergelerinin %95'ini karşılayan 24 kalıp ve kısa Türkçe buyruğu (dil dengesi
 * ölçümü, 7 Aralık). Saf: ekran ve depo bilmez. Tanıma büyük-küçük harfe duyarsızdır; "Hören und ergänzen Sie" gibi iki fiilli
 * yönergede ilk fiil de tanınır. Altçizgi yalnız fiile ve hemen ardındaki "Sie"ye düşer.
 */
export interface YonergeKalibi { id: string; de: string; tr: string }

export const YONERGE_KALIPLARI: readonly YonergeKalibi[] = [
  { id: "hoeren", de: "Hören Sie", tr: "dinle" },
  { id: "ergaenzen", de: "Ergänzen Sie", tr: "tamamla" },
  { id: "schreiben", de: "Schreiben Sie", tr: "yaz" },
  { id: "lesen", de: "Lesen Sie", tr: "oku" },
  { id: "sprechen", de: "Sprechen Sie", tr: "konuş" },
  { id: "ordnen", de: "Ordnen Sie zu", tr: "eşleştir" },
  { id: "kreuzen", de: "Kreuzen Sie an", tr: "çarpıyla işaretle" },
  { id: "markieren", de: "Markieren Sie", tr: "altını çiz" },
  { id: "richtig", de: "Was ist richtig?", tr: "hangisi doğru?" },
  { id: "sehen", de: "Sehen Sie", tr: "bak" },
  { id: "passt", de: "Was passt?", tr: "hangisi uyuyor?" },
  { id: "machen", de: "Machen Sie", tr: "yap" },
  { id: "zweit", de: "Arbeiten Sie zu zweit", tr: "eşinle çalış" },
  { id: "waehlen", de: "Wählen Sie", tr: "seç" },
  { id: "antworten", de: "Antworten Sie", tr: "cevap ver" },
  { id: "verbinden", de: "Verbinden Sie", tr: "birleştir" },
  { id: "fragen", de: "Fragen Sie", tr: "sor" },
  { id: "vergleichen", de: "Vergleichen Sie", tr: "karşılaştır" },
  { id: "finden", de: "Finden Sie", tr: "bul" },
  { id: "spielen", de: "Spielen Sie", tr: "canlandır" },
  { id: "erzaehlen", de: "Erzählen Sie", tr: "anlat" },
  { id: "tauschen", de: "Tauschen Sie", tr: "değiştir" },
  { id: "notieren", de: "Notieren Sie", tr: "not al" },
  { id: "kontrollieren", de: "Kontrollieren Sie", tr: "kontrol et" }
];

const HARF_DEGIL = "(^|[^\\p{L}])";
/** "Verb Sie" kalıbı: fiil + (doğrudan " Sie" | ileride "und X Sie") */
const fiilKalibi = (fiil: string) => new RegExp(`${HARF_DEGIL}(${fiil})((?:\\s+sie)(?!\\p{L})|(?=\\s+und\\s+\\p{L}+\\s+sie(?!\\p{L})))`, "giu");
const sabit = (ifade: string) => new RegExp(`${HARF_DEGIL}(${ifade})()(?!\\p{L})`, "giu");
const DESEN: Record<string, RegExp> = Object.fromEntries(YONERGE_KALIPLARI.map((k) => {
  if (k.id === "richtig") return [k.id, sabit("was\\s+ist\\s+richtig")];
  if (k.id === "passt") return [k.id, sabit("was\\s+passt")];
  if (k.id === "zweit") return [k.id, sabit("arbeiten\\s+sie\\s+zu\\s+zweit")];
  return [k.id, fiilKalibi(k.de.split(" ")[0]!.toLowerCase())];
}));

export interface KalipYeri { kalip: YonergeKalibi; bas: number; son: number }

/** Yönergede geçen kalıplar, metindeki sırayla (aynı kalıp bir kez; çakışan yer alınmaz) */
export function kalipBul(metin: string | null | undefined): KalipYeri[] {
  if (!metin) return [];
  const out: KalipYeri[] = [];
  for (const k of YONERGE_KALIPLARI) {
    const re = DESEN[k.id]!;
    re.lastIndex = 0;
    const m = re.exec(metin);
    if (!m) continue;
    const bas = m.index + m[1]!.length, son = bas + m[2]!.length + m[3]!.length;
    if (out.some((o) => bas < o.son && o.bas < son)) continue;
    out.push({ kalip: k, bas, son });
  }
  return out.sort((a, b) => a.bas - b.bas);
}

/** Yönergeyi düz ve kalıp parçalarına böler (altçizgi çizimi için) */
export function kalipParcala(metin: string, yerler: readonly KalipYeri[]): { metin: string; kalip?: YonergeKalibi }[] {
  const out: { metin: string; kalip?: YonergeKalibi }[] = [];
  let i = 0;
  for (const y of yerler) {
    if (y.bas > i) out.push({ metin: metin.slice(i, y.bas) });
    out.push({ metin: metin.slice(y.bas, y.son), kalip: y.kalip });
    i = y.son;
  }
  if (i < metin.length) out.push({ metin: metin.slice(i) });
  return out;
}
