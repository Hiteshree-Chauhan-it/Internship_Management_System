import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, UserCheck, UserMinus, Clock, ArrowRight } from 'lucide-react';
import Layout from '../../components/Layout';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import { api } from '../../api';

export default function HodDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getHodOverview()
      .then((res) => {
        setData(res);
      })
      .catch(() => {
        setData({ departmentStats: [], projects: [], requests: [], guides: [] });
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const stats = data?.departmentStats || [];
  const totalEligible = stats.reduce((sum, d) => sum + d.eligible, 0);
  const totalAllocated = stats.reduce((sum, d) => sum + d.allocated, 0);
  const totalRemaining = stats.reduce((sum, d) => sum + d.remaining, 0);
  const totalPending = stats.reduce((sum, d) => sum + d.pending, 0);

  const deptColumns = [
    { key: 'department', label: 'Department' },
    { key: 'eligible', label: 'Eligible Students' },
    { key: 'allocated', label: 'Allocated' },
    { key: 'pending', label: 'Pending Requests' },
    { key: 'remaining', label: 'Remaining' },
    {
      key: 'progress',
      label: 'Allocation %',
      render: (row) => {
        const pct = row.eligible > 0 ? Math.round((row.allocated / row.eligible) * 100) : 0;
        return (
          <div className="flex items-center gap-2 min-w-[120px]">
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-600 rounded-full"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-xs font-medium text-slate-700 w-9">{pct}%</span>
          </div>
        );
      },
    },
  ];

  const allocationColumns = [
    {
      key: 'id',
      label: 'Project ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-indigo-700">{row.id}</span>
      ),
    },
    { key: 'studentName', label: 'Student' },
    { key: 'department', label: 'Department' },
    { key: 'companyName', label: 'Company' },
    { key: 'guideName', label: 'Allocated Guide' },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <Layout title="Super Admin / HOD Overview">
      <div className="space-y-6">
        {/* Top Statistics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Eligible Students"
            value={totalEligible}
            subtitle={`Across ${stats.length} department${stats.length === 1 ? '' : 's'}`}
            icon={Users}
            accent="indigo"
          />
          <StatCard
            title="Allocated Students"
            value={totalAllocated}
            subtitle="Guide & project assigned"
            icon={UserCheck}
            accent="emerald"
          />
          <StatCard
            title="Remaining Students"
            value={totalRemaining}
            subtitle="Yet to submit request"
            icon={UserMinus}
            accent="slate"
          />
          <StatCard
            title="Pending Requests"
            value={totalPending}
            subtitle="In admin verification"
            icon={Clock}
            accent="amber"
          />
        </div>

        {/* Department-wise Statistics */}
        <div>
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            Department-wise Internship Statistics
          </h2>
          <DataTable
            columns={deptColumns}
            data={stats}
            loading={loading}
            emptyMessage="No department statistics available."
          />
        </div>

        {/* Read-only Project & Guide Allocation Overview */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Project & Guide Allocation Overview (Read-Only)
            </h2>
            <Link
              to="/hod/allocations"
              className="text-xs font-medium text-indigo-600 hover:underline flex items-center gap-1"
            >
              Full allocation report <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <DataTable
            columns={allocationColumns}
            data={data?.projects || []}
            loading={loading}
            emptyMessage="No allocations recorded yet."
          />
        </div>
      </div>
    </Layout>
  );
}
