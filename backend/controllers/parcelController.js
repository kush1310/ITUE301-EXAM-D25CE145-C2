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
 * Atomically cancels a parcel owned by the authenticated customer using
 * findOneAndUpdate conditioned on ownership and status === 'booked' so
 * concurrent cancellation or status-update requests cannot overwrite each other.
 * Disambiguates 404 (not found), 403 (not owner), and 400 (non-booked state)
 * when the conditional update matches zero documents.
 *
 * @param   {import('express').Request}      req  - Authenticated request with params.id.
 * @param   {import('express').Response}     res  - Returns 200 with updated parcel, 403/400/404 on rule violation.
 * @param   {import('express').NextFunction} next - Forwards invalid ObjectId CastError (400) to errorHandler.
 * @returns {Promise<import('express').Response|void>}
 */
async function cancelParcel(req, res, next) {
  try {
    const updatedParcel = await Parcel.findOneAndUpdate(
      {
        _id: req.params.id,
        customerId: req.user.id,
        status: 'booked',
      },
      { $set: { status: 'cancelled' } },
      { new: true }
    ).populate('originHubId', 'name city');

    if (updatedParcel) {
      return res.status(200).json({
        success: true,
        message: 'Parcel cancelled successfully.',
        parcel: updatedParcel,
      });
    }

    const existingParcel = await Parcel.findById(req.params.id).select('customerId status').lean();
    if (!existingParcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found.',
      });
    }

    if (existingParcel.customerId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You do not own this parcel.',
      });
    }

    return res.status(400).json({
      success: false,
      message: `Cannot cancel parcel in '${existingParcel.status}' state. Only 'booked' parcels can be cancelled.`,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * updateParcelStatus
 *
 * Atomically advances a parcel's delivery status strictly one step forward
 * along the canonical sequence: booked -> in-transit -> out-for-delivery ->
 * delivered. Conditions findOneAndUpdate on the exact expected predecessor
 * status so simultaneous agent updates cannot skip steps or overwrite each other.
 *
 * @param   {import('express').Request}      req  - Agent-authorized request with params.id and body.status.
 * @param   {import('express').Response}     res  - Returns 200 with updated parcel, 400 on invalid/concurrent transition, 404 if missing.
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

    const nextIndex = PARCEL_STATUS_FLOW.indexOf(requestedStatus);
    if (nextIndex <= 0) {
      const exists = await Parcel.findById(req.params.id).select('status').lean();
      if (!exists) {
        return res.status(404).json({
          success: false,
          message: 'Parcel not found.',
        });
      }
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from '${exists.status}' to '${requestedStatus}'. Allowed sequential flow: ${PARCEL_STATUS_FLOW.join(' -> ')}.`,
      });
    }

    const expectedCurrentStatus = PARCEL_STATUS_FLOW[nextIndex - 1];
    const updatedParcel = await Parcel.findOneAndUpdate(
      {
        _id: req.params.id,
        status: expectedCurrentStatus,
      },
      { $set: { status: requestedStatus } },
      { new: true }
    );

    if (updatedParcel) {
      return res.status(200).json({
        success: true,
        message: `Parcel status updated to '${updatedParcel.status}'.`,
        parcel: updatedParcel,
      });
    }

    const existingParcel = await Parcel.findById(req.params.id).select('status').lean();
    if (!existingParcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found.',
      });
    }

    return res.status(400).json({
      success: false,
      message: `Invalid status transition from '${existingParcel.status}' to '${requestedStatus}'. Allowed sequential flow: ${PARCEL_STATUS_FLOW.join(' -> ')}.`,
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
