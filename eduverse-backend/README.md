# EduVerse Backend API
### Node.js + Express + PostgreSQL — Offline-first Rural Education Platform

---

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env with your PostgreSQL credentials

# 3. Create the database
psql -U postgres -c "CREATE DATABASE eduverse;"

# 4. Run migrations (creates all tables)
npm run db:migrate

# 5. Seed default data (principal, demo teacher, demo student, sample subjects/quiz)
npm run db:seed

# 6. Start the server
npm run dev       # development (nodemon)
npm start         # production
```

---

## 🗄️ Database Schema

| Table               | Purpose                                        |
|---------------------|------------------------------------------------|
| `users`             | Students, teachers, principal                 |
| `subjects`          | Math, Science, Social, English …              |
| `chapters`          | Ordered chapters within a subject             |
| `levels`            | Ordered levels within a chapter (with files)  |
| `student_progress`  | Which levels each student completed + XP      |
| `quizzes`           | Teacher-created quizzes                       |
| `quiz_questions`    | Questions with JSONB options array            |
| `quiz_attempts`     | Student quiz submissions + scores             |
| `messages`          | Student ↔ teacher chat messages               |
| `lora_sync_queue`   | Offline XP/progress queued for LoRa sync      |
| `refresh_tokens`    | JWT refresh token store                       |

---

## 🔐 Authentication

All protected routes require:
```
Authorization: Bearer <access_token>
```

| Token         | Lifetime | Stored in        |
|---------------|----------|-----------------|
| Access token  | 7 days   | Memory / header |
| Refresh token | 30 days  | DB + client     |

---

## 📡 API Endpoints

### AUTH
| Method | Endpoint            | Auth | Description               |
|--------|---------------------|------|---------------------------|
| POST   | `/api/auth/signup`  | ❌   | Register student/teacher  |
| POST   | `/api/auth/login`   | ❌   | Login, get tokens         |
| POST   | `/api/auth/refresh` | ❌   | Refresh access token      |
| POST   | `/api/auth/logout`  | ❌   | Revoke refresh token      |
| GET    | `/api/auth/me`      | ✅   | Get current user profile  |

**Signup body:**
```json
{
  "name": "Ravi Kumar",
  "email": "ravi@gmail.com",
  "password": "Ravi@1234",
  "role": "student",
  "accessKey": ""           // required only for role=teacher → "TEACH2024"
}
```

**Login response:**
```json
{
  "accessToken": "eyJ...",
  "refreshToken": "eyJ...",
  "user": { "id": "uuid", "name": "Ravi Kumar", "role": "student", "xp": 350, "streak": 5 }
}
```

---

### USERS
| Method | Endpoint                    | Role              | Description               |
|--------|-----------------------------|-------------------|---------------------------|
| PATCH  | `/api/users/profile`        | student           | Update avatar/grade/school|
| GET    | `/api/users/leaderboard`    | all               | Top 100 students by XP    |
| GET    | `/api/users/students`       | teacher/principal | All students + XP         |
| GET    | `/api/users/teachers`       | principal         | All teachers              |
| POST   | `/api/users/teachers`       | principal         | Create teacher account    |
| DELETE | `/api/users/teachers/:id`   | principal         | Remove teacher            |

---

### SUBJECTS / CHAPTERS / LEVELS
| Method | Endpoint                            | Role              | Description              |
|--------|-------------------------------------|-------------------|--------------------------|
| GET    | `/api/subjects`                     | all               | All subjects + tree      |
| GET    | `/api/subjects/:id`                 | all               | Single subject           |
| POST   | `/api/subjects`                     | teacher/principal | Create subject           |
| POST   | `/api/subjects/:id/chapters`        | teacher/principal | Add chapter              |
| POST   | `/api/chapters/:id/levels`          | teacher/principal | Add level                |
| POST   | `/api/levels/:id/video`             | teacher/principal | Upload video (multipart) |
| POST   | `/api/levels/:id/pdf`               | teacher/principal | Upload PDF (multipart)   |
| PATCH  | `/api/levels/:id/urls`              | teacher/principal | Attach external URLs     |
| POST   | `/api/levels/:id/complete`          | student           | Mark level complete → XP |
| GET    | `/api/progress`                     | student           | My level completion map  |

**Upload video (multipart/form-data):**
```
POST /api/levels/:id/video
field name: "video"
```

**Attach external URL instead of uploading:**
```json
PATCH /api/levels/:id/urls
{
  "video_url": "https://youtube.com/watch?v=...",
  "pdf_url": "https://drive.google.com/file/..."
}
```

---

### QUIZZES
| Method | Endpoint                     | Role              | Description            |
|--------|------------------------------|-------------------|------------------------|
| GET    | `/api/quizzes`               | all               | All active quizzes     |
| GET    | `/api/quizzes/:id`           | all               | Single quiz + questions|
| POST   | `/api/quizzes`               | teacher/principal | Create quiz            |
| DELETE | `/api/quizzes/:id`           | teacher/principal | Delete quiz            |
| POST   | `/api/quizzes/:id/attempt`   | student           | Submit answers → XP   |
| GET    | `/api/quizzes/:id/attempts`  | teacher/principal | All student attempts   |

**Create quiz body:**
```json
{
  "title": "Math Chapter 1 Quiz",
  "subject_id": "uuid",
  "xp_per_correct": 50,
  "questions": [
    {
      "question_text": "What is 2 + 2?",
      "options": ["3", "4", "5", "6"],
      "correct_idx": 1
    }
  ]
}
```

**Submit answers:**
```json
{
  "answers": {
    "question-uuid-1": 1,
    "question-uuid-2": 0
  }
}
```

---

### MESSAGES (Chat)
| Method | Endpoint                         | Role    | Description              |
|--------|----------------------------------|---------|--------------------------|
| GET    | `/api/messages/teachers`         | student | List all teachers        |
| GET    | `/api/messages/conversations`    | all     | List chat threads        |
| GET    | `/api/messages/:userId`          | all     | Full thread with one user|
| POST   | `/api/messages/:userId`          | all     | Send a message           |

---

### LORA SYNC
| Method | Endpoint               | Role              | Description               |
|--------|------------------------|-------------------|---------------------------|
| GET    | `/api/lora/queue`      | teacher/principal | View pending sync items   |
| GET    | `/api/lora/status`     | teacher/principal | Overall sync stats        |
| POST   | `/api/lora/sync`       | LoRa gateway      | Push data from device     |
| POST   | `/api/lora/mark-synced`| teacher/principal | Mark items as synced      |

**LoRa device sync payload (POST /api/lora/sync):**
```json
{
  "student_id": "uuid",
  "xp": 450,
  "streak": 7,
  "completed_levels": ["level-uuid-1", "level-uuid-2"]
}
```

---

## 🔌 WebSocket (Real-time Chat)

Connect: `ws://localhost:5000/ws`

**Authenticate first:**
```json
{ "type": "auth", "token": "<access_token>" }
```

**Send message:**
```json
{ "type": "message", "to": "<recipient_user_id>", "body": "Hello sir!" }
```

**Receive message:**
```json
{ "type": "message", "from": "<sender_user_id>", "body": "Hello!", "timestamp": "..." }
```

---

## 📁 File Storage

Uploaded files are stored in:
```
uploads/
  videos/   ← .mp4, .webm, .ogg, .mov, .mkv
  pdfs/     ← .pdf
```

Served at: `http://localhost:5000/uploads/videos/<filename>`

Max file size: configurable via `MAX_FILE_SIZE_MB` (default 100 MB)

---

## 🔐 Demo Accounts (after seed)

| Role      | Email                    | Password       |
|-----------|--------------------------|----------------|
| Principal | principal@school.edu     | Principal@2024 |
| Teacher   | teacher@school.edu       | Teacher@2024   |
| Student   | student@school.edu       | Student@2024   |

**Teacher signup access key:** `TEACH2024`

---

## 🏗️ Project Structure

```
eduverse-backend/
├── src/
│   ├── index.js              ← Express app + WebSocket server
│   ├── routes/
│   │   └── index.js          ← All API routes
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── userController.js
│   │   ├── subjectController.js
│   │   ├── quizController.js
│   │   ├── messageController.js
│   │   └── loraController.js
│   ├── middleware/
│   │   ├── auth.js           ← JWT verify + role guard
│   │   └── upload.js         ← Multer video/pdf upload
│   └── db/
│       ├── pool.js           ← PostgreSQL connection pool
│       ├── migrate.js        ← Create all tables
│       └── seed.js           ← Default data
├── uploads/
│   ├── videos/
│   └── pdfs/
├── .env.example
├── package.json
└── README.md
```

---

## 🌐 Connecting the Frontend

Update your React app to call the API instead of localStorage:

```js
// Example: login
const res = await fetch('http://localhost:5000/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password })
});
const { accessToken, user } = await res.json();
localStorage.setItem('token', accessToken);

// Example: authenticated request
const subjects = await fetch('http://localhost:5000/api/subjects', {
  headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
}).then(r => r.json());
```

---

## 📡 LoRa Integration Notes

When a LoRa device (e.g. Raspberry Pi with LoRa HAT) comes online:

1. Device pushes student data to: `POST /api/lora/sync`
2. Server updates student XP and marks progress
3. WebSocket broadcasts update to connected teachers
4. Teacher dashboard shows sync status in real-time

For MQTT-based LoRa gateways, subscribe to your topic and forward to the `/api/lora/sync` endpoint.
