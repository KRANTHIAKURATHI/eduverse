require('dotenv').config();
const express    = require('express');
const http       = require('http');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');
const path       = require('path');
const rateLimit  = require('express-rate-limit');
const { WebSocketServer } = require('ws');
const jwt        = require('jsonwebtoken');

const routes     = require('./routes');
const { pool }   = require('./db/pool');

const app    = express();
const server = http.createServer(app);

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }, 
}));

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',');
app.use(cors({
  origin(origin, cb) {
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error(`CORS: origin ${origin} not allowed`));
  },
  credentials: true,
}));

app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max:      parseInt(process.env.RATE_LIMIT_MAX)        || 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please slow down.' },
});
app.use('/api/', limiter);

app.use('/uploads', express.static(path.join(__dirname, '..', process.env.UPLOAD_PATH || 'uploads'), {
  maxAge: '7d',
}));

app.use('/api', routes);

app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

const wss = new WebSocketServer({ server, path: '/ws' });

const clients = new Map();

wss.on('connection', (ws, req) => {
  let userId = null;

  ws.on('message', async (raw) => {
    try {
      const data = JSON.parse(raw);

      if (data.type === 'auth') {
        try {
          const decoded = jwt.verify(data.token, process.env.JWT_SECRET);
          userId = decoded.userId;
          clients.set(userId, ws);
          ws.send(JSON.stringify({ type: 'auth_ok', userId }));
        } catch {
          ws.send(JSON.stringify({ type: 'auth_error', message: 'Invalid token' }));
          ws.close();
        }
        return;
      }

      if (!userId) {
        ws.send(JSON.stringify({ type: 'error', message: 'Authenticate first' }));
        return;
      }

      if (data.type === 'message') {
        const recipient = clients.get(data.to);
        const payload = JSON.stringify({
          type:      'message',
          from:      userId,
          body:      data.body,
          timestamp: new Date().toISOString(),
        });
        if (recipient && recipient.readyState === 1) {
          recipient.send(payload);
        }
        ws.send(JSON.stringify({ type: 'message_sent', to: data.to }));
      }

      if (data.type === 'lora_sync') {
        wss.clients.forEach(client => {
          if (client.readyState === 1 && client !== ws) {
            client.send(JSON.stringify({ type: 'lora_update', studentId: userId, ...data.data }));
          }
        });
      }

    } catch (err) {
      console.error('WS message error:', err.message);
    }
  });

  ws.on('close', () => {
    if (userId) clients.delete(userId);
  });

  ws.on('error', (err) => console.error('WS error:', err.message));

  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
});

const heartbeat = setInterval(() => {
  wss.clients.forEach(ws => {
    if (!ws.isAlive) return ws.terminate();
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);
wss.on('close', () => clearInterval(heartbeat));

const PORT = parseInt(process.env.PORT) || 5000;

async function start() {
  try {
    await pool.query('SELECT NOW()');
    console.log('✅ PostgreSQL connected');

    server.listen(PORT, () => {
      console.log(`\n🚀 EduVerse backend running on http://localhost:${PORT}`);
      console.log(`📡 WebSocket server on  ws://localhost:${PORT}/ws`);
      console.log(`📁 Uploads served at   http://localhost:${PORT}/uploads`);
      console.log(`\nAPI base: http://localhost:${PORT}/api`);
      console.log('──────────────────────────────────────────\n');
    });
  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
