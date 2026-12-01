import type { ConsultationFormat, ConsultationStatus } from "./types";

export const STATUS_LABELS: Record<ConsultationStatus, string> = {
  new: "Yangi",
  confirmed: "Tasdiqlangan",
  in_progress: "Jarayonda",
  completed: "Yakunlangan",
  cancelled: "Bekor qilingan",
};

export const FORMAT_LABELS: Record<ConsultationFormat, string> = {
  office: "Ofisda",
  online: "Onlayn (video)",
  phone: "Telefon orqali",
};

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const MONTHS_SHORT = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];
const WEEKDAYS = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];

/** "2026-12-05" -> "5-dekabr, 2026 (shanba)" */
export function formatDate(iso: string, withWeekday = false): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const [, y, mo, d] = m;
  const base = `${Number(d)}-${MONTHS[Number(mo) - 1]}, ${y}`;
  if (!withWeekday) return base;
  const wd = new Date(`${y}-${mo}-${d}T00:00:00Z`).getUTCDay();
  return `${base} (${WEEKDAYS[wd]})`;
}

export function formatShortDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${Number(m[3])} ${MONTHS_SHORT[Number(m[2]) - 1]}`;
}

/** Timestamp -> Toshkent vaqti bo'yicha "05.12.2026, 14:30" */
export function formatDateTime(ts: string): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Asia/Tashkent",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatMoney(n: number | null): string {
  if (n === null || n === undefined) return "Kelishilgan holda";
  return `${new Intl.NumberFormat("ru-RU").format(n).replace(/ /g, " ")} so'm`;
}

/** Telefon kiritishda avtomatik formatlash: +998 90 123 45 67 */
export function formatPhoneInput(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (!digits) return "";
  // "+998 " prefiksi turganda to'liq raqam joylashtirilsa (paste) — takroriy 998 ni olib tashlash
  if (digits.length > 12 && digits.startsWith("998998")) digits = digits.slice(3);
  if (!digits.startsWith("998")) {
    // "+99" kabi qisman prefiks — o'chirish (backspace) to'g'ri ishlashi uchun
    if ("998".startsWith(digits)) return `+${digits}`;
    digits = `998${digits}`;
  }
  digits = digits.slice(0, 12);
  const p = [digits.slice(0, 3), digits.slice(3, 5), digits.slice(5, 8), digits.slice(8, 10), digits.slice(10, 12)];
  return `+${p.filter(Boolean).join(" ")}`;
}

export function isPhoneComplete(value: string): boolean {
  return /^998\d{9}$/.test(value.replace(/\D/g, ""));
}

export function displayPhone(phone: string): string {
  return formatPhoneInput(phone);
}

/** Toshkent vaqti bo'yicha bugungi sana va vaqt */
export function tashkentNow(): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isSunday(iso: string): boolean {
  return new Date(`${iso}T00:00:00Z`).getUTCDay() === 0;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

export function plural(n: number, word: string): string {
  return `${n} ${word}`;
}
