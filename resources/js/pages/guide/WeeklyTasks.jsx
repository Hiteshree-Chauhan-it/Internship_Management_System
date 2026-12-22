import React, { useEffect, useState } from 'react';
import { Eye, Download, Award, RotateCcw, FileText, ListChecks } from 'lucide-react';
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

export default function GuideWeeklyTasks() {
  const [tasks, setTasks] = useState([]);
  const [students, setStudents] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Filters
  const [studentFilter, setStudentFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [weekFilter, setWeekFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Review / Evaluation / Revision Modals
  const [evalTarget, setEvalTarget] = useState(null);
  const [marks, setMarks] = useState('');
  const [totalMarks, setTotalMarks] = useState('100');
  const [assessmentType, setAssessmentType] = useState('online');
  const [assessmentDate, setAssessmentDate] = useState(new Date().toISOString().slice(0, 10));
  const [feedback, setFeedback] = useState('');

  const [revisionTarget, setRevisionTarget] = useState(null);
  const [revisionReason, setRevisionReason] = useState('');

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.getGuideWeeklyTasks({
        student_id: studentFilter,
        project_id: projectFilter,
        week_number: weekFilter,
        submission_status: statusFilter,
      });
      setTasks(res.tasks || []);
      setStudents(res.students || []);
      setProjects(res.projects || []);
    } catch (err) {
      setErrorMsg(err.message || 'Could not load weekly tasks.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [studentFilter, projectFilter, weekFilter, statusFilter]);

  const handleViewDocument = async (sub) => {
    setErrorMsg('');
    const newTab = window.open('', '_blank');
    try {
      const blobUrl = await api.fetchSubmissionBlobUrl(sub.id, true);
      if (newTab) {
        newTab.location.href = blobUrl;
      } else {
        window.open(blobUrl, '_blank', 'noopener,noreferrer');
      }
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    } catch (err) {
      if (newTab) newTab.close();
      setErrorMsg(err.message || 'Could not open the document in a new tab.');
    }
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
    setSuccessMsg('');
    try {
      await api.evaluateSubmission(evalTarget.id, {
        marks: Number(marks),
        totalMarks: Number(totalMarks),
        assessmentType,
        assessmentDate,
        feedback,
      });
      setSuccessMsg(`Evaluated ${evalTarget.studentName} — Week ${evalTarget.weekNumber}.`);
      setEvalTarget(null);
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
    setSuccessMsg('');
    try {
      await api.requestRevision(revisionTarget.id, revisionReason);
      setSuccessMsg(`Revision requested for ${revisionTarget.studentName} — Week ${revisionTarget.weekNumber}.`);
      setRevisionTarget(null);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to request revision.');
    }
  };

  const uniqueStudents = Array.from(
    new Map(students.map((s) => [s.studentId, s])).values()
  );

  const columns = [
    {
      key: 'rollNo',
      label: 'Student ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
          {row.rollNo}
        </span>
      ),
    },
    { key: 'studentName', label: 'Student Name' },
    {
      key: 'projectId',
      label: 'Project ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-indigo-700 whitespace-nowrap">
          {row.projectId}
        </span>
      ),
    },
    { key: 'projectTitle', label: 'Project Title' },
    {
      key: 'weekNumber',
      label: 'Week',
      render: (row) => <span className="font-semibold">Week {row.weekNumber}</span>,
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      render: (row) => <span className="whitespace-nowrap text-xs text-slate-600">{row.dueDate}</span>,
    },
    {
      key: 'submissionStatus',
      label: 'Status',
      render: (row) => (
        <div className="space-y-1">
          <StatusBadge
            status={row.submissionStatus === 'evaluated' ? 'reviewed' : row.submissionStatus}
          />
          {row.submission?.marks !== null && row.submission?.marks !== undefined && (
            <p className="text-[11px] font-semibold text-emerald-700">
              {row.submission.marks} / {row.submission.totalMarks || 100}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Action',
      render: (row) =>
        row.submission ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="secondary" onClick={() => handleViewDocument(row.submission)}>
              <Eye className="w-3.5 h-3.5" />
              <span>View</span>
            </Button>
            <Button size="sm" variant="secondary" onClick={() => openEvaluation(row.submission)}>
              <Award className="w-3.5 h-3.5" />
              <span>{row.submission.status === 'evaluated' ? 'Edit' : 'Evaluate'}</span>
            </Button>
            <Button size="sm" variant="danger" onClick={() => openRevision(row.submission)}>
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reject</span>
            </Button>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Awaiting submission</span>
        ),
    },
  ];

  return (
    <Layout title="Guide Portal — Weekly Tasks">
      <div className="space-y-5">
        <div className="bg-white rounded-lg border border-slate-200 p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
            <ListChecks className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Auto-Generated Weekly Internship Tasks
            </h2>
            <p className="text-xs text-slate-500">
              5 consecutive weekly tasks generated from each student&apos;s internship start date. Review submissions, assign marks, or request revisions.
            </p>
          </div>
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

        <DataTable
          columns={columns}
          data={tasks}
          loading={loading}
          emptyMessage="No weekly tasks found for the selected filters."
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
                  ...[1, 2, 3, 4, 5].map((w) => ({
                    value: String(w),
                    label: `Week ${w}`,
                  })),
                ]}
              />
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Statuses' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'submitted', label: 'Submitted' },
                  { value: 'revision_required', label: 'Revision Required' },
                  { value: 'evaluated', label: 'Reviewed / Evaluated' },
                ]}
              />
            </div>
          }
        />
      </div>

      {/* Evaluation Modal */}
      <Modal
        isOpen={Boolean(evalTarget)}
        onClose={() => setEvalTarget(null)}
        title={`Evaluate ${evalTarget?.studentName || ''} — Week ${evalTarget?.weekNumber || ''}`}
      >
        {evalTarget && (
          <form onSubmit={handleEvaluate} className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-semibold text-slate-800">Week {evalTarget.weekNumber}</p>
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

      {/* Request Revision / Reject Modal */}
      <Modal
        isOpen={Boolean(revisionTarget)}
        onClose={() => setRevisionTarget(null)}
        title={`Request Revision — ${revisionTarget?.studentName || ''} (Week ${revisionTarget?.weekNumber || ''})`}
      >
        {revisionTarget && (
          <form onSubmit={handleRequestRevision} className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-semibold text-slate-800">Week {revisionTarget.weekNumber}</p>
              <p className="text-slate-600">File: {revisionTarget.attachmentName}</p>
            </div>
            <Textarea
              label="Rejection / Revision Remarks"
              value={revisionReason}
              onChange={(e) => setRevisionReason(e.target.value)}
              placeholder="Explain what needs to be updated or corrected..."
              rows={4}
              required
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setRevisionTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger">
                Request Revision
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </Layout>
  );
}
