/**
 * requestLogger
 *
 * Global Express middleware that measures total request processing duration
 * using monotonic high-resolution timers and writes an access log line once the
 * HTTP response finishes so the final status code is captured accurately.
 *
 * @param   {import('express').Request}      req  - Incoming Express HTTP request.
 * @param   {import('express').Response}     res  - Outgoing Express HTTP response.
 * @param   {import('express').NextFunction} next - Express callback to continue pipeline.
 * @returns {void}                                - Logs [METHOD] [PATH] [STATUS] [RESPONSE-TIME ms].
 * @edge-cases                                    - Handles aborted or error responses via 'finish' event.
 */
function requestLogger(req, res, next) {
  const startTimeNs = process.hrtime.bigint();

  res.on('finish', () => {
    const elapsedNs = process.hrtime.bigint() - startTimeNs;
    const responseTimeMs = (Number(elapsedNs) / 1_000_000).toFixed(2);
    console.log(`[${req.method}] [${req.originalUrl}] [${res.statusCode}] [${responseTimeMs} ms]`);
  });

  next();
}

module.exports = requestLogger;
