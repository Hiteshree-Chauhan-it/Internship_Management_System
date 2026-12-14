import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import { Button, Select } from '../../components/FormFields';
import { api } from '../../api';

export default function HodAllocations() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');

  useEffect(() => {
    api.getHodOverview().then((res) => {
      setProjects(res.projects);
      setLoading(false);
    });
  }, []);

  const departments = ['all', ...new Set(projects.map((p) => p.department))];

  const filtered = projects.filter((p) => {
    const matchesDept = deptFilter === 'all' || p.department === deptFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      p.id.toLowerCase().includes(q) ||
      p.studentName.toLowerCase().includes(q) ||
      p.guideName.toLowerCase().includes(q) ||
      p.companyName.toLowerCase().includes(q);
    return matchesDept && matchesSearch;
  });

  const handleExportCsv = () => {
    const headers = ['Project ID', 'Title', 'Student', 'Roll No', 'Department', 'Company', 'Guide', 'Allocated Date', 'Status'];
    const rows = filtered.map((p) => [
      p.id,
      p.title,
      p.studentName,
      p.rollNo,
      p.department,
      p.companyName,
      p.guideName,
      p.allocatedAt,
      p.status,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'allocation_report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns = [
    {
      key: 'id',
      label: 'Project ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-indigo-700">{row.id}</span>
      ),
    },
    { key: 'title', label: 'Project Title' },
    {
      key: 'studentName',
      label: 'Student',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.studentName}</p>
          <p className="text-xs text-slate-500">{row.rollNo}</p>
        </div>
      ),
    },
    { key: 'department', label: 'Department' },
    { key: 'companyName', label: 'Company' },
    { key: 'guideName', label: 'Faculty Guide' },
    { key: 'allocatedAt', label: 'Allocated On' },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <Layout title="Read-Only Allocation Reports">
      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by Project ID, student, company, or guide..."
        emptyMessage="No allocation records found."
        actions={
          <div className="flex items-center gap-2">
            <Select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              options={departments.map((d) => ({
                value: d,
                label: d === 'all' ? 'All Departments' : d,
              }))}
            />
            <Button variant="secondary" size="sm" onClick={handleExportCsv}>
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </Button>
          </div>
        }
      />
    </Layout>
  );
}
