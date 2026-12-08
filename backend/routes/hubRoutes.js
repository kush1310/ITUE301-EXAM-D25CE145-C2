const express = require('express');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const {
  listHubs,
  toggleHubOperational,
} = require('../controllers/hubController');

const hubRouter = express.Router();

hubRouter.get('/', listHubs);
hubRouter.patch('/:id', authGuard, authorize('agent'), toggleHubOperational);

module.exports = hubRouter;
