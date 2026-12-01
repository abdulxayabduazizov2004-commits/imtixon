import { z } from "zod";
import { HttpError } from "./http.js";
import { BOOKING_MAX_DAYS_AHEAD, TIME_SLOTS } from "../shared/constants.js";

export { TIME_SLOTS };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TZ = "Asia/Tashkent";


export const STATUSES = ["new", "confirmed", "in_progress", "completed", "cancelled"] as const;
export const FORMATS = ["office", "online", "phone"] as const;
export const ICONS = ["scale", "heart-handshake", "briefcase", "users", "shield", "building", "file-text", "landmark", "gavel", "globe"] as const;

/** Bugungi sana va vaqt Toshkent vaqti bo'yicha */
export function tashkentNow(): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  const full = digits.length === 9 ? `998${digits}` : digits;
  if (!/^998\d{9}$/.test(full)) return null;
  return `+${full}`;
}

const phone = z
  .string()
  .trim()
  .max(30)
  .transform((v, ctx) => {
    const p = normalizePhone(v);
    if (!p) {
      ctx.addIssue({ code: "custom", message: "Telefon raqami noto'g'ri. Namuna: +998 90 123 45 67" });
      return z.NEVER;
    }
    return p;
  });

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(160, "Email juda uzun")
  .optional()
  .default("")
  .refine((v) => v === "" || EMAIL_RE.test(v), "Email manzili noto'g'ri")
  .transform((v) => (v === "" ? null : v));

const fullName = z
  .string()
  .trim()
  .min(3, "Ism-familiya kamida 3 ta belgidan iborat bo'lsin")
  .max(160, "Ism-familiya juda uzun");

const honeypot = z.string().max(0, "Spam aniqlandi").optional();

const optionalId = z
  .union([z.number().int().positive(), z.null()])
  .optional()
  .transform((v) => v ?? null);

export const consultationSchema = z
  .object({
    full_name: fullName,
    phone,
    email: optionalEmail,
    service_id: optionalId,
    lawyer_id: optionalId,
    format: z.enum(FORMATS, "Maslahat turini tanlang"),
    preferred_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Sanani tanlang"),
    preferred_time: z.enum(TIME_SLOTS, "Vaqtni tanlang"),
    message: z.string().trim().max(2000, "Xabar 2000 belgidan oshmasin").optional().default(""),
    consent: z.literal(true, "Shaxsiy ma'lumotlarni qayta ishlashga rozilik bering"),
    website: honeypot,
  })
  .superRefine((v, ctx) => {
    const d = new Date(`${v.preferred_date}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v.preferred_date) {
      ctx.addIssue({ code: "custom", path: ["preferred_date"], message: "Sana noto'g'ri" });
      return;
    }
    const now = tashkentNow();
    if (v.preferred_date < now.date) {
      ctx.addIssue({ code: "custom", path: ["preferred_date"], message: "O'tgan sanani tanlab bo'lmaydi" });
    } else if (v.preferred_date > addDays(now.date, BOOKING_MAX_DAYS_AHEAD)) {
      ctx.addIssue({ code: "custom", path: ["preferred_date"], message: `Sana ${BOOKING_MAX_DAYS_AHEAD} kundan uzoq bo'lmasin` });
    } else if (d.getUTCDay() === 0) {
      ctx.addIssue({ code: "custom", path: ["preferred_date"], message: "Yakshanba — dam olish kuni" });
    } else if (v.preferred_date === now.date && v.preferred_time <= now.time) {
      ctx.addIssue({ code: "custom", path: ["preferred_time"], message: "Bu vaqt o'tib ketgan, boshqa vaqtni tanlang" });
    }
  });

export const messageSchema = z.object({
  full_name: fullName,
  phone,
  email: optionalEmail,
  subject: z.string().trim().max(200, "Mavzu juda uzun").optional().default(""),
  body: z.string().trim().min(10, "Xabar kamida 10 ta belgidan iborat bo'lsin").max(3000, "Xabar 3000 belgidan oshmasin"),
  consent: z.literal(true, "Shaxsiy ma'lumotlarni qayta ishlashga rozilik bering"),
  website: honeypot,
});

export const statusLookupSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^YM-[A-Z0-9]{6}$/, "Ariza raqami noto'g'ri (namuna: YM-AB12CD)"),
  phone,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(160).refine((v) => EMAIL_RE.test(v), "Email manzili noto'g'ri"),
  password: z.string().min(1, "Parolni kiriting").max(200),
});

export const consultationUpdateSchema = z
  .object({
    status: z.enum(STATUSES).optional(),
    admin_note: z.string().trim().max(3000).optional(),
    lawyer_id: z.union([z.number().int().positive(), z.null()]).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Yangilanadigan maydon yo'q");

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug faqat lotin harflari, raqam va '-' dan iborat bo'lsin");

export const serviceSchema = z.object({
  title: z.string().trim().min(2, "Nomi kamida 2 belgi").max(160),
  slug: z.union([slug, z.literal("")]).optional().default(""),
  summary: z.string().trim().min(10, "Qisqa tavsif kamida 10 belgi").max(400),
  description: z.string().trim().max(5000).optional().default(""),
  icon: z.enum(ICONS).optional().default("scale"),
  price_from: z.union([z.number().int().min(0).max(1_000_000_000), z.null()]).optional().default(null),
  sort_order: z.number().int().min(-1000).max(1000).optional().default(0),
  is_active: z.boolean().optional().default(true),
});

const optionalHttpsUrl = z
  .string()
  .trim()
  .max(1000)
  .optional()
  .default("")
  .refine((v) => {
    if (v === "") return true;
    try {
      return new URL(v).protocol === "https:";
    } catch {
      return false;
    }
  }, "Rasm manzili https:// bilan boshlanadigan to'g'ri URL bo'lsin")
  .transform((v) => (v === "" ? null : v));

export const lawyerSchema = z.object({
  full_name: fullName,
  position: z.string().trim().min(2, "Lavozimni kiriting").max(160),
  specialization: z.string().trim().max(255).optional().default(""),
  experience_years: z.number().int().min(0).max(80).optional().default(0),
  bio: z.string().trim().max(3000).optional().default(""),
  photo_url: optionalHttpsUrl,
  sort_order: z.number().int().min(-1000).max(1000).optional().default(0),
  is_active: z.boolean().optional().default(true),
});

export function parse<T extends z.ZodType>(schema: T, data: unknown): z.output<T> {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const details: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.length ? String(issue.path[0]) : "_";
    if (details[key]) continue;
    details[key] =
      issue.code === "invalid_type" ? "Maydon to'ldirilishi shart yoki noto'g'ri formatda" : issue.message;
  }
  throw new HttpError(400, "Ma'lumotlarda xatolik bor", details);
}

const TRANSLIT: Record<string, string> = {
  "o'": "o", "g'": "g", "oʻ": "o", "gʻ": "g", "o‘": "o", "g‘": "g", sh: "sh", ch: "ch",
};

export function slugify(input: string): string {
  let s = input.toLowerCase();
  for (const [k, v] of Object.entries(TRANSLIT)) s = s.split(k).join(v);
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['ʻʼ‘’`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120) || `xizmat-${Date.now()}`;
}
