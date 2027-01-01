import crypto from 'crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User, profileSchema } from '../models/User.js';
import { Area } from '../models/Area.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { authenticate, authenticateSession, optionalAuth, signToken } from '../middleware/auth.js';
import { PRIMARY_ADMIN_EMAIL } from '../config/constants.js';
import { logAudit } from '../services/auditService.js';
import { notify } from '../services/notificationService.js';

const router = Router();

const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address.');
const registerSchema = profileSchema.extend({
  email: emailSchema,
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  role: z.enum(['area', 'member']).optional(),
  areaId: z.string().optional().nullable(),
  createCommittee: z.boolean().optional(),
  newCommitteeName: z.string().trim().max(120).optional().default(''),
  newCommitteeNameMl: z.string().trim().max(160).optional().default(''),
  newCommitteeCode: z.string().trim().max(10).optional().default(''),
  newCommitteeType: z.string().trim().max(80).optional().default('Area Committee'),
});
const editProfileSchema = profileSchema.strict();

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(4, 'Password is required.'),
});

const forgotSchema = z.object({
  email: emailSchema,
});

const resetSchema = z.object({
  token: z.string().min(10, 'Invalid reset token.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters.'),
});

const areaFields = 'name nameMl slug code tagline logoColor logoAccent logoUrl coordinatorName annualTargets';

async function sessionDetails(user) {
  const area = user.areaId
    ? await Area.findOne({ _id: user.areaId, isActive: true }).select(areaFields).lean()
    : null;
  if (user.requiresArea && !area) {
    throw Object.assign(new Error('Your committee is unavailable. Contact the admin for help.'), { status: 403 });
  }
  return { ...user.toSafeJSON(), area };
}

function sessionCookieOptions(req) {
  const isHttps = req.secure || req.get('x-forwarded-proto') === 'https';
  const origin = String(req.get('origin') || '').trim().replace(/\/+$/, '');
  const host = req.get('host');
  const hostOrigin = host ? `${isHttps ? 'https' : req.protocol}://${host}` : '';
  const isCrossOriginHttps = Boolean(isHttps && origin && origin !== hostOrigin);
  return {
    httpOnly: true,
    sameSite: isCrossOriginHttps ? 'none' : 'lax',
    secure: isHttps,
  };
}

function startSession(req, res, user) {
  const token = signToken(user);
  res.cookie('ac_token', token, {
    ...sessionCookieOptions(req),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return token;
}

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    const { email, role, createCommittee, areaId, name, phone, designation } = parsed.data;
    // Only the administrator can grant access to an existing committee.
    if (areaId || (role === 'area' && createCommittee === false)) {
      return res.status(403).json({ error: 'Ask the admin to add you to an existing committee.' });
    }
    if (role === 'member' && createCommittee) {
      return res.status(400).json({ error: 'Choose a personal account or a committee account.' });
    }
    if (email === PRIMARY_ADMIN_EMAIL || await User.exists({ email })) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in instead.' });
    }

    const isCommittee = createCommittee ?? (role === 'area' || (!role && Boolean(parsed.data.newCommitteeName)));
    if (isCommittee && parsed.data.newCommitteeName.length < 2) {
      return res.status(400).json({ error: 'Enter your committee name.' });
    }
    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const area = isCommittee ? await Area.createCommittee({
      name: parsed.data.newCommitteeName,
      nameMl: parsed.data.newCommitteeNameMl,
      code: parsed.data.newCommitteeCode,
      committeeType: parsed.data.newCommitteeType || 'Area Committee',
      coordinatorName: name,
      coordinatorEmail: email,
      members: [{ name, role: 'Coordinator' }],
    }) : null;
    let user;
    try {
      user = await User.create({
        name,
        email,
        passwordHash,
        role: area ? 'area' : 'member',
        areaId: area?._id ?? null,
        phone,
        designation: designation || (area ? 'Committee Coordinator' : ''),
        isActive: true,
        lastLoginAt: new Date(),
      });
    } catch (err) {
      if (area) await Area.findByIdAndDelete(area._id);
      throw err;
    }

    await notify({
      recipientRole: 'admin',
      areaId: area?._id ?? null,
      type: 'announcement',
      title: area ? `New committee registered — ${area.name}` : 'New member registered',
      message: `${name} (${email}) ${area ? 'registered as coordinator.' : 'created a personal account.'}`,
      link: `/admin/users?user=${user._id}`,
    });

    await logAudit({
      actor: user,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: user._id,
      summary: area ? `${name} registered as coordinator for ${area.name}.` : `${name} created a personal account.`,
      ip: req.ip,
    });

    const details = await sessionDetails(user);
    res.status(201).json({ token: startSession(req, res, user), user: details });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    const user = await User.findOne({ email: parsed.data.email });
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    user.lastLoginAt = new Date();
    const details = await sessionDetails(user);
    await user.save();

    await logAudit({
      actor: user,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user._id,
      summary: `${user.name} (${user.role}) signed in.`,
      ip: req.ip,
    });

    res.json({ token: startSession(req, res, user), user: details });
  })
);

router.post(
  '/logout',
  optionalAuth,
  asyncHandler(async (req, res) => {
    res.clearCookie('ac_token', sessionCookieOptions(req));
    if (req.user) {
      await logAudit({
        actor: req.user,
        action: 'USER_LOGOUT',
        entityType: 'User',
        entityId: req.user._id,
        summary: `${req.user.name} signed out.`,
        ip: req.ip,
      });
    }
    res.json({ ok: true });
  })
);

router.get(
  '/me',
  authenticateSession,
  asyncHandler(async (req, res) => {
    res.json({ user: await sessionDetails(req.user) });
  })
);

router.patch(
  '/profile',
  authenticateSession,
  asyncHandler(async (req, res) => {
    const user = req.user;
    const parsed = editProfileSchema.safeParse({
      name: user.name,
      phone: user.phone,
      designation: user.designation,
      ...req.body,
    });
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    user.set(parsed.data);
    await user.save();
    await logAudit({
      actor: user,
      action: 'PROFILE_UPDATED',
      entityType: 'User',
      entityId: user._id,
      summary: `${user.name} updated their profile.`,
      ip: req.ip,
    });
    res.json({ user: await sessionDetails(user) });
  })
);

router.post(
  '/forgot-password',
  asyncHandler(async (req, res) => {
    const parsed = forgotSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    const { email } = parsed.data;
    const user = await User.findOne({ email, isActive: true });

    // There is no mail delivery service configured. Route requests to an
    // administrator, never return a reset credential to an anonymous visitor.
    if (user) {
      await notify({
        recipientRole: 'admin',
        type: 'help',
        title: 'Password reset requested',
        message: `Verify the identity of ${user.name} (${user.email}) before resetting their password.`,
        link: `/admin/users?user=${user._id}`,
      });
      await logAudit({
        action: 'PASSWORD_RESET_REQUESTED',
        entityType: 'User',
        entityId: user._id,
        summary: `Password reset requested for ${user.email}.`,
        ip: req.ip,
      });
    }

    res.json({
      message: 'If this account is active, the Twalaba Wing administrator has received your request. Contact them to verify your identity and arrange a new password.',
    });
  })
);

router.post(
  '/reset-password',
  asyncHandler(async (req, res) => {
    const parsed = resetSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    const tokenHash = crypto.createHash('sha256').update(parsed.data.token).digest('hex');
    const user = await User.findOne({
      resetTokenHash: tokenHash,
      resetTokenExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ error: 'This reset link is invalid or has expired. Request a new one.' });
    }

    user.passwordHash = await bcrypt.hash(parsed.data.password, 10);
    user.resetTokenHash = null;
    user.resetTokenExpires = null;
    await user.save();

    await logAudit({
      actor: user,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'User',
      entityId: user._id,
      summary: `Password updated via reset link for ${user.email}.`,
      ip: req.ip,
    });

    res.json({ message: 'Password updated. Sign in with your new password.' });
  })
);

router.post(
  '/change-password',
  authenticate,
  asyncHandler(async (req, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    const user = await User.findById(req.user._id);
    const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    user.resetTokenHash = null;
    user.resetTokenExpires = null;
    await user.save();

    await logAudit({
      actor: user,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user._id,
      summary: `${user.name} changed their password.`,
      ip: req.ip,
    });

    res.json({ message: 'Password updated.' });
  })
);

export default router;
