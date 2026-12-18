import React, { useEffect, useState } from 'react';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import { Button, Input, Select, Textarea } from '../../components/FormFields';
import { useAuth } from '../../AuthContext';
import { api } from '../../api';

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
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [errors, setErrors] = useState({});

  const [form, setForm] = useState({
    companyName: '',
    companyWebsite: '',
    companyLinkedin: '',
    location: '',
    roleTitle: '',
    duration: '16 Weeks',
    startDate: '',
    endDate: '',
    stipend: '',
    offerLetterRef: '',
    description: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.getStudentDashboard(user.id);
      setRequests(res.requests || []);
    } catch (err) {
      setSubmitError(err.message || 'Failed to load submitted requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user.id]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validateForm = () => {
    const nextErrors = {};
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

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    setSuccessMsg('');
    setSubmitError('');
    try {
      await api.submitInternshipRequest(user, {
        ...form,
        companyWebsite: form.companyWebsite.trim(),
        companyLinkedin: form.companyLinkedin.trim(),
      });
      setSuccessMsg('Internship request submitted for Admin verification.');
      setForm({
        companyName: '',
        companyWebsite: '',
        companyLinkedin: '',
        location: '',
        roleTitle: '',
        duration: '16 Weeks',
        startDate: '',
        endDate: '',
        stipend: '',
        offerLetterRef: '',
        description: '',
      });
      setErrors({});
      await loadData();
    } catch (err) {
      setSubmitError(err.message || 'Failed to submit internship request.');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { key: 'companyName', label: 'Company' },
    { key: 'roleTitle', label: 'Role' },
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
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Submit New Internship Request
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Provide your internship offer details for verification by the Training & Placement Cell.
          </p>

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

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Company Name"
              name="companyName"
              value={form.companyName}
              onChange={handleChange}
              placeholder="e.g., Infosys Ltd."
              required
            />
            <Input
              label="Company Location"
              name="location"
              value={form.location}
              onChange={handleChange}
              placeholder="e.g., Pune, MH"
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
            <Input
              label="Internship Role / Domain"
              name="roleTitle"
              value={form.roleTitle}
              onChange={handleChange}
              placeholder="e.g., Full Stack Developer Intern"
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
            />
            <Input
              label="Start Date"
              name="startDate"
              type="date"
              value={form.startDate}
              onChange={handleChange}
              required
            />
            <Input
              label="End Date"
              name="endDate"
              type="date"
              value={form.endDate}
              onChange={handleChange}
              required
            />
            <Input
              label="Stipend (if any)"
              name="stipend"
              value={form.stipend}
              onChange={handleChange}
              placeholder="e.g., ₹20,000 / month or Unpaid"
            />
            <Input
              label="Offer Letter Reference / File Name"
              name="offerLetterRef"
              value={form.offerLetterRef}
              onChange={handleChange}
              placeholder="e.g., OfferLetter_2026.pdf"
              required
            />
            <Textarea
              label="Work / Project Description"
              name="description"
              value={form.description}
              onChange={handleChange}
              placeholder="Briefly describe your responsibilities and technologies..."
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
