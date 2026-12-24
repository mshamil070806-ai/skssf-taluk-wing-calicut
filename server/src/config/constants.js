export const DEFAULT_EVALUATION_CRITERIA = [
  {
    key: 'organizational_meetings',
    label: 'Organizational Meetings & Coordination',
    labelMl: 'സംഘടനാ യോഗങ്ങളും ഏകോപനവും',
    maxPoints: 15,
    description: 'Regularity of area committee meetings, minutes accuracy, attendance, and district coordination.',
  },
  {
    key: 'programme_implementation',
    label: 'Programme Implementation',
    labelMl: 'പരിപാടി നിർവ്വഹണം',
    maxPoints: 20,
    description: 'Quality, reach, planning discipline, and completion of scheduled flagship programmes.',
  },
  {
    key: 'member_participation',
    label: 'Member Participation',
    labelMl: 'അംഗങ്ങളുടെ പങ്കാളിത്തം',
    maxPoints: 15,
    description: 'Active involvement, inclusivity, attendance turnout, and grassroots volunteer mobilization.',
  },
  {
    key: 'educational_training',
    label: 'Educational & Training Activities',
    labelMl: 'വിദ്യാഭ്യാസ-പരിശീലന പ്രവർത്തനങ്ങൾ',
    maxPoints: 15,
    description: 'Workshops, leadership camps, study circles, skill clinics, and civic literacy drives.',
  },
  {
    key: 'social_service',
    label: 'Social & Service Activities',
    labelMl: 'സാമൂഹ്യ സേവന പ്രവർത്തനങ്ങൾ',
    maxPoints: 10,
    description: 'Community welfare, environmental drives, medical aid, relief work, and public impact.',
  },
  {
    key: 'innovative_projects',
    label: 'Innovative Projects',
    labelMl: 'നൂതന പദ്ധതികൾ',
    maxPoints: 10,
    description: 'Original digital, ecological, or civic initiatives delivering measurable community benefit.',
  },
  {
    key: 'reporting_accuracy',
    label: 'Reporting Accuracy',
    labelMl: 'റിപ്പോർട്ടിംഗ് കൃത്യത',
    maxPoints: 10,
    description: 'Completeness of details, authentic photo/video/PDF evidence, and verified participant counts.',
  },
  {
    key: 'timely_activities',
    label: 'Timely Activities',
    labelMl: 'സമയബന്ധിത പ്രവർത്തനങ്ങൾ',
    maxPoints: 5,
    description: 'Execution and report submission within the prescribed monthly calendar deadline.',
  },
];

export const REPORT_STATUSES = ['submitted', 'revision_requested', 'approved', 'rejected'];
export const USER_ROLES = ['admin', 'area', 'member'];
export const PRIMARY_ADMIN_EMAIL = (process.env.PRIMARY_ADMIN_EMAIL || 'admin@areaconnect.org').toLowerCase().trim();
export const NOT_ADMIN_LEDGER_FILTER = { uniqueId: { $not: /^AC-ADMIN-/ } };
export const MONTH_KEY_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidMonthKey(val) {
  return typeof val === 'string' && MONTH_KEY_REGEX.test(val.trim());
}

export function getMonthKey(dateInput) {
  const d = new Date(dateInput);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getQuarterFromMonth(monthKey) {
  const [year, mStr] = monthKey.split('-');
  const m = Number(mStr);
  const q = Math.ceil(m / 3);
  return `${year}-Q${q}`;
}

export function getQuarterNumber(monthKey) {
  const m = Number(monthKey.split('-')[1]);
  return Math.ceil(m / 3);
}

export function getPreviousMonthKey(monthKey) {
  const [yStr, mStr] = monthKey.split('-');
  let year = Number(yStr);
  let month = Number(mStr) - 1;
  if (month === 0) {
    month = 12;
    year -= 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}
