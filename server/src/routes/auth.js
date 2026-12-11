import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { requireAnyAuth } from '../middleware/auth.js';

const router = Router();

router.post('/official-login', (req, res) => {
  const { officialId, password } = req.body || {};

  if (!officialId || !password) {
    return res.status(400).json({ error: 'Official ID and password are required.' });
  }

  if (officialId !== env.OFFICIAL_ID || password !== env.OFFICIAL_PASSWORD) {
    return res.status(401).json({ error: 'Invalid Official ID or password.' });
  }

  if (!env.JWT_SECRET) {
    return res.status(500).json({ error: 'JWT_SECRET is not configured on the server.' });
  }

  const token = jwt.sign(
    { id: officialId, name: 'Admin', role: 'official' },
    env.JWT_SECRET,
    { expiresIn: '24h' }
  );

  return res.json({
    token,
    user: {
      id: officialId,
      name: 'Admin',
      role: 'official',
    },
  });
});

router.get('/me', requireAnyAuth, (req, res) => {
  return res.json({ user: req.user });
});

export default router;
