
const { query } = require('../db/pool');

async function getQueue(req, res) {
  try {
    const result = await query(
      `SELECT lq.id, lq.student_id, lq.payload, lq.synced, lq.created_at,
              u.name AS student_name, u.xp, u.streak
       FROM lora_sync_queue lq
       JOIN users u ON u.id = lq.student_id
       WHERE lq.synced = FALSE
       ORDER BY lq.created_at DESC
       LIMIT 200`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}


async function loraSync(req, res) {
  try {
    const { student_id, xp, streak, completed_levels = [] } = req.body;
    if (!student_id) return res.status(400).json({ error: 'student_id required' });

    const current = await query(`SELECT xp, streak FROM users WHERE id=$1`, [student_id]);
    if (!current.rows.length) return res.status(404).json({ error: 'Student not found' });

    const newXp = Math.max(current.rows[0].xp, xp || 0);
    const newStreak = Math.max(current.rows[0].streak, streak || 0);
    await query(
      `UPDATE users SET xp=$1, streak=$2, last_active=NOW() WHERE id=$3`,
      [newXp, newStreak, student_id]
    );

    for (const levelId of completed_levels) {
      await query(
        `INSERT INTO student_progress (student_id, level_id, status, completed_at, xp_earned)
         VALUES ($1,$2,'done',NOW(),0)
         ON CONFLICT (student_id, level_id) DO NOTHING`,
        [student_id, levelId]
      );
    }

    await query(
      `UPDATE lora_sync_queue SET synced=TRUE, synced_at=NOW()
       WHERE student_id=$1 AND synced=FALSE`,
      [student_id]
    );

    await query(
      `INSERT INTO lora_sync_queue (student_id, payload, synced, synced_at)
       VALUES ($1,$2,TRUE,NOW())`,
      [student_id, JSON.stringify({ source: 'lora_device', xp: newXp, streak: newStreak })]
    );

    res.json({ message: 'Sync complete', xp: newXp, streak: newStreak });
  } catch (err) {
    console.error('LoRa sync error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}

async function markSynced(req, res) {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids)) return res.status(400).json({ error: 'ids[] required' });

    await query(
      `UPDATE lora_sync_queue SET synced=TRUE, synced_at=NOW()
       WHERE id = ANY($1::uuid[])`,
      [ids]
    );
    res.json({ message: 'Marked as synced', count: ids.length });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

async function syncStatus(req, res) {
  try {
    const result = await query(
      `SELECT
         COUNT(*) FILTER (WHERE synced=FALSE) AS pending,
         COUNT(*) FILTER (WHERE synced=TRUE)  AS synced,
         COUNT(*)                              AS total,
         MAX(synced_at)                        AS last_sync
       FROM lora_sync_queue`
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

module.exports = { getQueue, loraSync, markSynced, syncStatus };
