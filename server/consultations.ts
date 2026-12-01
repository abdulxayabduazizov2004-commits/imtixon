import { randomInt } from "node:crypto";
import { query, queryOne } from "./db.js";
import { HttpError } from "./http.js";

export async function rateLimit(table: "consultations" | "messages", ip: string, max: number, minutes: number) {
  const row = await queryOne<{ n: number }>(
    `SELECT count(*)::int AS n FROM ${table} WHERE client_ip = $1 AND created_at > now() - make_interval(mins => $2)`,
    [ip, minutes]
  );
  if ((row?.n ?? 0) >= max) {
    throw new HttpError(429, "Juda ko'p so'rov yuborildi. Iltimos, birozdan so'ng qayta urinib ko'ring");
  }
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function generateCode(): string {
  let s = "YM-";
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return s;
}

export async function assertRefs(serviceId: number | null, lawyerId: number | null, activeOnly: boolean) {
  const act = activeOnly ? " AND is_active" : "";
  if (serviceId !== null && !(await queryOne(`SELECT id FROM services WHERE id = $1${act}`, [serviceId]))) {
    throw new HttpError(400, "Ma'lumotlarda xatolik bor", { service_id: "Tanlangan xizmat topilmadi" });
  }
  if (lawyerId !== null && !(await queryOne(`SELECT id FROM lawyers WHERE id = $1${act}`, [lawyerId]))) {
    throw new HttpError(400, "Ma'lumotlarda xatolik bor", { lawyer_id: "Tanlangan yurist topilmadi" });
  }
}

export interface NewConsultation {
  full_name: string;
  phone: string;
  email: string | null;
  service_id: number | null;
  lawyer_id: number | null;
  format: string;
  preferred_date: string;
  preferred_time: string;
  message: string;
}

/** Arizani saqlaydi (noyob kod bilan). Sayt va Telegram bot uchun umumiy. */
export async function createConsultation(
  data: NewConsultation,
  clientIp: string,
  source: "web" | "telegram" = "web",
  telegramChatId: number | null = null
): Promise<{ id: number; code: string; created_at: string }> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const row = await queryOne<{ id: number; code: string; created_at: string }>(
        `INSERT INTO consultations
           (code, full_name, phone, email, service_id, lawyer_id, format, preferred_date, preferred_time, message,
            client_ip, source, telegram_chat_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         RETURNING id, code, created_at`,
        [generateCode(), data.full_name, data.phone, data.email, data.service_id, data.lawyer_id, data.format,
         data.preferred_date, data.preferred_time, data.message, clientIp, source, telegramChatId]
      );
      return row!;
    } catch (err) {
      const e = err as { code?: string; constraint?: string };
      if (e.code === "23505" && e.constraint === "consultations_code_key") continue;
      throw err;
    }
  }
  throw new HttpError(500, "Ariza raqamini yaratib bo'lmadi, qayta urinib ko'ring");
}

export async function setConsultationStatus(id: number, status: string): Promise<{ changed: boolean; found: boolean }> {
  const before = await queryOne<{ status: string }>("SELECT status FROM consultations WHERE id = $1", [id]);
  if (!before) return { changed: false, found: false };
  if (before.status === status) return { changed: false, found: true };
  await query("UPDATE consultations SET status = $1 WHERE id = $2", [status, id]);
  return { changed: true, found: true };
}
