/**
 * Dinle maddesinin (`listen_and_respond`) gerçekte ne istediği (D-2a P1-1): kabul edilenlerden biri sesin kendisiyse madde
 * dikte, öğrenci duyduğunu yazar; değilse duyduğuna cevap verir. Ekran başlığı buna göre (gün sınavı, ders, seviye tespiti).
 */
import type { Drill } from "@dw/shared";
import { norm } from "./grading.ts";

type Dinle = Extract<Drill, { k: "listen_and_respond" }>;
export const dikteMi = (d: Dinle): boolean => { const s = norm(d.audio_de); return !!s && d.accepted.some((a) => norm(a) === s); };
export const dinleBasligi = (d: Dinle): "Dinle ve yaz" | "Dinle ve cevap ver" => (dikteMi(d) ? "Dinle ve yaz" : "Dinle ve cevap ver");
