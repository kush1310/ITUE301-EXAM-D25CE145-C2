const express = require('express');
const {
  registerCustomer,
  loginCustomer,
} = require('../controllers/authController');

const authRouter = express.Router();

authRouter.post('/register', registerCustomer);
authRouter.post('/login', loginCustomer);

module.exports = authRouter;
