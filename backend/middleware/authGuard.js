const jwt = require('jsonwebtoken');

/**
 * authGuard
 *
 * Authentication middleware that extracts the Bearer JWT from the Authorization
 * header, verifies its signature using the pinned HS256 algorithm against
 * JWT_SECRET, and attaches the authenticated user identity { id, role } to
 * req.user. Rejects missing, malformed, invalid, or expired tokens with 401.
 *
 * @param   {import('express').Request}      req  - HTTP request expected to carry Authorization: Bearer <token>.
 * @param   {import('express').Response}     res  - HTTP response used to emit 401 errors on auth failure.
 * @param   {import('express').NextFunction} next - Invoked when token verification succeeds.
 * @returns {void|import('express').Response}     - Calls next() or returns 401 JSON error.
 * @validates                                     - Bearer header format, token signature, HS256 algorithm, expiry.
 * @edge-cases                                    - Differentiates expired tokens cleanly without leaking secret details.
 */
function authGuard(req, res, next) {
  const authorizationHeader = req.headers.authorization;

  if (!authorizationHeader || typeof authorizationHeader !== 'string') {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Authorization header is missing.',
    });
  }

  const headerParts = authorizationHeader.split(' ');
  if (headerParts.length !== 2 || headerParts[0] !== 'Bearer' || !headerParts[1].trim()) {
    return res.status(401).json({
      success: false,
      message: 'Invalid authorization header format. Expected Bearer token.',
    });
  }

  const bearerToken = headerParts[1].trim();
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    return res.status(500).json({
      success: false,
      message: 'Server authentication configuration is incomplete.',
    });
  }

  try {
    const decodedPayload = jwt.verify(bearerToken, jwtSecret, {
      algorithms: ['HS256'],
    });

    if (!decodedPayload || !decodedPayload.id || !decodedPayload.role) {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token claims.',
      });
    }

    req.user = {
      id: String(decodedPayload.id),
      role: String(decodedPayload.role),
    };

    return next();
  } catch (error) {
    const failureMessage =
      error.name === 'TokenExpiredError'
        ? 'Authentication token has expired. Please log in again.'
        : 'Invalid or tampered authentication token.';

    return res.status(401).json({
      success: false,
      message: failureMessage,
    });
  }
}

module.exports = authGuard;
