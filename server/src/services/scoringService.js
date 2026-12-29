import mongoose from 'mongoose';
import { Area } from '../models/Area.js';
import { User } from '../models/User.js';
import { ActivityReport } from '../models/ActivityReport.js';
import { ScoreEntry } from '../models/ScoreEntry.js';
import { EvaluationConfig } from '../models/EvaluationConfig.js';
import {
  DEFAULT_EVALUATION_CRITERIA,
  NOT_ADMIN_LEDGER_FILTER,
  getPreviousMonthKey,
  getQuarterNumber,
} from '../config/constants.js';

export async function getEvalConfig() {
  let config = await EvaluationConfig.findOne({ singletonKey: 'primary' })
    .populate('excellenceAward.areaId', 'name nameMl slug code logoUrl logoColor logoAccent');
  if (!config) {
    config = await EvaluationConfig.create({
      singletonKey: 'primary',
      criteria: DEFAULT_EVALUATION_CRITERIA,
    });
  }
  return config;
}

export async function generateReportUniqueId(monthKey) {
  const prefix = `AC-${monthKey}`;
  const count = await ActivityReport.countDocuments({ month: monthKey });
  let seq = count + 1;
  while (seq < count + 500) {
    const candidate = `${prefix}-${String(seq).padStart(4, '0')}`;
    const exists = await ActivityReport.exists({ uniqueId: candidate });
    if (!exists) return candidate;
    seq += 1;
  }
  return `${prefix}-${Date.now().toString().slice(-4)}`;
}

// Two committees can submit for the same month between the counter read
// and the insert. In that case retry the ID, not the entire media upload.
export async function createActivityReport(data) {
  for (let attempt = 0; ; attempt += 1) {
    const uniqueId = await generateReportUniqueId(data.month);
    try {
      return await ActivityReport.create({ ...data, uniqueId });
    } catch (err) {
      if (err.code !== 11000 || !err.keyPattern?.uniqueId || attempt >= 5) throw err;
    }
  }
}

/**
 * Returns remaining monthly cap for an area on a specific criterion,
 * optionally excluding an existing ScoreEntry being updated.
 */
export async function getMonthlyCriterionUsage({ areaId, month, criterionKey, excludeEntryId = null }) {
  const config = await getEvalConfig();
  const criterion = config.criteria.find((c) => c.key === criterionKey);
  if (!criterion) {
    const err = new Error(`Unknown evaluation criterion "${criterionKey}".`);
    err.status = 400;
    throw err;
  }

  const match = {
    areaId: new mongoose.Types.ObjectId(areaId),
    month,
    criterionKey,
  };
  if (excludeEntryId) {
    match._id = { $ne: new mongoose.Types.ObjectId(excludeEntryId) };
  }

  const agg = await ScoreEntry.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: '$pointsAwarded' } } },
  ]);

  const usedPoints = Number((agg[0]?.total || 0).toFixed(2));
  const maxPoints = criterion.maxPoints;
  const remainingPoints = Number(Math.max(0, maxPoints - usedPoints).toFixed(2));

  return { criterion, usedPoints, maxPoints, remainingPoints };
}

export async function recalcReportTotalScore(reportId) {
  const agg = await ScoreEntry.aggregate([
    { $match: { reportId: new mongoose.Types.ObjectId(reportId) } },
    { $group: { _id: null, total: { $sum: '$pointsAwarded' } } },
  ]);
  const total = Number((agg[0]?.total || 0).toFixed(2));
  await ActivityReport.findByIdAndUpdate(reportId, { totalAwardedScore: total });
  return total;
}

// Group marks per approved report before counting projects. Approval alone
// doesn't earn a place, but an explicitly awarded zero is still a mark.
export async function memberRankings({ month, limit } = {}) {
  const rows = await ActivityReport.aggregate([
    { $match: {
      ...NOT_ADMIN_LEDGER_FILTER,
      status: 'approved', submittedByAdmin: { $ne: true },
      ...(month ? { month } : {}),
    } },
    { $project: { submittedBy: 1, areaId: 1 } },
    { $lookup: {
      from: ScoreEntry.collection.name, localField: '_id', foreignField: 'reportId',
      pipeline: [{ $project: { pointsAwarded: 1 } }], as: 'marks',
    } },
    { $match: { 'marks.0': { $exists: true } } },
    { $lookup: {
      from: User.collection.name, localField: 'submittedBy', foreignField: '_id',
      pipeline: [
        { $match: { isActive: true, role: { $in: ['member', 'area'] } } },
        { $project: { name: 1, areaId: 1 } },
      ], as: 'author',
    } },
    { $unwind: '$author' },
    { $match: { $or: [{ areaId: null }, { $expr: { $eq: ['$author.areaId', '$areaId'] } }] } },
    { $group: {
      _id: '$submittedBy', name: { $first: '$author.name' }, areaId: { $first: '$author.areaId' },
      score: { $sum: { $sum: '$marks.pointsAwarded' } }, markedReports: { $sum: 1 },
    } },
    { $lookup: {
      from: Area.collection.name, localField: 'areaId', foreignField: '_id',
      pipeline: [{ $project: { isActive: 1 } }], as: 'area',
    } },
    { $match: { $or: [{ areaId: null }, { 'area.isActive': true }] } },
    { $project: { name: 1, score: { $round: ['$score', 2] }, markedReports: 1 } },
    { $sort: { score: -1, markedReports: -1, _id: 1 } },
    ...(limit ? [{ $limit: limit }] : []),
  ]);
  return rows.map((row, i) => ({ ...row, rank: i + 1 }));
}

export function publicRanks(rows) {
  return rows.map(({ name, score, markedReports, rank }) => ({ name, score, markedReports, rank }));
}

/**
 * Computes leaderboard rankings for monthly, quarterly, or overall/annual periods.
 * Includes previous-month delta, criterion breakdown, report counts, and participation totals.
 */
export async function computeLeaderboard({ period = 'monthly', month = null, quarter = null, year = null } = {}) {
  const config = await getEvalConfig();
  const activeMonth = month || config.currentCycleMonth;
  const activeYear = year ? Number(year) : Number(activeMonth.split('-')[0]);
  const activeQuarter = quarter || `${activeYear}-Q${getQuarterNumber(activeMonth)}`;
  const prevMonth = getPreviousMonthKey(activeMonth);

  const areas = await Area.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();

  // Gather all score entries for the relevant year so we can compute monthly avg, quarterly weighted, deltas cleanly
  const scoreFilter = { areaId: { $ne: null } };
  if (period === 'monthly') {
    scoreFilter.$or = [{ month: activeMonth }, { month: prevMonth }];
  } else if (period === 'quarterly') {
    scoreFilter.quarter = activeQuarter;
  }
  // For 'overall', sum ALL awarded marks across every approved report (no artificial year/100 cap).

  const [scores, reportStats, allMonthsDocs] = await Promise.all([
    ScoreEntry.find(scoreFilter).lean(),
    ActivityReport.aggregate([
      {
        $match: {
          ...NOT_ADMIN_LEDGER_FILTER,
          ...(period === 'monthly'
            ? { month: activeMonth }
            : period === 'quarterly'
              ? { quarter: activeQuarter }
              : {}),
        },
      },
      {
        $group: {
          _id: { areaId: '$areaId', status: '$status' },
          count: { $sum: 1 },
          participants: { $sum: '$participationCount' },
        },
      },
    ]),
    ScoreEntry.distinct('month', { year: activeYear, areaId: { $ne: null } }),
  ]);

  const sortedMonths = allMonthsDocs.sort();
  const weights = config.quarterlyWeights || [20, 25, 25, 30];
  const weightSum = weights.reduce((a, b) => a + b, 0) || 100;

  // Map previous month totals for rank delta calculation (only rank committees that actually scored)
  const prevMonthTotals = new Map();
  if (period === 'monthly') {
    for (const s of scores) {
      if (s.month === prevMonth) {
        const key = String(s.areaId);
        prevMonthTotals.set(key, Number(((prevMonthTotals.get(key) || 0) + s.pointsAwarded).toFixed(2)));
      }
    }
  }

  const prevRankings = [...prevMonthTotals.entries()]
    .filter(([, total]) => total > 0)
    .sort((a, b) => b[1] - a[1])
    .reduce((acc, [id], idx) => {
      acc.set(id, idx + 1);
      return acc;
    }, new Map());

  const rows = areas.map((area) => {
    const idStr = String(area._id);
    const areaScores = scores.filter((s) => String(s.areaId) === idStr);

    const criterionMap = {};
    for (const c of config.criteria) {
      criterionMap[c.key] = 0;
    }

    let score = 0;
    let previousScore = 0;
    const monthsWithScores = new Map();
    const quartersWithScores = new Map();

    if (period === 'monthly') {
      for (const s of areaScores) {
        if (s.month === activeMonth) {
          score += s.pointsAwarded;
          criterionMap[s.criterionKey] = Number(((criterionMap[s.criterionKey] || 0) + s.pointsAwarded).toFixed(2));
        } else if (s.month === prevMonth) {
          previousScore += s.pointsAwarded;
        }
      }
    } else if (period === 'quarterly') {
      const qMonths = new Set();
      for (const s of areaScores) {
        qMonths.add(s.month);
        monthsWithScores.set(s.month, (monthsWithScores.get(s.month) || 0) + s.pointsAwarded);
        criterionMap[s.criterionKey] = Number(((criterionMap[s.criterionKey] || 0) + s.pointsAwarded).toFixed(2));
      }
      const mCount = Math.max(1, qMonths.size);
      const totalQ = [...monthsWithScores.values()].reduce((a, b) => a + b, 0);
      score = totalQ / mCount;
      for (const k of Object.keys(criterionMap)) {
        criterionMap[k] = Number((criterionMap[k] / mCount).toFixed(2));
      }
    } else {
      // Overall / Total Marks: exact SUM of all approved marks so highest total marks ranks #1!
      for (const s of areaScores) {
        score += s.pointsAwarded;
        monthsWithScores.set(s.month, (monthsWithScores.get(s.month) || 0) + s.pointsAwarded);
        quartersWithScores.set(s.quarter, (quartersWithScores.get(s.quarter) || 0) + s.pointsAwarded);
        criterionMap[s.criterionKey] = Number(((criterionMap[s.criterionKey] || 0) + s.pointsAwarded).toFixed(2));
      }
      void weightSum;
    }

    const hasScore = areaScores.some((s) =>
      period === 'monthly' ? s.month === activeMonth : true
    );
    const manualRank = area.manualRank || null;
    const isRanked = hasScore || manualRank !== null;

    score = Number(score.toFixed(1));
    previousScore = Number(previousScore.toFixed(1));
    const delta = period === 'monthly' ? Number((score - previousScore).toFixed(1)) : 0;

    let approvedReports = 0;
    let totalReports = 0;
    let pendingReports = 0;
    let totalParticipants = 0;

    for (const rs of reportStats) {
      if (String(rs._id.areaId) !== idStr) continue;
      totalReports += rs.count;
      if (rs._id.status === 'approved') {
        approvedReports += rs.count;
        totalParticipants += rs.participants;
      } else if (rs._id.status === 'submitted' || rs._id.status === 'revision_requested') {
        pendingReports += rs.count;
      }
    }

    return {
      areaId: area._id,
      name: area.name,
      nameMl: area.nameMl,
      slug: area.slug,
      code: area.code,
      tagline: area.tagline,
      logoColor: area.logoColor,
      logoAccent: area.logoAccent,
      logoUrl: area.logoUrl,
      coverImageUrl: area.coverImageUrl || '',
      committeeType: area.committeeType || 'Area Committee',
      coordinatorName: area.coordinatorName,
      annualTargets: area.annualTargets,
      score,
      hasScore,
      manualRank,
      isRanked,
      previousScore,
      delta,
      previousRank: prevRankings.get(idStr) || null,
      approvedReports,
      totalReports,
      pendingReports,
      totalParticipants,
      criteriaBreakdown: criterionMap,
    };
  });

  // Place manual ranks at their exact requested slots without skipping lower ranks.
  const manualReserved = new Set();
  const manualRows = [];
  const autoScoredRows = [];
  const unrankedRows = [];

  for (const row of rows) {
    if (row.manualRank !== null) {
      manualReserved.add(row.manualRank);
      manualRows.push(row);
    } else if (row.hasScore) {
      autoScoredRows.push(row);
    } else {
      unrankedRows.push(row);
    }
  }

  const sortByScore = (a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.approvedReports !== a.approvedReports) return b.approvedReports - a.approvedReports;
    return b.totalParticipants - a.totalParticipants;
  };
  autoScoredRows.sort(sortByScore);

  let nextAutoRank = 1;
  const assignAutoRank = () => {
    while (manualReserved.has(nextAutoRank)) nextAutoRank += 1;
    return nextAutoRank++;
  };

  const ranked = [
    ...manualRows.map((row) => {
      const rank = row.manualRank;
      return {
        ...row,
        rank,
        rankDelta: period === 'monthly' && rank && row.previousRank ? row.previousRank - rank : 0,
      };
    }),
    ...autoScoredRows.map((row) => {
      const rank = assignAutoRank();
      return {
        ...row,
        rank,
        rankDelta: period === 'monthly' && rank && row.previousRank ? row.previousRank - rank : 0,
      };
    }),
    ...unrankedRows.map((row) => ({
      ...row,
      rank: null,
      rankDelta: 0,
    })),
  ].sort((a, b) => {
    if (a.rank !== null && b.rank !== null) return a.rank - b.rank;
    if (a.rank !== null) return -1;
    if (b.rank !== null) return 1;
    return a.name.localeCompare(b.name);
  });

  // Monthly history series across available months for comparative charts
  const historyScores = await ScoreEntry.aggregate([
    { $match: { year: activeYear, areaId: { $ne: null } } },
    {
      $group: {
        _id: { month: '$month', areaId: '$areaId' },
        total: { $sum: '$pointsAwarded' },
      },
    },
  ]);

  const monthlySeries = sortedMonths.map((mk) => {
    const point = { month: mk };
    for (const area of areas) {
      const found = historyScores.find(
        (h) => h._id.month === mk && String(h._id.areaId) === String(area._id)
      );
      point[area.code] = Number((found?.total || 0).toFixed(1));
      point[`${area.code}_name`] = area.name;
    }
    return point;
  });

  return {
    period,
    activeMonth,
    previousMonth: prevMonth,
    activeQuarter,
    activeYear,
    annualCalcMode: config.annualCalcMode,
    quarterlyWeights: config.quarterlyWeights,
    availableMonths: sortedMonths,
    criteria: config.criteria,
    leaderboard: ranked,
    monthlySeries,
  };
}
