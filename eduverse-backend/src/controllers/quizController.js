const { query, withTransaction } = require('../db/pool');

async function listQuizzes(req, res) {
  try {
    const quizzes = await query(
      `SELECT q.id, q.title, q.xp_per_correct, q.created_at,
              s.name AS subject_name, s.icon AS subject_icon,
              u.name AS created_by_name
       FROM quizzes q
       LEFT JOIN subjects s ON s.id = q.subject_id
       LEFT JOIN users u ON u.id = q.created_by
       WHERE q.is_active = TRUE
       ORDER BY q.created_at DESC`
    );

    const result = [];
    for (const quiz of quizzes.rows) {
      const questions = await query(
        `SELECT id, question_text, options, correct_idx, order_num
         FROM quiz_questions WHERE quiz_id=$1 ORDER BY order_num`,
        [quiz.id]
      );
      result.push({ ...quiz, questions: questions.rows });
    }
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

async function getQuiz(req, res) {
  try {
    const qRes = await query(
      `SELECT q.*, s.name AS subject_name FROM quizzes q
       LEFT JOIN subjects s ON s.id = q.subject_id WHERE q.id=$1`,
      [req.params.id]
    );
    if (!qRes.rows.length) return res.status(404).json({ error: 'Quiz not found' });

    const questions = await query(
      `SELECT id, question_text, options, correct_idx, order_num
       FROM quiz_questions WHERE quiz_id=$1 ORDER BY order_num`,
      [req.params.id]
    );
    res.json({ ...qRes.rows[0], questions: questions.rows });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

async function createQuiz(req, res) {
  try {
    const { title, subject_id, xp_per_correct, questions } = req.body;
    if (!title || !questions || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'title and questions[] required' });
    }

    await withTransaction(async (client) => {
      const qRes = await client.query(
        `INSERT INTO quizzes (title, subject_id, created_by, xp_per_correct)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [title, subject_id || null, req.user.id, parseInt(xp_per_correct) || 50]
      );
      const quizId = qRes.rows[0].id;

      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        if (!q.question_text || !Array.isArray(q.options) || q.options.length < 2) {
          throw new Error(`Question ${i + 1}: question_text and options[] required`);
        }
        if (q.correct_idx === undefined || q.correct_idx < 0 || q.correct_idx >= q.options.length) {
          throw new Error(`Question ${i + 1}: valid correct_idx required`);
        }
        await client.query(
          `INSERT INTO quiz_questions (quiz_id, question_text, options, correct_idx, order_num)
           VALUES ($1,$2,$3,$4,$5)`,
          [quizId, q.question_text, JSON.stringify(q.options), q.correct_idx, i]
        );
      }

      const full = await client.query(`SELECT * FROM quizzes WHERE id=$1`, [quizId]);
      return res.status(201).json(full.rows[0]);
    });
  } catch (err) {
    console.error(err);
    res.status(err.message.includes('Question') ? 400 : 500).json({ error: err.message });
  }
}

async function deleteQuiz(req, res) {
  try {
    const result = await query(
      `DELETE FROM quizzes WHERE id=$1 RETURNING id`, [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Quiz not found' });
    res.json({ message: 'Quiz deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

async function attemptQuiz(req, res) {
  try {
    const { answers } = req.body; 
    if (!answers || typeof answers !== 'object') {
      return res.status(400).json({ error: 'answers object required' });
    }

    const questions = await query(
      `SELECT id, correct_idx FROM quiz_questions WHERE quiz_id=$1`, [req.params.id]
    );
    if (!questions.rows.length) return res.status(404).json({ error: 'Quiz not found' });

    let score = 0;
    questions.rows.forEach(q => {
      if (parseInt(answers[q.id]) === q.correct_idx) score++;
    });

    const quizRes = await query(`SELECT xp_per_correct FROM quizzes WHERE id=$1`, [req.params.id]);
    const xpPerCorrect = quizRes.rows[0]?.xp_per_correct || 50;
    const xpEarned = score * xpPerCorrect;

    await query(
      `INSERT INTO quiz_attempts (quiz_id, student_id, answers, score, total, xp_earned)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [req.params.id, req.user.id, JSON.stringify(answers), score, questions.rows.length, xpEarned]
    );

    if (xpEarned > 0) {
      await query(`UPDATE users SET xp = xp + $1 WHERE id=$2`, [xpEarned, req.user.id]);
      const userRes = await query(`SELECT xp, streak FROM users WHERE id=$1`, [req.user.id]);
      await query(
        `INSERT INTO lora_sync_queue (student_id, payload) VALUES ($1,$2)`,
        [req.user.id, JSON.stringify({ xp: userRes.rows[0].xp, streak: userRes.rows[0].streak, quiz_id: req.params.id })]
      );
    }

    const updatedUser = await query(`SELECT xp FROM users WHERE id=$1`, [req.user.id]);

    res.json({
      score,
      total: questions.rows.length,
      percentage: Math.round((score / questions.rows.length) * 100),
      xp_earned: xpEarned,
      total_xp: updatedUser.rows[0].xp,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

async function getAttempts(req, res) {
  try {
    const result = await query(
      `SELECT qa.id, qa.score, qa.total, qa.xp_earned, qa.attempted_at,
              u.name AS student_name, u.grade
       FROM quiz_attempts qa
       JOIN users u ON u.id = qa.student_id
       WHERE qa.quiz_id=$1
       ORDER BY qa.attempted_at DESC`,
      [req.params.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
}

module.exports = { listQuizzes, getQuiz, createQuiz, deleteQuiz, attemptQuiz, getAttempts };
