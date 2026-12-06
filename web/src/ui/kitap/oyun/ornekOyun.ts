/**
 * K-8b: oyunların sahte ünitesi (adres `#/kitap/ornek/4/A`). Cümleler bu proje için yazıldı; hiçbir kitaptan alınmadı.
 * Tabaka, birim ve uçtan uca testler bununla koşar; gerçek paket gizli raftan gelir.
 */
import type { Paket } from "../../../core/kitapTur.ts";

export const ORNEK_OYUN: Paket = {
  surum: 1, seviye: "A2", unite: 4,
  baslik_de: "Spiel und Spaß",
  hedefler_tr: ["Kelimeleri oyunla pekiştirmek"],
  gunler: [{ gun: 1, rol: "A", adimlar: ["ek-04-A-01", "ek-04-A-02", "ek-04-A-03"] }],
  bolumler: [
    {
      harf: "A", baslik_de: "Wörter-Rätsel", kb_sayfa: [40], ub_sayfa: [],
      adimlar: [
        { id: "ek-04-A-01", kaynak: "ek", evre: "otomatik", kulvar: "dil", sure_sn: 60,
          yonerge_tr: "[oyun: bulmaca] Harfler karışık: kelimeyi bul.",
          govde: { tur: "bosluk", ogeler: [
            { no: "1", once: "a – lfeAp", kabul: ["Apfel"] },
            { no: "2", once: "b – nzaKrlhagtenu", kabul: ["Kartenzahlung"] },
            { no: "3", once: "c – ein anderes Wort für „Feierabend“: rendBüsclhsuo", kabul: ["Büroschluss"] }
          ] } },
        { id: "ek-04-A-02", kaynak: "ek", evre: "alistir", kulvar: "dil", sure_sn: 60,
          yonerge_tr: "[oyun: bulmaca] Hecelerden kelime kur ve cümleye koy.",
          govde: { tur: "bosluk", ogeler: [
            { no: "1", once: "Am Wochenende fahren wir mit dem Zug in die", sonra: ".", kabul: ["Berge"] },
            { no: "2", once: "Im Sommer wohnen wir in einer kleinen", sonra: "am See.", kabul: ["Ferienwohnung"] }
          ] } },
        { id: "ek-04-A-03", kaynak: "ek", evre: "alistir", kulvar: "dil", sure_sn: 90,
          yonerge_tr: "[oyun: bulmaca] Harf yılanında cümleyi bul ve yaz.",
          govde: { tur: "bosluk", ogeler: [
            { no: "1", once: "WIRTREFFENUNSMORGENUMACHTUHR →", kabul: ["Wir treffen uns morgen um acht Uhr.", "Wir treffen uns morgen um acht Uhr"] }
          ] } }
      ]
    }
  ],
  kelimeler: [
    { id: "k-apfel", de: "Apfel", artikel: "der", cogul: "Äpfel", tr: "elma", adres: "4,A,1", gecis: ["ek-04-A-01"] },
    { id: "k-kartenzahlung", de: "Kartenzahlung", artikel: "die", tr: "kartla ödeme", adres: "4,A,1", gecis: ["ek-04-A-01"] }
  ]
};
