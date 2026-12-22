import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  UserMinus,
  Briefcase,
  Building2,
  CalendarCheck2,
  AlertTriangle,
  FileWarning,
  Eye,
  ExternalLink,
  ArrowRight,
  UserPlus,
} from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { Button } from '../../components/FormFields';
import { api } from '../../api';

export default function HodDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Student Detail Modal
  const [detailModal, setDetailModal] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .getHodOverview()
      .then((res) => {
        setData(res);
      })
      .catch((err) => {
        setErrorMsg(err.message || 'Failed to load HOD dashboard.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const openStudentDetail = async (studentId) => {
    setDetailModal({ student: null });
    setDetailLoading(true);
    try {
      const res = await api.getHodStudentDetail(studentId);
      setDetailModal(res);
    } catch (err) {
      setErrorMsg(err.message || 'Could not load student profile.');
      setDetailModal(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const summary = data?.summary || {
    totalStudents: 0,
    placedStudents: 0,
    notPlacedStudents: 0,
    ongoingInternships: 0,
    totalCompanies: 0,
  };

  const attendance = data?.attendanceOverview || {
    total: 0,
    online: 0,
    offline: 0,
    absent: 0,
    presentCount: 0,
    attendanceRate: 0,
    weekBreakdown: [],
  };

  const missingReports = data?.missingReports || [];
  const requiringAttention = data?.requiringAttention || [];

  const compactStats = [
    {
      label: 'Total Registered Students',
      value: summary.totalStudents,
      icon: Users,
      color: 'text-indigo-600 bg-indigo-50',
    },
    {
      label: 'Placed Students',
      value: summary.placedStudents,
      icon: UserCheck,
      color: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Not Placed Students',
      value: summary.notPlacedStudents,
      icon: UserMinus,
      color: 'text-rose-600 bg-rose-50',
    },
    {
      label: 'Ongoing Internships',
      value: summary.ongoingInternships,
      icon: Briefcase,
      color: 'text-blue-600 bg-blue-50',
    },
    {
      label: 'Total Companies',
      value: summary.totalCompanies,
      icon: Building2,
      color: 'text-amber-600 bg-amber-50',
    },
  ];

  return (
    <Layout title="HOD Dashboard — Information Technology">
      {errorMsg && (
        <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-sm text-slate-500">
          <div className="inline-block w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mb-2" />
          <p>Loading Information Technology department monitoring...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
          {/* MAIN AREA: Student Monitoring (Left / Center — 3 columns) */}
          <div className="lg:col-span-3 space-y-6">
            {/* 1. Student Attendance Overview */}
            <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                    <CalendarCheck2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Student Attendance Overview
                    </h2>
                    <p className="text-xs text-slate-500">
                      Weekly assessment attendance across Information Technology students
                    </p>
                  </div>
                </div>
                <span className="text-sm font-semibold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full">
                  {attendance.attendanceRate}% Attendance Rate
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500">Total Sessions</p>
                  <p className="text-lg font-semibold text-slate-900 mt-0.5">{attendance.total}</p>
                </div>
                <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200">
                  <p className="text-xs text-emerald-700">Present (Online + Offline)</p>
                  <p className="text-lg font-semibold text-emerald-900 mt-0.5">
                    {attendance.presentCount}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-indigo-50/60 border border-indigo-200">
                  <p className="text-xs text-indigo-700">Online / Offline</p>
                  <p className="text-lg font-semibold text-indigo-900 mt-0.5">
                    {attendance.online} / {attendance.offline}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-rose-50/60 border border-rose-200">
                  <p className="text-xs text-rose-700">Absent</p>
                  <p className="text-lg font-semibold text-rose-900 mt-0.5">{attendance.absent}</p>
                </div>
              </div>

              {attendance.weekBreakdown.length > 0 ? (
                <div className="pt-2 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Week-wise Attendance Breakdown
                  </p>
                  <div className="space-y-2">
                    {attendance.weekBreakdown.map((w) => {
                      const presentPct = w.total > 0 ? Math.round(((w.online + w.offline) / w.total) * 100) : 0;
                      return (
                        <div key={w.weekNumber} className="flex items-center gap-3 text-xs">
                          <span className="w-16 font-semibold text-slate-700">Week {w.weekNumber}</span>
                          <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
                            <div
                              className="h-full bg-indigo-600"
                              style={{ width: `${w.total > 0 ? (w.online / w.total) * 100 : 0}%` }}
                              title={`Online: ${w.online}`}
                            />
                            <div
                              className="h-full bg-amber-500"
                              style={{ width: `${w.total > 0 ? (w.offline / w.total) * 100 : 0}%` }}
                              title={`Offline: ${w.offline}`}
                            />
                            <div
                              className="h-full bg-rose-500"
                              style={{ width: `${w.total > 0 ? (w.absent / w.total) * 100 : 0}%` }}
                              title={`Absent: ${w.absent}`}
                            />
                          </div>
                          <span className="w-36 text-right text-slate-600">
                            {presentPct}% present ({w.absent} absent)
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 pt-1">
                  No weekly assessment attendance records have been logged yet.
                </p>
              )}
            </div>

            {/* 2. Students Not Submitting Weekly Reports */}
            <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
                    <FileWarning className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Students Not Submitting Weekly Reports ({missingReports.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Students with overdue or pending weekly report submissions
                    </p>
                  </div>
                </div>
              </div>

              {missingReports.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  All active students are up to date on their weekly reports.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <th className="px-4 py-2.5">Student ID</th>
                        <th className="px-4 py-2.5">Student Name</th>
                        <th className="px-4 py-2.5">Company</th>
                        <th className="px-4 py-2.5">Project ID</th>
                        <th className="px-4 py-2.5">Internal Guide</th>
                        <th className="px-4 py-2.5">Missing / Pending</th>
                        <th className="px-4 py-2.5">Last Submitted</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {missingReports.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                            {row.rollNo}
                          </td>
                          <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                            {row.studentName}
                          </td>
                          <td className="px-4 py-2.5 text-slate-700">{row.companyName}</td>
                          <td className="px-4 py-2.5 font-mono text-xs text-indigo-700 whitespace-nowrap">
                            {row.projectId}
                          </td>
                          <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                            {row.guideName}
                          </td>
                          <td className="px-4 py-2.5 text-xs font-medium text-amber-800">
                            {row.missingWeeks} ({row.submittedCount}/{row.minRequiredWeeks})
                          </td>
                          <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                            {row.lastSubmissionDate}
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            <StatusBadge status="pending" />
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => openStudentDetail(row.id)}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Review</span>
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* 3. Students Requiring Attention */}
            <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-rose-50 text-rose-600">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Students Requiring Attention ({requiringAttention.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Missing reports, revisions requested, absent/pending attendance, or unplaced status
                    </p>
                  </div>
                </div>
              </div>

              {requiringAttention.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No students currently require attention.
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {requiringAttention.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-slate-50/70"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                            {item.rollNo}
                          </span>
                          <span className="text-sm font-semibold text-slate-900">
                            {item.studentName}
                          </span>
                          <span className="text-xs text-slate-500">
                            {item.companyName !== '—' ? `• ${item.companyName}` : ''}
                            {item.projectId !== '—' ? ` (${item.projectId})` : ''}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {item.reasons.map((reason, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200"
                            >
                              {reason}
                            </span>
                          ))}
                        </div>
                      </div>

                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openStudentDetail(item.id)}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect Record</span>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT SIDEBAR: Compact Statistics Panel (1 column) */}
          <aside className="lg:col-span-1 space-y-4">
            <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-xs space-y-3">
              <div className="pb-2 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">
                  IT Department Summary
                </h2>
                <p className="text-xs text-slate-500">Live database counts</p>
              </div>

              <div className="space-y-2.5">
                {compactStats.map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div
                      key={stat.label}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-slate-100 bg-slate-50/70"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`p-2 rounded-lg shrink-0 ${stat.color}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-xs font-medium text-slate-700 leading-tight">
                          {stat.label}
                        </span>
                      </div>
                      <span className="text-base font-bold text-slate-900 pl-2">
                        {stat.value}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-200 space-y-2">
                <Link
                  to="/hod/allocations"
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors"
                >
                  <span>Open Allocation Reports</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  to="/hod/add-students"
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                >
                  <span>Bulk Add IT Students</span>
                  <UserPlus className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Student Profile Modal */}
      <Modal
        isOpen={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        title={
          detailModal?.student
            ? `${detailModal.student.studentName} (${detailModal.student.rollNo})`
            : 'Student Internship Profile'
        }
      >
        {detailLoading || !detailModal?.student ? (
          <p className="text-sm text-slate-500 py-6 text-center">Loading student profile...</p>
        ) : (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <div>
                <span className="text-slate-500 block">Batch & Semester</span>
                <strong className="text-slate-900">
                  Batch {detailModal.student.batch} • {detailModal.student.semester} (Div {detailModal.student.division})
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Placement Status</span>
                <StatusBadge status={detailModal.student.placementStatus === 'placed' ? 'approved' : 'unallocated'} />
              </div>
              <div>
                <span className="text-slate-500 block">Company</span>
                <strong className="text-slate-900">{detailModal.student.companyName || '—'}</strong>
                {detailModal.student.companyWebsite && (
                  <a
                    href={detailModal.student.companyWebsite}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-indigo-600 hover:underline ml-2"
                  >
                    Site <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div>
                <span className="text-slate-500 block">Internal Guide</span>
                <strong className="text-slate-900">{detailModal.student.guideName || 'Unallocated'}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Project</span>
                <strong className="text-slate-900">
                  {detailModal.student.projectId
                    ? `${detailModal.student.projectId} — ${detailModal.student.projectTitle}`
                    : '—'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Progress & Mode</span>
                <strong className="text-slate-900">
                  {detailModal.student.completedWeeksCount}/{detailModal.student.minRequiredWeeks} weeks
                  {detailModal.student.workMode ? ` • ${detailModal.student.workMode.toUpperCase()}` : ''}
                </strong>
              </div>
            </div>

            {detailModal.submissions?.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Weekly Submissions & Marks
                </p>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {detailModal.submissions.map((s) => (
                    <div
                      key={s.id}
                      className="p-2.5 rounded-lg border border-slate-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">
                          Week {s.weekNumber}: {s.taskTitle}
                        </p>
                        <p className="text-slate-500">{s.attachmentName}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={s.status === 'evaluated' ? 'reviewed' : s.status} />
                        {s.marks !== null && (
                          <span className="font-bold text-emerald-700">
                            {s.marks}/{s.totalMarks || 100}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {detailModal.attendances?.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Assessment Attendance
                </p>
                <div className="flex flex-wrap gap-2">
                  {detailModal.attendances.map((a) => (
                    <span
                      key={a.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200 text-xs"
                    >
                      <strong>W{a.weekNumber}:</strong>
                      <StatusBadge status={a.attendanceType} />
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </Layout>
  );
}
