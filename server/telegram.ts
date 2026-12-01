import { query, queryOne } from "./db.js";

// ---------- Telegram Bot API yordamchilari ----------

export type InlineButton = { text: string; callback_data: string };
export type InlineKeyboard = { inline_keyboard: InlineButton[][] };
export type ReplyKeyboard = {
  keyboard: { text: string; request_contact?: boolean }[][];
  resize_keyboard?: boolean;
  is_persistent?: boolean;
  one_time_keyboard?: boolean;
};
export type ReplyMarkup = InlineKeyboard | ReplyKeyboard | { remove_keyboard: true };

export function telegramEnabled(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN);
}

/** Telegram API chaqiruvi. Xatoda istisno tashlamaydi — null qaytaradi (asosiy jarayon to'xtamasligi uchun). */
export async function tg<T = unknown>(method: string, payload: Record<string, unknown>): Promise<T | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return null;
  try {
    // TELEGRAM_API_BASE — faqat avtomatik testlar uchun (soxta server); odatda bo'sh qoldiriladi
    const base = process.env.TELEGRAM_API_BASE || "https://api.telegram.org";
    const res = await fetch(`${base}/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(6000),
    });
    const data = (await res.json()) as { ok: boolean; result?: T; description?: string };
    if (!data.ok) {
      // "message is not modified" — zararsiz holat
      if (!data.description?.includes("message is not modified")) {
        console.error(`[telegram] ${method} failed:`, data.description);
      }
      return null;
    }
    return data.result ?? null;
  } catch (err) {
    console.error(`[telegram] ${method} error:`, (err as Error).message);
    return null;
  }
}

/** null qiymatli (ixtiyoriy) qatorlarni tashlab, qolganlarini birlashtiradi */
function lines(arr: (string | null | false)[]): string {
  return arr.filter((l): l is string => typeof l === "string").join("\n");
}

export function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function sendMessage(chatId: number | string, text: string, replyMarkup?: ReplyMarkup) {
  return tg("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
}

export function editMessage(chatId: number, messageId: number, text: string, replyMarkup?: InlineKeyboard) {
  return tg("editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
}

// ---------- matnlar ----------

export const STATUS_UZ: Record<string, string> = {
  new: "🆕 Yangi",
  confirmed: "✅ Tasdiqlangan",
  in_progress: "🔄 Jarayonda",
  completed: "✔️ Yakunlangan",
  cancelled: "❌ Bekor qilingan",
};

export const FORMAT_UZ: Record<string, string> = {
  office: "🏢 Ofisda",
  online: "💻 Onlayn (video)",
  phone: "📞 Telefon orqali",
};

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const WEEKDAYS = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];

export function dateUz(iso: string, withWeekday = true): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const wd = new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00Z`).getUTCDay();
  return `${Number(m[3])}-${MONTHS[Number(m[2]) - 1]}${withWeekday ? ` (${WEEKDAYS[wd]})` : ""}`;
}

export function phoneUz(p: string): string {
  const d = p.replace(/\D/g, "");
  if (d.length !== 12) return p;
  return `+${d.slice(0, 3)} ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10, 12)}`;
}

// ---------- admin bildirishnomalari ----------

interface ConsultationInfo {
  id: number;
  code: string;
  full_name: string;
  phone: string;
  email: string | null;
  format: string;
  preferred_date: string;
  preferred_time: string;
  message: string;
  status: string;
  source: string;
  telegram_chat_id: string | number | null;
  service_title: string | null;
  lawyer_name: string | null;
}

export async function loadConsultation(id: number): Promise<ConsultationInfo | null> {
  return queryOne<ConsultationInfo>(
    `SELECT c.id, c.code, c.full_name, c.phone, c.email, c.format, c.preferred_date, c.preferred_time, c.message,
            c.status, c.source, c.telegram_chat_id, s.title AS service_title, l.full_name AS lawyer_name
       FROM consultations c
       LEFT JOIN services s ON s.id = c.service_id
       LEFT JOIN lawyers  l ON l.id = c.lawyer_id
      WHERE c.id = $1`,
    [id]
  );
}

export function adminConsultationText(c: ConsultationInfo, footer = ""): string {
  return lines([
    `📋 <b>Ariza ${esc(c.code)}</b> — ${STATUS_UZ[c.status] ?? esc(c.status)}`,
    "",
    `👤 ${esc(c.full_name)}`,
    `📞 ${esc(phoneUz(c.phone))}`,
    c.email ? `✉️ ${esc(c.email)}` : null,
    `⚖️ ${esc(c.service_title ?? "Xizmat belgilanmagan")}`,
    c.lawyer_name ? `👨‍⚖️ ${esc(c.lawyer_name)}` : null,
    `📅 ${esc(dateUz(c.preferred_date))}, ${esc(c.preferred_time)}`,
    `${FORMAT_UZ[c.format] ?? esc(c.format)}`,
    c.message ? `\n💬 ${esc(c.message.slice(0, 800))}` : null,
    "",
    `Manba: ${c.source === "telegram" ? "🤖 Telegram bot" : "🌐 Sayt"}`,
    footer ? `\n${footer}` : null,
  ]);
}

export function adminStatusKeyboard(c: { id: number; status: string }): InlineKeyboard | undefined {
  const all: [string, string][] = [
    ["confirmed", "✅ Tasdiqlash"],
    ["in_progress", "🔄 Jarayonda"],
    ["completed", "✔️ Yakunlandi"],
    ["cancelled", "❌ Bekor qilish"],
  ];
  const buttons = all.filter(([s]) => s !== c.status).map(([s, t]) => ({ text: t, callback_data: `st:${c.id}:${s}` }));
  if (!buttons.length) return undefined;
  const rows: InlineButton[][] = [];
  for (let i = 0; i < buttons.length; i += 2) rows.push(buttons.slice(i, i + 2));
  return { inline_keyboard: rows };
}

async function adminChatIds(): Promise<number[]> {
  const rows = await query<{ chat_id: string }>("SELECT chat_id FROM telegram_admins");
  return rows.map((r) => Number(r.chat_id));
}

/** Yangi ariza haqida barcha adminlarga xabar. Hech qachon istisno tashlamaydi. */
export async function notifyNewConsultation(id: number): Promise<void> {
  if (!telegramEnabled()) return;
  try {
    const c = await loadConsultation(id);
    if (!c) return;
    const ids = await adminChatIds();
    await Promise.all(ids.map((chat) => sendMessage(chat, `🔔 <b>Yangi ariza!</b>\n\n${adminConsultationText(c)}`, adminStatusKeyboard(c))));
  } catch (err) {
    console.error("[telegram] notifyNewConsultation:", (err as Error).message);
  }
}

export async function notifyNewMessage(m: { full_name: string; phone: string; email: string | null; subject: string; body: string }): Promise<void> {
  if (!telegramEnabled()) return;
  try {
    const ids = await adminChatIds();
    const text = lines([
      "✉️ <b>Saytdan yangi xabar</b>",
      "",
      `👤 ${esc(m.full_name)}`,
      `📞 ${esc(phoneUz(m.phone))}`,
      m.email ? `✉️ ${esc(m.email)}` : null,
      m.subject ? `📌 ${esc(m.subject)}` : null,
      "",
      esc(m.body.slice(0, 1500)),
    ]);
    await Promise.all(ids.map((chat) => sendMessage(chat, text)));
  } catch (err) {
    console.error("[telegram] notifyNewMessage:", (err as Error).message);
  }
}

/** Holat o'zgarganda, agar ariza botdan kelgan bo'lsa — mijozga xabar */
export async function notifyClientStatus(id: number): Promise<void> {
  if (!telegramEnabled()) return;
  try {
    const c = await loadConsultation(id);
    if (!c || !c.telegram_chat_id) return;
    const extra: Record<string, string> = {
      confirmed: "Mutaxassisimiz belgilangan vaqtda siz bilan bog'lanadi.",
      in_progress: "Ishingiz ustida ishlayapmiz.",
      completed: "Bizga murojaat qilganingiz uchun rahmat!",
      cancelled: "Savollar bo'lsa, qayta murojaat qilishingiz mumkin.",
    };
    await sendMessage(
      Number(c.telegram_chat_id),
      lines([
        `🔔 <b>Ariza ${esc(c.code)}</b> holati o'zgardi:`,
        `<b>${STATUS_UZ[c.status] ?? esc(c.status)}</b>`,
        "",
        `📅 ${esc(dateUz(c.preferred_date))}, ${esc(c.preferred_time)}`,
        c.lawyer_name ? `👨‍⚖️ Yurist: ${esc(c.lawyer_name)}` : null,
        extra[c.status] ? `\n${extra[c.status]}` : null,
      ])
    );
  } catch (err) {
    console.error("[telegram] notifyClientStatus:", (err as Error).message);
  }
}
