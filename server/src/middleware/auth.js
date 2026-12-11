import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';

function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

export async function verifyCitizenToken(token) {
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) {
    return null;
  }
  const user = data.user;
  return {
    id: user.id,
    email: user.email || '',
    name: user.user_metadata?.full_name || user.user_metadata?.name || user.email || 'Citizen',
    avatarUrl: user.user_metadata?.avatar_url || '',
    role: 'citizen',
  };
}

export function verifyOfficialToken(token) {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    if (decoded?.role === 'official') {
      return {
        id: decoded.id,
        name: decoded.name || 'Admin',
        role: 'official',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function requireCitizen(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in with Google.' });
  }
  const citizen = await verifyCitizenToken(token);
  if (!citizen) {
    return res.status(401).json({ error: 'Invalid or expired citizen session.' });
  }
  req.user = citizen;
  next();
}

export function requireOfficial(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Official authentication required.' });
  }
  const official = verifyOfficialToken(token);
  if (!official) {
    return res.status(401).json({ error: 'Invalid or expired official token.' });
  }
  req.user = official;
  next();
}

export async function requireAnyAuth(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const official = verifyOfficialToken(token);
  if (official) {
    req.user = official;
    return next();
  }
  const citizen = await verifyCitizenToken(token);
  if (citizen) {
    req.user = citizen;
    return next();
  }
  return res.status(401).json({ error: 'Invalid or expired authentication token.' });
}
