const express = require('express');
const ContactMessage = require('../models/ContactMessage');

const router = express.Router();

/**
 * POST /api/contact
 * Saves a Help/Contact form message into MongoDB.
 */
router.post('/', async (req, res) => {
  try {
    const { name, email, subject, message } = req.body;

    if (!name || name.trim().length < 2) {
      return res.status(400).json({ message: 'Please enter your name.' });
    }
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (!subject || subject.trim().length < 3) {
      return res.status(400).json({ message: 'Please enter a short subject.' });
    }
    if (!message || message.trim().length < 5) {
      return res.status(400).json({ message: 'Please enter your message (at least 5 characters).' });
    }

    const saved = await ContactMessage.create({
      name: name.trim(),
      email: cleanEmail,
      subject: subject.trim(),
      message: message.trim(),
    });

    return res.status(201).json({
      message: 'Message received! Our team will get back to you soon.',
      contactMessage: saved,
    });
  } catch (error) {
    console.error('Save contact message error:', error);
    return res.status(500).json({ message: 'Failed to send message. Please try again.' });
  }
});

module.exports = router;
