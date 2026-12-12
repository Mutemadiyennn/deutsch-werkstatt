/**
 * K-48 açılış kapısı: uygulama açılırken öğrenci tek perde görür (index.html `#perde`, kabuğun açılış rengi + söz markası),
 * perde ilk ekran BİTMİŞ çizilene dek kalkmaz. Kalkma koşulu tek yerde: açılış sürerken bekleyen her parça (giriş, profil,
 * içerik dizini, tembel ekran parçası, ilk ekranın ilk verisi) kapıyı tutar; tutan kalmayınca, iki kare sonra hâlâ kimse
 * tutmuyorsa kapı açılır (aynı turda biri bırakıp öbürü tutarsa perde arada kalkmaz). Kapı bir kez açılır; sonra tutmak
 * etkisizdir (uygulama içi geçişler bu kapının işi değil). Yapay bekletme yok: hazır olan an açılır.
 * Saf mantık: zamanlayıcı dışarıdan verilir (birim testinde elle, tarayıcıda requestAnimationFrame).
 */

/** Uygulamanın öğrenciye görünen adı (sahibi, 11 Aralık). Adresler, depo adı, yedek biçimi (`format`/`tur`) ve `appId` değişmez. */
export const UYGULAMA_ADI = "Alps Deutsch";
/** İndirilen yedek dosyasının adı; içe alırken ad bakılmaz (eski "deutsch-werkstatt-…" adlı dosyalar da açılır) */
export const yedekDosyaAdi = (tur: "yedek" | "ilerleme", tarih: string) => `alps-deutsch-${tur}-${tarih.slice(0, 10)}.json`;

/** Seçili temanın cihazdaki küçük kopyası (localStorage): "light" | "dark" | "auto" */
export const TEMA_ANAHTARI = "dw:tema";

export type Kare = (f: () => void) => void;
export type AcilisKapisi = {
  /** Kapıyı tutar; dönen işlev bırakır (iki kez çağrılması zararsız). Kapı açıldıysa etkisiz. */
  tut(ad: string): () => void;
  /** Kabuk kendi ilk kararını verdi (giriş/profil dalı seçildi); bundan önce tutan olmasa da kapı açılmaz */
  basla(): void;
  acik(): boolean;
  /** Açılınca bir kez çağrılır (açıldıysa hemen) */
  acilinca(f: () => void): void;
  /** Hâlâ tutanların adları (tanı ve test için) */
  tutanlar(): string[];
  /** Kapıyı koşulsuz açar (üst sınır; takılan bir parça perdeyi sonsuza dek tutmasın) */
  zorla(): void;
};

export function acilisKapisiKur(kare: Kare): AcilisKapisi {
  const tutan = new Map<number, string>();
  let sira = 0, basladi = false, acildi = false, bakiliyor = false;
  const dinleyen: (() => void)[] = [];
  const ac = () => {
    if (acildi) return;
    acildi = true; tutan.clear();
    for (const f of dinleyen.splice(0)) f();
  };
  // tutan kalmadı: iki kare bekle (bırakan parçanın yerine gelen parça aynı çizimde tutar), hâlâ boşsa aç
  const bak = () => {
    if (acildi || !basladi || tutan.size || bakiliyor) return;
    bakiliyor = true;
    kare(() => kare(() => { bakiliyor = false; if (!tutan.size && basladi) ac(); else bak(); }));
  };
  return {
    tut(ad) {
      if (acildi) return () => {};
      const id = ++sira; tutan.set(id, ad);
      return () => { if (tutan.delete(id)) bak(); };
    },
    basla() { basladi = true; bak(); },
    acik: () => acildi,
    acilinca(f) { if (acildi) f(); else dinleyen.push(f); },
    tutanlar: () => [...tutan.values()],
    zorla: ac
  };
}

// bir kare: requestAnimationFrame ile 16 ms'lik zamanlayıcıdan hangisi önce gelirse (arka planda ya da kare hızı kısılmış
// tarayıcıda rAF gecikir; perde boşuna beklemesin)
const kareTarayici: Kare = (f) => {
  let oldu = false; const bir = () => { if (!oldu) { oldu = true; f(); } };
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(bir);
  setTimeout(bir, 16);
};
/** Uygulamanın tek açılış kapısı */
export const acilis: AcilisKapisi = acilisKapisiKur(kareTarayici);
