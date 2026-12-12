/** Uygulama kabuğu: giriş kapısı → profil → ilk kurulum (onboarding) → ekranlar */
import { DurumCubugu } from "./ui/durum.tsx";
import { RehberEkrani } from "./screens/Rehber.tsx";
import { GorevlerEkrani } from "./ui/gorev.tsx";
import { usePlan } from "./screens/Yol.tsx";
import { GunKapisi, HaftaSonucEkrani, HaftaTekrarEkrani, HaftaTestiEkrani } from "./screens/HaftaTesti.tsx";
import { dondurmaKontrol } from "./services/gorev.ts";
import { probeProvider } from "./services/ai.ts";
import { CallScreen as Call } from "./screens/Call.tsx";
import { M1Gun, MedyaEkrani } from "./screens/Medya.tsx";
import { DersEkrani } from "./screens/Ders.tsx";
import { ProvaEkrani } from "./screens/Prova.tsx";
import { OkumaEkrani } from "./screens/Okuma.tsx";
import { SozlukEkrani } from "./screens/Sozluk.tsx";
import { KalipEkrani } from "./screens/Kalip.tsx";
import { YolEkrani } from "./screens/Yol.tsx";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Assessment, ContentIndex, Profile } from "@dw/shared";
import { Ctx, KOKLER, LEARNING_ROUTES, parseHash, tamEkran, yeniAdres, type AppCtx, type Route, type SonucSecenek } from "./state.ts";
import POLICY from "./policy.json" with { type: "json" };
import { SonucSatiri, sonucKur, sonucSil } from "./ui/sonuc.tsx";

const BILDIRIM = POLICY.bildirim;
import { gezinmeGecis } from "./services/gezinme.ts";
import { auth, type AuthUser } from "./services/auth.ts";
import { createApi } from "./services/api.ts";
import { SesDeneme } from "./screens/SesDeneme.tsx";
import { CanliDeneme } from "./ui/canli/CanliDeneme.tsx";
import { loadIndex, within, loadWorld } from "./services/content.ts";
import { getProfile, latestPlacement, saveProfile } from "./data/db.ts";
import { setLearning, startFocus, updateFocusConfig } from "./services/focusRuntime.ts";
import { setBaslangicHizi, setKarakterler, setOgrenciHitap, setYavasOran, yerelSesleriYukle } from "./services/speech.ts";
import { efektAyar, sesKilidiAc, ustUsteSifirla } from "./services/efekt.ts";
import { kullanimIzle } from "./services/kullanim.ts";
import { TabBar, Loading, KabukYukleniyor, ErrorPanel, sekme, useAcilisBekle } from "./ui/components.tsx";
import { acilis, TEMA_ANAHTARI } from "./core/acilis.ts";
import { ErrorBoundary, recordError } from "./ui/ErrorBoundary.tsx";
import { ensurePersist } from "./services/storage.ts";
import { tekrarOnarimiUygula } from "./services/tekrarOnarim.ts";
import { kaliciGocUygula } from "./services/kaliciGoc.ts";
import { Login } from "./screens/Login.tsx";
import { Onboarding } from "./screens/Onboarding.tsx";
import { Today } from "./screens/Today.tsx";
import { kitapYoluAcik } from "./services/kitapYol.ts";
import { DomainView } from "./screens/Learn.tsx";
import { KoyEkrani, MekanEkrani } from "./screens/Koy.tsx";
import { PlayerHome, PlayerSection } from "./screens/Player.tsx";
import { LongPressExplain } from "./ui/learn.tsx";
import { BreakOverlay, OdakEkrani } from "./screens/Today.tsx";
import { AssessRun, AssessResult } from "./screens/Assess.tsx";
import { Progress } from "./screens/Progress.tsx";
import { BenEkrani } from "./screens/Ben.tsx";
import { KursumEkrani } from "./screens/Kursum.tsx";
import { HakkimdaEkrani } from "./screens/Hakkimda.tsx";
import { hakkimdaYukle } from "./services/hakkimda.ts";
import { serbestKonusAcik } from "./services/konusma.ts";
import { Garden } from "./screens/Garden.tsx";
import { ProfileView } from "./screens/Profile.tsx";
import { AyarlarEkrani } from "./screens/Ayarlar.tsx";
import { hatirlatmaKur, hatirlatmaVar } from "./services/hatirlatma.ts";
import { kabukKopruKur } from "./services/kabukKopru.ts";

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) || "";

/** eski sekme adresi (#/learn, #/progress, #/profile) yenisiyle değişir; geçmişe ikinci kayıt düşmez (PM-084 md. 3.2);
 *  kitap yolunda #/profile → #/ben/ayarlar/diger (raf ve hesap orada; K-14c) */
function adresDuzelt() { const y = yeniAdres(location.hash, kitapYoluAcik()); if (y) history.replaceState(history.state, "", y); }

function applyTheme(p: Profile) {
  const t = p.ui.theme;
  if (t === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t);
  // K-48 md. 4: sonraki açılışta ilk karede doğru tema (main.tsx okur)
  try { localStorage.setItem(TEMA_ANAHTARI, t); } catch { /* erişim yok */ }
  // Normal → iOS sistem metin boyutu (Dynamic Type); diğerleri uygulama içi ölçek (en çok %130)
  const de = document.documentElement;
  de.style.removeProperty("font-size");
  de.style.setProperty("--ts", String(p.ui.textScale));
  de.classList.toggle("dyn", p.ui.textScale === 1);
}

/** Akış ekranı (ve yalnız e2e'deki halka türleri denemesi) ayrı parçada (`import()`): ilk açılış paketine girmez
 *  (5. toplu, JS bütçesi). Servis işçisi parçayı kurulumda önbelleğe alır (sw-assets.json bütün dosyaları sayar);
 *  yüklenemezse sayfa yenilenerek yeniden denenir. */
type AkisModul = typeof import("./screens/Akis.tsx");
let akisModul: Promise<AkisModul> | null = null;
function useModul<T>(yukle: () => Promise<T>): T | null | "hata" {
  const [m, setM] = useState<T | null | "hata">(null);
  useEffect(() => {
    let canli = true;
    yukle().then((x) => { if (canli) setM(x); }, () => { if (canli) setM("hata"); });
    return () => { canli = false; };
  }, []);
  return m;
}
const yuklenemedi = <ErrorPanel message="Ekran yüklenemedi. İnternet bağlantını kontrol edip tekrar dene." onRetry={() => location.reload()} />;
function AkisRota({ day }: { day: number }) {
  const m = useModul(() => (akisModul ??= within(import("./screens/Akis.tsx")).catch((e) => { akisModul = null; throw e; })));
  return m === "hata" ? yuklenemedi : m ? <m.AkisEkrani day={day} /> : <Loading />;
}
/** yalnız e2e: bir dil noktasının durak gövdesi tek başına (`#/__dil-noktasi/<id>`; bütün tabloların telefonda sığdığı denetim) */
function DilNoktasiRota() {
  const m = useModul(() => (akisModul ??= within(import("./screens/Akis.tsx")).catch((e) => { akisModul = null; throw e; })));
  return m === "hata" ? yuklenemedi : m ? <m.DilNoktasiVitrin id={decodeURIComponent(location.hash.slice("#/__dil-noktasi/".length))} /> : <Loading />;
}
/** Seviye tespiti ve sınav günü ana paketin dışında (PM-124 md. 4.2): ilk açılışa girmez. İkisi ortak deneme kartıyla
 *  (`ui/denemeMadde.tsx`) tek parçada (`vite.config.ts` "seviye" grubu; iki parça + ortak parça toplamı 2 KB büyütüyordu).
 *  Toplam bütçedeki yer `paketInceltme` ve Firebase'in adlı yüklenmesinden (`services/firebaseYukle.ts`). */
type SeviyeModul = typeof import("./screens/Seviye.tsx");
let seviyeModul: Promise<SeviyeModul> | null = null;
const seviyeYukle = () => (seviyeModul ??= within(import("./screens/Seviye.tsx")).catch((e) => { seviyeModul = null; throw e; }));
function SeviyeRota({ ekran }: { ekran: "tespit" | "rapor" | "plan" }) {
  const m = useModul(seviyeYukle);
  return m === "hata" ? yuklenemedi : m ? (ekran === "rapor" ? <m.TespitRaporu /> : ekran === "plan" ? <m.TespitPlanAra /> : <m.TespitEkrani />) : <Loading />;
}
type SinavModul = typeof import("./screens/Sinav.tsx");
let sinavModul: Promise<SinavModul> | null = null;
function SinavRota({ day, bolum }: { day: number; bolum?: string }) {
  const m = useModul(() => (sinavModul ??= within(import("./screens/Sinav.tsx")).catch((e) => { sinavModul = null; throw e; })));
  return m === "hata" ? yuklenemedi : m ? <m.SinavEkrani day={day} bolum={bolum} /> : <Loading />;
}
/** K-4 kitap dersi ayrı parçada: ilk açılış paketine girmez */
type KitapModul = typeof import("./screens/Kitap.tsx");
let kitapModul: Promise<KitapModul> | null = null;
function KitapRota({ r }: { r: Extract<Route, { name: "kitap" }> }) {
  if (r.bolum === "") return <UniteRota seviye={r.seviye} unite={r.unite} />;
  if (r.bolum === "sinif") return <SinifRota seviye={r.seviye} unite={r.unite} />;
  return <KitapDersRota r={r} />;
}
function KitapDersRota({ r }: { r: Extract<Route, { name: "kitap" }> }) {
  const m = useModul(() => (kitapModul ??= within(import("./screens/Kitap.tsx")).catch((e) => { kitapModul = null; throw e; })));
  return m === "hata" ? yuklenemedi : m ? <m.KitapEkrani seviye={r.seviye} unite={r.unite} bolum={r.bolum} destek={r.destek} gun={r.gun} /> : <Loading />;
}
/** K-5 kitap yolu (Yol haritası, Bugün'ün dersi, ilerleme yedeği) ayrı parçada; bayrak kapalıyken hiç yüklenmez */
type KitapYolModul = typeof import("./screens/KitapYol.tsx");
let kitapYolModul: Promise<KitapYolModul> | null = null;
const kitapYolYukle = () => (kitapYolModul ??= within(import("./screens/KitapYol.tsx")).catch((e) => { kitapYolModul = null; throw e; }));
function KitapYolRota({ ekran }: { ekran: "yol" | "bugun" }) {
  const m = useModul(kitapYolYukle);
  return m === "hata" ? yuklenemedi : m ? (ekran === "yol" ? <m.KitapHaritasi /> : <m.KitapBugun />) : <Loading />;
}
/** K-6c2 Kelime Bahçesi ve günlük ısınma ayrı parçada */
type IsinmaModul = typeof import("./ui/kitap/tekrar/Isinma.tsx");
let isinmaModul: Promise<IsinmaModul> | null = null;
function IsinmaRota() {
  const m = useModul(() => (isinmaModul ??= within(import("./ui/kitap/tekrar/Isinma.tsx")).catch((e) => { isinmaModul = null; throw e; })));
  return m === "hata" ? yuklenemedi : m ? <m.Isinma /> : <Loading />;
}
/** K-5 ünite ekranı `#/kitap/<seviye>/<unite>` */
function UniteRota({ seviye, unite }: { seviye: string; unite: number }) {
  const m = useModul(kitapYolYukle);
  return m === "hata" ? yuklenemedi : m ? <m.UniteEkrani seviye={seviye} unite={unite} /> : <Loading />;
}
/** K-14b kitap yolu Köy ve Mekân ayrı parçada; bayrak kapalıyken hiç yüklenmez */
type KoyKitapModul = typeof import("./ui/koy/KoyKitap.tsx");
let koyKitapModul: Promise<KoyKitapModul> | null = null;
function KoyKitapRota({ ekran, id = "", serbest }: { ekran: "koy" | "mekan" | "konusma"; id?: string; serbest?: boolean }) {
  const m = useModul(() => (koyKitapModul ??= within(import("./ui/koy/KoyKitap.tsx")).catch((e) => { koyKitapModul = null; throw e; })));
  return m === "hata" ? yuklenemedi : !m ? <Loading /> : ekran === "koy" ? <m.KoyKitapEkrani /> : ekran === "mekan" ? <m.KoyMekanEkrani id={id} /> : <m.KoyKonusmaEkrani id={id} serbest={serbest} />;
}
/** K-26 sınıf kipi `#/kitap/<seviye>/<unite>/sinif`: numarayla alıştırma kartı (yalnız okur) */
function SinifRota({ seviye, unite }: { seviye: string; unite: number }) {
  const m = useModul(() => within(import("./ui/kitap/sinif/Sinif.tsx")));
  return m === "hata" ? yuklenemedi : m ? <m.SinifEkrani seviye={seviye} unite={unite} /> : <Loading />;
}
function HalkaTurRota() {
  const m = useModul(() => within(import("./screens/HalkaTurDeneme.tsx")));
  return m === "hata" ? yuklenemedi : m ? <m.HalkaTurDeneme /> : <Loading />;
}

export function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setP] = useState<Profile | null>(null);
  // öğrencinin satırları hitaba göre seslendirilir; Profil'de değişince hemen (PM-064, inceleme #117 P1-4)
  useEffect(() => { setOgrenciHitap(profile?.address); }, [profile?.address]);
  // PM-148 karar 2: "Kendim hakkında" değerleri bellekte (persona yuvaları); yalnız cihazda
  useEffect(() => { if (user) void hakkimdaYukle().catch(() => undefined); }, [user]);
  const [index, setIndex] = useState<ContentIndex | null>(null);
  const [indexError, setIndexError] = useState<string | null>(null);
  const [placement, setPlacement] = useState<Assessment | undefined>();
  // K-48 md. 5: eski adres ilk çizimden önce düzeltilir (ara ekran çizilmez)
  const [route, setRoute] = useState<Route>(() => { adresDuzelt(); return parseHash(location.hash); });
  const [bildirim, setBildirim] = useState<string | null>(null);
  const [authSlow, setAuthSlow] = useState(false);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  // K-48: açılış kapısı. Kabuk ilk kararını verdi; giriş yapmış öğrencide içerik dizini (ya da hatası) gelmeden perde kalkmaz
  // (dizinsiz Bugün bir an başka ekran çiziyordu). Ekranların kendi bekleyişleri Loading/LoadingCard/KabukYukleniyor ile tutar.
  useEffect(() => { acilis.basla(); }, []);
  useAcilisBekle(!!user && !index && !indexError, "dizin");
  // #58 B7: Profil'deki dinleme başlangıç hızı ses servisine
  useEffect(() => { if (profile) setBaslangicHizi(profile.listening.startSpeed); }, [profile?.listening.startSpeed]);
  useEffect(() => { if (profile) setYavasOran(profile.listening.slowRate); }, [profile?.listening.slowRate]);
  // Kabuk 1.5 (PM 7042267632): kabukta iPhone'un kendi sesleri (yoksa web yolu sürer)
  // ses listesi uygulama öne her gelişinde yeniden alınır: arada indirilen ya da silinen ses, eklentinin dizinini kaydırmasın (inceleme #164 P1-1)
  useEffect(() => {
    void yerelSesleriYukle();
    const yenile = () => { if (document.visibilityState === "visible") void yerelSesleriYukle(); };
    document.addEventListener("visibilitychange", yenile);
    return () => document.removeEventListener("visibilitychange", yenile);
  }, []);
  // K-16 A: kabuk köprüsü (bildirim düğmeleri, klavye, durum çubuğu, rozet); kabuk yoksa web yedekleri
  useEffect(() => { kabukKopruKur(); }, []);
  // günlük hatırlatma (PM-121 md. 3.3): açılıştan kısa süre sonra ve uygulama arka plana geçerken 7 günlük pencere yeniden kurulur
  const hedefDk = profile?.focus.dailyGoalMin;
  useEffect(() => {
    if (hedefDk === undefined || !hatirlatmaVar()) return;
    const t = setTimeout(() => void hatirlatmaKur(hedefDk), 2500);
    const arka = () => { if (document.visibilityState === "hidden") void hatirlatmaKur(hedefDk); };
    document.addEventListener("visibilitychange", arka);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", arka); };
  }, [hedefDk]);
  // Şölen 1 (#58 B10): efekt sesleri ve kutlamalar Profil'den
  useEffect(() => { if (profile) efektAyar(profile.ui); }, [profile?.ui.sfx, profile?.ui.celebrations]);

  useEffect(() => {
    // ekran değişince "üst üste" sayacı sıfırlanır (inceleme #87 P2)
    // eski sekme adresi (#/learn, #/progress, #/profile) yenisiyle değişir; geçmişe ikinci kayıt düşmez (PM-084 md. 3.2)
    // kitap yolunda #/profile → #/ben/ayarlar/diger (raf ve hesap orada; K-14c)
    const duzelt = adresDuzelt;
    // gezinme kuralı (PM-133): giriş noktası her adres değişiminde, ekran çizilmeden önce kaydedilir
    const on = (e: HashChangeEvent) => { duzelt(); gezinmeGecis(new URL(e.oldURL).hash, location.hash); ustUsteSifirla(); setRoute(parseHash(location.hash)); };
    duzelt();
    gezinmeGecis(null, location.hash);
    addEventListener("hashchange", on);
    // ilk çizimle dinleyici arasında adres değiştiyse kaçmasın (açılışta hemen başka sekmeye geçilince eski ekran kalıyordu)
    setRoute(parseHash(location.hash));
    // iOS: efekt sesi için ses bağlamı ilk dokunuşta açılır (inceleme #87 P2)
    // dinleyici kalır: ilk dokunuş etkinleştirme sayılmayabilir (iOS'ta touchend sayılır, pointerdown sayılmaz) ve ses sonradan
    // açılabilir; ses bağlamı çalışınca sesKilidiAc hemen döner (inceleme #87 2. tur)
    const kilit = () => sesKilidiAc();
    addEventListener("pointerdown", kilit, true); addEventListener("touchend", kilit, true);
    // #58 B3: yerel kullanım ölçümü (açılış, adımın bitirildiği ya da bırakıldığı nokta; cihazdan çıkmaz)
    const izBitir = kullanimIzle(() => parseHash(location.hash));
    auth.ready.then(() => { setUser(auth.current()); setAuthReady(true); }).catch(() => setAuthReady(true));
    // inceleme #43 P1-3: giriş durumu 8 sn'de gelmezse öğrenci sonsuz "Yükleniyor"da kalmaz
    const slow = setTimeout(() => setAuthSlow(true), 8000);
    auth.ready.then(() => clearTimeout(slow), () => clearTimeout(slow));
    const off = auth.onChange((u) => setUser(u));
    // beklenmeyen hata yalnızca cihazda kaydedilir (A12; dışarı gönderilmez)
    const onErr = (e: ErrorEvent) => recordError("window", e.error ?? e.message);
    const onRej = (e: PromiseRejectionEvent) => recordError("promise", e.reason);
    addEventListener("error", onErr); addEventListener("unhandledrejection", onRej);
    return () => { izBitir(); removeEventListener("hashchange", on); removeEventListener("pointerdown", kilit, true); removeEventListener("touchend", kilit, true); removeEventListener("error", onErr); removeEventListener("unhandledrejection", onRej); off(); };
  }, []);

  useEffect(() => {
    if (!user) return;
    setProfileErr(null);
    (async () => {
      const p = await getProfile();
      applyTheme(p);
      // #352 takip notu (7267606202): eski `akis@<gün>` girdileriyle yanlış "kalıcı" işaretlenen kartların işareti kalkar; tek seferlik,
      // sürümlü, sessiz. #353 P2-4: ekranlar (Akış, Bahçe) kartları yüklemeden ÖNCE beklenir; göç bitmeden bellekte eski kart kopyası
      // olamaz, sonradan yazılıp `durable: true`yu geri getiremez. Göç tek IndexedDB işlemi, hata fırlatmaz (hata olursa sonraki açılışta)
      await kaliciGocUygula();
      setP(p);
      // veri güvenliği (A12): kurulum bittiyse tarayıcıdan kalıcı depolama iste (yer darlığında silinmesin)
      if (p.onboardedAt) void ensurePersist();
      // D-1 P0-1 onarımı (PM kararı): eski koddaki sahte "doğru" tekrar kayıtlarının kartları tekrar sırasına; tek seferlik, sessiz, engellemez
      void tekrarOnarimiUygula();
      setPlacement(await latestPlacement());
      await startFocus(p);
      // seri dondurma açılışta (Bugün açılmasa da; inceleme #108 P2): dün boş kaldıysa ve hak varsa seri korunur, söylenir
      if (p.onboardedAt) void dondurmaKontrol().then((g) => { if (g) toast("Dün çalışamadın; seri dondurma hakkın serini korudu."); });
    })().catch((e) => { recordError("profil", e); setProfileErr("Profilin bu cihazdan okunamadı."); });
    within(loadIndex()).then(setIndex).catch((e) => setIndexError(String(e.message || e)));
    // PM-064: karakterlerin sesi (cinsiyet, sıra) — dünya yoksa cihaz sesiyle tek ses
    void loadWorld().then((w) => { if (w) setKarakterler(w.characters.map((c) => ({ id: c.id, name: c.name, ses: c.ses }))); });
  }, [user?.uid]);

  // section: Player, seviye: TespitEkrani kendisi bildirir (giriş ekranı öğrenme sayılmaz; PM-127 md. 2.3–2.4)
  useEffect(() => { if (route.name !== "section" && route.name !== "seviye") setLearning(LEARNING_ROUTES.has(route.name), route.name === "assess" ? "assess" : "vocab"); window.scrollTo(0, 0); }, [route]);

  const api = useMemo(() => createApi({ base: API_BASE, token: (f) => auth.idToken(f) }), []);
  useEffect(() => { void probeProvider(api); }, [api]);
  // PM-186 K2 + #343 2. tur (PM kararları): iki tür bildirim.
  // BİLGİ (toast): yüzen balon, yalnız sekme sayfalarında (Bugün/Yol/Köy/Ben); ders/akış ekranına taşınmaz; policy süresinde ya da dokununca kapanır.
  // İŞLEM SONUCU (sonuc): yüzmez; eylem çubuğunun içinde ya da başlığın altında akışta şerit (ui/sonuc.tsx); doğduğu rotaya bağlı;
  // başarı policy süresinde solar, hata kendiliğinden kapanmaz ve "Tekrar dene" taşır.
  const bildirimT = useRef<ReturnType<typeof setTimeout>>();
  const bildirimKapat = () => { clearTimeout(bildirimT.current); setBildirim(null); };
  const toast = (m: string) => { clearTimeout(bildirimT.current); setBildirim(m); bildirimT.current = setTimeout(() => setBildirim(null), BILDIRIM.bilgi_ms); };
  const sonucT = useRef<ReturnType<typeof setTimeout>>(); const sonucN = useRef(0);
  const sonuc = (m: string, o?: SonucSecenek) => {
    clearTimeout(sonucT.current); const n = ++sonucN.current;
    sonucKur({ m, hata: !!o?.hata, rota: location.hash, tekrar: o?.tekrar, n });
    if (!o?.hata) sonucT.current = setTimeout(() => sonucSil(n), BILDIRIM.sonuc_ms);
  };
  // işlem sonucu doğduğu ekrana bağlı: başka rotaya geçilince silinir (geri dönünce eski mesaj belirmez).
  // bilgi balonu ilk göründüğü sekme sayfasına bağlı: başka sayfaya geçilince silinir (Hakkımda'daki giriş alanının üstüne taşınmaz)
  const bilgiRota = useRef<string | null>(null);
  useEffect(() => {
    sonucSil();
    if (bilgiRota.current !== null && bilgiRota.current !== location.hash) bildirimKapat();
  }, [route]);
  useEffect(() => { bilgiRota.current = bildirim && profile?.onboardedAt && !tamEkran(route.name) ? bilgiRota.current ?? location.hash : null; });
  // yüzen bilgi balonu görünürken sayfanın alt boşluğu onun yüksekliği kadar büyür
  useEffect(() => {
    const kok = document.documentElement; const t = document.querySelector<HTMLElement>("[data-test=bildirim]");
    if (!t) { kok.style.removeProperty("--bildirim-h"); return; }
    const olc = () => kok.style.setProperty("--bildirim-h", `${Math.ceil(t.getBoundingClientRect().height) + 8}px`);
    olc();
    // gözlemci içinden ölçü yazmak WebKit'te "ResizeObserver loop" sayfa hatası verir (KAPI toplu u): bir sonraki karede, kare başına bir kez
    let kare = 0;
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { if (!kare) kare = requestAnimationFrame(() => { kare = 0; olc(); }); }) : null; ro?.observe(t);
    return () => { ro?.disconnect(); cancelAnimationFrame(kare); };
  }, [bildirim, route]);

  if (!authReady) return <main class="app notabs">{authSlow
    ? <ErrorPanel message="Giriş bilgisi şu an doğrulanamadı. İnternet bağlantını kontrol edip tekrar dene." onRetry={() => location.reload()} />
    : <KabukYukleniyor />}</main>;
  if (!user) return <Login />;
  if (!profile) return <main class="app notabs">{profileErr ? <ErrorPanel message={`${profileErr} Verin silinmedi; tekrar dene.`} onRetry={() => location.reload()} /> : <KabukYukleniyor text="Profil yükleniyor…" />}</main>;

  const ctx: AppCtx = {
    user, profile, index, indexError, placement, api, route, toast, sonuc,
    setProfile: async (p) => { const first = !profile.onboardedAt && !!p.onboardedAt; const v = await saveProfile(p); applyTheme(v); setP(v); updateFocusConfig(v); if (first) void ensurePersist(); },
    refreshPlacement: async () => setPlacement(await latestPlacement())
  };

  let screen;
  if (!profile.onboardedAt || route.name === "onboarding") screen = <Onboarding />;
  else switch (route.name) {
    case "koy": screen = kitapYoluAcik() ? <KoyKitapRota ekran="koy" /> : <KoyEkrani />; break;
    case "mekan": screen = <MekanEkrani key={route.id} id={route.id} />; break;
    case "koyMekan": screen = <KoyKitapRota key={route.id} ekran="mekan" id={route.id} />; break;
    case "koyKonusma": screen = <KoyKitapRota key={location.hash} ekran="konusma" id={route.id} serbest={route.serbest} />; break;
    case "domain": screen = <DomainView id={route.id} />; break;
    case "scenario": screen = <PlayerHome id={route.id} />; break;
    case "section": screen = <PlayerSection id={route.id} section={route.section} />; break;
    // Ben (PM-084 md. 5); eski İlerlemem "Çalışma düzenim" olarak #/ben/duzen'de
    case "ben": screen = <BenEkrani />; break;
    case "benDuzen": screen = <Progress />; break;
    case "benKurs": screen = <KursumEkrani />; break;
    // PM-135 ek 14: serbest konuşma bayrağıyla birlikte açılır (inceleme #286 P1-7)
    case "benHakkimda": screen = serbestKonusAcik() ? <HakkimdaEkrani /> : <BenEkrani />; break;
    // K-14c: kitap yolunda hedef 14 Ayarlar; raf ve "diğer" eski ekranın yalın hâli; bayrak kapalıyken eski ekran aynen
    case "profile": screen = !kitapYoluAcik() ? <ProfileView /> : route.bolum ? <ProfileView yalin /> : <AyarlarEkrani />; break;
    case "assess": screen = <AssessRun />; break;
    case "assessResult": screen = <AssessResult id={route.id} />; break;
    case "call": screen = <Call id={route.id} />; break;
    case "garden": screen = route.day ? <GunKapisi key={location.hash} day={route.day}><Garden key={route.day} day={route.day} /></GunKapisi> : <Garden key={0} day={route.day} />; break;
    case "isinma": screen = <IsinmaRota key={location.hash} />; break;
    case "yol": screen = kitapYoluAcik() ? <KitapYolRota ekran="yol" /> : <YolEkrani />; break;
    case "ders": screen = <DersEkrani key={route.id} id={route.id} />; break;
    case "prova": screen = <GunKapisi key={location.hash} day={route.day}><ProvaEkrani key={route.day} day={route.day} /></GunKapisi>; break;
    case "okuma": screen = <GunKapisi key={location.hash} day={route.day}><OkumaEkrani key={route.day} day={route.day} /></GunKapisi>; break;
    case "sozluk": screen = <SozlukEkrani q={route.q} id={route.id} harita={route.harita} />; break;
    case "ses": screen = <SesDeneme />; break;
    case "canliDeneme": screen = <CanliDeneme />; break;
    case "kalip": screen = <KalipEkrani key={route.id ?? "-"} id={route.id} />; break;
    case "m1day": screen = <GunKapisi key={location.hash} day={route.day}><M1Gun day={route.day} /></GunKapisi>; break;
    case "rehber": screen = <RehberEkrani day={route.day} />; break;
    case "gorevler": screen = <GorevlerRota />; break;
    case "odak": screen = <OdakEkrani />; break;
    case "akis": screen = <GunKapisi key={location.hash} day={route.day}><AkisRota key={route.day} day={route.day} /></GunKapisi>; break;
    case "hafta": screen = <HaftaTestiEkrani key={`${route.hafta}${route.kisayol ? "b" : ""}`} hafta={route.hafta} kisayol={route.kisayol} />; break;
    case "haftaSonuc": screen = <HaftaSonucEkrani key={route.hafta} hafta={route.hafta} />; break;
    case "sinav": screen = <GunKapisi key={location.hash} day={route.day}><SinavRota key={location.hash} day={route.day} bolum={route.bolum} /></GunKapisi>; break;
    case "haftaTekrar": screen = <HaftaTekrarEkrani key={location.hash} hafta={route.hafta} gunler={route.gunler} />; break;
    case "seviye": screen = <SeviyeRota key="tespit" ekran="tespit" />; break;
    case "seviyeRapor": screen = <SeviyeRota key="rapor" ekran="rapor" />; break;
    case "seviyePlan": screen = <SeviyeRota key="plan" ekran="plan" />; break;
    case "seviyeTekrar": screen = <HaftaTekrarEkrani key={location.hash} hafta={0} gunler={route.gunler} seviye />; break;
    case "m1medya": screen = <GunKapisi key={location.hash} day={route.day}><MedyaEkrani key={`${route.id}:${route.tur ?? ""}`} day={route.day} id={route.id} tur={route.tur} /></GunKapisi>; break;
    case "kitap": screen = <KitapRota key={location.hash} r={route} />; break;
    // yalnız e2e: AK-10 3. adımın iki türü, ekran (4. adım) gelene kadar (üretimde bu dal ve modül paketten düşer)
    default: screen = import.meta.env.MODE === "e2e" && location.hash === "#/__crash" ? <Crash /> : import.meta.env.MODE === "e2e" && location.hash.startsWith("#/__halka-turleri") ? <HalkaTurRota key={location.hash} /> : import.meta.env.MODE === "e2e" && location.hash.startsWith("#/__dil-noktasi/") ? <DilNoktasiRota key={location.hash} /> : kitapYoluAcik() ? <KitapYolRota ekran="bugun" /> : <Today />;
  }
  // tam ekran akışta (ders, sınav, tespit …) sekme çubuğu yok; tek çıkış X / geri (PM-133 md. 4)
  const tabs = !!profile.onboardedAt && !(import.meta.env.MODE === "e2e" && (location.hash.startsWith("#/__halka-turleri") || location.hash.startsWith("#/__dil-noktasi/"))) && !tamEkran(route.name) && (!kitapYoluAcik() || KOKLER.has(route.name));
  return (
    <Ctx.Provider value={ctx}>
      <main class={`app${tabs ? "" : " notabs"}`}>{tabs && route.name === "today" && <DurumCubugu />}<SonucSatiri yer="kok" /><ErrorBoundary resetKey={location.hash}>{screen}</ErrorBoundary></main>
      {tabs && <TabBar route={route} />}
      <LongPressExplain />
      {LEARNING_ROUTES.has(route.name) && <BreakOverlay />}
      {bildirim && tabs && <div class="toast" role="status" data-test="bildirim" data-tur="bilgi" tabIndex={0} onClick={bildirimKapat}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " " || e.key === "Escape") bildirimKapat(); }}>{bildirim}</div>}
    </Ctx.Provider>
  );
}

/** yalnızca e2e: hata sınırını sınamak için bilerek hata veren ekran */
function Crash(): never { throw new Error("e2e: bilerek hata"); }

/** Görevler sayfası günün planıyla (bugün kayıt adımı yoksa dikte/sesli görev seçilmez) */
function GorevlerRota() { const { plan } = usePlan(); return <GorevlerEkrani plan={plan} />; }
