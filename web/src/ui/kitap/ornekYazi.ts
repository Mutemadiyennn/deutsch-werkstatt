/**
 * K-23: önceki yazı üstte (Y-kuralları y4). Üç yazma adımlı sahte ünite: ilk adımda öğrenci kısa metin yazar; ikincisi "Metnini
 * düzelt" (alan öğrencinin metniyle dolu açılır); üçüncüsü soru soru yazma, metni üstte okunur. Cümleler bu proje için yazıldı,
 * hiçbir kitaptan alınmadı. Adres: `#/kitap/ornek/5/A`.
 */
import type { Paket } from "../../core/kitapTur.ts";

export const ORNEK_YAZI: Paket = {
  surum: 1, seviye: "A2", unite: 5, baslik_de: "Mein Wochenende", hedefler_tr: ["Bugün hafta sonunu anlatmayı ve metnimizi düzeltmeyi öğreneceğiz."],
  gunler: [{ gun: 1, rol: "A", adimlar: ["ek-05-A-1", "ek-05-A-2", "ek-05-A-3"] }],
  bolumler: [{
    harf: "A", baslik_de: "Mein Wochenende", kb_sayfa: [], ub_sayfa: [],
    adimlar: [
      { id: "ek-05-A-1", kaynak: "ek", evre: "uret", kulvar: "uretim", sure_sn: 180, yonerge_tr: "Hafta sonunu üç cümleyle anlat.",
        govde: { tur: "yaz", model_de: "Am Samstag war ich im Park. Am Sonntag habe ich meine Schwester besucht. Wir haben zusammen Kuchen gegessen.",
          kalip_de: ["Am Samstag war ich …", "Am Sonntag habe ich …", "Wir haben zusammen …"] } },
      { id: "ek-05-A-2", kaynak: "ek", evre: "uret", kulvar: "uretim", sure_sn: 180, yonerge_tr: "Metnini düzelt: her cümlede fiil ikinci yerde mi?",
        govde: { tur: "yaz", onceki: "ek-05-A-1", model_de: "Am Samstag war ich im Park. Am Sonntag habe ich meine Schwester besucht. Wir haben zusammen Kuchen gegessen.",
          kalip_de: ["Am Samstag war ich …", "Am Sonntag habe ich …"] } },
      { id: "ek-05-A-3", kaynak: "ek", evre: "uret", kulvar: "uretim", sure_sn: 180, yonerge_tr: "Metnine bak ve arkadaşının sorularına cevap ver.",
        govde: { tur: "yaz", onceki: "ek-05-A-1", model_de: "Ich war im Park. Ich habe meine Schwester besucht.",
          sorular_de: ["Wo warst du am Samstag?", "Wen hast du am Sonntag besucht?"], kalip_de: ["Ich war …", "Ich habe … besucht."] } }
    ]
  }],
  kelimeler: []
};
