import React, { useEffect, useState } from 'react';
import { Briefcase, Award, Building, Upload, FileText, CheckCircle2 } from 'lucide-react';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import { Button, Input, Select, Textarea } from '../../components/FormFields';
import { useAuth } from '../../AuthContext';
import { api } from '../../api';

const INTERNSHIP_TYPES = [
  {
    value: 'only_internship',
    label: 'Only Internship',
    desc: 'External company internship',
    icon: Briefcase,
  },
  {
    value: 'placed',
    label: 'Already Placed',
    desc: 'Placement offer + internship',
    icon: Award,
  },
  {
    value: 'inhouse',
    label: 'In-House Internship',
    desc: 'Under college faculty & course',
    icon: Building,
  },
];

const INHOUSE_COURSES = [
  'Full Stack Web Development',
  'AI & Machine Learning',
  'Cloud Computing & DevOps',
  'Data Science & Analytics',
  'Embedded Systems & IoT',
  'Cybersecurity & Ethical Hacking',
  'Mobile App Development',
  'Other',
];

const DURATION_WEEKS = {
  '12 Weeks': 12,
  '16 Weeks': 16,
  '24 Weeks': 24,
};

const MAX_OFFER_PDF_BYTES = 5 * 1024 * 1024; // 5 MB

function calculateEstimatedEndDate(startDateStr, durationStr) {
  if (!startDateStr) return '';
  const weeks = DURATION_WEEKS[durationStr];
  if (!weeks) return '';
  const parts = startDateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  // Inclusive week span: e.g. 2027-01-01 + 12 weeks -> 83 days later = 2027-03-25
  date.setUTCDate(date.getUTCDate() + weeks * 7 - 1);
  return date.toISOString().slice(0, 10);
}

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function StudentRequestForm() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [guides, setGuides] = useState([]);
  const [companySuggestions, setCompanySuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [successMsg, setSuccessMsg] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [errors, setErrors] = useState({});
  const [endDateEditedManually, setEndDateEditedManually] = useState(false);
  const [offerLetterFile, setOfferLetterFile] = useState(null);

  const [form, setForm] = useState({
    internshipType: 'only_internship',
    companyId: '',
    facultyId: '',
    courseOption: INHOUSE_COURSES[0],
    customCourseName: '',
    companyName: '',
    companyWebsite: '',
    companyLinkedin: '',
    location: '',
    roleTitle: '',
    projectTitle: '',
    duration: '16 Weeks',
    startDate: '',
    endDate: '',
    stipend: '',
    packageCtc: '',
    description: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [res, companies] = await Promise.all([
        api.getStudentDashboard(user.id),
        api.searchCompanies('').catch(() => []),
      ]);
      setRequests(res.requests || []);
      const fetchedGuides = res.guides || [];
      setGuides(fetchedGuides);
      setCompanySuggestions(companies);
      setForm((prev) => ({
        ...prev,
        facultyId: prev.facultyId || String(fetchedGuides[0]?.id || ''),
      }));
    } catch (err) {
      setSubmitError(err.message || 'Failed to load submitted requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user.id]);

  // Fetch matching canonical companies as the student types
  useEffect(() => {
    if (form.internshipType === 'inhouse') return;
    let active = true;
    const timer = setTimeout(() => {
      api
        .searchCompanies(form.companyName)
        .then((list) => {
          if (active) setCompanySuggestions(list);
        })
        .catch(() => {});
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [form.companyName, form.internshipType]);

  const handleTypeChange = (type) => {
    setForm((prev) => ({
      ...prev,
      internshipType: type,
      facultyId: prev.facultyId || String(guides[0]?.id || ''),
    }));
    setErrors({});
    setSubmitError('');
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'companyName') {
        next.companyId = '';
      }
      if (name === 'startDate' || name === 'duration') {
        const estimated = calculateEstimatedEndDate(
          name === 'startDate' ? value : prev.startDate,
          name === 'duration' ? value : prev.duration
        );
        if (estimated) {
          next.endDate = estimated;
          setEndDateEditedManually(false);
        }
      }
      if (name === 'endDate') {
        setEndDateEditedManually(true);
      }
      return next;
    });
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSelectCompany = (company) => {
    setForm((prev) => ({
      ...prev,
      companyId: String(company.id),
      companyName: company.name,
      location: company.location || prev.location,
      companyWebsite: company.website || prev.companyWebsite,
      companyLinkedin: company.linkedin || prev.companyLinkedin,
    }));
    setShowSuggestions(false);
    setErrors((prev) => ({
      ...prev,
      companyName: '',
      companyWebsite: '',
      companyLinkedin: '',
    }));
  };

  const handleOfferFileChange = (e) => {
    setErrors((prev) => ({ ...prev, offerLetterFile: '' }));
    const file = e.target.files?.[0];
    if (!file) {
      setOfferLetterFile(null);
      return;
    }

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setErrors((prev) => ({
        ...prev,
        offerLetterFile: 'Only PDF (.pdf) offer letter files are accepted.',
      }));
      e.target.value = '';
      setOfferLetterFile(null);
      return;
    }

    if (file.size < 1) {
      setErrors((prev) => ({
        ...prev,
        offerLetterFile: 'The selected PDF file is empty.',
      }));
      e.target.value = '';
      setOfferLetterFile(null);
      return;
    }

    if (file.size > MAX_OFFER_PDF_BYTES) {
      setErrors((prev) => ({
        ...prev,
        offerLetterFile: 'Offer letter PDF must be 5 MB or smaller.',
      }));
      e.target.value = '';
      setOfferLetterFile(null);
      return;
    }

    setOfferLetterFile(file);
  };

  const isInhouse = form.internshipType === 'inhouse';
  const isPlaced = form.internshipType === 'placed';

  const resolvedCourseName =
    form.courseOption === 'Other' ? form.customCourseName.trim() : form.courseOption;

  const validateForm = () => {
    const nextErrors = {};

    if (!form.roleTitle.trim()) {
      nextErrors.roleTitle = 'Please enter your role or domain.';
    }
    if (!form.startDate) {
      nextErrors.startDate = 'Start date is required.';
    }
    if (!form.endDate) {
      nextErrors.endDate = 'End date is required.';
    } else if (form.startDate && form.endDate < form.startDate) {
      nextErrors.endDate = 'End date must be on or after the start date.';
    }
    if (!form.description.trim()) {
      nextErrors.description = 'Work / project description is required.';
    }

    if (isInhouse) {
      if (!form.facultyId) {
        nextErrors.facultyId = 'Please select the faculty mentor supervising your in-house internship.';
      }
      if (!resolvedCourseName) {
        nextErrors.customCourseName = 'Please select or enter the course name.';
      }
    } else {
      if (!form.companyName.trim()) {
        nextErrors.companyName = 'Please enter the official company name.';
      }
      if (!form.location.trim()) {
        nextErrors.location = 'Company location is required.';
      }
      const website = form.companyWebsite.trim();
      const linkedin = form.companyLinkedin.trim();

      if (!website || !isValidHttpUrl(website)) {
        nextErrors.companyWebsite = 'Please enter a valid URL starting with https:// or http://';
      }

      if (!linkedin || !isValidHttpUrl(linkedin)) {
        nextErrors.companyLinkedin = 'Please enter a valid LinkedIn URL starting with https://';
      } else {
        const host = new URL(linkedin).hostname.toLowerCase();
        if (!host.includes('linkedin.com')) {
          nextErrors.companyLinkedin = 'URL must be a valid linkedin.com company or profile link.';
        }
      }

      if (isPlaced && !form.packageCtc.trim()) {
        nextErrors.packageCtc = 'Please enter your placement package / CTC.';
      }

      if (!offerLetterFile) {
        nextErrors.offerLetterFile = 'Please upload your official offer letter in PDF format.';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    setUploadProgress(0);
    setSuccessMsg('');
    setSubmitError('');
    try {
      const payload = isInhouse
        ? {
            internshipType: 'inhouse',
            facultyId: Number(form.facultyId),
            courseName: resolvedCourseName,
            roleTitle: form.roleTitle.trim(),
            projectTitle: form.projectTitle.trim(),
            duration: form.duration,
            startDate: form.startDate,
            endDate: form.endDate,
            description: form.description.trim(),
          }
        : {
            internshipType: form.internshipType,
            ...(form.companyId ? { companyId: Number(form.companyId) } : {}),
            companyName: form.companyName.trim(),
            companyWebsite: form.companyWebsite.trim(),
            companyLinkedin: form.companyLinkedin.trim(),
            location: form.location.trim(),
            roleTitle: form.roleTitle.trim(),
            projectTitle: form.projectTitle.trim(),
            duration: form.duration,
            startDate: form.startDate,
            endDate: form.endDate,
            stipend: form.stipend.trim(),
            ...(isPlaced ? { packageCtc: form.packageCtc.trim() } : {}),
            offerLetterFile,
            description: form.description.trim(),
          };

      await api.submitInternshipRequest(user, payload, (pct) => setUploadProgress(pct));
      setSuccessMsg('Internship request submitted for Admin verification.');
      setOfferLetterFile(null);
      setUploadProgress(0);
      setEndDateEditedManually(false);
      setForm((prev) => ({
        ...prev,
        companyId: '',
        courseOption: INHOUSE_COURSES[0],
        customCourseName: '',
        companyName: '',
        companyWebsite: '',
        companyLinkedin: '',
        location: '',
        roleTitle: '',
        projectTitle: '',
        duration: '16 Weeks',
        startDate: '',
        endDate: '',
        stipend: '',
        packageCtc: '',
        description: '',
      }));
      setErrors({});
      await loadData();
    } catch (err) {
      setSubmitError(err.message || 'Failed to submit internship request.');
      setUploadProgress(0);
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'internshipType',
      label: 'Track',
      render: (row) => <StatusBadge status={row.internshipType || 'only_internship'} />,
    },
    {
      key: 'companyName',
      label: 'Company / Course',
      render: (row) =>
        row.internshipType === 'inhouse' ? (
          <div>
            <p className="font-medium text-slate-900">{row.courseName || 'In-House Course'}</p>
            <p className="text-xs text-slate-500">Faculty: {row.facultyName || 'Assigned'}</p>
          </div>
        ) : (
          <div>
            <p className="font-medium text-slate-900">{row.companyName}</p>
            {row.packageCtc && (
              <p className="text-xs text-emerald-700 font-medium">CTC: {row.packageCtc}</p>
            )}
          </div>
        ),
    },
    {
      key: 'roleTitle',
      label: 'Role / Project',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.projectTitle || row.roleTitle}</p>
          {row.projectTitle && (
            <p className="text-xs text-slate-500">{row.roleTitle}</p>
          )}
        </div>
      ),
    },
    { key: 'duration', label: 'Duration' },
    { key: 'submittedAt', label: 'Submitted On' },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <div>
          <StatusBadge status={row.status} />
          {row.adminRemarks && (
            <p className="text-xs text-slate-500 mt-1 max-w-xs">{row.adminRemarks}</p>
          )}
        </div>
      ),
    },
    {
      key: 'projectId',
      label: 'Project ID',
      render: (row) =>
        row.projectId ? (
          <span className="font-mono text-xs font-semibold text-indigo-700">
            {row.projectId}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
  ];

  return (
    <Layout title="Internship Application">
      <div className="space-y-6">
        {/* Submission Form */}
        <div className="bg-white rounded-lg border border-slate-200 p-5 sm:p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 mb-1">
                Submit New Internship Request
              </h2>
              <p className="text-xs text-slate-500">
                Select your internship category and complete all mandatory fields marked with{' '}
                <span className="text-rose-600 font-semibold">*</span>.
              </p>
            </div>
          </div>

          {submitError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {submitError}
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
              {successMsg}
            </div>
          )}

          {/* Internship Category Selector */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Internship Category <span className="text-rose-600">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {INTERNSHIP_TYPES.map((item) => {
                const Icon = item.icon;
                const active = form.internshipType === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => handleTypeChange(item.value)}
                    className={`flex items-start gap-3 p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-500/15'
                        : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`p-2 rounded-lg shrink-0 ${
                        active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className={`text-sm font-semibold ${active ? 'text-indigo-900' : 'text-slate-900'}`}>
                        {item.label}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4" noValidate>
            {isInhouse ? (
              <>
                <Select
                  label="Faculty Mentor (Department Guide)"
                  name="facultyId"
                  value={form.facultyId}
                  onChange={handleChange}
                  error={errors.facultyId}
                  options={
                    guides.length > 0
                      ? guides.map((g) => ({
                          value: String(g.id),
                          label: `${g.name} (${g.department})`,
                        }))
                      : [{ value: '', label: 'No faculty guides available' }]
                  }
                  required
                />
                <Select
                  label="Course Selected"
                  name="courseOption"
                  value={form.courseOption}
                  onChange={handleChange}
                  options={INHOUSE_COURSES.map((c) => ({ value: c, label: c }))}
                  required
                />
                {form.courseOption === 'Other' && (
                  <Input
                    label="Specify Course Name"
                    name="customCourseName"
                    value={form.customCourseName}
                    onChange={handleChange}
                    placeholder="e.g., Blockchain & Distributed Systems"
                    error={errors.customCourseName}
                    className="sm:col-span-2"
                    required
                  />
                )}
              </>
            ) : (
              <>
                {/* Company Autocomplete Input */}
                <div className="relative">
                  <Input
                    label="Company Name"
                    name="companyName"
                    value={form.companyName}
                    onChange={(e) => {
                      handleChange(e);
                      setShowSuggestions(true);
                    }}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                    placeholder="Enter full company name (e.g., Indian Space Research Organisation (ISRO))"
                    helperText={
                      form.companyId
                        ? 'Standardized registered company selected.'
                        : 'Use official full company name or select a registered suggestion.'
                    }
                    error={errors.companyName}
                    autoComplete="off"
                    required
                  />
                  {showSuggestions && companySuggestions.length > 0 && (
                    <div className="absolute z-20 mt-1 w-full bg-white rounded-lg border border-slate-200 shadow-lg max-h-52 overflow-y-auto divide-y divide-slate-100">
                      {companySuggestions.map((comp) => (
                        <button
                          key={comp.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectCompany(comp);
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-indigo-50/60 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-slate-900">{comp.name}</span>
                            <span className="text-[11px] text-indigo-600 font-medium">Registered</span>
                          </div>
                          <p className="text-xs text-slate-500">
                            {comp.location} {comp.industry ? `• ${comp.industry}` : ''}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <Input
                  label="Company Location"
                  name="location"
                  value={form.location}
                  onChange={handleChange}
                  placeholder="e.g., Pune, MH"
                  error={errors.location}
                  required
                />
                <Input
                  label="Company Website URL"
                  name="companyWebsite"
                  type="url"
                  value={form.companyWebsite}
                  onChange={handleChange}
                  placeholder="https://www.company.com"
                  error={errors.companyWebsite}
                  required
                />
                <Input
                  label="Company LinkedIn URL"
                  name="companyLinkedin"
                  type="url"
                  value={form.companyLinkedin}
                  onChange={handleChange}
                  placeholder="https://www.linkedin.com/company/company-name"
                  error={errors.companyLinkedin}
                  required
                />
              </>
            )}

            <Input
              label={isInhouse ? 'In-House Role / Domain' : 'Internship Role / Domain'}
              name="roleTitle"
              value={form.roleTitle}
              onChange={handleChange}
              placeholder={
                isInhouse ? 'e.g., Full Stack Developer' : 'e.g., Full Stack Developer Intern'
              }
              error={errors.roleTitle}
              required
            />
            <Input
              label="Project Title"
              name="projectTitle"
              value={form.projectTitle}
              onChange={handleChange}
              placeholder="e.g., Internship Management System"
              helperText="Enter the exact project title if assigned; helps group team members."
              optional
            />

            <Select
              label="Duration"
              name="duration"
              value={form.duration}
              onChange={handleChange}
              options={[
                { value: '12 Weeks', label: '12 Weeks' },
                { value: '16 Weeks', label: '16 Weeks' },
                { value: '24 Weeks', label: '24 Weeks' },
              ]}
              required
            />
            <Input
              label="Start Date"
              name="startDate"
              type="date"
              value={form.startDate}
              onChange={handleChange}
              error={errors.startDate}
              required
            />
            <Input
              label="Estimated End Date"
              name="endDate"
              type="date"
              value={form.endDate}
              onChange={handleChange}
              helperText={
                form.endDate
                  ? endDateEditedManually
                    ? 'Manually adjusted end date.'
                    : `Auto-calculated from start date (${form.duration}). Adjust manually if needed.`
                  : 'Automatically calculated when start date and duration are chosen.'
              }
              error={errors.endDate}
              required
            />

            {!isInhouse && (
              <>
                {isPlaced && (
                  <Input
                    label="Placement Package / CTC"
                    name="packageCtc"
                    value={form.packageCtc}
                    onChange={handleChange}
                    placeholder="e.g., ₹6.5 LPA"
                    error={errors.packageCtc}
                    required
                  />
                )}
                <Input
                  label={isPlaced ? 'Internship Stipend' : 'Stipend'}
                  name="stipend"
                  value={form.stipend}
                  onChange={handleChange}
                  placeholder="e.g., ₹20,000 / month or Unpaid"
                  optional
                />

                {/* Offer Letter PDF Upload */}
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    {isPlaced ? 'Placement / Offer Letter (PDF)' : 'Offer Letter Document (PDF)'}{' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <label
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-2 border-dashed rounded-lg p-4 transition-colors cursor-pointer ${
                      errors.offerLetterFile
                        ? 'border-rose-300 bg-rose-50/40'
                        : offerLetterFile
                          ? 'border-emerald-300 bg-emerald-50/40'
                          : 'border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/30'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {offerLetterFile ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      ) : (
                        <Upload className="w-5 h-5 text-slate-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-800 truncate">
                          {offerLetterFile ? offerLetterFile.name : 'Click to upload Offer Letter PDF'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {offerLetterFile
                            ? `${(offerLetterFile.size / 1024).toFixed(1)} KB • Ready to upload`
                            : 'PDF format only (.pdf) • Maximum size: 5 MB'}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700 shrink-0 w-fit">
                      <FileText className="w-3.5 h-3.5" />
                      <span>{offerLetterFile ? 'Change PDF' : 'Choose PDF'}</span>
                    </span>
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={handleOfferFileChange}
                      className="hidden"
                    />
                  </label>
                  {submitting && uploadProgress > 0 && (
                    <div className="mt-2">
                      <div className="flex justify-between text-xs text-slate-600 mb-1">
                        <span>Uploading offer letter...</span>
                        <span>{uploadProgress}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 rounded-full transition-all"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {errors.offerLetterFile && (
                    <p className="mt-1 text-xs text-rose-600">{errors.offerLetterFile}</p>
                  )}
                </div>
              </>
            )}

            <Textarea
              label="Work / Project Description"
              name="description"
              value={form.description}
              onChange={handleChange}
              placeholder={
                isInhouse
                  ? 'Briefly describe your in-house project scope, course objectives, and deliverables...'
                  : 'Briefly describe your responsibilities, project modules, and technologies...'
              }
              error={errors.description}
              className="sm:col-span-2"
              required
            />
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Request'}
              </Button>
            </div>
          </form>
        </div>

        {/* History Table */}
        <div>
          <h3 className="text-base font-semibold text-slate-900 mb-3">
            My Submitted Requests
          </h3>
          <DataTable
            columns={columns}
            data={requests}
            loading={loading}
            emptyMessage="You have not submitted any internship requests yet."
          />
        </div>
      </div>
    </Layout>
  );
}
