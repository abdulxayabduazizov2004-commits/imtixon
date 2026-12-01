# Adolat Huquq — yuridik maslahat xizmati

Yuridik maslahat xizmati uchun to'liq (fullstack) veb-sayt: mijozlar uchun ochiq sayt + xodimlar uchun admin panel.

**Texnologiyalar:** React 19 + TypeScript + Vite · Netlify Functions (Node.js) · PostgreSQL

## Imkoniyatlar

**Ochiq sayt**
- Bosh sahifa: xizmatlar, afzalliklar, ish jarayoni, jamoa, mijozlar fikri, FAQ, aloqa
- Xizmatlar ro'yxati va har bir xizmat sahifasi (`/xizmatlar/:slug`)
- Maslahatga onlayn yozilish: xizmat, yurist, format (ofis / onlayn / telefon), sana va vaqt sloti
- Ariza raqami (`YM-XXXXXX`) va ariza holatini tekshirish sahifasi
- Aloqa formasi, maxfiylik siyosati, 404 sahifa
- Mobil qurilmalarga to'liq moslashgan

**Admin panel** (`/admin`)
- Statistika: holatlar, so'nggi 14 kunlik grafik, xizmatlar bo'yicha taqsimot
- Arizalar: filtr, qidiruv, sahifalash, holatni o'zgartirish, yurist tayinlash, ichki izoh, CSV eksport
- Xabarlar: o'qilgan/o'qilmagan, o'chirish
- Xizmatlar va yuristlarni qo'shish / tahrirlash / yashirish / o'chirish

**Xavfsizlik**
- Parollar bcrypt (12 round) bilan saqlanadi
- Sessiya: imzolangan JWT, `HttpOnly` + `Secure` + `SameSite=Strict` cookie (8 soat)
- Login bo'yicha brute-force himoyasi (15 daqiqada 5 ta xato urinish)
- Ariza va xabarlar uchun IP bo'yicha cheklov (soatiga 5 ta) + honeypot spam himoyasi
- Barcha kiruvchi ma'lumotlar serverda Zod orqali tekshiriladi, SQL so'rovlar parametrlangan
- CSRF himoyasi (Origin tekshiruvi), xavfsizlik HTTP sarlavhalari, CSV formula-injection himoyasi

## Loyiha tuzilishi

```
db/schema.sql            PostgreSQL sxemasi (idempotent)
db/seed.sql              Boshlang'ich xizmatlar va yuristlar
scripts/migrate.mjs      Migratsiya + admin yaratish
netlify/functions/api.ts Barcha /api/* so'rovlari uchun funksiya
server/                  Backend: DB, auth, validatsiya, marshrutlar
shared/                  Server va klient uchun umumiy konstantalar
src/                     React frontend
shared/site.ts           Brend nomi, telefon, manzil (sayt va Telegram bot uchun umumiy)
server/bot.ts            Telegram bot suhbat mantig'i
netlify.toml             Build, funksiyalar, SPA yo'naltirish, sarlavhalar
```

## 1. Ma'lumotlar bazasini tayyorlash

Istalgan PostgreSQL ishlaydi (Neon, Supabase, Railway yoki o'z serveringiz). Netlify uchun **Neon** qulay (bepul tarif bor).

1. Bazani yarating va ulanish satrini (connection string) nusxalang.
2. Loyiha papkasida `.env` faylini yarating:
   ```bash
   cp .env.example .env
   ```
   va qiymatlarni to'ldiring: `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
   `JWT_SECRET` yaratish:
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
3. Jadvallarni yarating va admin qo'shing:
   ```bash
   npm install
   npm run db:migrate
   ```
   Buyruqni qayta ishga tushirish xavfsiz: mavjud ma'lumotlar o'chmaydi, admin paroli `.env` dagi qiymatga yangilanadi.

## 2. Lokal ishga tushirish

```bash
npm install -g netlify-cli   # bir marta
npm run dev                  # http://localhost:8888
```

`netlify dev` frontend va API funksiyasini birga ishga tushiradi. Admin panel: http://localhost:8888/admin

## 3. Netlify'ga joylash

### Git orqali (tavsiya etiladi)
1. Loyihani GitHub/GitLab'ga push qiling (`.env` git'ga tushmaydi — `.gitignore` da).
2. Netlify → **Add new site → Import an existing project** → repozitoriyni tanlang.
   Build sozlamalari `netlify.toml` dan avtomatik olinadi (`npm run build`, `dist`).
3. **Site configuration → Environment variables** bo'limiga qo'shing:

   | O'zgaruvchi | Qiymat |
   |---|---|
   | `DATABASE_URL` | PostgreSQL ulanish satri |
   | `DATABASE_SSL` | `true` |
   | `JWT_SECRET` | kamida 32 belgili tasodifiy satr |

4. **Deploy** tugmasini bosing.

### CLI orqali
```bash
netlify login
netlify init        # yoki: netlify link
netlify env:set DATABASE_URL "postgres://..."
netlify env:set DATABASE_SSL true
netlify env:set JWT_SECRET "..."
netlify deploy --build --prod
```

> Migratsiyani (`npm run db:migrate`) o'z kompyuteringizdan production bazaga qarshi bir marta ishga tushiring.
> `ADMIN_EMAIL`/`ADMIN_PASSWORD` Netlify'ga kerak emas — ular faqat migratsiya uchun.

Deploydan so'ng tekshirish: `https://<sayt>.netlify.app/api/health` → `{"ok":true,...}`

## 4. Telegram bot

Bot mijozlarga **maslahatga yozilish** (xizmat → format → kun → vaqt → ism → telefon → izoh),
**«Arizalarim»** (holatni kuzatish), **xizmatlar** va **aloqa** ma'lumotlarini beradi.
Adminlarga esa har bir yangi ariza/xabar haqida bildirishnoma keladi va arizaning holatini
xabar ostidagi tugmalar bilan o'zgartirish mumkin. Holat (botda yoki admin panelda) o'zgarsa,
botdan yozilgan mijozga avtomatik xabar boradi.

1. Netlify'ga qo'shimcha o'zgaruvchilarni kiriting:

   | O'zgaruvchi | Qiymat |
   |---|---|
   | `TELEGRAM_BOT_TOKEN` | @BotFather bergan token |
   | `TELEGRAM_WEBHOOK_SECRET` | tasodifiy satr (A-Z, a-z, 0-9, `_`, `-`) |
   | `TELEGRAM_ADMIN_CODE` | adminlar botga ulanish uchun maxfiy kod |
   | `SITE_URL` | `https://<sayt>.netlify.app` |

2. Deploydan so'ng webhook'ni o'rnating (o'z kompyuteringizdan, `.env` da shu qiymatlar bo'lsin):
   ```bash
   npm run telegram:setup
   ```
3. Har bir admin botga `/admin <TELEGRAM_ADMIN_CODE>` yozadi — shundan so'ng bildirishnomalar keladi.
   O'chirish: `/admin_off`.

**Lokal sinash:** `npm run dev` ishlab turganda, alohida terminalda `npm run telegram:poll`.
Bu webhook'ni vaqtincha o'chiradi — production'ga qaytishda `npm run telegram:setup` ni qayta ishga tushiring.

> Bot tokenini hech qachon kodga yoki git'ga yozmang. Token oshkor bo'lsa, @BotFather → `/revoke` orqali yangilang.

## Sozlash

- **Brend va aloqa ma'lumotlari (sayt va bot uchun):** `shared/site.ts` (nom, telefon, email, manzil, ish vaqti, ijtimoiy tarmoqlar, xarita).
- **SEO matnlari:** `index.html`.
- **Vaqt slotlari va oldindan yozilish muddati:** `shared/constants.ts`.
- **Xizmatlar va yuristlar:** admin paneldan boshqariladi.
- Bosh sahifadagi raqamlar, mijozlar fikri va FAQ: `src/pages/Home.tsx`.

## Muhim eslatma (Nextcloud / iCloud papkalari)

Loyiha bulutli sinxronlash papkasida (Nextcloud, iCloud, Dropbox) turganda `node_modules` ichidagi dasturlarning
ishga tushirish ruxsati yo'qolishi mumkin (`Permission denied`). Bunday holda loyihani oddiy papkaga
(masalan `~/Projects`) ko'chirib, `npm install` ni qayta bajaring. Netlify'da bu muammo bo'lmaydi.

## Skriptlar

| Buyruq | Vazifasi |
|---|---|
| `npm run dev` | Lokal server (frontend + API) |
| `npm run build` | Tip tekshiruvi va production build |
| `npm run typecheck` | Faqat TypeScript tekshiruvi |
| `npm run db:migrate` | Sxema, boshlang'ich ma'lumotlar va admin |
