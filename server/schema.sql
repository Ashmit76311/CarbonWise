-- CarbonWise Database Schema
-- Run this once against your Neon PostgreSQL database

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id          SERIAL PRIMARY KEY,
  email       TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Footprint entries table (one row per saved day per user)
CREATE TABLE IF NOT EXISTS footprint_entries (
  id                SERIAL PRIMARY KEY,
  user_id           INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date              DATE NOT NULL,
  total             NUMERIC(6, 2) NOT NULL,
  categories        JSONB NOT NULL DEFAULT '{}',
  inputs            JSONB NOT NULL DEFAULT '{}',
  largest_category  TEXT NOT NULL DEFAULT 'transport',
  created_at        TIMESTAMPTZ DEFAULT NOW(),

  -- One entry per user per date
  UNIQUE (user_id, date)
);

-- Index for fast per-user lookups
CREATE INDEX IF NOT EXISTS idx_entries_user_id ON footprint_entries(user_id);
CREATE INDEX IF NOT EXISTS idx_entries_date     ON footprint_entries(user_id, date DESC);

-- Completed actions per user
CREATE TABLE IF NOT EXISTS completed_actions (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action_id  TEXT NOT NULL,
  completed_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, action_id)
);
