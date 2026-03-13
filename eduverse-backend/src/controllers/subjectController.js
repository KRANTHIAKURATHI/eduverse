const path = require('path');
const fs   = require('fs');
const { query, withTransaction } = require('../db/pool');

async function getAllSubjects(req, res) {
  try {
    const subjects = await query(`SELECT * FROM subjects ORDER BY name`);

    const result = [];
    for (const sub of subjects.rows) {
      const chapters = await query(
        `SELECT * FROM chapters WHERE subject_id = $1 ORDER BY order_num`, [sub.id]
      );
      const chaptersWithLevels = [];
      for (const ch of chapters.rows) {
        const levels = await query(
          `SELECT id, title, order_num, xp_reward, video_url, video_name, pdf_url, pdf_name, created_at
           FROM levels WHERE chapter_id = $1 ORDER BY order_num`,
          [ch.id]
        );
        chaptersWithLevels.push({ ...ch, levels: levels.rows });
      }
      result.push({ ...sub, chapters: chaptersWithLevels });
    }
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

async function getSubject(req, res) {
  try {
    const sub = await query(`SELECT * FROM subjects WHERE id=$1`, [req.params.id]);
    if (!sub.rows.length) return res.status(404).json({ error: 'Subject not found' });
    const chapters = await query(
      `SELECT * FROM chapters WHERE subject_id=$1 ORDER BY order_num`, [req.params.id]
    );
    const chaptersWithLevels = [];
    for (const ch of chapters.rows) {
      const levels = await query(
        `SELECT * FROM levels WHERE chapter_id=$1 ORDER BY order_num`, [ch.id]
      );
      chaptersWithLevels.push({ ...ch, levels: levels.rows });
    }
    res.json({ ...sub.rows[0], chapters: chaptersWithLevels });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

async function createSubject(req, res) {
  try {
    const { name, icon, color } = req.body;
    if (!name) return res.status(400).json({ error: 'name required' });
    const result = await query(
      `INSERT INTO subjects (name, icon, color, created_by) VALUES ($1,$2,$3,$4) RETURNING *`,
      [name, icon || '📚', color || '#6C63FF', req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}


async function createChapter(req, res) {
  try {
    const { title } = req.body;
    if (!title) return res.status(400).json({ error: 'title required' });

    const countRes = await query(
      `SELECT COUNT(*) FROM chapters WHERE subject_id=$1`, [req.params.subjectId]
    );
    const orderNum = parseInt(countRes.rows[0].count);

    const result = await query(
      `INSERT INTO chapters (subject_id, title, order_num) VALUES ($1,$2,$3) RETURNING *`,
      [req.params.subjectId, title, orderNum]
    );
    res.status(201).json({ ...result.rows[0], levels: [] });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}


async function createLevel(req, res) {
  try {
    const { title, xp_reward } = req.body;
    if (!title) return res.status(400).json({ error: 'title required' });

    const countRes = await query(
      `SELECT COUNT(*) FROM levels WHERE chapter_id=$1`, [req.params.chapterId]
    );
    const orderNum = parseInt(countRes.rows[0].count);

    const result = await query(
      `INSERT INTO levels (chapter_id, title, order_num, xp_reward, created_by)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [req.params.chapterId, title, orderNum, parseInt(xp_reward) || 100, req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

async function uploadVideo(req, res) {
  try {
    if (!req.file) return res.status(400).json({ error: 'No video file uploaded' });
    const url = `/uploads/videos/${req.file.filename}`;
    await query(
      `UPDATE levels SET video_url=$1, video_name=$2, updated_at=NOW() WHERE id=$3`,
      [url, req.file.originalname, req.params.levelId]
    );
    res.json({ video_url: url, video_name: req.file.originalname });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

async function uploadPdf(req, res) {
  try {
    if (!req.file) return res.status(400).json({ error: 'No PDF file uploaded' });
    const url = `/uploads/pdfs/${req.file.filename}`;
    await query(
      `UPDATE levels SET pdf_url=$1, pdf_name=$2, updated_at=NOW() WHERE id=$3`,
      [url, req.file.originalname, req.params.levelId]
    );
    res.json({ pdf_url: url, pdf_name: req.file.originalname });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

async function setLevelUrls(req, res) {
  try {
    const { video_url, pdf_url, video_name, pdf_name } = req.body;
    await query(
      `UPDATE levels SET video_url=COALESCE($1,video_url), pdf_url=COALESCE($2,pdf_url),
       video_name=COALESCE($3,video_name), pdf_name=COALESCE($4,pdf_name), updated_at=NOW()
       WHERE id=$5`,
      [video_url || null, pdf_url || null, video_name || null, pdf_name || null, req.params.levelId]
    );
    const lv = await query(`SELECT * FROM levels WHERE id=$1`, [req.params.levelId]);
    res.json(lv.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}


async function completeLevel(req, res) {
  try {
    const { levelId } = req.params;
    const studentId   = req.user.id;

    const lvRes = await query(`SELECT * FROM levels WHERE id=$1`, [levelId]);
    if (!lvRes.rows.length) return res.status(404).json({ error: 'Level not found' });
    const level = lvRes.rows[0];

    const chapterLevels = await query(
      `SELECT id, order_num FROM levels WHERE chapter_id=$1 ORDER BY order_num`,
      [level.chapter_id]
    );
    const levelIdx = chapterLevels.rows.findIndex(l => l.id === levelId);

    if (levelIdx > 0) {
      const prevLevel = chapterLevels.rows[levelIdx - 1];
      const prevDone = await query(
        `SELECT id FROM student_progress WHERE student_id=$1 AND level_id=$2 AND status='done'`,
        [studentId, prevLevel.id]
      );
      if (!prevDone.rows.length) {
        return res.status(403).json({ error: '🔒 Complete the previous level first!' });
      }
    } else if (levelIdx === 0) {
      const chapterRes = await query(
        `SELECT c2.id as prev_chapter_id FROM chapters c1
         JOIN chapters c2 ON c2.subject_id = c1.subject_id AND c2.order_num = c1.order_num - 1
         WHERE c1.id = $1`,
        [level.chapter_id]
      );
      if (chapterRes.rows.length > 0) {
        const prevChapterId = chapterRes.rows[0].prev_chapter_id;
        const lastPrevLevel = await query(
          `SELECT id FROM levels WHERE chapter_id=$1 ORDER BY order_num DESC LIMIT 1`,
          [prevChapterId]
        );
        if (lastPrevLevel.rows.length > 0) {
          const prevDone = await query(
            `SELECT id FROM student_progress WHERE student_id=$1 AND level_id=$2 AND status='done'`,
            [studentId, lastPrevLevel.rows[0].id]
          );
          if (!prevDone.rows.length) {
            return res.status(403).json({ error: '🔒 Complete the previous chapter first!' });
          }
        }
      }
    }

    const existing = await query(
      `SELECT id, status FROM student_progress WHERE student_id=$1 AND level_id=$2`,
      [studentId, levelId]
    );

    let xpEarned = 0;
    if (existing.rows.length === 0 || existing.rows[0].status !== 'done') {
      await query(
        `INSERT INTO student_progress (student_id, level_id, status, completed_at, xp_earned)
         VALUES ($1,$2,'done',NOW(),$3)
         ON CONFLICT (student_id, level_id)
         DO UPDATE SET status='done', completed_at=NOW(), xp_earned=$3`,
        [studentId, levelId, level.xp_reward]
      );
      await query(
        `UPDATE users SET xp = xp + $1 WHERE id = $2`, [level.xp_reward, studentId]
      );
      xpEarned = level.xp_reward;

      const userRes = await query(`SELECT xp, streak FROM users WHERE id=$1`, [studentId]);
      await query(
        `INSERT INTO lora_sync_queue (student_id, payload)
         VALUES ($1, $2)`,
        [studentId, JSON.stringify({ xp: userRes.rows[0].xp, streak: userRes.rows[0].streak, level_id: levelId })]
      );
    }

    const updatedUser = await query(`SELECT xp, streak FROM users WHERE id=$1`, [studentId]);
    res.json({ message: 'Level completed!', xp_earned: xpEarned, total_xp: updatedUser.rows[0].xp });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

async function getProgress(req, res) {
  try {
    const result = await query(
      `SELECT level_id, status, completed_at, xp_earned FROM student_progress WHERE student_id=$1`,
      [req.user.id]
    );
    const map = {};
    result.rows.forEach(r => { map[r.level_id] = r.status; });
    res.json(map);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

module.exports = {
  getAllSubjects, getSubject, createSubject,
  createChapter, createLevel,
  uploadVideo, uploadPdf, setLevelUrls,
  completeLevel, getProgress,
};
