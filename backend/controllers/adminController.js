const Customer = require('../models/Customer');
const Hub = require('../models/Hub');
const Parcel = require('../models/Parcel');
const { appCache, HUBS_CACHE_KEY } = require('../utils/cache');

const ALLOWED_ROLES = ['customer', 'agent', 'admin'];

/**
 * getAdminStats
 *
 * Aggregates platform-wide courier operations metrics including total parcel
 * counts by lifecycle status, total booked/delivered revenue, operational vs
 * offline hub counts, and user counts by role.
 *
 * @param   {import('express').Request}      req  - Admin-authorized GET request.
 * @param   {import('express').Response}     res  - Returns 200 JSON { success, stats }.
 * @param   {import('express').NextFunction} next - Forwards database errors to global errorHandler.
 * @returns {Promise<import('express').Response|void>}
 */
async function getAdminStats(req, res, next) {
  try {
    const [
      totalParcels,
      statusGroups,
      revenueAggregation,
      totalHubs,
      operationalHubs,
      userGroups,
    ] = await Promise.all([
      Parcel.countDocuments(),
      Parcel.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Parcel.aggregate([
        { $match: { status: { $ne: 'cancelled' } } },
        { $group: { _id: null, totalRevenue: { $sum: '$charge' } } },
      ]),
      Hub.countDocuments(),
      Hub.countDocuments({ isOperational: true }),
      Customer.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    ]);

    const statusBreakdown = {
      booked: 0,
      'in-transit': 0,
      'out-for-delivery': 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const entry of statusGroups) {
      if (entry._id in statusBreakdown) {
        statusBreakdown[entry._id] = entry.count;
      }
    }

    const roleBreakdown = { customer: 0, agent: 0, admin: 0 };
    for (const entry of userGroups) {
      if (entry._id in roleBreakdown) {
        roleBreakdown[entry._id] = entry.count;
      }
    }

    const totalRevenue =
      revenueAggregation.length > 0 ? revenueAggregation[0].totalRevenue : 0;

    return res.status(200).json({
      success: true,
      stats: {
        totalParcels,
        totalRevenue,
        statusBreakdown,
        hubs: {
          total: totalHubs,
          operational: operationalHubs,
          offline: totalHubs - operationalHubs,
        },
        users: roleBreakdown,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * createHub
 *
 * Allows administrators to onboard a new dispatch hub into the Hub collection
 * and invalidates the 'hubs:all' cache entry so GET /api/v1/hubs reflects the
 * newly added facility immediately.
 *
 * @param   {import('express').Request}      req  - Body: { name, city, pincode, isOperational? }.
 * @param   {import('express').Response}     res  - Returns 201 with created hub document.
 * @param   {import('express').NextFunction} next - Forwards Mongoose ValidationError (400) to errorHandler.
 * @returns {Promise<import('express').Response|void>}
 */
async function createHub(req, res, next) {
  try {
    const { name, city, pincode, isOperational } = req.body || {};

    const createdHub = await Hub.create({
      name,
      city,
      pincode,
      isOperational: typeof isOperational === 'boolean' ? isOperational : true,
    });

    appCache.del(HUBS_CACHE_KEY);

    return res.status(201).json({
      success: true,
      message: 'Dispatch hub created successfully.',
      hub: createdHub,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * listUsers
 *
 * Returns registered users sorted newest first with passwords strictly excluded.
 *
 * @param   {import('express').Request}      req  - Admin-authorized GET request.
 * @param   {import('express').Response}     res  - Returns 200 JSON { success, users }.
 * @param   {import('express').NextFunction} next - Forwards database errors to global errorHandler.
 * @returns {Promise<import('express').Response|void>}
 */
async function listUsers(req, res, next) {
  try {
    const users = await Customer.find()
      .sort({ createdAt: -1 })
      .select('name email phone role createdAt')
      .lean();

    return res.status(200).json({
      success: true,
      users,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * updateUserRole
 *
 * Updates a user's RBAC role ('customer' | 'agent' | 'admin') from the Admin
 * Control Tower while preventing admins from demoting their own active session.
 *
 * @param   {import('express').Request}      req  - Admin-authorized PATCH with params.id and body.role.
 * @param   {import('express').Response}     res  - Returns 200 with updated user profile, 400/404 on invalid input.
 * @param   {import('express').NextFunction} next - Forwards CastError (400) to errorHandler.
 * @returns {Promise<import('express').Response|void>}
 */
async function updateUserRole(req, res, next) {
  try {
    const { role: nextRole } = req.body || {};

    if (!nextRole || !ALLOWED_ROLES.includes(nextRole)) {
      return res.status(400).json({
        success: false,
        message: `Role must be one of: ${ALLOWED_ROLES.join(', ')}.`,
      });
    }

    if (req.params.id === req.user.id && nextRole !== 'admin') {
      return res.status(400).json({
        success: false,
        message: 'Administrators cannot revoke their own admin role.',
      });
    }

    const updatedUser = await Customer.findByIdAndUpdate(
      req.params.id,
      { $set: { role: nextRole } },
      { new: true, runValidators: true }
    ).select('name email phone role createdAt');

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: `User role updated to '${updatedUser.role}'.`,
      user: updatedUser,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getAdminStats,
  createHub,
  listUsers,
  updateUserRole,
};
