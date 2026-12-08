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

const { verifyJwtToken, verifyLiveRole } = authGuard;

const parcelRouter = express.Router();

parcelRouter.get('/track/:trackingId', trackParcelByTrackingId);
parcelRouter.post(
  '/',
  verifyJwtToken,
  authorize('customer'),
  validateParcel,
  verifyLiveRole,
  createParcel
);
parcelRouter.get('/my', authGuard, authorize('customer'), getMyParcels);
parcelRouter.get('/', authGuard, authorize('agent'), listAllParcels);
parcelRouter.get('/:id/proof', authGuard, getParcelProof);
parcelRouter.patch('/:id/cancel', authGuard, cancelParcel);
parcelRouter.patch('/:id/status', authGuard, authorize('agent'), updateParcelStatus);

module.exports = parcelRouter;
