
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('./pool');

async function seed() {
  console.log('🌱 Seeding EduVerse database...\n');

  await withTransaction(async (client) => {

    const principalEmail = process.env.PRINCIPAL_EMAIL || 'principal@school.edu';
    const principalPass  = process.env.PRINCIPAL_PASSWORD || 'Principal@2024';
    const principalHash  = await bcrypt.hash(principalPass, 12);

    const existPrincipal = await client.query(
      `SELECT id FROM users WHERE email = $1`, [principalEmail]
    );

    let principalId;
    if (existPrincipal.rows.length === 0) {
      const res = await client.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'principal') RETURNING id`,
        ['School Principal', principalEmail, principalHash]
      );
      principalId = res.rows[0].id;
      console.log(`  ✅ Principal created: ${principalEmail} / ${principalPass}`);
    } else {
      principalId = existPrincipal.rows[0].id;
      console.log(`  ℹ️  Principal already exists: ${principalEmail}`);
    }

    const teacherEmail = 'teacher@school.edu';
    const teacherHash  = await bcrypt.hash('Teacher@2024', 12);
    const existTeacher = await client.query(
      `SELECT id FROM users WHERE email = $1`, [teacherEmail]
    );

    let teacherId;
    if (existTeacher.rows.length === 0) {
      const res = await client.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'teacher') RETURNING id`,
        ['Demo Teacher', teacherEmail, teacherHash]
      );
      teacherId = res.rows[0].id;
      console.log(`  ✅ Teacher created: ${teacherEmail} / Teacher@2024`);
    } else {
      teacherId = existTeacher.rows[0].id;
      console.log(`  ℹ️  Teacher already exists`);
    }

    const studentEmail = 'student@school.edu';
    const studentHash  = await bcrypt.hash('Student@2024', 12);
    const existStudent = await client.query(
      `SELECT id FROM users WHERE email = $1`, [studentEmail]
    );

    let studentId;
    if (existStudent.rows.length === 0) {
      const res = await client.query(
        `INSERT INTO users (name, email, password_hash, role, avatar, grade, school, xp, streak)
         VALUES ($1, $2, $3, 'student', 'wizard', '8th Grade', 'Demo School', 350, 5) RETURNING id`,
        ['Demo Student', studentEmail, studentHash]
      );
      studentId = res.rows[0].id;
      console.log(`  ✅ Student created: ${studentEmail} / Student@2024`);
    } else {
      studentId = existStudent.rows[0].id;
      console.log(`  ℹ️  Student already exists`);
    }

    const subjectsData = [
      {
        name: 'Mathematics', icon: '📐', color: '#6C63FF',
        chapters: [
          { title: 'Algebra Basics', levels: [
            { title: 'Variables & Expressions', xp: 100 },
            { title: 'Linear Equations',        xp: 120 },
            { title: 'Quadratic Equations',     xp: 150 },
          ]},
          { title: 'Geometry', levels: [
            { title: 'Points & Lines',  xp: 100 },
            { title: 'Triangles',       xp: 120 },
            { title: 'Circles',         xp: 130 },
          ]},
        ]
      },
      {
        name: 'Science', icon: '🔬', color: '#00C9A7',
        chapters: [
          { title: 'Living World', levels: [
            { title: 'Cell Structure',   xp: 100 },
            { title: 'Photosynthesis',   xp: 120 },
            { title: 'Human Body',       xp: 130 },
          ]},
          { title: 'Physics Fundamentals', levels: [
            { title: 'Motion & Forces', xp: 130 },
            { title: 'Energy',          xp: 140 },
            { title: 'Light & Sound',   xp: 150 },
          ]},
        ]
      },
      {
        name: 'Social Studies', icon: '🌍', color: '#FF6B6B',
        chapters: [
          { title: 'History', levels: [
            { title: 'Ancient Civilizations', xp: 100 },
            { title: 'Medieval Era',          xp: 120 },
            { title: 'Modern History',        xp: 150 },
          ]},
          { title: 'Geography', levels: [
            { title: 'Physical Geography',  xp: 110 },
            { title: 'Climate & Weather',   xp: 120 },
            { title: 'Maps & Coordinates',  xp: 130 },
          ]},
        ]
      },
      {
        name: 'English', icon: '📚', color: '#FFB347',
        chapters: [
          { title: 'Grammar', levels: [
            { title: 'Parts of Speech', xp: 100 },
            { title: 'Tenses',          xp: 120 },
            { title: 'Sentence Types',  xp: 130 },
          ]},
          { title: 'Literature', levels: [
            { title: 'Poetry',          xp: 110 },
            { title: 'Short Stories',   xp: 120 },
          ]},
        ]
      },
    ];

    for (const sub of subjectsData) {
      const existSub = await client.query(
        `SELECT id FROM subjects WHERE name = $1`, [sub.name]
      );
      let subId;
      if (existSub.rows.length === 0) {
        const res = await client.query(
          `INSERT INTO subjects (name, icon, color, created_by)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [sub.name, sub.icon, sub.color, teacherId]
        );
        subId = res.rows[0].id;
        console.log(`  ✅ Subject: ${sub.name}`);

        for (let ci = 0; ci < sub.chapters.length; ci++) {
          const ch = sub.chapters[ci];
          const chRes = await client.query(
            `INSERT INTO chapters (subject_id, title, order_num)
             VALUES ($1, $2, $3) RETURNING id`,
            [subId, ch.title, ci]
          );
          const chId = chRes.rows[0].id;

          for (let li = 0; li < ch.levels.length; li++) {
            const lv = ch.levels[li];
            await client.query(
              `INSERT INTO levels (chapter_id, title, order_num, xp_reward, created_by)
               VALUES ($1, $2, $3, $4, $5)`,
              [chId, lv.title, li, lv.xp, teacherId]
            );
          }
        }
      } else {
        console.log(`  ℹ️  Subject already exists: ${sub.name}`);
      }
    }

    const existQuiz = await client.query(
      `SELECT id FROM quizzes WHERE title = 'Math Basics Quiz'`
    );
    if (existQuiz.rows.length === 0) {
      const mathSub = await client.query(
        `SELECT id FROM subjects WHERE name = 'Mathematics'`
      );
      const subjectId = mathSub.rows[0]?.id || null;
      const qRes = await client.query(
        `INSERT INTO quizzes (title, subject_id, created_by, xp_per_correct)
         VALUES ($1, $2, $3, 50) RETURNING id`,
        ['Math Basics Quiz', subjectId, teacherId]
      );
      const quizId = qRes.rows[0].id;
      const questions = [
        { text: 'What is 2 + 2?',               options: ['3','4','5','6'],               correct: 1 },
        { text: 'What is 5 × 6?',               options: ['28','30','32','35'],            correct: 1 },
        { text: 'Solve: x + 5 = 10, x = ?',     options: ['3','4','5','6'],               correct: 2 },
        { text: 'What is the value of π (pi)?', options: ['3.14','2.71','1.41','1.73'],   correct: 0 },
        { text: 'What is 12² (12 squared)?',    options: ['124','134','144','154'],        correct: 2 },
      ];
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        await client.query(
          `INSERT INTO quiz_questions (quiz_id, question_text, options, correct_idx, order_num)
           VALUES ($1, $2, $3, $4, $5)`,
          [quizId, q.text, JSON.stringify(q.options), q.correct, i]
        );
      }
      console.log(`  ✅ Sample quiz created: Math Basics Quiz`);
    }

  }); 

  console.log('\n✅ Seeding complete.\n');
  console.log('Demo accounts:');
  console.log('  Principal : principal@school.edu  / Principal@2024');
  console.log('  Teacher   : teacher@school.edu    / Teacher@2024');
  console.log('  Student   : student@school.edu    / Student@2024');
  console.log('  Teacher Access Key: TEACH2024\n');

  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
