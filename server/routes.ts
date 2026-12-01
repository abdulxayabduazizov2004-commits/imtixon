import bcrypt from "bcryptjs";
import { query, queryOne } from "./db.js";
import { HttpError, json, readJson } from "./http.js";
import { Router, type RouteCtx } from "./router.js";
import {
  clearSessionCookie, createSessionToken, requireAdmin, sessionCookie, getSession,
} from "./auth.js";
import { assertRefs, createConsultation, rateLimit } from "./consultations.js";
import { notifyClientStatus, notifyNewConsultation, notifyNewMessage, telegramEnabled } from "./telegram.js";
import { handleUpdate, verifyWebhookSecret, type TgUpdate } from "./bot.js";
import {
  consultationSchema, consultationUpdateSchema, lawyerSchema, loginSchema, messageSchema,
  parse, serviceSchema, slugify, statusLookupSchema, STATUSES, TIME_SLOTS,
} from "./validation.js";

export const router = new Router();

// ---------- yordamchi funksiyalar ----------

function idParam(ctx: RouteCtx): number {
  const id = Number(ctx.params.id);
  if (!Number.isInteger(id) || id <= 0 || id > 2_147_483_647) throw new HttpError(400, "ID noto'g'ri");
  return id;
}

function pageParams(url: URL, defSize = 20) {
  const page = Math.max(1, Math.min(10_000, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1));
  const size = Math.max(1, Math.min(100, Number.parseInt(url.searchParams.get("pageSize") ?? String(defSize), 10) || defSize));
  return { page, size, offset: (page - 1) * size };
}

async function guard(ctx: RouteCtx) {
  const session = await requireAdmin(ctx.req);
  const exists = await queryOne("SELECT id FROM admins WHERE id = $1", [session.id]);
  if (!exists) throw new HttpError(401, "Sessiya yaroqsiz. Qayta kiring");
  return session;
}

// ---------- ochiq (public) API ----------

router.get("/health", async () => {
  await query("SELECT 1");
  return json({ ok: true, time: new Date().toISOString() });
});

router.get("/services", async () => {
  const rows = await query(
    `SELECT id, slug, title, summary, description, icon, price_from
       FROM services WHERE is_active ORDER BY sort_order, id`
  );
  return json({ items: rows }, 200, { "Cache-Control": "public, max-age=60" });
});

router.get("/services/:slug", async (ctx) => {
  const row = await queryOne(
    `SELECT id, slug, title, summary, description, icon, price_from
       FROM services WHERE slug = $1 AND is_active`,
    [ctx.params.slug.slice(0, 120)]
  );
  if (!row) throw new HttpError(404, "Xizmat topilmadi");
  return json({ item: row });
});

router.get("/lawyers", async () => {
  const rows = await query(
    `SELECT id, full_name, position, specialization, experience_years, bio, photo_url
       FROM lawyers WHERE is_active ORDER BY sort_order, id`
  );
  return json({ items: rows }, 200, { "Cache-Control": "public, max-age=60" });
});

router.get("/slots", async () => json({ items: TIME_SLOTS }));

router.post("/consultations", async (ctx) => {
  const data = parse(consultationSchema, await readJson(ctx.req));
  await rateLimit("consultations", ctx.ip, 5, 60);
  await assertRefs(data.service_id, data.lawyer_id, true);
  const created = await createConsultation(data, ctx.ip, "web");
  await notifyNewConsultation(created.id);
  return json({ code: created.code, created_at: created.created_at }, 201);
});

router.post("/consultations/status", async (ctx) => {
  const { code, phone } = parse(statusLookupSchema, await readJson(ctx.req));
  const row = await queryOne(
    `SELECT c.code, c.status, c.format, c.preferred_date, c.preferred_time, c.created_at, c.updated_at,
            s.title AS service_title, l.full_name AS lawyer_name
       FROM consultations c
       LEFT JOIN services s ON s.id = c.service_id
       LEFT JOIN lawyers  l ON l.id = c.lawyer_id
      WHERE c.code = $1 AND c.phone = $2`,
    [code, phone]
  );
  if (!row) throw new HttpError(404, "Bunday raqam va telefon bilan ariza topilmadi");
  return json({ item: row });
});

router.post("/messages", async (ctx) => {
  const data = parse(messageSchema, await readJson(ctx.req));
  await rateLimit("messages", ctx.ip, 5, 60);
  await query(
    `INSERT INTO messages (full_name, phone, email, subject, body, client_ip) VALUES ($1,$2,$3,$4,$5,$6)`,
    [data.full_name, data.phone, data.email, data.subject, data.body, ctx.ip]
  );
  await notifyNewMessage(data);
  return json({ ok: true }, 201);
});

// ---------- Telegram webhook ----------

router.post("/telegram/webhook", async (ctx) => {
  if (!telegramEnabled()) throw new HttpError(404, "Endpoint topilmadi");
  if (!verifyWebhookSecret(ctx.req)) throw new HttpError(403, "Ruxsat yo'q");
  const update = (await readJson(ctx.req)) as TgUpdate;
  try {
    await handleUpdate(update);
  } catch (err) {
    // Telegram xato javobda so'rovni qayta-qayta yuboradi — shuning uchun doim 200 qaytaramiz
    console.error("[telegram] update failed:", err);
  }
  return json({ ok: true });
});

// ---------- autentifikatsiya ----------

// Mavjud bo'lmagan foydalanuvchi uchun ham bcrypt ishlashi (timing hujumidan himoya)
const DUMMY_HASH = "$2b$12$EvAC9kXJ0VJMp1x6BM82kOt0t.1Yk.uEQaovpURgTUfLg7MA.lVOW";

router.post("/auth/login", async (ctx) => {
  const { email, password } = parse(loginSchema, await readJson(ctx.req));

  const recent = await queryOne<{ n: number }>(
    `SELECT count(*)::int AS n FROM login_attempts
      WHERE ip = $1 AND NOT success AND created_at > now() - interval '15 minutes'`,
    [ctx.ip]
  );
  if ((recent?.n ?? 0) >= 5) {
    throw new HttpError(429, "Ko'p marta noto'g'ri urinish. 15 daqiqadan so'ng qayta urinib ko'ring");
  }

  const admin = await queryOne<{ id: number; email: string; name: string; password_hash: string }>(
    "SELECT id, email, name, password_hash FROM admins WHERE email = $1",
    [email]
  );
  const valid = await bcrypt.compare(password, admin?.password_hash ?? DUMMY_HASH);
  await query("INSERT INTO login_attempts (ip, email, success) VALUES ($1, $2, $3)", [ctx.ip, email, Boolean(admin && valid)]);

  if (!admin || !valid) throw new HttpError(401, "Email yoki parol noto'g'ri");

  await query("UPDATE admins SET last_login_at = now() WHERE id = $1", [admin.id]);
  // eski yozuvlarni tozalash (jadval o'sib ketmasligi uchun)
  await query("DELETE FROM login_attempts WHERE created_at < now() - interval '30 days'");

  const session = { id: admin.id, email: admin.email, name: admin.name };
  const token = await createSessionToken(session);
  return json({ admin: session }, 200, { "Set-Cookie": sessionCookie(ctx.req, token) });
});

router.post("/auth/logout", async (ctx) =>
  json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie(ctx.req) })
);

router.get("/auth/me", async (ctx) => {
  const session = await getSession(ctx.req);
  if (!session) return json({ admin: null });
  const admin = await queryOne("SELECT id, email, name FROM admins WHERE id = $1", [session.id]);
  return json({ admin: admin ?? null });
});

// ---------- admin: statistika ----------

router.get("/admin/stats", async (ctx) => {
  await guard(ctx);
  const [counts] = await query<Record<string, number>>(
    `SELECT
       count(*)::int AS total,
       count(*) FILTER (WHERE status = 'new')::int AS new,
       count(*) FILTER (WHERE status = 'confirmed')::int AS confirmed,
       count(*) FILTER (WHERE status = 'in_progress')::int AS in_progress,
       count(*) FILTER (WHERE status = 'completed')::int AS completed,
       count(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
       count(*) FILTER (WHERE created_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Tashkent') AT TIME ZONE 'Asia/Tashkent')::int AS today
     FROM consultations`
  );
  const unread = await queryOne<{ n: number }>("SELECT count(*)::int AS n FROM messages WHERE NOT is_read");
  const daily = await query<{ day: string; n: number }>(
    `SELECT to_char(d.day, 'YYYY-MM-DD') AS day, count(c.id)::int AS n
       FROM generate_series(
              (now() AT TIME ZONE 'Asia/Tashkent')::date - 13,
              (now() AT TIME ZONE 'Asia/Tashkent')::date,
              interval '1 day') AS d(day)
       LEFT JOIN consultations c ON (c.created_at AT TIME ZONE 'Asia/Tashkent')::date = d.day::date
      GROUP BY d.day ORDER BY d.day`
  );
  const byService = await query<{ title: string; n: number }>(
    `SELECT COALESCE(s.title, 'Belgilanmagan') AS title, count(*)::int AS n
       FROM consultations c LEFT JOIN services s ON s.id = c.service_id
      GROUP BY 1 ORDER BY n DESC LIMIT 6`
  );
  const recent = await query(
    `SELECT c.id, c.code, c.full_name, c.phone, c.status, c.preferred_date, c.preferred_time, c.created_at, c.source,
            s.title AS service_title
       FROM consultations c LEFT JOIN services s ON s.id = c.service_id
      ORDER BY c.created_at DESC LIMIT 6`
  );
  return json({ counts, unread_messages: unread?.n ?? 0, daily, by_service: byService, recent });
});

router.get("/admin/counters", async (ctx) => {
  await guard(ctx);
  const row = await queryOne<{ new_consultations: number; unread_messages: number }>(
    `SELECT (SELECT count(*)::int FROM consultations WHERE status = 'new') AS new_consultations,
            (SELECT count(*)::int FROM messages WHERE NOT is_read) AS unread_messages`
  );
  return json(row);
});

// ---------- admin: arizalar ----------

router.get("/admin/consultations", async (ctx) => {
  await guard(ctx);
  const { page, size, offset } = pageParams(ctx.url);
  const status = ctx.url.searchParams.get("status");
  const q = (ctx.url.searchParams.get("q") ?? "").trim().slice(0, 100);

  const where: string[] = [];
  const params: unknown[] = [];
  if (status && (STATUSES as readonly string[]).includes(status)) {
    params.push(status);
    where.push(`c.status = $${params.length}`);
  }
  if (q) {
    params.push(`%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`);
    const i = params.length;
    where.push(`(c.full_name ILIKE $${i} OR c.phone ILIKE $${i} OR c.code ILIKE $${i} OR COALESCE(c.email,'') ILIKE $${i})`);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const totalRow = await queryOne<{ n: number }>(`SELECT count(*)::int AS n FROM consultations c ${whereSql}`, params);
  const items = await query(
    `SELECT c.id, c.code, c.full_name, c.phone, c.email, c.format, c.preferred_date, c.preferred_time,
            c.message, c.status, c.admin_note, c.created_at, c.updated_at, c.source,
            c.service_id, s.title AS service_title, c.lawyer_id, l.full_name AS lawyer_name
       FROM consultations c
       LEFT JOIN services s ON s.id = c.service_id
       LEFT JOIN lawyers  l ON l.id = c.lawyer_id
       ${whereSql}
      ORDER BY c.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, size, offset]
  );
  return json({ items, total: totalRow?.n ?? 0, page, pageSize: size });
});

router.get("/admin/consultations/:id", async (ctx) => {
  await guard(ctx);
  const item = await queryOne(
    `SELECT c.id, c.code, c.full_name, c.phone, c.email, c.format, c.preferred_date, c.preferred_time,
            c.message, c.status, c.admin_note, c.created_at, c.updated_at, c.source,
            c.service_id, s.title AS service_title, c.lawyer_id, l.full_name AS lawyer_name
       FROM consultations c
       LEFT JOIN services s ON s.id = c.service_id
       LEFT JOIN lawyers  l ON l.id = c.lawyer_id
      WHERE c.id = $1`,
    [idParam(ctx)]
  );
  if (!item) throw new HttpError(404, "Ariza topilmadi");
  return json({ item });
});

router.patch("/admin/consultations/:id", async (ctx) => {
  await guard(ctx);
  const id = idParam(ctx);
  const data = parse(consultationUpdateSchema, await readJson(ctx.req));
  if (data.lawyer_id !== undefined) await assertRefs(null, data.lawyer_id, false);

  const sets: string[] = [];
  const params: unknown[] = [];
  for (const key of ["status", "admin_note", "lawyer_id"] as const) {
    if (data[key] !== undefined) {
      params.push(data[key]);
      sets.push(`${key} = $${params.length}`);
    }
  }
  params.push(id);
  const before = await queryOne<{ status: string }>("SELECT status FROM consultations WHERE id = $1", [id]);
  if (!before) throw new HttpError(404, "Ariza topilmadi");
  const row = await queryOne(
    `UPDATE consultations SET ${sets.join(", ")} WHERE id = $${params.length} RETURNING id`,
    params
  );
  if (!row) throw new HttpError(404, "Ariza topilmadi");
  if (data.status !== undefined && data.status !== before.status) await notifyClientStatus(id);
  return json({ ok: true });
});

router.delete("/admin/consultations/:id", async (ctx) => {
  await guard(ctx);
  const row = await queryOne("DELETE FROM consultations WHERE id = $1 RETURNING id", [idParam(ctx)]);
  if (!row) throw new HttpError(404, "Ariza topilmadi");
  return json({ ok: true });
});

// ---------- admin: xabarlar ----------

router.get("/admin/messages", async (ctx) => {
  await guard(ctx);
  const { page, size, offset } = pageParams(ctx.url);
  const filter = ctx.url.searchParams.get("filter");
  const whereSql = filter === "unread" ? "WHERE NOT is_read" : "";
  const totalRow = await queryOne<{ n: number }>(`SELECT count(*)::int AS n FROM messages ${whereSql}`);
  const items = await query(
    `SELECT id, full_name, phone, email, subject, body, is_read, created_at
       FROM messages ${whereSql} ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
    [size, offset]
  );
  return json({ items, total: totalRow?.n ?? 0, page, pageSize: size });
});

router.patch("/admin/messages/:id", async (ctx) => {
  await guard(ctx);
  const body = (await readJson(ctx.req)) as { is_read?: unknown };
  if (typeof body?.is_read !== "boolean") throw new HttpError(400, "is_read maydoni boolean bo'lishi kerak");
  const row = await queryOne("UPDATE messages SET is_read = $1 WHERE id = $2 RETURNING id", [body.is_read, idParam(ctx)]);
  if (!row) throw new HttpError(404, "Xabar topilmadi");
  return json({ ok: true });
});

router.delete("/admin/messages/:id", async (ctx) => {
  await guard(ctx);
  const row = await queryOne("DELETE FROM messages WHERE id = $1 RETURNING id", [idParam(ctx)]);
  if (!row) throw new HttpError(404, "Xabar topilmadi");
  return json({ ok: true });
});

// ---------- admin: xizmatlar ----------

router.get("/admin/services", async (ctx) => {
  await guard(ctx);
  const items = await query(
    `SELECT s.*, (SELECT count(*)::int FROM consultations c WHERE c.service_id = s.id) AS consultations_count
       FROM services s ORDER BY s.sort_order, s.id`
  );
  return json({ items });
});

async function saveService(ctx: RouteCtx, id: number | null) {
  const d = parse(serviceSchema, await readJson(ctx.req));
  const slug = d.slug || slugify(d.title);
  const clash = await queryOne("SELECT id FROM services WHERE slug = $1 AND ($2::int IS NULL OR id <> $2)", [slug, id]);
  if (clash) throw new HttpError(409, "Bunday slug allaqachon mavjud", { slug: "Boshqa slug tanlang" });
  const vals = [d.title, slug, d.summary, d.description, d.icon, d.price_from, d.sort_order, d.is_active];
  if (id === null) {
    const row = await queryOne(
      `INSERT INTO services (title, slug, summary, description, icon, price_from, sort_order, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      vals
    );
    return json({ item: row }, 201);
  }
  const row = await queryOne(
    `UPDATE services SET title=$1, slug=$2, summary=$3, description=$4, icon=$5, price_from=$6, sort_order=$7, is_active=$8
      WHERE id = $9 RETURNING *`,
    [...vals, id]
  );
  if (!row) throw new HttpError(404, "Xizmat topilmadi");
  return json({ item: row });
}

router.post("/admin/services", async (ctx) => { await guard(ctx); return saveService(ctx, null); });
router.put("/admin/services/:id", async (ctx) => { await guard(ctx); return saveService(ctx, idParam(ctx)); });
router.delete("/admin/services/:id", async (ctx) => {
  await guard(ctx);
  const row = await queryOne("DELETE FROM services WHERE id = $1 RETURNING id", [idParam(ctx)]);
  if (!row) throw new HttpError(404, "Xizmat topilmadi");
  return json({ ok: true });
});

// ---------- admin: yuristlar ----------

router.get("/admin/lawyers", async (ctx) => {
  await guard(ctx);
  const items = await query("SELECT * FROM lawyers ORDER BY sort_order, id");
  return json({ items });
});

async function saveLawyer(ctx: RouteCtx, id: number | null) {
  const d = parse(lawyerSchema, await readJson(ctx.req));
  const vals = [d.full_name, d.position, d.specialization, d.experience_years, d.bio, d.photo_url, d.sort_order, d.is_active];
  if (id === null) {
    const row = await queryOne(
      `INSERT INTO lawyers (full_name, position, specialization, experience_years, bio, photo_url, sort_order, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      vals
    );
    return json({ item: row }, 201);
  }
  const row = await queryOne(
    `UPDATE lawyers SET full_name=$1, position=$2, specialization=$3, experience_years=$4, bio=$5, photo_url=$6,
            sort_order=$7, is_active=$8 WHERE id = $9 RETURNING *`,
    [...vals, id]
  );
  if (!row) throw new HttpError(404, "Yurist topilmadi");
  return json({ item: row });
}

router.post("/admin/lawyers", async (ctx) => { await guard(ctx); return saveLawyer(ctx, null); });
router.put("/admin/lawyers/:id", async (ctx) => { await guard(ctx); return saveLawyer(ctx, idParam(ctx)); });
router.delete("/admin/lawyers/:id", async (ctx) => {
  await guard(ctx);
  const row = await queryOne("DELETE FROM lawyers WHERE id = $1 RETURNING id", [idParam(ctx)]);
  if (!row) throw new HttpError(404, "Yurist topilmadi");
  return json({ ok: true });
});
