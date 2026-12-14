import React, { useEffect, useState } from 'react';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import { Button, Input, Select, Textarea } from '../../components/FormFields';
import { useAuth } from '../../AuthContext';
import { api } from '../../api';

export default function StudentReports() {
  const { user } = useAuth();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState({
    weekNumber: '1',
    taskTitle: '',
    hoursWorked: '40',
    attachmentName: '',
    summary: '',
    challenges: '',
  });

  const loadData = async () => {
    setLoading(true);
    const res = await api.getStudentDashboard(user.id);
    setProject(res.project);
    setTasks(res.tasks);
    setSubmissions(res.submissions);
    if (res.tasks.length > 0 && !form.taskTitle) {
      setForm((prev) => ({
        ...prev,
        weekNumber: String(res.tasks[0].weekNumber),
        taskTitle: res.tasks[0].title,
      }));
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [user.id]);

  const handleTaskSelect = (e) => {
    const weekNum = e.target.value;
    const found = tasks.find((t) => String(t.weekNumber) === weekNum);
    setForm((prev) => ({
      ...prev,
      weekNumber: weekNum,
      taskTitle: found ? found.title : '',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.submitWeeklyReport(user, {
        ...form,
        weekNumber: Number(form.weekNumber),
        hoursWorked: Number(form.hoursWorked),
      });
      setSuccess(`Week ${form.weekNumber} report submitted successfully.`);
      setForm((prev) => ({
        ...prev,
        attachmentName: '',
        summary: '',
        challenges: '',
      }));
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const columns = [
    {
      key: 'weekNumber',
      label: 'Week',
      render: (row) => <span className="font-medium">Week {row.weekNumber}</span>,
    },
    { key: 'taskTitle', label: 'Task' },
    { key: 'hoursWorked', label: 'Hours' },
    { key: 'submittedAt', label: 'Submitted On' },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'marks',
      label: 'Marks',
      render: (row) =>
        row.marks !== null ? (
          <span className="font-semibold text-emerald-700">{row.marks} / 100</span>
        ) : (
          <span className="text-slate-400">Pending</span>
        ),
    },
    {
      key: 'guideFeedback',
      label: 'Guide Feedback',
      render: (row) => row.guideFeedback || <span className="text-slate-400">—</span>,
    },
  ];

  return (
    <Layout title="Weekly Reports">
      <div className="space-y-6">
        {/* Submit Report Card */}
        <div className="bg-white rounded-lg border border-slate-200 p-5 sm:p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Submit Weekly Progress Report
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            {project
              ? `Active Project: ${project.id} — ${project.title}`
              : 'You can submit reports once your internship is approved and a project is allocated.'}
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {error}
            </div>
          )}
          {success && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Select Week / Task"
              value={form.weekNumber}
              onChange={handleTaskSelect}
              options={tasks.map((t) => ({
                value: String(t.weekNumber),
                label: `Week ${t.weekNumber}: ${t.title}`,
              }))}
            />
            <Input
              label="Hours Worked"
              type="number"
              min="1"
              max="80"
              value={form.hoursWorked}
              onChange={(e) => setForm({ ...form, hoursWorked: e.target.value })}
              required
            />
            <Input
              label="Report File / Document Name"
              value={form.attachmentName}
              onChange={(e) => setForm({ ...form, attachmentName: e.target.value })}
              placeholder="e.g., Week3_Report.pdf"
              className="sm:col-span-2"
              required
            />
            <Textarea
              label="Work Done Summary"
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="Summarize tasks completed, modules built, and learnings..."
              className="sm:col-span-2"
              required
            />
            <Textarea
              label="Challenges / Blockers (Optional)"
              value={form.challenges}
              onChange={(e) => setForm({ ...form, challenges: e.target.value })}
              placeholder="Any technical or scheduling challenges..."
              rows={2}
              className="sm:col-span-2"
            />
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" disabled={!project}>
                Submit Report
              </Button>
            </div>
          </form>
        </div>

        {/* Submitted Reports Table */}
        <div>
          <h3 className="text-base font-semibold text-slate-900 mb-3">
            Submitted Weekly Reports
          </h3>
          <DataTable
            columns={columns}
            data={submissions}
            loading={loading}
            emptyMessage="No weekly reports submitted yet."
          />
        </div>
      </div>
    </Layout>
  );
}
