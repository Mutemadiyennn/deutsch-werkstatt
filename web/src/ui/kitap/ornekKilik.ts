/**
 * K-8a: kitap kılığının sahte ünitesi. Altı görünümün (sohbet, liste, tablo, metin, resimli, kart) her biri için bir adım;
 * cümleler bu proje için yazıldı, hiçbir kitaptan alınmadı. Adres: `#/kitap/ornek/2/B` (A1 kılığı) ve `#/kitap/ornek/3/B`
 * (A2 kılığı). Görünüm yönergenin başındaki işaretten okunur (paketlerdeki gibi); kart adımı şema alanıyla (`gorunum`).
 */
import type { Adim, Paket } from "../../core/kitapTur.ts";

const ADIMLAR: Adim[] = [
  { id: "kb-02-B-1", kaynak: "kb", sayfa: 12, kutu: [0.06, 0.1, 0.88, 0.2], evre: "girdi", kulvar: "girdi", sure_sn: 90,
    yonerge_tr: "[biçim: sohbet] Konuşmayı dinle ve boşlukları doldur.", medya: { dokum_de: "Hallo, ich bin Mara. Woher kommst du? Ich komme aus Izmir. Und du? Ich wohne in Graz." },
    govde: { tur: "bosluk", havuz: ["bin", "kommst", "komme", "wohne"], ogeler: [
      { no: "1", once: "Mara: Hallo, ich", sonra: "Mara.", kabul: ["bin"] },
      { no: "2", once: "Mara: Woher", sonra: "du?", kabul: ["kommst"] },
      { no: "3", once: "Deniz: Ich", sonra: "aus Izmir. Und du?", kabul: ["komme"] },
      { no: "4", once: "Mara: Ich", sonra: "in Graz.", kabul: ["wohne"] }] } },
  { id: "kb-02-B-2", kaynak: "kb", sayfa: 12, kutu: [0.06, 0.34, 0.88, 0.16], evre: "alistir", kulvar: "dil", sure_sn: 60,
    yonerge_tr: "[biçim: liste] Her cümleye uyan kelimeyi seç.",
    govde: { tur: "sec", ogeler: [
      { no: "a", soru_de: "Wir ___ heute Fußball.", secenekler: ["spielen", "spielt", "spiele"], dogru: [0] },
      { no: "b", soru_de: "Das Kino ___ um acht.", secenekler: ["beginnt", "beginnen", "beginne"], dogru: [0] },
      { no: "c", soru_de: "Ich ___ gern Suppe.", secenekler: ["esse", "isst", "essen"], dogru: [0] }] } },
  { id: "kb-02-B-3", kaynak: "kb", sayfa: 13, kutu: [0.06, 0.1, 0.5, 0.24], evre: "kesfet", kulvar: "dil", sure_sn: 75,
    yonerge_tr: "[biçim: tablo] Tabloyu tamamla: saate göre selam.",
    govde: { tur: "bosluk", havuz: ["Morgen", "Tag", "Abend", "Nacht"], ogeler: [
      { no: "1", once: "07:00 – Guten", kabul: ["Morgen"] },
      { no: "2", once: "13:00 – Guten", kabul: ["Tag"] },
      { no: "3", once: "19:00 – Guten", kabul: ["Abend"] },
      { no: "4", once: "23:30 – Gute", kabul: ["Nacht"] }] } },
  { id: "ek-02-B-01", kaynak: "ek", evre: "girdi", kulvar: "girdi", sure_sn: 60,
    yonerge_tr: "[biçim: metin] Kısa metni oku.",
    govde: { tur: "bilgi", metin_tr: "„Ich heiße Deniz und wohne seit zwei Jahren in Graz.“ Deniz her sabah tramvayla işe gider. Akşamları bir kursta Almanca öğrenir ve hafta sonu komşusuyla yürüyüşe çıkar." } },
  { id: "kb-02-B-4", kaynak: "kb", sayfa: 13, kutu: [0.56, 0.1, 0.38, 0.3], evre: "girdi", kulvar: "girdi", sure_sn: 45,
    yonerge_tr: "[biçim: resimli] Resme bak: doğru mu, yanlış mı?",
    govde: { tur: "sec", ogeler: [{ no: "1", soru_de: "Die Frau trinkt einen Tee.", secenekler: ["richtig", "falsch"], dogru: [0] }] } },
  { id: "ek-02-B-02", kaynak: "ek", evre: "kesfet", kulvar: "dil", sure_sn: 50, gorunum: "kart",
    yonerge_tr: "Kuralı oku.",
    govde: { tur: "bilgi", metin_tr: "Düz cümlede fiil ikinci yerdedir: „Ich wohne in Graz.“ Zaman başa gelirse fiil yine ikinci kalır: „Heute wohne ich in Graz.“ Özne fiilin hemen arkasına geçer." } }
];

/** K-8a düzeltme md. 1: kendi düzeni olmayan gövdeler kitabın biçimiyle çerçevelenir (bölüm C, `#/kitap/ornek/3/C`) */
const CERCEVE: Adim[] = [
  { id: "ek-02-B-03", kaynak: "ek", evre: "uret", kulvar: "uretim", sure_sn: 60,
    yonerge_tr: "[biçim: sohbet] Soruları cevapla.", govde: { tur: "konus", sorular_de: ["Wie heißt du?", "Woher kommst du?"], model_de: "Ich heiße Deniz. Ich komme aus Izmir." } },
  { id: "ek-02-B-04", kaynak: "ek", evre: "uret", kulvar: "uretim", sure_sn: 90,
    yonerge_tr: "[biçim: liste] Kendini üç cümleyle tanıt.", govde: { tur: "yaz", model_de: "Ich heiße Deniz. Ich wohne in Graz. Ich lerne Deutsch.", kalip_de: ["Ich heiße …", "Ich wohne in …", "Ich lerne …"] } },
  { id: "ek-02-B-05", kaynak: "ek", evre: "alistir", kulvar: "dil", sure_sn: 60,
    yonerge_tr: "[biçim: kart] Selamı saatle eşleştir.", govde: { tur: "esle", sol: ["Guten Morgen", "Guten Abend", "Gute Nacht"], sag: ["sabah", "akşam", "gece"], ciftler: [[0, 0], [1, 1], [2, 2]] } },
  { id: "ek-02-B-06", kaynak: "ek", evre: "alistir", kulvar: "girdi", sure_sn: 45,
    yonerge_tr: "[biçim: metin] Dinle ve yaz.", govde: { tur: "dikte", cumleler: ["Ich wohne in Graz."] } },
  { id: "ek-02-B-07", kaynak: "ek", evre: "alistir", kulvar: "dil", sure_sn: 45,
    yonerge_tr: "[biçim: tablo] Cümleyi kur.", govde: { tur: "sirala", parcalar: ["Ich", "wohne", "in", "Graz."], dogru: [0, 1, 2, 3] } }
];

/** K-8a düzeltme md. 3: foto-hikâye kareleri (A1 kılığında şerit; `#/kitap/ornek/2/HIKAYE`) */
const HIKAYE: Adim[] = [1, 2, 3, 4].map((n) => ({
  id: `ek-02-HIKAYE-B${n}`, kaynak: "ek" as const, sayfa: 10, kutu: [n % 2 ? 0.05 : 0.52, n <= 2 ? 0.08 : 0.4, 0.43, 0.28] as [number, number, number, number],
  evre: "girdi" as const, kulvar: "girdi" as const, sure_sn: 30, medya: { dokum_de: ["Hallo, ich bin Mara.", "Das ist Deniz.", "Wir wohnen in Graz.", "Tschüss!"][n - 1] },
  yonerge_tr: `[biçim: resimli] Hikâye, resim ${n}: dinle, resme bak.`,
  govde: { tur: "bilgi" as const, metin_tr: ["Mara kendini tanıtıyor: adı Mara.", "Mara arkadaşını gösteriyor: Deniz.", "İkisi aynı şehirde oturuyor.", "Vedalaşıyorlar."][n - 1] }
}));

const kilik = (seviye: "A1" | "A2", unite: number): Paket => ({
  surum: 1, seviye, unite, baslik_de: "Neu in der Stadt", hedefler_tr: ["Kendini tanıtmak", "Saate göre selamlaşmak"],
  gunler: [{ gun: 1, rol: "B + C", adimlar: [...ADIMLAR, ...CERCEVE].map((a) => a.id) }, { gun: 2, rol: "HIKAYE", adimlar: HIKAYE.map((a) => a.id) }],
  bolumler: [{ harf: "B", baslik_de: "Woher kommst du?", kb_sayfa: [12, 13], ub_sayfa: [], adimlar: ADIMLAR },
    { harf: "C", baslik_de: "Und du?", kb_sayfa: [], ub_sayfa: [], adimlar: CERCEVE },
    { harf: "HIKAYE", baslik_de: "Foto-Story", kb_sayfa: [10], ub_sayfa: [], adimlar: HIKAYE }],
  kelimeler: []
});
/** A1 kılığı (sıcak ton, yuvarlak rozet) */
export const ORNEK_KILIK_A1 = kilik("A1", 2);
/** A2 kılığı (numaralı başlık, bölüm harfi kutusu) */
export const ORNEK_KILIK_A2 = kilik("A2", 3);
