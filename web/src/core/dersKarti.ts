/**
 * "Ders: …" kartı (K-13 Ek md. 5, hedef 16; K-18 madde 3): bilgi adımının yönergesi "Ders:" ile başlıyorsa açıklama sayfa sayfa
 * açılır, her satır bir fikir. Saf işlevler: ders mi, sayfalar ve satır içi Almanca parçalar.
 */
import { alintilar } from "./kitapOyna.ts";

export type DersSayfaTur = "ornek" | "kural" | "karsilastir" | "hata" | "zaman" | "not";
export type DersSayfa = {
  tur: DersSayfaTur;
  /** "Sırada: …" satırında ve sayfa etiketinde */ baslik: string;
  /** Türkçe metin (etiketsiz; satır içi Almanca „…“ içinde kalır) */ metin: string;
  /** büyük, dinlenir Almanca örnekler (örnek sayfası) */ ornekler: string[];
  /** dokunulur ve dinlenir biçim karoları (kural sayfası) */ bicimler: string[];
};

export const DERS_BASLIK: Record<DersSayfaTur, string> = {
  ornek: "Örnekler", kural: "Kural", karsilastir: "Türkçeyle farkı", hata: "Sık yapılan hata", zaman: "Ne zaman kullanılır", not: "Bir not daha",
};

/** yönerge "Ders:" ile başlıyor mu (biçim notundan sonra); başlığın "Ders:"ten sonraki kısmını verir */
export function dersBasligi(yonerge: string): string | null {
  const m = /^(?:\[[^\]]*\]\s*)*Ders\s*:\s*(.+)$/u.exec(yonerge.trim());
  return m ? m[1]!.trim() : null;
}

const ETIKET: [RegExp, DersSayfaTur | "bicim"][] = [
  [/^kural\s*:\s*/iu, "kural"],
  [/^biçimler\s*:\s*/iu, "bicim"],
  [/^(sık hata|dikkat)\s*:\s*/iu, "hata"],
  [/^ne zaman\s*:\s*/iu, "zaman"],
];

/** biçim satırı („ich heiße … · mein Name ist …“) → karolar */
function bicimler(satir: string): string[] {
  const ic = satir.replace(/[„“”"]/gu, "");
  return ic.split(/\s*[·•|]\s*|\s*;\s*/u).map((s) => s.trim()).filter(Boolean);
}

/** etiketi atılan satır büyük harfle başlar ("kural: yakınına …" → "Yakınına …"); Almanca alıntıyla başlıyorsa dokunulmaz */
function buyukBasla(t: string): string {
  return /^\p{Ll}/u.test(t) ? t[0]!.toLocaleUpperCase("tr") + t.slice(1) : t;
}

/** açıklama metnini sayfalara böler: her satır bir sayfa; "Biçimler:" satırı önceki kural sayfasına karo olarak eklenir */
export function dersSayfalari(metin: string): DersSayfa[] {
  const out: DersSayfa[] = [];
  for (const ham of metin.split(/\n+/u)) {
    let satir = ham.trim(); if (!satir) continue;
    let tur: DersSayfaTur | "bicim" | null = null;
    for (const [re, t] of ETIKET) if (re.test(satir)) { tur = t; satir = satir.replace(re, ""); break; }
    if (tur === "bicim") {
      const k = out[out.length - 1];
      if (k && k.tur === "kural" && k.bicimler.length === 0) { k.bicimler = bicimler(satir); continue; }
      out.push({ tur: "kural", baslik: "Biçimler", metin: "", ornekler: [], bicimler: bicimler(satir) }); continue;
    }
    if (!tur) {
      if (/^türkçe(de|deki|yle)/iu.test(satir)) tur = "karsilastir";
      else if (alintilar(satir).length >= 2 || (out.length === 0 && alintilar(satir).length >= 1)) tur = "ornek";
      else tur = "not";
    }
    if (tur === "ornek") {
      const ornekler = alintilar(satir);
      const kalan = satir.replace(/[„"“][^„"“”]{2,80}[“”"]/gu, " ").replace(/(^|\s)[–—-](?=\s|$)/gu, " ").replace(/^[\s,;:]+/u, "").replace(/\s{2,}/g, " ").trim();
      out.push({ tur, baslik: DERS_BASLIK.ornek, metin: kalan, ornekler, bicimler: [] });
      continue;
    }
    out.push({ tur, baslik: DERS_BASLIK[tur], metin: buyukBasla(satir), ornekler: [], bicimler: [] });
  }
  return out;
}

/** satır içi Almanca: „…“ parçaları ayrı (kalın, `lang="de"`, dinlenir); kalan Türkçe */
export function satirParcalari(metin: string): { de: boolean; t: string }[] {
  const out: { de: boolean; t: string }[] = [];
  let son = 0;
  for (const m of metin.matchAll(/[„"“]([^„"“”]{1,80})[“”"]/gu)) {
    if (m.index! > son) out.push({ de: false, t: metin.slice(son, m.index) });
    out.push({ de: true, t: m[1]! });
    son = m.index! + m[0].length;
  }
  if (son < metin.length) out.push({ de: false, t: metin.slice(son) });
  return out;
}
