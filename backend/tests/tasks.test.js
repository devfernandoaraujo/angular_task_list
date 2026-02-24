const request = require('supertest');

/**
 * Mock firebase-admin BEFORE requiring the app.
 * Jest hoists jest.mock() calls to the top of the file automatically,
 * but being explicit here makes the intent clear to reviewers.
 *
 * We mock the entire firebase-admin module so no real Firebase project
 * or credentials are needed — tests run cleanly in any CI environment.
 */
jest.mock('../src/config/firebase', () => ({
  getFirebaseApp: jest.fn(),
  getAuth:        jest.fn(),
  getFirestore:   jest.fn(),
}));

// App is required AFTER the mock is registered
const app = require('../src/app');
const { getAuth, getFirestore } = require('../src/config/firebase');

// ── Individual mock functions ─────────────────────────────────────
const mockVerifyIdToken = jest.fn();
const mockGet           = jest.fn();
const mockAdd           = jest.fn();
const mockDoc           = jest.fn();
const mockWhere         = jest.fn();
const mockOrderBy       = jest.fn();

// ── Shared test data ──────────────────────────────────────────────
const MOCK_UID    = 'user-uid-abc123';
const OTHER_UID   = 'other-uid-xyz789';
const MOCK_TOKEN  = 'mock-firebase-token';
const AUTH_HEADER = `Bearer ${MOCK_TOKEN}`;

const makeTask = (overrides = {}) => ({
  ownerId:     MOCK_UID,
  title:       'Test task',
  description: '',
  status:      'todo',
  priority:    'medium',
  createdAt:   '2024-01-01T00:00:00.000Z',
  updatedAt:   '2024-01-01T00:00:00.000Z',
  ...overrides,
});

// ─────────────────────────────────────────────────────────────────
describe('Tasks API', () => {

  beforeEach(() => {
    jest.clearAllMocks();

    // Wire up getAuth mock — this is what auth.js calls
    getAuth.mockReturnValue({ verifyIdToken: mockVerifyIdToken });

    // Default: valid token resolves successfully
    mockVerifyIdToken.mockResolvedValue({ uid: MOCK_UID });

    // Wire up getFirestore mock — this is what tasks.js calls
    getFirestore.mockReturnValue({
      collection: jest.fn().mockReturnValue({
        where:   mockWhere.mockReturnThis(),
        orderBy: mockOrderBy.mockReturnThis(),
        get:     mockGet,
        add:     mockAdd,
        doc:     mockDoc,
      }),
    });
  });

  // ─── GET /api/tasks ───────────────────────────────────────────
  describe('GET /api/tasks', () => {

    it('should return 401 when no token is provided', async () => {
      const res = await request(app).get('/api/tasks');
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 401 when Authorization header has wrong format', async () => {
      const res = await request(app)
        .get('/api/tasks')
        .set('Authorization', 'Basic somebase64value');
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('should return 401 when token is invalid or expired', async () => {
      mockVerifyIdToken.mockRejectedValue({ code: 'auth/id-token-expired' });

      const res = await request(app)
        .get('/api/tasks')
        .set('Authorization', AUTH_HEADER);

      expect(res.status).toBe(401);
      expect(res.body.error.message).toMatch(/expired/i);
    });

    it('should return 401 when token has been revoked', async () => {
      mockVerifyIdToken.mockRejectedValue({ code: 'auth/id-token-revoked' });

      const res = await request(app)
        .get('/api/tasks')
        .set('Authorization', AUTH_HEADER);

      expect(res.status).toBe(401);
      expect(res.body.error.message).toMatch(/revoked/i);
    });

    it('should return tasks for authenticated user', async () => {
      const fakeTask = makeTask({ title: 'Buy groceries' });
      mockGet.mockResolvedValue({
        docs: [{ id: 'task-001', data: () => fakeTask }],
      });

      const res = await request(app)
        .get('/api/tasks')
        .set('Authorization', AUTH_HEADER);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0]).toMatchObject({ id: 'task-001', title: 'Buy groceries' });
      expect(res.body.total).toBe(1);
    });

    it('should return an empty array when user has no tasks', async () => {
      mockGet.mockResolvedValue({ docs: [] });

      const res = await request(app)
        .get('/api/tasks')
        .set('Authorization', AUTH_HEADER);

      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([]);
      expect(res.body.total).toBe(0);
    });

  });

  // ─── POST /api/tasks ──────────────────────────────────────────
  describe('POST /api/tasks', () => {

    it('should return 401 when no token is provided', async () => {
      const res = await request(app).post('/api/tasks').send({ title: 'New task' });
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('should return 422 when title is missing', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', AUTH_HEADER)
        .send({ status: 'todo', priority: 'low' });

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details[0].path).toBe('title');
    });

    it('should return 422 when title is an empty string', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', AUTH_HEADER)
        .send({ title: '   ' });

      expect(res.status).toBe(422);
    });

    it('should return 422 when status is not a valid enum value', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', AUTH_HEADER)
        .send({ title: 'Valid title', status: 'INVALID_STATUS' });

      expect(res.status).toBe(422);
    });

    it('should create a task and return 201', async () => {
      mockAdd.mockResolvedValue({ id: 'created-task-id' });

      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', AUTH_HEADER)
        .send({ title: 'Ship the feature', priority: 'high' });

      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({
        id:       'created-task-id',
        title:    'Ship the feature',
        priority: 'high',
        status:   'todo',
        ownerId:  MOCK_UID,
      });
      expect(res.body.data.createdAt).toBeDefined();
      expect(res.body.data.updatedAt).toBeDefined();
    });

    it('should ignore ownerId sent in the body and use the token uid instead', async () => {
      mockAdd.mockResolvedValue({ id: 'secure-task-id' });

      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', AUTH_HEADER)
        .send({ title: 'Sneaky task', ownerId: OTHER_UID });

      expect(res.status).toBe(201);
      expect(res.body.data.ownerId).toBe(MOCK_UID);
      expect(res.body.data.ownerId).not.toBe(OTHER_UID);
    });

    it('should apply default status and priority when not provided', async () => {
      mockAdd.mockResolvedValue({ id: 'defaults-task-id' });

      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', AUTH_HEADER)
        .send({ title: 'Minimal task' });

      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('todo');
      expect(res.body.data.priority).toBe('medium');
    });

  });

  // ─── PATCH /api/tasks/:id ─────────────────────────────────────
  describe('PATCH /api/tasks/:id', () => {

    it('should return 401 when no token is provided', async () => {
      const res = await request(app).patch('/api/tasks/some-id').send({ status: 'done' });
      expect(res.status).toBe(401);
    });

    it('should return 404 when the task does not exist', async () => {
      mockDoc.mockReturnValue({
        get: jest.fn().mockResolvedValue({ exists: false }),
      });

      const res = await request(app)
        .patch('/api/tasks/ghost-task-id')
        .set('Authorization', AUTH_HEADER)
        .send({ status: 'done' });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 403 when task belongs to a different user', async () => {
      mockDoc.mockReturnValue({
        get: jest.fn().mockResolvedValue({
          exists: true,
          data:   () => makeTask({ ownerId: OTHER_UID, title: 'Their task' }),
        }),
      });

      const res = await request(app)
        .patch('/api/tasks/their-task-id')
        .set('Authorization', AUTH_HEADER)
        .send({ status: 'done' });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('should update the task and return 200 when ownership is verified', async () => {
      const mockUpdateFn = jest.fn().mockResolvedValue({});

      mockDoc.mockReturnValue({
        get: jest.fn().mockResolvedValue({
          exists: true,
          data:   () => makeTask({ title: 'Original title' }),
        }),
        update: mockUpdateFn,
      });

      const res = await request(app)
        .patch('/api/tasks/my-task-id')
        .set('Authorization', AUTH_HEADER)
        .send({ status: 'done', title: 'Updated title' });

      expect(res.status).toBe(200);
      expect(mockUpdateFn).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'done', title: 'Updated title' })
      );
      expect(mockUpdateFn).toHaveBeenCalledWith(
        expect.objectContaining({ updatedAt: expect.any(String) })
      );
    });

  });

  // ─── DELETE /api/tasks/:id ────────────────────────────────────
  describe('DELETE /api/tasks/:id', () => {

    it('should return 401 when no token is provided', async () => {
      const res = await request(app).delete('/api/tasks/some-id');
      expect(res.status).toBe(401);
    });

    it('should return 404 when the task does not exist', async () => {
      mockDoc.mockReturnValue({
        get: jest.fn().mockResolvedValue({ exists: false }),
      });

      const res = await request(app)
        .delete('/api/tasks/ghost-id')
        .set('Authorization', AUTH_HEADER);

      expect(res.status).toBe(404);
    });

    it('should return 403 when trying to delete another user\'s task', async () => {
      mockDoc.mockReturnValue({
        get: jest.fn().mockResolvedValue({
          exists: true,
          data:   () => makeTask({ ownerId: OTHER_UID }),
        }),
      });

      const res = await request(app)
        .delete('/api/tasks/their-task-id')
        .set('Authorization', AUTH_HEADER);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('should delete the task and return 204', async () => {
      const mockDeleteFn = jest.fn().mockResolvedValue({});

      mockDoc.mockReturnValue({
        get: jest.fn().mockResolvedValue({
          exists: true,
          data:   () => makeTask(),
        }),
        delete: mockDeleteFn,
      });

      const res = await request(app)
        .delete('/api/tasks/my-task-id')
        .set('Authorization', AUTH_HEADER);

      expect(res.status).toBe(204);
      expect(mockDeleteFn).toHaveBeenCalledTimes(1);
      expect(res.body).toEqual({});
    });

  });

});
