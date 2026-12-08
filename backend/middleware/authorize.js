/**
 * authorize
 *
 * Role-based access control middleware factory. Produces an Express middleware
 * that verifies req.user.role against the allowed role list and responds with
 * HTTP 403 Forbidden if the authenticated caller lacks the required privilege.
 *
 * @param   {...string} allowedRoles              - Permitted user roles (e.g., 'customer', 'agent', 'admin').
 * @returns {import('express').RequestHandler}    - Middleware checking req.user.role membership.
 * @validates                                     - Presence of req.user and membership in allowedRoles.
 * @edge-cases                                    - Returns 401 if authGuard did not populate req.user; 403 otherwise.
 */
function authorize(...allowedRoles) {
  return function roleAuthorizationMiddleware(req, res, next) {
    if (!req.user || !req.user.role) {
      return res.status(401).json({
        success: false,
        message: 'Authentication context is missing for role verification.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }

    return next();
  };
}

module.exports = authorize;
