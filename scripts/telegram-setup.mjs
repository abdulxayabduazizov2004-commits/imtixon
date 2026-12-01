// Telegram webhook'ni production sayt manziliga o'rnatadi va bot menyusini sozlaydi.
// Ishga tushirish: npm run telegram:setup
// Kerakli o'zgaruvchilar (.env): TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, SITE_URL
import "dotenv/config";

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const site = (process.env.SITE_URL || "").replace(/\/+$/, "");

function fail(msg) {
  console.error("✗", msg);
  process.exit(1);
}
if (!token) fail("TELEGRAM_BOT_TOKEN o'rnatilmagan");
if (!secret || !/^[A-Za-z0-9_-]{8,256}$/.test(secret)) fail("TELEGRAM_WEBHOOK_SECRET 8-256 belgi (A-Z, a-z, 0-9, _ -) bo'lishi kerak");
if (!/^https:\/\//.test(site)) fail("SITE_URL https:// bilan boshlanishi kerak (masalan https://adolathuquq.netlify.app)");

async function call(method, payload = {}) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!data.ok) fail(`${method}: ${data.description}`);
  return data.result;
}

const me = await call("getMe");
console.log(`→ Bot: @${me.username}`);

await call("setWebhook", {
  url: `${site}/api/telegram/webhook`,
  secret_token: secret,
  allowed_updates: ["message", "callback_query"],
  drop_pending_updates: true,
});
await call("setMyCommands", {
  commands: [
    { command: "start", description: "Bosh menyu" },
    { command: "cancel", description: "Joriy amalni bekor qilish" },
    { command: "help", description: "Yordam" },
  ],
});
await call("setMyDescription", {
  description: "Yuristga onlayn maslahatga yozilish, ariza holatini kuzatish va xizmatlar haqida ma'lumot.",
});

const info = await call("getWebhookInfo");
console.log(`→ Webhook: ${info.url}`);
console.log("✓ Telegram bot sozlandi.");
