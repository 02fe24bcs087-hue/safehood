import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { apiRequest, buildQueryString } from '../utils/api';
import ReportComplaintForm from '../components/ReportComplaintForm';
import MyComplaintsList from '../components/MyComplaintsList';
import DashboardSummary from '../components/DashboardSummary';
import ComplaintFilters from '../components/ComplaintFilters';

const EMPTY_FILTERS = { search: '', status: '', category: '', priority: '' };

export default function UserPanel() {
  const { user } = useAuth();
  const { t } = useLang();

  const [activeTab, setActiveTab] = useState('list'); // 'list' | 'report'
  const [complaints, setComplaints] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statsVersion, setStatsVersion] = useState(0);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError('');
    const qs = buildQueryString(filters);

    apiRequest(`/api/complaints/mine${qs}`)
      .then((data) => {
        if (!ignore) setComplaints(data.complaints);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [filters]);

  function handleNewComplaint(newComplaint) {
    setComplaints((prev) => [newComplaint, ...prev]);
    setStatsVersion((v) => v + 1);
    setFilters(EMPTY_FILTERS);
    setActiveTab('list');
  }

  return (
    <div className="container">
      <div className="panel-header">
        <div>
          <h1 className="card-title">{t('userPanel')}</h1>
          <p className="card-subtitle">
            Welcome, {user?.name}. Report safety issues and track their progress.
          </p>
        </div>

        <div className="tab-group">
          <button
            type="button"
            className={`btn ${activeTab === 'list' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setActiveTab('list')}
          >
            {t('myComplaints')} ({complaints.length})
          </button>
          <button
            type="button"
            className={`btn ${activeTab === 'report' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setActiveTab('report')}
          >
            {t('reportIssue')}
          </button>
        </div>
      </div>

      <DashboardSummary refreshTrigger={statsVersion} />

      {activeTab === 'list' ? (
        <>
          <ComplaintFilters
            filters={filters}
            onChange={setFilters}
            onReset={() => setFilters(EMPTY_FILTERS)}
          />
          <MyComplaintsList
            complaints={complaints}
            loading={loading}
            error={error}
            onReportClick={() => setActiveTab('report')}
          />
        </>
      ) : (
        <ReportComplaintForm onSubmitted={handleNewComplaint} />
      )}
    </div>
  );
}
