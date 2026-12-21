import React, { useEffect, useState } from 'react';
import { CalendarCheck2, Laptop, Building2, UserX } from 'lucide-react';
import Layout from '../../components/Layout';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import { api } from '../../api';

export default function StudentAttendance() {
  const [attendances, setAttendances] = useState([]);
  const [summary, setSummary] = useState({ total: 0, online: 0, offline: 0, absent: 0 });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    api
      .getStudentAttendances()
      .then((res) => {
        setAttendances(res.attendances || []);
        setSummary(res.summary || { total: 0, online: 0, offline: 0, absent: 0 });
      })
      .catch((err) => {
        setErrorMsg(err.message || 'Could not load attendance records.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const columns = [
    {
      key: 'weekNumber',
      label: 'Week',
      render: (row) => <span className="font-semibold text-slate-900">Week {row.weekNumber}</span>,
    },
    {
      key: 'projectTitle',
      label: 'Project',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.projectTitle}</p>
          <p className="text-xs font-mono text-indigo-700">{row.projectId}</p>
        </div>
      ),
    },
    { key: 'assessmentDate', label: 'Assessment Date' },
    {
      key: 'attendanceType',
      label: 'Assessment Mode',
      render: (row) => <StatusBadge status={row.attendanceType} />,
    },
    {
      key: 'marks',
      label: 'Marks Obtained',
      render: (row) =>
        row.marks !== null && row.marks !== undefined ? (
          <span className="font-semibold text-emerald-700">
            {row.marks} / {row.totalMarks || 100}
          </span>
        ) : (
          <span className="text-slate-400">Not graded</span>
        ),
    },
    {
      key: 'remarks',
      label: 'Faculty Remarks',
      render: (row) => (
        <span className="text-slate-700">
          {row.remarks || row.evaluationFeedback || <span className="text-slate-400">—</span>}
        </span>
      ),
    },
  ];

  return (
    <Layout title="Assessment Attendance">
      <div className="space-y-6">
        {errorMsg && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Attendance Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Assessments"
            value={summary.total}
            subtitle="Recorded weekly sessions"
            icon={CalendarCheck2}
            accent="indigo"
          />
          <StatCard
            title="Online Assessments"
            value={summary.online}
            subtitle="Attended remotely"
            icon={Laptop}
            accent="blue"
          />
          <StatCard
            title="Offline Assessments"
            value={summary.offline}
            subtitle="Attended in person"
            icon={Building2}
            accent="amber"
          />
          <StatCard
            title="Absent"
            value={summary.absent}
            subtitle="Missed assessments"
            icon={UserX}
            accent="rose"
          />
        </div>

        {/* Read-Only Attendance History */}
        <div>
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            Weekly Assessment Attendance History
          </h2>
          <DataTable
            columns={columns}
            data={attendances}
            loading={loading}
            emptyMessage="No weekly assessment attendance has been recorded yet."
          />
        </div>
      </div>
    </Layout>
  );
}
