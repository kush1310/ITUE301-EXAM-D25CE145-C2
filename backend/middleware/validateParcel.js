const ALLOWED_SERVICE_TYPES = ['standard', 'express'];

/**
 * validateParcel
 *
 * Pre-database input validation middleware for POST /api/v1/parcels. Verifies
 * that destinationCity is a non-empty string, weightKg is a valid finite number,
 * and serviceType (when provided, or required) belongs to the permitted enum.
 * Rejects malformed payloads with HTTP 400 before executing any MongoDB queries.
 *
 * @param   {import('express').Request}      req  - Request containing { originHubId, destinationCity, weightKg, serviceType }.
 * @param   {import('express').Response}     res  - Response object used to emit 400 validation errors.
 * @param   {import('express').NextFunction} next - Invoked when all pre-DB structural checks pass.
 * @returns {void|import('express').Response}     - Calls next() or returns 400 JSON error.
 * @validates                                     - originHubId presence, destinationCity non-empty string, weightKg finite number, serviceType allowlist.
 * @edge-cases                                    - Guards against null/undefined body, whitespace-only strings, NaN, and Infinity.
 */
function validateParcel(req, res, next) {
  const payload = req.body;

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return res.status(400).json({
      success: false,
      message: 'Request body must be a valid JSON object.',
    });
  }

  const { originHubId, destinationCity, weightKg, serviceType } = payload;
  const validationErrors = [];

  if (!originHubId || typeof originHubId !== 'string' || !originHubId.trim()) {
    validationErrors.push('originHubId is required and must be a non-empty string.');
  }

  if (typeof destinationCity !== 'string' || !destinationCity.trim()) {
    validationErrors.push('destinationCity is required and must be a non-empty string.');
  }

  if (typeof weightKg !== 'number' || Number.isNaN(weightKg) || !Number.isFinite(weightKg)) {
    validationErrors.push('weightKg must be a valid finite number.');
  }

  if (serviceType !== undefined && !ALLOWED_SERVICE_TYPES.includes(serviceType)) {
    validationErrors.push("serviceType must be either 'standard' or 'express'.");
  }

  if (validationErrors.length > 0) {
    return res.status(400).json({
      success: false,
      message: validationErrors.join(' '),
      errors: validationErrors,
    });
  }

  return next();
}

module.exports = validateParcel;
