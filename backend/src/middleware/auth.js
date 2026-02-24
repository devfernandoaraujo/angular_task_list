/**
 * TODO: Implement Firebase ID Token verification middleware
 *
 * This is a core requirement. The middleware should:
 * 1. Extract the Bearer token from the Authorization header
 * 2. Verify it using Firebase Admin SDK (admin.auth().verifyIdToken())
 * 3. Attach the decoded token (uid, email, role claims) to req.user
 * 4. Call next() on success
 * 5. Return a structured 401 error if the token is missing, expired, or invalid
 *
 * Common mistakes to avoid:
 * - Trusting uid sent from the frontend without verification
 * - Not handling token expiry separately from invalid tokens
 * - Swallowing errors silently
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
const { getAuth } = require('../config/firebase');


const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    // Check header exists and follows the "Bearer <token>" format
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Missing or malformed Authorization header. Expected: Bearer <token>',
        },
      });
    }

    const idToken = authHeader.split('Bearer ')[1];

    // Verify the token cryptographically AND check it has not been revoked.
    // The second argument (true) enables revocation checking — without it,
    // a token from a user who just signed out would still be accepted for
    // up to 1 hour.
    const decoded = await getAuth().verifyIdToken(idToken, true);

    // Attach the full decoded payload: uid, email, custom claims (role), etc.
    // Downstream handlers always read uid from req.user.uid,
    // never from req.body — the client cannot forge this value.
    req.user = decoded;

    next();
  } catch (err) {
    // Map specific Firebase error codes to clear messages.
    // Avoid exposing internal details to the client.
    const errorMessages = {
      'auth/id-token-revoked': 'Token has been revoked — please sign in again',
      'auth/id-token-expired': 'Token has expired — please sign in again',
      'auth/argument-error':   'Malformed token',
    };

    const message = errorMessages[err.code] ?? 'Invalid authentication token';

    return res.status(401).json({
      error: { code: 'UNAUTHORIZED', message },
    });
  }
};

/**
 * TODO (Bonus): Role-based access middleware factory
 *
 * Usage: router.delete('/:id', verifyToken, requireRole('admin'), controller)
 *
 * Roles should come from Firebase custom claims set server-side,
 * NOT from a value the client sends in the request body.
 */
const requireRole = (role) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
    });
  }

  // Role comes from Firebase custom claims — client cannot tamper with this
  if (req.user.role !== role) {
    return res.status(403).json({
      error: {
        code: 'FORBIDDEN',
        message: `This action requires the '${role}' role`,
      },
    });
  }

  next();
};

module.exports = { verifyToken, requireRole };
