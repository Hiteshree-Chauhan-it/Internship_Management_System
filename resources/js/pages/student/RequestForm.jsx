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

const PLACEMENT_STATUS_OPTIONS = [
  'Placed',
  'Not Placed',
  'In Process',
  'Opted Out (Higher Studies / Entrepreneurship)',
];

const EIGHTH_SEM_STATUS_OPTIONS = [
  'Confirmed',
  'In Progress',
  'Pending Approval',
  'Completed',
];

const INTERNSHIP_MODE_OPTIONS = [
  { value: 'online', label: 'Online' },
  { value: 'offline', label: 'Offline' },
  { value: 'hybrid', label: 'Hybrid' },
];

const PROJECT_CATEGORY_OPTIONS = [
  'Web Development',
  'Full Stack Development',
  'Mobile App Development',
  'AI / Machine Learning',
  'Data Science & Analytics',
  'Cloud Computing & DevOps',
  'Cybersecurity',
  'Embedded Systems & IoT',
  'Software Engineering',
  'Other',
];

function SectionHeader({ title, subtitle }) {
  return (
    <div className="sm:col-span-2 pt-3 mt-1 border-t border-slate-200 first:border-t-0 first:pt-0 first:mt-0">
      <h4 className="text-sm font-semibold text-indigo-900">{title}</h4>
      {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
    </div>
  );
}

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
    counsellorName: '',
    counsellorEmail: '',
    placementStatus: 'Not Placed',
    eighthSemInternshipStatus: 'Confirmed',
    internshipMode: 'online',
    companyId: '',
    facultyId: '',
    courseOption: INHOUSE_COURSES[0],
    customCourseName: '',
    companyName: '',
    companyWebsite: '',
    companyLinkedin: '',
    location: '',
    companyAddress: '',
    industryGuideName: '',
    industryGuideDesignation: '',
    industryGuideMobile: '',
    industryGuideEmail: '',
    hrName: '',
    hrContact: '',
    hrEmail: '',
    roleTitle: '',
    projectTitle: '',
    projectCategory: PROJECT_CATEGORY_OPTIONS[0],
    technologyStack: '',
    duration: '16 Weeks',
    startDate: '',
    endDate: '',
    isStipendBased: 'yes',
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

  const makePasteOnlyHandlers = (fieldName) => ({
    onKeyDown: (e) => {
      const isModifier = e.ctrlKey || e.metaKey;
      const allowedControlKeys = ['Tab', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Shift', 'Control', 'Meta', 'Alt'];
      if (allowedControlKeys.includes(e.key)) {
        return;
      }
      if (isModifier && ['v', 'c', 'a', 'x'].includes(e.key.toLowerCase())) {
        return;
      }
      e.preventDefault();
    },
    onBeforeInput: (e) => {
      if (e.nativeEvent?.inputType !== 'insertFromPaste') {
        e.preventDefault();
      }
    },
    onPaste: (e) => {
      e.preventDefault();
      const pasted = (e.clipboardData?.getData('text') || '').trim();
      setForm((prev) => ({
        ...prev,
        [fieldName]: pasted,
        ...(fieldName === 'companyName' ? { companyId: '' } : {}),
      }));
      if (errors[fieldName]) {
        setErrors((prev) => ({ ...prev, [fieldName]: '' }));
      }
    },
    onDrop: (e) => e.preventDefault(),
    onChange: () => {},
  });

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
      if (name === 'isStipendBased' && value === 'no') {
        next.stipend = '';
      }
      if (name === 'endDate') {
        setEndDateEditedManually(true);
      }
      return next;
    });
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (name === 'isStipendBased' && value === 'no' && errors.stipend) {
      setErrors((prev) => ({ ...prev, stipend: '' }));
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
      if (!form.counsellorName.trim()) {
        nextErrors.counsellorName = 'Counsellor name is required.';
      }
      const counsellorEmail = form.counsellorEmail.trim();
      if (!counsellorEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(counsellorEmail)) {
        nextErrors.counsellorEmail = 'Please enter a valid counsellor email address.';
      }
      if (!form.placementStatus) {
        nextErrors.placementStatus = 'Placement status is required.';
      }
      if (!form.eighthSemInternshipStatus) {
        nextErrors.eighthSemInternshipStatus = '8th semester internship status is required.';
      }
      if (!form.internshipMode) {
        nextErrors.internshipMode = 'Internship mode is required.';
      }
      if (!form.projectCategory) {
        nextErrors.projectCategory = 'Project major category / technical domain is required.';
      }
      if (!form.technologyStack.trim()) {
        nextErrors.technologyStack = 'Tools & technologies used are required.';
      }
      if (!form.companyName.trim()) {
        nextErrors.companyName = 'Please enter the official company name.';
      }
      if (!form.location.trim()) {
        nextErrors.location = 'Company location is required.';
      }
      if (!form.companyAddress.trim()) {
        nextErrors.companyAddress = 'Complete company address is required.';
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

      if (!form.industryGuideName.trim()) {
        nextErrors.industryGuideName = 'Industry guide name is required.';
      }
      if (form.industryGuideEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.industryGuideEmail.trim())) {
        nextErrors.industryGuideEmail = 'Please enter a valid industry guide email.';
      }
      if (!form.hrName.trim()) {
        nextErrors.hrName = 'HR name is required.';
      }
      if (form.hrEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.hrEmail.trim())) {
        nextErrors.hrEmail = 'Please enter a valid HR email.';
      }

      if (isPlaced && !form.packageCtc.trim()) {
        nextErrors.packageCtc = 'Please enter your placement package / CTC.';
      }
      if (form.isStipendBased === 'yes' && !form.stipend.trim()) {
        nextErrors.stipend = 'Please enter the stipend amount.';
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
            counsellorName: form.counsellorName.trim(),
            counsellorEmail: form.counsellorEmail.trim(),
            placementStatus: form.placementStatus,
            eighthSemInternshipStatus: form.eighthSemInternshipStatus,
            internshipMode: form.internshipMode,
            ...(form.companyId ? { companyId: Number(form.companyId) } : {}),
            companyName: form.companyName.trim(),
            companyWebsite: form.companyWebsite.trim(),
            companyLinkedin: form.companyLinkedin.trim(),
            location: form.location.trim(),
            companyAddress: form.companyAddress.trim(),
            industryGuideName: form.industryGuideName.trim(),
            industryGuideDesignation: form.industryGuideDesignation.trim(),
            industryGuideMobile: form.industryGuideMobile.trim(),
            industryGuideEmail: form.industryGuideEmail.trim(),
            hrName: form.hrName.trim(),
            hrContact: form.hrContact.trim(),
            hrEmail: form.hrEmail.trim(),
            roleTitle: form.roleTitle.trim(),
            projectTitle: form.projectTitle.trim(),
            projectCategory: form.projectCategory,
            technologyStack: form.technologyStack.trim(),
            duration: form.duration,
            startDate: form.startDate,
            endDate: form.endDate,
            isStipendBased: form.isStipendBased === 'yes' ? 'true' : 'false',
            stipend: form.isStipendBased === 'yes' ? form.stipend.trim() : '',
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
        counsellorName: '',
        counsellorEmail: '',
        placementStatus: 'Not Placed',
        eighthSemInternshipStatus: 'Confirmed',
        internshipMode: 'online',
        companyId: '',
        courseOption: INHOUSE_COURSES[0],
        customCourseName: '',
        companyName: '',
        companyWebsite: '',
        companyLinkedin: '',
        location: '',
        companyAddress: '',
        industryGuideName: '',
        industryGuideDesignation: '',
        industryGuideMobile: '',
        industryGuideEmail: '',
        hrName: '',
        hrContact: '',
        hrEmail: '',
        roleTitle: '',
        projectTitle: '',
        projectCategory: PROJECT_CATEGORY_OPTIONS[0],
        technologyStack: '',
        duration: '16 Weeks',
        startDate: '',
        endDate: '',
        isStipendBased: 'yes',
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
                <Input
                  label="In-House Role / Domain"
                  name="roleTitle"
                  value={form.roleTitle}
                  onChange={handleChange}
                  placeholder="e.g., Full Stack Developer"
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
                <Textarea
                  label="Work / Project Description"
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Briefly describe your in-house project scope, course objectives, and deliverables..."
                  error={errors.description}
                  className="sm:col-span-2"
                  required
                />
              </>
            ) : (
              <>
                <SectionHeader
                  title="Placement & Academic Information"
                  subtitle="Your department counsellor, placement, and internship mode details."
                />
                <Input
                  label="Counsellor Name"
                  name="counsellorName"
                  value={form.counsellorName}
                  onChange={handleChange}
                  placeholder="e.g., Prof. Anita Patel"
                  error={errors.counsellorName}
                  required
                />
                <Input
                  label="Counsellor Email"
                  name="counsellorEmail"
                  type="email"
                  value={form.counsellorEmail}
                  onChange={handleChange}
                  placeholder="e.g., anita.patel@college.edu"
                  error={errors.counsellorEmail}
                  required
                />
                <Select
                  label="Placement Status"
                  name="placementStatus"
                  value={form.placementStatus}
                  onChange={handleChange}
                  error={errors.placementStatus}
                  options={PLACEMENT_STATUS_OPTIONS.map((opt) => ({ value: opt, label: opt }))}
                  required
                />
                <Select
                  label="8th Semester Internship Status"
                  name="eighthSemInternshipStatus"
                  value={form.eighthSemInternshipStatus}
                  onChange={handleChange}
                  error={errors.eighthSemInternshipStatus}
                  options={EIGHTH_SEM_STATUS_OPTIONS.map((opt) => ({ value: opt, label: opt }))}
                  required
                />
                <Select
                  label="Internship Mode"
                  name="internshipMode"
                  value={form.internshipMode}
                  onChange={handleChange}
                  error={errors.internshipMode}
                  options={INTERNSHIP_MODE_OPTIONS}
                  required
                />

                <SectionHeader
                  title="Internship & Technical Information"
                  subtitle="Role, project domain, tools, and timeline."
                />
                <Input
                  label="Internship Role / Domain"
                  name="roleTitle"
                  value={form.roleTitle}
                  onChange={handleChange}
                  placeholder="e.g., Full Stack Developer Intern"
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
                  label="Project Major Category / Technical Domain"
                  name="projectCategory"
                  value={form.projectCategory}
                  onChange={handleChange}
                  error={errors.projectCategory}
                  options={PROJECT_CATEGORY_OPTIONS.map((opt) => ({ value: opt, label: opt }))}
                  required
                />
                <Input
                  label="Tools & Technologies Used"
                  name="technologyStack"
                  value={form.technologyStack}
                  onChange={handleChange}
                  placeholder="e.g., React, Laravel, MySQL, Docker"
                  error={errors.technologyStack}
                  required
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
                <Textarea
                  label="Work / Project Description"
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Briefly describe your responsibilities, project modules, and technologies..."
                  error={errors.description}
                  className="sm:col-span-2"
                  required
                />

                <SectionHeader
                  title="Company Information"
                  subtitle="Official company details and complete office address."
                />
                <Input
                  label="Company Name"
                  name="companyName"
                  value={form.companyName}
                  placeholder="Paste official company name (Ctrl+V or Right-click → Paste)"
                  helperText="Copy-paste only (manual typing & autofill disabled)."
                  error={errors.companyName}
                  autoComplete="new-password"
                  spellCheck={false}
                  required
                  {...makePasteOnlyHandlers('companyName')}
                />
                <Input
                  label="Company Location"
                  name="location"
                  value={form.location}
                  placeholder="Paste company location (e.g., Pune, MH)"
                  helperText="Copy-paste only (manual typing disabled)."
                  error={errors.location}
                  autoComplete="new-password"
                  spellCheck={false}
                  required
                  {...makePasteOnlyHandlers('location')}
                />
                <Input
                  label="Company Website URL"
                  name="companyWebsite"
                  type="url"
                  value={form.companyWebsite}
                  placeholder="Paste https://www.company.com"
                  helperText="Copy-paste only (manual typing disabled)."
                  error={errors.companyWebsite}
                  autoComplete="new-password"
                  spellCheck={false}
                  required
                  {...makePasteOnlyHandlers('companyWebsite')}
                />
                <Input
                  label="Company LinkedIn URL"
                  name="companyLinkedin"
                  type="url"
                  value={form.companyLinkedin}
                  placeholder="Paste https://www.linkedin.com/company/company-name"
                  helperText="Copy-paste only (manual typing disabled)."
                  error={errors.companyLinkedin}
                  autoComplete="new-password"
                  spellCheck={false}
                  required
                  {...makePasteOnlyHandlers('companyLinkedin')}
                />
                <Textarea
                  label="Company Address"
                  name="companyAddress"
                  value={form.companyAddress}
                  onChange={handleChange}
                  placeholder="Enter complete company office address (building, street, city, state, pin code)..."
                  error={errors.companyAddress}
                  className="sm:col-span-2"
                  rows={2}
                  required
                />

                <SectionHeader
                  title="Industry Guide Information"
                  subtitle="External mentor / supervisor assigned by the company."
                />
                <Input
                  label="Industry Guide Name"
                  name="industryGuideName"
                  value={form.industryGuideName}
                  onChange={handleChange}
                  placeholder="e.g., Rajesh Sharma"
                  error={errors.industryGuideName}
                  required
                />
                <Input
                  label="Industry Guide Designation"
                  name="industryGuideDesignation"
                  value={form.industryGuideDesignation}
                  onChange={handleChange}
                  placeholder="e.g., Senior Software Engineer"
                  optional
                />
                <Input
                  label="Industry Guide Mobile Number"
                  name="industryGuideMobile"
                  type="tel"
                  value={form.industryGuideMobile}
                  onChange={handleChange}
                  placeholder="e.g., +91 98765 43210"
                  optional
                />
                <Input
                  label="Industry Guide Email"
                  name="industryGuideEmail"
                  type="email"
                  value={form.industryGuideEmail}
                  onChange={handleChange}
                  placeholder="e.g., rajesh.sharma@company.com"
                  error={errors.industryGuideEmail}
                  optional
                />

                <SectionHeader
                  title="HR Information"
                  subtitle="Company HR contact details for verification."
                />
                <Input
                  label="HR Name"
                  name="hrName"
                  value={form.hrName}
                  onChange={handleChange}
                  placeholder="e.g., Priya Nair"
                  error={errors.hrName}
                  required
                />
                <Input
                  label="HR Contact Number"
                  name="hrContact"
                  type="tel"
                  value={form.hrContact}
                  onChange={handleChange}
                  placeholder="e.g., +91 98765 12345"
                  optional
                />
                <Input
                  label="HR Email"
                  name="hrEmail"
                  type="email"
                  value={form.hrEmail}
                  onChange={handleChange}
                  placeholder="e.g., hr@company.com"
                  error={errors.hrEmail}
                  optional
                />

                <SectionHeader
                  title="Stipend Information"
                  subtitle="Compensation and stipend details."
                />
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
                <Select
                  label="Stipend Based?"
                  name="isStipendBased"
                  value={form.isStipendBased}
                  onChange={handleChange}
                  options={[
                    { value: 'yes', label: 'Yes' },
                    { value: 'no', label: 'No' },
                  ]}
                  required
                />
                {form.isStipendBased === 'yes' && (
                  <Input
                    label="Stipend Amount"
                    name="stipend"
                    value={form.stipend}
                    onChange={handleChange}
                    placeholder="e.g., ₹20,000 / month"
                    error={errors.stipend}
                    required
                  />
                )}

                <SectionHeader
                  title="Document Upload"
                  subtitle="Upload your official offer or placement letter in PDF format."
                />
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    {isPlaced ? 'Placement / Offer Letter (PDF)' : 'Internship Offer Letter (PDF)'}{' '}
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

            <div className="sm:col-span-2 flex justify-end pt-2">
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
