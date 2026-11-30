/**
 * Kaynaklar (PM-199 G-7, PM-194 eki 3): görsel ve fotoğraf atıfları görev ekranlarında değil, yalnız burada (Ben › Ayarlar) tek yerde.
 * Aynı yazar + lisans + sayfa tek satır; yazara göre sıralı. Raf bağlıysa raf kayıtlarının atfı da (fotoğraf haritası birleşik gelir).
 */
import { useEffect, useState } from "preact/hooks";
import { loadFoto, loadResim, type FotoKayit } from "../services/content.ts";

const https = (u?: string | null) => !!u && /^https:\/\//.test(u);

export function Kaynaklar() {
  const [liste, setListe] = useState<FotoKayit[] | null>(null);
  // liste yalnız açılınca çizilir: kapalıyken sayfada yüzlerce gizli bağlantı durmasın (gezgin ekran başına öğe sınırı)
  const [acik, setAcik] = useState(false);
  useEffect(() => {
    let canli = true;
    void Promise.all([loadFoto().catch(() => ({})), loadResim().catch(() => ({}))]).then(([f, r]) => {
      if (!canli) return;
      const hepsi = [...Object.values(f), ...Object.values(r)].flatMap((x) => (x.acik ? [x, x.acik] : [x]));
      const tek = hepsi.filter((a, i) => hepsi.findIndex((b) => b.yazar === a.yazar && b.lisans === a.lisans && b.sayfa === a.sayfa) === i);
      setListe(tek.sort((x, y) => (x.yazar ?? "").localeCompare(y.yazar ?? "", "tr")));
    });
    return () => { canli = false; };
  }, []);
  return (
    <section class="card" data-test="kaynaklar">
      <h2>Kaynaklar</h2>
      <p class="small muted">Uygulamadaki görseller ve fotoğraflar açık lisanslıdır. Yazarları ve lisansları burada.</p>
      {liste === null ? <p class="small muted">Yükleniyor…</p> : !liste.length ? <p class="small muted">Bu cihazda henüz görsel yok.</p> : (
        <details class="small" data-test="kaynaklar-gorsel" onToggle={(e) => setAcik((e.currentTarget as HTMLDetailsElement).open)}>
          <summary class="ikincil-eylem">Görsel ve fotoğraf kaynakları ({liste.length})</summary>
          {acik && <ul style={{ margin: "4px 0 0", paddingLeft: 18 }} data-sira="yazar">
            {liste.map((a) => <li>{https(a.sayfa) ? <a href={a.sayfa!} target="_blank" rel="noopener noreferrer">{a.yazar || "kaynak"}</a> : (a.yazar || "kaynak")} · {https(a.lisans_url) ? <a href={a.lisans_url!} target="_blank" rel="noopener noreferrer">{a.lisans}</a> : a.lisans}{a.emoji ? "" : " · kırpıldı"}</li>)}
          </ul>}
        </details>
      )}
    </section>
  );
}
