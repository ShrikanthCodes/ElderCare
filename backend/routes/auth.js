const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb } = require('../../database/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Register
router.post('/register', (req, res) => {
  try {
    const db = getDb();
    const { email, password, role, name, age, phone, address, experience, skills } = req.body;

    if (!email || !password || !role || !name || !age || !phone || !address) {
      return res.status(400).json({ error: 'All required fields must be filled' });
    }
    if (!['senior', 'assistant'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    if (role === 'assistant' && (!experience || !skills)) {
      return res.status(400).json({ error: 'Experience and skills are required for assistants' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase().trim());
    if (existing) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const hashed = bcrypt.hashSync(password, 10);
    const userResult = db.prepare(
      'INSERT INTO users (email, password, role) VALUES (?, ?, ?)'
    ).run(email.toLowerCase().trim(), hashed, role);

    const userId = userResult.lastInsertRowid;

    if (role === 'senior') {
      db.prepare(
        'INSERT INTO seniors (user_id, name, age, phone, address) VALUES (?, ?, ?, ?, ?)'
      ).run(userId, name.trim(), parseInt(age), phone.trim(), address.trim());
    } else {
      db.prepare(
        `INSERT INTO assistants (user_id, name, age, phone, address, experience, skills)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(userId, name.trim(), parseInt(age), phone.trim(), address.trim(), experience.trim(), skills.trim());
    }

    res.json({ success: true, message: 'Registration successful. Please login.' });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

// Login
router.post('/login', (req, res) => {
  try {
    const db = getDb();
    const { email, password, role } = req.body;

    if (!email || !password || !role) {
      return res.status(400).json({ error: 'Email, password and role are required' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ? AND role = ?')
      .get(email.toLowerCase().trim(), role);

    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ error: 'Invalid email, password or role' });
    }

    let profile = null;
    if (role === 'senior') {
      profile = db.prepare('SELECT * FROM seniors WHERE user_id = ?').get(user.id);
    } else {
      profile = db.prepare('SELECT * FROM assistants WHERE user_id = ?').get(user.id);
    }

    req.session.userId = user.id;
    req.session.role = user.role;
    req.session.profileId = profile.id;
    req.session.name = profile.name;

    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        profileId: profile.id,
        name: profile.name
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

// Logout
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ error: 'Logout failed' });
    res.clearCookie('connect.sid');
    res.json({ success: true });
  });
});

// Current user
router.get('/me', requireAuth, (req, res) => {
  try {
    const db = getDb();
    const user = db.prepare('SELECT id, email, role FROM users WHERE id = ?').get(req.session.userId);
    if (!user) {
      return res.status(401).json({ error: 'Session invalid' });
    }

    let profile = null;
    if (user.role === 'senior') {
      profile = db.prepare('SELECT * FROM seniors WHERE user_id = ?').get(user.id);
    } else {
      profile = db.prepare('SELECT * FROM assistants WHERE user_id = ?').get(user.id);
      // Average rating
      const avg = db.prepare(
        'SELECT AVG(rating) as avg_rating, COUNT(*) as count FROM ratings WHERE assistant_id = ?'
      ).get(profile.id);
      profile.avg_rating = avg.avg_rating ? Number(avg.avg_rating.toFixed(1)) : 0;
      profile.rating_count = avg.count || 0;
    }

    res.json({
      id: user.id,
      email: user.email,
      role: user.role,
      profile
    });
  } catch (err) {
    console.error('Me error:', err);
    res.status(500).json({ error: 'Failed to load profile' });
  }
});

module.exports = router;
