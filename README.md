# EduVerse

EduVerse is an offline-friendly learning platform for students, teachers, and school administrators. The repository contains a React web app and a separate Node.js API with PostgreSQL storage.

## Features

- Student learning dashboard with subjects, quizzes, progress, XP, streaks, and badges
- Teacher tools for managing learning content, quizzes, students, and messages
- Principal tools for school administration
- Parent portal and AI weak-area coaching interface
- Progressive Web App service worker and offline action support
- Backend API for authentication, learning content, quizzes, messaging, file uploads, and LoRa sync

> The frontend currently uses browser `localStorage` for its app data. The backend is a separate API and is not automatically connected to the frontend.

## Intended offline-first architecture

The following diagram shows the target field setup: student and teacher devices exchange quizzes and answers over a local LoRa radio link, so learning can continue without internet. The teacher dashboard stores data in a local PostgreSQL database and can synchronize with a cloud database when connectivity is available.

```mermaid
flowchart TD
    ST["Student tablet<br/>Preloaded videos, PDFs, lessons<br/>Offline PWA"]
    IDB[("IndexedDB<br/>Quiz answers and learning progress")]
    SR["Student ESP32 + LoRa<br/>Receives quizzes and transmits answers"]
    RADIO["Two-way LoRa radio communication<br/>No internet required"]
    TR["Teacher ESP32 + LoRa<br/>Broadcasts quizzes and receives student answers"]
    TD["Teacher dashboard<br/>Node.js + Express + local PostgreSQL database"]
    CLOUD[("Cloud database<br/>Optional synchronization when internet is available")]

    ST <--> IDB
    ST <--> SR
    SR <--> RADIO
    RADIO <--> TR
    TR <--> TD
    TD --> CLOUD
```

### Example learning flow

1. A teacher creates a quiz in the dashboard. The dashboard saves it to the local database and sends it to the teacher's ESP32/LoRa device.
2. The teacher's device broadcasts the quiz over LoRa. A student's ESP32 receives it and passes it to the student's tablet.
3. The student completes the quiz offline. The tablet saves answers and progress in IndexedDB, then sends the answers back through the student device and LoRa.
4. The teacher's device forwards received answers to the dashboard, which records the results in its local database.
5. When internet access becomes available, the dashboard can synchronize local records with the cloud database.

This is the intended device architecture; the current repository contains the web app and HTTP/WebSocket backend, but does not include ESP32 firmware or a cloud-database synchronization implementation. The web app currently uses `localStorage`, rather than the IndexedDB store shown above.

## Repository layout

```text
eduverse/
├── eduverse-frontend/   # React 19 + Vite web app
└── eduverse-backend/    # Express API + PostgreSQL + WebSocket server
```

## Requirements

- Node.js and npm
- PostgreSQL (for the backend)

## Run the frontend

```bash
cd eduverse-frontend
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`). To create a production build, run `npm run build`; use `npm run lint` to run ESLint.

## Run the backend

Create a PostgreSQL database named `eduverse`, then configure the backend environment:

```powershell
cd eduverse-backend
Copy-Item .env.example .env
```

Edit `.env` with your local PostgreSQL connection details and unique JWT secrets. Then install dependencies and initialize the database:

```bash
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

The API is available at `http://localhost:5000/api`, the WebSocket server at `ws://localhost:5000/ws`, and uploaded files at `http://localhost:5000/uploads`. Set `CORS_ORIGINS` in the backend `.env` to include the frontend's Vite origin if you connect the apps.

Do not use the example credentials or secrets in `.env.example` in a deployed environment. Replace them with secure values and keep `.env` out of version control.

For detailed backend routes and data model information, see [eduverse-backend/README.md](./eduverse-backend/README.md).
