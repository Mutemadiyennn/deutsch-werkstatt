/**
 * Sahte örnek ünite (K-3): şema, denetleyici ve uygulama testleri için. Cümleler bu depo için yazıldı; hiçbir kitaptan değildir.
 * 2 bölüm, 11 gövde türünün her biri en az bir adımda; dört kulvar payı sınırların içinde. Dışa aktarımda yok (yalnız testler).
 */
import type { Paket } from "./kitap.ts";
import type { KitapDenetleSecenek } from "./kitapDenetle.ts";

export const KITAP_ORNEK: Paket = {
  surum: 1, seviye: "A2", unite: 1, baslik_de: "Probe-Einheit: Unterwegs",
  hedefler_tr: ["Buluşma yeri ve saatini sormak", "Yardım istemek"],
  gunler: [
    { gun: 1, rol: "A", adimlar: ["kb-01-A-1a", "kb-01-A-1b"] },
    { gun: 2, rol: "B", adimlar: ["kb-01-A-2", "kb-01-A-3"] },
    { gun: 3, rol: "C", adimlar: ["ub-01-1.1", "ek-01-A-01"] },
    { gun: 4, rol: "D", adimlar: ["kb-01-A-4"] },
    { gun: 5, rol: "dil bilgisi + ses", adimlar: ["kb-01-B-1", "ek-01-B-01"] },
    { gun: 6, rol: "pekiştirme", adimlar: ["ub-01-2.1"] },
    { gun: 7, rol: "test", adimlar: ["kb-01-B-2"] }
  ],
  bolumler: [
    {
      harf: "A", baslik_de: "Am Bahnhof", kb_sayfa: [8, 9], ub_sayfa: [4],
      adimlar: [
        { id: "kb-01-A-1a", kaynak: "kb", sayfa: 8, kutu: [0.05, 0.1, 0.9, 0.3], evre: "isinma", kulvar: "girdi", sure_sn: 120,
          yonerge_tr: "Resme bak ve kuralı oku.", govde: { tur: "bilgi", metin_tr: "Saat sorarken \"Wann?\" ile başlanır." } },
        { id: "kb-01-A-1b", kaynak: "kb", sayfa: 8, evre: "girdi", kulvar: "girdi", sure_sn: 180,
          yonerge_de: "Hören Sie und kreuzen Sie an.", yonerge_tr: "Dinle ve doğru şıkkı seç.",
          medya: { ses: "a2/ses/kb-1-02.mp3", dokum_de: "Der Zug kommt um acht Uhr. Wir treffen uns am Bahnhof." },
          govde: { tur: "sec", ogeler: [{ no: "1", soru_de: "Wann kommt der Zug?", secenekler: ["um sieben Uhr", "um acht Uhr"], dogru: [1] }] } },
        { id: "kb-01-A-2", kaynak: "kb", sayfa: 9, evre: "kesfet", kulvar: "dil", sure_sn: 150, yonerge_tr: "Boşlukları doldur.",
          govde: { tur: "bosluk", ogeler: [{ no: "a", once: "Wir treffen", sonra: "am Bahnhof.", kabul: ["uns"] }, { no: "b", once: "Der Zug", sonra: "um acht Uhr.", kabul: ["kommt"] }], havuz: ["uns", "kommt", "geht"] } },
        { id: "kb-01-A-3", kaynak: "kb", sayfa: 9, evre: "alistir", kulvar: "dil", sure_sn: 120, yonerge_tr: "Eşleştir.",
          govde: { tur: "esle", sol: ["der Zug", "der Bahnhof"], sag: ["tren", "istasyon"], ciftler: [[0, 0], [1, 1]] } },
        { id: "ub-01-1.1", kaynak: "ub", sayfa: 4, evre: "alistir", kulvar: "dil", sure_sn: 120, yonerge_tr: "Cümleyi sırala.",
          govde: { tur: "sirala", parcalar: ["uns", "Wir", "treffen", "am Bahnhof."], dogru: [1, 2, 0, 3] } },
        { id: "ek-01-A-01", kaynak: "ek", evre: "otomatik", kulvar: "akicilik", sure_sn: 120, yonerge_tr: "Dinle ve tekrarla.",
          medya: { ses: "a2/ses/kb-1-03.mp3" }, govde: { tur: "tekrarla", satirlar: ["Kannst du mir bitte helfen?"] } },
        { id: "kb-01-A-4", kaynak: "kb", sayfa: 9, evre: "uret", kulvar: "uretim", sure_sn: 240, yonerge_tr: "Arkadaşınla buluşma ayarla.",
          uyarlama: { neden: "esli", not_tr: "Partnerin rolünü uygulama oynar." },
          govde: { tur: "partner", durum_tr: "Arkadaşın şehre geliyor; buluşma yeri ve saatini ayarlıyorsunuz.", rol_ogrenci_tr: "Saati ve yeri sor.",
            rol_partner_tr: "Trenin saatini söyle.", acilis_de: "Kannst du mir bitte helfen?", hedef_kalip_de: ["Wann kommt …?", "Wir treffen uns …"], en_az_tur: 3 } }
      ]
    },
    {
      harf: "B", baslik_de: "Unterwegs in der Stadt", kb_sayfa: [10], ub_sayfa: [5, 6],
      adimlar: [
        { id: "kb-01-B-1", kaynak: "kb", sayfa: 10, evre: "girdi", kulvar: "girdi", sure_sn: 240, yonerge_tr: "Videoyu izle, saatleri işaretle.",
          medya: { video: "a2/video/v01.mp4", altyazi: "a2/video/v01.vtt" },
          govde: { tur: "metinde_isaretle", metin_de: "Der Bus fährt um neun Uhr. Die Bahn fährt um zehn Uhr.", hedefler: ["um neun Uhr", "um zehn Uhr"] } },
        { id: "ek-01-B-01", kaynak: "ek", evre: "otomatik", kulvar: "akicilik", sure_sn: 150, yonerge_tr: "Dinle ve yaz.",
          medya: { ses: "a2/ses/kb-1-03.mp3" }, govde: { tur: "dikte", cumleler: ["Der Bus fährt um neun Uhr."] } },
        { id: "ub-01-2.1", kaynak: "ub", sayfa: 5, evre: "uret", kulvar: "uretim", sure_sn: 300, yonerge_tr: "Arkadaşına kısa bir mesaj yaz.",
          uyarlama: { neden: "proje", not_tr: "Sınıf panosu yerine mesaj yazılır." },
          govde: { tur: "yaz", model_de: "Hallo! Wir treffen uns um acht Uhr am Bahnhof. Bis dann!", zorunlu: ["um", "am"], kalip_de: ["Wir treffen uns …"] } },
        { id: "kb-01-B-2", kaynak: "kb", sayfa: 10, evre: "uret", kulvar: "uretim", sure_sn: 180, yonerge_tr: "Sorulara sesli cevap ver.",
          uyarlama: { neden: "sinif", not_tr: "Sınıfa anlatmak yerine kayıt alınır." },
          govde: { tur: "konus", model_de: "Ich fahre mit dem Bus.", sorular_de: ["Wie fährst du in die Stadt?"] } }
      ]
    }
  ],
  kelimeler: [
    { id: "zug", de: "Zug", artikel: "der", cogul: "Züge", tr: "tren", adres: "1,A,1b", gecis: ["kb-01-A-1b", "kb-01-A-3"] },
    { id: "bahnhof", de: "Bahnhof", artikel: "der", cogul: "Bahnhöfe", tr: "istasyon", adres: "1,A,2", gecis: ["kb-01-A-2"] }
  ]
};

/** Sahte ünitenin denetim ayarı: raf dosyaları, beklenen maddeler, yasak sözcük ve ünite cümleleri */
export const KITAP_ORNEK_SECENEK: Required<KitapDenetleSecenek> = {
  beklenen: {
    maddeler: ["kb-01-A-1a", "kb-01-A-1b", "kb-01-A-2", "kb-01-A-3", "ub-01-1.1", "kb-01-A-4", "kb-01-B-1", "ub-01-2.1", "kb-01-B-2"].map((id) => ({ id })),
    sesler: ["kb-1-02", "kb-1-03"], videolar: ["v01"]
  },
  dosyalar: ["a2/ses/kb-1-02.mp3", "a2/ses/kb-1-03.mp3", "a2/video/v01.mp4", "a2/video/v01.vtt", "a2/sayfa/kb/008.webp"],
  yasak: ["yasaksoz"],
  cumleler: [
    { de: "Der Zug kommt um acht Uhr.", tr: "Tren saat sekizde geliyor." },
    { de: "Wir treffen uns am Bahnhof.", tr: "İstasyonda buluşuyoruz." },
    "Kannst du mir bitte helfen?"
  ]
};
