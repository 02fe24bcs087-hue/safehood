import { useLang } from '../context/LangContext';

const STATUSES = ['Reported', 'Verified', 'In Progress', 'Resolved'];
const CATEGORIES = [
  'Streetlight',
  'Road damage',
  'Footpath',
  'Other safety issue',
];
const PRIORITIES = ['Urgent', 'Normal', 'Low'];

/**
 * Reusable Search & Filter bar for complaints (search text, status, category, priority).
 */
export default function ComplaintFilters({ filters, onChange, onReset }) {
  const { t } = useLang();

  function updateField(field, value) {
    onChange({ ...filters, [field]: value });
  }

  return (
    <div className="card filter-bar">
      <input
        type="text"
        className="form-input filter-search"
        placeholder={t('searchPlaceholder')}
        value={filters.search}
        onChange={(e) => updateField('search', e.target.value)}
      />

      <select
        className="form-input"
        value={filters.status}
        onChange={(e) => updateField('status', e.target.value)}
      >
        <option value="">{t('allStatuses')}</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>

      <select
        className="form-input"
        value={filters.category}
        onChange={(e) => updateField('category', e.target.value)}
      >
        <option value="">{t('allCategories')}</option>
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>

      <select
        className="form-input"
        value={filters.priority}
        onChange={(e) => updateField('priority', e.target.value)}
      >
        <option value="">{t('allPriorities')}</option>
        {PRIORITIES.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>

      <button type="button" className="btn btn-outline btn-sm" onClick={onReset}>
        {t('resetFilters')}
      </button>
    </div>
  );
}
