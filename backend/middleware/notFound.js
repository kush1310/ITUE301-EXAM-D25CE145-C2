/**
 * notFoundHandler
 *
 * Terminal fallback middleware registered after all API routers to capture any
 * request targeting an undefined route and return a structured 404 JSON payload
 * without exposing stack traces or framework banners.
 *
 * @param   {import('express').Request}  req - Unmatched incoming HTTP request.
 * @param   {import('express').Response} res - HTTP response emitting status 404.
 * @returns {import('express').Response}     - Structured JSON { success: false, message }.
 */
function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

module.exports = notFoundHandler;
