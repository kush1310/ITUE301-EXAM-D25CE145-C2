const parcelEvents = require('../events/parcelEvents');

/**
 * simulateSmsDelivery
 *
 * Asynchronous helper simulating an external SMS gateway dispatch that takes
 * 2000 milliseconds before completing. Validates payload fields so missing data
 * triggers a controlled error caught by the event listener boundary.
 *
 * @param   {Object} payload                 - Event details emitted on parcel booking.
 * @param   {string} payload.trackingId      - Unique generated parcel tracking identifier.
 * @param   {string} payload.destinationCity - Target delivery city for the parcel.
 * @param   {string} payload.customerEmail   - Email identifier of the booking customer.
 * @returns {Promise<void>}                  - Resolves after a 2-second simulated SMS delay.
 * @edge-cases                               - Rejects if trackingId or customerEmail is missing.
 */
function simulateSmsDelivery({ trackingId, destinationCity, customerEmail }) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (!trackingId || !customerEmail) {
        return reject(new Error('Incomplete parcel-booked payload for SMS dispatch.'));
      }
      return resolve({ trackingId, destinationCity, customerEmail });
    }, 2000);
  });
}

/**
 * handleParcelBookedEvent
 *
 * Background event listener attached once at server startup for the
 * 'parcel-booked' domain event. Logs [NOTIFY] start and [NOTIFY] done with
 * ISO-8601 timestamps and encapsulates execution in try/catch so listener
 * exceptions never propagate as unhandled rejections or crash the Node server.
 *
 * @param   {Object} eventData                 - Payload emitted by POST /api/v1/parcels.
 * @param   {string} eventData.trackingId      - Generated tracking ID.
 * @param   {string} eventData.destinationCity - Parcel destination city.
 * @param   {string} eventData.customerEmail   - Customer email address.
 * @returns {Promise<void>}                    - Resolves after notification logging completes or fails safely.
 */
async function handleParcelBookedEvent(eventData) {
  const startTimestamp = new Date().toISOString();
  const safeTrackingId = eventData && eventData.trackingId ? eventData.trackingId : 'UNKNOWN';
  const safeDestination = eventData && eventData.destinationCity ? eventData.destinationCity : 'UNKNOWN';
  const safeEmail = eventData && eventData.customerEmail ? eventData.customerEmail : 'UNKNOWN';

  console.log(
    `[NOTIFY] start | ${startTimestamp} | trackingId=${safeTrackingId} | destination=${safeDestination} | customer=${safeEmail}`
  );

  try {
    await simulateSmsDelivery({
      trackingId: eventData && eventData.trackingId,
      destinationCity: eventData && eventData.destinationCity,
      customerEmail: eventData && eventData.customerEmail,
    });

    const doneTimestamp = new Date().toISOString();
    console.log(
      `[NOTIFY] done  | ${doneTimestamp} | trackingId=${safeTrackingId} | SMS dispatched to ${safeEmail}`
    );
  } catch (error) {
    const errorTimestamp = new Date().toISOString();
    console.error(
      `[NOTIFY] error | ${errorTimestamp} | trackingId=${safeTrackingId} | ${error.message}`
    );
  }
}

if (parcelEvents.listenerCount('parcel-booked') === 0) {
  parcelEvents.on('parcel-booked', handleParcelBookedEvent);
}

module.exports = { handleParcelBookedEvent };
