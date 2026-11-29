/**
 * Ben → Kursum (K-02; PM-144 md. 2, PM-145 md. 2, PM-139 md. 2): kurstaki ünite ve kurs günleri. Seçilen ünitenin haftası A1
 * sırasından bağımsız açılır; kurs gününde Bugün o ünitenin sıradaki gününü verir. Kurum ya da kitap adı sorulmaz, tutulmaz.
 * Yalnız bütün günleri pakette olan üniteler listelenir (yarım ünite ve "yakında" satırı yok, PM-154 md. 7).
 */
import { useApp } from "../state.ts";
import { gunlerMetni, HAFTA_GUNLERI_KISA, HAFTA_GUNLERI_TR, seciliUnite, type KursAyar } from "../core/kurs.ts";
import { hatSecimiYaz, kursAyarYaz, useKursAyar } from "../services/kurs.ts";
import { Loading, TopBar } from "../ui/components.tsx";

export function KursumEkrani() {
  const { index, sonuc } = useApp();
  const a = useKursAyar();
  if (!index || !a) return <Loading />;
  const kurs = index.kurs;
  const secili = seciliUnite(a, kurs);
  const yaz = (x: KursAyar): void => void kursAyarYaz(x).catch(() => sonuc("Kaydedilemedi.", { hata: true, tekrar: () => yaz(x) }));
  const gunDegis = (g: number) => yaz({ ...a, gunler: a.gunler.includes(g) ? a.gunler.filter((x) => x !== g) : [...a.gunler, g] });
  return (
    <div class="stack kursum" data-test="kursum">
      <TopBar title="Kursum" back="#/ben" />
      <p class="small muted" style={{ margin: 0 }}>Kursta hangi ünitedeysen onu seç. O ünitenin haftası, A1 yolunda nerede olursan ol hemen açılır.</p>

      <section class="card stack" aria-labelledby="kurs-unite-bas">
        <h2 id="kurs-unite-bas" class="kurs-bas">Kurstaki ünite</h2>
        {kurs.length ? (
          <div class="kurs-liste" role="radiogroup" aria-labelledby="kurs-unite-bas">
            {kurs.map((u) => (
              <button type="button" role="radio" aria-checked={secili?.unite === u.unite} class="kurs-secim" data-test="kurs-unite" data-unite={u.unite}
                onClick={() => yaz({ ...a, unite: u.unite })}>
                <span class="grow"><b>Ünite {u.unite}</b><span>{u.konu_tr} · {u.ilk}.–{u.son}. gün</span></span>
                <span class="kurs-isaret" aria-hidden="true" />
              </button>
            ))}
            <button type="button" role="radio" aria-checked={!secili} class="kurs-secim" data-test="kurs-unite-yok" onClick={() => yaz({ ...a, unite: null })}>
              <span class="grow"><b>Kurs yok</b><span>Yalnız A1 yolu</span></span>
              <span class="kurs-isaret" aria-hidden="true" />
            </button>
          </div>
        ) : <p class="small" data-test="kurs-unite-bos">Kurs üniteleri yazıldıkça burada açılır.</p>}
        {kurs.length > 0 && <p class="tiny muted" style={{ margin: 0 }}>Üniteler yazıldıkça bu listeye eklenir.</p>}
      </section>

      <section class="card stack" aria-labelledby="kurs-gun-bas">
        <h2 id="kurs-gun-bas" class="kurs-bas">Kurs günlerim</h2>
        <div class="kurs-gunler" role="group" aria-labelledby="kurs-gun-bas">
          {HAFTA_GUNLERI_KISA.map((k, i) => (
            <button type="button" aria-pressed={a.gunler.includes(i + 1)} aria-label={HAFTA_GUNLERI_TR[i]} data-test="kurs-gun" data-gun={i + 1} onClick={() => gunDegis(i + 1)}>{k}</button>
          ))}
        </div>
        <p class="small" style={{ margin: 0 }} data-test="kurs-kural">{!secili ? "Ünite seçince kurs günlerinde Bugün o üniteyi açar."
          : a.gunler.length ? `${gunlerMetni(a.gunler)} günleri Bugün, Ünite ${secili.unite} içinden sıradaki günü açar. Öbür günlerde A1 yolun sürer.`
          : `Kurs günü seçmedin. Bugün ekranı A1 yolunla açılır; Ünite ${secili.unite} bir dokunuş uzakta.`}</p>
      </section>

      {secili && <a class="btn primary block" href="#/today" data-test="kurs-ac" onClick={() => hatSecimiYaz("kurs")}>Üniteyi şimdi aç</a>}
    </div>
  );
}
