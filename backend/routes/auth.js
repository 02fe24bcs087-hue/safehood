const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();

const PHONE_REGEX = /^[6-9]\d{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function serializeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    notificationsEnabled: user.notificationsEnabled,
    language: user.language,
  };
}

/**
 * POST /api/auth/register
 * Public citizen registration (User Panel website only).
 * Always creates role: 'customer' with bcrypt-hashed password.
 */
router.post('/register', async (req, res) => {
  try {
    const { name, phone, email, password, confirmPassword } = req.body;

    if (!name || name.trim().length < 2) {
      return res.status(400).json({ message: 'Full name must be at least 2 characters.' });
    }

    const cleanPhone = (phone || '').replace(/\D/g, '');
    if (!PHONE_REGEX.test(cleanPhone)) {
      return res.status(400).json({
        message: 'Phone number must be 10 digits starting with 6, 7, 8, or 9.',
      });
    }

    const cleanEmail = (email || '').trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    if (!password || password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    const existing = await User.findOne({
      $or: [{ email: cleanEmail }, { phone: cleanPhone }],
    });
    if (existing) {
      return res.status(400).json({
        message: 'An account with this email or phone number already exists. Please log in.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: cleanEmail,
      phone: cleanPhone,
      password: hashedPassword,
      role: 'customer',
    });

    const token = createToken(user);
    return res.status(201).json({
      message: 'Account created successfully!',
      token,
      user: serializeUser(user),
    });
  } catch (error) {
    console.error('Register error:', error);
    return res.status(500).json({ message: 'Registration failed. Please try again.' });
  }
});

/**
 * POST /api/auth/login
 * Login with Phone Number or Email + Password (all 3 websites).
 */
router.post('/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;

    const rawId = (identifier || '').trim();
    if (!rawId) {
      return res.status(400).json({ message: 'Please enter your phone number or email.' });
    }
    if (!password) {
      return res.status(400).json({ message: 'Please enter your password.' });
    }

    const digitsOnly = rawId.replace(/\D/g, '');
    const lowerEmail = rawId.toLowerCase();

    const query =
      digitsOnly.length === 10 && !rawId.includes('@')
        ? { phone: digitsOnly }
        : { email: lowerEmail };

    const user = await User.findOne(query).select('+password');
    if (!user || !user.password) {
      return res.status(401).json({ message: 'Invalid phone/email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid phone/email or password.' });
    }

    const token = createToken(user);
    return res.status(200).json({
      token,
      user: serializeUser(user),
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Login failed on server. Please try again.' });
  }
});

/**
 * POST /api/auth/forgot-password
 * Reset password using registered phone or email (no OTP).
 */
router.post('/forgot-password', async (req, res) => {
  try {
    const { identifier, newPassword, confirmPassword } = req.body;

    const rawId = (identifier || '').trim();
    if (!rawId) {
      return res.status(400).json({ message: 'Enter your registered phone number or email.' });
    }
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    const digitsOnly = rawId.replace(/\D/g, '');
    const query =
      digitsOnly.length === 10 && !rawId.includes('@')
        ? { phone: digitsOnly }
        : { email: rawId.toLowerCase() };

    const user = await User.findOne(query);
    if (!user) {
      return res.status(404).json({
        message: 'No registered account found with that phone number or email.',
      });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    return res.status(200).json({
      message: 'Password updated! You can now log in with your new password.',
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    return res.status(500).json({ message: 'Could not reset password. Please try again.' });
  }
});

/**
 * GET /api/auth/me
 * Returns the currently logged-in user (verifies saved token on page reload).
 */
router.get('/me', protect, async (req, res) => {
  return res.status(200).json({
    user: serializeUser(req.user),
  });
});

module.exports = router;
