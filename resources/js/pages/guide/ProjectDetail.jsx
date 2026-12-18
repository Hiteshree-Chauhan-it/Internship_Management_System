import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Plus,
  Eye,
  Download,
  ExternalLink,
  Calendar,
  FileText,
} from 'lucide-react';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { Button, Input, Textarea } from '../../components/FormFields';
import { api } from '../../api';

async function downloadSubmissionFile(sub, onError) {
  try {
    await api.downloadSubmission(sub.id, sub.attachmentName);
  } catch (err) {
    if (onError) onError(err.message || 'Failed to download document.');
  }
}

export default function GuideProjectDetail() {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [student, setStudent] = useState(null);
  const [request, setRequest] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  // Evaluation modal state
  const [evalTarget, setEvalTarget] = useState(null);
  const [marks, setMarks] = useState('');
  const [feedback, setFeedback] = useState('');

  // Document preview modal state
  const [previewTarget, setPreviewTarget] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);

  // Create weekly task modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskForm, setTaskForm] = useState({
    weekNumber: '',
    title: '',
    description: '',
    dueDate: '',
  });
  const [taskMsg, setTaskMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.getGuideProjectDetail(id);
      setProject(res.project);
      setStudent(res.student);
      setRequest(res.request);
      setSubmissions(res.submissions || []);
      setTasks(res.tasks || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load project details.');
    } finally {
      setLoading(false);
    }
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
    setErrorMsg('');
    try {
      await api.evaluateSubmission(evalTarget.id, marks, feedback);
      setEvalTarget(null);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save evaluation.');
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!project) return;
    setErrorMsg('');
    try {
      await api.addWeeklyTask({
        ...taskForm,
        projectId: project.id,
      });
      setTaskMsg(`Week ${taskForm.weekNumber} task assigned to ${project.studentName}.`);
      setTaskForm({ weekNumber: '', title: '', description: '', dueDate: '' });
      setTaskModalOpen(false);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to assign weekly task.');
    }
  };

  const openPreview = async (sub) => {
    setPreviewTarget(sub);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl('');
    }
    const isPdf = (sub.attachmentName || '').toLowerCase().endsWith('.pdf') || sub.fileType === 'application/pdf';
    if (!isPdf) return;
    setPreviewLoading(true);
    try {
      const res = await api.fetchSubmissionPreviewUrl(sub.id);
      setPreviewUrl(res.url);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load PDF preview.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl('');
    }
    setPreviewTarget(null);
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
      label: 'Remarks & Document',
      render: (row) => (
        <div className="max-w-xs space-y-1">
          <p className="text-slate-700 line-clamp-2">{row.summary}</p>
          <p className="text-xs text-slate-500">
            {row.hoursWorked} hrs • <span className="font-medium">{row.attachmentName}</span>
          </p>
        </div>
      ),
    },
    {
      key: 'document',
      label: 'Document',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => openPreview(row)}>
            <Eye className="w-3.5 h-3.5" />
            <span>View</span>
          </Button>
          <Button size="sm" variant="ghost" onClick={() => downloadSubmissionFile(row, setErrorMsg)}>
            <Download className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <StatusBadge status={row.status === 'evaluated' ? 'reviewed' : row.status} />
      ),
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/guide/projects"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Assigned Projects</span>
          </Link>

          <Button size="sm" onClick={() => setTaskModalOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>Assign Weekly Task</span>
          </Button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}

        {taskMsg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
            {taskMsg}
          </div>
        )}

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
            {(request?.companyWebsite || request?.companyLinkedin) && (
              <div className="flex items-center gap-2 mt-1 text-xs">
                {request.companyWebsite && (
                  <a
                    href={request.companyWebsite}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-indigo-600 hover:underline"
                  >
                    Website <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {request.companyLinkedin && (
                  <a
                    href={request.companyLinkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-indigo-600 hover:underline"
                  >
                    LinkedIn <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}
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

        {/* Assigned Weekly Tasks Overview */}
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Assigned Weekly Tasks ({tasks.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {tasks.map((t) => (
              <div
                key={t.id}
                className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70"
              >
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-indigo-700">Week {t.weekNumber}</span>
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <Calendar className="w-3 h-3" /> {t.dueDate}
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-900">{t.title}</p>
                <p className="text-xs text-slate-600 mt-1 line-clamp-2">{t.description}</p>
              </div>
            ))}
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

      {/* Create Weekly Task Modal */}
      <Modal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title={`Assign Weekly Task — ${project.id}`}
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Week Number"
              type="number"
              min="1"
              max="24"
              value={taskForm.weekNumber}
              onChange={(e) => setTaskForm({ ...taskForm, weekNumber: e.target.value })}
              placeholder="e.g., 4"
              required
            />
            <Input
              label="Deadline"
              type="date"
              value={taskForm.dueDate}
              onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
              required
            />
          </div>
          <Input
            label="Task Title"
            value={taskForm.title}
            onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
            placeholder="e.g., API Integration & Testing"
            required
          />
          <Textarea
            label="Task Description"
            value={taskForm.description}
            onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
            placeholder="Describe what the student needs to submit..."
            rows={3}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setTaskModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Assign Task</Button>
          </div>
        </form>
      </Modal>

      {/* Document Preview Modal */}
      <Modal
        isOpen={Boolean(previewTarget)}
        onClose={closePreview}
        title={previewTarget ? `Week ${previewTarget.weekNumber} — ${previewTarget.attachmentName}` : ''}
      >
        {previewTarget && (
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-semibold text-slate-800">{previewTarget.taskTitle}</p>
              <p className="text-slate-600">{previewTarget.summary}</p>
              <p className="text-slate-500">
                Submitted on {previewTarget.submittedAt} • {previewTarget.hoursWorked} hrs
              </p>
            </div>

            {previewLoading ? (
              <div className="p-8 text-center text-sm text-slate-500">Loading document preview...</div>
            ) : previewUrl ? (
              <iframe
                src={previewUrl}
                title={previewTarget.attachmentName}
                className="w-full h-80 rounded-lg border border-slate-200"
              />
            ) : (
              <div className="p-6 rounded-lg border border-dashed border-slate-300 text-center space-y-2">
                <FileText className="w-8 h-8 text-indigo-600 mx-auto" />
                <p className="text-sm font-medium text-slate-800">
                  {previewTarget.attachmentName}
                </p>
                <p className="text-xs text-slate-500">
                  Word documents cannot be previewed inline in the browser. Click Download to open it.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={closePreview}>
                Close
              </Button>
              <Button onClick={() => downloadSubmissionFile(previewTarget, setErrorMsg)}>
                <Download className="w-4 h-4" />
                <span>Download Document</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>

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
