/** Profil ve ayarlar: odak/Pomodoro, seans planı, alan önceliği, dinleme, hedefler, görünüm, sunucu durumu, yedek, v1 arşivi */
import { Icon } from "../ui/icons.tsx";
import { useEffect, useRef, useState } from "preact/hooks";
import { Activity, type Profile } from "@dw/shared";
import { useApp } from "../state.ts";
import { auth } from "../services/auth.ts";
import { exportAll } from "../data/db.ts";
import { KullanimTablosu } from "../ui/gunsonu.tsx";
import { MedyaRafi } from "../ui/raf.tsx";
import { persistState, type PersistState } from "../services/storage.ts";
import { ACTIVITY_TR } from "../core/planner.ts";
import { ApiError, type Api } from "../services/api.ts";
import { esikTuttu, olcumHata, olcumKos, olcumSon, type OlcumDurum } from "../services/olcum.ts";
import { aiState, onAiState } from "../services/ai.ts";
import { TopBar } from "../ui/components.tsx";
import { ElleBaslangic } from "../ui/tespitDurum.tsx";
import { Kaynaklar } from "../ui/kaynaklar.tsx";
import { surumOku, type SurumBilgi } from "../services/surum.ts";

const ACTS = Activity.options.filter((a) => a !== "assess" && a !== "other");

export function ProfileView() {
  const [persist, setPersist] = useState<PersistState | undefined>();
  useEffect(() => { void persistState().then(setPersist).catch(() => {}); }, []);
  const [surum, setSurum] = useState<SurumBilgi>({ surum: null, damga: __BUILD__ });
  useEffect(() => { void surumOku(__BUILD__).then(setSurum); }, []);
  const [, tick] = useState(0);
  useEffect(() => onAiState(() => tick((n) => n + 1)), []); // sağlayıcı yoklaması sonrası yeniden çiz
  const { profile, setProfile, index, api, sonuc, user, route } = useApp();
  // Ben'deki "Fotoğraf rafı bağlı değil. Bağla" satırı (`#/ben/ayarlar/raf`) uzun sayfanın başına değil, doğrudan
  // Medya rafı kartına iner (#208 PM finali takip d). Üstteki kartlar (Kullanımım) sonradan dolar; iOS WebKit'te kaydırma
  // çapası olmadığından kart aşağı itilir (inceleme #224 P1-1): sayfa boyu değiştikçe 2 sn boyunca yeniden hizalanır,
  // öğrenci kendisi kaydırınca ya da dokununca bırakılır. Odak kartın başlığına gider (EK2; #224 P2-6).
  const raf = useRef<HTMLElement>(null);
  const rafBaslik = useRef<HTMLHeadingElement>(null);
  const rafaIn = route.name === "profile" && route.bolum === "raf";
  useEffect(() => {
    const el = raf.current;
    if (!rafaIn || !el) return;
    let bitti = false;
    const hizala = () => { if (!bitti) el.scrollIntoView({ block: "start" }); };
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(hizala) : null;
    const birak = () => { bitti = true; ro?.disconnect(); clearTimeout(t); for (const e of OLAY) removeEventListener(e, birak); };
    const OLAY = ["touchstart", "wheel", "keydown", "pointerdown"] as const;
    for (const e of OLAY) addEventListener(e, birak, { passive: true });
    const t = setTimeout(birak, 2000);
    const r = requestAnimationFrame(() => { hizala(); rafBaslik.current?.focus({ preventScroll: true }); ro?.observe(el.parentElement ?? document.body); });
    return () => { cancelAnimationFrame(r); birak(); };
  }, [rafaIn]);
  const basliklar = Object.fromEntries((index?.temel ?? []).map((t) => [t.id, t.title_tr]));
  const [srv, setSrv] = useState<string | null>(null);
  // Art arda iki değişiklik (ör. adı yazıp hemen hitabı seçmek) aynı eski kopyadan yazılırsa ikincisi birincisini siler:
  // ad kaybolur ve yapay zekâya giden metinde ad "[Name]" ile değiştirilemez (D-061; inceleme #66). Kayıtlar sıraya
  // girer ve her biri bir önceki kaydın sonucunun üstüne yazılır.
  const son = useRef<Profile>(profile);
  const sira = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => { son.current = profile; }, [profile]);
  const adZaman = useRef<ReturnType<typeof setTimeout>>();
  const adBekleyen = useRef<string | null>(null);
  const adKaydet = (v: string) => { adBekleyen.current = null; const ad = v.trim() || undefined; if (ad !== son.current.displayName) void save((p) => { p.displayName = ad; }, true); };
  // ekrandan bekleme dolmadan çıkılırsa yazılan ad yine kaydedilir
  useEffect(() => () => { clearTimeout(adZaman.current); if (adBekleyen.current !== null) adKaydet(adBekleyen.current); }, []);
  const uidKopyala = (uid: string): void => void (navigator.clipboard ? navigator.clipboard.writeText(uid) : Promise.reject(new Error("pano yok")))
    .then(() => sonuc("Hesap kimliği kopyalandı."), () => sonuc("Kopyalanamadı; kimliği seçip de kopyalayabilirsin.", { hata: true, tekrar: () => uidKopyala(uid) }));
  const save = (f: (p: Profile) => void, sessiz = false) => {
    const is = sira.current.then(async () => {
      const n = structuredClone(son.current); f(n);
      try { await setProfile(n); son.current = n; if (!sessiz) sonuc("Kaydedildi"); } catch { sonuc("Geçersiz değer; kaydedilmedi.", { hata: true, tekrar: () => save(f, sessiz) }); }
    });
    sira.current = is.catch(() => {});
    return is;
  };
  const dTitle = (id: string) => index?.domains.find((d) => d.id === id)?.title_tr || id;
  const num = (e: Event) => Number((e.target as HTMLSelectElement).value);

  const checkServer = async () => {
    setSrv("Kontrol ediliyor…");
    try {
      const h = await api.health();
      let line = `Sunucu çalışıyor (sürüm ${h.version}). ${h.provider && h.provider !== "gemini" ? "Yapay zekâ kapalı; dersler cihazda değerlendirilir." : "Yapay zekâ açık."}`;
      try { const u = await api.usage(); line += ` Bugünkü yapay zekâ kullanımı: ${u.ai.used}/${u.ai.limit}.`; } catch (e) { line += ` Hesap erişimi: ${e instanceof ApiError ? e.message_tr : "hata"}`; }
      setSrv(line);
    } catch (e) { setSrv(e instanceof ApiError ? e.message_tr : "Sunucuya ulaşılamadı."); }
  };
  const download = async () => {
    const data = await exportAll();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }));
    a.download = `deutsch-werkstatt-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  return (
    <div class="stack">
      <TopBar title="Profil ve ayarlar" back="#/ben" />

      <section class="card">
        <h2>Odak ve Pomodoro</h2>
        <label class="lbl" for="goal">Günlük odak hedefi</label>
        <select id="goal" class="input" value={profile.focus.dailyGoalMin} onChange={(e) => save((p) => { p.focus.dailyGoalMin = num(e); })} data-test="goal">
          {[45, 60, 80, 100, 120, 150].map((g) => <option value={g}>{g} dk</option>)}
        </select>
        <div class="row" style={{ gap: 12 }}>
          <div class="grow"><label class="lbl" for="work">Odak</label><select id="work" class="input" value={profile.focus.workMin} onChange={(e) => save((p) => { p.focus.workMin = num(e); })}>{[20, 25, 30, 45, 50].map((x) => <option value={x}>{x} dk</option>)}</select></div>
          <div class="grow"><label class="lbl" for="brk">Mola</label><select id="brk" class="input" value={profile.focus.breakMin} onChange={(e) => save((p) => { p.focus.breakMin = num(e); })}>{[3, 5, 10].map((x) => <option value={x}>{x} dk</option>)}</select></div>
          <div class="grow"><label class="lbl" for="lbrk">Uzun mola</label><select id="lbrk" class="input" value={profile.focus.longBreakMin} onChange={(e) => save((p) => { p.focus.longBreakMin = num(e); })}>{[15, 20, 30].map((x) => <option value={x}>{x} dk</option>)}</select></div>
        </div>
        <label class="lbl">Seans planı (öneri; istediğin zaman değiştirebilirsin)</label>
        {profile.focus.sessionPlan.map((acts, i) => (
          <div class="row" style={{ marginBottom: 6, flexWrap: "nowrap" }}>
            <span style={{ width: 70 }} class="small"><b>Seans {i + 1}</b></span>
            <select class="input" aria-label={`Seans ${i + 1} etkinliği`} value={acts[0]} onChange={(e) => save((p) => { const v = (e.target as HTMLSelectElement).value as Activity; p.focus.sessionPlan[i] = [v, ...p.focus.sessionPlan[i]!.filter((a) => a !== v)].slice(0, 3); })}>
              {ACTS.map((a) => <option value={a}>{ACTIVITY_TR[a]}</option>)}
            </select>
          </div>
        ))}
        <label class="lbl" for="wk">Haftalık hedef</label>
        <select id="wk" class="input" value={profile.focus.weekly.days} onChange={(e) => save((p) => { p.focus.weekly.days = num(e); p.focus.weekly.minPerDay = p.focus.dailyGoalMin; })}>{[3, 4, 5, 6, 7].map((d) => <option value={d}>Haftada {d} gün × {profile.focus.dailyGoalMin} dk</option>)}</select>
      </section>

      <section class="card">
        <h2>Alan önceliği</h2>
        <ol class="list" style={{ paddingLeft: 0 }}>
          {profile.domains.priority.map((d, i) => {
            const paused = profile.domains.paused.includes(d);
            return (
              <li class="row" style={{ flexWrap: "nowrap" }}>
                <span class="grow small" style={{ opacity: paused ? 0.5 : 1 }}><b>{i + 1}.</b> {dTitle(d)}</span>
                <button class="iconbtn" aria-label={`${dTitle(d)} yukarı`} disabled={i === 0} onClick={() => save((p) => { const a = p.domains.priority; [a[i - 1], a[i]] = [a[i]!, a[i - 1]!]; })}>↑</button>
                <button class="iconbtn" aria-label={paused ? `${dTitle(d)} devam` : `${dTitle(d)} duraklat`} onClick={() => save((p) => { p.domains.paused = paused ? p.domains.paused.filter((x) => x !== d) : [...p.domains.paused, d]; })}>{paused ? <Icon name="play" size={18} /> : <Icon name="pause" size={18} />}</button>
              </li>
            );
          })}
        </ol>
      </section>

      <section class="card">
        <h2>Dinleme ve hedefler</h2>
        <label class="lbl">Dinlemeye başlangıç hızı</label>
        <div class="seg" role="group">{(["slow", "normal"] as const).map((s) => <button aria-pressed={profile.listening.startSpeed === s} onClick={() => save((p) => { p.listening.startSpeed = s; })}>{s === "slow" ? "Yavaş" : "Normal"}</button>)}</div>
        <p class="tiny muted" data-test="hiz-aciklama">{profile.listening.startSpeed === "slow" ? "Her cümle ilk kez yavaş çalınır, tekrarında normal hızda. \"Yavaş\" düğmesi her zaman yavaş çalar." : "Cümleler normal hızda çalınır; \"Yavaş\" düğmesiyle yavaşlatabilirsin."}</p>
        <label class="row" style={{ marginTop: 12 }}><input type="checkbox" checked={profile.goals.examB1.enabled} onChange={(e) => save((p) => { p.goals.examB1.enabled = (e.target as HTMLInputElement).checked; })} /><span>B1 sınavına hazırlık (isteğe bağlı)</span></label>
        {profile.goals.examB1.enabled && <input class="input" type="date" aria-label="Sınav tarihi" value={profile.goals.examB1.date || ""} onChange={(e) => save((p) => { p.goals.examB1.date = (e.target as HTMLInputElement).value || undefined; })} />}
        <p class="small" style={{ marginTop: 12 }}><a href="#/assess">Yeniden ölç (aylık ölçüm)</a></p>
      </section>

      <section class="card">
        <h2>Görünüm</h2>
        <label class="lbl">Tema</label>
        <div class="seg" role="group">{([["auto", "Otomatik"], ["light", "Açık"], ["dark", "Koyu"]] as const).map(([k, l]) => <button aria-pressed={profile.ui.theme === k} onClick={() => save((p) => { p.ui.theme = k; })}>{l}</button>)}</div>
        <label class="lbl" for="ts">Yazı boyutu</label>
        <select id="ts" class="input" value={profile.ui.textScale} onChange={(e) => save((p) => { p.ui.textScale = num(e); })}>{[[0.9, "Küçük"], [1, "Normal"], [1.15, "Büyük"], [1.3, "Çok büyük"]].map(([v, l]) => <option value={v}>{l}</option>)}</select>
        <label class="row" style={{ marginTop: 12 }}><input type="checkbox" checked={profile.ui.sfx} onChange={(e) => save((p) => { p.ui.sfx = (e.target as HTMLInputElement).checked; })} /><span>Efekt sesleri (doğru/yanlış tonu, kutlama, mola zili)</span></label>
        <label class="row" style={{ marginTop: 8 }}><input type="checkbox" checked={profile.ui.celebrations} onChange={(e) => save((p) => { p.ui.celebrations = (e.target as HTMLInputElement).checked; })} data-test="kutlama-ayar" /><span>Kutlama animasyonları</span></label>
        <label class="lbl" for="nm">Adın (isteğe bağlı)</label>
        {/* Ad yazarken kaydedilir (kısa bekleme) ve alan bırakılınca hemen; yalnızca "change" olayına bağlı kalınmaz: iPhone'da
            alan odaktayken hitap düğmesine dokunmak alanı bırakmayabilir ve ad hiç kaydedilmezdi (D-061; #68 inceleme).
            Alan denetimsiz (defaultValue): başka bir ayarın kaydı yazılmakta olan adı eski değere döndürmez. */}
        <input id="nm" class="input" maxLength={40} autoComplete="off" defaultValue={profile.displayName || ""}
          onInput={(e) => { const v = (e.target as HTMLInputElement).value; adBekleyen.current = v; clearTimeout(adZaman.current); adZaman.current = setTimeout(() => adKaydet(v), 350); }}
          onBlur={(e) => { clearTimeout(adZaman.current); adKaydet((e.target as HTMLInputElement).value); }} />
        <label class="lbl">Almancada hitap (isteğe bağlı)</label>
        <div class="seg" role="group" aria-label="Hitap">{([[undefined, "Seçme"], ["Herr", "Herr"], ["Frau", "Frau"]] as const).map(([k, l]) => <button aria-pressed={profile.address === k} onClick={() => save((p) => { p.address = k; })} data-address={k || "none"}>{l}</button>)}</div>
        <p class="tiny muted">Adın bu cihazdan çıkmaz. Sunucuya ve yapay zekâya yalnız hitap (Herr/Frau) gider.</p>
      </section>

      <section class="card">
        <h2>Kullanımım</h2>
        <KullanimTablosu basliklar={basliklar} />
      </section>

      <section class="card" ref={raf} data-test="raf-karti" style={{ scrollMarginTop: "12px" }}>
        <h2 ref={rafBaslik} tabIndex={-1} style={{ outline: "none" }}>Medya rafı</h2>
        <MedyaRafi />
      </section>

      <Kaynaklar />

      <section class="card">
        <h2>Sunucu ve veriler</h2>
        {aiState(api).available ? <>
          <p class="small muted">Yapay zekânın gizli anahtarı uygulamada değil, güvenli sunucuda saklı.</p>
          <button class="btn sm" onClick={checkServer}>Sunucu bağlantısını kontrol et</button>
        </> : <p class="small muted" data-test="no-server">İnternet ve yapay zekâ gerekmez. Dersler ve rol oyunu bu cihazda çalışır.</p>}
        {srv && <p class="small" style={{ marginTop: 8 }} data-test="server">{srv}</p>}
        {api.configured && <OlcumSatiri api={api} />}
        <p class="small" style={{ marginTop: 8 }} data-test="persist">{persist === "persisted" ? "İlerlemen bu cihazda kalıcı. Telefonu değiştirmeden önce yedek indir." : persist === "best-effort" ? "İlerlemen bu cihazda. Telefonda yer azalırsa silinebilir: ara sıra yedek indir." : "İlerlemen bu cihazda. Ara sıra yedek indir."}</p>
        <div class="row" style={{ marginTop: 12 }}>
          <button class="btn sm" onClick={download}>Yedeği indir (JSON)</button>
          {/* "Eski uygulamaya dön" PM-116 ile kalktı: uygulama doğrudan v2 açılır */}
        </div>
      </section>

      <section class="card">
        <a class="btn sm" href="#/ses" data-test="ses-deneme-ac" style={{ marginBottom: 12 }}>Ses ve mikrofon denemesi</a>
        <p class="small muted">Giriş yapılan hesap: {user?.email || "Google hesabı"}</p>
        {/* Hesap kimliği (UID): sunucu izin listesine (ALLOWED_UIDS) proje sahibi ekler; ekran görüntüsü testlerinde maskelenir */}
        {user && <div class="row" style={{ flexWrap: "nowrap", marginBottom: 8 }}>
          <span class="small grow" style={{ minWidth: 0, overflowWrap: "anywhere" }}>Hesap kimliği: <code data-test="uid" class="selectable" style={{ userSelect: "text", WebkitUserSelect: "text" }}>{user.uid}</code></span>
          <button class="btn sm" data-test="uid-kopyala" onClick={() => uidKopyala(user.uid)}>Kopyala</button>
        </div>}
        <div class="row">
          <a class="btn sm" href="#/onboarding">Kurulumu yeniden yap</a>
          <button class="btn sm" onClick={() => auth.signOut()}>Çıkış yap</button>
        </div>
      </section>
      {/* PM-115 md. 3: görünür akışta değil; dipte sessiz elle değiştirme (tespit önerilir) */}
      <ElleBaslangic />
      {/* M1: uygulama sürümü (iOS Ayarlar › Hakkında gibi); yayın adı yoksa yalnız derleme damgası (services/surum.ts) */}
      <div class="surum-satir" data-test="surum">
        {surum.surum && <p class="small muted" data-test="surum-ad">Sürüm {surum.surum}</p>}
        <p class="tiny muted" data-test="surum-damga">derleme {surum.damga}</p>
      </div>
    </div>
  );
}

const sayi = (n: number, k = 1) => n.toLocaleString("tr-TR", { minimumFractionDigits: k, maximumFractionDigits: k });

/** Kod-1c: yapay zekâ doğruluk ölçümü tek dokunuşla; yer sunucuda (services/olcum.ts) */
function OlcumSatiri({ api }: { api: Api }) {
  const [d, setD] = useState<OlcumDurum | null>(null);
  const [kosuyor, setKosuyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const canli = useRef(true);
  const oku = () => olcumSon(api).then((x) => { if (canli.current) setD(x); }).catch(() => {});
  useEffect(() => { canli.current = true; void oku(); return () => { canli.current = false; }; }, []);
  const yarida = d?.durum === "suruyor";
  const baslat = async () => {
    setHata(null); setKosuyor(true);
    try {
      const son = await olcumKos(api, yarida ? d!.sonraki : 0, (x) => { if (canli.current) setD(x); }, () => !canli.current);
      if (canli.current) setD(son);
    } catch (e) {
      if (canli.current) { setHata(olcumHata(e)); void oku(); }
    } finally {
      if (canli.current) setKosuyor(false);
    }
  };
  const o = d?.durum === "bitti" ? d.ozet : undefined;
  return (
    <div data-test="olcum" style={{ marginTop: 12 }}>
      <p class="small"><b>Yapay zekâ doğruluk ölçümü</b></p>
      <p class="tiny muted">200 hazır cevapla yapay zekânın doğru ve yanlışı ne kadar iyi ayırdığını ölçer. Bugünkü yapay zekâ hakkından 20 kullanır.</p>
      {(kosuyor || yarida) && d && <p class="small" data-test="olcum-sayac" aria-live="polite">{kosuyor ? "Ölçülüyor: " : "Yarıda kaldı: "}{d.sonraki} / {d.toplam}</p>}
      <button class="btn sm" data-test="olcum-dugme" disabled={kosuyor || !d} onClick={() => void baslat()} style={{ marginTop: 8 }}>
        {yarida ? "Kaldığı yerden sürdür" : "Ölçümü başlat"}
      </button>
      {hata && <p class="small" data-test="olcum-hata" role="status" style={{ marginTop: 8 }}>{hata}</p>}
      {o && !kosuyor && (
        <div class="card" data-test="olcum-kart" style={{ marginTop: 12 }}>
          <h3 data-test="olcum-esik">{esikTuttu(o) ? "Eşik tuttu" : "Eşik tutmadı"}</h3>
          <p class="small">Doğru cevaba "yanlış" dedi: %{sayi(o.dogruya_yanlis_oran)}</p>
          <p class="small">Yanlış cevaba "doğru" dedi: %{sayi(o.yanlisa_dogru_oran)}</p>
          <p class="small">Cevapların %95'i {sayi(o.p95_ms / 1000)} saniyede geldi.</p>
          <p class="tiny muted">Eşik: iki oran da %5 ya da altı, süre 8 saniye ya da altı.</p>
        </div>
      )}
    </div>
  );
}
