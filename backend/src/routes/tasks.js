const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth');
const { body, param, validationResult } = require('express-validator');
const { getFirestore } = require('../config/firebase');
// const taskController = require('../controllers/tasks');

/**
 * All routes below are protected — apply verifyToken middleware.
 *
 * TODO: Implement the following endpoints:
 *
 * GET    /api/tasks        → List tasks for the authenticated user only
 * POST   /api/tasks        → Create a new task
 * PATCH  /api/tasks/:id    → Update a task (only if owned by the authenticated user)
 * DELETE /api/tasks/:id    → Delete a task (only if owned by the authenticated user)
 *
 * Requirements:
 * - Apply verifyToken to all routes
 * - Validate request body with express-validator (don't trust raw input)
 * - Users must only be able to read/modify their own tasks (use req.user.uid)
 * - Return appropriate HTTP status codes:
 *     200 OK, 201 Created, 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found
 * - Tasks should have: id, title, description, status, ownerId, createdAt, updatedAt
 */

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Reads express-validator results and short-circuits with 422
 * if any rule failed. Placed after validation chains in each route.
 */
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: errors.array(),
      },
    });
  }
  next();
}

function tasksCollection() {
  return getFirestore().collection('tasks');
}

// ─── Validation chains ────────────────────────────────────────────────────────

const VALID_STATUSES = ['todo', 'in-progress', 'done'];
const VALID_PRIORITIES = ['low', 'medium', 'high'];

const createValidators = [
  body('title')
    .trim()
    .notEmpty().withMessage('Title is required')
    .isLength({ max: 200 }).withMessage('Title must be 200 characters or fewer'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 2000 }).withMessage('Description must be 2000 characters or fewer'),
  body('status')
    .optional()
    .isIn(VALID_STATUSES).withMessage(`Status must be one of: ${VALID_STATUSES.join(', ')}`),
  body('priority')
    .optional()
    .isIn(VALID_PRIORITIES).withMessage(`Priority must be one of: ${VALID_PRIORITIES.join(', ')}`),
  body('dueDate')
    .optional()
    .isISO8601().withMessage('dueDate must be a valid ISO 8601 date string'),
];

const updateValidators = [
  param('id').notEmpty().withMessage('Task ID is required'),
  body('title')
    .optional()
    .trim()
    .notEmpty().withMessage('Title cannot be empty if provided')
    .isLength({ max: 200 }).withMessage('Title must be 200 characters or fewer'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 2000 }),
  body('status')
    .optional()
    .isIn(VALID_STATUSES).withMessage(`Status must be one of: ${VALID_STATUSES.join(', ')}`),
  body('priority')
    .optional()
    .isIn(VALID_PRIORITIES).withMessage(`Priority must be one of: ${VALID_PRIORITIES.join(', ')}`),
  body('dueDate')
    .optional()
    .isISO8601().withMessage('dueDate must be a valid ISO 8601 date string'),
];

router.get('/', verifyToken, async (req, res, next) => {
   try {
    const snapshot = await tasksCollection()
      .where('ownerId', '==', req.user.uid)
      .orderBy('createdAt', 'desc')
      .get();

    const tasks = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

    res.json({ data: tasks, total: tasks.length });
  } catch (err) {
    next(err);
  }
});

router.post('/', verifyToken, async (req, res, next) => {
  try {
    const now = new Date().toISOString();

    const task = {
      ownerId:     req.user.uid,              // from verified token, never from client
      title:       req.body.title,
      description: req.body.description ?? '',
      status:      req.body.status ?? 'todo',
      priority:    req.body.priority ?? 'medium',
      ...(req.body.dueDate && { dueDate: req.body.dueDate }),
      createdAt:   now,
      updatedAt:   now,
    };

    const ref = await tasksCollection().add(task);

    res.status(201).json({ data: { id: ref.id, ...task } });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', verifyToken, async (req, res, next) => {
  try {
    const ref = tasksCollection().doc(req.params.id);
    const doc = await ref.get();

    if (!doc.exists) {
      return res.status(404).json({
        error: { code: 'NOT_FOUND', message: 'Task not found' },
      });
    }

    if (doc.data().ownerId !== req.user.uid) {
      return res.status(403).json({
        error: { code: 'FORBIDDEN', message: 'Access denied' },
      });
    }

    
    const { title, description, status, priority, dueDate } = req.body;
    const updates = {
      ...(title       !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(status      !== undefined && { status }),
      ...(priority    !== undefined && { priority }),
      ...(dueDate     !== undefined && { dueDate }),
      updatedAt: new Date().toISOString(),
    };

    await ref.update(updates);

    res.json({ data: { id: req.params.id, ...doc.data(), ...updates } });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', verifyToken, async (req, res, next) => {
  try {
    const ref = tasksCollection().doc(req.params.id);
    const doc = await ref.get();

    if (!doc.exists) {
      return res.status(404).json({
        error: { code: 'NOT_FOUND', message: 'Task not found' },
      });
    }

    if (doc.data().ownerId !== req.user.uid) {
      return res.status(403).json({
        error: { code: 'FORBIDDEN', message: 'Access denied' },
      });
    }

    await ref.delete();

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
