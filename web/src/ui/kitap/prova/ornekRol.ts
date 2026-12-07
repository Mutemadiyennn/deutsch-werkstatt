/**
 * Sahte ünitenin prova verisi (K-19b): `ornekUnite.ts`'in iki günü için iki sahne ve iki ünite sonu görevi.
 * Bu depo için yazıldı; hiçbir kitaptan değildir. Kişi adları uydurmadır.
 */
import type { RolDosyaT } from "../../../core/rolProva.ts";

export const ORNEK_ROL: RolDosyaT = {
  surum: 1, seviye: "A1", unite: 1, baslik_de: "Hallo!",
  sahneler: [
    {
      id: "a1-u01-kb-01-A-1", adim: "kb-01-A-1a", gun: 1, ses: null, parca: null,
      durum_tr: "Mira ile Jonas dil kursunun ilk gününde tanışıyor.",
      roller: ["Mira", "Jonas"],
      satirlar: [
        { kim: "Mira", de: "Hallo! Ich bin Mira. Und wie heißt du?", tr: "Merhaba! Ben Mira. Ya senin adın ne?", ipucu_tr: "Selam ver, adını söyle, onun adını sor." },
        { kim: "Jonas", de: "Ich heiße Jonas.", tr: "Benim adım Jonas.", ipucu_tr: "Adını söyle." },
        { kim: "Mira", de: "Woher kommst du, Jonas?", tr: "Nerelisin, Jonas?", ipucu_tr: "Nereli olduğunu sor." },
        { kim: "Jonas", de: "Ich komme aus Graz. Und du?", tr: "Graz'lıyım. Ya sen?", ipucu_tr: "Nereli olduğunu söyle, ona da sor." },
        { kim: "Mira", de: "Ich komme aus Bremen. Ich wohne jetzt hier in der Stadt und lerne jeden Abend zwei Stunden Deutsch im Kurs.", tr: "Bremenliyim. Şimdi burada, şehirde oturuyorum ve her akşam kursta iki saat Almanca öğreniyorum.", ipucu_tr: "Nereli olduğunu, nerede oturduğunu ve ne öğrendiğini söyle." },
        { kim: "Jonas", de: "Toll! Bis morgen, Mira.", tr: "Harika! Yarın görüşürüz, Mira.", ipucu_tr: "Sevindiğini söyle ve vedalaş." }
      ],
      kisisel: [
        { satir: 1, alan: "ad", de: "Ich heiße {ad}.", ipucu_tr: "Kendi adını söyle." },
        { satir: 3, alan: "sehir", de: "Ich komme aus {sehir}. Und du?", ipucu_tr: "Nereli olduğunu söyle, ona da sor." }
      ],
      sure_sn: 240
    },
    {
      id: "a1-u01-kb-01-A-5", adim: "kb-01-A-5", gun: 2, ses: null, parca: null,
      durum_tr: "Frau Berg sabah kapıda komşusu Herr Ilgaz'la karşılaşıyor.",
      roller: ["Frau Berg", "Herr Ilgaz"],
      satirlar: [
        { kim: "Frau Berg", de: "Guten Morgen, Herr Ilgaz!", tr: "Günaydın, Herr Ilgaz!", ipucu_tr: "Komşuna günaydın de." },
        { kim: "Herr Ilgaz", de: "Guten Morgen, Frau Berg. Wie geht es Ihnen?", tr: "Günaydın, Frau Berg. Nasılsınız?", ipucu_tr: "Günaydın de, nasıl olduğunu sor." },
        { kim: "Frau Berg", de: "Danke, gut. Und Ihnen?", tr: "Teşekkürler, iyiyim. Ya siz?", ipucu_tr: "İyi olduğunu söyle, ona da sor." },
        { kim: "Herr Ilgaz", de: "Auch gut, danke. Auf Wiedersehen!", tr: "Ben de iyiyim, teşekkürler. Hoşça kalın!", ipucu_tr: "Senin de iyi olduğunu söyle ve vedalaş." }
      ],
      kisisel: [],
      sure_sn: 180
    }
  ],
  gunler: { "1": "a1-u01-kb-01-A-1", "2": "a1-u01-kb-01-A-5" },
  kendi_bilgisi_gunler: [],
  unite_sonu: [
    {
      hedef_tr: "Kendimizi tanıtacağız.",
      gorev_tr: "Kendini tanıt: adın, nerelisin, nerede oturuyorsun.",
      beklenen_kalip_de: ["Ich heiße", "Ich komme aus", "Ich wohne in"],
      ornek_de: "Ich heiße Jonas. Ich komme aus Graz. Ich wohne in Linz.",
      sure_sn: 40
    },
    {
      hedef_tr: "Selamlaşıp vedalaşacağız.",
      gorev_tr: "Sabah komşunla selamlaş, nasıl olduğunu sor, sonra vedalaş.",
      beklenen_kalip_de: ["Guten Morgen", "Wie geht es Ihnen", "Danke, gut", "Auf Wiedersehen"],
      ornek_de: "Guten Morgen, Frau Berg! Wie geht es Ihnen? Danke, gut. Auf Wiedersehen!",
      sure_sn: 40
    }
  ]
};
