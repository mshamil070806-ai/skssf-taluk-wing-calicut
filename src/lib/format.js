export const formatMarks = value => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value ?? 0);

export function formatNumber(val, decimals = 0) {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(val || 0));
}

export function formatDate(dateStr, opts = {}) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...opts,
  }).format(d);
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatMonthLabel(monthKey) {
  if (!monthKey || !monthKey.includes('-')) return monthKey || '—';
  const [y, m] = monthKey.split('-');
  const d = new Date(Date.UTC(Number(y), Number(m) - 1, 1));
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
}

export function formatMonthShort(monthKey) {
  if (!monthKey || !monthKey.includes('-')) return monthKey || '—';
  const [y, m] = monthKey.split('-');
  const d = new Date(Date.UTC(Number(y), Number(m) - 1, 1));
  return new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(d);
}

export function formatBytes(bytes) {
  if (!bytes) return '0\u00A0B';
  if (bytes < 1024) return `${bytes}\u00A0B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}\u00A0KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)}\u00A0MB`;
}

export const STATUS_META = {
  submitted: {
    label: 'Pending Review',
    labelMl: 'പരിശോധന കാത്തിരിക്കുന്നു',
    bg: 'bg-[#E6F3F1]',
    text: 'text-[#134054]',
    dot: 'bg-[#0F766E]',
    border: 'border-[#CBD5E1]',
  },
  revision_requested: {
    label: 'Revision Requested',
    labelMl: 'തിരുത്തൽ ആവശ്യപ്പെട്ടു',
    bg: 'bg-[#FEF3C7]',
    text: 'text-[#92400E]',
    dot: 'bg-[#D97706]',
    border: 'border-[#FCD34D]',
  },
  approved: {
    label: 'Approved',
    labelMl: 'അംഗീകരിച്ചു',
    bg: 'bg-[#CCFBF1]',
    text: 'text-[#0F5E59]',
    dot: 'bg-[#0F766E]',
    border: 'border-[#5EEAD4]',
  },
  rejected: {
    label: 'Rejected',
    labelMl: 'നിരസിച്ചു',
    bg: 'bg-[#FFE4E6]',
    text: 'text-[#9F1239]',
    dot: 'bg-[#BE123C]',
    border: 'border-[#FDA4AF]',
  },
};
