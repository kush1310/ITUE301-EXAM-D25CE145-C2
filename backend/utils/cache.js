const NodeCache = require('node-cache');

const HUBS_CACHE_KEY = 'hubs:all';
const CACHE_TTL_SECONDS = 60;

/**
 * appCache
 *
 * Shared in-memory NodeCache instance configured with a 60-second time-to-live
 * (TTL) for frequently accessed read endpoints such as GET /api/v1/hubs.
 */
const appCache = new NodeCache({
  stdTTL: CACHE_TTL_SECONDS,
  checkperiod: 120,
});

module.exports = {
  appCache,
  HUBS_CACHE_KEY,
  CACHE_TTL_SECONDS,
};
