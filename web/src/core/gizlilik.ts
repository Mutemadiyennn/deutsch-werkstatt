/**
 * O-1b (KAPI kırmızı, #12 7247936103; D-061, PM-148 karar 2): yapay zekâya giden ÖĞRENCİ satırında kişisel bilgi gizlenir.
 * `redact` yalnız bilinen değerleri (profildeki ad ve "Kendim hakkında" alanları) yakalar; maddenin yuvası yoksa ya da profil boşsa
 * öğrencinin kendiliğinden söylediği şehir/ad/meslek açık giderdi ("ich wohne in Rosenheim" yuvasız maddede). Burada maddeden
 * bağımsız, Almanca kişisel bilgi çerçeveleri ("ich wohne in ___", "ich heiße ___", "ich bin ___ Jahre alt" …) yuvayı "[…]" yapar.
 *
 * Bilinçli sınır: çerçeve listesi kusursuz değildir. Yakalanmayanlar (PR açıklamasında da): çerçevesiz çıplak cevap ("Rosenheim.",
 * "In Rosenheim." soruya cevap olarak), virgülle süren listede ilk öğeden sonrası ("Kochen und Schach"ta "Schach"), Türkçe ya da
 * İngilizce söylenen bilgi, ses tanımanın bozduğu çerçeve sözcükleri. Çıplak cevap için maddenin `yuva`sı (serbestKonus.gizle) ve
 * profil değerleri (`redact`) ayrıca çalışır.
 */
import { redact, type Hakkimda, type Persona } from "./persona.ts";

/** karşılaştırma biçimi: küçük harf, ß/ss, ä/ae, aksan yok (ses tanıma "heisse", klavye "Tuerkei" yazabilir) */
const sade = (w: string) => w.toLocaleLowerCase("de").replace(/ß/g, "ss").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").normalize("NFD").replace(/\p{M}/gu, "");

/** yuvayı bitirir, maskelenmez: zamir, bağlaç, edat, yardımcı fiil, sonraki cümlenin başı */
const DUR = new Set(("ich du er sie es wir ihr ihnen mich mir dich dir und aber oder denn weil dass wenn seit im am um mit in bei von zu nach " +
  "habe hast hat haben bin bist ist sind war wohne wohnt komme kommt arbeite arbeitet spreche lebe heisse heisst mein meine meinen meiner dein deine " +
  "ihre jetzt hier heute morgen auch schon noch nicht gern gerne sehr so ja nein danke bitte wo woher wie was wann").split(" "));
/** yuvanın içinde geçilir, maskelenmez ("aus der Türkei", "Frau Yılmaz", "in einer Bäckerei") */
const GEC = new Set("der die das dem den des ein eine einer einem einen herr frau".split(" "));
/** diller: niteleyici ve hedef dil kalır ("ein bisschen Deutsch" kişisel değil) */
const DIL_GEC = new Set([...GEC, "bisschen", "gut", "etwas", "wenig", "nur", "fliessend", "kein", "keine", "deutsch", "englisch"]);
/** `~` ara sözcüğü olabilen durdurucu sözcükler ("seit drei Jahren", "bei Siemens in …"); "in"/"im" olamaz: "ich wohne in X im Mai" */
const ARA = new Set("seit schon jetzt auch noch hier gern gerne nicht bei mit zusammen".split(" "));
/** medeni durum sözcükleri: çerçevesiz de gizlenir ("Ich bin seit fünf Jahren verheiratet") */
const AILE = new Set(["verheiratet", "ledig", "geschieden", "verwitwet", "getrennt"]);

interface Cerceve { k: string[]; /** yuvanın en çok sözcüğü */ max: number; /** yuvanın ilk sözcüğü büyük harfle (özel ad) */ buyuk?: boolean; gec?: Set<string> }
const c = (s: string, max = 3, o: Partial<Cerceve> = {}): Cerceve => ({ k: s.split(" "), max, ...o });
/**
 * `___` yuva; `~` 0–3 ara sözcük ("ich wohne seit drei Jahren in ___", "ich komme ursprünglich aus ___"); ara sözcük durdurucu (ARA dışında) ya da
 * cümle sınırı olamaz. Yuvadan sonra sabit sözcük gelirse ("ich bin ___ Jahre alt") yuva o sözcüğe kadar sürer.
 */
const CERCEVELER: Cerceve[] = [
  // ad
  c("ich heisse ___"), c("ich heissen ___"), c("mein name ist ___"), c("mein vorname ist ___"), c("mein nachname ist ___"), c("mein familienname ist ___"),
  c("man nennt mich ___"), c("nennen sie mich ___"), c("ich bin ___", 3, { buyuk: true }), c("heisst ___", 3, { buyuk: true }),
  // ülke
  c("ich komme ~ aus ___"), c("ich kommen ~ aus ___"), c("und komme ~ aus ___"), c("ich bin ~ aus ___"), c("ich stamme ~ aus ___"), c("aus ___ komme"), c("meine heimat ist ___"), c("mein heimatland ist ___"),
  // şehir, adres
  // özne düşebilir ("… und wohne in X"), öğrenci çekimi şaşırabilir ("ich wohnen in X")
  c("wohne ~ in ___", 4), c("wohnen ~ in ___", 4), c("lebe ~ in ___", 4), c("leben ~ in ___", 4), c("wohne ~ im ___", 4), c("in ___ wohne"), c("in ___ lebe"), c("meine adresse ist ___", 5),
  // yaş
  c("ich bin ___ jahre", 1), c("ich werde ___ jahre", 1),
  // meslek, iş yeri
  c("arbeite ~ als ___"), c("arbeite ~ bei ___"), c("arbeite ~ in ___"), c("ich arbeiten ~ als ___"), c("ich bin ___ von beruf"), c("mein beruf ist ___"),
  c("von beruf bin ich ___"), c("ich mache ~ ausbildung als ___"),
  // diller
  c("ich spreche ___", 4, { gec: DIL_GEC }), c("meine muttersprache ist ___", 3, { gec: DIL_GEC }), c("meine sprachen sind ___", 4, { gec: DIL_GEC }),
  // hobi
  c("mein hobby ist ___"), c("meine hobbys sind ___"), c("meine hobbies sind ___"),
  // aile
  c("ich habe ___ kinder", 1), c("ich habe ___ kind", 1), c("ich habe ___ soehne", 1), c("ich habe ___ toechter", 1)
];

interface Tok { bas: number; son: number; ham: string; n: string; /** önceden maskelenmiş ("[…]", "[Name]") */ maske: boolean; /** öncesinde cümle/yan cümle sınırı */ sinir: boolean }
function sozcukler(t: string): Tok[] {
  const out: Tok[] = [];
  let onceki = 0;
  for (const m of t.matchAll(/\[[^\]]*\]|[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)) {
    const bas = m.index!, ham = m[0];
    out.push({ bas, son: bas + ham.length, ham, n: sade(ham), maske: ham.startsWith("["), sinir: /[.,!?;:]/.test(t.slice(onceki, bas)) });
    onceki = bas + ham.length;
  }
  return out;
}

/** i'den başlayan eşleşme: maskelenecek sözcük sıraları (yoksa null) */
function esle(ts: Tok[], i: number, f: Cerceve, koru: ReadonlySet<string>): number[] | null {
  const gec = f.gec ?? GEC;
  const git = (j: number, p: number, mask: number[]): number[] | null => {
    if (p === f.k.length) return mask.length ? mask : null;
    const parca = f.k[p]!;
    const sinirli = (x: number) => x < ts.length && x > i && ts[x]!.sinir;
    if (parca === "~") {
      for (let n = 0; n <= 3; n++) {
        const ara = ts.slice(j, j + n);
        if (ara.length < n || ara.some((t, q) => t.maske || (DUR.has(t.n) && !ARA.has(t.n)) || sinirli(j + q))) break;
        const r = git(j + n, p + 1, mask); if (r) return r;
      }
      return null;
    }
    if (parca === "___") {
      const sonraki = f.k[p + 1];
      const yuva: number[] = [];
      let x = j;
      for (let say = 0; x < ts.length && say < f.max + 2; x++, say++) {
        const t = ts[x]!;
        if (t.maske || sinirli(x)) break;
        if (sonraki !== undefined && t.n === sonraki) break;
        if (DUR.has(t.n)) break;
        if (gec.has(t.n) || koru.has(t.n)) continue;
        if (!yuva.length && f.buyuk && !/^\p{Lu}/u.test(t.ham)) break;
        if (yuva.length >= f.max) break;
        yuva.push(x);
      }
      if (!yuva.length) return null;
      if (sonraki === undefined) return git(x, p + 1, [...mask, ...yuva]);
      // yuvadan sonra sabit sözcük şart (aradaki geçilen sözcükler dahil x orada durdu)
      return x < ts.length && ts[x]!.n === sonraki && !sinirli(x) ? git(x, p + 1, [...mask, ...yuva]) : null;
    }
    if (j >= ts.length || ts[j]!.maske || ts[j]!.n !== parca || (p > 0 && sinirli(j))) return null;
    return git(j + 1, p + 1, mask);
  };
  return git(i, 0, []);
}

/**
 * Maddeden bağımsız çerçeveler: yuvaya düşen sözcükler (bitişikse tek) "[…]" olur; geri kalan metin aynen kalır.
 * `koru`: karşı tarafın ya da sahnenin zaten söylediği metinler; oradaki sözcükler öğrencinin kişisel bilgisi sayılmaz
 * (rol oyununda kurgu şehir "Oberwiesing"). Profil değerleri bundan etkilenmez (onlar `redact` ile her zaman gizlenir).
 */
export function cerceveGizle(metin: string, koru: Iterable<string> = []): string {
  const ks = new Set<string>();
  for (const k of koru) for (const t of sozcukler(k)) if (!t.maske) ks.add(t.n);
  const ts = sozcukler(metin), maske = new Set<number>();
  for (let i = 0; i < ts.length; i++) {
    if (AILE.has(ts[i]!.n)) maske.add(i);
    for (const f of CERCEVELER) for (const x of esle(ts, i, f, ks) ?? []) maske.add(x);
  }
  if (!maske.size) return metin;
  let out = "", konum = 0;
  for (let i = 0; i < ts.length; i++) {
    if (!maske.has(i)) continue;
    let j = i;
    // bitişik maskeli sözcükler (arada yalnız boşluk) tek "[…]"
    while (maske.has(j + 1) && /^\s*$/.test(metin.slice(ts[j]!.son, ts[j + 1]!.bas))) j++;
    out += metin.slice(konum, ts[i]!.bas) + "[…]"; konum = ts[j]!.son; i = j;
  }
  return out + metin.slice(konum);
}

/**
 * Yapay zekâya giden öğrenci satırı için tek işlev: ad "[Name]" (rol oyununda `unredact` geri koyar), profildeki bütün alanlar
 * (ülke, şehir, yaş, diller, meslek, hobi, aile) "[…]", sonra genel çerçeveler. Karşı tarafın ve içeriğin satırlarına uygulanmaz.
 */
export function ogrenciMetniGizle(metin: string, p: { name?: string; profil?: Hakkimda }, koru: Iterable<string> = []): string {
  return cerceveGizle(redact(metin, { name: p.name, profil: p.profil }, { profil: true }), koru);
}

/**
 * Rol oyunu (roleplay_turn, feedback_tr): karşı tarafın satırında yalnız ad (unredact geri koyar); öğrenci satırında ad + profil +
 * çerçeveler, karşı tarafın o ana kadar söylediği sözcükler korunur. `p.profil` verilmezse cihazdaki "Kendim hakkında" değerleri.
 */
export function aiGecmisi<T extends { r: "partner" | "learner"; de: string }>(h: readonly T[], p: Persona): { r: T["r"]; de: string }[] {
  const karsi = h.filter((x) => x.r === "partner").map((x) => x.de);
  return h.map((x) => ({ r: x.r, de: x.r === "learner" ? ogrenciMetniGizle(x.de, p, karsi) : redact(x.de, p) }));
}

/**
 * equiv_check isteği (Ders, Seviye tespiti, eski tespit ekranı): istem adla, beklenenler ve cevap AYNI maskeyle gider: karşılaştırma
 * tutarlı kalır ("Ich wohnen in […]" ↔ "Ich wohne in […]"), `fillName`in cevaptan doldurduğu ad beklenenin içinde de gitmez.
 */
export function esdegerIstegi(v: { prompt_tr: string; expected: readonly string[]; answer: string }, p: Persona): { prompt_tr: string; expected: string[]; answer: string } {
  return {
    prompt_tr: redact(v.prompt_tr, p).slice(0, 300),
    expected: v.expected.slice(0, 6).map((x) => ogrenciMetniGizle(x, p)),
    answer: ogrenciMetniGizle(v.answer, p).slice(0, 300)
  };
}
