const { query } = require('../db/pool');

async function getConversations(req, res) {
  try {
    const result = await query(
      `SELECT DISTINCT ON (other_user)
              CASE WHEN from_user=$1 THEN to_user ELSE from_user END AS other_user,
              m.body AS last_message,
              m.sent_at
       FROM messages m
       WHERE from_user=$1 OR to_user=$1
       ORDER BY other_user, m.sent_at DESC`,
      [req.user.id]
    );

    const conversations = [];
    for (const row of result.rows) {
      const user = await query(
        `SELECT id, name, role, avatar FROM users WHERE id=$1`, [row.other_user]
      );
      const unread = await query(
        `SELECT COUNT(*) FROM messages
         WHERE from_user=$1 AND to_user=$2 AND is_read=FALSE`,
        [row.other_user, req.user.id]
      );
      conversations.push({
        user: user.rows[0],
        last_message: row.last_message,
        sent_at: row.sent_at,
        unread_count: parseInt(unread.rows[0].count),
      });
    }
    res.json(conversations);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

async function getThread(req, res) {
  try {
    const { userId } = req.params;
    const result = await query(
      `SELECT m.id, m.from_user, m.to_user, m.body, m.is_read, m.sent_at,
              u.name AS from_name
       FROM messages m
       JOIN users u ON u.id = m.from_user
       WHERE (m.from_user=$1 AND m.to_user=$2)
          OR (m.from_user=$2 AND m.to_user=$1)
       ORDER BY m.sent_at ASC`,
      [req.user.id, userId]
    );

    await query(
      `UPDATE messages SET is_read=TRUE
       WHERE from_user=$1 AND to_user=$2 AND is_read=FALSE`,
      [userId, req.user.id]
    );

    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

async function sendMessage(req, res) {
  try {
    const { body } = req.body;
    if (!body || !body.trim()) return res.status(400).json({ error: 'body required' });

    const { userId } = req.params;

    const recipient = await query(`SELECT id, role FROM users WHERE id=$1`, [userId]);
    if (!recipient.rows.length) return res.status(404).json({ error: 'Recipient not found' });

    const myRole = req.user.role;
    const theirRole = recipient.rows[0].role;
    if (myRole === 'student' && theirRole !== 'teacher') {
      return res.status(403).json({ error: 'Students can only message teachers' });
    }
    if (myRole === 'teacher' && theirRole !== 'student') {
      return res.status(403).json({ error: 'Teachers can only message students' });
    }

    const result = await query(
      `INSERT INTO messages (from_user, to_user, body)
       VALUES ($1,$2,$3) RETURNING id, from_user, to_user, body, sent_at`,
      [req.user.id, userId, body.trim()]
    );

    res.status(201).json({ ...result.rows[0], from_name: req.user.name });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

async function listTeachersForChat(req, res) {
  try {
    const result = await query(
      `SELECT id, name, email FROM users WHERE role='teacher' ORDER BY name`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

module.exports = { getConversations, getThread, sendMessage, listTeachersForChat };
