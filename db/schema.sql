-- PandalPass database schema for PostgreSQL 15+ (Neon).
-- Run once on a fresh database: psql "$DATABASE_URL" -f db/schema.sql
-- Rerunning this file rebuilds the content tables and keeps user accounts.
-- Seed data lives in db/seed.sql; application queries live in db/queries.sql.

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  username VARCHAR(32) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users (LOWER(username));

DROP TABLE IF EXISTS pandal_tags, pandals, starts, foods, vibes, time_options, travel_modes, map_areas, settings CASCADE;

CREATE TABLE pandals (
  id INTEGER NOT NULL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  area VARCHAR(80) NOT NULL,
  tagline VARCHAR(160) NOT NULL,
  crowd TEXT NOT NULL CHECK (crowd IN ('low', 'moderate', 'heavy')),
  x SMALLINT NOT NULL CHECK (x >= 0),
  y SMALLINT NOT NULL CHECK (y >= 0)
);

CREATE TABLE pandal_tags (
  pandal_id INTEGER NOT NULL REFERENCES pandals (id) ON DELETE CASCADE,
  tag VARCHAR(40) NOT NULL,
  position SMALLINT NOT NULL DEFAULT 0 CHECK (position >= 0),
  PRIMARY KEY (pandal_id, tag)
);

CREATE TABLE starts (
  name VARCHAR(80) NOT NULL PRIMARY KEY,
  x SMALLINT NOT NULL CHECK (x >= 0),
  y SMALLINT NOT NULL CHECK (y >= 0),
  position SMALLINT NOT NULL CHECK (position >= 0)
);

CREATE TABLE foods (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  icon VARCHAR(40) NOT NULL,
  name VARCHAR(120) NOT NULL,
  kind VARCHAR(160) NOT NULL,
  area VARCHAR(80) NOT NULL,
  price SMALLINT NOT NULL CHECK (price >= 0),
  position SMALLINT NOT NULL CHECK (position >= 0)
);

CREATE TABLE vibes (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  icon VARCHAR(40) NOT NULL,
  label VARCHAR(80) NOT NULL,
  position SMALLINT NOT NULL CHECK (position >= 0)
);

CREATE TABLE time_options (
  hours SMALLINT NOT NULL PRIMARY KEY CHECK (hours > 0),
  count SMALLINT NOT NULL CHECK (count > 0)
);

CREATE TABLE travel_modes (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  icon VARCHAR(40) NOT NULL,
  label VARCHAR(80) NOT NULL,
  position SMALLINT NOT NULL CHECK (position >= 0)
);

CREATE TABLE map_areas (
  label VARCHAR(80) NOT NULL PRIMARY KEY,
  x SMALLINT NOT NULL CHECK (x >= 0),
  y SMALLINT NOT NULL CHECK (y >= 0),
  position SMALLINT NOT NULL CHECK (position >= 0)
);

CREATE TABLE settings (
  name VARCHAR(60) NOT NULL PRIMARY KEY,
  value JSONB NOT NULL
);
