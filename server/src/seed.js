import path from 'path';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { env } from './config/env.js';
import { User } from './models/User.js';
import { EvaluationConfig } from './models/EvaluationConfig.js';
import { AuditLog } from './models/AuditLog.js';
import { DEFAULT_EVALUATION_CRITERIA, PRIMARY_ADMIN_EMAIL, getMonthKey } from './config/constants.js';
import { connectDatabase, closeDatabase } from './config/db.js';
import { fileURLToPath } from 'url';

/**
 * Clean minimal bootstrap seed:
 * - Zero fake Area Committees, zero fake reports, zero fake scores.
 * - Creates only the Twalaba Wing administrator and the 100-point evaluation rubric config.
 */
export async function runSeed() {
  const nowMonth = getMonthKey(new Date());
  const nowYear = new Date().getUTCFullYear();
  if (!z.email().safeParse(PRIMARY_ADMIN_EMAIL).success) {
    throw new Error('Set PRIMARY_ADMIN_EMAIL to a valid administrator email address.');
  }
  let admin = await User.findOne({ email: PRIMARY_ADMIN_EMAIL });
  if (!admin) {
    const password = process.env.INITIAL_ADMIN_PASSWORD || (env.isProd ? '' : 'admin123');
    if (password.trim().length < 6 || bcrypt.truncates(password) || (env.isProd && password === 'admin123')) {
      throw new Error('Set INITIAL_ADMIN_PASSWORD to a unique password of at least 6 characters and at most 72 bytes.');
    }
    const adminPass = await bcrypt.hash(password, 10);
    admin = await User.create({
      name: 'Twalaba Wing Administrator',
      email: PRIMARY_ADMIN_EMAIL,
      passwordHash: adminPass,
      role: 'admin',
      designation: 'Twalaba Wing Administrator',
      isActive: true,
    });
    console.log('[Seed] Created primary Twalaba Wing administrator.');
  } else if (!admin.isActive || admin.role !== 'admin') {
    // Never promote an existing public account just because an environment value changed.
    throw new Error('PRIMARY_ADMIN_EMAIL belongs to an inactive or non-admin account. Choose a different administrator email.');
  }

  let config = await EvaluationConfig.findOne({ singletonKey: 'primary' });
  if (!config) {
    config = await EvaluationConfig.create({
      singletonKey: 'primary',
      districtName: 'SKSSF TWALABA WING CALICUT',
      districtNameMl: 'SKSSF ത്വലബ വിംഗ് കാലിക്കറ്റ്',
      siteLogoUrl: '/images/logo.jpg',
      currentCycleMonth: nowMonth,
      annualCalcMode: 'monthly_average',
      quarterlyWeights: [20, 25, 25, 30],
      submissionDeadlineDay: 28,
      criteria: DEFAULT_EVALUATION_CRITERIA,
      excellenceAward: {
        areaId: null,
        title: 'Area Excellence Award',
        period: `${nowYear} Cycle`,
        citation: '',
      },
      updatedBy: admin._id,
    });

    await AuditLog.create({
      actorId: admin._id,
      actorName: admin.name,
      actorRole: 'admin',
      action: 'SYSTEM_INITIALIZED',
      entityType: 'EvaluationConfig',
      entityId: String(config._id),
      summary: 'Initialized clean AREA CONNECT workspace with 0 committees and 100-point rubric.',
    });
    console.log('[Seed] Created default 100-point evaluation config (0 committees).');
  } else {
    console.log('[Seed] Database already initialized — skipping seed.');
  }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(fileURLToPath(import.meta.url)).toLowerCase() === path.resolve(process.argv[1]).toLowerCase();
if (isDirectRun) {
  connectDatabase()
    .then(() => runSeed())
    .then(() => closeDatabase())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed Error]', err);
      process.exit(1);
    });
}
