
const { query } = require('../db/pool');

const BADGE_DEFS = [
  { id: 'streak_3',     check: (s) => s.streak >= 3 },
  { id: 'streak_7',     check: (s) => s.streak >= 7 },
  { id: 'streak_30',    check: (s) => s.streak >= 30 },
  { id: 'xp_100',       check: (s) => s.xp >= 100 },
  { id: 'xp_500',       check: (s) => s.xp >= 500 },
  { id: 'xp_1000',      check: (s) => s.xp >= 1000 },
  { id: 'xp_5000',      check: (s) => s.xp >= 5000 },
  { id: 'level_3',      check: (s) => calcLevel(s.xp) >= 3 },
  { id: 'level_5',      check: (s) => calcLevel(s.xp) >= 5 },
  { id: 'quiz_first',   check: (s) => (s.quiz_count   || 0) >= 1 },
  { id: 'quiz_5',       check: (s) => (s.quiz_count   || 0) >= 5 },
  { id: 'quiz_perfect', check: (s) => !!s.perfect_quiz },
  { id: 'lvl_done_1',   check: (s) => (s.levels_done  || 0) >= 1 },
  { id: 'lvl_done_10',  check: (s) => (s.levels_done  || 0) >= 10 },
  { id: 'lvl_done_25',  check: (s) => (s.levels_done  || 0) >= 25 },
  { id: 'multi_sub',    check: (s) => (s.subjects_studied || 0) >= 3 },
  { id: 'helper',       check: (s) => (s.message_count || 0) >= 5 },
];

function calcLevel(xp) {
  const t = [0,100,250,500,900,1400,2000,2800,3700,5000];
  for (let i = t.length - 1; i >= 0; i--) if (xp >= t[i]) return i + 1;
  return 1;
}

const BADGES_TABLE = `
CREATE TABLE IF NOT EXISTS student_badges (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_id     VARCHAR(50) NOT NULL,
  earned_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(student_id, badge_id)
)`;

async function getMyBadges(req, res) {
  try {
    const result = await query(
      `SELECT badge_id, earned_at FROM student_badges WHERE student_id=$1 ORDER BY earned_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

async function getStudentBadges(req, res) {
  try {
    const result = await query(
      `SELECT badge_id, earned_at FROM student_badges WHERE student_id=$1 ORDER BY earned_at DESC`,
      [req.params.studentId]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

async function checkAndAwardBadges(req, res) {
  try {
    const studentId = req.user.id;

    const userRes = await query(
      `SELECT u.xp, u.streak,
              COUNT(DISTINCT sp.level_id) FILTER (WHERE sp.status='done') AS levels_done,
              COUNT(DISTINCT qa.id)                                        AS quiz_count,
              COUNT(DISTINCT l.chapter_id)                                AS subjects_studied,
              BOOL_OR(qa.score = qa.total AND qa.total > 0)               AS perfect_quiz,
              COUNT(DISTINCT m.id) FILTER (WHERE m.from_user=u.id)        AS message_count
       FROM users u
       LEFT JOIN student_progress sp ON sp.student_id = u.id
       LEFT JOIN quiz_attempts    qa ON qa.student_id = u.id
       LEFT JOIN levels            l ON l.id = sp.level_id
       LEFT JOIN messages          m ON m.from_user = u.id
       WHERE u.id = $1
       GROUP BY u.id`,
      [studentId]
    );

    if (!userRes.rows.length) return res.status(404).json({ error: 'User not found' });
    const stats = userRes.rows[0];

    const earned = await query(
      `SELECT badge_id FROM student_badges WHERE student_id=$1`, [studentId]
    );
    const earnedIds = new Set(earned.rows.map(r => r.badge_id));

    const newlyEarned = [];
    for (const badge of BADGE_DEFS) {
      if (!earnedIds.has(badge.id) && badge.check(stats)) {
        await query(
          `INSERT INTO student_badges (student_id, badge_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
          [studentId, badge.id]
        );
        newlyEarned.push(badge.id);
      }
    }

    res.json({
      newly_earned: newlyEarned,
      total_earned: earnedIds.size + newlyEarned.length,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}


async function getAIAnalysis(req, res) {
  try {
    const studentId = req.user.id;

    const subjects = await query(`SELECT * FROM subjects ORDER BY name`);
    const result   = [];

    for (const sub of subjects.rows) {
      const chapters = await query(
        `SELECT * FROM chapters WHERE subject_id=$1 ORDER BY order_num`, [sub.id]
      );
      const chapterStats = [];
      let totalLevels = 0, completedLevels = 0;

      for (const ch of chapters.rows) {
        const levels = await query(
          `SELECT l.id,
                  CASE WHEN sp.status='done' THEN 1 ELSE 0 END AS done
           FROM levels l
           LEFT JOIN student_progress sp ON sp.level_id=l.id AND sp.student_id=$1
           WHERE l.chapter_id=$2
           ORDER BY l.order_num`,
          [studentId, ch.id]
        );
        const chTotal = levels.rows.length;
        const chDone  = levels.rows.filter(l => parseInt(l.done) === 1).length;
        totalLevels     += chTotal;
        completedLevels += chDone;
        chapterStats.push({
          id:         ch.id,
          title:      ch.title,
          total:      chTotal,
          done:       chDone,
          completion: chTotal > 0 ? Math.round((chDone / chTotal) * 100) : 0,
        });
      }

      const completion = totalLevels > 0
        ? Math.round((completedLevels / totalLevels) * 100) : 0;

      result.push({
        id:              sub.id,
        name:            sub.name,
        icon:            sub.icon,
        color:           sub.color,
        completion,
        totalLevels,
        completedLevels,
        chapterStats,
        status: completion === 0       ? 'not_started' :
                completion < 40        ? 'struggling'  :
                completion < 80        ? 'progressing' : 'strong',
      });
    }

    result.sort((a, b) => a.completion - b.completion);

    const recs    = [];
    const weak    = result.filter(s => s.status === 'struggling' || s.status === 'not_started');
    const strong  = result.filter(s => s.status === 'strong');

    if (weak.length > 0) {
      recs.push({
        type:  'warning',
        icon:  '⚠️',
        title: `Focus on ${weak[0].name}`,
        body:  `Only ${weak[0].completion}% complete. Aim for 15–20 minutes daily.`,
      });
    }
    if (strong.length > 0) {
      recs.push({
        type:  'success',
        icon:  '💪',
        title: `${strong[0].name} is your strength!`,
        body:  `${strong[0].completion}% complete — excellent work! Keep it up.`,
      });
    }
    if (weak.length >= 2) {
      recs.push({
        type:  'info',
        icon:  '📅',
        title: 'Build a study schedule',
        body:  `${weak.length} subjects need attention. Study one weak topic per day.`,
      });
    }
    recs.push({
      type:  'tip',
      icon:  '🎯',
      title: 'Pomodoro Technique',
      body:  'Study 25 minutes, take a 5-minute break. After 4 rounds, take a longer break.',
    });

    res.json({ subjects: result, recommendations: recs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}


async function registerParent(req, res) {
  try {
    const bcrypt = require('bcryptjs');
    const { phone, pin, student_email } = req.body;
    if (!phone || !pin || !student_email) {
      return res.status(400).json({ error: 'phone, pin, student_email required' });
    }

    const student = await query(
      `SELECT id, name FROM users WHERE email=$1 AND role='student'`, [student_email]
    );
    if (!student.rows.length) return res.status(404).json({ error: 'Student not found' });

    const existing = await query(
      `SELECT id FROM parents WHERE phone=$1`, [phone]
    );
    if (existing.rows.length) return res.status(409).json({ error: 'Phone already registered' });

    const pinHash = await bcrypt.hash(pin, 10);
    const result  = await query(
      `INSERT INTO parents (phone, pin_hash, student_id) VALUES ($1,$2,$3) RETURNING id`,
      [phone, pinHash, student.rows[0].id]
    );

    res.status(201).json({ message: 'Parent account created', parent_id: result.rows[0].id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

async function parentLogin(req, res) {
  try {
    const bcrypt = require('bcryptjs');
    const jwt    = require('jsonwebtoken');
    const { phone, pin } = req.body;

    const result = await query(
      `SELECT p.*, u.name AS student_name, u.email AS student_email
       FROM parents p JOIN users u ON u.id=p.student_id
       WHERE p.phone=$1`, [phone]
    );
    if (!result.rows.length) return res.status(401).json({ error: 'Invalid phone or PIN' });
    const parent = result.rows[0];

    const valid = await bcrypt.compare(pin, parent.pin_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid phone or PIN' });

    const token = jwt.sign({ parentId: parent.id, studentId: parent.student_id, role: 'parent' }, process.env.JWT_SECRET, { expiresIn: '7d' });
    const { pin_hash, ...safe } = parent;
    res.json({ token, parent: safe });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

async function getStudentReport(req, res) {
  try {
    const decoded = require('jsonwebtoken').verify(
      req.headers.authorization?.slice(7), process.env.JWT_SECRET
    );
    if (decoded.role !== 'parent') return res.status(403).json({ error: 'Parent access only' });

    const studentId = decoded.studentId;
    const student   = await query(
      `SELECT id,name,email,avatar,grade,school,xp,streak FROM users WHERE id=$1`, [studentId]
    );
    const progress  = await query(
      `SELECT level_id, status FROM student_progress WHERE student_id=$1`, [studentId]
    );
    const badges    = await query(
      `SELECT badge_id FROM student_badges WHERE student_id=$1`, [studentId]
    );
    const quizCount = await query(
      `SELECT COUNT(*) FROM quiz_attempts WHERE student_id=$1`, [studentId]
    );

    res.json({
      student:    student.rows[0],
      progress:   progress.rows,
      badges:     badges.rows.map(b => b.badge_id),
      quiz_count: parseInt(quizCount.rows[0].count),
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

async function sendSMSAlert(req, res) {
  try {
    const { phone, message } = req.body;
    if (!phone || !message) return res.status(400).json({ error: 'phone and message required' });


    console.log(`📱 SMS to ${phone}: ${message}`);

    await query(
      `INSERT INTO sms_log (phone, message, status) VALUES ($1,$2,'sent')
       ON CONFLICT DO NOTHING`,
      [phone, message]
    );

    res.json({ message: 'SMS sent', phone, body: message });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

module.exports = {
  BADGES_TABLE,
  getMyBadges, getStudentBadges, checkAndAwardBadges,
  getAIAnalysis,
  registerParent, parentLogin, getStudentReport, sendSMSAlert,
};
