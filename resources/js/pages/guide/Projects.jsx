import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, Users, ClipboardCheck, Clock } from 'lucide-react';
import Layout from '../../components/Layout';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import { Button } from '../../components/FormFields';
import { useAuth } from '../../AuthContext';
import { api } from '../../api';

export default function GuideProjects() {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [studentProjects, setStudentProjects] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getGuideProjects(user.id)
      .then((res) => {
        setProjects(res.projects || []);
        setStudentProjects(res.studentProjects || []);
        setSubmissions(res.submissions || []);
      })
      .catch(() => {
        setProjects([]);
        setStudentProjects([]);
        setSubmissions([]);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [user.id]);

  const pendingEvals = submissions.filter((s) => s.status === 'submitted').length;
  const completedEvals = submissions.filter((s) => s.status === 'evaluated').length;

  const columns = [
    {
      key: 'id',
      label: 'Project ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-indigo-700">{row.id}</span>
      ),
    },
    { key: 'title', label: 'Project Title' },
    { key: 'companyName', label: 'Company' },
    {
      key: 'studentName',
      label: 'Allocated Student(s)',
      render: (row) => {
        const members = row.teamMembers || [];
        if (members.length > 1) {
          return (
            <div className="space-y-1">
              <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                Shared • {members.length} Students
              </span>
              <p className="text-xs text-slate-600">
                {members.map((m) => `${m.studentName} (${m.rollNo})`).join(', ')}
              </p>
            </div>
          );
        }
        return (
          <div>
            <p className="font-medium text-slate-900">{row.studentName}</p>
            <p className="text-xs text-slate-500">
              {row.rollNo} • {row.department}
            </p>
          </div>
        );
      },
    },
    {
      key: 'workMode',
      label: 'Work Mode',
      render: (row) =>
        row.workMode ? <StatusBadge status={row.workMode} /> : <span className="text-slate-400">—</span>,
    },
    {
      key: 'progress',
      label: 'Weeks',
      render: (row) => (
        <span className="text-xs font-medium text-slate-700">
          {row.completedWeeksCount ?? 0} / {row.minRequiredWeeks ?? 5}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      label: 'Action',
      render: (row) => (
        <Link to={`/guide/projects/${row.id}`}>
          <Button variant="secondary" size="sm">
            Reports & Marks
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <Layout title="Guide Dashboard — Assigned Projects">
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Assigned Projects"
            value={projects.length}
            subtitle="Active internships"
            icon={FolderKanban}
            accent="indigo"
          />
          <StatCard
            title="Allocated Students"
            value={studentProjects.length || projects.length}
            subtitle="Under your mentorship"
            icon={Users}
            accent="blue"
          />
          <StatCard
            title="Pending Evaluations"
            value={pendingEvals}
            subtitle="Submitted weekly reports"
            icon={Clock}
            accent="amber"
          />
          <StatCard
            title="Evaluated Reports"
            value={completedEvals}
            subtitle="Marks & feedback saved"
            icon={ClipboardCheck}
            accent="emerald"
          />
        </div>

        <div>
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            My Assigned Projects & Students
          </h2>
          <DataTable
            columns={columns}
            data={projects}
            loading={loading}
            emptyMessage="No projects have been assigned to you yet."
          />
        </div>
      </div>
    </Layout>
  );
}
