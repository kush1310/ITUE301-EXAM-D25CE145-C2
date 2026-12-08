const jwt = require('jsonwebtoken');
const Customer = require('../models/Customer');

/**
 * verifyJwtToken
 *
 * Pure cryptographic authentication middleware that extracts the Bearer JWT
 * from Authorization, verifies its signature using the pinned HS256 algorithm
 * against JWT_SECRET, and attaches { id, role } to req.user with zero database
 * calls. Returns 401 when the token is missing, malformed, invalid, or expired.
 *
 * @param   {import('express').Request}      req  - HTTP request carrying Authorization: Bearer <token>.
 * @param   {import('express').Response}     res  - HTTP response emitting 401 on JWT verification failure.
 * @param   {import('express').NextFunction} next - Invoked when token signature and claims are valid.
 * @returns {void|import('express').Response}
 * @validates                                     - Bearer header format, HS256 signature, expiry, id/role claims.
 */
function verifyJwtToken(req, res, next) {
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

/**
 * verifyLiveRole
 *
 * Database-backed authorization check that verifies req.user.id still exists
 * in Customer and that its persisted role matches the JWT role claim. Rejects
 * stale tokens after role changes with 401, while forwarding unexpected
 * database errors to next(error) so global errorHandler returns 500.
 *
 * @param   {import('express').Request}      req  - Request populated by verifyJwtToken.
 * @param   {import('express').Response}     res  - Response emitting 401 on missing user or role mismatch.
 * @param   {import('express').NextFunction} next - Invoked on match or forwarded with unexpected DB error.
 * @returns {Promise<void|import('express').Response>}
 */
async function verifyLiveRole(req, res, next) {
  try {
    const activeCustomer = await Customer.findById(req.user.id)
      .select('role')
      .lean();

    if (!activeCustomer) {
      return res.status(401).json({
        success: false,
        message: 'Account associated with this token no longer exists.',
      });
    }

    if (activeCustomer.role !== req.user.role) {
      return res.status(401).json({
        success: false,
        message: 'User permissions have changed. Please log in again.',
      });
    }

    req.user.role = activeCustomer.role;
    return next();
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token subject.',
      });
    }

    return next(error);
  }
}

/**
 * authGuard
 *
 * Composite authentication middleware combining stateless JWT verification and
 * live Customer role verification. Forwards unexpected database failures to the
 * global 500 error handler rather than masking them as 401.
 *
 * @param   {import('express').Request}      req  - Incoming HTTP request.
 * @param   {import('express').Response}     res  - Outgoing HTTP response.
 * @param   {import('express').NextFunction} next - Express continuation callback.
 * @returns {void}
 */
function authGuard(req, res, next) {
  verifyJwtToken(req, res, (jwtErr) => {
    if (jwtErr) {
      return next(jwtErr);
    }
    return verifyLiveRole(req, res, next);
  });
}

authGuard.verifyJwtToken = verifyJwtToken;
authGuard.verifyLiveRole = verifyLiveRole;

module.exports = authGuard;
