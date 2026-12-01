-- Yuridik maslahat xizmati — PostgreSQL sxemasi
-- Idempotent: qayta ishga tushirish xavfsiz.

CREATE TABLE IF NOT EXISTS admins (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(160) NOT NULL UNIQUE,
  name          VARCHAR(120) NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS services (
  id          SERIAL PRIMARY KEY,
  slug        VARCHAR(120) NOT NULL UNIQUE,
  title       VARCHAR(160) NOT NULL,
  summary     VARCHAR(400) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon        VARCHAR(40)  NOT NULL DEFAULT 'scale',
  price_from  INTEGER CHECK (price_from IS NULL OR price_from >= 0),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS lawyers (
  id               SERIAL PRIMARY KEY,
  full_name        VARCHAR(160) NOT NULL,
  position         VARCHAR(160) NOT NULL,
  specialization   VARCHAR(255) NOT NULL DEFAULT '',
  experience_years INTEGER NOT NULL DEFAULT 0 CHECK (experience_years >= 0 AND experience_years <= 80),
  bio              TEXT NOT NULL DEFAULT '',
  photo_url        TEXT,
  sort_order       INTEGER NOT NULL DEFAULT 0,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$ BEGIN
  CREATE TYPE consultation_status AS ENUM ('new', 'confirmed', 'in_progress', 'completed', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE consultation_format AS ENUM ('office', 'online', 'phone');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS consultations (
  id             SERIAL PRIMARY KEY,
  code           VARCHAR(20) NOT NULL UNIQUE,
  full_name      VARCHAR(160) NOT NULL,
  phone          VARCHAR(20)  NOT NULL,
  email          VARCHAR(160),
  service_id     INTEGER REFERENCES services(id) ON DELETE SET NULL,
  lawyer_id      INTEGER REFERENCES lawyers(id)  ON DELETE SET NULL,
  format         consultation_format NOT NULL DEFAULT 'office',
  preferred_date DATE NOT NULL,
  preferred_time VARCHAR(5) NOT NULL,
  message        TEXT NOT NULL DEFAULT '',
  status         consultation_status NOT NULL DEFAULT 'new',
  admin_note     TEXT NOT NULL DEFAULT '',
  client_ip      VARCHAR(64),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_consultations_status     ON consultations(status);
CREATE INDEX IF NOT EXISTS idx_consultations_created_at ON consultations(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_consultations_ip_created ON consultations(client_ip, created_at);

CREATE TABLE IF NOT EXISTS messages (
  id         SERIAL PRIMARY KEY,
  full_name  VARCHAR(160) NOT NULL,
  phone      VARCHAR(20)  NOT NULL,
  email      VARCHAR(160),
  subject    VARCHAR(200) NOT NULL DEFAULT '',
  body       TEXT NOT NULL,
  is_read    BOOLEAN NOT NULL DEFAULT FALSE,
  client_ip  VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_ip_created ON messages(client_ip, created_at);

CREATE TABLE IF NOT EXISTS login_attempts (
  id         BIGSERIAL PRIMARY KEY,
  ip         VARCHAR(64) NOT NULL,
  email      VARCHAR(160),
  success    BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_login_attempts_ip_created ON login_attempts(ip, created_at);

-- updated_at ni avtomatik yangilash
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_services_updated ON services;
CREATE TRIGGER trg_services_updated BEFORE UPDATE ON services
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_lawyers_updated ON lawyers;
CREATE TRIGGER trg_lawyers_updated BEFORE UPDATE ON lawyers
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_consultations_updated ON consultations;
CREATE TRIGGER trg_consultations_updated BEFORE UPDATE ON consultations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- Telegram integratsiyasi ----------
ALTER TABLE consultations ADD COLUMN IF NOT EXISTS source VARCHAR(20) NOT NULL DEFAULT 'web';
ALTER TABLE consultations ADD COLUMN IF NOT EXISTS telegram_chat_id BIGINT;
CREATE INDEX IF NOT EXISTS idx_consultations_tg_chat ON consultations(telegram_chat_id) WHERE telegram_chat_id IS NOT NULL;

-- Bot suhbatining joriy holati (serverless muhitda xotira saqlanmaydi)
CREATE TABLE IF NOT EXISTS telegram_sessions (
  chat_id    BIGINT PRIMARY KEY,
  state      JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Bildirishnoma oladigan admin chatlari (/admin <kod> buyrug'i bilan qo'shiladi)
CREATE TABLE IF NOT EXISTS telegram_admins (
  chat_id    BIGINT PRIMARY KEY,
  name       VARCHAR(160) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
