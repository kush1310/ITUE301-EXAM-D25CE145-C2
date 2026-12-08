const express = require('express');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const {
  getAdminStats,
  createHub,
  listUsers,
  updateUserRole,
} = require('../controllers/adminController');

const adminRouter = express.Router();

adminRouter.use(authGuard, authorize('admin'));

adminRouter.get('/stats', getAdminStats);
adminRouter.post('/hubs', createHub);
adminRouter.get('/users', listUsers);
adminRouter.patch('/users/:id/role', updateUserRole);

module.exports = adminRouter;
