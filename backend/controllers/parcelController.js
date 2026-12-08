const Customer = require('../models/Customer');
const Hub = require('../models/Hub');
const Parcel = require('../models/Parcel');
const TrackingEvent = require('../models/TrackingEvent');
const DeliveryProof = require('../models/DeliveryProof');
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
 * recordTrackingEvent
 *
 * Appends a milestone entry to the TrackingEvent audit collection whenever a
 * parcel is created, cancelled, or advanced by an agent. Wraps persistence so
 * auxiliary audit logging errors are logged without failing primary mutations.
 *
 * @param   {Object} params               - Milestone payload.
 * @param   {string} params.parcelId      - Parcel ObjectId.
 * @param   {string} params.trackingId    - Parcel tracking code.
 * @param   {string} params.status        - Lifecycle status at milestone.
 * @param   {string} params.location      - Hub or city location string.
 * @param   {string} [params.remarks='']  - Optional operational note.
 * @param   {string} params.updatedByRole - Actor role ('customer'|'agent'|'admin'|'system').
 * @returns {Promise<void>}
 */
async function recordTrackingEvent({
  parcelId,
  trackingId,
  status,
  location,
  remarks = '',
  updatedByRole = 'system',
}) {
  try {
    await TrackingEvent.create({
      parcelId,
      trackingId,
      status,
      location,
      remarks: typeof remarks === 'string' ? remarks.trim() : '',
      updatedByRole,
    });
  } catch (error) {
    console.error(`[TRACKING] Failed to record milestone for ${trackingId}: ${error.message}`);
  }
}

/**
 * createParcel
 *
 * Books a new parcel for the authenticated customer. Verifies that the origin
 * hub exists and is operational, ignores any client-submitted charge and computes
 * the authoritative fare on the server, generates a unique trackingId, persists
 * the parcel, records the initial 'booked' TrackingEvent, emits a non-blocking
 * 'parcel-booked' event, and responds with 201 immediately.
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

    await recordTrackingEvent({
      parcelId: savedParcel._id,
      trackingId: savedParcel.trackingId,
      status: 'booked',
      location: `${originHub.name}, ${originHub.city}`,
      remarks: `Parcel booked (${resolvedServiceType} service) bound for ${savedParcel.destinationCity}.`,
      updatedByRole: 'customer',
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
 * populated origin hub, customer metadata, and any recorded ePOD proof summary.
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

    const parcelIds = parcels.map((parcel) => parcel._id);
    const proofs = await DeliveryProof.find({ parcelId: { $in: parcelIds } })
      .select('parcelId receiverName deliveryNotes verifiedAt')
      .lean();

    const proofByParcelId = new Map(
      proofs.map((proof) => [proof.parcelId.toString(), proof])
    );

    const enrichedParcels = parcels.map((parcel) => ({
      ...parcel,
      deliveryProof: proofByParcelId.get(parcel._id.toString()) || null,
    }));

    return res.status(200).json({
      success: true,
      parcels: enrichedParcels,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * trackParcelByTrackingId
 *
 * Public tracking endpoint allowing recipients or senders to inspect shipment
 * status and milestone timeline by trackingId without exposing customer PII.
 *
 * @param   {import('express').Request}      req  - Public GET request with params.trackingId.
 * @param   {import('express').Response}     res  - Returns 200 sanitized shipment + timeline or 404 if unknown.
 * @param   {import('express').NextFunction} next - Forwards database errors to global errorHandler.
 * @returns {Promise<import('express').Response|void>}
 * @edge-cases                                    - Synthesizes initial booked event for legacy parcels without events.
 */
async function trackParcelByTrackingId(req, res, next) {
  try {
    const rawTrackingId = req.params.trackingId;
    if (!rawTrackingId || typeof rawTrackingId !== 'string' || !rawTrackingId.trim()) {
      return res.status(400).json({
        success: false,
        message: 'A valid trackingId parameter is required.',
      });
    }

    const parcel = await Parcel.findOne({ trackingId: rawTrackingId.trim() })
      .populate('originHubId', 'name city')
      .lean();

    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: `No parcel found with tracking ID '${rawTrackingId.trim()}'.`,
      });
    }

    let timeline = await TrackingEvent.find({ parcelId: parcel._id })
      .sort({ createdAt: 1 })
      .select('status location remarks updatedByRole createdAt')
      .lean();

    if (timeline.length === 0) {
      timeline = [
        {
          status: parcel.status,
          location: parcel.originHubId
            ? `${parcel.originHubId.name}, ${parcel.originHubId.city}`
            : 'Origin Hub',
          remarks: `Current shipment status: ${parcel.status}`,
          updatedByRole: 'system',
          createdAt: parcel.updatedAt || parcel.createdAt,
        },
      ];
    }

    const deliveryProof = await DeliveryProof.findOne({ parcelId: parcel._id })
      .select('receiverName deliveryNotes verifiedAt')
      .lean();

    return res.status(200).json({
      success: true,
      shipment: {
        trackingId: parcel.trackingId,
        status: parcel.status,
        serviceType: parcel.serviceType,
        weightKg: parcel.weightKg,
        destinationCity: parcel.destinationCity,
        originHub: parcel.originHubId
          ? { name: parcel.originHubId.name, city: parcel.originHubId.city }
          : null,
        createdAt: parcel.createdAt,
        updatedAt: parcel.updatedAt,
        deliveryProof: deliveryProof || null,
        timeline,
      },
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
 * Appends a 'cancelled' milestone to TrackingEvent on success.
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
      await recordTrackingEvent({
        parcelId: updatedParcel._id,
        trackingId: updatedParcel.trackingId,
        status: 'cancelled',
        location: updatedParcel.originHubId
          ? `${updatedParcel.originHubId.name}, ${updatedParcel.originHubId.city}`
          : 'Origin Hub',
        remarks: 'Booking cancelled by customer prior to dispatch.',
        updatedByRole: 'customer',
      });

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
 * delivered. Supports optional remarks, receiverName, and deliveryNotes fields
 * (while keeping plain { status } payloads 100% valid), recording both a
 * TrackingEvent milestone and optional DeliveryProof on final delivery.
 *
 * @param   {import('express').Request}      req  - Agent-authorized request with params.id and body.status.
 * @param   {import('express').Response}     res  - Returns 200 with updated parcel, 400 on invalid/concurrent transition, 404 if missing.
 * @param   {import('express').NextFunction} next - Forwards invalid ObjectId CastError (400) to errorHandler.
 * @returns {Promise<import('express').Response|void>}
 */
async function updateParcelStatus(req, res, next) {
  try {
    const {
      status: requestedStatus,
      remarks,
      receiverName,
      deliveryNotes,
    } = req.body || {};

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
    ).populate('originHubId', 'name city');

    if (updatedParcel) {
      let locationLabel = updatedParcel.destinationCity;
      if (requestedStatus === 'in-transit' && updatedParcel.originHubId) {
        locationLabel = `In Transit from ${updatedParcel.originHubId.city} toward ${updatedParcel.destinationCity}`;
      } else if (requestedStatus === 'out-for-delivery') {
        locationLabel = `${updatedParcel.destinationCity} Delivery Hub`;
      } else if (requestedStatus === 'delivered') {
        locationLabel = `${updatedParcel.destinationCity} (Recipient Doorstep)`;
      }

      const defaultRemark =
        requestedStatus === 'delivered' && receiverName
          ? `Delivered to ${String(receiverName).trim()}`
          : `Status advanced to ${requestedStatus}`;

      await recordTrackingEvent({
        parcelId: updatedParcel._id,
        trackingId: updatedParcel.trackingId,
        status: requestedStatus,
        location: locationLabel,
        remarks:
          typeof remarks === 'string' && remarks.trim()
            ? remarks.trim()
            : typeof deliveryNotes === 'string' && deliveryNotes.trim()
              ? deliveryNotes.trim()
              : defaultRemark,
        updatedByRole: 'agent',
      });

      let savedProof = null;
      if (
        requestedStatus === 'delivered' &&
        ((typeof receiverName === 'string' && receiverName.trim()) ||
          (typeof deliveryNotes === 'string' && deliveryNotes.trim()))
      ) {
        savedProof = await DeliveryProof.findOneAndUpdate(
          { parcelId: updatedParcel._id },
          {
            $set: {
              trackingId: updatedParcel.trackingId,
              agentId: req.user.id,
              receiverName: typeof receiverName === 'string' ? receiverName.trim() : '',
              deliveryNotes: typeof deliveryNotes === 'string' ? deliveryNotes.trim() : '',
              verifiedAt: new Date(),
            },
          },
          { upsert: true, new: true, runValidators: true }
        ).lean();
      }

      return res.status(200).json({
        success: true,
        message: `Parcel status updated to '${updatedParcel.status}'.`,
        parcel: updatedParcel,
        deliveryProof: savedProof,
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
  trackParcelByTrackingId,
  cancelParcel,
  updateParcelStatus,
};
