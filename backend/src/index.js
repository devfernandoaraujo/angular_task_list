require('dotenv').config();

const { getFirebaseApp } = require('./config/firebase');

// Initialise Firebase Admin eagerly — crash at startup if config is wrong,
// not silently on the first request that tries to verify a token
try {
  getFirebaseApp();
  console.log('[firebase] Admin SDK initialised');
} catch (err) {
  console.error('[firebase] Initialisation failed:', err.message);
  process.exit(1);
}

const app = require('./app');

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log(`[server] Running on http://localhost:${PORT} (${process.env.NODE_ENV ?? 'development'})`);
});

// ── Graceful shutdown ─────────────────────────────────────────────
process.on('SIGTERM', () => {
  console.log('[server] SIGTERM received — shutting down gracefully');
  server.close(() => {
    console.log('[server] HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  server.close(() => process.exit(0));
});
