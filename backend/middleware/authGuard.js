const jwt = require('jsonwebtoken');
const Customer = require('../models/Customer');

/**
 * authGuard
 *
 * Authentication middleware that extracts the Bearer JWT from the Authorization
 * header, verifies its signature using the pinned HS256 algorithm against
 * JWT_SECRET, and cross-checks the token's subject ID and embedded role against
 * the current Customer record in MongoDB so role changes or deleted accounts
 * immediately invalidate existing tokens.
 *
 * @param   {import('express').Request}      req  - HTTP request carrying Authorization: Bearer <token>.
 * @param   {import('express').Response}     res  - HTTP response used to emit 401 errors on auth failure.
 * @param   {import('express').NextFunction} next - Invoked when token and live role checks succeed.
 * @returns {Promise<void|import('express').Response>}
 * @validates                                     - Bearer header format, HS256 signature, expiry, live DB role match.
 * @edge-cases                                    - Rejects stale tokens whose role no longer matches DB role with 401.
 */
async function authGuard(req, res, next) {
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

    const activeCustomer = await Customer.findById(decodedPayload.id)
      .select('role')
      .lean();

    if (!activeCustomer) {
      return res.status(401).json({
        success: false,
        message: 'Account associated with this token no longer exists.',
      });
    }

    if (activeCustomer.role !== String(decodedPayload.role)) {
      return res.status(401).json({
        success: false,
        message: 'User permissions have changed. Please log in again.',
      });
    }

    req.user = {
      id: String(decodedPayload.id),
      role: activeCustomer.role,
    };

    return next();
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token subject.',
      });
    }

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
