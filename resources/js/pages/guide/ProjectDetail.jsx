import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Award } from 'lucide-react';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { Button, Input, Textarea } from '../../components/FormFields';
import { api } from '../../api';

export default function GuideProjectDetail() {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [student, setStudent] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [evalTarget, setEvalTarget] = useState(null);
  const [marks, setMarks] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadData = async () => {
    setLoading(true);
    const res = await api.getGuideProjectDetail(id);
    setProject(res.project);
    setStudent(res.student);
    setSubmissions(res.submissions);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const openEvaluation = (sub) => {
    setEvalTarget(sub);
    setMarks(sub.marks !== null ? String(sub.marks) : '');
    setFeedback(sub.guideFeedback || '');
  };

  const handleEvaluate = async (e) => {
    e.preventDefault();
    if (!evalTarget) return;
    await api.evaluateSubmission(evalTarget.id, marks, feedback);
    setEvalTarget(null);
    await loadData();
  };

  const columns = [
    {
      key: 'weekNumber',
      label: 'Week',
      render: (row) => <span className="font-semibold">Week {row.weekNumber}</span>,
    },
    { key: 'taskTitle', label: 'Task' },
    {
      key: 'summary',
      label: 'Work Summary',
      render: (row) => (
        <div className="max-w-xs">
          <p className="text-slate-700 line-clamp-2">{row.summary}</p>
          <p className="text-xs text-slate-400 mt-0.5">
            {row.hoursWorked} hrs • {row.attachmentName}
          </p>
        </div>
      ),
    },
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
          <span className="text-slate-400">Not graded</span>
        ),
    },
    {
      key: 'actions',
      label: 'Evaluation',
      render: (row) => (
        <Button size="sm" variant="secondary" onClick={() => openEvaluation(row)}>
          <Award className="w-3.5 h-3.5" />
          <span>{row.status === 'evaluated' ? 'Edit Marks' : 'Evaluate'}</span>
        </Button>
      ),
    },
  ];

  if (loading) {
    return (
      <Layout title="Project Evaluation">
        <div className="p-10 text-center text-sm text-slate-500">Loading project...</div>
      </Layout>
    );
  }

  if (!project) {
    return (
      <Layout title="Project Not Found">
        <div className="bg-white rounded-lg border border-slate-200 p-8 text-center">
          <p className="text-sm text-slate-600">Project not found.</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title={`Project ${project.id}`}>
      <div className="space-y-6">
        <Link
          to="/guide/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Assigned Projects</span>
        </Link>

        {/* Project & Student Summary */}
        <div className="bg-white rounded-lg border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-xs text-slate-500">Project ID & Title</p>
            <p className="font-semibold text-slate-900 mt-0.5">
              {project.id} — {project.title}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Company</p>
            <p className="font-medium text-slate-900 mt-0.5">{project.companyName}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Allocated Student</p>
            <p className="font-medium text-slate-900 mt-0.5">
              {student?.name || project.studentName} ({project.rollNo})
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Student Email</p>
            <p className="text-slate-700 mt-0.5">{student?.email || '—'}</p>
          </div>
        </div>

        {/* Submitted Reports & Evaluation */}
        <div>
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            Weekly Reports Submitted by Student
          </h2>
          <DataTable
            columns={columns}
            data={submissions}
            emptyMessage="No weekly reports submitted by this student yet."
          />
        </div>
      </div>

      {/* Evaluation Modal */}
      <Modal
        isOpen={Boolean(evalTarget)}
        onClose={() => setEvalTarget(null)}
        title={`Evaluate Week ${evalTarget?.weekNumber || ''} Report`}
      >
        {evalTarget && (
          <form onSubmit={handleEvaluate} className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-semibold text-slate-800">{evalTarget.taskTitle}</p>
              <p className="text-slate-600">{evalTarget.summary}</p>
              {evalTarget.challenges && (
                <p className="text-slate-500">Challenges: {evalTarget.challenges}</p>
              )}
            </div>
            <Input
              label="Marks (Out of 100)"
              type="number"
              min="0"
              max="100"
              value={marks}
              onChange={(e) => setMarks(e.target.value)}
              required
            />
            <Textarea
              label="Faculty Guide Feedback"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Provide constructive feedback on the student's weekly progress..."
              required
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setEvalTarget(null)}>
                Cancel
              </Button>
              <Button type="submit">Save Evaluation</Button>
            </div>
          </form>
        )}
      </Modal>
    </Layout>
  );
}
