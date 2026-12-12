/** K-83 istemci: sunucunun gönderdiği sağlayıcı nedeni (`ayrinti`) deneme ekranının ham hatasına ulaşır */
import { describe, it, expect } from "vitest";
import { createApi } from "./api.ts";
import { CanliTasiyici, type CanliHata } from "./canliSes.ts";

const KART = { durum_tr: "Fırında ekmek alıyorsun.", rol_de: "Verkäuferin", acilis_de: "Guten Tag!" };

describe("K-83 ham hata", () => {
  it("istemci ham hatası ayrıntıyı gösterir: <kod>: <ayrinti>; ayrıntı yoksa bugünkü metin", async () => {
    const ayrinti = "anahtar-A:400 INVALID_ARGUMENT Unknown name | anahtar-B:400 INVALID_ARGUMENT Invalid value";
    const sunucu = (govde: unknown) => async () => new Response(JSON.stringify(govde), { status: 400 });
    const dene = async (govde: unknown) => {
      const api = createApi({ base: "https://api.test", token: async () => "tok", fetch: sunucu(govde) as unknown as typeof fetch });
      const hatalar: CanliHata[] = [];
      const t = new CanliTasiyici({
        anahtarAl: (k) => api.canli(k), bitisBildir: async () => undefined,
        soketAc: () => { throw new Error("soket açılmamalı"); },
        mikrofonAc: async () => ({ kapat: () => undefined }),
        calici: () => ({ ekle: () => undefined, bosalt: () => undefined, kapat: () => undefined })
      }, { hata: (h) => hatalar.push(h) });
      await t.baslat(KART);
      return hatalar;
    };
    const ile = await dene({ error: { code: "invalid_request", message_tr: "Bu soru şu an gönderilemedi.", retryable: false, ayrinti } });
    expect(ile).toEqual([{ tur: "sunucu", ham: `invalid_request: ${ayrinti}` }]);
    // eski sunucu (ayrıntısız): bugünkü metin aynen
    const ayrintisiz = await dene({ error: { code: "invalid_request", message_tr: "Bu soru şu an gönderilemedi.", retryable: false } });
    expect(ayrintisiz).toEqual([{ tur: "sunucu", ham: "invalid_request: invalid_request" }]);
  });
});
