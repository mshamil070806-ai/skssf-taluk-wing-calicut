import { STATUS_META } from '../../lib/format';

import { useLang } from '../../context/LangContext';

export function StatusBadge({ status }) {
  const { lang } = useLang();
  const meta = STATUS_META[status] || STATUS_META.submitted;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${meta.bg} ${meta.text} ${meta.border}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      {lang === 'ml' ? meta.labelMl : meta.label}
    </span>
  );
}
