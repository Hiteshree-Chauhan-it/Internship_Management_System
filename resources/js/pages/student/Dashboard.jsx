import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck2,
  ClipboardList,
  Clock,
  ArrowRight,
  AlertTriangle,
  Info,
  Building2,
  Mail,
  ExternalLink,
  Calendar,
  FolderKanban,
} from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { Button } from '../../components/FormFields';
import { useAuth } from '../../AuthContext';
import { api } from '../../api';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getStudentDashboard(user.id)
      .then((res) => {
        setData(res);
      })
      .catch(() => {
        setData({
          requests: [],
          project: null,
          guide: null,
          submissions: [],
          dashboardSummary: null,
        });
      })
      .finally(() => {
        setLoading(false);
      });
  }, [user.id]);

  if (loading) {
    return (
      <Layout title="Student Dashboard">
        <div className="p-10 text-center text-sm text-slate-500">
          Loading dashboard...
        </div>
      </Layout>
    );
  }

  const latestRequest = data?.requests?.[0];
  const { project = null, guide = null, dashboardSummary = null } = data || {};

  const attendance = dashboardSummary?.attendance || {
    total: 0,
    present: 0,
    absent: 0,
    percentage: 0,
  };
  const reports = dashboardSummary?.reports || {
    minimumRequired: 5,
    submittedCount: 0,
    reviewedCount: 0,
    pendingReviewCount: 0,
    remainingRequired: 5,
    progressPct: 0,
  };
  const currentWeek = dashboardSummary?.currentWeek || null;
  const upcomingSubmissions = dashboardSummary?.upcomingSubmissions || [];
  const alerts = dashboardSummary?.alerts || [];

  return (
    <Layout title="Student Dashboard">
      <div className="space-y-5">
        {/* Compact Top-Left Welcome Header */}
        <div className="bg-white rounded-lg border border-slate-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Welcome, {user.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Roll No: {user.rollNo} • {user.department} • {user.semester}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/student/request">
              <Button variant="secondary" size="sm">
                Internship Request
              </Button>
            </Link>
            <Link to="/student/reports">
              <Button size="sm">Weekly Reports</Button>
            </Link>
          </div>
        </div>

        {/* Dynamic Alerts */}
        {alerts.length > 0 && (
          <div className="space-y-2.5">
            {alerts.map((alert, idx) => {
              const isCritical = alert.level === 'critical';
              const isWarning = alert.level === 'warning';
              const boxClass = isCritical
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : isWarning
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-900';
              const Icon = isCritical || isWarning ? AlertTriangle : Info;
              const iconClass = isCritical
                ? 'text-rose-600'
                : isWarning
                  ? 'text-amber-600'
                  : 'text-indigo-600';

              return (
                <div
                  key={`${alert.level}-${idx}`}
                  className={`rounded-lg border px-4 py-3 flex items-start gap-3 ${boxClass}`}
                >
                  <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconClass}`} />
                  <div className="text-xs sm:text-sm">
                    <p className="font-semibold">{alert.title}</p>
                    <p className="opacity-90 mt-0.5">{alert.message}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Main Activity Area (Left) + Compact Internship Info Panel (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Columns: Primary Ongoing Internship Activity */}
          <div className="lg:col-span-2 space-y-5">
            {/* 1. Attendance & 2. Weekly Report Submission Progress */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Attendance Overview */}
              <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                      <CalendarCheck2 className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">Attendance Overview</h3>
                  </div>
                  <Link
                    to="/student/attendance"
                    className="text-xs font-medium text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    Details <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-bold text-slate-900">{attendance.percentage}%</span>
                  <span className="text-xs text-slate-500">
                    {attendance.present} of {attendance.total} sessions attended
                  </span>
                </div>

                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      attendance.percentage >= 75 ? 'bg-emerald-600' : 'bg-indigo-600'
                    }`}
                    style={{ width: `${attendance.percentage}%` }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="p-2 rounded-md bg-slate-50 border border-slate-100">
                    <p className="text-[11px] text-slate-500">Total</p>
                    <p className="text-sm font-semibold text-slate-900">{attendance.total}</p>
                  </div>
                  <div className="p-2 rounded-md bg-emerald-50/60 border border-emerald-100">
                    <p className="text-[11px] text-emerald-700">Present</p>
                    <p className="text-sm font-semibold text-emerald-800">{attendance.present}</p>
                  </div>
                  <div className="p-2 rounded-md bg-rose-50/60 border border-rose-100">
                    <p className="text-[11px] text-rose-700">Absent</p>
                    <p className="text-sm font-semibold text-rose-800">{attendance.absent}</p>
                  </div>
                </div>
              </div>

              {/* Weekly Report Submission Progress */}
              <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                      <ClipboardList className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">Weekly Report Progress</h3>
                  </div>
                  <Link
                    to="/student/reports"
                    className="text-xs font-medium text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    Reports <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-bold text-slate-900">
                    {reports.submittedCount} / {reports.minimumRequired} Weeks
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      reports.remainingRequired === 0 ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {reports.remainingRequired === 0
                      ? 'Minimum requirement met'
                      : `${reports.remainingRequired} remaining`}
                  </span>
                </div>

                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      reports.remainingRequired === 0 ? 'bg-emerald-600' : 'bg-indigo-600'
                    }`}
                    style={{ width: `${reports.progressPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="p-2 rounded-md bg-slate-50 border border-slate-100">
                    <p className="text-[11px] text-slate-500">Submitted</p>
                    <p className="text-sm font-semibold text-slate-900">{reports.submittedCount}</p>
                  </div>
                  <div className="p-2 rounded-md bg-emerald-50/60 border border-emerald-100">
                    <p className="text-[11px] text-emerald-700">Reviewed</p>
                    <p className="text-sm font-semibold text-emerald-800">{reports.reviewedCount}</p>
                  </div>
                  <div className="p-2 rounded-md bg-amber-50/60 border border-amber-100">
                    <p className="text-[11px] text-amber-700">Pending Review</p>
                    <p className="text-sm font-semibold text-amber-800">{reports.pendingReviewCount}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Current Week Information */}
            <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-600" />
                  <h3 className="text-sm font-semibold text-slate-900">Current Week Information</h3>
                </div>
                {currentWeek && <StatusBadge status={currentWeek.status} />}
              </div>

              {currentWeek ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg bg-indigo-50/50 border border-indigo-100">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-indigo-700 font-semibold">
                      <span>Week {currentWeek.weekNumber}</span>
                      {currentWeek.weekStartDate && currentWeek.weekEndDate && (
                        <span className="font-normal text-slate-600">
                          • {currentWeek.weekStartDate} to {currentWeek.weekEndDate}
                        </span>
                      )}
                    </div>
                    <p className="text-base font-semibold text-slate-900">{currentWeek.taskTitle}</p>
                    <p className="text-xs text-slate-600 line-clamp-2">{currentWeek.taskDescription}</p>
                    <p className="text-xs text-slate-500 flex items-center gap-1 pt-0.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      Deadline: <strong className="text-slate-700">{currentWeek.dueDate}</strong>
                    </p>
                  </div>
                  <Link to={`/student/reports?week=${currentWeek.weekNumber}`} className="shrink-0">
                    <Button size="sm">
                      {currentWeek.status === 'not_started'
                        ? 'Submit Report'
                        : currentWeek.status === 'revision_required'
                          ? 'Upload Revision'
                          : 'Open Report'}
                    </Button>
                  </Link>
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-3">
                  Current week tasks will appear once your internship project is allocated.
                </p>
              )}
            </div>

            {/* 4. Upcoming Submissions (Max 2) */}
            <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-900">Upcoming Submissions</h3>
                <Link
                  to="/student/reports"
                  className="text-xs font-medium text-indigo-600 hover:underline flex items-center gap-1"
                >
                  All weekly reports <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {upcomingSubmissions.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  No pending upcoming weekly submissions right now.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {upcomingSubmissions.map((item) => (
                    <div
                      key={item.taskId}
                      className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
                            Week {item.weekNumber}
                          </span>
                          <StatusBadge status={item.status} />
                        </div>
                        <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-600 line-clamp-2">{item.description}</p>
                      </div>
                      <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-xs">
                        <span className="text-slate-500">Due: {item.dueDate}</span>
                        <Link
                          to={`/student/reports?week=${item.weekNumber}`}
                          className="font-medium text-indigo-600 hover:underline"
                        >
                          Open →
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Compact Internship Information Panel */}
          <div className="lg:col-span-1 space-y-5">
            <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-xs space-y-3 text-sm">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <FolderKanban className="w-4 h-4 text-indigo-600" />
                  <span>Internship Summary</span>
                </h3>
                {latestRequest && <StatusBadge status={latestRequest.status} />}
              </div>

              {latestRequest ? (
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Track</span>
                    <StatusBadge status={latestRequest.internshipType || 'only_internship'} />
                  </div>

                  {latestRequest.internshipType === 'inhouse' ? (
                    <div className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100">
                      <span className="text-slate-500">Course</span>
                      <span className="font-medium text-slate-900 text-right">{latestRequest.courseName}</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100">
                      <span className="text-slate-500">Company</span>
                      <span className="font-medium text-slate-900 text-right flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {project?.companyName || latestRequest.companyName}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Project ID</span>
                    <span className="font-mono font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                      {project ? project.id : 'Pending'}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-2 py-1.5 border-b border-slate-100">
                    <span className="text-slate-500 shrink-0">Project Name</span>
                    <span className="font-medium text-slate-900 text-right">
                      {project ? project.title : latestRequest.projectTitle || latestRequest.roleTitle}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-2 py-1.5 border-b border-slate-100">
                    <span className="text-slate-500 shrink-0">Faculty Guide</span>
                    <span className="font-medium text-slate-900 text-right">
                      {guide ? guide.name : latestRequest.facultyName || 'Not Allocated'}
                    </span>
                  </div>

                  {guide?.email && (
                    <div className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100">
                      <span className="text-slate-500">Guide Email</span>
                      <span className="text-slate-700 flex items-center gap-1 truncate">
                        <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                        {guide.email}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Duration</span>
                    <span className="text-slate-800 font-medium">{latestRequest.duration}</span>
                  </div>

                  <div className="flex items-center justify-between gap-2 py-1.5">
                    <span className="text-slate-500">Work Mode</span>
                    {project?.workMode ? (
                      <StatusBadge status={project.workMode} />
                    ) : (
                      <span className="text-slate-400">Not set yet</span>
                    )}
                  </div>

                  {project?.companyWebsite && (
                    <div className="pt-2 border-t border-slate-100">
                      <a
                        href={project.companyWebsite}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                      >
                        Company Website <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}

                  {latestRequest.adminRemarks && (
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-600">
                      <span className="font-semibold text-slate-700">Admin Remarks: </span>
                      {latestRequest.adminRemarks}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-6 text-xs text-slate-500 space-y-3">
                  <p>No internship application submitted yet.</p>
                  <Link to="/student/request" className="inline-block">
                    <Button size="sm">Submit Application</Button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
