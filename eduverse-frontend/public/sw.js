// EduVerse Service Worker — Full Offline PWA
const CACHE_NAME = 'eduverse-v2';
const OFFLINE_URL = '/offline.html';

// Assets to cache on install
const PRECACHE = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

// ── INSTALL ──────────────────────────────────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE))
  );
  self.skipWaiting();
});

// ── ACTIVATE ─────────────────────────────────────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// ── FETCH STRATEGY ───────────────────────────────────────────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // API calls → Network first, queue if offline
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirstWithQueue(request));
    return;
  }

  // Static assets → Cache first
  if (request.destination === 'script' ||
      request.destination === 'style'  ||
      request.destination === 'image'  ||
      request.destination === 'font') {
    event.respondWith(cacheFirst(request));
    return;
  }

  // HTML pages → Network first, fallback to cache, then offline page
  event.respondWith(networkFirstWithOfflineFallback(request));
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  const cache = await caches.open(CACHE_NAME);
  cache.put(request, response.clone());
  return response;
}

async function networkFirstWithOfflineFallback(request) {
  try {
    const response = await fetch(request);
    const cache = await caches.open(CACHE_NAME);
    cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await caches.match(request);
    return cached || caches.match(OFFLINE_URL);
  }
}

// API: try network, if offline save to IndexedDB queue and return optimistic response
async function networkFirstWithQueue(request) {
  try {
    const response = await fetch(request.clone());
    // If it's a successful mutation, clear the queue for this endpoint
    if (request.method !== 'GET' && response.ok) {
      await processSyncQueue();
    }
    return response;
  } catch {
    // Offline — queue write operations
    if (request.method !== 'GET') {
      const body = await request.clone().text();
      await addToSyncQueue({
        url: request.url,
        method: request.method,
        body,
        headers: Object.fromEntries(request.headers.entries()),
        timestamp: Date.now(),
      });
      return new Response(
        JSON.stringify({ offline: true, message: 'Saved offline. Will sync when connected.' }),
        { status: 202, headers: { 'Content-Type': 'application/json' } }
      );
    }
    // GET while offline — try cache
    const cached = await caches.match(request);
    return cached || new Response(
      JSON.stringify({ error: 'Offline and no cached data' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

// ── INDEXEDDB SYNC QUEUE ──────────────────────────────────────────────────────
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('eduverse-offline', 1);
    req.onupgradeneeded = (e) => {
      e.target.result.createObjectStore('sync_queue', { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror  = (e) => reject(e.target.error);
  });
}

async function addToSyncQueue(item) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx   = db.transaction('sync_queue', 'readwrite');
    const store = tx.objectStore('sync_queue');
    store.add(item).onsuccess = resolve;
    tx.onerror = reject;
  });
}

async function processSyncQueue() {
  const db = await openDB();
  const items = await new Promise((resolve) => {
    const tx    = db.transaction('sync_queue', 'readonly');
    const store = tx.objectStore('sync_queue');
    const req   = store.getAll();
    req.onsuccess = () => resolve(req.result);
  });

  for (const item of items) {
    try {
      await fetch(item.url, {
        method:  item.method,
        body:    item.body,
        headers: item.headers,
      });
      // Remove from queue
      const tx    = db.transaction('sync_queue', 'readwrite');
      tx.objectStore('sync_queue').delete(item.id);
    } catch {
      break; // still offline
    }
  }
}

// ── BACKGROUND SYNC ───────────────────────────────────────────────────────────
self.addEventListener('sync', (event) => {
  if (event.tag === 'eduverse-sync') {
    event.waitUntil(processSyncQueue());
  }
});

// ── PUSH NOTIFICATIONS ────────────────────────────────────────────────────────
self.addEventListener('push', (event) => {
  const data = event.data?.json() || {};
  event.waitUntil(
    self.registration.showNotification(data.title || 'EduVerse', {
      body:    data.body || 'You have a new notification',
      icon:    '/icons/icon-192.png',
      badge:   '/icons/icon-192.png',
      tag:     data.tag || 'eduverse',
      data:    data.url || '/',
      actions: [
        { action: 'open',    title: '📚 Open App' },
        { action: 'dismiss', title: 'Dismiss'     },
      ],
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action !== 'dismiss') {
    event.waitUntil(clients.openWindow(event.notification.data || '/'));
  }
});
