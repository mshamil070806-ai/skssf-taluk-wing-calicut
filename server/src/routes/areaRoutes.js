import { Router } from 'express';
import { z } from 'zod';
import { Area } from '../models/Area.js';
import { ActivityReport } from '../models/ActivityReport.js';
import { ScoreEntry } from '../models/ScoreEntry.js';
import { Announcement } from '../models/Announcement.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { receiveReportEvidence } from '../middleware/upload.js';
import { env } from '../config/env.js';
import { buildEvidenceRecords } from '../services/storageService.js';
import { NOT_ADMIN_LEDGER_FILTER, getMonthKey, getQuarterFromMonth } from '../config/constants.js';
import { computeLeaderboard, createActivityReport, getEvalConfig } from '../services/scoringService.js';
import { notify, notificationFeed, mountNotificationRoutes } from '../services/notificationService.js';
import { logAudit } from '../services/auditService.js';

const router = Router();
router.use(authenticate, requireRole('area', 'member', 'admin'));

function resolveAreaId(req) {
  if (req.user.role === 'area' || req.user.role === 'member') return req.user.areaId;
  return req.query.areaId || req.body?.areaId || req.user.areaId;
}

const reportSchema = z.object({
  title: z.string().trim().min(2, 'Project / report name must be at least 2 characters.').max(180),
  titleMl: z.string().trim().max(220).optional().default(''),
  categoryKey: z.string().trim().optional().default('programme_implementation'),
  eventDate: z.iso.date('Select a valid activity date.'),
  expectedUpdatedAt: z.iso.datetime().optional(),
  description: z.string().trim().min(5, 'Provide a brief description (5+ characters).').max(4000),
  impactSummary: z.string().trim().max(1200).optional().default(''),
  participationCount: z.coerce.number().int().min(0, 'Participation count must be 0 or more.').optional().default(0),
  organizers: z.string().trim().max(400).optional().default(''),
  venue: z.string().trim().max(300).optional().default(''),
});

router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const areaId = resolveAreaId(req);
    if (!areaId) {
      return res.status(400).json({ error: 'No Area Committee is assigned to this account.' });
    }

    const [area, config, monthlyData, overallData, reports, scores, announcements, alerts] =
      await Promise.all([
        Area.findById(areaId).lean(),
        getEvalConfig(),
        computeLeaderboard({ period: 'monthly' }),
        computeLeaderboard({ period: 'overall' }),
        ActivityReport.find({ areaId, ...NOT_ADMIN_LEDGER_FILTER }).sort({ submittedAt: -1 }).lean(),
        ScoreEntry.find({ areaId }).populate('reportId', 'uniqueId title').sort({ createdAt: -1 }).lean(),
        Announcement.find({ published: true }).sort({ pinned: -1, createdAt: -1 }).limit(4).lean(),
        notificationFeed(req.user, 20),
      ]);

    if (!area) {
      return res.status(404).json({ error: 'The assigned Area Committee no longer exists. Contact District Admin.' });
    }

    const monthlyRow = monthlyData.leaderboard.find((r) => String(r.areaId) === String(areaId));
    const overallRow = overallData.leaderboard.find((r) => String(r.areaId) === String(areaId));

    const counts = {
      total: reports.length,
      submitted: reports.filter((r) => r.status === 'submitted').length,
      revision_requested: reports.filter((r) => r.status === 'revision_requested').length,
      approved: reports.filter((r) => r.status === 'approved').length,
      rejected: reports.filter((r) => r.status === 'rejected').length,
    };

    const approvedParticipants = reports
      .filter((r) => r.status === 'approved')
      .reduce((sum, r) => sum + (r.participationCount || 0), 0);

    // Monthly score history series
    const monthTotals = new Map();
    for (const s of scores) {
      monthTotals.set(s.month, Number(((monthTotals.get(s.month) || 0) + s.pointsAwarded).toFixed(1)));
    }
    const scoreHistory = [...monthTotals.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, score]) => ({ month, score }));

    res.json({
      area,
      config: {
        currentCycleMonth: config.currentCycleMonth,
        submissionDeadlineDay: config.submissionDeadlineDay,
        criteria: config.criteria,
      },
      summary: {
        currentRank: monthlyRow?.rank ?? null,
        totalAreas: monthlyData.leaderboard.length,
        monthlyScore: monthlyRow?.score ?? 0,
        previousScore: monthlyRow?.previousScore ?? 0,
        delta: monthlyRow?.delta ?? 0,
        overallScore: overallRow?.score ?? 0,
        criteriaBreakdown: monthlyRow?.criteriaBreakdown || {},
        approvedParticipants,
        counts,
      },
      scoreHistory,
      recentReports: reports.slice(0, 6),
      announcements,
      ...alerts,
    });
  })
);

router.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const areaId = resolveAreaId(req);
    const filter = { areaId, ...NOT_ADMIN_LEDGER_FILTER };
    if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
    if (req.query.category && req.query.category !== 'all') filter.categoryKey = req.query.category;
    if (req.query.month && req.query.month !== 'all') filter.month = req.query.month;

    const reports = await ActivityReport.find(filter).select('-voters').sort({ submittedAt: -1 }).lean();
    const reportIds = reports.map((r) => r._id);
    const scores = await ScoreEntry.find({ reportId: { $in: reportIds } }).lean();

    const scoresByReport = new Map();
    for (const s of scores) {
      const k = String(s.reportId);
      if (!scoresByReport.has(k)) scoresByReport.set(k, []);
      scoresByReport.get(k).push(s);
    }

    res.json({
      reports: reports.map((r) => ({
        ...r,
        scores: scoresByReport.get(String(r._id)) || [],
      })),
    });
  })
);

router.get(
  '/reports/options',
  asyncHandler(async (req, res) => {
    const filter = req.user.role === 'admin' ? {} : { _id: req.user.areaId };
    const [config, areas] = await Promise.all([
      getEvalConfig(),
      Area.find({ ...filter, isActive: true }).select('name code').sort({ name: 1 }).lean(),
    ]);
    res.json({ criteria: config.criteria, areas, maxUploadMb: env.maxUploadMb });
  })
);

router.get(
  '/reports/:id',
  asyncHandler(async (req, res) => {
    const report = await ActivityReport.findOne({ _id: req.params.id, ...NOT_ADMIN_LEDGER_FILTER })
      .select('-voters').populate('areaId', 'name nameMl code slug').lean();
    if (!report) return res.status(404).json({ error: 'Activity report not found.' });
    if ((req.user.role === 'area' || req.user.role === 'member') && String(report.areaId?._id || report.areaId) !== String(req.user.areaId)) {
      return res.status(403).json({ error: 'You can only view reports from your own Area Committee.' });
    }
    const scores = await ScoreEntry.find({ reportId: report._id }).lean();
    res.json({ report, scores });
  })
);

router.post(
  '/reports',
  receiveReportEvidence,
  asyncHandler(async (req, res) => {
    const areaId = resolveAreaId(req);
    if (!areaId) {
      return res.status(400).json({ error: 'Area Committee ID is required.' });
    }

    const parsed = reportSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    const config = await getEvalConfig();
    const safeCategoryKey = config.criteria.some((c) => c.key === parsed.data.categoryKey)
      ? parsed.data.categoryKey
      : (config.criteria[0]?.key || 'programme_implementation');

    const eventDate = new Date(parsed.data.eventDate);
    if (Number.isNaN(eventDate.getTime())) {
      return res.status(400).json({ error: 'Invalid event date.' });
    }

    const month = getMonthKey(eventDate);
    const year = Number(month.split('-')[0]);
    const quarter = getQuarterFromMonth(month);
    const evidence = buildEvidenceRecords(req.files || [], req.body.captions || []);
    const area = await Area.findOne({ _id: areaId, isActive: true }).select('name code');
    if (!area) {
      return res.status(403).json({ error: 'Your committee is unavailable. Please contact the administrator.' });
    }

    const report = await createActivityReport({
      areaId,
      submittedBy: req.user._id,
      title: parsed.data.title,
      titleMl: parsed.data.titleMl,
      categoryKey: safeCategoryKey,
      eventDate,
      month,
      year,
      quarter,
      description: parsed.data.description,
      impactSummary: parsed.data.impactSummary,
      participationCount: parsed.data.participationCount || 0,
      organizers: parsed.data.organizers || area?.name || 'Committee',
      venue: parsed.data.venue || '—',
      evidence,
      submittedAt: new Date(),
      status: 'submitted',
    });
    const { uniqueId } = report;

    await notify({
      recipientRole: 'admin',
      areaId,
      type: 'submitted',
      title: `New report submitted by ${area?.name || 'Area'}`,
      message: `${uniqueId} — ${report.title} (${report.participationCount} participants) is ready for review.`,
      link: `/admin/evaluations?report=${report._id}`,
    });

    await logAudit({
      actor: req.user,
      action: 'REPORT_SUBMITTED',
      entityType: 'ActivityReport',
      entityId: report._id,
      summary: `Submitted ${uniqueId}: "${report.title}" for ${area?.name || 'Area'} (${evidence.length} files).`,
      ip: req.ip,
    });

    res.status(201).json({ report });
  })
);

router.put(
  '/reports/:id',
  receiveReportEvidence,
  asyncHandler(async (req, res) => {
    const report = await ActivityReport.findOne({ _id: req.params.id, ...NOT_ADMIN_LEDGER_FILTER }).select('-voters');
    if (!report) {
      return res.status(404).json({ error: 'Activity report not found.' });
    }

    if ((req.user.role === 'area' || req.user.role === 'member') && String(report.areaId) !== String(req.user.areaId)) {
      return res.status(403).json({ error: 'You can only edit reports from your own Area Committee.' });
    }

    if (!['submitted', 'revision_requested'].includes(report.status)) {
      return res.status(400).json({
        error: `Reports marked "${report.status}" cannot be edited. Only pending or revision-requested reports allow changes.`,
      });
    }

    if (!await Area.exists({ _id: report.areaId, isActive: true })) {
      return res.status(403).json({ error: 'Your committee is unavailable. Please contact the administrator.' });
    }

    const parsed = reportSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    const before = {
      title: report.title,
      categoryKey: report.categoryKey,
      eventDate: report.eventDate,
      participationCount: report.participationCount,
      status: report.status,
    };

    const eventDate = new Date(parsed.data.eventDate);
    if (Number.isNaN(eventDate.getTime())) {
      return res.status(400).json({ error: 'Invalid event date.' });
    }

    const config = await getEvalConfig();
    const safeCategoryKey = config.criteria.some((c) => c.key === parsed.data.categoryKey)
      ? parsed.data.categoryKey
      : report.categoryKey;

    const month = getMonthKey(eventDate);
    report.title = parsed.data.title;
    report.titleMl = parsed.data.titleMl;
    report.categoryKey = safeCategoryKey;
    report.eventDate = eventDate;
    report.month = month;
    report.year = Number(month.split('-')[0]);
    report.quarter = getQuarterFromMonth(month);
    report.description = parsed.data.description;
    report.impactSummary = parsed.data.impactSummary;
    report.participationCount = parsed.data.participationCount;
    report.organizers = parsed.data.organizers || report.organizers || 'Committee';
    report.venue = parsed.data.venue || '—';

    // Handle optional removal of existing evidence filenames
    if (req.body.keepEvidence) {
      try {
        const keep = JSON.parse(req.body.keepEvidence);
        if (!Array.isArray(keep)) throw new Error('Invalid evidence list.');
        const keepSet = new Set(keep);
        report.evidence = report.evidence.filter((e) => keepSet.has(e.filename));
      } catch {
        return res.status(400).json({ error: 'Could not read the attachment list. Refresh and try again.' });
      }
    }

    if (req.files && req.files.length > 0) {
      const remainingSlots = Math.max(0, 8 - report.evidence.length);
      if (req.files.length > remainingSlots) {
        return res.status(400).json({ error: 'You can attach up to 8 files per report.' });
      }
      const added = buildEvidenceRecords(req.files, req.body.captions || []);
      report.evidence.push(...added);
    }

    const wasRevision = report.status === 'revision_requested';
    report.$where = { status: report.status, updatedAt: parsed.data.expectedUpdatedAt ? new Date(parsed.data.expectedUpdatedAt) : report.updatedAt };
    report.status = 'submitted';
    if (wasRevision) {
      report.submittedAt = new Date();
      report.revisionNotes = '';
      report.adminFeedback = '';
    }
    report.editHistory.push({
      editedBy: req.user._id,
      editedByName: req.user.name,
      note: wasRevision ? 'Updated following revision request and resubmitted.' : 'Edited prior to admin review.',
      editedAt: new Date(),
    });

    try {
      await report.save();
    } catch (err) {
      if (err.name === 'DocumentNotFoundError' || err.name === 'VersionError') {
        return res.status(409).json({ error: 'The report changed during your edit. Reopen it before saving.' });
      }
      throw err;
    }

    if (wasRevision) {
      await notify({
        recipientRole: 'admin',
        areaId: report.areaId,
        type: 'submitted',
        title: `Revised report resubmitted: ${report.uniqueId}`,
        message: `"${report.title}" was updated and resubmitted for verification.`,
        link: `/admin/evaluations?report=${report._id}`,
      });
    }

    await logAudit({
      actor: req.user,
      action: wasRevision ? 'REPORT_RESUBMITTED' : 'REPORT_EDITED',
      entityType: 'ActivityReport',
      entityId: report._id,
      summary: `${wasRevision ? 'Resubmitted' : 'Edited'} ${report.uniqueId}: "${report.title}".`,
      before,
      after: {
        title: report.title,
        categoryKey: report.categoryKey,
        participationCount: report.participationCount,
        status: report.status,
      },
      ip: req.ip,
    });

    res.json({ report });
  })
);

router.get(
  '/scores',
  asyncHandler(async (req, res) => {
    const areaId = resolveAreaId(req);
    const config = await getEvalConfig();
    const filter = { areaId, ...NOT_ADMIN_LEDGER_FILTER };
    if (req.query.month) filter.month = req.query.month;

    const entries = await ScoreEntry.find(filter)
      .populate('reportId', 'uniqueId title eventDate status')
      .sort({ createdAt: -1 })
      .lean();

    const monthlyData = await computeLeaderboard({ period: 'monthly', month: req.query.month || config.currentCycleMonth });
    const areaSummary = monthlyData.leaderboard.find((r) => String(r.areaId) === String(areaId));

    res.json({
      month: monthlyData.activeMonth,
      criteria: config.criteria,
      areaSummary,
      entries,
    });
  })
);

mountNotificationRoutes(router);

export default router;
