import { Router } from 'express';
import { z } from 'zod';
import { Area } from '../models/Area.js';
import { ActivityReport } from '../models/ActivityReport.js';
import { Announcement } from '../models/Announcement.js';
import { ScoreEntry } from '../models/ScoreEntry.js';
import { HelpRequest } from '../models/HelpRequest.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { computeLeaderboard, getEvalConfig, memberRankings, publicRanks } from '../services/scoringService.js';
import { generateLeaderboardExcel, generateLeaderboardPDF } from '../services/exportService.js';
import { NOT_ADMIN_LEDGER_FILTER } from '../config/constants.js';
import { notify } from '../services/notificationService.js';

const router = Router();
const publicWork = { status: 'approved', areaId: { $ne: null }, ...NOT_ADMIN_LEDGER_FILTER };
const hideContacts = '-coordinatorEmail -coordinatorPhone -members.phone';

const helpSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(120),
  email: z.string().email('Enter a valid email address.'),
  phone: z.string().trim().max(30).optional().default(''),
  areaName: z.string().trim().max(120).optional().default(''),
  subject: z.string().trim().min(3, 'Enter a subject.').max(180),
  message: z.string().trim().min(8, 'Enter your question or issue details (8+ characters).').max(2000),
});

function getVoterKey(req) {
  if (req.user?._id) return `u:${String(req.user._id)}`;
  const raw = String(req.headers['x-voter-id'] || '').trim();
  if (raw && raw.length >= 6 && raw.length <= 120) return `v:${raw}`;
  return `ip:${req.ip || 'anon'}`;
}

function decorateWork({ editHistory, adminFeedback, reviewedBy, reviewedByName, submittedBy, ...rep }, voterKey) {
  const voters = rep.voters || [];
  return {
    ...rep,
    voters: undefined,
    votesCount: rep.votesCount || voters.length || 0,
    hasVoted: voterKey ? voters.includes(voterKey) : false,
  };
}

router.get(
  '/overview',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const voterKey = getVoterKey(req);
    const config = await getEvalConfig();
    const [monthlyData, overallData, approvedCount, participantsAgg, bestActivity, announcements, topWorksRaw, topMembers, monthlyMembers] =
      await Promise.all([
        computeLeaderboard({ period: 'monthly', month: config.currentCycleMonth }),
        computeLeaderboard({ period: 'overall' }),
        ActivityReport.countDocuments(publicWork),
        ActivityReport.aggregate([
          { $match: publicWork },
          { $group: { _id: null, total: { $sum: '$participationCount' } } },
        ]),
        ActivityReport.findOne({ ...publicWork, isBestActivityOfMonth: true })
          .sort({ bestActivityMonth: -1, updatedAt: -1 })
          .populate('areaId', 'name nameMl slug code logoUrl logoColor logoAccent')
          .lean(),
        Announcement.find({ published: true }).sort({ pinned: -1, createdAt: -1 }).limit(5).lean(),
        ActivityReport.find(publicWork)
          .sort({ votesCount: -1, eventDate: -1 })
          .limit(6)
          .populate('areaId', 'name nameMl slug code logoUrl logoColor logoAccent coverImageUrl')
          .lean(),
        memberRankings({ limit: 3 }),
        memberRankings({ month: config.currentCycleMonth, limit: 3 }),
      ]);

    const scoredRows = monthlyData.leaderboard.filter((r) => r.hasScore);
    const districtAverage =
      scoredRows.length > 0
        ? Number((scoredRows.reduce((sum, r) => sum + r.score, 0) / scoredRows.length).toFixed(1))
        : 0;

    const criterionAverages = config.criteria.map((c) => {
      const vals = scoredRows.map((r) => r.criteriaBreakdown?.[c.key] || 0);
      const avg = vals.length ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)) : 0;
      return { ...c, districtAvg: avg };
    });

    res.json({
      stats: {
        areaCount: monthlyData.leaderboard.length,
        evaluationPoints: config.criteria.reduce((sum, c) => sum + c.maxPoints, 0),
        adminPanels: 1,
        approvedReports: approvedCount,
        totalParticipants: participantsAgg[0]?.total || 0,
        districtAverage,
      },
      config: {
        districtName: config.districtName,
        districtNameMl: config.districtNameMl,
        siteLogoUrl: config.siteLogoUrl || '/images/logo.jpg',
        currentCycleMonth: config.currentCycleMonth,
        annualCalcMode: config.annualCalcMode,
        quarterlyWeights: config.quarterlyWeights,
        submissionDeadlineDay: config.submissionDeadlineDay,
        excellenceAward: config.excellenceAward,
      },
      monthlyLeaderboard: monthlyData.leaderboard,
      overallLeaderboard: overallData.leaderboard,
      topMembers: publicRanks(topMembers),
      monthlyMembers: publicRanks(monthlyMembers),
      monthlySeries: monthlyData.monthlySeries,
      availableMonths: monthlyData.availableMonths,
      criteria: criterionAverages,
      bestActivity: bestActivity ? decorateWork(bestActivity, voterKey) : null,
      announcements,
      topWorks: topWorksRaw.map((w) => decorateWork(w, voterKey)),
    });
  })
);

router.get(
  '/site-config',
  asyncHandler(async (_req, res) => {
    const config = await getEvalConfig();
    res.json({
      districtName: config.districtName,
      districtNameMl: config.districtNameMl,
      siteLogoUrl: config.siteLogoUrl || '/images/logo.jpg',
      currentCycleMonth: config.currentCycleMonth,
    });
  })
);

router.get(
  '/members/leaderboard',
  asyncHandler(async (req, res) => {
    const { currentCycleMonth } = await getEvalConfig();
    const month = req.query.period === 'monthly' ? currentCycleMonth : undefined;
    res.json({ leaderboard: publicRanks(await memberRankings({ month })), activeMonth: currentCycleMonth });
  })
);

router.get(
  '/leaderboard',
  asyncHandler(async (req, res) => {
    const period = ['monthly', 'quarterly', 'overall'].includes(req.query.period)
      ? req.query.period
      : 'monthly';
    const data = await computeLeaderboard({
      period,
      month: req.query.month || undefined,
      quarter: req.query.quarter || undefined,
      year: req.query.year || undefined,
    });
    res.json(data);
  })
);

router.get(
  '/areas',
  asyncHandler(async (_req, res) => {
    const data = await computeLeaderboard({ period: 'overall' });
    const areas = await Area.find({ isActive: true }).select(hideContacts).sort({ sortOrder: 1, name: 1 }).lean();
    const enriched = areas.map((area) => {
      const stats = data.leaderboard.find((r) => String(r.areaId) === String(area._id));
      return {
        ...area,
        currentRank: stats?.rank ?? null,
        currentScore: stats?.score ?? 0,
        hasScore: stats?.hasScore ?? false,
        previousScore: stats?.previousScore ?? 0,
        delta: stats?.delta ?? 0,
        approvedReports: stats?.approvedReports ?? 0,
        totalParticipants: stats?.totalParticipants ?? 0,
      };
    });
    res.json({ areas: enriched });
  })
);

router.get(
  '/areas/:slug',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const voterKey = getVoterKey(req);
    const area = await Area.findOne({ slug: req.params.slug.toLowerCase(), isActive: true }).select(hideContacts).lean();
    if (!area) {
      return res.status(404).json({ error: 'Area Committee not found.' });
    }

    const [monthlyData, overallData, reports, yearlyReportsCount, yearlyParticipantsAgg, scores] =
      await Promise.all([
        computeLeaderboard({ period: 'monthly' }),
        computeLeaderboard({ period: 'overall' }),
        ActivityReport.find({ areaId: area._id, status: 'approved', ...NOT_ADMIN_LEDGER_FILTER }).sort({ votesCount: -1, eventDate: -1 }).lean(),
        ActivityReport.countDocuments({ areaId: area._id, status: 'approved', ...NOT_ADMIN_LEDGER_FILTER }),
        ActivityReport.aggregate([
          { $match: { areaId: area._id, status: 'approved', ...NOT_ADMIN_LEDGER_FILTER } },
          { $group: { _id: null, total: { $sum: '$participationCount' } } },
        ]),
        ScoreEntry.find({ areaId: area._id }).sort({ month: 1 }).lean(),
      ]);

    const monthlyRow = monthlyData.leaderboard.find((r) => String(r.areaId) === String(area._id));
    const overallRow = overallData.leaderboard.find((r) => String(r.areaId) === String(area._id));

    const historyMap = new Map();
    for (const s of scores) {
      historyMap.set(s.month, Number(((historyMap.get(s.month) || 0) + s.pointsAwarded).toFixed(1)));
    }
    const scoreHistory = [...historyMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, score]) => ({ month, score }));

    res.json({
      area,
      rank: monthlyRow?.rank ?? null,
      hasScore: monthlyRow?.hasScore ?? false,
      monthlyScore: monthlyRow?.score ?? 0,
      previousScore: monthlyRow?.previousScore ?? 0,
      delta: monthlyRow?.delta ?? 0,
      overallScore: overallRow?.score ?? 0,
      overallRank: overallRow?.rank ?? null,
      criteriaBreakdown: monthlyRow?.criteriaBreakdown || {},
      criteria: monthlyData.criteria,
      targetProgress: {
        activitiesDone: yearlyReportsCount,
        activitiesTarget: area.annualTargets?.activities || 24,
        participantsDone: yearlyParticipantsAgg[0]?.total || 0,
        participantsTarget: area.annualTargets?.participants || 1800,
        scoreCurrent: overallRow?.score ?? 0,
        scoreTarget: area.annualTargets?.targetScore || 85,
      },
      scoreHistory,
      reports: reports.map((r) => decorateWork(r, voterKey)),
    });
  })
);

/* ---------- Works & Voting (replaces Gallery) ---------- */
router.get(
  '/works',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const voterKey = getVoterKey(req);
    const filter = { ...publicWork };
    if (typeof req.query.areaId === 'string' && req.query.areaId) filter.areaId = req.query.areaId;
    if (typeof req.query.category === 'string' && req.query.category) filter.categoryKey = req.query.category;

    const sortObj = req.query.sort === 'recent' ? { eventDate: -1 } : { votesCount: -1, eventDate: -1 };
    const [worksRaw, areas, config] = await Promise.all([
      ActivityReport.find(filter)
        .sort(sortObj)
        .populate('areaId', 'name nameMl slug code logoUrl logoColor logoAccent coverImageUrl')
        .lean(),
      Area.find({ isActive: true }).select('name code slug logoUrl').sort({ sortOrder: 1 }).lean(),
      getEvalConfig(),
    ]);

    res.json({
      works: worksRaw.map((w) => decorateWork(w, voterKey)),
      areas,
      criteria: config.criteria,
    });
  })
);

router.post(
  '/works/:id/vote',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const voterKey = getVoterKey(req);
    const report = await ActivityReport.findOne({ ...publicWork, _id: req.params.id });
    if (!report) {
      return res.status(404).json({ error: 'Work not found or not published for voting yet.' });
    }

    // Atomic toggle prevents lost votes on rapid concurrent taps
    let updated = await ActivityReport.findOneAndUpdate(
      { _id: report._id, status: 'approved', voters: voterKey },
      { $pull: { voters: voterKey } },
      { new: true }
    );
    let hasVoted = false;
    if (!updated) {
      updated = await ActivityReport.findOneAndUpdate(
        { _id: report._id, status: 'approved', voters: { $ne: voterKey } },
        { $addToSet: { voters: voterKey } },
        { new: true }
      );
      hasVoted = true;
    }
    const finalReport = updated || (await ActivityReport.findById(report._id));
    const votesCount = finalReport?.voters?.length || 0;
    await ActivityReport.findByIdAndUpdate(report._id, { votesCount });

    res.json({
      id: report._id,
      votesCount,
      hasVoted,
    });
  })
);

router.get(
  '/announcements',
  asyncHandler(async (_req, res) => {
    const announcements = await Announcement.find({ published: true }).sort({ pinned: -1, createdAt: -1 }).lean();
    res.json({ announcements });
  })
);

router.get(
  '/my-help-requests',
  authenticate,
  asyncHandler(async (req, res) => {
    const requests = await HelpRequest.find({ requesterId: req.user._id })
      .select('subject message status adminReply createdAt resolvedAt')
      .sort({ updatedAt: -1 })
      .lean();
    res.json({ requests });
  })
);

router.post(
  '/help-requests',
  optionalAuth,
  asyncHandler(async (req, res) => {
    // Never use a form email or a guest's selected committee to route private replies.
    const sender = req.user;
    if (!sender && req.body?.signedIn) {
      return res.status(401).json({ error: 'Sign in again to receive a private reply.' });
    }
    const area = sender?.areaId ? await Area.findById(sender.areaId).select('name').lean() : null;
    const parsed = helpSchema.safeParse(sender ? {
      ...req.body,
      name: sender.name,
      email: sender.email,
      areaName: area?.name || '',
    } : req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    const helpDoc = await HelpRequest.create({ ...parsed.data, requesterId: sender?._id || null });

    await notify({
      recipientRole: 'admin',
      type: 'help',
      title: `Help request: ${helpDoc.subject}`,
      message: `${helpDoc.name}${helpDoc.areaName ? ` (${helpDoc.areaName})` : ''}: ${helpDoc.message.slice(0, 140)}`,
      link: `/admin/announcements?tab=inbox&request=${helpDoc._id}`,
    });

    res.status(201).json({
      id: helpDoc._id,
      message: 'Your message was sent to the Twalaba admin.',
    });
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
    res.setHeader('Content-Disposition', `attachment; filename="area-connect-${period}-report.pdf"`);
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
    res.setHeader('Content-Disposition', `attachment; filename="area-connect-${period}-report.xlsx"`);
    res.send(xlsx);
  })
);

export default router;
