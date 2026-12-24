import path from 'path';
import bcrypt from 'bcryptjs';
import { User } from './models/User.js';
import { EvaluationConfig } from './models/EvaluationConfig.js';
import { AuditLog } from './models/AuditLog.js';
import { DEFAULT_EVALUATION_CRITERIA, PRIMARY_ADMIN_EMAIL, getMonthKey } from './config/constants.js';
import { connectDatabase, closeDatabase } from './config/db.js';
import { fileURLToPath } from 'url';

/**
 * Clean minimal bootstrap seed:
 * - Zero fake Area Committees, zero fake reports, zero fake scores.
 * - Creates only the District Admin account and the 100-point evaluation rubric config.
 */
export async function runSeed() {
  const nowMonth = getMonthKey(new Date());
  const nowYear = new Date().getUTCFullYear();
  let admin = await User.findOne({ email: PRIMARY_ADMIN_EMAIL });
  if (!admin) {
    const adminPass = await bcrypt.hash(process.env.INITIAL_ADMIN_PASSWORD || 'admin123', 10);
    admin = await User.create({
      name: 'District Administrator',
      email: PRIMARY_ADMIN_EMAIL,
      passwordHash: adminPass,
      role: 'admin',
      designation: 'District Committee Administrator',
      isActive: true,
    });
    console.log(`[Seed] Created primary Taluk Admin account: ${PRIMARY_ADMIN_EMAIL}`);
  } else if (!admin.isActive || admin.role !== 'admin') {
    admin.isActive = true;
    admin.role = 'admin';
    await admin.save();
    console.log(`[Seed] Restored primary Taluk Admin privileges for ${PRIMARY_ADMIN_EMAIL}`);
  }

  let config = await EvaluationConfig.findOne({ singletonKey: 'primary' });
  if (!config) {
    config = await EvaluationConfig.create({
      singletonKey: 'primary',
      districtName: 'SKSSF TALUK WING CALICUT',
      districtNameMl: 'SKSSF താലൂക്ക് വിംഗ് കാലിക്കറ്റ്',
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
