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
  const [search, setSearch] = useState('');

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

  const q = search.toLowerCase().trim();
  const filteredRows = studentProjects.filter((row) => {
    if (!q) return true;
    return (
      (row.rollNo || '').toLowerCase().includes(q) ||
      (row.studentName || '').toLowerCase().includes(q) ||
      (row.companyName || '').toLowerCase().includes(q) ||
      (row.projectId || '').toLowerCase().includes(q) ||
      (row.projectTitle || '').toLowerCase().includes(q)
    );
  });

  // Exact column order:
  // 1. Student ID, 2. Project ID, 3. Student Name, 4. Company Name,
  // 5. Project Title, 6. Work Mode, 7. Weeks, 8. Status, 9. Action
  const columns = [
    {
      key: 'rollNo',
      label: 'Student ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
          {row.rollNo || '—'}
        </span>
      ),
    },
    {
      key: 'projectId',
      label: 'Project ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-indigo-700 whitespace-nowrap">
          {row.projectId}
        </span>
      ),
    },
    {
      key: 'studentName',
      label: 'Student Name',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.studentName}</p>
          <p className="text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'companyName',
      label: 'Company Name',
      render: (row) => row.companyName || '—',
    },
    {
      key: 'projectTitle',
      label: 'Project Title',
      render: (row) => (
        <span className="font-medium text-slate-900">{row.projectTitle}</span>
      ),
    },
    {
      key: 'workMode',
      label: 'Work Mode',
      render: (row) =>
        row.workMode ? <StatusBadge status={row.workMode} /> : <span className="text-slate-400">—</span>,
    },
    {
      key: 'weeks',
      label: 'Weeks',
      render: (row) => (
        <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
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
        <Link to={`/guide/projects/${row.projectId}`}>
          <Button variant="secondary" size="sm">
            Reports &amp; Marks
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
            value={studentProjects.length}
            subtitle="Individual student records"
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
            Assigned Student Projects
          </h2>
          <DataTable
            columns={columns}
            data={filteredRows}
            loading={loading}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search by Student ID, Student Name, Company, Project ID, or Title..."
            emptyMessage="No student projects match your search."
          />
        </div>
      </div>
    </Layout>
  );
}
