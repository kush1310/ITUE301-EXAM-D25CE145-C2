const Customer = require('../models/Customer');
const Hub = require('../models/Hub');
const Parcel = require('../models/Parcel');
const parcelEvents = require('../events/parcelEvents');
const {
  calculateParcelCharge,
  generateTrackingId,
} = require('../utils/chargeCalculator');

const PARCEL_STATUS_FLOW = [
  'booked',
  'in-transit',
  'out-for-delivery',
  'delivered',
];

/**
 * createParcel
 *
 * Books a new parcel for the authenticated customer. Verifies that the origin
 * hub exists and is operational, ignores any client-submitted charge and computes
 * the authoritative fare on the server, generates a unique trackingId, persists
 * the parcel, emits a non-blocking 'parcel-booked' event, and responds with 201
 * immediately without awaiting background SMS notification work.
 *
 * @param   {import('express').Request}      req  - Body validated by validateParcel; req.user populated by authGuard.
 * @param   {import('express').Response}     res  - Returns 201 with newly created parcel or 400 if hub invalid/offline.
 * @param   {import('express').NextFunction} next - Forwards Mongoose ValidationError / CastError to errorHandler.
 * @returns {Promise<import('express').Response|void>}
 */
async function createParcel(req, res, next) {
  try {
    const { originHubId, destinationCity, weightKg, serviceType } = req.body;
    const resolvedServiceType = serviceType || 'standard';

    const originHub = await Hub.findById(originHubId);
    if (!originHub || !originHub.isOperational) {
      return res.status(400).json({
        success: false,
        message: 'Selected origin hub does not exist or is currently not operational.',
      });
    }

    const computedCharge = calculateParcelCharge(weightKg, resolvedServiceType);
    const trackingId = generateTrackingId();

    const savedParcel = await Parcel.create({
      trackingId,
      customerId: req.user.id,
      originHubId: originHub._id,
      destinationCity: destinationCity.trim(),
      weightKg,
      serviceType: resolvedServiceType,
      charge: computedCharge,
      status: 'booked',
    });

    const customer = await Customer.findById(req.user.id).select('email').lean();
    parcelEvents.emit('parcel-booked', {
      trackingId: savedParcel.trackingId,
      destinationCity: savedParcel.destinationCity,
      customerEmail: customer ? customer.email : '',
    });

    return res.status(201).json({
      success: true,
      message: 'Parcel booked successfully.',
      parcel: savedParcel,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * getMyParcels
 *
 * Fetches all parcels belonging to the authenticated customer sorted newest
 * first (createdAt descending) and populates originHubId with hub name and city.
 *
 * @param   {import('express').Request}      req  - Authenticated customer request carrying req.user.id.
 * @param   {import('express').Response}     res  - Returns 200 JSON { success, parcels }.
 * @param   {import('express').NextFunction} next - Forwards database errors to global errorHandler.
 * @returns {Promise<import('express').Response|void>}
 */
async function getMyParcels(req, res, next) {
  try {
    const parcels = await Parcel.find({ customerId: req.user.id })
      .sort({ createdAt: -1 })
      .populate('originHubId', 'name city')
      .lean();

    return res.status(200).json({
      success: true,
      parcels,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * listAllParcels
 *
 * Agent-only read endpoint returning all parcels sorted newest first with
 * populated origin hub and customer metadata so delivery agents can inspect
 * shipments and advance statuses from the Agent Panel.
 *
 * @param   {import('express').Request}      req  - Authenticated agent request.
 * @param   {import('express').Response}     res  - Returns 200 JSON { success, parcels }.
 * @param   {import('express').NextFunction} next - Forwards database errors to global errorHandler.
 * @returns {Promise<import('express').Response|void>}
 */
async function listAllParcels(req, res, next) {
  try {
    const parcels = await Parcel.find()
      .sort({ createdAt: -1 })
      .populate('originHubId', 'name city')
      .populate('customerId', 'name email')
      .lean();

    return res.status(200).json({
      success: true,
      parcels,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * cancelParcel
 *
 * Cancels a parcel owned by the authenticated customer. Enforces strict
 * ownership (403 if caller is not the parcel owner) and lifecycle eligibility
 * (400 if current status is not 'booked').
 *
 * @param   {import('express').Request}      req  - Authenticated request with params.id.
 * @param   {import('express').Response}     res  - Returns 200 with updated parcel, 403/400/404 on rule violation.
 * @param   {import('express').NextFunction} next - Forwards invalid ObjectId CastError (400) to errorHandler.
 * @returns {Promise<import('express').Response|void>}
 */
async function cancelParcel(req, res, next) {
  try {
    const parcel = await Parcel.findById(req.params.id);

    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found.',
      });
    }

    if (parcel.customerId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You do not own this parcel.',
      });
    }

    if (parcel.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel parcel in '${parcel.status}' state. Only 'booked' parcels can be cancelled.`,
      });
    }

    parcel.status = 'cancelled';
    const updatedParcel = await parcel.save();
    await updatedParcel.populate('originHubId', 'name city');

    return res.status(200).json({
      success: true,
      message: 'Parcel cancelled successfully.',
      parcel: updatedParcel,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * updateParcelStatus
 *
 * Advances a parcel's delivery status strictly one step forward along the
 * canonical sequence: booked -> in-transit -> out-for-delivery -> delivered.
 * Rejects backward, skipped, terminal, or unrecognized transitions with 400.
 *
 * @param   {import('express').Request}      req  - Agent-authorized request with params.id and body.status.
 * @param   {import('express').Response}     res  - Returns 200 with updated parcel, 400 on invalid transition, 404 if missing.
 * @param   {import('express').NextFunction} next - Forwards invalid ObjectId CastError (400) to errorHandler.
 * @returns {Promise<import('express').Response|void>}
 */
async function updateParcelStatus(req, res, next) {
  try {
    const { status: requestedStatus } = req.body || {};

    if (!requestedStatus || typeof requestedStatus !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Target status is required in request body.',
      });
    }

    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found.',
      });
    }

    const currentIndex = PARCEL_STATUS_FLOW.indexOf(parcel.status);
    const nextIndex = PARCEL_STATUS_FLOW.indexOf(requestedStatus);

    if (currentIndex === -1 || nextIndex !== currentIndex + 1) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from '${parcel.status}' to '${requestedStatus}'. Allowed sequential flow: ${PARCEL_STATUS_FLOW.join(' -> ')}.`,
      });
    }

    parcel.status = requestedStatus;
    const updatedParcel = await parcel.save();

    return res.status(200).json({
      success: true,
      message: `Parcel status updated to '${updatedParcel.status}'.`,
      parcel: updatedParcel,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createParcel,
  getMyParcels,
  listAllParcels,
  cancelParcel,
  updateParcelStatus,
};
