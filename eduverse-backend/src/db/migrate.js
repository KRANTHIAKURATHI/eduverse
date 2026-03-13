
require('dotenv').config();
const { pool } = require('./pool');

const migrations = [

`CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(120)  NOT NULL,
  email         VARCHAR(255)  NOT NULL UNIQUE,
  password_hash VARCHAR(255)  NOT NULL,
  role          VARCHAR(20)   NOT NULL CHECK (role IN ('student','teacher','principal')),
  avatar        VARCHAR(50),
  grade         VARCHAR(50),
  school        VARCHAR(150),
  phone         VARCHAR(20),
  bio           TEXT,
  xp            INTEGER       NOT NULL DEFAULT 0,
  streak        INTEGER       NOT NULL DEFAULT 0,
  last_active   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW()
)`,

`CREATE TABLE IF NOT EXISTS subjects (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(100) NOT NULL,
  icon        VARCHAR(10)  NOT NULL DEFAULT '📚',
  color       VARCHAR(20)  NOT NULL DEFAULT '#6C63FF',
  created_by  UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
)`,

`CREATE TABLE IF NOT EXISTS chapters (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id  UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  title       VARCHAR(200) NOT NULL,
  order_num   INTEGER      NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
)`,

`CREATE TABLE IF NOT EXISTS levels (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id   UUID         NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  title        VARCHAR(200) NOT NULL,
  order_num    INTEGER      NOT NULL DEFAULT 0,
  xp_reward    INTEGER      NOT NULL DEFAULT 100,
  video_url    TEXT,
  video_name   VARCHAR(255),
  pdf_url      TEXT,
  pdf_name     VARCHAR(255),
  created_by   UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
)`,

`CREATE TABLE IF NOT EXISTS student_progress (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id  UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  level_id    UUID        NOT NULL REFERENCES levels(id) ON DELETE CASCADE,
  status      VARCHAR(20) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress','done')),
  completed_at TIMESTAMPTZ,
  xp_earned   INTEGER     NOT NULL DEFAULT 0,
  UNIQUE(student_id, level_id)
)`,

`CREATE TABLE IF NOT EXISTS quizzes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title       VARCHAR(200) NOT NULL,
  subject_id  UUID REFERENCES subjects(id) ON DELETE SET NULL,
  created_by  UUID REFERENCES users(id) ON DELETE SET NULL,
  xp_per_correct INTEGER NOT NULL DEFAULT 50,
  is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
)`,

`CREATE TABLE IF NOT EXISTS quiz_questions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id      UUID    NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  question_text TEXT   NOT NULL,
  options      JSONB   NOT NULL,   -- ["opt A","opt B","opt C","opt D"]
  correct_idx  INTEGER NOT NULL,   -- 0-based index
  order_num    INTEGER NOT NULL DEFAULT 0
)`,

`CREATE TABLE IF NOT EXISTS quiz_attempts (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id      UUID    NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  student_id   UUID    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  answers      JSONB   NOT NULL,   -- {question_id: chosen_idx}
  score        INTEGER NOT NULL DEFAULT 0,
  total        INTEGER NOT NULL DEFAULT 0,
  xp_earned    INTEGER NOT NULL DEFAULT 0,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`,

`CREATE TABLE IF NOT EXISTS messages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user   UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body        TEXT        NOT NULL,
  is_read     BOOLEAN     NOT NULL DEFAULT FALSE,
  sent_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`,

`CREATE TABLE IF NOT EXISTS lora_sync_queue (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id  UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  payload     JSONB       NOT NULL,   -- {xp, streak, progress_ids[]}
  synced      BOOLEAN     NOT NULL DEFAULT FALSE,
  synced_at   TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`,

`CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token       TEXT        NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`,

`CREATE INDEX IF NOT EXISTS idx_chapters_subject   ON chapters(subject_id)`,
`CREATE INDEX IF NOT EXISTS idx_levels_chapter     ON levels(chapter_id)`,
`CREATE INDEX IF NOT EXISTS idx_progress_student   ON student_progress(student_id)`,
`CREATE INDEX IF NOT EXISTS idx_progress_level     ON student_progress(level_id)`,
`CREATE INDEX IF NOT EXISTS idx_quiz_questions     ON quiz_questions(quiz_id)`,
`CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user ON quiz_attempts(student_id)`,
`CREATE INDEX IF NOT EXISTS idx_messages_from      ON messages(from_user)`,
`CREATE INDEX IF NOT EXISTS idx_messages_to        ON messages(to_user)`,
`CREATE INDEX IF NOT EXISTS idx_lora_synced        ON lora_sync_queue(synced)`,
`CREATE INDEX IF NOT EXISTS idx_users_role         ON users(role)`,
`CREATE INDEX IF NOT EXISTS idx_users_xp           ON users(xp DESC)`,

`CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql`,

`DROP TRIGGER IF EXISTS trg_users_updated ON users`,
`CREATE TRIGGER trg_users_updated
 BEFORE UPDATE ON users
 FOR EACH ROW EXECUTE FUNCTION update_updated_at()`,

`DROP TRIGGER IF EXISTS trg_levels_updated ON levels`,
`CREATE TRIGGER trg_levels_updated
 BEFORE UPDATE ON levels
 FOR EACH ROW EXECUTE FUNCTION update_updated_at()`,

];

async function migrate() {
  console.log('🗄️  Running EduVerse migrations...\n');
  for (let i = 0; i < migrations.length; i++) {
    const sql = migrations[i].trim();
    const label = sql.slice(0, 60).replace(/\n/g, ' ');
    try {
      await pool.query(sql);
      console.log(`  ✅ [${i + 1}/${migrations.length}] ${label}`);
    } catch (err) {
      console.error(`  ❌ [${i + 1}] ${label}`);
      console.error('     ', err.message);
      process.exit(1);
    }
  }
  console.log('\n✅ All migrations complete.\n');
  await pool.end();
}

migrate();
