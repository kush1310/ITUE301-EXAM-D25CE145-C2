const Hub = require('../models/Hub');
const { appCache, HUBS_CACHE_KEY } = require('../utils/cache');

/**
 * listHubs
 *
 * Retrieves all SwiftParcel dispatch hubs sorted alphabetically by name.
 * Uses node-cache with a 60-second TTL under key 'hubs:all' and sets the
 * X-Cache response header to 'HIT' when served from memory or 'MISS' when
 * queried from MongoDB.
 *
 * @param   {import('express').Request}      req  - Public GET request for hub list.
 * @param   {import('express').Response}     res  - Returns 200 JSON { success, hubs } with X-Cache header.
 * @param   {import('express').NextFunction} next - Forwards database errors to global errorHandler.
 * @returns {Promise<import('express').Response|void>}
 */
async function listHubs(req, res, next) {
  try {
    const cachedHubs = appCache.get(HUBS_CACHE_KEY);

    if (cachedHubs !== undefined) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({
        success: true,
        hubs: cachedHubs,
      });
    }

    const hubsFromDatabase = await Hub.find().sort({ name: 1 }).lean();
    appCache.set(HUBS_CACHE_KEY, hubsFromDatabase);
    res.set('X-Cache', 'MISS');

    return res.status(200).json({
      success: true,
      hubs: hubsFromDatabase,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * toggleHubOperational
 *
 * Toggles (or explicitly sets, if a boolean is provided) the isOperational flag
 * on a hub identified by :id, persists the change to MongoDB, and invalidates
 * the 'hubs:all' cache entry so subsequent reads reflect fresh hub state.
 *
 * @param   {import('express').Request}      req  - Agent-authorized request with params.id and optional body.isOperational.
 * @param   {import('express').Response}     res  - Returns 200 with updated hub or 404 if not found.
 * @param   {import('express').NextFunction} next - Forwards invalid ObjectId CastError (400) to errorHandler.
 * @returns {Promise<import('express').Response|void>}
 * @edge-cases                                    - Returns 404 when hub ID is valid ObjectId but missing in collection.
 */
async function toggleHubOperational(req, res, next) {
  try {
    const hub = await Hub.findById(req.params.id);

    if (!hub) {
      return res.status(404).json({
        success: false,
        message: 'Hub not found.',
      });
    }

    const explicitFlag = req.body && req.body.isOperational;
    hub.isOperational =
      typeof explicitFlag === 'boolean' ? explicitFlag : !hub.isOperational;

    const updatedHub = await hub.save();
    appCache.del(HUBS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      message: `Hub operational status updated to ${updatedHub.isOperational}.`,
      hub: updatedHub,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listHubs,
  toggleHubOperational,
};
