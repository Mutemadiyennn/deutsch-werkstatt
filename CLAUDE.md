# Deutsch Werkstatt — çalışma kuralları

## Amaç
Türkçe konuşan bir yetişkinin Almancayı gerçek hayatta (telefon, doktor, iş, resmî daireler, gündelik konuşma, Bavyera ağzını anlama) kullanabilmesi için kişisel bir iPhone uygulaması. Öğretim iletişim odaklıdır: önce duy, sonra parçala, sonra hatırla, en sonda bağımsız konuş. Açıklama dili Türkçe; üç dil katmanı (Hochdeutsch / Alltagsdeutsch / Bairisch). v1 (`app/`, Pages kökü) çalışmaya devam eder; v2 (`web/`, `worker/`, `content/v2/`) `/v2/` altında yayınlanır ve aynı iPhone kabuğundan açılır.

## Önce oku
Önce oku: #30 "PLAN v2" yorumu ve sana verilen tarif (#12). Başka belge yalnız tarif adını verirse okunur. Belgeler başvuru içindir: `docs/v2/`.

## Değişmez kurallar
- **Çalışma düzeni (PM-209; bu dosyadaki başka bir maddeyle çelişirse bu altı madde geçerli):**
  1. **Okuma:** oturum yalnız kendi tarifini ve tarifte adı geçen dosyaları okur. #12 saatlik yoklanmaz.
  2. **Alt ajan:** oturum kendi içinde ajan türetmez; istisna yalnız içerik hattının sırası (lex → yazar → dilbilimci → okur), en çok biri aynı anda.
  3. **Denetim:** içerik işinde yalnız doğrulayıcı + dikiş + hafta kapısı + derleme. Kod işinde tip denetimi + birim testleri + işin dokunduğu ekranların uçtan uca testleri; tam üç cihazlı koşu yalnız yayından önce, birkaç iş birlikte.
  4. **PR açıklaması:** ne değişti, nasıl sınandı, kabul listesi madde madde.
  5. **Rapor:** iş bitince #357'ye tek yorum ve aynı metin sahibe son mesaj olarak, #357'deki biçimle: Biten · Sırada · Sizden · Sıradaki işi başlatmak için. Sade Türkçe, "siz", tam cümle; kod adı, kimlik, kısaltma yok.
  6. **Sıra:** oturum tarifi bitince durur; kendiliğinden yeni iş seçmez. Aynı tarifte birden çok iş sayılmışsa sırayla yapar. Takılırsa (anahtar yok, karar gerek) raporda "Sizden" satırına tek cümle yazar ve durur.
- **Kişisel bilgi yok.** Depoda, kodda, testte, prompt'ta öğrencinin hayatına dair ayrıntı, kurs ya da kitap adı yazılmaz (istisna: kimliksiz `LEARNER.md`, D-066). Öğrencinin adı/cinsiyeti içerikte sabit yazılmaz: `{name}`, `{Herr|Frau}` yer tutucuları; yapay zekâya ad gitmez (D-061). Diğer karakterlerin adları çeşitli.
- **Faturalandırma yok.** Yalnızca ücretsiz katmanlar: Cloudflare Workers/KV; yapay zekâ ve ses için Gemini ücretsiz katmanı, yedek ses cihaz sesi. Google Cloud TTS kapalı. Kota dolarsa işlem durur, para çekilmez.
- **Anahtar istemcide ve depoda yok.** Anahtarlar yalnızca Cloudflare secret'ında; dağıtım GitHub Actions + şifreli secret. Geliştirici anahtar görmez. Firebase web yapılandırması (herkese açık) istisnadır.
- **v1'e yalnızca onaylı küçük dokunuşlar.** v1 değişikliği → tam v1 kapısı (`bash app/tests/run_all.sh`, 17/17) → yayın.
- **Bairisch yalnızca kaynaklı.** Kaynak yoksa yazılmaz ya da "uncertain" işaretlenir. Uydurma lehçe yok.
- **Türkçe açıklama, İngilizce köprü yok.** İngilizce yalnızca mistakes_tr içinde kısa "yanlış arkadaş" uyarısı olabilir (D-060).
- **Kalıp kapısı (D-063):** kalıplar "reviewed" olmadan yeni senaryo/alan yazılmaz. Üretim maddelerinde accepted[] ≥3 (D-064).
- **Döngüsüzlük (H4 §4):** bir konu yeni bir şey öğretmedikçe tekrar gelmez; tekrarlar farklı bağlam ve karakterle gelir.
- **WebKit kabul ölçütüdür (KAPI; PM 7047288255, 7046691693 md. 1'in kesin hâli).** Sınamayı **KAPI oturumu** koşar: temiz `git worktree`, `ci-v2.yml` sırası (`scripts/kapi.sh`, yol süzgeci içinde), WebKit iPhone 15 / 15 Pro Max / 16 Pro Max; sonucu PR'a "[KAPI] <commit> — YEŞİL/KIRMIZI" yorumu olarak yazar. **Birleştirme:** PR'ın baş commit'inde "[KAPI] … YEŞİL" + inceleme onayı (+ arayüzse PM finali); belge ve içerik PR'ları da KAPI'dan geçer. Öncelik ya da yeniden koşu: #12'ye "[KAPI-İSTEK] …". Birleşmeden sonra main'in KAPI sonucu yeşil değilse `[PM-KİLİT]`. Chromium'a düşmek yok; yerel Chromium yalnızca hızlı geri bildirimdir.
- **Hazır tanımı (PM-079 md. 1, `docs/v2/CALISMA_DUZENI.md`):** yeni başlayan iş; kabul listesi, arayüz değişiyorsa hedef ekran (`design/TARGET*`; yoksa önce PM çizer) olmadan başlamaz. Liste #12'ye ya da PR taslağına konur; arayüzsüz işte PM 60 dk'da yanıt vermezse motor kendi listesiyle başlar. Açık PR'lar eski düzenle biter.
- **Öz-denetim (PM-079 md. 2):** PR açılmadan önce kabul listesi ve yerleşim bekçisi yerelde koşulur, sonuç PR açıklamasına madde madde yazılır; liste karşılanmadan inceleme ajanı başlatılmaz.
- **Tek geçişte tam bakış (PM-079 md. 3):** inceleme 1. turda bütün bulguları yazar; 2. tur yalnız düzeltmeyi ve düzeltmenin getirdiği kusuru doğrular; 2. turda eski koda çıkan yeni bulgu engel değil, takip işidir (PM bakışı için de aynı).
- **Bitti tanımı (çalışma düzeni md. 3):** kod işinde tip denetimi + birim testleri + işin dokunduğu ekranların uçtan uca testleri; içerik işinde doğrulayıcı 0 hata + dikiş + hafta kapısı + derleme; ikisinde de PR açıklaması (md. 4). Tam üç cihazlı koşu yalnız yayından önce, birkaç iş birlikte. Biri eksikse "bitti" denmez.
- **PR sınırı (PM-046 B, PM-052 C.11):** yeni özellik PR'ı için en fazla 4 açık PR; ≤50 satırlık hata düzeltmeleri ve tarihi olan işler muaf.
- **Küçük PR.** Her teslim ayrı dal ve ayrı PR; bağımlıysa öncekinin üstüne (yığınlı). PR açıklaması kendi başına anlaşılır: ne değişti, nasıl test edildi, arayüz değiştiyse ekran görüntüleri, bilinen eksikler.
- **Bağımsız inceleme.** Her PR birleşmeden önce işi yazmamış `inceleme` ajanı temiz bağlamla inceler ve PR'a yorum yazar. İçerikte sıra: yazar → dilbilimci → örneklem kontrolü (ayrı ajanlar).
- **En fazla 3 ajan aynı anda (oturum başına, PM-040).** Modeller (PM-107, PM-105 md. 3.1): yazar, lex, dilbilimci, inceleme ve bütün kod/araç işi Opus; mekanik işler Sonnet 5.5: `okur` ve `qa` ajanı (tanımda `model: sonnet`; qa'ya e2e test yazımı verilirse Opus ile başlatılır), KAPI koşusu, yayın denetimi, birleştirme kuyruğu. Fable yalnız PM (dilbilimci/inceleme tanımı `fable` kalsa da tasarruf düzeninde Opus ile başlatılır). Haiku yok; kredi alınmaz. Sonnet koşulu: ilk iki hafta okur/örneklem malzemesinin %20'sini bir Opus okur da okur; Opus'un bulup Sonnet'in kaçırdığı bulgu 30 öğede 1'i geçerse okur Opus'a döner (sonuç #12'ye tek satır). Ajanlar yalnızca `.claude/agents/` tanımlarıyla başlatılır (lex, yazar, dilbilimci, okur, inceleme, qa). İçerik sırası: yazar → dilbilimci → okur (OD-9) → örneklem.
- **Arayüz çıtası:** v2 hiçbir ekranda v1'den görsel olarak zayıf olamaz (phases/04); iPhone standardı (phases/05).
- **Rol oyunu:** güçlü model; 12 sn'de yanıt yoksa "Biraz uzun sürüyor" + Bekle / Tekrar dene / Yapay zekâsız devam; istek kesilmez (D-RP1).
- **PM kanalı (D-080):** her anlamlı adımın sonunda ve her birleştirmeden önce issue #12 ve açık PR'lardaki yeni `[PM]` yorumlarını oku (`gh api repos/Mutemadiyennn/deutsch-werkstatt/issues/12/comments`, `issues/<PR>/comments`). Her talimata yanıt: `✓ PM-00x — <commit/PR>` ya da `✗ PM-00x — <gerekçe>`.
- **Sınav tarihi ve kurum adı depoya girmez (D-075, PM-001):** yalnızca cihaz profilinde; testler sahte tarihle.
- **Durma kuralı (D-072):** kontrol noktası raporundan sonra durulmaz. Yalnızca geri alınamaz işlem, para gerektirebilecek karar ya da LS ile çelişen zorunlulukta durup sor. Büyük değişiklik ve git geçmişi yeniden yazımı onayla.

## Komutlar
```sh
# kurulum
npm ci
pip install playwright pillow && python -m playwright install webkit chromium   # e2e için
# test
npm run typecheck && npm test                 # tip + birim (web, worker, shared, içerik)
npm run content:validate                      # içerik doğrulayıcı (0 hata şart); --strict: kalıp kuralları sıkı
# derleme
npm run content:build && npm run build -w web # web/dist
(cd web && npx vite build --mode e2e --outDir dist-e2e)   # e2e sürümü (sahte giriş, sahte sunucu)
# uçtan uca (yerel hızlı geri bildirim; kabul KAPI oturumunda WebKit: scripts/kapi.sh)
cd tests/e2e && python v2_core.py && python v2_player.py && python gezgin.py && python yukleme.py && python ucak.py && python visual.py --out /tmp/visual
#   WebKit + cihaz: --browser webkit --device "iPhone 15"
# v1 kapısı (yalnızca v1 değişince)
bash app/tests/run_all.sh                     # → /tmp/dw_tests.log, 17/17
# yayın
#   v2: main'e birleşince .github/workflows/deploy-v2.yml → gh-pages/v2/ + etiket v2-YYYYMMDD-n
#   v1: cd app && python3 build.py --ver YYYY-MM-DDx --deploy  (DW_GHPAGES=gh-pages çalışma ağacı) → gh-pages'e commit + push
#   Worker: .github/workflows/deploy-worker.yml (secret'lar GitHub'da; adımlar docs/v2/CLOUDFLARE_TELEFON.md)
# geri alma
scripts/v2-rollback.sh v2-YYYYMMDD-n          # ya da: gh workflow run deploy-v2.yml -f rollback_to=v2-YYYYMMDD-n
```

## Klasör sahipliği (kim yazar)
| Yol | Yazan |
|---|---|
| `web/`, `worker/`, `packages/shared/`, `content/tools/`, `.github/`, `scripts/` | baş geliştirici (ana oturum) |
| `docs/v2/STATUS.md`, `DECISIONS.md`, `BLUEPRINT.md`, `CONTENT_PLAN.md` | baş geliştirici |
| `docs/v2/PEDAGOGY.md`, `docs/v2/phases/` | proje sahibinin metni; yalnızca baş geliştirici kopyalar, içerik değiştirilmez |
| `docs/v2/YOL_HARITASI.md` | #56'nın metni aynen; yalnızca değişiklik kuralıyla (PM-051) |
| `docs/v2/{AHTAPOT,OGRETIM_DONGUSU,BEYIN,MIMARI,TASARIM,KUTUPHANE,ICERIK_EVRENI,KAYNAKLAR}.md`, `docs/v2/design/` | PM belgeleri (issue'dan); baş geliştirici depoya alır; içerik PM talimatıyla değişir (KAYNAKLAR §5 doğrulama sonuçları baş geliştirici yazar) |
| `docs/v2/reviews/okur/**` | okur |
| `content/v2/**` (içerik) ve STATUS içerik sayacı | **içerik motoru oturumu** (PM-040): lex, yazar, dilbilimci, okur hattı; yalnızca içerik PR'ı. Şema/doğrulayıcı değişikliği istemez, #12'ye yazar |
| `content/v2/registry/lexicon/**` | lex |
| `content/v2/domains/<alan>/**` | yazar (görevde verilen alanlar) |
| görevde verilen içerik dosyaları + `docs/v2/reviews/**` | dilbilimci (yazar o dosyaya artık dokunmaz) |
| `content/v2/registry/patterns.json` | yazar (baş geliştiricinin görevlendirmesiyle) → dilbilimci incelemesi |
| `content/v2/registry/domains.json`, `frequency/` | baş geliştirici |
| `docs/v2/WORLD.md`, `content/v2/world/**` | baş geliştirici (Bairisch kısmını dilbilimci inceler) |
| `docs/v2/LEARNER.md` | proje sahibinin metni |
| `tests/e2e/**`, `docs/v2/qa/**` | qa (ve baş geliştirici) |
| PR yorumları | inceleme (depoya yazmaz) |
| `app/` (v1) | baş geliştirici, yalnızca onaylı küçük dokunuşlar |

Commit ve PR'ı yalnızca baş geliştirici açar (istisna: içerik motoru oturumu kendi dallarından yalnızca içerik PR'ı açar, PM-040). Şema, doğrulayıcı ve kod yalnızca baş geliştiricidedir; `git add -A` kullanılmaz (ajanlar çalışırken yarım dosya girmesin), yollar tek tek eklenir.
