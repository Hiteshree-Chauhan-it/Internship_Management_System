import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileCheck2,
  FolderKanban,
  UserCheck,
  ClipboardList,
  ArrowRight,
  Building2,
  Mail,
  ExternalLink,
  Users,
  Calendar,
} from 'lucide-react';
import Layout from '../../components/Layout';
import StatCard from '../../components/StatCard';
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
        setData({ requests: [], project: null, guide: null, submissions: [] });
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
  const { project = null, guide = null, submissions = [] } = data || {};
  const completedWeeks = project?.completedWeeksCount ?? new Set(submissions.map((s) => s.weekNumber)).size;
  const minRequiredWeeks = project?.minRequiredWeeks ?? 5;
  const progressPct = Math.min(100, Math.round((completedWeeks / minRequiredWeeks) * 100));

  return (
    <Layout title="Student Dashboard">
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="bg-white rounded-lg border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Welcome, {user.name}
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Roll No: {user.rollNo} • {user.department} • {user.semester}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link to="/student/request">
              <Button variant="secondary" size="sm">
                Internship Request
              </Button>
            </Link>
            <Link to="/student/reports">
              <Button size="sm">Submit Weekly Report</Button>
            </Link>
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Application Status"
            value={latestRequest ? latestRequest.status.toUpperCase() : 'NOT APPLIED'}
            subtitle={latestRequest ? latestRequest.companyName : 'Submit your request'}
            icon={FileCheck2}
            accent="indigo"
          />
          <StatCard
            title="Project ID"
            value={project ? project.id : 'Pending'}
            subtitle={project ? project.title : 'Assigned after approval'}
            icon={FolderKanban}
            accent="blue"
          />
          <StatCard
            title="Assigned Guide"
            value={guide ? guide.name : 'Not Allocated'}
            subtitle={guide ? guide.designation : 'Awaiting admin allocation'}
            icon={UserCheck}
            accent="emerald"
          />
          <StatCard
            title="Weekly Progress"
            value={`${completedWeeks} / ${minRequiredWeeks} Weeks`}
            subtitle={`${submissions.filter((s) => s.status === 'evaluated').length} reviewed • ${submissions.filter((s) => s.status === 'revision_required').length} revision`}
            icon={ClipboardList}
            accent="amber"
          />
        </div>

        {/* Two-column Details */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Application Status Card */}
          <div className="bg-white rounded-lg border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900">
                Internship Application Status
              </h3>
              <Link
                to="/student/request"
                className="text-xs font-medium text-indigo-600 hover:underline flex items-center gap-1"
              >
                Manage <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {latestRequest ? (
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Company</span>
                  <span className="font-medium text-slate-900 flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-slate-400" />
                    {latestRequest.companyName}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Role</span>
                  <span className="font-medium text-slate-900">{latestRequest.roleTitle}</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Duration</span>
                  <span className="text-slate-700">{latestRequest.duration}</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Status</span>
                  <StatusBadge status={latestRequest.status} />
                </div>
                {latestRequest.adminRemarks && (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    <span className="font-semibold text-slate-700">Admin Remarks: </span>
                    {latestRequest.adminRemarks}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-6 text-sm text-slate-500">
                <p>No internship application submitted yet.</p>
                <Link to="/student/request" className="inline-block mt-3">
                  <Button size="sm">Submit Application</Button>
                </Link>
              </div>
            )}
          </div>

          {/* Assigned Project & Guide Details Card */}
          <div className="bg-white rounded-lg border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900">
                Assigned Project & Guide
              </h3>
              {project?.isShared && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                  <Users className="w-3.5 h-3.5" />
                  Shared Project
                </span>
              )}
            </div>

            {project && guide ? (
              <div className="space-y-3 text-sm">
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 text-base">{project.title}</span>
                    <span className="font-mono text-xs font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded shrink-0">
                      {project.id}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      {project.companyName}
                    </span>
                    {project.companyWebsite && (
                      <a
                        href={project.companyWebsite}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                      >
                        Website <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {(project.startDate || project.endDate) && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {project.startDate} to {project.endDate}
                      </span>
                    )}
                  </div>
                  {project.description && (
                    <p className="text-xs text-slate-600 pt-1">{project.description}</p>
                  )}
                </div>

                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Overall Work Mode</span>
                  {project.workMode ? (
                    <StatusBadge status={project.workMode} />
                  ) : (
                    <span className="text-slate-400">Not set yet</span>
                  )}
                </div>
                <div className="py-2 border-b border-slate-100">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-500">Minimum 5-Week Report Progress</span>
                    <span className="font-semibold text-slate-800">
                      {completedWeeks} / {minRequiredWeeks} weeks
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${completedWeeks >= minRequiredWeeks ? 'bg-emerald-600' : 'bg-indigo-600'}`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Faculty Guide</span>
                  <span className="font-medium text-slate-900">
                    {guide.name} ({guide.department})
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Guide Email</span>
                  <span className="text-slate-700 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    {guide.email}
                  </span>
                </div>

                {project.teamMembers?.length > 1 && (
                  <div className="pt-1">
                    <p className="text-xs font-medium text-slate-500 mb-1.5">
                      Project Team Members ({project.teamMembers.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {project.teamMembers.map((m) => (
                        <span
                          key={m.studentId}
                          className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs border ${
                            m.studentId === user.id
                              ? 'bg-indigo-50 border-indigo-200 text-indigo-800 font-medium'
                              : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          {m.studentName} ({m.rollNo})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8 text-sm text-slate-500">
                <p>Project ID and Faculty Guide details will appear here once your internship request is approved and allocated by the Admin.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
