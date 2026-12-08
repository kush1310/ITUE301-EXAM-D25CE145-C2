const mongoose = require('mongoose');

/**
 * HubSchema
 *
 * Defines regional courier dispatch hubs with 6-digit Indian postal pincode
 * validation and an operational status flag used during parcel booking and
 * agent maintenance toggles.
 */
const hubSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Hub name is required'],
      trim: true,
      minlength: [2, 'Hub name must be at least 2 characters'],
      maxlength: [120, 'Hub name cannot exceed 120 characters'],
    },
    city: {
      type: String,
      required: [true, 'Hub city is required'],
      trim: true,
      minlength: [2, 'City name must be at least 2 characters'],
      maxlength: [80, 'City name cannot exceed 80 characters'],
    },
    pincode: {
      type: String,
      required: [true, 'Hub pincode is required'],
      trim: true,
      match: [/^[0-9]{6}$/, 'Pincode must be a valid 6-digit number'],
    },
    isOperational: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Hub', hubSchema, 'Hub');
