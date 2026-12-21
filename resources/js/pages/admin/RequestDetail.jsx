import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle, UserPlus, ExternalLink } from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { Button, Input, Select, Textarea } from '../../components/FormFields';
import { api } from '../../api';

export default function AdminRequestDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [request, setRequest] = useState(null);
  const [guides, setGuides] = useState([]);
  const [existingProjects, setExistingProjects] = useState([]);
  const [sharedProjectId, setSharedProjectId] = useState('');
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);

  const [remarks, setRemarks] = useState('');
  const [selectedGuide, setSelectedGuide] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [res, overview] = await Promise.all([
        api.getRequestById(id),
        api.getAdminOverview().catch(() => ({ projects: [] })),
      ]);
      setRequest(res.request);
      setGuides(res.guides || []);
      setExistingProjects(overview.projects || []);
      setProject(res.project);
      setRemarks(res.request?.adminRemarks || '');
      setProjectTitle(res.project?.title || res.request?.roleTitle || '');
      setSelectedGuide(res.project?.guideId ? String(res.project.guideId) : String(res.guides?.[0]?.id || ''));
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load internship request.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleReview = async (status) => {
    setErrorMsg('');
    setMessage('');
    try {
      await api.reviewRequest(id, status, remarks);
      setMessage(`Request marked as ${status}.`);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update request status.');
    }
  };

  const handleAllocateGuide = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setMessage('');
    try {
      if (project) {
        await api.reassignProjectGuide(project.id, selectedGuide, projectTitle);
        setMessage(`Guide allocation updated for Project ${project.id}.`);
      } else {
        if (request?.status === 'rejected') {
          setErrorMsg('Please approve this rejected request before allocating a guide.');
          return;
        }
        if (request?.status === 'pending') {
          await api.reviewRequest(id, 'approved', remarks || 'Approved during guide allocation.');
        }
        const projectId = await api.allocateGuideToRequest(
          id,
          selectedGuide,
          projectTitle,
          sharedProjectId || null
        );
        setMessage(
          sharedProjectId
            ? `Student added to shared project ${projectId} and weekly assignments generated.`
            : `Guide allocated, Project ${projectId} created, and weekly assignments generated.`
        );
      }
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to allocate faculty guide.');
    }
  };

  if (loading) {
    return (
      <Layout title="Request Details">
        <div className="p-10 text-center text-sm text-slate-500">Loading request...</div>
      </Layout>
    );
  }

  if (!request) {
    return (
      <Layout title="Request Not Found">
        <div className="bg-white rounded-lg border border-slate-200 p-8 text-center">
          <p className="text-sm text-slate-600 mb-4">Internship request not found.</p>
          <Button variant="secondary" onClick={() => navigate('/admin/requests')}>
            Back to Requests
          </Button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Internship Request Verification">
      <div className="space-y-6">
        <Link
          to="/admin/requests"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to All Requests</span>
        </Link>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}

        {message && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
            {message}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Request Details Card */}
          <div className="lg:col-span-2 bg-white rounded-lg border border-slate-200 p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{request.studentName}</h2>
                <p className="text-sm text-slate-500">
                  {request.rollNo} • {request.department}
                </p>
              </div>
              <StatusBadge status={request.status} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Company</p>
                <p className="font-medium text-slate-900">{request.companyName}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Location</p>
                <p className="font-medium text-slate-900">{request.location}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Company Website</p>
                {request.companyWebsite ? (
                  <a
                    href={request.companyWebsite}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline break-all"
                  >
                    <span>{request.companyWebsite}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                ) : (
                  <p className="text-slate-400">Not provided</p>
                )}
              </div>
              <div>
                <p className="text-xs text-slate-500">Company LinkedIn</p>
                {request.companyLinkedin ? (
                  <a
                    href={request.companyLinkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline break-all"
                  >
                    <span>{request.companyLinkedin}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                ) : (
                  <p className="text-slate-400">Not provided</p>
                )}
              </div>
              <div>
                <p className="text-xs text-slate-500">Role / Domain</p>
                <p className="font-medium text-slate-900">{request.roleTitle}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Duration & Stipend</p>
                <p className="font-medium text-slate-900">
                  {request.duration} • {request.stipend || 'Unpaid'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Start – End Date</p>
                <p className="text-slate-700">
                  {request.startDate} to {request.endDate}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Offer Letter Reference</p>
                <p className="font-mono text-xs text-indigo-700 bg-indigo-50 inline-block px-2 py-1 rounded">
                  {request.offerLetterRef}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs text-slate-500 mb-1">Work Description</p>
              <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200">
                {request.description}
              </p>
            </div>

            {/* Verification Action */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <Textarea
                label="Admin Verification Remarks"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Add remarks for approval or rejection..."
              />
              <div className="flex flex-wrap gap-2.5">
                <Button
                  variant="success"
                  onClick={() => handleReview('approved')}
                  disabled={request.status !== 'pending'}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Approve Request</span>
                </Button>
                <Button
                  variant="danger"
                  onClick={() => handleReview('rejected')}
                  disabled={request.status !== 'pending'}
                >
                  <XCircle className="w-4 h-4" />
                  <span>Reject Request</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Guide Allocation Card */}
          <div className="bg-white rounded-lg border border-slate-200 p-6 h-fit">
            <h3 className="text-base font-semibold text-slate-900 mb-1">
              Project & Guide Allocation
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Approve the request and assign a Faculty Guide to generate a Project ID.
            </p>

            {project && (
              <div className="mb-4 p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-xs">
                <p className="font-semibold text-indigo-900">
                  Allocated Project: {project.id}
                </p>
                <p className="text-indigo-700 mt-0.5">Current Guide: {project.guideName}</p>
              </div>
            )}

            <form onSubmit={handleAllocateGuide} className="space-y-4">
              {!project && existingProjects.length > 0 && (
                <Select
                  label="Allocation Mode"
                  value={sharedProjectId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSharedProjectId(val);
                    const found = existingProjects.find((p) => p.id === val);
                    if (found) {
                      setProjectTitle(found.title);
                      setSelectedGuide(String(found.guideId));
                    }
                  }}
                  options={[
                    { value: '', label: 'Create New Individual Project' },
                    ...existingProjects.map((p) => ({
                      value: p.id,
                      label: `Share Existing: ${p.id} — ${p.title} (${p.guideName})`,
                    })),
                  ]}
                />
              )}
              <Input
                label="Project Title"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                disabled={Boolean(sharedProjectId)}
                required
              />
              <Select
                label="Select Faculty Guide"
                value={selectedGuide}
                onChange={(e) => setSelectedGuide(e.target.value)}
                disabled={Boolean(sharedProjectId)}
                options={guides.map((g) => ({
                  value: String(g.id),
                  label: `${g.name} (${g.department})`,
                }))}
              />
              <Button type="submit" className="w-full">
                <UserPlus className="w-4 h-4" />
                <span>{project ? 'Update Guide Allocation' : 'Approve & Allocate Guide'}</span>
              </Button>
            </form>
          </div>
        </div>
      </div>
    </Layout>
  );
}
