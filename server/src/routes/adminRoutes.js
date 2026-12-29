import path from 'path';
import fs from 'fs';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Area } from '../models/Area.js';
import { User } from '../models/User.js';
import { ActivityReport } from '../models/ActivityReport.js';
import { ScoreEntry } from '../models/ScoreEntry.js';
import { Announcement } from '../models/Announcement.js';
import { AuditLog } from '../models/AuditLog.js';
import { BackupRecord } from '../models/BackupRecord.js';
import { Notification } from '../models/Notification.js';
import { HelpRequest } from '../models/HelpRequest.js';
import { EvaluationConfig } from '../models/EvaluationConfig.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { uploadLogo, receiveReportEvidence } from '../middleware/upload.js';
import { buildEvidenceRecords } from '../services/storageService.js';
import {
  NOT_ADMIN_LEDGER_FILTER,
  PRIMARY_ADMIN_EMAIL,
  getMonthKey,
  getQuarterFromMonth,
  isValidMonthKey,
} from '../config/constants.js';
import { env } from '../config/env.js';
import {
  computeLeaderboard,
  createActivityReport,
  getEvalConfig,
  getMonthlyCriterionUsage,
  recalcReportTotalScore,
} from '../services/scoringService.js';
import { logAudit } from '../services/auditService.js';
import { notify, notificationFeed, mountNotificationRoutes } from '../services/notificationService.js';
import { createDatabaseBackup } from '../services/backupService.js';
import { generateAuditCSV, generateLeaderboardExcel, generateLeaderboardPDF } from '../services/exportService.js';

const router = Router();
router.use(authenticate, requireRole('admin'));
mountNotificationRoutes(router);

const pendingReportsFilter = { status: 'submitted', ...NOT_ADMIN_LEDGER_FILTER };
const reportSummary = 'uniqueId title status submittedBy submittedByAdmin areaId submittedAt totalAwardedScore evidence.url evidence.mediaType';

/* ---------- Dashboard Overview ---------- */
router.get(
  '/dashboard',
  asyncHandler(async (_req, res) => {
    const config = await getEvalConfig();
    const [monthlyData, overallData, countsAgg, recentAudit, pendingReports, backupsCount, unreadNotifs] =
      await Promise.all([
        computeLeaderboard({ period: 'monthly' }),
        computeLeaderboard({ period: 'overall' }),
        ActivityReport.aggregate([
          { $match: NOT_ADMIN_LEDGER_FILTER },
          { $group: { _id: '$status', count: { $sum: 1 }, participants: { $sum: '$participationCount' } } },
        ]),
        AuditLog.find({}).sort({ createdAt: -1 }).limit(8).lean(),
        ActivityReport.find(pendingReportsFilter)
          .select(reportSummary)
          .populate('submittedBy', 'name')
          .populate('areaId', 'name code logoColor')
          .sort({ submittedAt: 1 })
          .limit(6)
          .lean(),
        BackupRecord.countDocuments(),
        notificationFeed(_req.user, 12),
      ]);

    const statusCounts = { submitted: 0, revision_requested: 0, approved: 0, rejected: 0 };
    let totalParticipants = 0;
    for (const c of countsAgg) {
      if (c._id in statusCounts) statusCounts[c._id] = c.count;
      if (c._id === 'approved') totalParticipants += c.participants;
    }

    const districtAverage =
      monthlyData.leaderboard.length > 0
        ? Number((monthlyData.leaderboard.reduce((a, r) => a + r.score, 0) / monthlyData.leaderboard.length).toFixed(1))
        : 0;

    res.json({
      stats: {
        areas: monthlyData.leaderboard.length,
        districtAverage,
        pendingReview: statusCounts.submitted,
        awaitingRevision: statusCounts.revision_requested,
        approvedReports: statusCounts.approved,
        rejectedReports: statusCounts.rejected,
        totalParticipants,
        backupsCount,
      },
      config,
      monthlyLeaderboard: monthlyData.leaderboard,
      overallLeaderboard: overallData.leaderboard,
      monthlySeries: monthlyData.monthlySeries,
      pendingReports,
      recentAudit,
      ...unreadNotifs,
    });
  })
);

/* ---------- Area Management ---------- */
const areaCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  nameMl: z.string().trim().max(160).optional().default(''),
  code: z.string().trim().max(10).optional(),
  committeeType: z.string().trim().max(80).optional().default('Area Committee'),
  tagline: z.string().trim().max(180).optional().default(''),
  motto: z.string().trim().max(240).optional().default(''),
  description: z.string().trim().max(1200).optional().default(''),
  headquarters: z.string().trim().max(160).optional().default(''),
  logoColor: z.string().trim().optional().default('#0E2436'),
  logoAccent: z.string().trim().optional().default('#0D9488'),
  coordinatorName: z.string().trim().min(2).max(120),
  coordinatorEmail: z.string().trim().email().toLowerCase(),
  coordinatorPhone: z.string().trim().optional().default(''),
  members: z
    .array(z.object({ name: z.string().trim().min(1), role: z.string().trim().min(1), phone: z.string().optional().default('') }))
    .optional()
    .default([]),
  annualTargets: z
    .object({
      activities: z.coerce.number().int().min(1).default(24),
      participants: z.coerce.number().int().min(1).default(1800),
      targetScore: z.coerce.number().min(1).max(100).default(85),
    })
    .optional(),
  loginPassword: z.string().min(6, 'Enter at least 6 characters for the login password.').optional(),
  isActive: z.boolean().optional().default(true),
});

router.get(
  '/areas',
  asyncHandler(async (_req, res) => {
    const [areas, users, data] = await Promise.all([
      Area.find({}).sort({ sortOrder: 1, name: 1 }).lean(),
      User.find({ role: { $in: ['area', 'member'] }, areaId: { $ne: null } }).select('areaId role name email isActive').lean(),
      computeLeaderboard({ period: 'monthly' }),
    ]);

    const accountsByArea = new Map();
    for (const user of users) {
      const id = String(user.areaId);
      if (!accountsByArea.has(id)) accountsByArea.set(id, []);
      accountsByArea.get(id).push(user);
    }
    res.json({
      month: data.activeMonth,
      areas: areas.map((a) => {
        const stats = data.leaderboard.find((r) => String(r.areaId) === String(a._id));
        const accounts = accountsByArea.get(String(a._id)) || [];
        const account = accounts.find((u) => u.role === 'area' && u.email === a.coordinatorEmail) || null;
        return {
          ...a,
          account,
          accountCount: accounts.length,
          activeAccountCount: accounts.filter((u) => u.isActive).length,
          currentRank: stats?.rank ?? null,
          currentScore: stats?.score ?? 0,
          hasScore: stats?.hasScore ?? false,
          approvedReports: stats?.approvedReports ?? 0,
          pendingReports: stats?.pendingReports ?? 0,
          totalParticipants: stats?.totalParticipants ?? 0,
        };
      }),
    });
  })
);

router.post(
  '/areas',
  asyncHandler(async (req, res) => {
    const parsed = areaCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    const { loginPassword, ...fields } = parsed.data;
    if (loginPassword && await User.exists({ email: fields.coordinatorEmail })) {
      return res.status(409).json({ error: 'This email already has a login. Use a different email or assign the existing account in Users & access.' });
    }

    const passwordHash = loginPassword && await bcrypt.hash(loginPassword, 10);
    const area = await Area.createCommittee(fields);
    if (passwordHash) {
      try {
        await User.create({
          name: area.coordinatorName,
          email: area.coordinatorEmail,
          passwordHash,
          role: 'area',
          areaId: area._id,
          phone: area.coordinatorPhone,
          designation: 'Committee Coordinator',
        });
      } catch (err) {
        // The local database runs standalone, without multi-document transactions.
        await Area.findByIdAndDelete(area._id);
        throw err;
      }
    }

    await logAudit({
      actor: req.user,
      action: 'AREA_CREATED',
      entityType: 'Area',
      entityId: area._id,
      summary: `Created committee "${area.name}" (${area.code})${passwordHash ? ' with coordinator access' : ''}.`,
      ip: req.ip,
    });

    res.status(201).json({ area });
  })
);

router.put(
  '/areas/:id',
  asyncHandler(async (req, res) => {
    const area = await Area.findById(req.params.id);
    if (!area) return res.status(404).json({ error: 'Area Committee not found.' });

    const previous = area.toObject();
    const parsed = areaCreateSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    // Zod defaults apply even to omitted optional fields. A status-only edit
    // must not clear the rest of the committee's profile.
    const { loginPassword, ...fields } = parsed.data;
    const updateData = Object.fromEntries(Object.entries(fields).filter(([key]) => Object.hasOwn(req.body, key)));
    if (updateData.code === '') return res.status(400).json({ error: 'Enter a committee code.' });
    if (updateData.annualTargets) {
      for (const key of Object.keys(updateData.annualTargets)) {
        if (!Object.hasOwn(req.body.annualTargets, key)) updateData.annualTargets[key] = previous.annualTargets[key];
      }
    }
    Object.assign(area, updateData);
    if (area.isModified('name') || area.isModified('code')) await Area.checkIdentity(area, area._id);

    // Multiple logins may belong to a committee. Only ever edit the old
    // coordinator's exact account, never whichever account was created first.
    let account;
    if (loginPassword || area.isModified(['coordinatorEmail', 'coordinatorName', 'coordinatorPhone'])) {
      account = await User.findOne({ areaId: area._id, role: 'area', email: previous.coordinatorEmail });
      if (loginPassword || account) {
        if (area.coordinatorEmail !== account?.email && await User.exists({ email: area.coordinatorEmail })) {
          return res.status(409).json({ error: 'This email already has a login. Manage it in Users & access or choose another email.' });
        }
        account ||= new User({ areaId: area._id, role: 'area', designation: 'Committee Coordinator' });
        // Resetting a password must not erase details edited in My profile.
        if (account.isNew || (area.isModified('coordinatorName') && account.name === previous.coordinatorName)) {
          account.name = area.coordinatorName;
        }
        if (account.isNew || area.isModified('coordinatorEmail')) account.email = area.coordinatorEmail;
        if (account.isNew || (area.isModified('coordinatorPhone') && account.phone === previous.coordinatorPhone)) {
          account.phone = area.coordinatorPhone;
        }
        if (loginPassword) account.passwordHash = await bcrypt.hash(loginPassword, 10);
        await account.validate();
      }
    }
    await area.save();
    if (account) {
      try {
        await account.save();
      } catch (err) {
        const rollback = Object.fromEntries(Object.keys(updateData).map((key) => [key, previous[key]]));
        await Area.updateOne({ _id: area._id, updatedAt: area.updatedAt }, { $set: rollback });
        throw err;
      }
    }

    const snapshot = ({ name, coordinatorName, coordinatorEmail, annualTargets, isActive }) =>
      ({ name, coordinatorName, coordinatorEmail, annualTargets, isActive });
    await logAudit({
      actor: req.user,
      action: 'AREA_UPDATED',
      entityType: 'Area',
      entityId: area._id,
      summary: `Updated committee "${area.name}"${loginPassword ? ' and set the coordinator password' : ''}.`,
      before: snapshot(previous),
      after: snapshot(area),
      ip: req.ip,
    });

    res.json({ area });
  })
);

router.post(
  '/areas/:id/logo',
  uploadLogo.single('logo'),
  asyncHandler(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Select an image file for the area logo.' });
    const area = await Area.findByIdAndUpdate(
      req.params.id,
      { logoUrl: `/uploads/${req.file.filename}` },
      { new: true }
    );
    if (!area) return res.status(404).json({ error: 'Area Committee not found.' });
    await logAudit({
      actor: req.user,
      action: 'AREA_LOGO_UPDATED',
      entityType: 'Area',
      entityId: area._id,
      summary: `Uploaded new logo for ${area.name}.`,
      ip: req.ip,
    });
    res.json({ area });
  })
);

router.post(
  '/areas/:id/cover',
  uploadLogo.single('cover'),
  asyncHandler(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Select an image file for the committee photo.' });
    const area = await Area.findByIdAndUpdate(
      req.params.id,
      { coverImageUrl: `/uploads/${req.file.filename}` },
      { new: true }
    );
    if (!area) return res.status(404).json({ error: 'Area Committee not found.' });
    await logAudit({
      actor: req.user,
      action: 'AREA_COVER_UPDATED',
      entityType: 'Area',
      entityId: area._id,
      summary: `Uploaded committee photo for ${area.name}.`,
      ip: req.ip,
    });
    res.json({ area });
  })
);

router.delete(
  '/areas/:id',
  asyncHandler(async (req, res) => {
    const area = await Area.findByIdAndDelete(req.params.id);
    if (!area) return res.status(404).json({ error: 'Area Committee not found.' });
    await Promise.all([
      ActivityReport.deleteMany({ areaId: area._id }),
      ScoreEntry.deleteMany({ areaId: area._id }),
      Notification.deleteMany({ areaId: area._id }),
      User.updateMany({ areaId: area._id }, { areaId: null }),
      EvaluationConfig.updateMany(
        { 'excellenceAward.areaId': area._id },
        { $set: { 'excellenceAward.areaId': null } }
      ),
    ]);
    await logAudit({
      actor: req.user,
      action: 'AREA_DELETED',
      entityType: 'Area',
      entityId: area._id,
      summary: `Deleted committee "${area.name}" (${area.code}).`,
      ip: req.ip,
    });
    res.json({ ok: true });
  })
);

/* ---------- Report Review & Evaluation ---------- */
// Private feedback follows the author. Only a report the admin filed on a
// committee's behalf may notify the entire committee. Older rows lack the flag.
async function notifyReportOwner(report, alert) {
  const areaId = report.areaId?._id || report.areaId;
  const recipientId = report.submittedBy;
  const committeeReport = areaId && (report.submittedByAdmin ??
    Boolean(await User.exists({ _id: recipientId, role: 'admin' })));
  if (!committeeReport && !recipientId) return;
  await notify({
    recipientRole: 'area',
    areaId,
    recipientId: committeeReport ? null : recipientId,
    ...alert,
  });
}

router.get(
  '/reports/pending-count',
  asyncHandler(async (_req, res) => {
    res.json({ pendingCount: await ActivityReport.countDocuments(pendingReportsFilter) });
  })
);

router.get(
  '/reports/:id',
  asyncHandler(async (req, res) => {
    const report = await ActivityReport.findOne({ _id: req.params.id, ...NOT_ADMIN_LEDGER_FILTER })
      .select('-voters')
      .populate('areaId', 'name code')
      .populate('submittedBy', 'name email phone role')
      .lean();
    if (!report) return res.status(404).json({ error: 'Report not found.' });
    const scores = await ScoreEntry.find({ reportId: report._id }).select('criterionKey pointsAwarded').lean();
    res.json({ report: { ...report, scores } });
  })
);

router.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const filter = req.query.includeLedgers === 'true' ? {} : { ...NOT_ADMIN_LEDGER_FILTER };
    if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
    if (req.query.areaId && req.query.areaId !== 'all') filter.areaId = req.query.areaId;
    if (req.query.month && req.query.month !== 'all') filter.month = req.query.month;
    if (req.query.category && req.query.category !== 'all') filter.categoryKey = req.query.category;

    if (req.query.view === 'queue') {
      const [reports, config, areas] = await Promise.all([
        ActivityReport.find(filter)
          .select(reportSummary)
          .populate('submittedBy', 'name')
          .populate('areaId', 'name')
          .sort({ submittedAt: -1 })
          .lean(),
        getEvalConfig(),
        Area.find({ isActive: true }).select('name code manualRank committeeType').sort({ name: 1 }).lean(),
      ]);
      // Approving without marks and awarding an explicit zero are different decisions.
      const zeroTotals = reports.filter(r => r.status === 'approved' && !r.totalAwardedScore).map(r => r._id);
      const zeroMarks = zeroTotals.length
        ? await ScoreEntry.distinct('reportId', { reportId: { $in: zeroTotals } })
        : [];
      const marked = new Set(zeroMarks.map(String));
      return res.json({
        reports: reports.map(r => ({ ...r, hasMarks: r.totalAwardedScore > 0 || marked.has(String(r._id)) })),
        areas, criteria: config.criteria, currentCycleMonth: config.currentCycleMonth,
      });
    }

    const reports = await ActivityReport.find(filter)
      .select('-voters')
      .populate('submittedBy', 'name email phone role')
      .populate('areaId', 'name nameMl code slug logoColor logoAccent')
      .sort({ status: -1, submittedAt: -1 })
      .lean();

    const reportIds = reports.map((r) => r._id);
    const scores = await ScoreEntry.find({ reportId: { $in: reportIds } }).lean();
    const map = new Map();
    for (const s of scores) {
      const k = String(s.reportId);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(s);
    }

    const config = await getEvalConfig();
    res.json({
      reports: reports.map((r) => ({ ...r, scores: map.get(String(r._id)) || [] })),
      criteria: config.criteria,
    });
  })
);

router.get(
  '/reports/:id/caps',
  asyncHandler(async (req, res) => {
    const report = await ActivityReport.findById(req.params.id).lean();
    if (!report) return res.status(404).json({ error: 'Report not found.' });
    if (!report.areaId) return res.json({ month: report.month, areaId: null, status: report.status, caps: [] });

    const config = await getEvalConfig();
    const existingForReport = await ScoreEntry.find({ reportId: report._id }).lean();

    const caps = await Promise.all(
      config.criteria.map(async (c) => {
        const usage = await getMonthlyCriterionUsage({
          areaId: report.areaId,
          month: report.month,
          criterionKey: c.key,
        });
        const entryOnThisReport = existingForReport.find((e) => e.criterionKey === c.key) || null;
        return {
          ...c,
          usedPoints: usage.usedPoints,
          remainingPoints: usage.remainingPoints,
          entryOnThisReport,
        };
      })
    );

    res.json({ month: report.month, areaId: report.areaId, status: report.status, caps });
  })
);

const reviewSchema = z.object({
  decision: z.enum(['approve', 'reject', 'revision']),
  mark: z.preprocess(
    (value) => value === '' || value === null ? undefined : value,
    z.union([z.number(), z.string().trim().min(1)]).pipe(
      z.coerce.number().min(0, 'Marks cannot be negative.').max(10000, 'Mark is too large.')
    ).optional()
  ),
  feedback: z.string().trim().max(1200).optional().default(''),
  reason: z.string().trim().max(1200).optional().default(''),
  expectedUpdatedAt: z.iso.datetime().optional(),
  replaceScores: z.boolean().optional().default(false),
});

// Both shortcuts and the full review form apply the same decision rules.
router.post(
  ['/reports/:id/review', '/reports/:id/mark'],
  asyncHandler(async (req, res) => {
    const parsed = reviewSchema.safeParse({
      ...(req.path.endsWith('/mark') ? { decision: 'approve' } : {}),
      ...req.body,
    });
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    const { decision, feedback, reason, mark, replaceScores, expectedUpdatedAt } = parsed.data;
    const approved = decision === 'approve';
    const rejected = decision === 'reject';
    const scoring = approved && mark !== undefined;
    if (!approved && mark !== undefined) {
      return res.status(400).json({ error: 'Only approved reports can receive marks.' });
    }
    if (decision === 'revision' && !feedback && !reason) {
      return res.status(400).json({ error: 'Explain what the author should change.' });
    }

    const current = await ActivityReport.findOne({ _id: req.params.id, ...NOT_ADMIN_LEDGER_FILTER })
      .select('-voters').lean();
    if (!current) return res.status(404).json({ error: 'Report not found.' });

    const reportId = current._id;
    const { areaId, categoryKey, month, year, quarter } = current;
    const scores = await ScoreEntry.find({ reportId }).select('criterionKey pointsAwarded').lean();
    const replacesBreakdown = scoring && scores.some((entry) => entry.criterionKey !== categoryKey);
    if (!replaceScores && (replacesBreakdown || (!approved && scores.length))) {
      return res.status(409).json({ error: 'This decision replaces existing marks. Review the current report and confirm the change.' });
    }
    const note = feedback || reason || (rejected ? 'Rejected by the administrator.' : '');
    const status = approved ? 'approved' : rejected ? 'rejected' : 'revision_requested';
    const points = scoring ? Number(mark.toFixed(2)) : approved ? current.totalAwardedScore : 0;

    // Prevent a stale review from approving a different edit or overwriting another decision.
    const report = await ActivityReport.findOneAndUpdate(
      { _id: reportId, updatedAt: expectedUpdatedAt || current.updatedAt },
      {
        status,
        totalAwardedScore: points,
        reviewedBy: req.user._id,
        reviewedByName: req.user.name,
        reviewedAt: new Date(),
        adminFeedback: note || (current.status === 'approved' ? current.adminFeedback : ''),
        rejectionReason: rejected ? note : '',
        revisionNotes: decision === 'revision' ? note : '',
        ...(!approved ? { isBestActivityOfMonth: false, bestActivityMonth: null } : {}),
      },
      { new: true, runValidators: true }
    ).select('-voters');
    if (!report) {
      return res.status(409).json({ error: 'This report has changed. Refresh and review the latest version.' });
    }

    if (scoring) {
      // One entry per report and criterion. Revising a mark keeps its full history.
      await ScoreEntry.findOneAndUpdate(
        { reportId, criterionKey: categoryKey },
        {
          $set: {
            areaId, month, year, quarter,
            maxPoints: Math.max(100, points),
            pointsAwarded: points,
            awardedBy: req.user._id,
            awardedByName: req.user.name,
            comment: note || 'Report marks',
          },
          $push: {
            history: {
              previousPoints: current.totalAwardedScore,
              newPoints: points,
              reason: note || 'Report marks',
              changedBy: req.user._id,
              changedByName: req.user.name,
              changedAt: new Date(),
            },
          },
        },
        { upsert: true, runValidators: true }
      );
      if (replacesBreakdown) await ScoreEntry.deleteMany({ reportId, criterionKey: { $ne: categoryKey } });
    } else if (!approved && scores.length) {
      await ScoreEntry.deleteMany({ reportId });
    }

    const type = scoring ? 'scored' : approved ? 'approved' : rejected ? 'rejected' : 'revision';
    const title = {
      scored: `Marks awarded · ${points}`,
      approved: 'Report approved',
      rejected: 'Report rejected',
      revision: 'Revision requested',
    }[type];
    await notifyReportOwner(report, {
      type,
      title: `${title} · ${report.uniqueId}`,
      message: `${report.title}${note ? ' — ' + note : ''}`,
      link: `/area/reports?report=${reportId}`,
    });
    await Notification.updateMany(
      { recipientRole: 'admin', type: 'submitted', link: `/admin/evaluations?report=${reportId}` },
      { $addToSet: { readBy: req.user._id } }
    );
    await logAudit({
      actor: req.user,
      action: scoring ? 'REPORT_APPROVED_AND_MARKED' : `REPORT_${status.toUpperCase()}`,
      entityType: 'ActivityReport',
      entityId: reportId,
      summary: `${title} · ${report.uniqueId} · ${report.title}`,
      before: { status: current.status, totalAwardedScore: current.totalAwardedScore, scores },
      after: { status, totalAwardedScore: report.totalAwardedScore, feedback: note },
      ip: req.ip,
    });
    res.json({ report, markAwarded: report.totalAwardedScore });
  })
);

const scoreAwardSchema = z.object({
  criterionKey: z.string().trim().min(2),
  pointsAwarded: z.coerce.number().min(0, 'Points cannot be negative.'),
  comment: z.string().trim().max(600).optional().default(''),
});

router.post(
  '/reports/:id/scores',
  asyncHandler(async (req, res) => {
    const parsed = scoreAwardSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });

    const report = await ActivityReport.findById(req.params.id).populate('areaId', 'name');
    if (!report) return res.status(404).json({ error: 'Report not found.' });
    if (!report.areaId) return res.status(400).json({ error: 'Use the review form to mark individual reports.' });

    // Strict PDF rule: ONLY approved reports can be scored
    if (report.status !== 'approved') {
      return res.status(400).json({
        error: 'Approve this report before awarding points. Only approved reports may be scored.',
      });
    }

    // Strict PDF rule: prevent duplicate scoring for same report + criterion
    const duplicate = await ScoreEntry.findOne({ reportId: report._id, criterionKey: parsed.data.criterionKey });
    if (duplicate) {
      return res.status(409).json({
        error: 'Points for this criterion have already been awarded on this report. Use the score update action to revise them.',
      });
    }

    // Strict PDF rule: enforce maximum point cap per criterion per month for this area
    const usage = await getMonthlyCriterionUsage({
      areaId: report.areaId._id || report.areaId,
      month: report.month,
      criterionKey: parsed.data.criterionKey,
    });

    if (parsed.data.pointsAwarded > usage.remainingPoints) {
      return res.status(400).json({
        error: `Exceeds monthly cap for ${usage.criterion.label}. Max: ${usage.maxPoints}, Used: ${usage.usedPoints}, Remaining: ${usage.remainingPoints}.`,
      });
    }

    const beforeLeaderboard = await computeLeaderboard({ period: 'monthly', month: report.month });
    const prevRank = beforeLeaderboard.leaderboard.find(
      (r) => String(r.areaId) === String(report.areaId._id || report.areaId)
    )?.rank;

    const entry = await ScoreEntry.create({
      reportId: report._id,
      areaId: report.areaId._id || report.areaId,
      criterionKey: parsed.data.criterionKey,
      maxPoints: usage.maxPoints,
      pointsAwarded: Number(parsed.data.pointsAwarded.toFixed(2)),
      month: report.month,
      year: report.year,
      quarter: report.quarter,
      awardedBy: req.user._id,
      awardedByName: req.user.name,
      comment: parsed.data.comment,
      history: [
        {
          previousPoints: 0,
          newPoints: Number(parsed.data.pointsAwarded.toFixed(2)),
          reason: parsed.data.comment || 'Initial evaluation score',
          changedBy: req.user._id,
          changedByName: req.user.name,
          changedAt: new Date(),
        },
      ],
    });

    const totalAwardedScore = await recalcReportTotalScore(report._id);

    const afterLeaderboard = await computeLeaderboard({ period: 'monthly', month: report.month });
    const newRank = afterLeaderboard.leaderboard.find(
      (r) => String(r.areaId) === String(report.areaId._id || report.areaId)
    )?.rank;

    await notifyReportOwner(report, {
      type: 'scored',
      title: `Score awarded: ${entry.pointsAwarded} pts`,
      message: `${report.uniqueId} earned ${entry.pointsAwarded}/${usage.maxPoints} in ${usage.criterion.label}.`,
      link: '/area/scores',
    });

    if (prevRank && newRank && newRank !== prevRank) {
      await notify({
        recipientRole: 'area',
        areaId: report.areaId._id || report.areaId,
        type: 'ranking',
        title: `Leaderboard updated: Rank #${newRank}`,
        message: `${report.areaId?.name || 'Your area'} moved from #${prevRank} to #${newRank} for ${report.month}.`,
        link: '/leaderboard',
      });
    }

    await logAudit({
      actor: req.user,
      action: 'SCORE_AWARDED',
      entityType: 'ScoreEntry',
      entityId: entry._id,
      summary: `Awarded ${entry.pointsAwarded}/${usage.maxPoints} for "${usage.criterion.label}" on ${report.uniqueId}.`,
      after: { pointsAwarded: entry.pointsAwarded, criterionKey: entry.criterionKey, reportId: report._id },
      ip: req.ip,
    });

    res.status(201).json({ entry, totalAwardedScore });
  })
);

const scoreUpdateSchema = z.object({
  pointsAwarded: z.coerce.number().min(0),
  reason: z.string().trim().min(3, 'Enter a reason for changing the awarded score.').max(600),
});

router.put(
  '/scores/:entryId',
  asyncHandler(async (req, res) => {
    const parsed = scoreUpdateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });

    const entry = await ScoreEntry.findById(req.params.entryId);
    if (!entry) return res.status(404).json({ error: 'Score entry not found.' });
    const report = await ActivityReport.findOne({ _id: entry.reportId, status: 'approved' })
      .select('areaId submittedBy submittedByAdmin').lean();
    if (!report) {
      return res.status(400).json({ error: 'Only approved reports can receive marks.' });
    }
    if (!report.areaId || !entry.areaId) {
      return res.status(400).json({ error: 'Use the review form to mark individual reports.' });
    }

    const usage = await getMonthlyCriterionUsage({
      areaId: entry.areaId,
      month: entry.month,
      criterionKey: entry.criterionKey,
      excludeEntryId: entry._id,
    });

    if (parsed.data.pointsAwarded > usage.remainingPoints) {
      return res.status(400).json({
        error: `Exceeds monthly cap for ${usage.criterion.label}. Max: ${usage.maxPoints}, Available: ${usage.remainingPoints}.`,
      });
    }

    const previousPoints = entry.pointsAwarded;
    const newPoints = Number(parsed.data.pointsAwarded.toFixed(2));
    entry.pointsAwarded = newPoints;
    entry.comment = parsed.data.reason;
    entry.history.push({
      previousPoints,
      newPoints,
      reason: parsed.data.reason,
      changedBy: req.user._id,
      changedByName: req.user.name,
      changedAt: new Date(),
    });
    await entry.save();

    const totalAwardedScore = await recalcReportTotalScore(entry.reportId);

    await logAudit({
      actor: req.user,
      action: 'SCORE_REVISED',
      entityType: 'ScoreEntry',
      entityId: entry._id,
      summary: `Revised ${usage.criterion.label} score from ${previousPoints} to ${newPoints}. Reason: ${parsed.data.reason}`,
      before: { pointsAwarded: previousPoints },
      after: { pointsAwarded: newPoints, reason: parsed.data.reason },
      ip: req.ip,
    });

    await notifyReportOwner(report, {
      type: 'scored',
      title: `Score revised (${usage.criterion.label})`,
      message: `Updated from ${previousPoints} to ${newPoints} pts. Reason: ${parsed.data.reason}`,
      link: '/area/scores',
    });

    res.json({ entry, totalAwardedScore });
  })
);

router.post(
  '/reports/:id/best-activity',
  asyncHandler(async (req, res) => {
    const report = await ActivityReport.findOne({ _id: req.params.id, ...NOT_ADMIN_LEDGER_FILTER }).populate('areaId', 'name');
    if (!report?.areaId || report.status !== 'approved') {
      return res.status(400).json({ error: 'Only approved committee reports can be selected as Best Activity of the Month.' });
    }

    await ActivityReport.updateMany(
      { month: report.month, isBestActivityOfMonth: true },
      { isBestActivityOfMonth: false, bestActivityMonth: null }
    );

    report.isBestActivityOfMonth = true;
    report.bestActivityMonth = report.month;
    await report.save();

    await notify({
      recipientRole: 'all',
      areaId: report.areaId._id || report.areaId,
      type: 'ranking',
      title: `Best Activity of ${report.month}`,
      message: `"${report.title}" by ${report.areaId?.name || 'Area'} has been selected as Best Activity of the Month.`,
      link: '/works',
    });

    await logAudit({
      actor: req.user,
      action: 'BEST_ACTIVITY_SELECTED',
      entityType: 'ActivityReport',
      entityId: report._id,
      summary: `Selected "${report.title}" (${report.uniqueId}) as Best Activity for ${report.month}.`,
      ip: req.ip,
    });

    res.json({ report });
  })
);

/* ---------- Announcements ---------- */
const announcementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  titleMl: z.string().trim().max(200).optional().default(''),
  body: z.string().trim().min(5).max(2000),
  priority: z.enum(['normal', 'important', 'urgent']).default('normal'),
  pinned: z.boolean().optional().default(false),
  deadlineDate: z.iso.date().optional().nullable(),
});

router.get(
  '/announcements',
  asyncHandler(async (_req, res) => {
    const announcements = await Announcement.find({}).sort({ pinned: -1, createdAt: -1 }).lean();
    res.json({ announcements });
  })
);

router.post(
  '/announcements',
  asyncHandler(async (req, res) => {
    const parsed = announcementSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });

    const announcement = await Announcement.create({
      ...parsed.data,
      deadlineDate: parsed.data.deadlineDate ? new Date(parsed.data.deadlineDate) : null,
      authorId: req.user._id,
      authorName: req.user.name,
    });

    await notify({
      recipientRole: 'all',
      announcementId: announcement._id,
      type: parsed.data.deadlineDate ? 'deadline' : 'announcement',
      title: announcement.title,
      message: parsed.data.deadlineDate
        ? `${announcement.body}\n\nDeadline: ${parsed.data.deadlineDate}`
        : announcement.body,
      link: '/area/notifications',
    });

    await logAudit({
      actor: req.user,
      action: 'ANNOUNCEMENT_PUBLISHED',
      entityType: 'Announcement',
      entityId: announcement._id,
      summary: `Published announcement: "${announcement.title}" (${announcement.priority}).`,
      ip: req.ip,
    });

    res.status(201).json({ announcement });
  })
);

router.delete(
  '/announcements/:id',
  asyncHandler(async (req, res) => {
    const doc = await Announcement.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Announcement not found.' });
    await Notification.deleteMany({ announcementId: doc._id });
    await logAudit({
      actor: req.user,
      action: 'ANNOUNCEMENT_DELETED',
      entityType: 'Announcement',
      entityId: doc._id,
      summary: `Deleted announcement: "${doc.title}".`,
      ip: req.ip,
    });
    res.json({ ok: true });
  })
);

/* ---------- Settings & Excellence Award ---------- */
router.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    const [config, areas] = await Promise.all([
      getEvalConfig(),
      Area.find({ isActive: true }).select('name code slug').sort({ sortOrder: 1 }).lean(),
    ]);
    res.json({ config, areas });
  })
);

router.post(
  '/settings/logo',
  uploadLogo.single('logo'),
  asyncHandler(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Select an image file for the website logo.' });
    const config = await getEvalConfig();
    config.siteLogoUrl = `/uploads/${req.file.filename}`;
    config.updatedBy = req.user._id;
    await config.save();
    await logAudit({
      actor: req.user,
      action: 'SITE_LOGO_UPDATED',
      entityType: 'EvaluationConfig',
      entityId: config._id,
      summary: `Updated main website logo (${req.file.originalname}).`,
      ip: req.ip,
    });
    res.json({ siteLogoUrl: config.siteLogoUrl, config });
  })
);

router.put(
  '/settings',
  asyncHandler(async (req, res) => {
    const config = await getEvalConfig();
    const {
      districtName,
      districtNameMl,
      currentCycleMonth,
      annualCalcMode,
      quarterlyWeights,
      submissionDeadlineDay,
      criteria,
      excellenceAward,
    } = req.body;

    if (criteria) {
      if (!Array.isArray(criteria) || criteria.length === 0) {
        return res.status(400).json({ error: 'Evaluation criteria list cannot be empty.' });
      }
      for (const c of criteria) {
        const pts = Number(c?.maxPoints);
        if (!c?.key || !c?.label || Number.isNaN(pts) || pts < 1 || pts > 100) {
          return res.status(400).json({ error: 'Each criterion needs a key, label, and max points between 1 and 100.' });
        }
      }
      const sum = criteria.reduce((acc, c) => acc + Number(c.maxPoints || 0), 0);
      if (sum !== 100) {
        return res.status(400).json({ error: `Evaluation criteria points must sum to 100 (currently ${sum}).` });
      }
      config.criteria = criteria;
    }

    if (quarterlyWeights) {
      if (!Array.isArray(quarterlyWeights) || quarterlyWeights.length !== 4) {
        return res.status(400).json({ error: 'Quarterly weights must have exactly 4 values.' });
      }
      const numericWeights = quarterlyWeights.map(Number);
      if (numericWeights.some((w) => Number.isNaN(w) || w < 0 || w > 100)) {
        return res.status(400).json({ error: 'Each quarterly weight must be between 0% and 100%.' });
      }
      const wSum = numericWeights.reduce((acc, w) => acc + w, 0);
      if (wSum !== 100) {
        return res.status(400).json({ error: 'Quarterly weights must sum to 100%.' });
      }
      config.quarterlyWeights = numericWeights;
    }

    if (districtName && String(districtName).trim().length >= 2) {
      config.districtName = String(districtName).trim();
    }
    if (districtNameMl !== undefined) config.districtNameMl = String(districtNameMl).trim();
    if (currentCycleMonth) {
      if (!isValidMonthKey(currentCycleMonth)) {
        return res.status(400).json({ error: 'Active cycle month must be in YYYY-MM format.' });
      }
      config.currentCycleMonth = currentCycleMonth.trim();
    }
    if (['monthly_average', 'weighted_quarterly'].includes(annualCalcMode)) {
      config.annualCalcMode = annualCalcMode;
    }
    if (submissionDeadlineDay !== undefined) {
      const day = Number(submissionDeadlineDay);
      if (!Number.isInteger(day) || day < 1 || day > 31) {
        return res.status(400).json({ error: 'Submission deadline day must be a whole number from 1 to 31.' });
      }
      config.submissionDeadlineDay = day;
    }
    if (excellenceAward) {
      const cleanAwardAreaId = excellenceAward.areaId ? String(excellenceAward.areaId).trim() || null : null;
      config.excellenceAward = {
        ...config.excellenceAward?.toObject?.(),
        ...excellenceAward,
        areaId: cleanAwardAreaId,
      };
    }

    config.updatedBy = req.user._id;
    await config.save();

    await logAudit({
      actor: req.user,
      action: 'SETTINGS_UPDATED',
      entityType: 'EvaluationConfig',
      entityId: config._id,
      summary: `Updated evaluation settings (mode: ${config.annualCalcMode}, cycle: ${config.currentCycleMonth}).`,
      ip: req.ip,
    });

    const populated = await getEvalConfig();
    res.json({ config: populated });
  })
);

router.post(
  '/notifications/deadline-reminder',
  asyncHandler(async (req, res) => {
    const config = await getEvalConfig();
    const message =
      req.body.message ||
      `Monthly activity reports for ${config.currentCycleMonth} are due by day ${config.submissionDeadlineDay}. Submit evidence before review locks.`;
    await notify({
      recipientRole: 'area',
      areaId: null,
      type: 'deadline',
      title: `Deadline Reminder — ${config.currentCycleMonth}`,
      message,
      link: '/area/submit',
    });
    await logAudit({
      actor: req.user,
      action: 'DEADLINE_REMINDER_SENT',
      entityType: 'Notification',
      summary: `Sent deadline reminder to all Area Committees: ${message}`,
      ip: req.ip,
    });
    res.json({ ok: true });
  })
);

/* ---------- User & Access Management ---------- */
router.get(
  '/users',
  asyncHandler(async (_req, res) => {
    const [users, areas] = await Promise.all([
      User.find({}).select('-passwordHash -resetTokenHash -resetTokenExpires -sessionVersion').populate('areaId', 'name code slug isActive').sort({ createdAt: -1 }).lean(),
      Area.find({}).select('name code slug isActive').sort({ sortOrder: 1, name: 1 }).lean(),
    ]);
    const activeAdminCount = users.filter((u) => u.role === 'admin' && u.isActive).length;
    res.json({
      users: users.map((u) => ({
        ...u,
        isProtectedPrimary: u.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL,
        isLastActiveAdmin: u.role === 'admin' && u.isActive && activeAdminCount <= 1,
      })),
      areas,
    });
  })
);

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(6),
  role: z.enum(['admin', 'area', 'member']),
  areaId: z.string().optional().nullable(),
  createCommittee: z.boolean().optional().default(false),
  newCommitteeName: z.string().trim().max(120).optional().default(''),
  newCommitteeNameMl: z.string().trim().max(160).optional().default(''),
  newCommitteeCode: z.string().trim().max(10).optional().default(''),
  newCommitteeType: z.string().trim().max(80).optional().default('Area Committee'),
  phone: z.string().trim().optional().default(''),
  designation: z.string().trim().optional().default(''),
});

router.post(
  '/users',
  asyncHandler(async (req, res) => {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });

    const email = parsed.data.email.toLowerCase().trim();
    if (await User.exists({ email })) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    let finalAreaId = parsed.data.areaId || null;
    let createdArea = null;

    if (parsed.data.createCommittee) {
      if (parsed.data.role !== 'area' || parsed.data.newCommitteeName.length < 2) {
        return res.status(400).json({ error: 'A new committee needs a committee name and a coordinator account.' });
      }
      createdArea = await Area.createCommittee({
        name: parsed.data.newCommitteeName,
        nameMl: parsed.data.newCommitteeNameMl || '',
        code: parsed.data.newCommitteeCode,
        committeeType: parsed.data.newCommitteeType || 'Area Committee',
        coordinatorName: parsed.data.name,
        coordinatorEmail: email,
        members: [{ name: parsed.data.name, role: 'Coordinator' }],
      });
      finalAreaId = createdArea._id;
    } else if ((parsed.data.role === 'area' || (parsed.data.role === 'member' && finalAreaId)) &&
        (!finalAreaId || !await Area.exists({ _id: finalAreaId, isActive: true }))) {
      return res.status(400).json({ error: 'Choose an active committee for this account.' });
    }

    let user;
    try {
      user = await User.create({
        name: parsed.data.name,
        email,
        passwordHash: await bcrypt.hash(parsed.data.password, 10),
        role: parsed.data.role,
        areaId: parsed.data.role === 'admin' ? null : finalAreaId,
        phone: parsed.data.phone,
        designation: parsed.data.designation,
        isActive: true,
      });
    } catch (err) {
      if (createdArea?._id) {
        await Area.findByIdAndDelete(createdArea._id).catch(() => {});
      }
      throw err;
    }

    await logAudit({
      actor: req.user,
      action: 'USER_CREATED',
      entityType: 'User',
      entityId: user._id,
      summary: `Admin created account ${user.email} (${user.role})${createdArea ? ` and created committee "${createdArea.name}"` : ''}.`,
      ip: req.ip,
    });

    res.status(201).json({ user: user.toSafeJSON(), createdArea });
  })
);

const updateUserSchema = z.object({
  role: createUserSchema.shape.role.optional(),
  areaId: createUserSchema.shape.areaId,
  isActive: z.boolean().optional(),
  newPassword: z.string().optional(),
  name: createUserSchema.shape.name.optional(),
  phone: z.string().trim().optional(),
  designation: z.string().trim().optional(),
});

router.put(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User account not found.' });

    const isPrimary = user.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL;
    const isSelf = String(user._id) === String(req.user._id);
    const parsed = updateUserSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    const { role, areaId, isActive, newPassword, name, phone, designation } = parsed.data;

    if (newPassword !== undefined && newPassword !== '' && String(newPassword).length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }

    const activeAdmins = await User.countDocuments({ role: 'admin', isActive: true });
    const wouldDemote = role && role !== 'admin' && user.role === 'admin';
    const wouldDeactivate = isActive === false && user.isActive && user.role === 'admin';

    if (isPrimary && (wouldDemote || wouldDeactivate)) {
      return res.status(403).json({
        error: 'The primary administrator cannot be demoted or suspended.',
      });
    }
    if (isSelf && (wouldDemote || wouldDeactivate)) {
      return res.status(400).json({
        error: 'You cannot demote or suspend your own currently signed-in admin account.',
      });
    }
    if ((wouldDemote || wouldDeactivate) && activeAdmins <= 1) {
      return res.status(400).json({
        error: 'Cannot demote or suspend the last active Admin account.',
      });
    }

    const originalRole = user.role;
    if (role) user.role = role;
    if (user.role === 'admin') user.areaId = null;
    else if (areaId !== undefined) user.areaId = areaId || null;
    if (typeof isActive === 'boolean') user.isActive = isActive;
    if (user.requiresArea && user.isActive && (areaId !== undefined || role || isActive)) {
      if (!user.areaId || !await Area.exists({ _id: user.areaId, isActive: true })) {
        return res.status(400).json({ error: 'Choose an active committee before granting access.' });
      }
    }
    if (name) user.name = String(name).trim();
    if (phone !== undefined) user.phone = String(phone).trim();
    if (designation !== undefined) user.designation = String(designation).trim();
    if (newPassword && String(newPassword).length >= 6) {
      user.passwordHash = await bcrypt.hash(String(newPassword), 10);
      user.resetTokenHash = null;
      user.resetTokenExpires = null;
    }
    // Freeze the old authorship before changing roles. Promoting a member
    // must not turn earlier submissions into committee-wide admin reports.
    if (user.role !== originalRole) {
      await ActivityReport.updateMany(
        { submittedBy: user._id, submittedByAdmin: { $exists: false } },
        { $set: { submittedByAdmin: originalRole === 'admin' } },
        { timestamps: false }
      );
    }
    await user.save();

    await logAudit({
      actor: req.user,
      action: 'USER_UPDATED',
      entityType: 'User',
      entityId: user._id,
      summary: `Updated account ${user.email} (role: ${user.role}, active: ${user.isActive}${newPassword ? ', password reset' : ''}).`,
      ip: req.ip,
    });

    res.json({ user: user.toSafeJSON() });
  })
);

router.delete(
  '/users/:id',
  asyncHandler(async (req, res) => {
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ error: 'You cannot delete your own active admin account.' });
    }
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'User account not found.' });

    if (target.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL) {
      return res.status(403).json({
        error: 'The primary administrator cannot be deleted.',
      });
    }
    if (target.role === 'admin' && target.isActive) {
      const activeAdmins = await User.countDocuments({ role: 'admin', isActive: true });
      if (activeAdmins <= 1) {
        return res.status(400).json({ error: 'Cannot delete the last active Admin account.' });
      }
    }

    const deleted = await User.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'User account not found.' });
    await logAudit({
      actor: req.user,
      action: 'USER_DELETED',
      entityType: 'User',
      entityId: deleted._id,
      summary: `Removed user account ${deleted.email}.`,
      ip: req.ip,
    });
    res.json({ ok: true });
  })
);

/* ---------- Direct Admin Rank Assignment ---------- */
router.post(
  '/rankings/assign',
  asyncHandler(async (req, res) => {
    const assignments = Array.isArray(req.body.assignments) ? req.body.assignments : [];
    for (const item of assignments) {
      if (!item.areaId) continue;
      const val =
        item.manualRank === '' || item.manualRank === null || item.manualRank === undefined
          ? null
          : Number(item.manualRank);
      if (val !== null && (!Number.isInteger(val) || val < 1)) {
        return res.status(400).json({ error: 'Rank must be a positive whole number (1, 2, 3, …) or empty for auto.' });
      }
      await Area.findByIdAndUpdate(item.areaId, { manualRank: val });
    }

    await notify({
      recipientRole: 'all',
      type: 'ranking',
      title: 'Official Rankings Updated',
      message: 'The administrator updated the official committee rankings.',
      link: '/leaderboard',
    });

    await logAudit({
      actor: req.user,
      action: 'ADMIN_RANKS_ASSIGNED',
      entityType: 'Area',
      summary: `Admin updated manual ranks for ${assignments.length} committee(s).`,
      ip: req.ip,
    });

    res.json({ ok: true });
  })
);

/* ---------- Direct Admin Score Set for Any Area Committee ---------- */
router.post(
  '/areas/:areaId/scores',
  asyncHandler(async (req, res) => {
    const area = await Area.findById(req.params.areaId).select('name code');
    if (!area) return res.status(404).json({ error: 'Area Committee not found.' });

    const config = await getEvalConfig();
    const month = req.body.month || config.currentCycleMonth;
    if (!isValidMonthKey(month)) {
      return res.status(400).json({ error: 'Month must be in YYYY-MM format (e.g., 2026-12).' });
    }
    const year = Number(month.split('-')[0]);
    const quarter = getQuarterFromMonth(month);
    const pointsMap = req.body.scores || {};
    const comment = String(req.body.comment || 'Official committee score set by the administrator').trim();
    if (!config.criteria.some(({ key }) => pointsMap[key] !== undefined && pointsMap[key] !== '')) {
      return res.status(400).json({ error: 'Enter at least one score.' });
    }

    // Validate caps before writing
    for (const c of config.criteria) {
      if (pointsMap[c.key] === undefined || pointsMap[c.key] === '') continue;
      const val = Number(pointsMap[c.key]);
      if (Number.isNaN(val) || val < 0 || val > c.maxPoints) {
        return res.status(400).json({
          error: `Score for "${c.label}" must be between 0 and ${c.maxPoints}.`,
        });
      }
    }

    // Reuse or create a single official monthly evaluation report ledger for this area+month
    let ledgerReport = await ActivityReport.findOne({
      areaId: area._id,
      month,
      uniqueId: /^AC-ADMIN-/,
    });
    if (!ledgerReport) {
      ledgerReport = await ActivityReport.create({
        uniqueId: `AC-ADMIN-${month}-${area.code}`,
        areaId: area._id,
        submittedBy: req.user._id,
        submittedByAdmin: true,
        title: `${area.name} — Official ${month} Evaluation`,
        categoryKey: 'programme_implementation',
        eventDate: new Date(`${month}-15T10:00:00Z`),
        month,
        year,
        quarter,
        description: comment,
        participationCount: 0,
        organizers: 'Twalaba Wing',
        venue: 'Administrator portal',
        status: 'approved',
        reviewedBy: req.user._id,
        reviewedByName: req.user.name,
        reviewedAt: new Date(),
        adminFeedback: comment,
      });
    }

    // Upsert each criterion score entry cleanly and track revision history
    for (const c of config.criteria) {
      if (pointsMap[c.key] === undefined || pointsMap[c.key] === '') continue;
      const pts = Number(Number(pointsMap[c.key]).toFixed(2));
      const existing = await ScoreEntry.findOne({ reportId: ledgerReport._id, criterionKey: c.key });
      if (existing) {
        const prev = existing.pointsAwarded;
        if (prev !== pts) {
          existing.pointsAwarded = pts;
          existing.comment = comment;
          existing.history.push({
            previousPoints: prev,
            newPoints: pts,
            reason: comment,
            changedBy: req.user._id,
            changedByName: req.user.name,
            changedAt: new Date(),
          });
          await existing.save();
        }
      } else {
        await ScoreEntry.create({
          reportId: ledgerReport._id,
          areaId: area._id,
          criterionKey: c.key,
          maxPoints: c.maxPoints,
          pointsAwarded: pts,
          month,
          year,
          quarter,
          awardedBy: req.user._id,
          awardedByName: req.user.name,
          comment,
          history: [
            {
              previousPoints: 0,
              newPoints: pts,
              reason: comment,
              changedBy: req.user._id,
              changedByName: req.user.name,
              changedAt: new Date(),
            },
          ],
        });
      }
    }

    const total = await recalcReportTotalScore(ledgerReport._id);

    await notify({
      recipientRole: 'area',
      areaId: area._id,
      type: 'ranking',
      title: `Official score published for ${month}`,
      message: `The administrator set the official score for ${area.name} to ${total.toFixed(1)} / 100 for ${month}.`,
      link: '/leaderboard',
    });

    await logAudit({
      actor: req.user,
      action: 'ADMIN_AREA_SCORE_SET',
      entityType: 'ScoreEntry',
      entityId: ledgerReport._id,
      summary: `Set official ${month} score for ${area.name} (${total.toFixed(1)} / 100).`,
      ip: req.ip,
    });

    res.json({ ok: true, totalScore: total, reportId: ledgerReport._id });
  })
);

/* ---------- Direct Admin Score Clear for Any Area Committee ---------- */
router.delete(
  '/areas/:areaId/scores',
  asyncHandler(async (req, res) => {
    const config = await getEvalConfig();
    const month = req.query.month || config.currentCycleMonth;
    if (!isValidMonthKey(month)) return res.status(400).json({ error: 'Choose a valid month.' });
    const ledgerFilter = { areaId: req.params.areaId, month, uniqueId: /^AC-ADMIN-/ };
    const ledgerIds = await ActivityReport.distinct('_id', ledgerFilter);
    const deleted = await ScoreEntry.deleteMany({ reportId: { $in: ledgerIds } });
    await ActivityReport.updateMany(ledgerFilter, { totalAwardedScore: 0 });
    await logAudit({
      actor: req.user,
      action: 'ADMIN_AREA_SCORE_CLEARED',
      entityType: 'ScoreEntry',
      entityId: req.params.areaId,
      summary: `Cleared ${deleted.deletedCount} official score entries for ${month}.`,
      ip: req.ip,
    });
    res.json({ ok: true, removed: deleted.deletedCount });
  })
);

/* ---------- Admin Submit / Send Report for Any Area ---------- */
const adminReportSchema = z.object({
  areaId: z.string().min(1, 'Select an Area Committee.'),
  title: z.string().trim().min(3).max(180),
  titleMl: z.string().trim().max(220).optional().default(''),
  categoryKey: z.string().trim().min(2),
  eventDate: z.string().min(4),
  description: z.string().trim().min(8).max(4000),
  impactSummary: z.string().trim().max(1200).optional().default(''),
  participationCount: z.coerce.number().int().min(0),
  organizers: z.string().trim().min(2).max(400),
  venue: z.string().trim().min(2).max(300),
  autoApprove: z.union([z.boolean(), z.string()]).optional().default(true),
});

router.post(
  '/reports',
  receiveReportEvidence,
  asyncHandler(async (req, res) => {
    const parsed = adminReportSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    const area = await Area.findById(parsed.data.areaId).select('name');
    if (!area) {
      return res.status(404).json({ error: 'Area Committee not found.' });
    }

    const eventDate = new Date(parsed.data.eventDate);
    if (Number.isNaN(eventDate.getTime())) {
      return res.status(400).json({ error: 'Invalid event date.' });
    }

    const month = getMonthKey(eventDate);
    const year = Number(month.split('-')[0]);
    const quarter = getQuarterFromMonth(month);
    const evidence = buildEvidenceRecords(req.files || [], req.body.captions || []);
    const shouldApprove = parsed.data.autoApprove === true || parsed.data.autoApprove === 'true';

    const report = await createActivityReport({
      areaId: area._id,
      submittedBy: req.user._id,
      submittedByAdmin: true,
      title: parsed.data.title,
      titleMl: parsed.data.titleMl,
      categoryKey: parsed.data.categoryKey,
      eventDate,
      month,
      year,
      quarter,
      description: parsed.data.description,
      impactSummary: parsed.data.impactSummary,
      participationCount: parsed.data.participationCount,
      organizers: parsed.data.organizers,
      venue: parsed.data.venue,
      evidence,
      submittedAt: new Date(),
      status: shouldApprove ? 'approved' : 'submitted',
      reviewedBy: shouldApprove ? req.user._id : null,
      reviewedByName: shouldApprove ? req.user.name : '',
      reviewedAt: shouldApprove ? new Date() : null,
      adminFeedback: shouldApprove ? 'Added by the administrator.' : '',
    });
    const { uniqueId } = report;

    await notify({
      recipientRole: 'area',
      areaId: area._id,
      type: shouldApprove ? 'approved' : 'submitted',
      title: `Administrator sent report ${uniqueId}`,
      message: `"${report.title}" was recorded for ${area.name}${shouldApprove ? ' and marked approved.' : '.'}`,
      link: `/area/reports?report=${report._id}`,
    });

    await logAudit({
      actor: req.user,
      action: 'ADMIN_REPORT_SENT',
      entityType: 'ActivityReport',
      entityId: report._id,
      summary: `Admin submitted ${uniqueId} ("${report.title}") for ${area.name}.`,
      ip: req.ip,
    });

    res.status(201).json({ report });
  })
);

/* ---------- Custom Targeted Notifications & Official Report Dispatch ---------- */
const notificationId = z.string().regex(/^[a-f0-9]{24}$/i, 'Choose a valid recipient.');
const sendNotificationSchema = z.strictObject({
  title: z.string().trim().min(3, 'Enter a title with at least 3 characters.').max(160),
  message: z.string().trim().min(5, 'Enter a message with at least 5 characters.').max(2000),
  type: z.enum(['announcement', 'deadline', 'ranking', 'submitted', 'approved']).default('announcement'),
  recipientRole: z.enum(['all', 'area', 'admin']).optional(),
  areaId: notificationId.nullish(),
  recipientId: notificationId.nullish(),
  link: z.string().max(500).regex(/^\/(?!\/)[a-z0-9/?=&_-]*$/i, 'Choose a page in this portal.').optional(),
});

router.post(
  '/notifications/send',
  asyncHandler(async (req, res) => {
    const parsed = sendNotificationSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    const { title, message, type, areaId, recipientId, recipientRole, link } = parsed.data;

    // Older clients sent areaId: null for the "all" option. A missing,
    // conflicting or invalid target must never silently become a broadcast.
    const legacyAll = areaId === null && recipientId === undefined && recipientRole === undefined;
    const targeted = Boolean(areaId || recipientId);
    if ((areaId && recipientId) || (targeted && recipientRole && recipientRole !== 'area') ||
        (!targeted && !legacyAll && recipientRole !== 'all' && recipientRole !== 'admin')) {
      return res.status(400).json({ error: 'Choose one audience for the notification.' });
    }
    if (areaId && !await Area.exists({ _id: areaId, isActive: true })) {
      return res.status(400).json({ error: 'Choose an active committee.' });
    }
    if (recipientId) {
      const user = await User.findOne({ _id: recipientId, isActive: true, role: { $in: ['member', 'area'] } })
        .select('role areaId').lean();
      if (!user || (user.areaId ? !await Area.exists({ _id: user.areaId, isActive: true }) : user.role !== 'member')) {
        return res.status(400).json({ error: 'Choose an active user.' });
      }
    }

    const doc = await notify({
      recipientRole: targeted ? 'area' : recipientRole || 'all',
      recipientId,
      areaId,
      type,
      title,
      message,
      link: link || (type === 'ranking' ? '/leaderboard' : recipientRole === 'admin' ? '/admin/announcements?tab=alerts' : '/area/notifications'),
    });
    if (!doc) return res.status(500).json({ error: 'The notification could not be sent. Try again.' });

    await logAudit({
      actor: req.user,
      action: 'NOTIFICATION_SENT',
      entityType: 'Notification',
      entityId: doc?._id || '',
      summary: `Sent notification "${title}" to ${recipientId ? `user ${recipientId}` : areaId ? `area ${areaId}` : doc.recipientRole}.`,
      ip: req.ip,
    });

    res.status(201).json({ notification: doc });
  })
);

router.post(
  '/reports/dispatch-summary',
  asyncHandler(async (req, res) => {
    const period = ['monthly', 'quarterly', 'overall'].includes(req.body.period) ? req.body.period : 'monthly';
    const data = await computeLeaderboard({ period });
    const top = data.leaderboard[0];
    const summaryText =
      req.body.note?.trim() ||
      `Official ${period} performance report published (${data.leaderboard.length} committees ranked). Leader: ${top?.name || '—'} (${top?.score ?? 0}/100). Open Leaderboard to download PDF or Excel.`;

    const doc = await notify({
      recipientRole: req.body.areaId ? 'area' : 'all',
      areaId: req.body.areaId || null,
      type: 'ranking',
      title: `Official ${period.toUpperCase()} Report Published`,
      message: summaryText,
      link: '/leaderboard',
    });

    await logAudit({
      actor: req.user,
      action: 'OFFICIAL_REPORT_DISPATCHED',
      entityType: 'Notification',
      entityId: doc?._id || '',
      summary: `Dispatched ${period} official summary report notification.`,
      ip: req.ip,
    });

    res.status(201).json({ ok: true, notification: doc });
  })
);

/* ---------- Help Requests Inbox ---------- */
router.get(
  '/help-requests',
  asyncHandler(async (req, res) => {
    const openCount = await HelpRequest.countDocuments({ status: 'open' });
    if (req.query.countOnly === '1') return res.json({ openCount });
    const filter = {};
    if (typeof req.query.request === 'string' && req.query.request) filter._id = req.query.request;
    if (['open', 'resolved'].includes(req.query.status)) filter.status = req.query.status;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const size = 20;
    const requests = await HelpRequest.find(filter)
      .sort({ status: 1, createdAt: -1 })
      .skip((page - 1) * size)
      .limit(size + 1)
      .lean();
    res.json({ requests: requests.slice(0, size), hasMore: requests.length > size, openCount });
  })
);

router.post(
  '/help-requests/:id/resolve',
  asyncHandler(async (req, res) => {
    const reply = z.string().trim().min(1, 'Enter your reply.').max(2000).safeParse(req.body.adminReply);
    if (!reply.success) return res.status(400).json({ error: reply.error.issues[0].message });
    const doc = await HelpRequest.findOneAndUpdate(
      { _id: req.params.id, status: 'open' },
      {
        status: 'resolved',
        adminReply: reply.data,
        resolvedBy: req.user._id,
        resolvedAt: new Date(),
      },
      { new: true }
    );
    if (!doc) return res.status(404).json({ error: 'This request has already been resolved or removed.' });
    if (doc.requesterId) {
      await notify({
        recipientRole: 'area',
        recipientId: doc.requesterId,
        type: 'help',
        title: `Reply to your request: ${doc.subject}`,
        message: doc.adminReply,
        link: `/help?request=${doc._id}`,
      });
    }
    await Notification.updateOne(
      { recipientRole: 'admin', type: 'help', link: `/admin/announcements?tab=inbox&request=${doc._id}` },
      { $addToSet: { readBy: req.user._id } }
    );
    await logAudit({
      actor: req.user,
      action: 'HELP_REQUEST_RESOLVED',
      entityType: 'HelpRequest',
      entityId: doc._id,
      summary: `Resolved help request "${doc.subject}" from ${doc.name}.`,
      ip: req.ip,
    });
    res.json({ request: doc });
  })
);

/* ---------- Audit Logs, Backups & Exports ---------- */
router.get(
  '/audit-logs',
  asyncHandler(async (req, res) => {
    const filter = req.query.includeLedgers === 'true' ? {} : { ...NOT_ADMIN_LEDGER_FILTER };
    if (req.query.entityType && req.query.entityType !== 'all') {
      filter.entityType = req.query.entityType;
    }
    const logs = await AuditLog.find(filter).sort({ createdAt: -1 }).limit(150).lean();
    res.json({ logs });
  })
);

router.get(
  '/backups',
  asyncHandler(async (_req, res) => {
    const backups = await BackupRecord.find({}).sort({ createdAt: -1 }).limit(30).lean();
    res.json({ backups });
  })
);

router.post(
  '/backups',
  asyncHandler(async (req, res) => {
    const backup = await createDatabaseBackup({ trigger: 'manual', actor: req.user });
    res.status(201).json({ backup });
  })
);

router.get(
  '/backups/:filename/download',
  asyncHandler(async (req, res) => {
    const safeName = path.basename(req.params.filename);
    if (!/^area-connect-backup-[A-Za-z0-9._-]+\.json$/.test(safeName)) {
      return res.status(400).json({ error: 'Invalid backup filename.' });
    }
    const fullPath = path.join(env.backupsDir, safeName);
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'Backup file not found.' });
    }
    res.download(fullPath, safeName);
  })
);

router.get(
  '/exports/audit-csv',
  asyncHandler(async (_req, res) => {
    const csv = await generateAuditCSV();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="area-connect-audit-log.csv"');
    res.send(csv);
  })
);

router.get(
  '/exports/pdf',
  asyncHandler(async (req, res) => {
    const period = ['monthly', 'quarterly', 'overall'].includes(req.query.period) ? req.query.period : 'monthly';
    const pdf = await generateLeaderboardPDF({
      period,
      month: req.query.month || undefined,
      quarter: req.query.quarter || undefined,
      year: req.query.year || undefined,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="area-connect-official-${period}.pdf"`);
    res.send(pdf);
  })
);

router.get(
  '/exports/excel',
  asyncHandler(async (req, res) => {
    const period = ['monthly', 'quarterly', 'overall'].includes(req.query.period) ? req.query.period : 'monthly';
    const xlsx = await generateLeaderboardExcel({
      period,
      month: req.query.month || undefined,
      quarter: req.query.quarter || undefined,
      year: req.query.year || undefined,
    });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="area-connect-official-${period}.xlsx"`);
    res.send(xlsx);
  })
);

export default router;
