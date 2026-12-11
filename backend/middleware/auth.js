const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Middleware: verifies the JWT token sent in the Authorization header.
 * Attaches the logged-in user document to req.user.
 */
async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Not logged in. Please log in first.' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Fetch fresh user from DB so role changes take effect immediately
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'User account no longer exists.' });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Session expired or invalid token. Please log in again.' });
  }
}

/**
 * Middleware factory: restricts a route to specific user roles (e.g. 'admin' or 'worker').
 */
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Access denied. You do not have permission for this action.',
      });
    }
    next();
  };
}

module.exports = { protect, authorizeRoles };
