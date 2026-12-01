// PostgreSQL migratsiyasi: sxema + boshlang'ich ma'lumotlar + admin foydalanuvchi.
// Ishga tushirish: npm run db:migrate   (DATABASE_URL .env faylida yoki muhitda bo'lishi kerak)
import "dotenv/config";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";
import bcrypt from "bcryptjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function buildConfig() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL o'rnatilmagan (.env faylini tekshiring)");
  const url = new URL(raw);
  const sslParam = url.searchParams.get("sslmode");
  ["sslmode", "channel_binding", "sslrootcert", "sslcert", "sslkey"].forEach((k) => url.searchParams.delete(k));
  const sslEnv = (process.env.DATABASE_SSL ?? "").toLowerCase();
  const useSsl = sslEnv ? sslEnv === "true" : Boolean(sslParam && sslParam !== "disable");
  return {
    connectionString: url.toString(),
    ssl: useSsl
      ? { rejectUnauthorized: (process.env.DATABASE_SSL_REJECT_UNAUTHORIZED ?? "true").toLowerCase() !== "false" }
      : false,
  };
}

async function main() {
  const client = new pg.Client(buildConfig());
  await client.connect();
  try {
    console.log("→ Sxema qo'llanmoqda...");
    await client.query(await readFile(path.join(root, "db/schema.sql"), "utf8"));

    const { rows } = await client.query(
      "SELECT (SELECT count(*) FROM services)::int AS s, (SELECT count(*) FROM lawyers)::int AS l"
    );
    if (rows[0].s === 0 && rows[0].l === 0) {
      console.log("→ Boshlang'ich ma'lumotlar qo'shilmoqda...");
      await client.query(await readFile(path.join(root, "db/seed.sql"), "utf8"));
    } else {
      console.log("→ Ma'lumotlar mavjud, seed o'tkazib yuborildi.");
    }

    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (email && password) {
      if (password.length < 8) throw new Error("ADMIN_PASSWORD kamida 8 belgidan iborat bo'lishi kerak");
      const hash = await bcrypt.hash(password, 12);
      await client.query(
        `INSERT INTO admins (email, name, password_hash) VALUES ($1, $2, $3)
         ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, name = EXCLUDED.name`,
        [email, process.env.ADMIN_NAME?.trim() || "Administrator", hash]
      );
      console.log(`→ Admin tayyor: ${email}`);
    } else {
      console.log("! ADMIN_EMAIL / ADMIN_PASSWORD berilmagan — admin yaratilmadi.");
    }
    console.log("✓ Migratsiya muvaffaqiyatli yakunlandi.");
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("✗ Migratsiya xatosi:", err.message);
  process.exit(1);
});
