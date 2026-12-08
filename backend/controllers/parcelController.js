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

const MAX_REMARKS_LENGTH = 240;
const MAX_RECEIVER_NAME_LENGTH = 120;
const MAX_DELIVERY_NOTES_LENGTH = 240;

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
 * validateStatusOptionalFields
 *
 * Validates optional remarks, receiverName, and deliveryNotes fields before
 * any Parcel database mutation runs so invalid ePOD payloads return 400
 * without partially updating parcel status.
 *
 * @param   {Object} params               - Optional status update fields.
 * @param   {*}      params.remarks       - Optional scan remark string (<= 240 chars).
 * @param   {*}      params.receiverName  - Optional ePOD receiver name (<= 120 chars).
 * @param   {*}      params.deliveryNotes - Optional ePOD delivery notes (<= 240 chars).
 * @returns {string[]}                    - Array of validation error messages (empty when valid).
 */
function validateStatusOptionalFields({ remarks, receiverName, deliveryNotes }) {
  const errors = [];

  if (remarks !== undefined) {
    if (typeof remarks !== 'string') {
      errors.push('remarks must be a string.');
    } else if (remarks.trim().length > MAX_REMARKS_LENGTH) {
      errors.push(`Remarks cannot exceed ${MAX_REMARKS_LENGTH} characters.`);
    }
  }

  if (receiverName !== undefined) {
    if (typeof receiverName !== 'string') {
      errors.push('receiverName must be a string.');
    } else if (receiverName.trim().length > MAX_RECEIVER_NAME_LENGTH) {
      errors.push(`Receiver name cannot exceed ${MAX_RECEIVER_NAME_LENGTH} characters.`);
    }
  }

  if (deliveryNotes !== undefined) {
    if (typeof deliveryNotes !== 'string') {
      errors.push('deliveryNotes must be a string.');
    } else if (deliveryNotes.trim().length > MAX_DELIVERY_NOTES_LENGTH) {
      errors.push(`Delivery notes cannot exceed ${MAX_DELIVERY_NOTES_LENGTH} characters.`);
    }
  }

  return errors;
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
 * Public tracking endpoint allowing recipients or senders to inspect strictly
 * non-PII shipment milestones (status, hub city/facility, timestamps) by
 * trackingId. Sensitive ePOD details (receiverName, deliveryNotes) and
 * agent scan remarks are excluded and protected behind GET /parcels/:id/proof.
 *
 * @param   {import('express').Request}      req  - Public GET request with params.trackingId.
 * @param   {import('express').Response}     res  - Returns 200 sanitized shipment + public timeline or 404 if unknown.
 * @param   {import('express').NextFunction} next - Forwards database errors to global errorHandler.
 * @returns {Promise<import('express').Response|void>}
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

    const rawTimeline = await TrackingEvent.find({ parcelId: parcel._id })
      .sort({ createdAt: 1 })
      .select('status location createdAt')
      .lean();

    const publicTimeline =
      rawTimeline.length > 0
        ? rawTimeline.map((event) => ({
            status: event.status,
            location: event.location,
            createdAt: event.createdAt,
          }))
        : [
            {
              status: parcel.status,
              location: parcel.originHubId
                ? `${parcel.originHubId.name}, ${parcel.originHubId.city}`
                : 'Origin Hub',
              createdAt: parcel.updatedAt || parcel.createdAt,
            },
          ];

    const hasDeliveryProof = Boolean(
      await DeliveryProof.exists({ parcelId: parcel._id })
    );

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
        hasDeliveryProof,
        timeline: publicTimeline,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * getParcelProof
 *
 * Authenticated endpoint returning full ePOD proof (receiverName, deliveryNotes,
 * verifiedAt) and full scan remarks for a parcel identified by :id (or trackingId
 * via /by-tracking/:trackingId). Restricted strictly to the owning customer,
 * an agent, or an admin; returns 403 to any other authenticated user.
 *
 * @param   {import('express').Request}      req  - Authenticated request with params.id.
 * @param   {import('express').Response}     res  - Returns 200 with deliveryProof and detailed timeline.
 * @param   {import('express').NextFunction} next - Forwards CastError (400) to errorHandler.
 * @returns {Promise<import('express').Response|void>}
 */
async function getParcelProof(req, res, next) {
  try {
    const parcel = await Parcel.findById(req.params.id).select('customerId trackingId status').lean();
    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found.',
      });
    }

    const isOwner = parcel.customerId.toString() === req.user.id;
    const isPrivileged = req.user.role === 'agent' || req.user.role === 'admin';
    if (!isOwner && !isPrivileged) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You are not authorized to view delivery proof for this parcel.',
      });
    }

    const [deliveryProof, detailedTimeline] = await Promise.all([
      DeliveryProof.findOne({ parcelId: parcel._id })
        .select('receiverName deliveryNotes verifiedAt')
        .lean(),
      TrackingEvent.find({ parcelId: parcel._id })
        .sort({ createdAt: 1 })
        .select('status location remarks updatedByRole createdAt')
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      trackingId: parcel.trackingId,
      status: parcel.status,
      deliveryProof: deliveryProof || null,
      timeline: detailedTimeline,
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
 * delivered. Validates all optional remarks and ePOD fields BEFORE performing
 * any database update and compensates with a status rollback if proof saving
 * ever fails unexpectedly, keeping parcel status and delivery proof consistent.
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

    const optionalErrors = validateStatusOptionalFields({
      remarks,
      receiverName,
      deliveryNotes,
    });
    if (optionalErrors.length > 0) {
      return res.status(400).json({
        success: false,
        message: optionalErrors.join(' '),
        errors: optionalErrors,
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

    const trimmedReceiver = typeof receiverName === 'string' ? receiverName.trim() : '';
    const trimmedNotes = typeof deliveryNotes === 'string' ? deliveryNotes.trim() : '';
    const hasEpodPayload =
      requestedStatus === 'delivered' && (Boolean(trimmedReceiver) || Boolean(trimmedNotes));

    if (hasEpodPayload) {
      const proofCandidate = new DeliveryProof({
        parcelId: req.params.id,
        trackingId: 'PENDING_VALIDATION',
        agentId: req.user.id,
        receiverName: trimmedReceiver,
        deliveryNotes: trimmedNotes,
      });
      const proofValidationError = proofCandidate.validateSync();
      if (proofValidationError) {
        return next(proofValidationError);
      }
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

    if (!updatedParcel) {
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
    }

    let savedProof = null;
    if (hasEpodPayload) {
      try {
        savedProof = await DeliveryProof.findOneAndUpdate(
          { parcelId: updatedParcel._id },
          {
            $set: {
              trackingId: updatedParcel.trackingId,
              agentId: req.user.id,
              receiverName: trimmedReceiver,
              deliveryNotes: trimmedNotes,
              verifiedAt: new Date(),
            },
          },
          { upsert: true, new: true, runValidators: true }
        ).lean();
      } catch (proofSaveError) {
        await Parcel.findOneAndUpdate(
          { _id: updatedParcel._id, status: requestedStatus },
          { $set: { status: expectedCurrentStatus } }
        );
        return next(proofSaveError);
      }
    }

    let locationLabel = updatedParcel.destinationCity;
    if (requestedStatus === 'in-transit' && updatedParcel.originHubId) {
      locationLabel = `In Transit from ${updatedParcel.originHubId.city} toward ${updatedParcel.destinationCity}`;
    } else if (requestedStatus === 'out-for-delivery') {
      locationLabel = `${updatedParcel.destinationCity} Delivery Hub`;
    } else if (requestedStatus === 'delivered') {
      locationLabel = `${updatedParcel.destinationCity} (Recipient Doorstep)`;
    }

    const sanitizedRemark =
      typeof remarks === 'string' && remarks.trim()
        ? remarks.trim()
        : `Status advanced to ${requestedStatus}`;

    await recordTrackingEvent({
      parcelId: updatedParcel._id,
      trackingId: updatedParcel.trackingId,
      status: requestedStatus,
      location: locationLabel,
      remarks: sanitizedRemark,
      updatedByRole: 'agent',
    });

    return res.status(200).json({
      success: true,
      message: `Parcel status updated to '${updatedParcel.status}'.`,
      parcel: updatedParcel,
      deliveryProof: savedProof,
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
  getParcelProof,
  cancelParcel,
  updateParcelStatus,
};
