/**
 * O-1b (KAPI kırmızı, #12 7247936103; D-061, PM-148 karar 2): yapay zekâya giden ÖĞRENCİ satırında kişisel bilgi gizlenir.
 * `redact` yalnız bilinen değerleri (profildeki ad ve "Kendim hakkında" alanları) yakalar; burada maddeden bağımsız kurallar
 * öğrencinin kendiliğinden söylediği kimlik bilgisini "[…]" yapar:
 *  1. ön geçiş (metin üstünde): e-posta, tarih, 5+ rakamlı diziler (telefon, posta kodu + ardındaki yer adı), 19xx/20xx yılı;
 *     art arda 4+ sayı sözcüğü ("null eins sieben sechs")
 *  2. yer taraması: cümlede oturma/çalışma/köken fiili varsa (wohne, lebt, arbeitet, komme, geboren …) `in/aus/bei/von` sonrası yer;
 *     artikelle gelen ad yalnız artikelli ülke ya da sokak adıysa ("aus der Türkei", "in der Hauptstraße 12"), "aus dem Büro" değil
 *  3. çerçeveler: ad (ich heiße, mein Name ist, ich bin + özel ad, aile bireyinin adı), yaş (Jahre'li ve Jahre'siz), meslek, diller ve
 *     hobi (liste boyunca), medeni durum, çocuk sayısı
 * Aşırı maskeleme sınırı: sözlükteki sözcükler (`genelSozcukAyarla`; ülke ve şehir adları sözlükte yok), zaman sözcükleri, `koru`
 * (karşı tarafın/istemin/kabul listesinin sözcükleri) ve genel işlev sözcükleri maskelenmez. Yakalanamayanlar PR #309 açıklamasında.
 */
import { redact, type Hakkimda } from "./persona.ts";

/** karşılaştırma biçimi: küçük harf, ß/ss, ä/ae, aksan yok (ses tanıma "heisse", klavye "Tuerkei" yazabilir) */
const sade = (w: string) => w.toLocaleLowerCase("de").replace(/ß/g, "ss").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").normalize("NFD").replace(/\p{M}/gu, "");
const kume = (s: string) => new Set(s.split(/\s+/).filter(Boolean).map(sade));

/** yuvayı bitirir, maskelenmez: zamir, bağlaç, edat, yardımcı ve sık fiil, sonraki cümlenin başı */
const DUR = kume(`ich du er sie es wir ihr ihnen mich mir dich dir uns und aber oder denn weil dass wenn als seit im am um mit in bei von zu nach aus auf fuer
  habe hab hast hat haben bin bist ist sind war waren wohne wohnt wohnen komme kommt kommen arbeite arbeitet arbeiten spreche spricht lebe lebt leben
  heisse heisst moechte mag gehe geht mache macht kann muss will mein meine meinen meiner meinem dein deine ihre ihr sein seine
  jetzt hier heute auch schon noch nicht gern gerne sehr so ja nein danke bitte wo woher wie was wann wer geboren kein keine keinen
  man jemand niemand alle alles nichts etwas welche welcher welches warum wieso bleibe bleibst bleibt bleiben warte wartet sitze sitzt stehe steht`);
/** "<Ad> hier" / "<Ad> am Apparat" yuvasının önünde olabilecek selam (cümle başı ve virgül de olur; "Ist Herr Wimmer hier?" olmaz) */
const SELAM = kume("hallo hi hey servus moin guten gruess gruss tag morgen abend gott gruezi griass griasdi ja");
/** zaman sözcükleri: yer/ad yuvasına girmez ("in Rosenheim am Montag", "im Mai") */
const ZAMAN = kume(`montag dienstag mittwoch donnerstag freitag samstag sonntag wochenende januar februar maerz april mai juni juli august september oktober
  november dezember morgen abend nacht mittag vormittag nachmittag uhr jahr jahren jahre woche wochen monat monaten tag tagen zeit moment
  minute minuten stunde stunden sekunden mal euro cent prozent kilo meter`);
/** yuvanın içinde geçilir, maskelenmez */
const GEC = kume("der die das dem den des ein eine einer einem einen herr frau");
/** telefon tanıtımında yalnız hitap geçilir; artikel yuvayı bitirir */
const HITAP = kume("herr frau");
const ARTIKEL = kume("der die das dem den des ein eine einer einem einen dieser diese diesen diesem dieses jener jene jenen welcher welche welchen");
/** sözlük yüklenmeden de kişisel sayılmayan sık adlar/sıfatlar (inceleme #309 P2-1) */
const GENEL_SABIT = kume(`anfaenger anfaengerin kunde kundin lerner lernerin deutsch-lerner deutsch-lernerin schueler schuelerin neu fertig muede krank
  buero arbeit urlaub haus hause wohnung stock naehe kueche teilzeit vollzeit schicht kurs deutschkurs schule praxis stadt zentrum innenstadt firma
  supermarkt salon mitte ecke erdgeschoss dachgeschoss keller garten erste ersten zweite zweiten dritte dritten vierte vierten`);
let genel: ReadonlySet<string> = new Set();
/** Sözlük kelimeleri (yüklenince `services/content.loadLexicon` bildirir): içerik sözcüğü kişisel bilgi sayılmaz */
export function genelSozcukAyarla(kelimeler: Iterable<string>) {
  const s = new Set<string>();
  for (const k of kelimeler) for (const w of k.split(/[\s,/]+/)) if (w && !/^(der|die|das|sich)$/i.test(w)) s.add(sade(w.replace(/[()]/g, "")));
  genel = s;
}
const genelMi = (n: string) => GENEL_SABIT.has(n) || genel.has(n) || ZAMAN.has(n);

/** diller: niteleyici ve hedef dil kalır ("ein bisschen Deutsch", "Ich spreche langsam") */
const DIL_GEC = new Set([...GEC, ...kume("bisschen gut etwas wenig nur fliessend kein keine sehr schlecht langsam schnell laut leise noch deutsch englisch auch")]);
/** medeni durum sözcükleri: çerçevesiz de gizlenir */
const AILE = kume("verheiratet ledig geschieden verwitwet getrennt");
/** aile bireyi: "Meine Frau heißt …", "Mein Sohn ist Emre" */
const AKRABA = "frau|mann|sohn|tochter|mutter|vater|bruder|schwester|kind|freund|freundin|partner|partnerin|oma|opa|onkel|tante|cousin|cousine|eltern|kinder|ehefrau|ehemann";
/** oturma/çalışma/köken fiilleri: cümlede varsa yer taraması yapılır */
const YER_FIIL = kume("wohne wohnt wohnen lebe lebt leben arbeite arbeitet arbeiten komme kommt kommen stamme stammt geboren studiere studiert wohnte lebte arbeitete gehe geht gehen");
/** "ich bin aus X" (içerikte öğretilen kalıp): `aus` önünde `bin/ist/sind` da yer sinyali (inceleme #309 2. tur) */
const AUS_FIIL = kume("bin bist ist sind");
const YER_EDAT = kume("in aus bei von");
/** artikelle söylenen ülkeler (kapalı küme): "aus der Türkei", "im Irak" */
/** ülke anahtarı: umlautlu, ue/oe/ae'li ve umlautsuz yazım aynı ("Türkei", "Tuerkei", "turkei") */
const ulkeAnahtar = (n: string) => n.replace(/ue/g, "u").replace(/oe/g, "o").replace(/ae/g, "a");
const ARTIKELLI_ULKE = new Set([...kume("tuerkei schweiz ukraine slowakei mongolei usa niederlanden niederlande irak iran libanon sudan jemen kongo tschechei philippinen vereinigten emiraten")].map(ulkeAnahtar));
const SOKAK = /(strasse|str|weg|gasse|platz|allee|ring|damm|ufer|chaussee)$/;
const SAYI_SOZ = /^(null|eins?|zwei|zwo|drei|vier|fuenf|sechs|sieben|acht|neun|zehn|elf|zwoelf|(drei|vier|fuenf|sech|sieb|acht|neun)zehn|((ein|zwei|drei|vier|fuenf|sechs|sieben|acht|neun)und)?(zwanzig|dreissig|vierzig|fuenfzig|sechzig|siebzig|achtzig|neunzig)|hundert)$/;
const sayiMi = (n: string) => /^\d+$/.test(n) || SAYI_SOZ.test(n);

interface Cerceve { k: string[]; /** yuvanın en çok sözcüğü */ max: number; /** ilk sözcük büyük harfle (özel ad; dökümün tamamı küçük harfse aranmaz) */ buyuk?: boolean;
  gec?: Set<string>; /** sözlük/genel sözcük maskelenmez */ genelGec?: boolean; /** ad çerçevesi: `koru` yok sayılır (öğrencinin adı bir karakterinkiyle aynı olabilir) */ ad?: boolean; /** virgül ve "und" ile liste sürer */ liste?: boolean; /** yalnız sayı */ sayi?: boolean;
  /** yuva cümle başında, sınırdan ya da selamdan sonra başlar ("Grüß Gott, Mehmet hier"; "Ist Herr Wimmer hier?" değil) */ bas?: boolean;
  /** çerçeveden sonra sınır, metin sonu ya da "ich" gelir ("Mehmet hier, ich …"; "Gibt's hier 'ne Apotheke?" değil) */ sonSinir?: boolean }
const c = (s: string, max = 3, o: Partial<Cerceve> = {}): Cerceve => ({ k: s.split(" "), max, ...o });
/**
 * `___` yuva; `~` 0–3 ara sözcük (durdurucu olamaz); `a|b` seçenek. Yuvadan sonra sabit sözcük gelirse yuva o sözcüğe kadar sürer.
 * Yerler (şehir, ülke, adres, iş yeri) çerçeveyle değil yer taramasıyla (`yerTara`) bulunur.
 */
const CERCEVELER: Cerceve[] = [
  // ad
  // ad çerçevelerinde `koru` geçmez: öğrencinin adı sorudaki karakterle aynı olabilir ("Derya"; inceleme #309 P2 takibi)
  c("ich heisse|heisse|heissen ___", 3, { ad: true }), c("mein name ist ___", 3, { ad: true }), c("mein vorname|nachname|familienname ist ___", 3, { ad: true }),
  c("man nennt mich ___", 3, { ad: true }), c("nennen sie mich ___", 3, { ad: true }), c("ich bin ___", 3, { buyuk: true, genelGec: true, ad: true }),
  // telefon tanıtımı (inceleme #314 3. tur P1): "Grüß Gott, Mehmet hier", "hier ist|spricht Mehmet Kaya", "Kaya am Apparat"
  // "Ich bin hier", "Das ist hier", "Hier ist die Apotheke", "Hier spricht man Deutsch": zamir/artikel/sözlük sözcüğü ad değildir
  // artikel ad değildir ("Die Schuhe hier sind billig"); "hier ist" de cümle başında/selamdan sonra ("die hose hier ist länger" değil)
  c("___ hier", 3, { buyuk: true, genelGec: true, ad: true, bas: true, sonSinir: true, gec: HITAP }), c("hier ist|spricht ___", 3, { buyuk: true, genelGec: true, ad: true, bas: true }),
  c("___ am apparat", 3, { buyuk: true, genelGec: true, ad: true, bas: true, sonSinir: true, gec: HITAP }),
  c(`mein|meine ${AKRABA} heisst|heissen ___`), c(`mein|meine ${AKRABA} ist ___`, 3, { buyuk: true, genelGec: true }), c("er|sie heisst ___", 3, { genelGec: true }),
  // ülke (yer taraması da yakalar; "aus ___ komme" ters sıra), adres, telefon
  c("meine heimat ist ___"), c("mein heimatland ist ___"), c("aus ___ komme|komm"),
  c("meine adresse ist ___", 6), c("meine telefonnummer|handynummer|nummer ist ___", 12, { sayi: true }),
  // yaş
  c("ich|er|sie|und bin|ist|werde|wird ___ jahre", 1), c(`mein|meine ${AKRABA} ist|wird ___ jahre`, 1),
  // meslek
  c("arbeite|arbeitet ~ als ___"), c("ich bin ___ von beruf"), c("mein beruf ist ___"), c("von beruf bin ich ___"), c("ausbildung als ___"),
  // diller, hobi (liste boyunca)
  c("ich spreche|sprechen ___", 3, { gec: DIL_GEC, liste: true }), c("meine muttersprache ist ___", 3, { gec: DIL_GEC, liste: true }),
  c("meine sprachen sind ___", 4, { gec: DIL_GEC, liste: true }),
  c("mein hobby ist ___", 3, { liste: true }), c("meine hobbys|hobbies sind ___", 3, { liste: true }),
  // aile
  c("ich habe|hab ___ kinder|kind|soehne|toechter|enkel|enkelkinder", 1)
];

interface Tok { bas: number; son: number; ham: string; n: string; maske: boolean; /** öncesinde virgül vb. */ sinir: boolean; /** öncesinde .!?;: */ son_: boolean }
function sozcukler(t: string): Tok[] {
  const out: Tok[] = [];
  let onceki = 0;
  // "[…]"/"[Name]" maskesi ve "{name}"/"{ulke}" yer tutucusu tek sözcük ve dokunulmaz (inceleme #314 2. tur: "{[…]}" olmasın)
  for (const m of t.matchAll(/\[[^\]]*\]|\{[^}]*\}|[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)) {
    const bas = m.index!, ham = m[0], ara = t.slice(onceki, bas);
    out.push({ bas, son: bas + ham.length, ham, n: sade(ham), maske: ham.startsWith("[") || ham.startsWith("{"), sinir: /[.,!?;:]/.test(ara), son_: /[.!?;:]/.test(ara) });
    onceki = bas + ham.length;
  }
  return out;
}

/** 1. ön geçiş: biçimi belli kimlik bilgileri metin üstünde */
const AY = "januar|februar|märz|maerz|april|mai|juni|juli|august|september|oktober|november|dezember";
const TEL = /(?<![\p{N}])\+?\d[\d \/-]{4,}\d(?![\p{N}])/gu;
const ONCE: RegExp[] = [
  /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu,                                    // e-posta
  /(?<![\p{N}])\d{1,2}\.\s?\d{1,2}\.\s?(?:\d{4}|\d{2})(?![\p{N}])/gu,                      // 3.3.1989
  new RegExp(`(?<![\\p{N}])\\d{1,2}\\.\\s?(?:${AY})(?:\\s+\\d{4})?`, "giu"),               // 3. März 1989
  new RegExp(`(?<![\\p{L}])\\p{L}+(?:ten|sten)\\s+(?:${AY})(?:\\s+(?:\\d{4}|neunzehnhundert\\p{L}*|zweitausend\\p{L}*))?`, "giu"), // dritten März (1989)
  /(?<![\p{L}])(?:neunzehnhundert|zweitausend)\p{L}*/giu,                                     // sözle yıl
  TEL,                                                                                        // telefon (6+ rakam; önce, PLZ'yi yutmasın diye süzgeç)
  /(?<![\p{N}])\d{5}(?:\s+(?:[\p{Lu}][\p{L}-]*|bad|sankt)(?:\s+(?:am|an der|ob der)\s+[\p{L}-]+|\s+[\p{Lu}][\p{L}-]*)?)?(?![\p{N}])/gu, // PLZ + yer
  /(?<![\p{N}])(?:19|20)\d{2}(?![\p{N}])/gu                                                   // yıl
];
function onGecis(t: string): string {
  for (const re of ONCE) t = t.replace(re, (m) => (re === TEL && (m.match(/\d/g)?.length ?? 0) < 6 ? m : "[…]"));
  return t;
}

/** i'den başlayan çerçeve eşleşmesi: maskelenecek sözcük sıraları (yoksa null) */
function esle(ts: Tok[], i: number, f: Cerceve, koru: ReadonlySet<string>, kucuk: boolean): number[] | null {
  const gec = f.gec ?? GEC;
  const sinirli = (x: number) => x < ts.length && x > i && ts[x]!.sinir;
  const uyar = (x: number, p: string) => x < ts.length && !ts[x]!.maske && p.split("|").includes(ts[x]!.n);
  if (f.bas && i > 0 && !ts[i]!.sinir && (ts[i - 1]!.maske || !SELAM.has(ts[i - 1]!.n))) return null;
  // ad yuvasında sözlük sözcüğü ancak ardından ad gibi bir sözcük gelirse sürer ("Ayşe Nur Demir"; "Mehmet nur kurz" değil)
  const adGibi = (x: number) => { const t = ts[x]; return !!t && !t.maske && !sinirli(x) && !DUR.has(t.n) && !ZAMAN.has(t.n) && !GEC.has(t.n) && !genelMi(t.n) && !sayiMi(t.n) && (kucuk || /^\p{Lu}/u.test(t.ham)) && !f.k.includes(t.n); };
  const git = (j: number, p: number, mask: number[]): number[] | null => {
    if (p === f.k.length) return mask.length && (!f.sonSinir || j >= ts.length || ts[j]!.sinir || ts[j]!.n === "ich") ? mask : null;
    const parca = f.k[p]!;
    if (parca === "~") {
      for (let n = 0; n <= 3; n++) {
        const ara = ts.slice(j, j + n);
        if (ara.length < n || ara.some((t, q) => t.maske || DUR.has(t.n) || sinirli(j + q))) break;
        const r = git(j + n, p + 1, mask); if (r) return r;
      }
      return null;
    }
    if (parca === "___") {
      const sonraki = f.k[p + 1];
      const yuva: number[] = [];
      let x = j;
      for (let say = 0; x < ts.length && say < f.max + 6; x++, say++) {
        const t = ts[x]!;
        // ad çerçevesinde profildeki ad "[Name]" olmuşsa ardındaki soyad da yuvada ("Hier spricht [Name] Kaya")
        if (t.maske && f.ad && t.ham.startsWith("[") && !sinirli(x)) continue;
        if (t.maske) break;
        if (sinirli(x) && !(f.liste && yuva.length && !t.son_)) break;
        if (sonraki !== undefined && sonraki.split("|").includes(t.n)) break;
        if (f.liste && t.n === "und" && yuva.length) continue;
        if (f.ad && t.n === "auch" && !yuva.length) continue;   // "Mein Name ist auch Derya"
        if (DUR.has(t.n) || ZAMAN.has(t.n)) break;
        if (f.bas && (ARTIKEL.has(t.n) || SELAM.has(t.n))) break;
        if (gec.has(t.n) || (!f.ad && koru.has(t.n))) continue;
        if (f.genelGec && genelMi(t.n)) { if (!yuva.length) return null; if (f.ad && yuva.length < f.max - 1 && adGibi(x + 1)) { yuva.push(x); continue; } break; }
        if (f.sayi && !sayiMi(t.n)) break;
        // özel ad yuvası sayı almaz (yaş ayrı kuralda, sonrası sınır şartıyla: "Ich bin 10 Minuten zu spät" yaş değil)
        if (f.buyuk && sayiMi(t.n)) break;
        // özel ad büyük harfle; ad çerçevesinde soyad da ("Basti bleibt hier": fiil küçük harfle, yuva biter)
        if ((!yuva.length || f.ad) && f.buyuk && !kucuk && !/^\p{Lu}/u.test(t.ham)) break;
        if (yuva.length >= f.max && !f.liste) break;
        yuva.push(x);
      }
      if (!yuva.length) return null;
      if (sonraki === undefined) return git(x, p + 1, [...mask, ...yuva]);
      return uyar(x, sonraki) && !sinirli(x) ? git(x, p + 1, [...mask, ...yuva]) : null;
    }
    if (!uyar(j, parca) || (p > 0 && sinirli(j))) return null;
    return git(j + 1, p + 1, mask);
  };
  return git(i, 0, []);
}

const IYELIK = /^(mein|meine|meinem|meiner|meinen|seiner|seinem|ihrer|ihrem|unserer|unserem)$/;
/** 2. yer taraması: cümlede (.!?; arası) yer fiili varsa her `in/aus/bei/von` (ve yalnız artikelli ülke için `im`) sonrası yer adı */
function yerTara(ts: Tok[], koru: ReadonlySet<string>, maske: Set<number>) {
  let bas = 0;
  for (let i = 0; i <= ts.length; i++) {
    if (i < ts.length && !(i > bas && ts[i]!.son_)) continue;
    const cm = ts.slice(bas, i).map((t, q) => ({ t, x: bas + q }));
    bas = i;
    const fiil = cm.some(({ t }) => YER_FIIL.has(t.n));
    for (let q = 0; q < cm.length; q++) {
      const e = cm[q]!.t.n;
      if (!YER_EDAT.has(e) && e !== "im") continue;
      if (!fiil && !(e === "aus" && q > 0 && AUS_FIIL.has(cm[q - 1]!.t.n))) continue;
      let r = q + 1;
      const ilk = cm[r];
      if (!ilk || ilk.t.maske) continue;
      if (e === "im" || GEC.has(ilk.t.n) || IYELIK.test(ilk.t.n)) {
        if (e !== "im") r++;
        const ad = cm[r];
        if (!ad || ad.t.maske) continue;
        if (koru.has(ad.t.n)) continue;
        if (ARTIKELLI_ULKE.has(ulkeAnahtar(ad.t.n))) { maske.add(ad.x); continue; }
        if (SOKAK.test(ad.t.n) && !/^(strasse|str|weg|gasse|platz|allee|ring|damm|ufer)$/.test(ad.t.n)) { maske.add(ad.x); const no = cm[r + 1]; if (no && /^\d+[a-z]?$/.test(no.t.n) && !no.t.sinir) maske.add(no.x); }
        continue;
      }
      // artikelsiz yer adı: 1–3 sözcük; "Wasserburg am Inn", "Bosnien und Herzegowina" sürer
      const yuva: number[] = [];
      while (r < cm.length && yuva.length < 5) {
        const t = cm[r]!.t;
        if (t.maske || t.sinir) break;
        if ((t.n === "am" || t.n === "und") && yuva.length) {
          const s = cm[r + 1];
          if (s && !s.t.maske && !s.t.sinir && !DUR.has(s.t.n) && !ZAMAN.has(s.t.n) && !genelMi(s.t.n) && !GEC.has(s.t.n)) { yuva.push(s.x); r += 2; continue; }
          break;
        }
        // yer adı öneki ("Bad Aibling", "Sankt Englmar"): sözlükte olsa da sonraki sözcükle yer adıdır
        const onek = /^(bad|sankt|st)$/.test(t.n) && cm[r + 1] && !cm[r + 1]!.t.sinir && !cm[r + 1]!.t.maske && !DUR.has(cm[r + 1]!.t.n) && !genelMi(cm[r + 1]!.t.n);
        if (!onek && (DUR.has(t.n) || ZAMAN.has(t.n) || GEC.has(t.n) || koru.has(t.n) || genelMi(t.n))) break;
        if (/^\d+$/.test(t.n)) break;
        yuva.push(cm[r]!.x); r++;
        if (yuva.length >= 3) break;
      }
      // "am"/"und" ile eklenen parçalar arasındaki bağlaç da maskenin içinde kalsın
      if (yuva.length) for (let x = yuva[0]!; x <= yuva.at(-1)!; x++) maske.add(x);
    }
  }
}

/** Kurallar: metindeki kişisel bilgi "[…]" (bitişikse tek); geri kalan metin aynen. `koru`: karşı tarafın/istemin/kabul listesinin metinleri */
export function cerceveGizle(metin: string, koru: Iterable<string> = []): string {
  const ks = new Set<string>();
  for (const k of koru) for (const t of sozcukler(k)) if (!t.maske) ks.add(t.n);
  const on = onGecis(metin);
  const ts = sozcukler(on), maske = new Set<number>();
  const kucuk = !/\p{Lu}/u.test(on.replace(/\[[^\]]*\]/g, ""));
  // art arda 4+ sayı sözcüğü (sözle söylenen telefon)
  for (let i = 0; i < ts.length;) { let j = i; while (j < ts.length && !ts[j]!.maske && SAYI_SOZ.test(ts[j]!.n)) j++; if (j - i >= 4) for (let x = i; x < j; x++) maske.add(x); i = Math.max(j, i + 1); }
  for (let i = 0; i < ts.length; i++) {
    if (AILE.has(ts[i]!.n)) maske.add(i);
    for (const f of CERCEVELER) for (const x of esle(ts, i, f, ks, kucuk) ?? []) maske.add(x);
  }
  // Jahre'siz yaş: "Ich bin 35." / "er ist sieben" / "Mein Sohn ist sieben" (sayıdan sonra sınır, "und" ya da metin sonu)
  // sonrası zaman/ölçü sözcüğüyse yaş değil ("Ich bin 10 Minuten zu spät")
  const sonMu = (x: number) => x >= ts.length || ts[x]!.sinir || ts[x]!.n === "und";
  const AKR = new Set(AKRABA.split("|"));
  const akrabaOnce = (x: number) => { for (let q = x; q >= 0; q--) { if (AKR.has(ts[q]!.n)) return true; if (ts[q]!.son_) return false; } return false; };
  for (let i = 0; i + 2 < ts.length; i++) {
    const [a, b, s] = [ts[i]!, ts[i + 1]!, ts[i + 2]!];
    if (/^(ich|er|sie)$/.test(a.n) && /^(bin|ist|werde|wird)$/.test(b.n) && !s.maske && sayiMi(s.n) && sonMu(i + 3)) maske.add(i + 2);
    const d = ts[i + 3];
    if (d && /^(mein|meine)$/.test(a.n) && AKRABA.split("|").includes(b.n) && /^(ist|wird)$/.test(s.n) && sayiMi(d.n) && sonMu(i + 4)) maske.add(i + 3);
    // "Meine Tochter heißt Elif und ist vier": aynı cümlede aile bireyi varsa "und ist|wird <sayı>" yaş
    if (a.n === "und" && /^(ist|wird)$/.test(b.n) && !s.maske && sayiMi(s.n) && sonMu(i + 3) && akrabaOnce(i)) maske.add(i + 2);
  }
  yerTara(ts, ks, maske);
  if (!maske.size) return on;
  let out = "", konum = 0;
  for (let i = 0; i < ts.length; i++) {
    if (!maske.has(i)) continue;
    let j = i;
    // bitişik maskeli sözcükler (arada yalnız boşluk ya da tire) tek "[…]"
    while (j + 1 < ts.length && maske.has(j + 1) && /^[\s-]*$/.test(on.slice(ts[j]!.son, ts[j + 1]!.bas))) j++;
    out += on.slice(konum, ts[i]!.bas) + "[…]"; konum = ts[j]!.son; i = j;
  }
  // yan yana kalan maskeler (liste: "[…], […] und […]", telefon "[…] / […]") tek "[…]"
  return (out + on.slice(konum)).replace(/\[…\](?:(?:\s*[,/-]\s*|\s+und\s+|\s+)\[…\])+/g, "[…]");
}

/** profildeki yaş: `redact` sayıyı maskelemez (içerikte de geçer); öğrenci satırında yalnız tam sayı olarak */
const yasGizle = (t: string, yas?: string) => (yas && /^\d{1,3}$/.test(yas.trim()) ? t.replace(new RegExp(`(?<![\\p{N}])${yas.trim()}(?![\\p{N}])`, "gu"), "[…]") : t);

/**
 * Yapay zekâya giden öğrenci satırı için tek işlev: ad "[Name]" (rol oyununda `unredact` geri koyar), profildeki bütün alanlar
 * (ülke, şehir, yaş, diller, meslek, hobi, aile) "[…]", sonra kurallar. Karşı tarafın ve içeriğin satırlarına uygulanmaz.
 */
export function ogrenciMetniGizle(metin: string, p: { name?: string; profil?: Hakkimda }, koru: Iterable<string> = []): string {
  return cerceveGizle(yasGizle(redact(metin, { name: p.name, profil: p.profil }, { profil: true }), p.profil?.yas), koru);
}

/**
 * Rol oyunu (roleplay_turn, feedback_tr): karşı tarafın satırında yalnız ad (unredact geri koyar); öğrenci satırında ad + profil +
 * kurallar, karşı tarafın o ana kadar söylediği sözcükler ve `koru` (sahne, hedefler) korunur. `p.profil` verilmezse cihazdaki değerler.
 */
export function aiGecmisi<T extends { r: "partner" | "learner"; de: string }>(h: readonly T[], p: { name?: string; profil?: Hakkimda }, koru: readonly string[] = []): { r: T["r"]; de: string }[] {
  const karsi = [...koru, ...h.filter((x) => x.r === "partner").map((x) => x.de)];
  return h.map((x) => ({ r: x.r, de: x.r === "learner" ? ogrenciMetniGizle(x.de, p, karsi) : redact(x.de, { name: p.name }) }));
}

/** Kişisel bilgi isteyen görevde öğrenciye görünen not: maskeleme kusursuz olamaz, ikinci savunma (inceleme #314 P1-2) */
export const UYDURMA_NOT = "Gerçek bilgilerini söylemek ya da yazmak zorunda değilsin; uydurma bir ad, tarih ya da adres kullanabilirsin.";

/** Maskeden sonra cevap beklenenlerden biriyle aynılaştı ama asılları farklı: yapay zekâya sorulmaz, "denetlenemedi" (inceleme #314 P1-1) */
export class MaskeEsit extends Error {
  readonly message_tr = "Bu cevabı gizlilik yüzünden öğretmene soramadım. Doğrusu yanda; seninki de doğruysa bildir.";
  constructor() { super("maske_esit"); }
}
const esitMetin = (s: string) => s.toLocaleLowerCase("de").replace(/[.,!?;:„“"»«]/g, " ").replace(/\s+/g, " ").trim();

const kacis = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** ham kabuldeki {name} yuvasına `fillName`'in koyduğu değerler (beklenen, ham kabulün doldurulmuş hâli; "(adın)" ad değildir) */
function doldurulanAdlar(hamKabul: readonly string[], expected: readonly string[]): string[] {
  const out = new Set<string>();
  for (const h of hamKabul) {
    if (!h.includes("{name}")) continue;
    const re = new RegExp(`^${h.split(/(\{[^}]*\})/).map((x) => (x === "{name}" ? "(.+?)" : /^\{[^}]*\}$/.test(x) ? ".+?" : kacis(x))).join("")}$`, "su");
    for (const e of expected) { const m = re.exec(e); if (m) for (const a of m.slice(1)) if (a && a.trim() && a.trim() !== "(adın)" && !/[{}\[\]]/.test(a)) out.add(a.trim()); }
  }
  return [...out];
}

/**
 * equiv_check isteği (Ders, Seviye tespiti, eski tespit ekranı). Kurallar YALNIZ öğrenci cevabına uygulanır; beklenenlerde yalnız ad ve
 * profil değerleri (iki tarafta aynı). `hamKabul`: içerikteki kabul listesi (`fillName`/`profilDoldur` ÖNCESİ) ve istem korunur:
 * "zweiten Stock", "Brunnengasse", "Pfand" gibi sınanan içerik sözcükleri cevapta maskelenmez; öğrencinin kendi şehri maskelenir.
 * Emniyet: maskeden sonra cevap bir beklenenle aynı ama asılları farklıysa `MaskeEsit` fırlatır (çağıran "denetlenemedi" der;
 * önbellek de bu yüzden yanlış "doğru"yu taşıyamaz).
 */
export function esdegerIstegi(v: { prompt_tr: string; expected: readonly string[]; answer: string }, p: { name?: string; profil?: Hakkimda }, hamKabul: readonly string[] = v.expected): { prompt_tr: string; expected: string[]; answer: string } {
  const koru = [v.prompt_tr, ...hamKabul];
  const ham = v.expected.slice(0, 6);
  // D-061 (inceleme #314 3. tur P1): adsız profilde `fillName`'in cevaptan {name} yuvasına koyduğu değer, çerçeveye bağlı kalmadan
  // iki tarafta da açıkça "[…]" (değerlendirme adın eşleşmesine değil cümlenin geri kalanına bakar)
  const adlar = doldurulanAdlar(hamKabul, v.expected);
  const adGizle = (t: string) => adlar.reduce((s, a) => redact(s, { name: a }).replace(/\[Name\]/g, "[…]"), t);
  // beklenen: ad + profil; cevaptan doldurulmuş ad/yer (ham kabulde olmayan) kurallarla gizlenir
  const expected = ham.map((x) => cerceveGizle(redact(adGizle(x), { name: p.name, profil: p.profil }, { profil: true }), koru));
  const answer = ogrenciMetniGizle(adGizle(v.answer), p, koru).slice(0, 300);
  if (ham.some((x, i) => esitMetin(expected[i]!) === esitMetin(answer) && esitMetin(x) !== esitMetin(v.answer))) throw new MaskeEsit();
  // cevapta gizli yer var ama beklenenlerin hiçbirinde gizli yer ya da yuva yok: karşılaştırılacak somut sözcük yapay zekâya yalnız bir
  // tarafta gider ("dreißig" ↔ "[…]"); yapay zekâ "gizli, aynı olabilir" diye doğru sayabilir → sorulmaz (inceleme #314 2. tur P1-1)
  const gizliCevap = (answer.match(/\[…\]/g)?.length ?? 0) > (v.answer.match(/\[…\]/g)?.length ?? 0);
  if (gizliCevap && !expected.some((x) => x.includes("[…]")) && !hamKabul.some((x) => /\{[^}]+\}/.test(x))) throw new MaskeEsit();
  return { prompt_tr: redact(v.prompt_tr, { name: p.name }).slice(0, 300), expected, answer };
}
