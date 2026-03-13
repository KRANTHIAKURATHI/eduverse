const { query } = require('../db/pool');

async function updateProfile(req, res) {
  try {
    const { avatar, grade, school, phone, bio } = req.body;
    const result = await query(
      `UPDATE users SET avatar=$1, grade=$2, school=$3, phone=$4, bio=$5
       WHERE id=$6
       RETURNING id, name, email, role, avatar, grade, school, phone, bio, xp, streak`,
      [avatar, grade, school, phone, bio, req.user.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

async function leaderboard(req, res) {
  try {
    const result = await query(
      `SELECT id, name, avatar, grade, school, xp, streak
       FROM users
       WHERE role = 'student'
       ORDER BY xp DESC, streak DESC
       LIMIT 100`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

async function listStudents(req, res) {
  try {
    const result = await query(
      `SELECT id, name, email, avatar, grade, school, xp, streak, last_active, created_at
       FROM users WHERE role = 'student' ORDER BY xp DESC`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

async function listTeachers(req, res) {
  try {
    const result = await query(
      `SELECT id, name, email, created_at FROM users WHERE role = 'teacher' ORDER BY created_at DESC`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

async function createTeacher(req, res) {
  try {
    const bcrypt = require('bcryptjs');
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'name, email, password required' });
    }
    const existing = await query(`SELECT id FROM users WHERE email=$1`, [email.toLowerCase()]);
    if (existing.rows.length > 0) return res.status(409).json({ error: 'Email already exists' });

    const hash = await bcrypt.hash(password, 12);
    const result = await query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,'teacher') RETURNING id, name, email, role`,
      [name.trim(), email.toLowerCase().trim(), hash]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

async function deleteTeacher(req, res) {
  try {
    const { id } = req.params;
    const result = await query(
      `DELETE FROM users WHERE id=$1 AND role='teacher' RETURNING id`, [id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Teacher not found' });
    res.json({ message: 'Teacher deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

module.exports = { updateProfile, leaderboard, listStudents, listTeachers, createTeacher, deleteTeacher };
