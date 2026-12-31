const express = require('express');
const { getDb } = require('../../database/database');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Update senior profile
router.put('/senior', requireRole('senior'), (req, res) => {
  try {
    const db = getDb();
    const { name, age, phone, address } = req.body;
    if (!name || !age || !phone || !address) {
      return res.status(400).json({ error: 'All fields required' });
    }

    db.prepare(
      `UPDATE seniors SET name = ?, age = ?, phone = ?, address = ? WHERE id = ?`
    ).run(name.trim(), parseInt(age), phone.trim(), address.trim(), req.session.profileId);

    req.session.name = name.trim();
    res.json({ success: true, message: 'Profile updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Update assistant profile
router.put('/assistant', requireRole('assistant'), (req, res) => {
  try {
    const db = getDb();
    const { name, age, phone, address, experience, skills, availability } = req.body;
    if (!name || !age || !phone || !address || !experience || !skills) {
      return res.status(400).json({ error: 'All fields required' });
    }
    if (availability && !['Available', 'Unavailable'].includes(availability)) {
      return res.status(400).json({ error: 'Invalid availability' });
    }

    db.prepare(
      `UPDATE assistants SET name = ?, age = ?, phone = ?, address = ?, experience = ?, skills = ?, availability = COALESCE(?, availability)
       WHERE id = ?`
    ).run(
      name.trim(), parseInt(age), phone.trim(), address.trim(),
      experience.trim(), skills.trim(), availability || null,
      req.session.profileId
    );

    req.session.name = name.trim();
    res.json({ success: true, message: 'Profile updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Toggle availability (Assistant)
router.post('/availability', requireRole('assistant'), (req, res) => {
  try {
    const db = getDb();
    const { availability } = req.body;
    if (!['Available', 'Unavailable'].includes(availability)) {
      return res.status(400).json({ error: 'Invalid value' });
    }
    db.prepare('UPDATE assistants SET availability = ? WHERE id = ?')
      .run(availability, req.session.profileId);
    res.json({ success: true, availability });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update availability' });
  }
});

// Public-ish assistant profile (for senior after acceptance)
router.get('/assistant/:id', requireAuth, (req, res) => {
  try {
    const db = getDb();
    const asst = db.prepare('SELECT id, name, age, phone, address, experience, skills, completed_services, availability, photo FROM assistants WHERE id = ?')
      .get(req.params.id);
    if (!asst) return res.status(404).json({ error: 'Assistant not found' });

    const avg = db.prepare(
      'SELECT AVG(rating) as avg_rating, COUNT(*) as count FROM ratings WHERE assistant_id = ?'
    ).get(asst.id);
    asst.avg_rating = avg.avg_rating ? Number(avg.avg_rating.toFixed(1)) : 0;
    asst.rating_count = avg.count || 0;

    // Only show phone if there is an accepted/active booking between them
    if (req.session.role === 'senior') {
      const link = db.prepare(`
        SELECT id FROM requests 
        WHERE senior_id = ? AND assistant_id = ? 
        AND status IN ('Accepted','On the way','Arrived','Service started','Service completed','Paid')
        LIMIT 1
      `).get(req.session.profileId, asst.id);
      if (!link) {
        asst.phone = 'Visible after booking acceptance';
      }
    }

    res.json(asst);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load profile' });
  }
});

module.exports = router;
