import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import { Button, Input, Textarea } from '../../components/FormFields';
import { api } from '../../api';

export default function AdminTasks() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [form, setForm] = useState({
    weekNumber: '',
    title: '',
    description: '',
    dueDate: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminOverview();
      setTasks(res.tasks || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load weekly tasks.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await api.addWeeklyTask(form);
      setForm({ weekNumber: '', title: '', description: '', dueDate: '' });
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to add weekly task.');
    }
  };

  const handleDelete = async (taskId) => {
    setErrorMsg('');
    try {
      await api.deleteWeeklyTask(taskId);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to delete weekly task.');
    }
  };

  const columns = [
    {
      key: 'weekNumber',
      label: 'Week',
      render: (row) => <span className="font-semibold text-indigo-700">Week {row.weekNumber}</span>,
    },
    { key: 'title', label: 'Task Title' },
    { key: 'description', label: 'Instructions' },
    { key: 'dueDate', label: 'Due Date' },
    {
      key: 'actions',
      label: 'Action',
      render: (row) => (
        <Button variant="ghost" size="sm" onClick={() => handleDelete(row.id)}>
          <Trash2 className="w-4 h-4 text-rose-600" />
        </Button>
      ),
    },
  ];

  return (
    <Layout title="Weekly Task Management">
      <div className="space-y-6">
        {errorMsg && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}
        {/* Create Weekly Task Form */}
        <div className="bg-white rounded-lg border border-slate-200 p-5 sm:p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Create Weekly Internship Task
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Define weekly milestones that students will submit reports against.
          </p>

          <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Week Number"
              type="number"
              min="1"
              max="24"
              value={form.weekNumber}
              onChange={(e) => setForm({ ...form, weekNumber: e.target.value })}
              placeholder="e.g., 4"
              required
            />
            <Input
              label="Task Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Mid-Term Evaluation Prep"
              required
            />
            <Input
              label="Due Date"
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              required
            />
            <Textarea
              label="Task Description & Deliverables"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Specify what students should include in their weekly report..."
              className="sm:col-span-3"
              rows={2}
              required
            />
            <div className="sm:col-span-3 flex justify-end">
              <Button type="submit">
                <Plus className="w-4 h-4" />
                <span>Add Weekly Task</span>
              </Button>
            </div>
          </form>
        </div>

        {/* Tasks List */}
        <DataTable
          columns={columns}
          data={tasks}
          loading={loading}
          emptyMessage="No weekly tasks defined yet."
        />
      </div>
    </Layout>
  );
}
