const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const Customer = require('../models/Customer');

const BCRYPT_SALT_ROUNDS = 10;
const JWT_EXPIRY = '1h';

/**
 * issueAuthToken
 *
 * Signs an HS256 JSON Web Token containing the user's id and role claims with
 * a 1-hour expiration window.
 *
 * @param   {string} customerId - MongoDB ObjectId string of the authenticated user.
 * @param   {string} role       - Account role ('customer' | 'agent' | 'admin').
 * @returns {string}            - Signed JWT string.
 */
function issueAuthToken(customerId, role) {
  return jwt.sign({ id: customerId, role }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: JWT_EXPIRY,
  });
}

/**
 * serializeCustomer
 *
 * Maps a Customer Mongoose document into a sanitized response object without
 * exposing the hashed password or internal Mongoose metadata.
 *
 * @param   {Object} customerDoc - Customer Mongoose document.
 * @returns {Object}             - Safe public customer profile object.
 */
function serializeCustomer(customerDoc) {
  return {
    id: customerDoc._id.toString(),
    name: customerDoc.name,
    email: customerDoc.email,
    phone: customerDoc.phone || '',
    role: customerDoc.role,
  };
}

/**
 * registerCustomer
 *
 * Registers a new SwiftParcel customer account. Hashes the raw password with
 * bcrypt before persistence and strictly forces role to 'customer', ignoring
 * any role field supplied in the client payload to prevent privilege escalation.
 *
 * @param   {import('express').Request}      req  - Body: { name, email, password, phone? }.
 * @param   {import('express').Response}     res  - Returns 201 with JWT and sanitized customer profile.
 * @param   {import('express').NextFunction} next - Forwards Mongoose ValidationError / duplicate key (11000) to errorHandler.
 * @returns {Promise<import('express').Response|void>}
 * @validates                                     - Password presence/min-length, plus Mongoose schema constraints.
 * @edge-cases                                    - Duplicate email maps to 409 via global errorHandler; password never returned.
 */
async function registerCustomer(req, res, next) {
  try {
    const { name, email, password, phone } = req.body || {};

    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password is required and must be at least 6 characters long.',
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    const createdCustomer = await Customer.create({
      name,
      email,
      password: passwordHash,
      phone,
      role: 'customer',
    });

    const token = issueAuthToken(createdCustomer._id.toString(), createdCustomer.role);

    return res.status(201).json({
      success: true,
      message: 'Customer registered successfully.',
      token,
      customer: serializeCustomer(createdCustomer),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * loginCustomer
 *
 * Authenticates an existing user by verifying email and password against the
 * stored bcrypt hash, returning a 1-hour JWT with { id, role } claims.
 *
 * @param   {import('express').Request}      req  - Body: { email, password }.
 * @param   {import('express').Response}     res  - Returns 200 with JWT and sanitized customer profile, or 401 on failure.
 * @param   {import('express').NextFunction} next - Forwards unexpected errors to global errorHandler.
 * @returns {Promise<import('express').Response|void>}
 * @validates                                     - Non-empty email and password strings; constant-time bcrypt verification.
 * @edge-cases                                    - Generic 401 message prevents user enumeration; password never serialized.
 */
async function loginCustomer(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (
      !email ||
      typeof email !== 'string' ||
      !email.trim() ||
      !password ||
      typeof password !== 'string'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const customerRecord = await Customer.findOne({ email: normalizedEmail }).select('+password');

    if (!customerRecord) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isPasswordValid = await bcrypt.compare(password, customerRecord.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = issueAuthToken(customerRecord._id.toString(), customerRecord.role);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      customer: serializeCustomer(customerRecord),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  registerCustomer,
  loginCustomer,
};
