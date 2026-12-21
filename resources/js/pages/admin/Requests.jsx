import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import { Button } from '../../components/FormFields';
import { api } from '../../api';

export default function AdminRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    api
      .getAdminOverview()
      .then((res) => {
        setRequests(res.requests || []);
      })
      .catch(() => {
        setRequests([]);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const filtered = requests.filter((r) => {
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      r.studentName.toLowerCase().includes(q) ||
      r.rollNo.toLowerCase().includes(q) ||
      (r.companyName || '').toLowerCase().includes(q) ||
      (r.courseName || '').toLowerCase().includes(q) ||
      (r.facultyName || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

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
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-medium text-slate-900">
              {row.internshipType === 'inhouse'
                ? row.courseName || 'In-House Internship'
                : row.companyName}
            </p>
            <StatusBadge status={row.internshipType || 'only_internship'} />
          </div>
          {row.internshipType === 'inhouse' && row.facultyName && (
            <p className="text-xs text-slate-500">Faculty: {row.facultyName}</p>
          )}
          {row.packageCtc && (
            <p className="text-xs text-emerald-700 font-medium">CTC: {row.packageCtc}</p>
          )}
          {(row.companyWebsite || row.companyLinkedin) && (
            <div className="flex items-center gap-2 mt-0.5 text-xs">
              {row.companyWebsite && (
                <a
                  href={row.companyWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-600 hover:underline"
                >
                  Website
                </a>
              )}
              {row.companyWebsite && row.companyLinkedin && (
                <span className="text-slate-300">•</span>
              )}
              {row.companyLinkedin && (
                <a
                  href={row.companyLinkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-600 hover:underline"
                >
                  LinkedIn
                </a>
              )}
            </div>
          )}
        </div>
      ),
    },
    { key: 'roleTitle', label: 'Role' },
    { key: 'duration', label: 'Duration' },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'projectId',
      label: 'Project ID',
      render: (row) =>
        row.projectId ? (
          <span className="font-mono text-xs font-semibold text-indigo-700">
            {row.projectId}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      key: 'action',
      label: 'Action',
      render: (row) => (
        <Link to={`/admin/requests/${row.id}`}>
          <Button variant="secondary" size="sm">
            View & Verify
          </Button>
        </Link>
      ),
    },
  ];

  const filterButtons = ['all', 'pending', 'approved', 'rejected'];

  return (
    <Layout title="Internship Requests">
      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by student, roll no, or company..."
        emptyMessage="No internship requests match your filter."
        actions={
          <div className="flex items-center gap-1.5">
            {filterButtons.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        }
      />
    </Layout>
  );
}
