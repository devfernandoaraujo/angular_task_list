const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');


const app = express();

// --- Middleware ---
app.use(helmet());
app.use(morgan('dev'));
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || 'http://localhost:4200',
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
   allowedHeaders: ['Authorization', 'Content-Type'],      
  credentials: true 
}));
app.options('*', cors());

app.use(express.json());

// --- Routes ---
// TODO: Wire up your route files here
// Example: app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/tasks', require('./routes/tasks'));

// --- Health check ---
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// --- Error handler ---
// TODO: Implement a centralized error handler middleware
// It should return structured JSON: { error: { code, message } }
app.use((err, req, res, next) => {
  if (process.env.NODE_ENV !== 'test') {
    console.error('[Error]', { name: err.name, message: err.message, stack: err.stack });
  }

  res.status(err.status || 500).json({
    error: {
      code:    err.code    || 'INTERNAL_ERROR',
      message: err.message || 'Something went wrong',
    },
  });
});

module.exports = app;
