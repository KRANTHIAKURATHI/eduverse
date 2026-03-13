
require('dotenv').config();
const { pool } = require('./pool');

const migrations = [

`CREATE TABLE IF NOT EXISTS student_badges (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_id    VARCHAR(50) NOT NULL,
  earned_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(student_id, badge_id)
)`,

`CREATE TABLE IF NOT EXISTS parents (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone       VARCHAR(20) NOT NULL UNIQUE,
  pin_hash    VARCHAR(255) NOT NULL,
  student_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sms_alerts  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`,

`CREATE TABLE IF NOT EXISTS sms_log (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone       VARCHAR(20) NOT NULL,
  message     TEXT NOT NULL,
  status      VARCHAR(20) DEFAULT 'sent',
  sent_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`,

`CREATE INDEX IF NOT EXISTS idx_badges_student ON student_badges(student_id)`,
`CREATE INDEX IF NOT EXISTS idx_parents_student ON parents(student_id)`,
`CREATE INDEX IF NOT EXISTS idx_sms_phone ON sms_log(phone)`,

// Add extra stat columns to users for badge tracking
`ALTER TABLE users ADD COLUMN IF NOT EXISTS quiz_count       INTEGER NOT NULL DEFAULT 0`,
`ALTER TABLE users ADD COLUMN IF NOT EXISTS perfect_quiz     BOOLEAN NOT NULL DEFAULT FALSE`,
`ALTER TABLE users ADD COLUMN IF NOT EXISTS message_count    INTEGER NOT NULL DEFAULT 0`,
`ALTER TABLE users ADD COLUMN IF NOT EXISTS subjects_studied INTEGER NOT NULL DEFAULT 0`,
`ALTER TABLE users ADD COLUMN IF NOT EXISTS early_bird       BOOLEAN NOT NULL DEFAULT FALSE`,
`ALTER TABLE users ADD COLUMN IF NOT EXISTS night_owl        BOOLEAN NOT NULL DEFAULT FALSE`,

];

async function migrate() {
  console.log('🗄️  Running EduVerse v2 migrations...\n');
  for (let i = 0; i < migrations.length; i++) {
    const sql = migrations[i].trim();
    try {
      await pool.query(sql);
      console.log(`  ✅ [${i+1}/${migrations.length}] ${sql.slice(0,70).replace(/\n/g,' ')}`);
    } catch (err) {
      console.error(`  ❌ [${i+1}]`, err.message);
      process.exit(1);
    }
  }
  console.log('\n✅ v2 migrations complete.\n');
  await pool.end();
}
migrate();
