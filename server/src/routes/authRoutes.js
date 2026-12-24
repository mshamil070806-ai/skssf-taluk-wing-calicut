import crypto from 'crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Area } from '../models/Area.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { authenticate, optionalAuth, signToken } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { logAudit } from '../services/auditService.js';
import { notify } from '../services/notificationService.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.').max(120),
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  phone: z.string().trim().max(30).optional().default(''),
  role: z.literal('area').optional(),
  areaId: z.string().optional().nullable(),
  createCommittee: z.boolean().optional().default(true),
  newCommitteeName: z.string().trim().max(120).optional().default(''),
  newCommitteeNameMl: z.string().trim().max(160).optional().default(''),
  newCommitteeCode: z.string().trim().max(10).optional().default(''),
  newCommitteeType: z.string().trim().max(80).optional().default('Area Committee'),
  designation: z.string().trim().max(120).optional().default(''),
});

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(4, 'Password is required.'),
});

const forgotSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
});

const resetSchema = z.object({
  token: z.string().min(10, 'Invalid reset token.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters.'),
});

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    // Existing committees can only gain additional accounts through the admin.
    if (!parsed.data.createCommittee || parsed.data.areaId) {
      return res.status(403).json({ error: 'Ask the admin to add you to an existing committee.' });
    }
    const email = parsed.data.email.toLowerCase().trim();
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in instead.' });
    }

    if (parsed.data.newCommitteeName.length < 2) {
      return res.status(400).json({ error: 'Enter your committee name.' });
    }
    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const area = await Area.createCommittee({
      name: parsed.data.newCommitteeName,
      nameMl: parsed.data.newCommitteeNameMl,
      code: parsed.data.newCommitteeCode,
      committeeType: parsed.data.newCommitteeType || 'Area Committee',
      coordinatorName: parsed.data.name,
      coordinatorEmail: email,
      coordinatorPhone: parsed.data.phone,
      members: [{ name: parsed.data.name, role: 'Coordinator', phone: parsed.data.phone }],
    });
    let user;
    try {
      user = await User.create({
        name: parsed.data.name,
        email,
        passwordHash,
        role: 'area',
        areaId: area._id,
        phone: parsed.data.phone,
        designation: parsed.data.designation || 'Committee Coordinator',
        isActive: true,
        lastLoginAt: new Date(),
      });
    } catch (err) {
      await Area.findByIdAndDelete(area._id);
      throw err;
    }

    const token = signToken(user);
    res.cookie('ac_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.isProd,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    await notify({
      recipientRole: 'admin',
      areaId: area._id,
      type: 'announcement',
      title: `New committee registered — ${area.name}`,
      message: `${user.name} (${user.email}) registered as coordinator.`,
      link: `/admin/users?user=${user._id}`,
    });

    await logAudit({
      actor: user,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: user._id,
      summary: `${user.name} registered as coordinator for ${area.name}.`,
      ip: req.ip,
    });

    res.status(201).json({
      token,
      user: { ...user.toSafeJSON(), area },
    });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    const email = parsed.data.email.toLowerCase().trim();
    const user = await User.findOne({ email });
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const area = user.areaId
      ? await Area.findOne({ _id: user.areaId, isActive: true }).select('name nameMl slug code logoUrl logoColor logoAccent')
      : null;
    if (user.role !== 'admin' && !area) {
      return res.status(403).json({ error: 'No active committee is assigned to this account. Contact the admin for help.' });
    }
    user.lastLoginAt = new Date();
    await user.save();
    const token = signToken(user);

    res.cookie('ac_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.isProd,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    await logAudit({
      actor: user,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user._id,
      summary: `${user.name} (${user.role}) signed in.`,
      ip: req.ip,
    });

    res.json({
      token,
      user: { ...user.toSafeJSON(), area },
    });
  })
);

router.post(
  '/logout',
  optionalAuth,
  asyncHandler(async (req, res) => {
    res.clearCookie('ac_token', {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.isProd,
    });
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
  authenticate,
  asyncHandler(async (req, res) => {
    const area = req.user.areaId
      ? await Area.findById(req.user.areaId).select('name nameMl slug code tagline logoColor logoAccent logoUrl coordinatorName annualTargets members')
      : null;
    res.json({
      user: { ...req.user.toSafeJSON(), area },
    });
  })
);

router.post(
  '/forgot-password',
  asyncHandler(async (req, res) => {
    const parsed = forgotSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    const email = parsed.data.email.toLowerCase().trim();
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
      message: 'If this is an active account, the Taluk Admin has received your request. Contact them to verify your identity and arrange a new password.',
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
