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
  RotateCcw,
  Users,
  Sparkles,
  Building2,
} from 'lucide-react';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { Button, Input, Select, Textarea } from '../../components/FormFields';
import { api } from '../../api';

const ASSESSMENT_OPTIONS = [
  { value: 'online', label: 'Online (Remote Assessment)' },
  { value: 'offline', label: 'Offline (Physical Assessment)' },
  { value: 'absent', label: 'Absent' },
];

export default function GuideProjectDetail() {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [student, setStudent] = useState(null);
  const [studentProjects, setStudentProjects] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('all');
  const [request, setRequest] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [attendances, setAttendances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Evaluation modal state
  const [evalTarget, setEvalTarget] = useState(null);
  const [marks, setMarks] = useState('');
  const [totalMarks, setTotalMarks] = useState('100');
  const [assessmentType, setAssessmentType] = useState('online');
  const [assessmentDate, setAssessmentDate] = useState(new Date().toISOString().slice(0, 10));
  const [feedback, setFeedback] = useState('');

  // Request Revision modal state
  const [revisionTarget, setRevisionTarget] = useState(null);
  const [revisionReason, setRevisionReason] = useState('');

  // Document preview modal state
  const [previewTarget, setPreviewTarget] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  // Create weekly task modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskForm, setTaskForm] = useState({
    weekNumber: '',
    title: '',
    description: '',
    dueDate: '',
  });
  const [taskMsg, setTaskMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.getGuideProjectDetail(id);
      setProject(res.project);
      setStudent(res.student);
      const spList = res.studentProjects || [];
      setStudentProjects(spList);
      if (spList.length > 0 && selectedStudentId === 'all') {
        setSelectedStudentId(String(spList[0].studentId));
      }
      setRequest(res.request);
      setSubmissions(res.submissions || []);
      setTasks(res.tasks || []);
      setAttendances(res.attendances || []);
    } catch (err) {
      setErrorMsg(err.message || 'Could not load project details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const activeStudentProject =
    studentProjects.find((sp) => String(sp.studentId) === String(selectedStudentId)) || null;

  const filteredSubmissions =
    selectedStudentId === 'all'
      ? submissions
      : submissions.filter((s) => String(s.studentId) === String(selectedStudentId));

  const filteredTasks = tasks.filter((t) => {
    if (selectedStudentId === 'all') return true;
    if (!t.studentId && !t.studentProjectId) return true;
    return String(t.studentId) === String(selectedStudentId);
  });

  const filteredAttendances =
    selectedStudentId === 'all'
      ? attendances
      : attendances.filter((a) => String(a.studentId) === String(selectedStudentId));

  const openEvaluation = (sub) => {
    setEvalTarget(sub);
    setMarks(sub.marks !== null && sub.marks !== undefined ? String(sub.marks) : '');
    setTotalMarks(String(sub.totalMarks || 100));
    setAssessmentType(sub.assessmentType || 'online');
    setAssessmentDate(new Date().toISOString().slice(0, 10));
    setFeedback(sub.guideFeedback || '');
  };

  const handleEvaluate = async (e) => {
    e.preventDefault();
    if (!evalTarget) return;
    setErrorMsg('');
    try {
      await api.evaluateSubmission(evalTarget.id, {
        marks: Number(marks),
        totalMarks: Number(totalMarks),
        assessmentType,
        assessmentDate,
        feedback,
      });
      setEvalTarget(null);
      setTaskMsg(
        `Evaluated ${evalTarget.studentName} — Week ${evalTarget.weekNumber} (${marks}/${totalMarks}, ${assessmentType.toUpperCase()}).`
      );
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save evaluation.');
    }
  };

  const openRevision = (sub) => {
    setRevisionTarget(sub);
    setRevisionReason(sub.revisionReason || '');
  };

  const handleRequestRevision = async (e) => {
    e.preventDefault();
    if (!revisionTarget) return;
    setErrorMsg('');
    try {
      await api.requestRevision(revisionTarget.id, revisionReason);
      setRevisionTarget(null);
      setTaskMsg(
        `Revision requested for ${revisionTarget.studentName} (Week ${revisionTarget.weekNumber}).`
      );
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to request revision.');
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
      setTaskMsg(`Week ${taskForm.weekNumber} task assigned.`);
      setTaskForm({ weekNumber: '', title: '', description: '', dueDate: '' });
      setTaskModalOpen(false);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to assign task.');
    }
  };

  const handleGenerateAssignments = async () => {
    if (!project) return;
    setErrorMsg('');
    try {
      const res = await api.generateProjectAssignments(project.id, 'guide');
      setTaskMsg(res.message || 'Weekly assignments generated.');
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to generate assignments.');
    }
  };

  const handleViewDocument = async (sub) => {
    setPreviewTarget(sub);
    setPreviewUrl('');
    if (sub.fileType === 'application/pdf' || (sub.attachmentName || '').toLowerCase().endsWith('.pdf')) {
      try {
        const blobUrl = await api.fetchSubmissionBlobUrl(sub.id, true);
        setPreviewUrl(blobUrl);
      } catch {
        setPreviewUrl('');
      }
    }
  };

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setPreviewTarget(null);
  };

  const handleDownload = async (sub) => {
    try {
      const blobUrl = await api.fetchSubmissionBlobUrl(sub.id, false);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = sub.attachmentName || `Week${sub.weekNumber}_Report.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch (err) {
      setErrorMsg(err.message || 'Could not download the file.');
    }
  };

  const columns = [
    {
      key: 'studentName',
      label: 'Student',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.studentName}</p>
          <p className="text-xs text-slate-500">
            Week {row.weekNumber} • Rev {row.revisionNumber || 1}
          </p>
        </div>
      ),
    },
    { key: 'taskTitle', label: 'Assignment' },
    {
      key: 'workMode',
      label: 'Work / Assessment',
      render: (row) => (
        <div className="flex flex-col gap-1">
          <StatusBadge status={row.workMode || 'online'} />
          {row.assessmentType && (
            <span className="text-[11px] text-slate-500">
              Assessed: <strong className="uppercase">{row.assessmentType}</strong>
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'summary',
      label: 'Remarks & Document',
      render: (row) => (
        <div className="max-w-xs space-y-1">
          <p className="text-slate-700 line-clamp-2">{row.summary}</p>
          <p className="text-xs text-slate-500">
            {row.hoursWorked} hrs • <span className="font-medium">{row.attachmentName}</span>
          </p>
          {row.status === 'revision_required' && row.revisionReason && (
            <p className="text-xs text-rose-600 line-clamp-2">
              Revision: {row.revisionReason}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'document',
      label: 'Document',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => handleViewDocument(row)}>
            <Eye className="w-3.5 h-3.5" />
            <span>View</span>
          </Button>
          <Button size="sm" variant="ghost" onClick={() => handleDownload(row)}>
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
        row.marks !== null && row.marks !== undefined ? (
          <span className="font-semibold text-emerald-700">
            {row.marks} / {row.totalMarks || 100}
          </span>
        ) : (
          <span className="text-slate-400">Not graded</span>
        ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => openEvaluation(row)}>
            <Award className="w-3.5 h-3.5" />
            <span>{row.status === 'evaluated' ? 'Edit Marks' : 'Evaluate'}</span>
          </Button>
          <Button size="sm" variant="danger" onClick={() => openRevision(row)}>
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Revision</span>
          </Button>
        </div>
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
          <p className="text-sm text-slate-600">{errorMsg || 'Project not found.'}</p>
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

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={handleGenerateAssignments}>
              <Sparkles className="w-4 h-4" />
              <span>Generate Weekly Assignments</span>
            </Button>
            <Button size="sm" onClick={() => setTaskModalOpen(true)}>
              <Plus className="w-4 h-4" />
              <span>Assign Custom Task</span>
            </Button>
          </div>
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

        {/* Enhanced Assigned Project Card */}
        <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="font-mono text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded">
                  {project.id}
                </span>
                <StatusBadge status={project.status} />
                {project.workMode && <StatusBadge status={project.workMode} />}
                {project.isShared && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                    <Users className="w-3.5 h-3.5" />
                    Shared ({studentProjects.length} Students)
                  </span>
                )}
              </div>
              <h2 className="text-xl font-semibold text-slate-900">{project.title}</h2>
              {project.description && (
                <p className="text-sm text-slate-600 mt-1">{project.description}</p>
              )}
            </div>

            <div className="text-sm text-right">
              <p className="text-xs text-slate-500">Company</p>
              <p className="font-medium text-slate-900 inline-flex items-center gap-1">
                <Building2 className="w-4 h-4 text-slate-400" />
                {project.companyName}
              </p>
              {(project.companyWebsite || request?.companyWebsite || project.companyLinkedin || request?.companyLinkedin) && (
                <div className="flex items-center justify-end gap-2 mt-1 text-xs">
                  {(project.companyWebsite || request?.companyWebsite) && (
                    <a
                      href={project.companyWebsite || request?.companyWebsite}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-indigo-600 hover:underline"
                    >
                      Website <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {(project.companyLinkedin || request?.companyLinkedin) && (
                    <a
                      href={project.companyLinkedin || request?.companyLinkedin}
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
          </div>

          {/* Individual Student Switcher (for Shared Projects) */}
          {studentProjects.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Select Student Record (Independent Evaluation & Attendance)
                </p>
                <Link
                  to="/guide/attendance"
                  className="text-xs font-medium text-indigo-600 hover:underline"
                >
                  Open Attendance Manager →
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {studentProjects.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setSelectedStudentId(String(sp.studentId))}
                    className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      String(selectedStudentId) === String(sp.studentId)
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {sp.studentName} ({sp.rollNo}) • {sp.completedWeeksCount}/5 wks
                  </button>
                ))}
                {studentProjects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSelectedStudentId('all')}
                    className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      selectedStudentId === 'all'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    All Students ({studentProjects.length})
                  </button>
                )}
              </div>

              {activeStudentProject && (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <div>
                    <span className="text-slate-500 block">Selected Student</span>
                    <strong className="text-slate-900">
                      {activeStudentProject.studentName} ({activeStudentProject.rollNo})
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Internship Dates</span>
                    <strong className="text-slate-800">
                      {activeStudentProject.startDate || project.startDate || '—'} to{' '}
                      {activeStudentProject.endDate || project.endDate || '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Weekly Progress</span>
                    <strong className="text-slate-900">
                      {activeStudentProject.completedWeeksCount} / {activeStudentProject.minRequiredWeeks} weeks
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Recorded Attendances</span>
                    <strong className="text-slate-900">{filteredAttendances.length} session(s)</strong>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Assigned Weekly Assignments Overview */}
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Weekly Assignments ({filteredTasks.length})
            </h2>
          </div>
          {filteredTasks.length === 0 ? (
            <p className="text-sm text-slate-500">
              No weekly assignments generated yet. Click "Generate Weekly Assignments" above.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredTasks.map((t) => (
                <div
                  key={t.id}
                  className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-indigo-700">
                      Week {t.weekNumber}
                      {t.isAutoGenerated ? ' • Auto' : ''}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Calendar className="w-3 h-3" /> Due: {t.dueDate}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-900">{t.title}</p>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">{t.description}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Submitted Reports & Evaluation */}
        <div>
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            Weekly Reports & Evaluation ({filteredSubmissions.length})
          </h2>
          <DataTable
            columns={columns}
            data={filteredSubmissions}
            emptyMessage="No weekly reports submitted for this selection yet."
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
              max="52"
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
        title={previewTarget ? `Week ${previewTarget.weekNumber} (Rev ${previewTarget.revisionNumber || 1}) — ${previewTarget.attachmentName}` : ''}
      >
        {previewTarget && (
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-semibold text-slate-800">{previewTarget.taskTitle}</p>
              <p className="text-slate-600">{previewTarget.summary}</p>
              <p className="text-slate-500">
                Submitted on {previewTarget.submittedAt} • {previewTarget.hoursWorked} hrs • Mode: {(previewTarget.workMode || 'online').toUpperCase()}
              </p>
            </div>

            {previewUrl ? (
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
                  Click Download Document to open this file locally.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={closePreview}>
                Close
              </Button>
              <Button onClick={() => handleDownload(previewTarget)}>
                <Download className="w-4 h-4" />
                <span>Download Document</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Evaluation Modal (with Independent Assessment Attendance Type & Total Marks) */}
      <Modal
        isOpen={Boolean(evalTarget)}
        onClose={() => setEvalTarget(null)}
        title={`Evaluate ${evalTarget?.studentName || ''} — Week ${evalTarget?.weekNumber || ''} (Rev ${evalTarget?.revisionNumber || 1})`}
      >
        {evalTarget && (
          <form onSubmit={handleEvaluate} className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-semibold text-slate-800">{evalTarget.taskTitle}</p>
              <p className="text-slate-600">{evalTarget.summary}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Assessment Mode / Attendance"
                value={assessmentType}
                onChange={(e) => setAssessmentType(e.target.value)}
                options={ASSESSMENT_OPTIONS}
              />
              <Input
                label="Assessment Date"
                type="date"
                value={assessmentDate}
                onChange={(e) => setAssessmentDate(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Marks Obtained"
                type="number"
                min="0"
                max={totalMarks || 100}
                value={marks}
                onChange={(e) => setMarks(e.target.value)}
                required
              />
              <Input
                label="Total Marks"
                type="number"
                min="1"
                max="100"
                value={totalMarks}
                onChange={(e) => setTotalMarks(e.target.value)}
                required
              />
            </div>

            <Textarea
              label="Faculty Guide Remarks"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Provide individual feedback for this student..."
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

      {/* Request Revision Modal */}
      <Modal
        isOpen={Boolean(revisionTarget)}
        onClose={() => setRevisionTarget(null)}
        title={`Request Revision — ${revisionTarget?.studentName || ''} (Week ${revisionTarget?.weekNumber || ''})`}
      >
        {revisionTarget && (
          <form onSubmit={handleRequestRevision} className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-semibold text-slate-800">{revisionTarget.taskTitle}</p>
              <p className="text-slate-600">File: {revisionTarget.attachmentName}</p>
            </div>
            <Textarea
              label="Revision Reason / Feedback for Student"
              value={revisionReason}
              onChange={(e) => setRevisionReason(e.target.value)}
              placeholder="Explain what needs to be updated or corrected in the revised submission..."
              rows={4}
              required
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setRevisionTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger">
                Send Revision Request
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </Layout>
  );
}
