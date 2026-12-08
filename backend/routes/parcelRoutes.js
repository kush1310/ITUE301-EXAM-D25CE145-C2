const express = require('express');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateParcel = require('../middleware/validateParcel');
const {
  createParcel,
  getMyParcels,
  listAllParcels,
  trackParcelByTrackingId,
  getParcelProof,
  cancelParcel,
  updateParcelStatus,
} = require('../controllers/parcelController');

const parcelRouter = express.Router();

parcelRouter.get('/track/:trackingId', trackParcelByTrackingId);
parcelRouter.post('/', authGuard, authorize('customer'), validateParcel, createParcel);
parcelRouter.get('/my', authGuard, authorize('customer'), getMyParcels);
parcelRouter.get('/', authGuard, authorize('agent'), listAllParcels);
parcelRouter.get('/:id/proof', authGuard, getParcelProof);
parcelRouter.patch('/:id/cancel', authGuard, cancelParcel);
parcelRouter.patch('/:id/status', authGuard, authorize('agent'), updateParcelStatus);

module.exports = parcelRouter;
