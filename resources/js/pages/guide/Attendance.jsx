import React, { useEffect, useState } from 'react';
import { CalendarCheck2, Plus, Edit3 } from 'lucide-react';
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
  const [summaries, setSummaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Filters
  const [studentFilter, setStudentFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [weekFilter, setWeekFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  // Record / Update modal
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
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
      setAttendances(res.attendances || []);
      setStudents(res.students || []);
      setSummaries(res.summaries || []);
      if (!form.studentProjectId && res.students?.length > 0) {
        setForm((prev) => ({ ...prev, studentProjectId: String(res.students[0].id) }));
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

  const openNewModal = () => {
    setForm({
      studentProjectId: students[0] ? String(students[0].id) : '',
      weekNumber: '1',
      attendanceType: 'online',
      assessmentDate: new Date().toISOString().slice(0, 10),
      remarks: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (row) => {
    setForm({
      studentProjectId: String(row.studentProjectId),
      weekNumber: String(row.weekNumber),
      attendanceType: row.attendanceType,
      assessmentDate: row.assessmentDate || new Date().toISOString().slice(0, 10),
      remarks: row.remarks || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await api.recordGuideAttendance(form);
      setSuccessMsg(`Attendance saved for Week ${form.weekNumber}.`);
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save attendance.');
    }
  };

  const uniqueProjects = Array.from(
    new Map(students.map((s) => [s.projectId, { id: s.projectId, title: s.projectTitle }])).values()
  );

  const uniqueWeeks = Array.from(
    new Set([...attendances.map((a) => a.weekNumber), 1, 2, 3, 4, 5])
  ).sort((a, b) => a - b);

  const historyColumns = [
    {
      key: 'studentName',
      label: 'Student',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.studentName}</p>
          <p className="text-xs text-slate-500">
            ID: {row.rollNo || row.studentId}
          </p>
        </div>
      ),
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
    {
      key: 'weekNumber',
      label: 'Week',
      render: (row) => <span className="font-semibold">Week {row.weekNumber}</span>,
    },
    { key: 'assessmentDate', label: 'Assessment Date' },
    {
      key: 'attendanceType',
      label: 'Attendance',
      render: (row) => <StatusBadge status={row.attendanceType} />,
    },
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
      key: 'studentName',
      label: 'Student',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.studentName}</p>
          <p className="text-xs text-slate-500">{row.rollNo}</p>
        </div>
      ),
    },
    {
      key: 'projectTitle',
      label: 'Project',
      render: (row) => `${row.projectId} — ${row.projectTitle}`,
    },
    { key: 'total', label: 'Total' },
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
  ];

  return (
    <Layout title="Guide Portal — Attendance Management">
      <div className="space-y-6">
        <div className="bg-white rounded-lg border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Weekly Assessment Attendance
              </h2>
              <p className="text-xs text-slate-500">
                Record and manage Online, Offline, or Absent status individually for each assigned student.
              </p>
            </div>
          </div>
          <Button size="sm" onClick={openNewModal} disabled={students.length === 0}>
            <Plus className="w-4 h-4" />
            <span>Record Attendance</span>
          </Button>
        </div>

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

        {/* Per-Student Attendance Summary */}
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

        {/* Filters + Week-wise History */}
        <div>
          <h3 className="text-base font-semibold text-slate-900 mb-3">
            Attendance History (Week-wise)
          </h3>
          <DataTable
            columns={historyColumns}
            data={attendances}
            loading={loading}
            emptyMessage="No attendance records match your filters."
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={studentFilter}
                  onChange={(e) => setStudentFilter(e.target.value)}
                  options={[
                    { value: 'all', label: 'All Students' },
                    ...students.map((s) => ({
                      value: String(s.studentId),
                      label: s.studentName,
                    })),
                  ]}
                />
                <Select
                  value={projectFilter}
                  onChange={(e) => setProjectFilter(e.target.value)}
                  options={[
                    { value: 'all', label: 'All Projects' },
                    ...uniqueProjects.map((p) => ({
                      value: p.id,
                      label: `${p.id} (${p.title})`,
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
                    { value: 'all', label: 'All Types' },
                    ...ATTENDANCE_OPTIONS,
                  ]}
                />
              </div>
            }
          />
        </div>
      </div>

      {/* Record / Update Attendance Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record / Update Assessment Attendance"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Select
            label="Assigned Student"
            value={form.studentProjectId}
            onChange={(e) => setForm({ ...form, studentProjectId: e.target.value })}
            options={students.map((s) => ({
              value: String(s.id),
              label: `${s.studentName} (${s.rollNo}) — ${s.projectId}`,
            }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Week Number"
              type="number"
              min="1"
              max="52"
              value={form.weekNumber}
              onChange={(e) => setForm({ ...form, weekNumber: e.target.value })}
              required
            />
            <Input
              label="Assessment Date"
              type="date"
              value={form.assessmentDate}
              onChange={(e) => setForm({ ...form, assessmentDate: e.target.value })}
              required
            />
          </div>
          <Select
            label="Attendance Type"
            value={form.attendanceType}
            onChange={(e) => setForm({ ...form, attendanceType: e.target.value })}
            options={ATTENDANCE_OPTIONS}
          />
          <Textarea
            label="Remarks (Optional)"
            value={form.remarks}
            onChange={(e) => setForm({ ...form, remarks: e.target.value })}
            placeholder="Optional notes about this assessment session..."
            rows={3}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Attendance</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
