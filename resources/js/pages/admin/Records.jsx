import React, { useEffect, useState } from 'react';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import { api } from '../../api';

export default function AdminRecords() {
  const [tab, setTab] = useState('students');
  const [students, setStudents] = useState([]);
  const [guides, setGuides] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api
      .getAdminOverview()
      .then((res) => {
        setStudents(res.students || []);
        setGuides(res.guides || []);
        setProjects(res.projects || []);
      })
      .catch(() => {
        setStudents([]);
        setGuides([]);
        setProjects([]);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const q = search.toLowerCase();

  const filteredStudents = students.filter(
    (s) =>
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.rollNo.toLowerCase().includes(q) ||
      s.department.toLowerCase().includes(q)
  );

  const filteredGuides = guides.filter(
    (g) =>
      !q ||
      g.name.toLowerCase().includes(q) ||
      g.department.toLowerCase().includes(q) ||
      (g.specialization || '').toLowerCase().includes(q)
  );

  const studentColumns = [
    { key: 'rollNo', label: 'Roll No' },
    {
      key: 'name',
      label: 'Student Name',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    { key: 'department', label: 'Department' },
    { key: 'cgpa', label: 'CGPA' },
    {
      key: 'progress',
      label: 'Weekly Reports',
      render: (row) => (
        <span className="text-xs font-medium text-slate-700">
          {row.completedWeeksCount ?? 0} / {row.minRequiredWeeks ?? 5} weeks
        </span>
      ),
    },
    {
      key: 'attendance',
      label: 'Attendance',
      render: (row) => (
        <span className="text-xs font-medium text-slate-700">
          {row.attendanceTotal > 0
            ? `${row.attendancePresent}/${row.attendanceTotal} (${Math.round((row.attendancePresent / row.attendanceTotal) * 100)}%)`
            : '—'}
        </span>
      ),
    },
    {
      key: 'allocation',
      label: 'Allocation',
      render: (row) => {
        const proj = projects.find(
          (p) =>
            p.studentId === row.id ||
            (p.teamMembers || []).some((m) => m.studentId === row.id)
        );
        return proj ? (
          <div className="flex items-center gap-2">
            <StatusBadge status="allocated" />
            <span className="font-mono text-xs text-slate-600">{proj.id}</span>
          </div>
        ) : (
          <StatusBadge status="unallocated" />
        );
      },
    },
  ];

  const guideColumns = [
    {
      key: 'name',
      label: 'Faculty Guide',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    { key: 'designation', label: 'Designation' },
    { key: 'department', label: 'Department' },
    { key: 'specialization', label: 'Specialization' },
    {
      key: 'workload',
      label: 'Assigned Projects',
      render: (row) => {
        const count = projects.filter((p) => p.guideId === row.id).length;
        return (
          <span className="font-medium text-slate-800">
            {count} / {row.maxProjects || 5}
          </span>
        );
      },
    },
  ];

  return (
    <Layout title="Student & Guide Records">
      <DataTable
        columns={tab === 'students' ? studentColumns : guideColumns}
        data={tab === 'students' ? filteredStudents : filteredGuides}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={
          tab === 'students'
            ? 'Search students by name, roll no, or dept...'
            : 'Search guides by name, dept, or specialization...'
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('students')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                tab === 'students'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Students ({students.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('guides')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                tab === 'guides'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Faculty Guides ({guides.length})
            </button>
          </div>
        }
      />
    </Layout>
  );
}
