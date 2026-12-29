import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Area } from '../models/Area.js';

export function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      areaId: user.areaId ? String(user.areaId) : null,
      sessionVersion: user.sessionVersion || 0,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies.ac_token) {
    return req.cookies.ac_token;
  }
  return null;
}

async function sessionUser(token) {
  const decoded = jwt.verify(token, env.jwtSecret);
  const user = await User.findById(decoded.sub).select('-passwordHash -resetTokenHash -resetTokenExpires');
  if (!user?.isActive || (decoded.sessionVersion || 0) !== (user.sessionVersion || 0)) return null;
  if (user.role !== decoded.role || String(user.areaId || '') !== String(decoded.areaId || '')) return null;
  if (user.requiresArea && (!user.areaId || !await Area.exists({ _id: user.areaId, isActive: true }))) {
    return null;
  }
  return user;
}

// Only /me and /profile may accept a session before onboarding is complete.
export async function authenticateSession(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    }
    const user = await sessionUser(token);
    if (!user) {
      return res.status(401).json({ error: 'Your access has changed. Sign in again or contact the admin.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
}

export function authenticate(req, res, next) {
  return authenticateSession(req, res, () => {
    if (req.user.needsProfile) {
      return res.status(403).json({
        error: 'Complete your name and phone number in My profile before continuing.',
        code: 'PROFILE_INCOMPLETE',
      });
    }
    next();
  });
}

export async function optionalAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (token) {
      const user = await sessionUser(token);
      if (user && !user.needsProfile) req.user = user;
    }
  } catch {
    // Public routes proceed unauthenticated
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to access this resource.' });
    }
    next();
  };
}
