const EventEmitter = require('events');

/**
 * ParcelEventEmitter
 *
 * Domain-specific EventEmitter subclass used to decouple synchronous parcel
 * booking HTTP responses from asynchronous background side effects such as
 * customer SMS notifications.
 */
class ParcelEventEmitter extends EventEmitter {}

const parcelEvents = new ParcelEventEmitter();

module.exports = parcelEvents;
