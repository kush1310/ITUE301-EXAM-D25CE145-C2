const crypto = require('crypto');

/**
 * calculateParcelCharge
 *
 * Computes the parcel shipping charge in Indian Rupees using the SwiftParcel
 * tariff rule: base fee ₹50 + ₹20 per kg, multiplied by 1.5 for express
 * service, rounded to the nearest whole rupee.
 *
 * @param   {number} weightKg                    - Parcel weight in kilograms (0.1 to 30).
 * @param   {string} [serviceType='standard']    - Delivery tier ('standard' or 'express').
 * @returns {number}                             - Rounded shipping charge in INR.
 */
function calculateParcelCharge(weightKg, serviceType = 'standard') {
  const baseCharge = 50 + 20 * Number(weightKg);
  const multiplier = serviceType === 'express' ? 1.5 : 1;
  return Math.round(baseCharge * multiplier);
}

/**
 * generateTrackingId
 *
 * Generates a unique SwiftParcel tracking identifier prefixed with 'SP',
 * followed by a base-36 millisecond timestamp and 4 cryptographically random
 * digits to prevent collisions under concurrent bookings.
 *
 * @returns {string} - Unique tracking code (e.g., SP17336451234564829).
 */
function generateTrackingId() {
  const timestampPart = Date.now().toString();
  const randomDigits = String(crypto.randomInt(1000, 10000));
  return `SP${timestampPart}${randomDigits}`;
}

module.exports = {
  calculateParcelCharge,
  generateTrackingId,
};
