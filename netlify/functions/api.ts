import type { Context } from "@netlify/functions";
import { router } from "../../server/routes.js";
import { HttpError, assertSameOrigin, getClientIp, json } from "../../server/http.js";

export default async (req: Request, context: Context): Promise<Response> => {
  const url = new URL(req.url);
  // So'rov /api/... yoki /.netlify/functions/api/... ko'rinishida kelishi mumkin (netlify.toml dagi rewrite)
  const path =
    url.pathname
      .replace(/^\/\.netlify\/functions\/api/, "")
      .replace(/^\/api/, "")
      .replace(/\/+$/, "") || "/";
  const method = req.method.toUpperCase();

  try {
    if (method === "OPTIONS") return new Response(null, { status: 204 });
    if (method !== "GET" && method !== "HEAD") assertSameOrigin(req);

    const { handler, params, pathMatched } = router.match(method === "HEAD" ? "GET" : method, path);
    if (!handler) {
      throw pathMatched ? new HttpError(405, "Metod ruxsat etilmagan") : new HttpError(404, "Endpoint topilmadi");
    }
    return await handler({ req, url, params, ip: getClientIp(req, context?.ip) });
  } catch (err) {
    if (err instanceof HttpError) {
      return json({ error: err.message, details: err.details }, err.status);
    }
    const pgErr = err as { code?: string; message?: string };
    if (pgErr?.code === "23505") return json({ error: "Bunday yozuv allaqachon mavjud" }, 409);
    if (pgErr?.code === "23503") return json({ error: "Bog'langan yozuv topilmadi" }, 400);
    if (pgErr?.code === "22P02") return json({ error: "Ma'lumot formati noto'g'ri" }, 400);
    console.error(`[api] ${method} ${path} failed:`, err);
    return json({ error: "Serverda kutilmagan xatolik yuz berdi. Iltimos, keyinroq urinib ko'ring" }, 500);
  }
};
