const mongoose = require('mongoose');

/**
 * ParcelSchema
 *
 * Represents a courier shipment booked by a customer from an operational origin
 * hub. Enforces strict weight bounds, allowed service types, server-computed
 * shipping charges, and lifecycle state values. Includes a compound index on
 * { customerId: 1, createdAt: -1 } to accelerate customer parcel history queries.
 */
const parcelSchema = new mongoose.Schema(
  {
    trackingId: {
      type: String,
      required: [true, 'Tracking ID is required'],
      unique: true,
      trim: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer reference is required'],
    },
    originHubId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hub',
      required: [true, 'Origin hub reference is required'],
    },
    destinationCity: {
      type: String,
      required: [true, 'Destination city is required'],
      trim: true,
      minlength: [2, 'Destination city must be at least 2 characters'],
      maxlength: [100, 'Destination city cannot exceed 100 characters'],
    },
    weightKg: {
      type: Number,
      required: [true, 'Parcel weight is required'],
      min: [0.1, 'Weight must be at least 0.1 kg'],
      max: [30, 'Weight cannot exceed 30 kg'],
    },
    serviceType: {
      type: String,
      enum: {
        values: ['standard', 'express'],
        message: 'Service type must be standard or express',
      },
      default: 'standard',
    },
    charge: {
      type: Number,
      required: [true, 'Computed shipping charge is required'],
      min: [0, 'Charge cannot be negative'],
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
        message: 'Invalid parcel status value',
      },
      default: 'booked',
    },
  },
  {
    timestamps: true,
  }
);

parcelSchema.index({ customerId: 1, createdAt: -1 });

module.exports = mongoose.model('Parcel', parcelSchema, 'Parcel');
