/**
 * errorHandler
 *
 * Global Express error-handling middleware registered last in the pipeline.
 * Translates Mongoose schema ValidationError, MongoDB duplicate-key errors
 * (code 11000), invalid ObjectId CastErrors, and malformed JSON syntax errors
 * into clean, client-safe HTTP JSON responses with zero stack trace leakage.
 *
 * @param   {Error & { statusCode?: number, code?: number, keyValue?: Object, errors?: Object }} err  - Thrown or forwarded error instance.
 * @param   {import('express').Request}      req  - Incoming HTTP request.
 * @param   {import('express').Response}     res  - Outgoing HTTP response.
 * @param   {import('express').NextFunction} next - Unused Express error signature parameter.
 * @returns {import('express').Response}          - Structured JSON { success: false, message, errors? }.
 * @edge-cases                                    - Handles SyntaxError from malformed JSON body and MongoServerError code 11000.
 */
function errorHandler(err, req, res, next) {
  if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON payload in request body.',
    });
  }

  if (err.name === 'ValidationError' && err.errors) {
    const messages = Object.values(err.errors).map((fieldError) => fieldError.message);
    return res.status(400).json({
      success: false,
      message: messages.join('; '),
      errors: messages,
    });
  }

  if (err.code === 11000) {
    const duplicateFields = err.keyValue ? Object.keys(err.keyValue).join(', ') : 'field';
    return res.status(409).json({
      success: false,
      message: `Duplicate value detected for ${duplicateFields}. Resource already exists.`,
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid identifier format provided for ${err.path || 'resource'}.`,
    });
  }

  if (err.statusCode && err.statusCode >= 400 && err.statusCode < 500) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
  }

  console.error(`[ERROR] ${req.method} ${req.originalUrl} -> ${err.message}`);
  return res.status(500).json({
    success: false,
    message: 'An unexpected internal server error occurred.',
  });
}

module.exports = errorHandler;
