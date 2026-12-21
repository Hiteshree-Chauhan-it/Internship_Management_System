import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  CheckCircle2,
  XCircle,
  FolderKanban,
  ArrowRight,
} from 'lucide-react';
import Layout from '../../components/Layout';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import { Button } from '../../components/FormFields';
import { api } from '../../api';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getAdminOverview()
      .then((res) => {
        setData(res);
      })
      .catch(() => {
        setData({ requests: [], projects: [], guides: [] });
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const requests = data?.requests || [];
  const pending = requests.filter((r) => r.status === 'pending');
  const approved = requests.filter((r) => r.status === 'approved');
  const rejected = requests.filter((r) => r.status === 'rejected');

  const columns = [
    {
      key: 'studentName',
      label: 'Student',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.studentName}</p>
          <p className="text-xs text-slate-500">
            {row.rollNo} • {row.department}
          </p>
        </div>
      ),
    },
    {
      key: 'companyName',
      label: 'Company / Track',
      render: (row) => (
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-slate-900">
              {row.internshipType === 'inhouse' ? row.courseName || 'In-House' : row.companyName}
            </span>
            <StatusBadge status={row.internshipType || 'only_internship'} />
          </div>
          {row.internshipType === 'inhouse' && row.facultyName && (
            <p className="text-xs text-slate-500 mt-0.5">Faculty: {row.facultyName}</p>
          )}
        </div>
      ),
    },
    { key: 'roleTitle', label: 'Role' },
    { key: 'submittedAt', label: 'Submitted' },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      label: 'Action',
      render: (row) => (
        <Link to={`/admin/requests/${row.id}`}>
          <Button variant="secondary" size="sm">
            Review
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <Layout title="Admin Dashboard">
      <div className="space-y-6">
        {/* Summary Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Pending Verification"
            value={pending.length}
            subtitle="Awaiting review"
            icon={Clock}
            accent="amber"
          />
          <StatCard
            title="Approved Requests"
            value={approved.length}
            subtitle="Verified internships"
            icon={CheckCircle2}
            accent="emerald"
          />
          <StatCard
            title="Rejected Requests"
            value={rejected.length}
            subtitle="Returned to students"
            icon={XCircle}
            accent="rose"
          />
          <StatCard
            title="Active Projects"
            value={data?.projects?.length || 0}
            subtitle={`${data?.guides?.length || 0} faculty guides available`}
            icon={FolderKanban}
            accent="indigo"
          />
        </div>

        {/* Pending Verification Requests */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Pending Internship Verification Requests
            </h2>
            <Link
              to="/admin/requests"
              className="text-xs font-medium text-indigo-600 hover:underline flex items-center gap-1"
            >
              View all requests <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <DataTable
            columns={columns}
            data={pending}
            loading={loading}
            emptyMessage="All internship requests have been reviewed."
          />
        </div>
      </div>
    </Layout>
  );
}
