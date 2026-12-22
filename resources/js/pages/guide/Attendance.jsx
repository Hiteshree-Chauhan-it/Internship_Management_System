import React, { useEffect, useState } from 'react';
import { CalendarCheck2, Save, Edit3 } from 'lucide-react';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { Button, Input, Select, Textarea } from '../../components/FormFields';
import { api } from '../../api';

const ATTENDANCE_OPTIONS = [
  { value: 'online', label: 'Online' },
  { value: 'offline', label: 'Offline' },
  { value: 'absent', label: 'Absent' },
];

export default function GuideAttendance() {
  const [attendances, setAttendances] = useState([]);
  const [students, setStudents] = useState([]);
  const [projects, setProjects] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingBulk, setSavingBulk] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Filters for History
  const [studentFilter, setStudentFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [weekFilter, setWeekFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  // Project-Week Attendance Recording State
  const [recProjectId, setRecProjectId] = useState('');
  const [recWeek, setRecWeek] = useState('1');
  const [recDate, setRecDate] = useState(new Date().toISOString().slice(0, 10));
  const [recEntries, setRecEntries] = useState({});

  // Single-row Update Modal
  const [editModal, setEditModal] = useState(null);
  const [editForm, setEditForm] = useState({
    studentProjectId: '',
    weekNumber: '1',
    attendanceType: 'online',
    assessmentDate: new Date().toISOString().slice(0, 10),
    remarks: '',
  });

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.getGuideAttendances({
        student_id: studentFilter,
        project_id: projectFilter,
        week_number: weekFilter,
        attendance_type: typeFilter,
      });
      const fetchedStudents = res.students || [];
      const fetchedProjects = res.projects || [];
      const fetchedAttendances = res.attendances || [];

      setAttendances(fetchedAttendances);
      setStudents(fetchedStudents);
      setProjects(fetchedProjects);
      setSummaries(res.summaries || []);

      if (!recProjectId && fetchedProjects.length > 0) {
        setRecProjectId(fetchedProjects[0].id);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not load attendance records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [studentFilter, projectFilter, weekFilter, typeFilter]);

  // Students belonging to the currently selected project for recording
  const projectStudents = students.filter((s) => s.projectId === recProjectId);

  // Pre-fill existing saved attendance whenever recProjectId, recWeek, or attendances change
  useEffect(() => {
    if (!recProjectId) return;
    const next = {};
    projectStudents.forEach((sp) => {
      const existing = attendances.find(
        (a) =>
          Number(a.studentProjectId) === Number(sp.id) &&
          Number(a.weekNumber) === Number(recWeek)
      );
      next[sp.id] = {
        attendanceType: existing?.attendanceType || 'online',
        remarks: existing?.remarks || '',
      };
    });
    setRecEntries(next);
  }, [recProjectId, recWeek, attendances.length, students.length]);

  const handleEntryChange = (spId, field, value) => {
    setRecEntries((prev) => ({
      ...prev,
      [spId]: {
        ...(prev[spId] || { attendanceType: 'online', remarks: '' }),
        [field]: value,
      },
    }));
  };

  const handleSaveBulkAttendance = async (e) => {
    e.preventDefault();
    if (!recProjectId || projectStudents.length === 0) return;

    setSavingBulk(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const records = projectStudents.map((sp) => ({
        studentProjectId: sp.id,
        attendanceType: recEntries[sp.id]?.attendanceType || 'online',
        remarks: recEntries[sp.id]?.remarks || '',
      }));

      await api.recordGuideBulkAttendance({
        projectId: recProjectId,
        weekNumber: Number(recWeek),
        assessmentDate: recDate,
        records,
      });

      setSuccessMsg(`Week ${recWeek} attendance saved for ${recProjectId}.`);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save attendance.');
    } finally {
      setSavingBulk(false);
    }
  };

  const openEditModal = (row) => {
    setEditModal(row);
    setEditForm({
      studentProjectId: String(row.studentProjectId),
      weekNumber: String(row.weekNumber),
      attendanceType: row.attendanceType,
      assessmentDate: row.assessmentDate || new Date().toISOString().slice(0, 10),
      remarks: row.remarks || '',
    });
  };

  const handleUpdateSingle = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await api.recordGuideAttendance(editForm);
      setSuccessMsg(`Attendance updated for Week ${editForm.weekNumber}.`);
      setEditModal(null);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update attendance.');
    }
  };

  const uniqueStudents = Array.from(
    new Map(students.map((s) => [s.studentId, s])).values()
  );

  const uniqueWeeks = Array.from(
    new Set([...attendances.map((a) => a.weekNumber), 1, 2, 3, 4, 5])
  ).sort((a, b) => a - b);

  const historyColumns = [
    {
      key: 'rollNo',
      label: 'Student ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-800">{row.rollNo || '—'}</span>
      ),
    },
    { key: 'studentName', label: 'Student Name' },
    {
      key: 'projectId',
      label: 'Project ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-indigo-700">{row.projectId}</span>
      ),
    },
    {
      key: 'weekNumber',
      label: 'Week Number',
      render: (row) => <span className="font-semibold">Week {row.weekNumber}</span>,
    },
    {
      key: 'attendanceType',
      label: 'Attendance Status',
      render: (row) => <StatusBadge status={row.attendanceType} />,
    },
    { key: 'assessmentDate', label: 'Recorded Date' },
    {
      key: 'remarks',
      label: 'Remarks',
      render: (row) => row.remarks || <span className="text-slate-400">—</span>,
    },
    {
      key: 'actions',
      label: 'Action',
      render: (row) => (
        <Button size="sm" variant="secondary" onClick={() => openEditModal(row)}>
          <Edit3 className="w-3.5 h-3.5" />
          <span>Update</span>
        </Button>
      ),
    },
  ];

  const summaryColumns = [
    {
      key: 'rollNo',
      label: 'Student ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-800">{row.rollNo || '—'}</span>
      ),
    },
    { key: 'studentName', label: 'Student Name' },
    {
      key: 'projectTitle',
      label: 'Project',
      render: (row) => `${row.projectId} — ${row.projectTitle}`,
    },
    { key: 'total', label: 'Sessions' },
    {
      key: 'online',
      label: 'Online',
      render: (row) => <span className="font-medium text-indigo-700">{row.online}</span>,
    },
    {
      key: 'offline',
      label: 'Offline',
      render: (row) => <span className="font-medium text-amber-700">{row.offline}</span>,
    },
    {
      key: 'absent',
      label: 'Absent',
      render: (row) => <span className="font-medium text-rose-700">{row.absent}</span>,
    },
    {
      key: 'attendanceRate',
      label: 'Attendance %',
      render: (row) => (
        <span className="font-semibold text-slate-900">{row.attendanceRate ?? 0}%</span>
      ),
    },
  ];

  return (
    <Layout title="Guide Portal — Attendance Management">
      <div className="space-y-6">
        {errorMsg && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
            {successMsg}
          </div>
        )}

        {/* 1. Attendance Recording Panel (Select Project -> Week -> Record per student) */}
        <form
          onSubmit={handleSaveBulkAttendance}
          className="bg-white rounded-lg border border-slate-200 p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Record Weekly Assessment Attendance
              </h2>
              <p className="text-xs text-slate-500">
                Select an assigned project and week to record or update individual student attendance.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Assigned Project"
              value={recProjectId}
              onChange={(e) => setRecProjectId(e.target.value)}
              options={
                projects.length > 0
                  ? projects.map((p) => ({
                      value: p.id,
                      label: `${p.id} — ${p.title}`,
                    }))
                  : [{ value: '', label: 'No assigned projects' }]
              }
            />
            <Select
              label="Week Number"
              value={recWeek}
              onChange={(e) => setRecWeek(e.target.value)}
              options={[1, 2, 3, 4, 5, 6, 7, 8].map((w) => ({
                value: String(w),
                label: `Week ${w}`,
              }))}
            />
            <Input
              label="Recorded Date"
              type="date"
              value={recDate}
              onChange={(e) => setRecDate(e.target.value)}
              required
            />
          </div>

          {projectStudents.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              No students assigned to the selected project.
            </p>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-2.5">Student ID</th>
                    <th className="px-4 py-2.5">Student Name</th>
                    <th className="px-4 py-2.5">Attendance Status</th>
                    <th className="px-4 py-2.5">Remarks (Optional)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {projectStudents.map((sp) => {
                    const entry = recEntries[sp.id] || { attendanceType: 'online', remarks: '' };
                    return (
                      <tr key={sp.id}>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                          {sp.rollNo}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                          {sp.studentName}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            {ATTENDANCE_OPTIONS.map((opt) => {
                              const active = entry.attendanceType === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => handleEntryChange(sp.id, 'attendanceType', opt.value)}
                                  className={`px-3 py-1 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
                                    active
                                      ? opt.value === 'absent'
                                        ? 'bg-rose-600 text-white border-rose-600'
                                        : opt.value === 'offline'
                                          ? 'bg-amber-600 text-white border-amber-600'
                                          : 'bg-indigo-600 text-white border-indigo-600'
                                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <input
                            type="text"
                            value={entry.remarks}
                            onChange={(e) => handleEntryChange(sp.id, 'remarks', e.target.value)}
                            placeholder="Optional remarks..."
                            className="w-full rounded-md border border-slate-300 px-2.5 py-1 text-xs focus:border-indigo-500 focus:outline-none"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" disabled={savingBulk || projectStudents.length === 0}>
              <Save className="w-4 h-4" />
              <span>{savingBulk ? 'Saving...' : `Save Week ${recWeek} Attendance`}</span>
            </Button>
          </div>
        </form>

        {/* 2. Student Attendance Summary */}
        <div>
          <h3 className="text-base font-semibold text-slate-900 mb-3">
            Student Attendance Summary
          </h3>
          <DataTable
            columns={summaryColumns}
            data={summaries}
            loading={loading}
            emptyMessage="No students assigned to you yet."
          />
        </div>

        {/* 3. Attendance History with Filters */}
        <div>
          <h3 className="text-base font-semibold text-slate-900 mb-3">
            Attendance History
          </h3>
          <DataTable
            columns={historyColumns}
            data={attendances}
            loading={loading}
            emptyMessage="No saved attendance records match your filters."
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={studentFilter}
                  onChange={(e) => setStudentFilter(e.target.value)}
                  options={[
                    { value: 'all', label: 'All Students' },
                    ...uniqueStudents.map((s) => ({
                      value: String(s.studentId),
                      label: `${s.studentName} (${s.rollNo})`,
                    })),
                  ]}
                />
                <Select
                  value={projectFilter}
                  onChange={(e) => setProjectFilter(e.target.value)}
                  options={[
                    { value: 'all', label: 'All Projects' },
                    ...projects.map((p) => ({
                      value: p.id,
                      label: `${p.id} — ${p.title}`,
                    })),
                  ]}
                />
                <Select
                  value={weekFilter}
                  onChange={(e) => setWeekFilter(e.target.value)}
                  options={[
                    { value: 'all', label: 'All Weeks' },
                    ...uniqueWeeks.map((w) => ({
                      value: String(w),
                      label: `Week ${w}`,
                    })),
                  ]}
                />
                <Select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  options={[
                    { value: 'all', label: 'All Attendance Types' },
                    ...ATTENDANCE_OPTIONS,
                  ]}
                />
              </div>
            }
          />
        </div>
      </div>

      {/* Update Single Attendance Record Modal */}
      <Modal
        isOpen={Boolean(editModal)}
        onClose={() => setEditModal(null)}
        title={`Update Attendance — ${editModal?.studentName || ''} (Week ${editModal?.weekNumber || ''})`}
      >
        <form onSubmit={handleUpdateSingle} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Attendance Status"
              value={editForm.attendanceType}
              onChange={(e) => setEditForm({ ...editForm, attendanceType: e.target.value })}
              options={ATTENDANCE_OPTIONS}
            />
            <Input
              label="Recorded Date"
              type="date"
              value={editForm.assessmentDate}
              onChange={(e) => setEditForm({ ...editForm, assessmentDate: e.target.value })}
              required
            />
          </div>
          <Textarea
            label="Remarks (Optional)"
            value={editForm.remarks}
            onChange={(e) => setEditForm({ ...editForm, remarks: e.target.value })}
            rows={3}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditModal(null)}>
              Cancel
            </Button>
            <Button type="submit">Update Attendance</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
