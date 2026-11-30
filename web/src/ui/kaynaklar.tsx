/**
 * Kaynaklar (PM-199 G-7, PM-194 eki 3): görsel ve fotoğraf atıfları görev ekranlarında değil, yalnız burada (Ben › Ayarlar) tek yerde.
 * Aynı yazar + lisans + sayfa tek satır; yazara göre sıralı. Raf bağlıysa raf kayıtlarının atfı da (fotoğraf haritası birleşik gelir).
 * PM #351 bakışı md. 1: haritada olmayan ama gösterilmiş eserler (aramadan gelen fotoğraf, video klip) `atifKayit`tan gelir;
 * böylece ekranda görünen her görselin ve klibin atfı burada durur.
 */
import { useEffect, useState } from "preact/hooks";
import { loadFoto, loadResim, type FotoKayit } from "../services/content.ts";
import { gosterilenAtiflar } from "../services/atifKayit.ts";

type Satir = Pick<FotoKayit, "yazar" | "lisans" | "lisans_url" | "sayfa" | "emoji"> & { tur?: "foto" | "video"; not?: string };

const https = (u?: string | null) => !!u && /^https:\/\//.test(u);

export function Kaynaklar() {
  const [liste, setListe] = useState<Satir[] | null>(null);
  // liste yalnız açılınca çizilir: kapalıyken sayfada yüzlerce gizli bağlantı durmasın (gezgin ekran başına öğe sınırı)
  const [acik, setAcik] = useState(false);
  useEffect(() => {
    let canli = true;
    void Promise.all([loadFoto().catch(() => ({})), loadResim().catch(() => ({})), gosterilenAtiflar().catch(() => [])]).then(([f, r, g]) => {
      if (!canli) return;
      const hepsi: Satir[] = [...[...Object.values(f), ...Object.values(r)].flatMap((x) => (x.acik ? [x, x.acik] : [x])), ...g];
      const tek = hepsi.filter((a, i) => hepsi.findIndex((b) => b.yazar === a.yazar && b.lisans === a.lisans && b.sayfa === a.sayfa && b.not === a.not) === i);
      setListe(tek.sort((x, y) => (x.yazar ?? "").localeCompare(y.yazar ?? "", "tr")));
    });
    return () => { canli = false; };
  }, []);
  return (
    <section class="card" data-test="kaynaklar">
      <h2>Kaynaklar</h2>
      <p class="small muted">Uygulamadaki görseller, fotoğraflar ve videolar açık lisanslıdır. Yazarları ve lisansları burada.</p>
      {liste === null ? <p class="small muted">Yükleniyor…</p> : !liste.length ? <p class="small muted">Bu cihazda henüz görsel yok.</p> : (
        <details class="small" data-test="kaynaklar-gorsel" onToggle={(e) => setAcik((e.currentTarget as HTMLDetailsElement).open)}>
          <summary class="ikincil-eylem">Görsel, fotoğraf ve video kaynakları ({liste.length})</summary>
          {acik && <ul style={{ margin: "4px 0 0", paddingLeft: 18 }} data-sira="yazar">
            {liste.map((a) => <li data-test="kaynak-satir" data-tur={a.tur ?? "foto"}>{https(a.sayfa) ? <a href={a.sayfa!} target="_blank" rel="noopener noreferrer">{a.yazar || "kaynak"}</a> : (a.yazar || "kaynak")}{a.yazar?.includes(a.lisans) ? (https(a.lisans_url) ? <> · <a href={a.lisans_url!} target="_blank" rel="noopener noreferrer">lisans metni</a></> : "") : <> · {https(a.lisans_url) ? <a href={a.lisans_url!} target="_blank" rel="noopener noreferrer">{a.lisans}</a> : a.lisans}</>}{a.not ? ` · ${a.not}` : a.emoji || a.tur === "video" ? "" : " · kırpıldı"}</li>)}
          </ul>}
        </details>
      )}
    </section>
  );
}
