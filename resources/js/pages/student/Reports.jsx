import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  FileText,
  Upload,
  CheckCircle2,
  Clock,
  Award,
  Download,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { Button, Input, Select, Textarea } from '../../components/FormFields';
import { useAuth } from '../../AuthContext';
import { api } from '../../api';

const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const WORK_MODE_OPTIONS = [
  { value: 'online', label: 'Online (Remote)' },
  { value: 'offline', label: 'Offline (On-Site)' },
  { value: 'hybrid', label: 'Hybrid' },
];

function getDetailedTaskStatus(taskSubmissions) {
  if (!taskSubmissions || taskSubmissions.length === 0) return 'not_started';
  const latest = taskSubmissions[0];
  if (latest.status === 'evaluated') return 'reviewed';
  if (latest.status === 'revision_required') return 'revision_required';
  return 'submitted';
}

function hasSubmissionForTask(taskSubmissions) {
  return Array.isArray(taskSubmissions) && taskSubmissions.length > 0;
}

export default function StudentReports() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [currentWeekNumber, setCurrentWeekNumber] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('current'); // 'current' | 'submitted'

  const [selectedTask, setSelectedTask] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [workMode, setWorkMode] = useState('online');
  const [remarks, setRemarks] = useState('');
  const [hoursWorked, setHoursWorked] = useState('40');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.getStudentDashboard(user.id);
      setProject(res.project);
      const loadedTasks = res.tasks || [];
      setTasks(loadedTasks);
      setSubmissions(res.submissions || []);
      setCurrentWeekNumber(res.dashboardSummary?.currentWeek?.weekNumber || null);

      const weekQuery = searchParams.get('week');
      if (weekQuery && loadedTasks.length > 0) {
        const target = loadedTasks.find((t) => String(t.weekNumber) === String(weekQuery));
        if (target) {
          setSelectedTask(target);
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to load weekly tasks.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user.id]);

  const submissionsForTask = (weekNumber) =>
    submissions.filter((s) => Number(s.weekNumber) === Number(weekNumber));

  const openTask = (task) => {
    const existing = submissionsForTask(task.weekNumber);
    setSelectedTask(task);
    setSelectedFile(null);
    setWorkMode(existing[0]?.workMode || 'online');
    setRemarks('');
    setHoursWorked('40');
    setError('');
    setSuccess('');
    setSearchParams({ week: String(task.weekNumber) });
  };

  const closeTask = () => {
    setSelectedTask(null);
    setSearchParams({});
  };

  const handleFileChange = (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const lowerName = file.name.toLowerCase();
    const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!hasValidExt) {
      setError('Invalid file format. Please upload a PDF (.pdf) or Word document (.doc, .docx).');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError('File size exceeds 5 MB limit. Please upload a smaller document.');
      e.target.value = '';
      return;
    }

    setSelectedFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTask) return;
    setError('');
    setSuccess('');

    if (!selectedFile) {
      setError('Please upload your weekly report document (.pdf, .doc, or .docx).');
      return;
    }

    setSubmitting(true);
    try {
      await api.submitWeeklyReport(user, {
        taskId: selectedTask.id,
        weekNumber: selectedTask.weekNumber,
        taskTitle: selectedTask.title,
        hoursWorked: Number(hoursWorked),
        workMode,
        file: selectedFile,
        summary: remarks.trim(),
      });
      setSuccess(`Week ${selectedTask.weekNumber} report submitted successfully.`);
      setSelectedFile(null);
      setRemarks('');
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateWorkMode = async (submissionId, nextMode) => {
    setError('');
    setSuccess('');
    try {
      await api.updateSubmissionWorkMode(submissionId, nextMode);
      setSuccess(`Updated weekly work mode to ${nextMode.toUpperCase()}.`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to update work mode.');
    }
  };

  const handleDownload = async (sub) => {
    try {
      const url = await api.fetchSubmissionBlobUrl(sub.id, false);
      const a = document.createElement('a');
      a.href = url;
      a.download = sub.attachmentName || `Week${sub.weekNumber}_Report.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err.message || 'Unable to download file.');
    }
  };

  const completedWeeks =
    project?.completedWeeksCount ?? new Set(submissions.map((s) => s.weekNumber)).size;
  const minRequiredWeeks = project?.minRequiredWeeks ?? 5;
  const progressPct = Math.min(100, Math.round((completedWeeks / minRequiredWeeks) * 100));

  if (loading) {
    return (
      <Layout title="Weekly Reports">
        <div className="p-10 text-center text-sm text-slate-500">
          Loading weekly tasks...
        </div>
      </Layout>
    );
  }

  // Classroom Task Detail View
  if (selectedTask) {
    const taskSubs = submissionsForTask(selectedTask.weekNumber);
    const taskStatus = getDetailedTaskStatus(taskSubs);
    const latestSub = taskSubs[0];
    const isRevisionRequired = latestSub?.status === 'revision_required';

    return (
      <Layout title={`Week ${selectedTask.weekNumber} — ${selectedTask.title}`}>
        <div className="space-y-6">
          <button
            type="button"
            onClick={closeTask}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Weekly Reports</span>
          </button>

          {isRevisionRequired && (
            <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold text-rose-900">
                  Revision Requested by Faculty Guide
                </p>
                <p className="text-rose-700 mt-0.5">
                  {latestSub.revisionReason || 'Please upload a revised report with updated details.'}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Task Details + Submission History */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <span className="inline-block text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full mb-2">
                      Week {selectedTask.weekNumber}
                    </span>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {selectedTask.title}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    {latestSub?.workMode && <StatusBadge status={latestSub.workMode} />}
                    <StatusBadge status={taskStatus} />
                  </div>
                </div>

                <p className="mt-4 text-sm text-slate-700 leading-relaxed">
                  {selectedTask.description}
                </p>

                <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                  {selectedTask.assignedDate && (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      Assigned: <strong className="text-slate-700">{selectedTask.assignedDate}</strong>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-slate-400" />
                    Deadline: <strong className="text-slate-700">{selectedTask.dueDate}</strong>
                  </span>
                  {project && (
                    <span>
                      Project: <strong className="font-mono text-indigo-700">{project.id}</strong>
                    </span>
                  )}
                </div>
              </div>

              {/* Submission History for this Week */}
              <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-xs">
                <h3 className="text-base font-semibold text-slate-900 mb-4">
                  Submission & Revision History ({taskSubs.length})
                </h3>

                {taskSubs.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4 text-center">
                    No submissions yet for Week {selectedTask.weekNumber}.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {taskSubs.map((sub, idx) => (
                      <div
                        key={sub.id}
                        className="p-4 rounded-lg border border-slate-200 bg-slate-50/60 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                              Rev {sub.revisionNumber || taskSubs.length - idx}
                            </span>
                            <FileText className="w-4 h-4 text-indigo-600" />
                            <span className="text-sm font-medium text-slate-900">
                              {sub.attachmentName}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDownload(sub)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Download</span>
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge status={sub.workMode || 'online'} />
                            <StatusBadge status={sub.status === 'evaluated' ? 'reviewed' : sub.status} />
                          </div>
                        </div>

                        <p className="text-sm text-slate-700">{sub.summary}</p>

                        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                          <div className="flex items-center gap-4">
                            <span>Submitted: {sub.submittedAt}</span>
                            <span>Hours Worked: {sub.hoursWorked} hrs</span>
                          </div>
                          {idx === 0 && (
                            <div className="flex items-center gap-2">
                              <span className="text-slate-500">Week Mode:</span>
                              <select
                                value={sub.workMode || 'online'}
                                onChange={(e) => handleUpdateWorkMode(sub.id, e.target.value)}
                                className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
                              >
                                {WORK_MODE_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>

                        {sub.status === 'revision_required' && sub.revisionReason && (
                          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                            <span className="font-semibold text-rose-800">Revision Reason: </span>
                            {sub.revisionReason}
                          </div>
                        )}

                        {sub.status === 'evaluated' && (
                          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-emerald-800 inline-flex items-center gap-1">
                                <Award className="w-4 h-4" />
                                Faculty Evaluation
                              </span>
                              <div className="flex items-center gap-2">
                                {sub.assessmentType && <StatusBadge status={sub.assessmentType} />}
                                <span className="text-sm font-bold text-emerald-800">
                                  {sub.marks} / {sub.totalMarks || 100}
                                </span>
                              </div>
                            </div>
                            <p className="text-xs text-emerald-700">
                              {sub.guideFeedback || 'Reviewed by faculty guide.'}
                            </p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Upload & Submit Work Card */}
            <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-xs h-fit">
              <h3 className="text-base font-semibold text-slate-900 mb-1">
                {isRevisionRequired ? 'Upload Revised Work' : 'Your Work'}
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Select your work mode for Week {selectedTask.weekNumber} and upload a PDF or Word document (.pdf, .doc, .docx).
              </p>

              {!project && (
                <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  You must have an approved & allocated project before submitting reports.
                </div>
              )}

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {error}
                </div>
              )}

              {success && (
                <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
                  {success}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <Select
                  label="Work Mode (This Week)"
                  value={workMode}
                  onChange={(e) => setWorkMode(e.target.value)}
                  options={WORK_MODE_OPTIONS}
                  disabled={!project}
                  required
                />

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Upload Document (.pdf, .doc, .docx) <span className="text-rose-600">*</span>
                  </label>
                  <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-lg p-4 text-center hover:border-indigo-400 hover:bg-indigo-50/30 transition-colors cursor-pointer">
                    <Upload className="w-5 h-5 text-slate-400 mb-1.5" />
                    <span className="text-xs font-medium text-slate-700">
                      {selectedFile ? selectedFile.name : 'Click to choose PDF or Word file'}
                    </span>
                    <span className="text-[11px] text-slate-400 mt-0.5">
                      Max size: 5 MB
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={handleFileChange}
                      className="hidden"
                      disabled={!project}
                    />
                  </label>
                </div>

                <Input
                  label="Hours Worked"
                  type="number"
                  min="1"
                  max="80"
                  value={hoursWorked}
                  onChange={(e) => setHoursWorked(e.target.value)}
                  disabled={!project}
                  required
                />

                <Textarea
                  label="Remarks / Work Summary"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Describe what you completed this week..."
                  rows={4}
                  disabled={!project}
                  required
                />

                <Button type="submit" className="w-full" disabled={!project || submitting}>
                  {submitting
                    ? 'Submitting...'
                    : isRevisionRequired
                      ? 'Submit Revised Report'
                      : taskSubs.length > 0
                        ? 'Submit New Version'
                        : 'Submit Work'}
                </Button>
              </form>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  // Split tasks into Current/Upcoming vs Submitted
  const currentAndUpcomingTasks = tasks.filter((t) => {
    const subs = submissionsForTask(t.weekNumber);
    return !hasSubmissionForTask(subs) || subs[0]?.status === 'revision_required';
  });

  const submittedTasks = tasks.filter((t) => {
    const subs = submissionsForTask(t.weekNumber);
    return hasSubmissionForTask(subs) && subs[0]?.status !== 'revision_required';
  });

  const activeTask =
    currentAndUpcomingTasks.find((t) => t.weekNumber === currentWeekNumber) ||
    currentAndUpcomingTasks[0] ||
    null;

  const upcomingAfterActive = activeTask
    ? currentAndUpcomingTasks.filter((t) => t.id !== activeTask.id)
    : [];

  return (
    <Layout title="Weekly Reports">
      <div className="space-y-6">
        {/* Progress Header */}
        <div className="bg-white rounded-lg border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Weekly Internship Reports
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {project
                  ? `Active Project: ${project.id} — ${project.title}. Focus on your current report or review past submissions.`
                  : 'Tasks will unlock for submission once your internship project is allocated.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              {project?.workMode && (
                <span className="inline-flex items-center gap-1.5">
                  Overall Mode: <StatusBadge status={project.workMode} />
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                {submissions.filter((s) => s.status === 'evaluated').length} Reviewed
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-4 h-4 text-sky-600" />
                {submissions.filter((s) => s.status === 'submitted').length} Submitted
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">
              <span className="font-medium text-slate-700">
                Minimum Weekly Report Requirement:{' '}
                <strong className="text-slate-900">
                  {completedWeeks} / {minRequiredWeeks} weeks completed
                </strong>
              </span>
              <span
                className={`font-medium ${
                  completedWeeks >= minRequiredWeeks ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {completedWeeks >= minRequiredWeeks
                  ? 'Minimum 5-week requirement met'
                  : `${minRequiredWeeks - completedWeeks} more week(s) required for final clearance`}
              </span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  completedWeeks >= minRequiredWeeks ? 'bg-emerald-600' : 'bg-indigo-600'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Section Tabs: Current & Upcoming vs Submitted */}
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('current')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'current'
                ? 'bg-indigo-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            Current &amp; Upcoming ({currentAndUpcomingTasks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('submitted')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'submitted'
                ? 'bg-indigo-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            Submitted ({submittedTasks.length})
          </button>
        </div>

        {activeTab === 'current' ? (
          <div className="space-y-6">
            {/* Prominent Current Active Report */}
            {activeTask ? (
              (() => {
                const activeSubs = submissionsForTask(activeTask.weekNumber);
                const activeStatus = getDetailedTaskStatus(activeSubs);
                const isRevision = activeStatus === 'revision_required';
                return (
                  <div className="bg-white rounded-xl border-2 border-indigo-200 p-6 shadow-xs space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wide text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                            Current Active Report • Week {activeTask.weekNumber}
                          </span>
                          <StatusBadge status={activeStatus} />
                        </div>
                        <h3 className="text-lg font-semibold text-slate-900 pt-1">
                          {activeTask.title}
                        </h3>
                      </div>
                      <Button onClick={() => openTask(activeTask)}>
                        {isRevision
                          ? 'Upload Revision'
                          : activeSubs.length > 0
                            ? 'Continue Report'
                            : 'Submit Report'}
                      </Button>
                    </div>

                    <p className="text-sm text-slate-700 leading-relaxed">
                      {activeTask.description}
                    </p>

                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-slate-400" />
                        Deadline: <strong className="text-slate-800">{activeTask.dueDate}</strong>
                      </span>
                      {isRevision && activeSubs[0]?.revisionReason && (
                        <span className="text-rose-700 font-medium">
                          Revision Note: {activeSubs[0].revisionReason}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="bg-white rounded-lg border border-slate-200 p-8 text-center text-sm text-slate-500">
                All assigned weekly reports have been submitted. Check the <strong>Submitted</strong> tab to view feedback and marks.
              </div>
            )}

            {/* Next Upcoming Reports */}
            {upcomingAfterActive.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-800">
                  Upcoming Weekly Reports ({upcomingAfterActive.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {upcomingAfterActive.map((task) => {
                    const taskSubs = submissionsForTask(task.weekNumber);
                    const status = getDetailedTaskStatus(taskSubs);

                    return (
                      <div
                        key={task.id}
                        onClick={() => openTask(task)}
                        className="bg-white rounded-lg border border-slate-200 p-5 shadow-xs hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                              Week {task.weekNumber}
                            </span>
                            <StatusBadge status={status} />
                          </div>

                          <h4 className="text-base font-semibold text-slate-900">{task.title}</h4>
                          <p className="text-sm text-slate-600 mt-1.5 line-clamp-2">
                            {task.description}
                          </p>
                        </div>

                        <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            Due: {task.dueDate}
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-medium text-indigo-600">
                            Open <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Muted Compact Preview of Submitted Reports at Bottom */}
            {submittedTasks.length > 0 && (
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Previously Submitted ({submittedTasks.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('submitted')}
                    className="text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
                  >
                    View all submitted →
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 opacity-80">
                  {submittedTasks.slice(0, 3).map((task) => {
                    const latestSub = submissionsForTask(task.weekNumber)[0];
                    const status = getDetailedTaskStatus([latestSub]);
                    return (
                      <div
                        key={task.id}
                        onClick={() => openTask(task)}
                        className="bg-slate-50 rounded-lg border border-slate-200 p-4 hover:bg-white hover:border-indigo-200 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-xs font-medium text-slate-600">
                            Week {task.weekNumber}
                          </span>
                          <StatusBadge status={status} />
                        </div>
                        <p className="text-sm font-medium text-slate-800 truncate">{task.title}</p>
                        <p className="text-xs text-slate-500 mt-1">
                          Submitted {latestSub?.submittedAt}
                          {latestSub?.marks !== null && latestSub?.marks !== undefined
                            ? ` • ${latestSub.marks}/${latestSub.totalMarks || 100}`
                            : ''}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Submitted Reports Tab */
          <div className="space-y-4">
            {submittedTasks.length === 0 ? (
              <div className="bg-white rounded-lg border border-slate-200 p-10 text-center text-sm text-slate-500">
                No weekly reports have been submitted yet.
              </div>
            ) : (
              submittedTasks.map((task) => {
                const taskSubs = submissionsForTask(task.weekNumber);
                const latestSub = taskSubs[0];
                const status = getDetailedTaskStatus(taskSubs);

                return (
                  <div
                    key={task.id}
                    className="bg-white rounded-lg border border-slate-200 p-5 shadow-xs space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                            Week {task.weekNumber}
                          </span>
                          {latestSub?.workMode && <StatusBadge status={latestSub.workMode} />}
                          <StatusBadge status={status} />
                        </div>
                        <h3 className="text-base font-semibold text-slate-900">{task.title}</h3>
                      </div>

                      <div className="flex items-center gap-2">
                        {latestSub?.hasStoredFile !== false && latestSub?.attachmentName && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleDownload(latestSub)}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{latestSub.attachmentName}</span>
                          </Button>
                        )}
                        <Button size="sm" variant="secondary" onClick={() => openTask(task)}>
                          Details &amp; Revisions
                        </Button>
                      </div>
                    </div>

                    {latestSub?.summary && (
                      <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-100">
                        {latestSub.summary}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                      <div className="flex flex-wrap items-center gap-4">
                        <span>Submitted: {latestSub?.submittedAt}</span>
                        <span>Hours: {latestSub?.hoursWorked} hrs</span>
                        <span>Version: Rev {latestSub?.revisionNumber || 1}</span>
                      </div>
                      {latestSub?.status === 'evaluated' && (
                        <span className="font-semibold text-emerald-700">
                          Marks: {latestSub.marks} / {latestSub.totalMarks || 100}
                        </span>
                      )}
                    </div>

                    {latestSub?.status === 'evaluated' && latestSub.guideFeedback && (
                      <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                        <span className="font-semibold">Faculty Feedback: </span>
                        {latestSub.guideFeedback}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}
