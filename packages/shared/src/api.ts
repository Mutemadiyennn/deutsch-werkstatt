/**
 * İstemci ↔ Worker API sözleşmesi (v1).
 * Bütün istekler: Authorization: Bearer <Firebase ID token>.
 * Prompt metinleri istemcide DEĞİL, Worker'da durur; istemci yalnızca görev adı + değişken gönderir.
 */
import { z } from "zod";

export const API_VERSION = "v1";

export const ErrorCode = z.enum([
  "unauthenticated",
  "forbidden",
  "quota_user",
  "quota_upstream",
  "upstream_busy",
  "timeout",
  "bad_output",
  "invalid_request",
  "not_configured",
  "internal"
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

/** K-83: `ayrinti` yalnız canlı anahtar ucunda (sağlayıcının nedeni, anahtarı kazınmış; öteki uçlar göndermez) */
export const ApiError = z.object({ error: z.object({ code: ErrorCode, message_tr: z.string(), retryable: z.boolean(), ayrinti: z.string().max(400).optional() }) });
export type ApiError = z.infer<typeof ApiError>;

/** Hata kodlarının Türkçe karşılıkları (istemci ve Worker aynı metni kullanır) */
/** Öğrenci dili (PM finali #218): "sunucu", "hata kodu", "geçersiz istek" gibi teknik söz yok; istemci metni buradan alır */
export const ERROR_TR: Record<ErrorCode, { message_tr: string; retryable: boolean; status: number }> = {
  unauthenticated: { message_tr: "Oturumun sona ermiş. Lütfen yeniden giriş yap.", retryable: false, status: 401 },
  forbidden: { message_tr: "Bu özellik bu hesapla şu an kullanılamıyor.", retryable: false, status: 403 },
  quota_user: { message_tr: "Bugünkü yapay zekâ hakkın doldu. Yapay zekâsız alıştırmalarla devam edebilirsin.", retryable: false, status: 429 },
  quota_upstream: { message_tr: "Yapay zekânın ücretsiz kullanım payı doldu. Biraz sonra ya da yarın tekrar dene; şimdilik uygulamanın kendi kuralları geçerli.", retryable: true, status: 429 },
  upstream_busy: { message_tr: "Yapay zekâ şu an çok yoğun (senin hakkınla ilgisi yok). Birazdan tekrar dene.", retryable: true, status: 503 },
  timeout: { message_tr: "Yanıt çok uzun sürdü. Tekrar deneyebilirsin.", retryable: true, status: 504 },
  bad_output: { message_tr: "Şu an düzgün bir cevap alamadım. Tekrar dene.", retryable: true, status: 502 },
  invalid_request: { message_tr: "Bu soru şu an gönderilemedi.", retryable: false, status: 400 },
  // öğrenciye teknik ayrıntı gösterilmez: açılışta sağlık yoklaması yapılamadıysa ilk yapay zekâ isteğinde bu metin görünebilir (web/src/services/ai.ts)
  not_configured: { message_tr: "Bu özellik şu an kapalı. Yapay zekâsız devam edebilirsin.", retryable: false, status: 503 },
  internal: { message_tr: "Şu an cevap alamadım.", retryable: true, status: 500 }
};

/* ---------- Yapay zekâ görev kaydı ---------- */
export const AiTasks = {
  /** Kural tabanlı eşleşmeyen bir cevabın beklenen cevaplarla anlamca ve dilbilgisi açısından eşdeğer olup olmadığı */
  equiv_check: {
    input: z.object({
      prompt_tr: z.string().max(300),
      expected: z.array(z.string().max(300)).min(1).max(6),
      answer: z.string().min(1).max(300),
      /** "prova": konuşma provasında senaryo dışı cevap; karşı tarafın son sözü `situation_de` (prova esnekliği) */
      mode: z.enum(["prova"]).optional(),
      situation_de: z.string().max(300).optional()
    }),
    /** prova kipinde ek alanlar: `match` cevap beklenen seçeneklerden biriyle AYNI anlamdaysa onun sırası (yoksa null), `redirect_de`
     *  karakterin yönlendirmesi (kısa tepki + kendi son sözü), `better_de` yanlışın doğrusu */
    output: z.object({ ok: z.boolean(), reason_tr: z.string().max(300), match: z.number().int().min(0).max(5).nullable().optional(), redirect_de: z.string().max(300).optional(), better_de: z.string().max(300).optional() }),
    tier: "quick" as const
  },
  /** Bir Almanca kelime ya da ifadenin bağlam içinde Türkçe açıklaması */
  explain_tr: {
    input: z.object({ de: z.string().min(1).max(120), context: z.string().max(400).optional() }),
    output: z.object({
      tr: z.string().max(200),
      note_tr: z.string().max(400),
      examples: z.array(z.object({ de: z.string().max(200), tr: z.string().max(200) })).max(3)
    }),
    tier: "quick" as const
  },
  /** "Bunu Almanca nasıl derim?" (TR→DE). Önce istemcide yerel arama yapılır; bulunamazsa çağrılır. */
  say_it_de: {
    input: z.object({ tr: z.string().min(1).max(200), level: z.enum(["A1", "A2", "B1"]).default("A2"), context_de: z.string().max(300).optional() }),
    output: z.object({ de_simple: z.string().max(200), paraphrase_de: z.string().max(200).optional(), note_tr: z.string().max(300).optional() }),
    tier: "quick" as const
  },
  /** PARTNER: yalnızca karakter olarak konuşur; öğretmenlik yapmaz, cümle söyletmez; takılınca sadeleşir */
  roleplay_turn: {
    input: z.object({
      partner_de: z.string().max(1500),
      scene_tr: z.string().max(800),
      goals_de: z.array(z.string().max(200)).max(8),
      level: z.number().int().min(1).max(3),
      style_de: z.string().max(600).optional(),
      surprise_de: z.string().max(400).optional(),
      history: z.array(z.object({ r: z.enum(["partner", "learner"]), de: z.string().max(600) })).max(40),
      stuck: z.number().int().min(0).max(10).default(0),
      /** D-061: öğrencinin hitabı; ad asla gönderilmez (istemci adı "[Name]" ile değiştirir) */
      address_de: z.enum(["Herr", "Frau"]).optional()
    }),
    output: z.object({
      reply_de: z.string().min(1).max(400),
      end: z.boolean(),
      /**
       * K-6b3 düzeltme üslubu (yalnız ekleme; eski sunucu göndermez → düzeltme yok): öğrencinin SON sözü için en çok bir not.
       * dogal: anlaşılır ama hatalı → `de` doğal hâli · anlasilmadi: `de` ve `ikinci_de` iki olası anlam · turkce: `de` Almancası.
       * Emin değilse null. Rol bozulmaz: not `reply_de`de değil, balonun altında görünür.
       */
      duzeltme: z.object({
        tur: z.enum(["dogal", "anlasilmadi", "turkce"]),
        de: z.string().min(1).max(300),
        ikinci_de: z.string().min(1).max(300).optional()
      }).nullable().optional()
    }),
    tier: "default" as const // kalite gerekir (DECISIONS D-RP1); 12 sn kuralı istemcide yumuşak uyarıdır, çağrı kesilmez
  },
  /**
   * Kod-3 gün sonu sesli konuşma: karakter rolünde bir yanıt + öğrencinin SON cevabındaki en önemli tek hata (yoksa null).
   * Durum, karakter ve hedefler günün `prova` alanından; döküm maskeli (ad "[Name]", profil "[…]"; D-061).
   */
  gunsonu_konus: {
    input: z.object({
      durum_tr: z.string().min(1).max(800),
      karakter: z.string().min(1).max(300),
      hedefler: z.array(z.string().max(200)).max(8),
      dokum: z.array(z.object({ r: z.enum(["partner", "learner"]), de: z.string().max(600) })).min(1).max(20),
      seviye: z.enum(["A1", "A2", "B1"]).default("A1"),
      /** D-061: öğrencinin hitabı; ad asla gönderilmez */
      address_de: z.enum(["Herr", "Frau"]).optional()
    }),
    output: z.object({
      reply_de: z.string().min(1).max(400),
      duzeltme: z.object({ said: z.string().min(1).max(300), better: z.string().min(1).max(300), why_tr: z.string().min(1).max(200) }).nullable(),
      end: z.boolean()
    }),
    tier: "default" as const // güçlü model (rol oyunuyla aynı); 12 sn kuralı istemcide yumuşak uyarıdır, çağrı kesilmez
  },
  /** GÖZLEMCİ: konuşma bittikten sonra; görev başarısı, en önemli 3 hata (Türkçe), eksikler */
  feedback_tr: {
    input: z.object({
      scene_tr: z.string().max(800),
      goals: z.array(z.object({ id: z.string(), de: z.string().max(200) })).max(8),
      transcript: z.array(z.object({ r: z.enum(["partner", "learner"]), de: z.string().max(600) })).min(1).max(60)
    }),
    output: z.object({
      goals: z.array(z.object({ id: z.string(), done: z.boolean() })),
      strengths_tr: z.array(z.string().max(300)).max(3),
      fixes: z.array(z.object({ said: z.string().max(300), better: z.string().max(300), why_tr: z.string().max(300) })).max(3),
      english_fallbacks: z.number().int().min(0),
      gaps_de: z.array(z.string().max(100)).max(10),
      summary_tr: z.string().max(500)
    }),
    tier: "default" as const
  },
  /**
   * K-6a "Öğretmene sor": kitap dersinde öğrencinin takıldığı adım hakkında Türkçe sorusu. Öğrencinin adı ve kitap adı gitmez.
   * En küçük model, düşünme en düşükte. Cevap en çok 60 sözcük (sunucu keser).
   */
  ogretmene_sor: {
    input: z.object({
      yonerge_tr: z.string().max(300),
      cumle_de: z.string().max(300),
      dogru: z.string().max(200),
      ogrenci_cevap: z.string().max(200).optional(),
      soru_tr: z.string().min(1).max(200)
    }),
    output: z.object({ cevap_tr: z.string().min(1).max(600), ornek_de: z.string().min(1).max(200), ornek_tr: z.string().min(1).max(200) }),
    tier: "quick" as const
  },
  /**
   * K-6a "Bir tane daha": kapalı bir maddeden (`bosluk` ya da `sec`) aynı biçimde BİR yeni madde. Sunucu çıktıyı şemayla ve
   * `birTaneDahaDenetle` kurallarıyla doğrular; iki ret → `{ yok: true }` (istemci "bugünlük bu kadar" der).
   * `output` uç sözleşmesidir; modele giden şema `model_output`'tur (düz nesne; `yok` modele sorulmaz).
   */
  bir_tane_daha: {
    input: z.object({
      madde: z.union([
        z.object({ tur: z.literal("bosluk"), once: z.string().max(200).optional(), sonra: z.string().max(200).optional(), kabul: z.array(z.string().min(1).max(80)).min(1).max(6) }),
        z.object({ tur: z.literal("sec"), soru_de: z.string().max(200).optional(), secenekler: z.array(z.string().min(1).max(80)).min(2).max(6), dogru: z.array(z.number().int().min(0)).min(1).max(6) })
      ]),
      kelimeler: z.array(z.string().min(1).max(60)).min(1).max(120),
      yapi: z.string().min(1).max(80)
    }),
    output: z.union([
      z.object({ tur: z.literal("bosluk"), once: z.string().max(200).optional(), sonra: z.string().max(200).optional(), kabul: z.array(z.string().min(1).max(80)).min(1).max(4), tr: z.string().min(1).max(300) }),
      z.object({ tur: z.literal("sec"), soru_de: z.string().max(200).optional(), secenekler: z.array(z.string().min(1).max(80)).min(2).max(4), dogru: z.array(z.number().int().min(0).max(3)).length(1), tr: z.string().min(1).max(300) }),
      z.object({ yok: z.literal(true) })
    ]),
    model_output: z.object({
      tur: z.enum(["bosluk", "sec"]),
      once: z.string().max(200).optional(),
      sonra: z.string().max(200).optional(),
      kabul: z.array(z.string().min(1).max(80)).max(4).optional(),
      soru_de: z.string().max(200).optional(),
      secenekler: z.array(z.string().min(1).max(80)).max(4).optional(),
      dogru: z.array(z.number().int().min(0).max(3)).max(4).optional(),
      tr: z.string().min(1).max(300)
    }),
    tier: "quick" as const
  }
} as const;
export type AiTaskName = keyof typeof AiTasks;
export type AiInput<T extends AiTaskName> = z.infer<(typeof AiTasks)[T]["input"]>;
export type AiOutput<T extends AiTaskName> = z.infer<(typeof AiTasks)[T]["output"]>;

export const AiRunRequest = z.object({ task: z.string(), vars: z.unknown(), idempotencyKey: z.string().max(80).optional() });
/**
 * K-6a: `pay` sağlayıcının bugünkü istek payı (hesap geneli; `kalan` = sınır − istek). `yedek`: partner görevi (rol oyunu, gün sonu
 * konuşması) günlük sınırın %80'ine ulaşıldığı ya da sağlayıcı 429 verdiği için çağrılmadı; `output` null, istemci hazır diyaloğa geçer.
 */
export interface YzPay { gun: string; istek: number; sinir: number; kalan: number }
export interface AiRunResponse<T extends AiTaskName = AiTaskName> { task: T; output: AiOutput<T> | null; model: string; ms: number; pay?: YzPay; yedek?: true }
/** K-6a: sağlayıcı payı bu oranı geçince partner görevleri hazır diyaloğa düşer (kural 8) */
export const PARTNER_GOREVLERI: readonly AiTaskName[] = ["roleplay_turn", "gunsonu_konus"];
export const YEDEK_ESIGI = 0.8;

/* ---------- K-25a canlı sesli konuşma (POST /v1/ai/canli, POST /v1/ai/canli/bitti) ---------- */
/** İstemcinin yolladığı tek şey rol kartıdır; yönergeyi sunucu kurar ve kısa ömürlü anahtara kilitler. Öğrencinin adı gitmez (D-061). */
export const CANLI_KART_SINIRI = 1500;
export const CanliRolKarti = z.object({
  /** durum (Türkçe, yalnız modelin bilgisi için) */
  durum_tr: z.string().min(1).max(500),
  /** karşıdakinin rolü (Almanca) */
  rol_de: z.string().min(1).max(400),
  /** öğrencinin rolü (Türkçe) */
  ogrenci_rol_tr: z.string().max(200).optional(),
  duzey: z.enum(["A1", "A2", "B1"]).default("A2"),
  hedef_kaliplar: z.array(z.string().min(1).max(120)).max(6).default([]),
  acilis_de: z.string().min(1).max(200),
  /** karakter kimliği (`ch:<ad>`): ses seçimi için */
  kim: z.string().max(40).optional(),
  hitap_de: z.enum(["Herr", "Frau"]).optional()
}).refine((k) => JSON.stringify(k).length <= CANLI_KART_SINIRI, { message: "kart çok uzun" });
export type CanliRolKarti = z.input<typeof CanliRolKarti>;
export const CanliIstek = z.object({ kart: CanliRolKarti });
export const CanliBittiIstek = z.object({ sure_sn: z.number().int().min(0).max(900) });
/** Bir canlı konuşma en çok 8 dakika (YZ §4.1); istemci kendisi bitirir */
export const CANLI_SINIR_SN = 480;
/** Bağlantıdan sonra ilk ses bu sürede gelmezse yazılı partnere düşülür (YZ §5) */
export const CANLI_ILK_SES_MS = 8000;
export interface CanliPay { gun: string; oturum: number; dakika: number; sinir_dk: number; kalan_dk: number }
export interface CanliAnahtar {
  anahtar: string; model: string; ws: string;
  /** istemcinin ilk iletisi (`setup`); sunucu aynı ayarı anahtara kilitler */
  setup: Record<string, unknown>;
  /** açılış cümlesini söyleten ilk metin (`realtimeInput.text`) */
  acilis: string;
  bitis: string; sinir_sn: number; pay: CanliPay;
  /** K-83: anahtarı hangi gövde biçimi açtı (A: başvuru sayfası, B: kılavuz örneği) */
  bicim?: "A" | "B";
}
export type CanliYanit = CanliAnahtar | { yedek: true; neden: "pay_doldu"; pay: CanliPay };

export interface PhotoResult { id: number; src: string; w: number; h: number; alt: string; credit: string; url: string }
export interface UsageResponse { day: string; ai: { used: number; limit: number } }
export interface HealthResponse { ok: true; version: string; time: string; provider?: string; configured: { gemini: boolean; workers_ai?: boolean; pexels?: boolean; pixabay?: boolean; allowlist: boolean } }
