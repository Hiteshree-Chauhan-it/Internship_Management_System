import React, { useEffect, useState } from 'react';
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
} from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { Button, Input, Textarea } from '../../components/FormFields';
import { useAuth } from '../../AuthContext';
import { api } from '../../api';

const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function getTaskStatus(taskSubmissions) {
  if (!taskSubmissions || taskSubmissions.length === 0) return 'pending';
  const latest = taskSubmissions[0];
  return latest.status === 'evaluated' ? 'reviewed' : latest.status;
}

function downloadSubmissionFile(sub) {
  if (sub.fileDataUrl) {
    const a = document.createElement('a');
    a.href = sub.fileDataUrl;
    a.download = sub.attachmentName || `Week${sub.weekNumber}_Report.pdf`;
    a.click();
    return;
  }
  // Fallback for pre-seeded sample records without binary file data
  const content = [
    `Internship Weekly Report — Week ${sub.weekNumber}`,
    `Task: ${sub.taskTitle}`,
    `Student: ${sub.studentName}`,
    `Submitted On: ${sub.submittedAt}`,
    `Hours Worked: ${sub.hoursWorked}`,
    '',
    'Summary / Remarks:',
    sub.summary || '',
  ].join('\n');
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = sub.attachmentName || `Week${sub.weekNumber}_Report.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function StudentReports() {
  const { user } = useAuth();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedTask, setSelectedTask] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileDataUrl, setFileDataUrl] = useState('');
  const [remarks, setRemarks] = useState('');
  const [hoursWorked, setHoursWorked] = useState('40');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const res = await api.getStudentDashboard(user.id);
    setProject(res.project);
    setTasks(res.tasks);
    setSubmissions(res.submissions);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [user.id]);

  const openTask = (task) => {
    setSelectedTask(task);
    setSelectedFile(null);
    setFileDataUrl('');
    setRemarks('');
    setHoursWorked('40');
    setError('');
    setSuccess('');
  };

  const handleFileChange = (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      setFileDataUrl('');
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

    const reader = new FileReader();
    reader.onload = () => {
      setSelectedFile(file);
      setFileDataUrl(String(reader.result || ''));
    };
    reader.onerror = () => {
      setError('Could not read the selected file. Please try again.');
    };
    reader.readAsDataURL(file);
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
        attachmentName: selectedFile.name,
        fileType: selectedFile.type,
        fileSize: selectedFile.size,
        fileDataUrl,
        summary: remarks.trim(),
        challenges: '',
      });
      setSuccess(`Week ${selectedTask.weekNumber} work submitted successfully.`);
      setSelectedFile(null);
      setFileDataUrl('');
      setRemarks('');
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  const submissionsForTask = (weekNumber) =>
    submissions.filter((s) => Number(s.weekNumber) === Number(weekNumber));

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
    const taskStatus = getTaskStatus(taskSubs);

    return (
      <Layout title={`Week ${selectedTask.weekNumber} — ${selectedTask.title}`}>
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => setSelectedTask(null)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Weekly Tasks</span>
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Task Details + Submission History */}
            <div className="lg:col-span-2 space-y-6">
              {/* Task Card */}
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
                  <StatusBadge status={taskStatus} />
                </div>

                <p className="mt-4 text-sm text-slate-700 leading-relaxed">
                  {selectedTask.description}
                </p>

                <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs text-slate-500">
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
                  Submission History ({taskSubs.length})
                </h3>

                {taskSubs.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4 text-center">
                    No submissions yet for Week {selectedTask.weekNumber}.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {taskSubs.map((sub) => (
                      <div
                        key={sub.id}
                        className="p-4 rounded-lg border border-slate-200 bg-slate-50/60 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-indigo-600" />
                            <span className="text-sm font-medium text-slate-900">
                              {sub.attachmentName}
                            </span>
                            <button
                              type="button"
                              onClick={() => downloadSubmissionFile(sub)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Download</span>
                            </button>
                          </div>
                          <StatusBadge status={sub.status === 'evaluated' ? 'reviewed' : sub.status} />
                        </div>

                        <p className="text-sm text-slate-700">{sub.summary}</p>

                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                          <span>Submitted: {sub.submittedAt}</span>
                          <span>Hours Worked: {sub.hoursWorked} hrs</span>
                        </div>

                        {sub.status === 'evaluated' && (
                          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-emerald-800 inline-flex items-center gap-1">
                                <Award className="w-4 h-4" />
                                Faculty Evaluation
                              </span>
                              <span className="text-sm font-bold text-emerald-800">
                                {sub.marks} / 100
                              </span>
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
                Your Work
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Upload a PDF or Word document (.pdf, .doc, .docx) and add your remarks.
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
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Upload Document (.pdf, .doc, .docx)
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
                  {submitting ? 'Submitting...' : taskSubs.length > 0 ? 'Resubmit Work' : 'Submit Work'}
                </Button>
              </form>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  // Classroom Task Cards Grid View
  return (
    <Layout title="Weekly Reports">
      <div className="space-y-6">
        <div className="bg-white rounded-lg border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Assigned Weekly Tasks
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {project
                ? `Active Project: ${project.id} — ${project.title}. Select a week to submit or view feedback.`
                : 'Tasks will unlock for submission once your internship project is allocated.'}
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-600">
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

        {tasks.length === 0 ? (
          <div className="bg-white rounded-lg border border-slate-200 p-10 text-center text-sm text-slate-500">
            No weekly tasks have been assigned yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {tasks.map((task) => {
              const taskSubs = submissionsForTask(task.weekNumber);
              const status = getTaskStatus(taskSubs);
              const latestSub = taskSubs[0];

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

                    <h3 className="text-base font-semibold text-slate-900">
                      {task.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-1.5 line-clamp-2">
                      {task.description}
                    </p>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      Due: {task.dueDate}
                    </span>
                    {latestSub?.marks !== null && latestSub?.marks !== undefined ? (
                      <span className="font-semibold text-emerald-700">
                        Marks: {latestSub.marks}/100
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 font-medium text-indigo-600">
                        Open <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}
