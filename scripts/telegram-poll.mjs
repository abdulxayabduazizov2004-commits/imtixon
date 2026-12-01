// LOKAL ishlab chiqish uchun: Telegram'dan yangilanishlarni (getUpdates) olib, lokal serverga uzatadi.
// Production'da kerak emas — u yerda webhook ishlatiladi (npm run telegram:setup).
// Ishga tushirish: avval `npm run dev`, keyin alohida terminalda `npm run telegram:poll`
// Diqqat: bu skript webhook'ni o'chiradi. Production'ga qaytishda `npm run telegram:setup` ni qayta ishga tushiring.
import "dotenv/config";

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const local = (process.env.LOCAL_URL || "http://localhost:8888").replace(/\/+$/, "");
if (!token || !secret) {
  console.error("✗ TELEGRAM_BOT_TOKEN va TELEGRAM_WEBHOOK_SECRET .env faylida bo'lishi kerak");
  process.exit(1);
}

const api = (method, payload = {}) =>
  fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).then((r) => r.json());

await api("deleteWebhook", { drop_pending_updates: false });
const me = await api("getMe");
console.log(`→ @${me.result?.username} — lokal polling boshlandi (${local}). To'xtatish: Ctrl+C`);

let offset = 0;
for (;;) {
  try {
    const res = await api("getUpdates", { offset, timeout: 25, allowed_updates: ["message", "callback_query"] });
    if (!res.ok) {
      console.error("getUpdates:", res.description);
      await new Promise((r) => setTimeout(r, 3000));
      continue;
    }
    for (const update of res.result) {
      offset = update.update_id + 1;
      const r = await fetch(`${local}/api/telegram/webhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Telegram-Bot-Api-Secret-Token": secret },
        body: JSON.stringify(update),
      }).catch((e) => ({ ok: false, status: e.message }));
      const kind = update.message ? `xabar: ${update.message.text ?? "[kontakt]"}` : `tugma: ${update.callback_query?.data}`;
      console.log(`${r.ok ? "✓" : "✗ " + r.status} ${kind}`);
    }
  } catch (err) {
    console.error("Xato:", err.message);
    await new Promise((r) => setTimeout(r, 3000));
  }
}
