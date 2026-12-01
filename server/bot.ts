import { timingSafeEqual } from "node:crypto";
import { query, queryOne } from "./db.js";
import { HttpError } from "./http.js";
import { SITE } from "../shared/site.js";
import { BOOKING_MAX_DAYS_AHEAD, TIME_SLOTS } from "../shared/constants.js";
import { consultationSchema, normalizePhone, parse, tashkentNow, STATUSES } from "./validation.js";
import { createConsultation, rateLimit, setConsultationStatus } from "./consultations.js";
import {
  adminConsultationText, adminStatusKeyboard, dateUz, editMessage, esc, FORMAT_UZ, loadConsultation,
  notifyClientStatus, notifyNewConsultation, phoneUz, sendMessage, STATUS_UZ, tg,
  type InlineButton, type InlineKeyboard, type ReplyKeyboard,
} from "./telegram.js";

// ---------- Telegram update tiplari (faqat kerakli maydonlar) ----------

interface TgUser { id: number; first_name?: string; last_name?: string; username?: string }
interface TgChat { id: number; type: string }
interface TgMessage {
  message_id: number;
  chat: TgChat;
  from?: TgUser;
  text?: string;
  contact?: { phone_number: string; user_id?: number };
}
interface TgCallback { id: string; from: TgUser; data?: string; message?: TgMessage }
export interface TgUpdate { update_id: number; message?: TgMessage; callback_query?: TgCallback }

// ---------- tugmalar ----------

const BTN_BOOK = "📝 Maslahatga yozilish";
const BTN_MY = "📂 Arizalarim";
const BTN_SERVICES = "⚖️ Xizmatlar";
const BTN_CONTACT = "📞 Aloqa";
const BTN_CANCEL = "❌ Bekor qilish";
const BTN_SKIP = "⏭ O'tkazib yuborish";
const BTN_SEND_PHONE = "📱 Raqamni yuborish";

const MAIN_KB: ReplyKeyboard = {
  keyboard: [[{ text: BTN_BOOK }], [{ text: BTN_MY }, { text: BTN_SERVICES }], [{ text: BTN_CONTACT }]],
  resize_keyboard: true,
  is_persistent: true,
};
const CANCEL_KB: ReplyKeyboard = { keyboard: [[{ text: BTN_CANCEL }]], resize_keyboard: true };
const PHONE_KB: ReplyKeyboard = {
  keyboard: [[{ text: BTN_SEND_PHONE, request_contact: true }], [{ text: BTN_CANCEL }]],
  resize_keyboard: true,
};
const SKIP_KB: ReplyKeyboard = { keyboard: [[{ text: BTN_SKIP }], [{ text: BTN_CANCEL }]], resize_keyboard: true };

// ---------- sessiya (suhbat holati) ----------

type Step = "idle" | "svc" | "fmt" | "date" | "time" | "name" | "phone" | "msg" | "confirm";

interface BookingData {
  service_id?: number | null;
  service_title?: string | null;
  format?: string;
  date?: string;
  time?: string;
  full_name?: string;
  phone?: string;
  message?: string;
}

interface Session {
  step: Step;
  data: BookingData;
  msgId?: number; // inline tugmali joriy xabar (eskirgan tugmalarni aniqlash uchun)
  adminFails?: number;
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

async function getSession(chatId: number): Promise<Session> {
  const row = await queryOne<{ state: Session; updated_at: string }>(
    "SELECT state, updated_at FROM telegram_sessions WHERE chat_id = $1",
    [chatId]
  );
  if (!row || Date.now() - new Date(row.updated_at).getTime() > SESSION_TTL_MS) {
    return { step: "idle", data: {}, adminFails: row?.state?.adminFails };
  }
  return { step: row.state.step ?? "idle", data: row.state.data ?? {}, msgId: row.state.msgId, adminFails: row.state.adminFails };
}

async function saveSession(chatId: number, s: Session) {
  await query(
    `INSERT INTO telegram_sessions (chat_id, state, updated_at) VALUES ($1, $2, now())
     ON CONFLICT (chat_id) DO UPDATE SET state = EXCLUDED.state, updated_at = now()`,
    [chatId, JSON.stringify(s)]
  );
}

async function resetSession(chatId: number, keep?: Session) {
  await saveSession(chatId, { step: "idle", data: {}, adminFails: keep?.adminFails });
}

// ---------- yordamchilar ----------

function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function isSunday(iso: string) {
  return new Date(`${iso}T00:00:00Z`).getUTCDay() === 0;
}

function freeSlots(date: string): string[] {
  const now = tashkentNow();
  return TIME_SLOTS.filter((t) => date !== now.date || t > now.time);
}

/** Tanlash uchun keyingi 8 ish kuni (bo'sh vaqti qolgan kunlar) */
function availableDates(): string[] {
  const now = tashkentNow();
  const out: string[] = [];
  for (let i = 0; i <= BOOKING_MAX_DAYS_AHEAD && out.length < 8; i++) {
    const d = addDays(now.date, i);
    if (isSunday(d) || freeSlots(d).length === 0) continue;
    out.push(d);
  }
  return out;
}

function rows<T>(items: T[], perRow: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += perRow) out.push(items.slice(i, i + perRow));
  return out;
}

const CANCEL_BTN: InlineButton = { text: "❌ Bekor qilish", callback_data: "cancel" };

function summary(d: BookingData): string {
  return [
    `⚖️ Xizmat: <b>${esc(d.service_title ?? "Aniq emas")}</b>`,
    d.format ? `💬 Format: <b>${esc(FORMAT_UZ[d.format] ?? d.format)}</b>` : null,
    d.date ? `📅 Sana: <b>${esc(dateUz(d.date))}</b>` : null,
    d.time ? `🕐 Vaqt: <b>${esc(d.time)}</b>` : null,
    d.full_name ? `👤 Ism: <b>${esc(d.full_name)}</b>` : null,
    d.phone ? `📞 Telefon: <b>${esc(phoneUz(d.phone))}</b>` : null,
    d.message ? `📝 Izoh: ${esc(d.message)}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

function displayName(u?: TgUser): string {
  if (!u) return "";
  return [u.first_name, u.last_name].filter(Boolean).join(" ") || (u.username ? `@${u.username}` : "");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

async function isAdminChat(chatId: number): Promise<boolean> {
  return Boolean(await queryOne("SELECT 1 FROM telegram_admins WHERE chat_id = $1", [chatId]));
}

// ---------- ekranlar ----------

async function sendWelcome(chatId: number, user?: TgUser) {
  const name = user?.first_name ? `, ${esc(user.first_name)}` : "";
  await sendMessage(
    chatId,
    [
      `Assalomu alaykum${name}! 👋`,
      "",
      `<b>${esc(SITE.name)}</b> — ${esc(SITE.tagline.toLowerCase())} botiga xush kelibsiz.`,
      "",
      "Bu yerda siz:",
      "• yuristga maslahatga yozilishingiz,",
      "• arizangiz holatini kuzatishingiz,",
      "• xizmatlar va narxlar bilan tanishishingiz mumkin.",
      "",
      "Quyidagi menyudan tanlang 👇",
    ].join("\n"),
    MAIN_KB
  );
}

async function sendServices(chatId: number) {
  const list = await query<{ title: string; summary: string; price_from: number | null }>(
    "SELECT title, summary, price_from FROM services WHERE is_active ORDER BY sort_order, id"
  );
  if (!list.length) {
    await sendMessage(chatId, "Hozircha xizmatlar ro'yxati bo'sh.", MAIN_KB);
    return;
  }
  const fmt = (n: number) => new Intl.NumberFormat("ru-RU").format(n).replace(/ /g, " ");
  const text = [
    "⚖️ <b>Bizning xizmatlar</b>",
    "",
    ...list.map(
      (s) => `<b>${esc(s.title)}</b>\n${esc(s.summary)}\n💰 ${s.price_from !== null ? `${fmt(s.price_from)} so'mdan` : "Kelishilgan holda"}`
    ),
  ].join("\n\n");
  await sendMessage(chatId, text, {
    inline_keyboard: [[{ text: "📝 Maslahatga yozilish", callback_data: "book" }]],
  });
}

async function sendContact(chatId: number) {
  const site = process.env.SITE_URL || process.env.URL;
  await sendMessage(
    chatId,
    [
      `📞 <b>${esc(SITE.name)}</b>`,
      "",
      `☎️ Telefon: ${esc(SITE.phone)}`,
      `✉️ Email: ${esc(SITE.email)}`,
      `📍 Manzil: ${esc(SITE.address)}`,
      `🕘 Ish vaqti: ${esc(SITE.workHours)}`,
      site ? `🌐 Sayt: ${esc(site)}` : null,
    ]
      .filter(Boolean)
      .join("\n"),
    MAIN_KB
  );
}

async function sendMyConsultations(chatId: number) {
  const list = await query<{ code: string; status: string; preferred_date: string; preferred_time: string; title: string | null }>(
    `SELECT c.code, c.status, c.preferred_date, c.preferred_time, s.title
       FROM consultations c LEFT JOIN services s ON s.id = c.service_id
      WHERE c.telegram_chat_id = $1
      ORDER BY c.created_at DESC LIMIT 10`,
    [chatId]
  );
  if (!list.length) {
    await sendMessage(chatId, "Sizda hali bot orqali yuborilgan arizalar yo'q.\n\nYangi ariza uchun «📝 Maslahatga yozilish» tugmasini bosing.", MAIN_KB);
    return;
  }
  const text = [
    "📂 <b>Sizning arizalaringiz</b>",
    "",
    ...list.map(
      (c) =>
        `<b>${esc(c.code)}</b> — ${STATUS_UZ[c.status] ?? esc(c.status)}\n⚖️ ${esc(c.title ?? "Aniq emas")}\n📅 ${esc(dateUz(c.preferred_date))}, ${esc(c.preferred_time)}`
    ),
  ].join("\n\n");
  await sendMessage(chatId, text, MAIN_KB);
}

// ---------- ariza bosqichlari ----------

async function askService(chatId: number, s: Session, editId?: number) {
  const list = await query<{ id: number; title: string }>("SELECT id, title FROM services WHERE is_active ORDER BY sort_order, id");
  const kb: InlineKeyboard = {
    inline_keyboard: [
      ...list.map((x) => [{ text: x.title, callback_data: `svc:${x.id}` }]),
      [{ text: "🤔 Aniq emas / boshqa", callback_data: "svc:0" }],
      [CANCEL_BTN],
    ],
  };
  const text = "📝 <b>Maslahatga yozilish</b>\n\n<b>1/7.</b> Qaysi yo'nalish bo'yicha maslahat kerak?";
  let msgId = editId;
  if (editId) await editMessage(chatId, editId, text, kb);
  else {
    const sent = await sendMessage(chatId, text, kb) as { message_id: number } | null;
    msgId = sent?.message_id;
  }
  s.step = "svc";
  s.data = {};
  s.msgId = msgId;
  await saveSession(chatId, s);
}

async function askFormat(chatId: number, s: Session) {
  s.step = "fmt";
  await saveSession(chatId, s);
  await editMessage(chatId, s.msgId!, `${summary(s.data)}\n\n<b>2/7.</b> Maslahat qanday formatda bo'lsin?`, {
    inline_keyboard: [
      [{ text: FORMAT_UZ.office, callback_data: "fmt:office" }],
      [{ text: FORMAT_UZ.online, callback_data: "fmt:online" }],
      [{ text: FORMAT_UZ.phone, callback_data: "fmt:phone" }],
      [CANCEL_BTN],
    ],
  });
}

async function askDate(chatId: number, s: Session, note = "") {
  s.step = "date";
  await saveSession(chatId, s);
  const dates = availableDates();
  const btns = dates.map((d) => ({ text: dateUz(d), callback_data: `date:${d}` }));
  await editMessage(chatId, s.msgId!, `${note ? `⚠️ ${esc(note)}\n\n` : ""}${summary(s.data)}\n\n<b>3/7.</b> Qaysi kun qulay?`, {
    inline_keyboard: [...rows(btns, 2), [CANCEL_BTN]],
  });
}

async function askTime(chatId: number, s: Session) {
  s.step = "time";
  await saveSession(chatId, s);
  const btns = freeSlots(s.data.date!).map((t) => ({ text: t, callback_data: `time:${t}` }));
  await editMessage(chatId, s.msgId!, `${summary(s.data)}\n\n<b>4/7.</b> Qaysi vaqt qulay?`, {
    inline_keyboard: [...rows(btns, 4), [{ text: "⬅️ Boshqa kun", callback_data: "back:date" }], [CANCEL_BTN]],
  });
}

async function askName(chatId: number, s: Session) {
  s.step = "name";
  await saveSession(chatId, s);
  await editMessage(chatId, s.msgId!, summary(s.data));
  await sendMessage(chatId, "<b>5/7.</b> Ism-familiyangizni yozing:", CANCEL_KB);
}

async function askPhone(chatId: number, s: Session) {
  s.step = "phone";
  await saveSession(chatId, s);
  await sendMessage(chatId, "<b>6/7.</b> Telefon raqamingizni yuboring — pastdagi tugmani bosing yoki yozing (masalan: <code>+998 90 123 45 67</code>):", PHONE_KB);
}

async function askMessage(chatId: number, s: Session) {
  s.step = "msg";
  await saveSession(chatId, s);
  await sendMessage(chatId, "<b>7/7.</b> Masalangizni qisqacha yozing (ixtiyoriy) yoki «O'tkazib yuborish» ni bosing:", SKIP_KB);
}

async function askConfirm(chatId: number, s: Session) {
  s.step = "confirm";
  await sendMessage(chatId, "Deyarli tayyor ✅", { remove_keyboard: true });
  const sent = (await sendMessage(
    chatId,
    `📋 <b>Ma'lumotlarni tekshiring:</b>\n\n${summary(s.data)}\n\n<i>«Tasdiqlash» tugmasini bosib, shaxsiy ma'lumotlaringizni qayta ishlashga rozilik bildirasiz.</i>`,
    { inline_keyboard: [[{ text: "✅ Tasdiqlash", callback_data: "ok" }], [CANCEL_BTN]] }
  )) as { message_id: number } | null;
  s.msgId = sent?.message_id;
  await saveSession(chatId, s);
}

async function submitBooking(chatId: number, s: Session) {
  const d = s.data;
  let data;
  try {
    data = parse(consultationSchema, {
      full_name: d.full_name,
      phone: d.phone,
      email: "",
      service_id: d.service_id ?? null,
      lawyer_id: null,
      format: d.format,
      preferred_date: d.date,
      preferred_time: d.time,
      message: d.message ?? "",
      consent: true,
    });
  } catch (err) {
    if (err instanceof HttpError && err.details && (err.details.preferred_date || err.details.preferred_time)) {
      // vaqt o'tib ketgan bo'lishi mumkin — kunni qayta tanlash
      s.data.date = undefined;
      s.data.time = undefined;
      await askDate(chatId, s, err.details.preferred_time || err.details.preferred_date);
      return;
    }
    const msg = err instanceof HttpError ? Object.values(err.details ?? {})[0] ?? err.message : "Xatolik yuz berdi";
    await editMessage(chatId, s.msgId!, `⚠️ ${esc(msg)}\n\nIltimos, qaytadan urinib ko'ring.`);
    await resetSession(chatId, s);
    await sendMessage(chatId, "Asosiy menyu 👇", MAIN_KB);
    return;
  }

  try {
    await rateLimit("consultations", `tg:${chatId}`, 5, 60);
  } catch (err) {
    await editMessage(chatId, s.msgId!, `⚠️ ${esc((err as Error).message)}`);
    await resetSession(chatId, s);
    await sendMessage(chatId, "Asosiy menyu 👇", MAIN_KB);
    return;
  }

  const created = await createConsultation(data, `tg:${chatId}`, "telegram", chatId);
  await resetSession(chatId, s);
  await editMessage(chatId, s.msgId!, `${summary(s.data)}\n\n✅ <b>Tasdiqlandi</b>`);
  await sendMessage(
    chatId,
    [
      "🎉 <b>Arizangiz qabul qilindi!</b>",
      "",
      `Ariza raqami: <code>${esc(created.code)}</code>`,
      "",
      "Mutaxassisimiz tez orada siz bilan bog'lanib, vaqtni tasdiqlaydi. Holat o'zgarganda shu yerga xabar yuboramiz 🔔",
    ].join("\n"),
    MAIN_KB
  );
  await notifyNewConsultation(created.id);
}

// ---------- admin ----------

async function handleAdminCommand(chatId: number, arg: string, s: Session, user?: TgUser) {
  const code = process.env.TELEGRAM_ADMIN_CODE;
  if (!code) {
    await sendMessage(chatId, "Admin rejimi sozlanmagan (TELEGRAM_ADMIN_CODE).");
    return;
  }
  if ((s.adminFails ?? 0) >= 5) {
    await sendMessage(chatId, "Juda ko'p noto'g'ri urinish. Administrator bilan bog'laning.");
    return;
  }
  if (!arg || !safeEqual(arg, code)) {
    s.adminFails = (s.adminFails ?? 0) + 1;
    await saveSession(chatId, s);
    await sendMessage(chatId, "❌ Kod noto'g'ri.");
    return;
  }
  s.adminFails = 0;
  await saveSession(chatId, s);
  await query(
    `INSERT INTO telegram_admins (chat_id, name) VALUES ($1, $2)
     ON CONFLICT (chat_id) DO UPDATE SET name = EXCLUDED.name`,
    [chatId, displayName(user).slice(0, 160)]
  );
  await sendMessage(
    chatId,
    "✅ <b>Siz admin sifatida ulandingiz.</b>\n\nEndi har bir yangi ariza va xabar shu yerga keladi. Arizalar holatini xabar ostidagi tugmalar orqali o'zgartirishingiz mumkin.\n\nO'chirish: /admin_off",
    MAIN_KB
  );
}

async function handleStatusCallback(cq: TgCallback, id: number, status: string) {
  const chatId = cq.message!.chat.id;
  if (!(await isAdminChat(chatId))) {
    await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Ruxsat yo'q", show_alert: true });
    return;
  }
  if (!(STATUSES as readonly string[]).includes(status)) {
    await tg("answerCallbackQuery", { callback_query_id: cq.id });
    return;
  }
  const res = await setConsultationStatus(id, status);
  if (!res.found) {
    await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Ariza topilmadi (o'chirilgan bo'lishi mumkin)", show_alert: true });
    return;
  }
  await tg("answerCallbackQuery", { callback_query_id: cq.id, text: `Holat: ${STATUS_UZ[status]}` });
  const c = await loadConsultation(id);
  if (c) {
    const time = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Tashkent", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }).format(new Date());
    await editMessage(
      chatId,
      cq.message!.message_id,
      adminConsultationText(c, `✏️ <i>${esc(displayName(cq.from))} — ${time}</i>`),
      adminStatusKeyboard(c)
    );
  }
  if (res.changed) await notifyClientStatus(id);
}

// ---------- asosiy ishlovchilar ----------

async function handleMessage(m: TgMessage) {
  if (m.chat.type !== "private") return;
  const chatId = m.chat.id;
  const text = (m.text ?? "").trim();
  const s = await getSession(chatId);

  // buyruqlar
  if (text.startsWith("/")) {
    const [cmdRaw, ...rest] = text.split(/\s+/);
    const cmd = cmdRaw.split("@")[0].toLowerCase();
    if (cmd === "/start") {
      await resetSession(chatId, s);
      await sendWelcome(chatId, m.from);
      return;
    }
    if (cmd === "/cancel") {
      await resetSession(chatId, s);
      await sendMessage(chatId, "Bekor qilindi. Asosiy menyu 👇", MAIN_KB);
      return;
    }
    if (cmd === "/help") {
      await sendMessage(chatId, "Menyudan foydalaning:\n\n📝 Maslahatga yozilish — yangi ariza\n📂 Arizalarim — arizalar holati\n⚖️ Xizmatlar — xizmatlar va narxlar\n📞 Aloqa — kontaktlar\n\n/cancel — joriy amalni bekor qilish", MAIN_KB);
      return;
    }
    if (cmd === "/admin") {
      await handleAdminCommand(chatId, rest.join(" ").trim(), s, m.from);
      return;
    }
    if (cmd === "/admin_off") {
      await query("DELETE FROM telegram_admins WHERE chat_id = $1", [chatId]);
      await sendMessage(chatId, "Admin bildirishnomalari o'chirildi.", MAIN_KB);
      return;
    }
  }

  // asosiy menyu tugmalari — istalgan bosqichda ishlaydi
  if (text === BTN_CANCEL) {
    await resetSession(chatId, s);
    await sendMessage(chatId, "Bekor qilindi. Asosiy menyu 👇", MAIN_KB);
    return;
  }
  if (text === BTN_BOOK) return askService(chatId, s);
  if (text === BTN_MY) return sendMyConsultations(chatId);
  if (text === BTN_SERVICES) return sendServices(chatId);
  if (text === BTN_CONTACT) return sendContact(chatId);

  switch (s.step) {
    case "name": {
      if (text.length < 3 || text.length > 160 || text.startsWith("/")) {
        await sendMessage(chatId, "Iltimos, ism-familiyangizni to'liq yozing (kamida 3 ta harf):", CANCEL_KB);
        return;
      }
      s.data.full_name = text;
      return askPhone(chatId, s);
    }
    case "phone": {
      const raw = m.contact?.phone_number ?? text;
      const phone = raw ? normalizePhone(raw) : null;
      if (!phone) {
        await sendMessage(chatId, "Telefon raqami noto'g'ri. O'zbekiston raqamini kiriting, masalan: <code>+998 90 123 45 67</code>", PHONE_KB);
        return;
      }
      s.data.phone = phone;
      return askMessage(chatId, s);
    }
    case "msg": {
      if (text === BTN_SKIP) s.data.message = "";
      else if (!text) {
        await sendMessage(chatId, "Matn yozing yoki «O'tkazib yuborish» ni bosing.", SKIP_KB);
        return;
      } else s.data.message = text.slice(0, 2000);
      return askConfirm(chatId, s);
    }
    case "svc":
    case "fmt":
    case "date":
    case "time":
    case "confirm":
      await sendMessage(chatId, "Iltimos, yuqoridagi xabardagi tugmalardan birini tanlang 👆 yoki «❌ Bekor qilish» ni bosing.");
      return;
    default:
      await sendMessage(chatId, "Kerakli bo'limni menyudan tanlang 👇", MAIN_KB);
  }
}

async function handleCallback(cq: TgCallback) {
  const data = cq.data ?? "";
  const msg = cq.message;
  if (!msg || msg.chat.type !== "private") {
    await tg("answerCallbackQuery", { callback_query_id: cq.id });
    return;
  }
  const chatId = msg.chat.id;

  // admin: holatni o'zgartirish
  const st = /^st:(\d+):([a-z_]+)$/.exec(data);
  if (st) return handleStatusCallback(cq, Number(st[1]), st[2]);

  const s = await getSession(chatId);

  if (data === "book") {
    await tg("answerCallbackQuery", { callback_query_id: cq.id });
    return askService(chatId, s);
  }

  // eskirgan xabardagi tugmalar
  if (s.step === "idle" || s.msgId !== msg.message_id) {
    await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Bu tugma eskirgan. Qaytadan boshlang.", show_alert: false });
    return;
  }
  await tg("answerCallbackQuery", { callback_query_id: cq.id });

  if (data === "cancel") {
    await editMessage(chatId, msg.message_id, "❌ Ariza bekor qilindi.");
    await resetSession(chatId, s);
    await sendMessage(chatId, "Asosiy menyu 👇", MAIN_KB);
    return;
  }

  const [kind, value] = [data.split(":")[0], data.slice(data.indexOf(":") + 1)];

  if (s.step === "svc" && kind === "svc") {
    const id = Number(value);
    if (id === 0) {
      s.data.service_id = null;
      s.data.service_title = null;
    } else {
      const svc = await queryOne<{ id: number; title: string }>("SELECT id, title FROM services WHERE id = $1 AND is_active", [id]);
      if (!svc) return askService(chatId, s, msg.message_id);
      s.data.service_id = svc.id;
      s.data.service_title = svc.title;
    }
    return askFormat(chatId, s);
  }
  if (s.step === "fmt" && kind === "fmt" && FORMAT_UZ[value]) {
    s.data.format = value;
    return askDate(chatId, s);
  }
  if (s.step === "date" && kind === "date") {
    if (!availableDates().includes(value)) return askDate(chatId, s, "Bu kun endi mavjud emas, boshqasini tanlang");
    s.data.date = value;
    return askTime(chatId, s);
  }
  if (s.step === "time" && data === "back:date") {
    s.data.date = undefined;
    return askDate(chatId, s);
  }
  if (s.step === "time" && kind === "time") {
    if (!freeSlots(s.data.date!).includes(value)) return askTime(chatId, s);
    s.data.time = value;
    return askName(chatId, s);
  }
  if (s.step === "confirm" && data === "ok") return submitBooking(chatId, s);
}

/** Webhook so'rovini tekshirish */
export function verifyWebhookSecret(req: Request): boolean {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
  const got = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  return Boolean(expected) && safeEqual(got, expected!);
}

export async function handleUpdate(u: TgUpdate): Promise<void> {
  if (u.callback_query) await handleCallback(u.callback_query);
  else if (u.message) await handleMessage(u.message);
}
