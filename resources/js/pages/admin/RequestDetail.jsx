import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  UserPlus,
  ExternalLink,
  Eye,
  Download,
  Sparkles,
  Building2,
  FolderGit2,
} from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { Button, Input, Select, Textarea } from '../../components/FormFields';
import { api } from '../../api';

export default function AdminRequestDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [request, setRequest] = useState(null);
  const [guides, setGuides] = useState([]);
  const [existingProjects, setExistingProjects] = useState([]);
  const [suggestions, setSuggestions] = useState({ companies: [], projects: [] });
  const [sharedProjectId, setSharedProjectId] = useState('');
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);

  const [remarks, setRemarks] = useState('');
  const [selectedGuide, setSelectedGuide] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Offer letter PDF preview modal
  const [offerPreviewOpen, setOfferPreviewOpen] = useState(false);
  const [offerPreviewUrl, setOfferPreviewUrl] = useState('');
  const [offerPreviewLoading, setOfferPreviewLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [res, overview] = await Promise.all([
        api.getRequestById(id),
        api.getAdminOverview().catch(() => ({ projects: [] })),
      ]);
      setRequest(res.request);
      setGuides(res.guides || []);
      setSuggestions(res.suggestions || { companies: [], projects: [] });
      setExistingProjects(overview.projects || []);
      setProject(res.project);
      setRemarks(res.request?.adminRemarks || '');
      setProjectTitle(res.project?.title || res.request?.projectTitle || res.request?.roleTitle || '');
      const suggestedGuideId =
        res.project?.guideId ||
        (res.request?.internshipType === 'inhouse' ? res.request?.facultyId : null) ||
        res.guides?.[0]?.id ||
        '';
      setSelectedGuide(suggestedGuideId ? String(suggestedGuideId) : '');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load internship request.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    return () => {
      if (offerPreviewUrl) {
        URL.revokeObjectURL(offerPreviewUrl);
      }
    };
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

  const handleStandardizeCompany = async (company) => {
    setErrorMsg('');
    setMessage('');
    try {
      await api.standardizeRequestCompany(id, { company_id: company.id });
      setMessage(`Company standardized to "${company.name}".`);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to standardize company.');
    }
  };

  const handleAssignToSuggestedProject = (suggestedProj) => {
    setSharedProjectId(suggestedProj.id);
    setProjectTitle(suggestedProj.title);
    setSelectedGuide(String(suggestedProj.guideId));
    setMessage(`Selected existing project ${suggestedProj.id} (${suggestedProj.title}). Click "${project ? 'Update Guide Allocation' : 'Approve & Allocate Guide'}" to confirm.`);
  };

  const handleSwitchToNewProject = () => {
    setSharedProjectId('');
    setProjectTitle(request?.projectTitle || request?.roleTitle || '');
    const defaultGuide =
      (request?.internshipType === 'inhouse' ? request?.facultyId : null) ||
      guides?.[0]?.id ||
      '';
    setSelectedGuide(defaultGuide ? String(defaultGuide) : '');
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
            ? `Student assigned to existing project ${projectId} and weekly assignments generated.`
            : `Guide allocated, new Project ${projectId} created, and weekly assignments generated.`
        );
      }
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to allocate faculty guide.');
    }
  };

  const handleOpenOfferPreview = async () => {
    if (!request?.hasOfferLetter) return;
    setErrorMsg('');
    setOfferPreviewOpen(true);
    setOfferPreviewLoading(true);
    if (offerPreviewUrl) {
      URL.revokeObjectURL(offerPreviewUrl);
      setOfferPreviewUrl('');
    }
    try {
      const url = await api.fetchOfferLetterBlobUrl(request.id, true);
      setOfferPreviewUrl(url);
    } catch (err) {
      setErrorMsg(err.message || 'Could not load offer letter preview.');
      setOfferPreviewOpen(false);
    } finally {
      setOfferPreviewLoading(false);
    }
  };

  const handleDownloadOfferLetter = async () => {
    if (!request?.hasOfferLetter) return;
    setErrorMsg('');
    try {
      const url = await api.fetchOfferLetterBlobUrl(request.id, false);
      const a = document.createElement('a');
      a.href = url;
      a.download = request.offerLetterName || request.offerLetterRef || `offer-letter-${request.id}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setErrorMsg(err.message || 'Could not download offer letter.');
    }
  };

  const closeOfferPreview = () => {
    if (offerPreviewUrl) {
      URL.revokeObjectURL(offerPreviewUrl);
      setOfferPreviewUrl('');
    }
    setOfferPreviewOpen(false);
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

  const hasSuggestions =
    (suggestions.companies?.length || 0) > 0 || (suggestions.projects?.length || 0) > 0;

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
          {/* Left 2 Columns: Request Details + Smart Matching Suggestions */}
          <div className="lg:col-span-2 space-y-6">
            {/* Request Details Card */}
            <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{request.studentName}</h2>
                  <p className="text-sm text-slate-500">
                    {request.rollNo} • {request.department}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={request.internshipType || 'only_internship'} />
                  <StatusBadge status={request.status} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                {request.internshipType === 'inhouse' ? (
                  <>
                    <div>
                      <p className="text-xs text-slate-500">Internship Type</p>
                      <p className="font-medium text-slate-900">In-House Internship (College Campus)</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Course Selected</p>
                      <p className="font-medium text-slate-900">{request.courseName || '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Selected Faculty Mentor</p>
                      <p className="font-medium text-slate-900">{request.facultyName || '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Role / Project Title</p>
                      <p className="font-medium text-slate-900">
                        {request.projectTitle || request.roleTitle}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Duration</p>
                      <p className="font-medium text-slate-900">{request.duration}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Start – End Date</p>
                      <p className="text-slate-700">
                        {request.startDate} to {request.endDate}
                      </p>
                    </div>
                  </>
                ) : (
                  <>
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
                    {request.projectTitle && (
                      <div>
                        <p className="text-xs text-slate-500">Proposed Project Title</p>
                        <p className="font-medium text-slate-900">{request.projectTitle}</p>
                      </div>
                    )}
                    <div>
                      <p className="text-xs text-slate-500">Duration & Stipend</p>
                      <p className="font-medium text-slate-900">
                        {request.duration} • {request.stipend || 'Unpaid'}
                      </p>
                    </div>
                    {request.packageCtc && (
                      <div>
                        <p className="text-xs text-slate-500">Placement Package / CTC</p>
                        <p className="font-semibold text-emerald-700">{request.packageCtc}</p>
                      </div>
                    )}
                    <div>
                      <p className="text-xs text-slate-500">Start – End Date</p>
                      <p className="text-slate-700">
                        {request.startDate} to {request.endDate}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 mb-1">Offer Letter Document</p>
                      {request.hasOfferLetter ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-indigo-700 bg-indigo-50 px-2 py-1 rounded">
                            {request.offerLetterName || request.offerLetterRef}
                          </span>
                          <Button size="sm" variant="secondary" onClick={handleOpenOfferPreview}>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview PDF</span>
                          </Button>
                          <Button size="sm" variant="ghost" onClick={handleDownloadOfferLetter}>
                            <Download className="w-3.5 h-3.5" />
                            <span>Download</span>
                          </Button>
                        </div>
                      ) : (
                        <p className="font-mono text-xs text-indigo-700 bg-indigo-50 inline-block px-2 py-1 rounded">
                          {request.offerLetterRef || 'Not uploaded'}
                        </p>
                      )}
                    </div>
                  </>
                )}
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

            {/* Suggested Existing Companies & Projects */}
            <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <h3 className="text-base font-semibold text-slate-900">
                    Suggested Existing Companies &amp; Projects
                  </h3>
                </div>
                {!project && sharedProjectId && (
                  <Button size="sm" variant="secondary" onClick={handleSwitchToNewProject}>
                    Create New Project Instead
                  </Button>
                )}
              </div>

              {!hasSuggestions ? (
                <p className="text-xs text-slate-500">
                  No similar existing companies or projects found. You can create a new Project ID on the right.
                </p>
              ) : (
                <div className="space-y-4">
                  {/* Matching Companies */}
                  {suggestions.companies?.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5" />
                        <span>Matching Standardized Companies</span>
                      </p>
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                        {suggestions.companies.map((comp) => (
                          <div
                            key={comp.id}
                            className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-slate-900">{comp.name}</p>
                              <p className="text-slate-500">
                                {comp.location} • {comp.matchingReason}
                              </p>
                            </div>
                            {comp.isLinked ? (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                                Linked Canonical Company
                              </span>
                            ) : (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => handleStandardizeCompany(comp)}
                              >
                                Link &amp; Standardize
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Matching Existing Projects */}
                  {suggestions.projects?.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <FolderGit2 className="w-3.5 h-3.5" />
                        <span>Matching Existing Projects (Confirm Before Assigning)</span>
                      </p>
                      <div className="space-y-2">
                        {suggestions.projects.map((sp) => {
                          const isSelected = sharedProjectId === sp.id;
                          return (
                            <div
                              key={sp.id}
                              className={`p-3.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                                isSelected
                                  ? 'border-indigo-500 bg-indigo-50/50'
                                  : 'border-slate-200 bg-slate-50/50'
                              }`}
                            >
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                                    {sp.id}
                                  </span>
                                  <span className="font-semibold text-slate-900 text-sm">
                                    {sp.title}
                                  </span>
                                </div>
                                <p className="text-slate-600">
                                  Company: <strong>{sp.companyName || '—'}</strong> • Guide:{' '}
                                  <strong>{sp.guideName}</strong> • Assigned Students:{' '}
                                  <strong>{sp.assignedStudentsCount}</strong>
                                </p>
                                <p className="text-indigo-700 font-medium">
                                  Match Reason: {sp.matchingReason} ({sp.similarityScore}%)
                                </p>
                              </div>
                              {!project && (
                                <Button
                                  size="sm"
                                  variant={isSelected ? 'primary' : 'secondary'}
                                  onClick={() => handleAssignToSuggestedProject(sp)}
                                  className="shrink-0"
                                >
                                  {isSelected ? 'Selected' : 'Assign to Existing Project'}
                                </Button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Guide Allocation Card */}
          <div className="bg-white rounded-lg border border-slate-200 p-6 h-fit">
            <h3 className="text-base font-semibold text-slate-900 mb-1">
              Project & Guide Allocation
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Assign the student to an existing matching project or create a new Project ID.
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
                    } else {
                      handleSwitchToNewProject();
                    }
                  }}
                  options={[
                    { value: '', label: 'Create New Project (Generate New Project ID)' },
                    ...existingProjects.map((p) => ({
                      value: p.id,
                      label: `Assign Existing: ${p.id} — ${p.title} (${p.guideName})`,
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
              {!project && !sharedProjectId && request.internshipType === 'inhouse' && request.facultyName && (
                <p className="text-xs text-indigo-600 -mt-2">
                  Auto-suggested from student&apos;s in-house choice: {request.facultyName}
                </p>
              )}
              <Button type="submit" className="w-full">
                <UserPlus className="w-4 h-4" />
                <span>
                  {project
                    ? 'Update Guide Allocation'
                    : sharedProjectId
                      ? 'Confirm Assignment to Existing Project'
                      : 'Approve & Create New Project'}
                </span>
              </Button>
            </form>
          </div>
        </div>
      </div>

      {/* Offer Letter PDF Preview Modal */}
      <Modal
        isOpen={offerPreviewOpen}
        onClose={closeOfferPreview}
        title={`Offer Letter — ${request.offerLetterName || request.offerLetterRef || ''}`}
      >
        <div className="space-y-4">
          {offerPreviewLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading offer letter PDF...
            </div>
          ) : offerPreviewUrl ? (
            <iframe
              src={offerPreviewUrl}
              title="Offer Letter PDF"
              className="w-full h-96 rounded-lg border border-slate-200"
            />
          ) : (
            <p className="text-sm text-slate-500 text-center py-6">
              Unable to preview offer letter.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={closeOfferPreview}>
              Close
            </Button>
            <Button onClick={handleDownloadOfferLetter}>
              <Download className="w-4 h-4" />
              <span>Download PDF</span>
            </Button>
          </div>
        </div>
      </Modal>
    </Layout>
  );
}
