const mongoose = require('mongoose');

/**
 * DeliveryProofSchema
 *
 * Stores optional Electronic Proof of Delivery (ePOD) metadata captured by
 * delivery agents when completing final-mile handoff, keeping the core Parcel
 * schema cleanly separated.
 */
const deliveryProofSchema = new mongoose.Schema(
  {
    parcelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Parcel',
      required: [true, 'Parcel reference is required'],
      unique: true,
    },
    trackingId: {
      type: String,
      required: [true, 'Tracking ID is required'],
      trim: true,
    },
    agentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Agent reference is required'],
    },
    receiverName: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Receiver name cannot exceed 120 characters'],
    },
    deliveryNotes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [240, 'Delivery notes cannot exceed 240 characters'],
    },
    verifiedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('DeliveryProof', deliveryProofSchema, 'DeliveryProof');
