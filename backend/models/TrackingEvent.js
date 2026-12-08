const mongoose = require('mongoose');

/**
 * TrackingEventSchema
 *
 * Append-only audit trail recording every parcel status transition along
 * with the originating facility/location, optional dispatch remarks, and
 * actor role so customers and public tracking portals can render a full
 * milestone timeline without altering the Parcel schema.
 */
const trackingEventSchema = new mongoose.Schema(
  {
    parcelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Parcel',
      required: [true, 'Parcel reference is required'],
    },
    trackingId: {
      type: String,
      required: [true, 'Tracking ID is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: {
        values: [
          'booked',
          'in-transit',
          'out-for-delivery',
          'delivered',
          'cancelled',
        ],
        message: 'Invalid tracking event status',
      },
      required: [true, 'Event status is required'],
    },
    location: {
      type: String,
      required: [true, 'Event location is required'],
      trim: true,
      maxlength: [160, 'Location description cannot exceed 160 characters'],
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
      maxlength: [240, 'Remarks cannot exceed 240 characters'],
    },
    updatedByRole: {
      type: String,
      enum: ['customer', 'agent', 'admin', 'system'],
      default: 'system',
    },
  },
  {
    timestamps: true,
  }
);

trackingEventSchema.index({ trackingId: 1, createdAt: 1 });
trackingEventSchema.index({ parcelId: 1, createdAt: 1 });

module.exports = mongoose.model('TrackingEvent', trackingEventSchema, 'TrackingEvent');
