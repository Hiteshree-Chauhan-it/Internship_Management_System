import React, { useEffect, useState } from 'react';
import { Plus, UserPlus } from 'lucide-react';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { Button, Input, Select } from '../../components/FormFields';
import { api } from '../../api';

export default function AdminProjects() {
  const [projects, setProjects] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [guides, setGuides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [companyModal, setCompanyModal] = useState(false);
  const [companyForm, setCompanyForm] = useState({
    name: '',
    location: '',
    industry: '',
    hrContact: '',
  });

  const [assignModal, setAssignModal] = useState(null);
  const [selectedGuide, setSelectedGuide] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminOverview();
      setProjects(res.projects || []);
      setCompanies(res.companies || []);
      setGuides(res.guides || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load projects and companies.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddCompany = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await api.addCompany(companyForm);
      setCompanyForm({ name: '', location: '', industry: '', hrContact: '' });
      setCompanyModal(false);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to add company.');
    }
  };

  const handleReassignGuide = async (e) => {
    e.preventDefault();
    if (!assignModal) return;
    setErrorMsg('');
    try {
      await api.reassignProjectGuide(assignModal.id, selectedGuide);
      setAssignModal(null);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to reassign guide.');
    }
  };

  const handleCompleteProject = async (project) => {
    setErrorMsg('');
    try {
      await api.completeProject(project.id);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Cannot complete project yet.');
    }
  };

  const filteredProjects = projects.filter((p) => {
    const q = search.toLowerCase();
    return (
      !q ||
      p.id.toLowerCase().includes(q) ||
      p.studentName.toLowerCase().includes(q) ||
      p.companyName.toLowerCase().includes(q) ||
      p.guideName.toLowerCase().includes(q)
    );
  });

  const projectColumns = [
    {
      key: 'id',
      label: 'Project ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-indigo-700">{row.id}</span>
      ),
    },
    { key: 'title', label: 'Project Title' },
    { key: 'companyName', label: 'Company' },
    {
      key: 'studentName',
      label: 'Student',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.studentName}</p>
          <p className="text-xs text-slate-500">{row.rollNo}</p>
        </div>
      ),
    },
    { key: 'guideName', label: 'Assigned Guide' },
    {
      key: 'workMode',
      label: 'Work Mode',
      render: (row) =>
        row.workMode ? <StatusBadge status={row.workMode} /> : <span className="text-slate-400">—</span>,
    },
    {
      key: 'weeks',
      label: 'Weeks',
      render: (row) => (
        <span
          className={`text-xs font-semibold ${
            row.isEligibleForCompletion ? 'text-emerald-700' : 'text-amber-700'
          }`}
        >
          {row.completedWeeksCount ?? 0} / {row.minRequiredWeeks ?? 5}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      label: 'Action',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setAssignModal(row);
              setSelectedGuide(String(row.guideId));
            }}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Guide</span>
          </Button>
          {row.status !== 'completed' && (
            <Button
              variant="success"
              size="sm"
              disabled={!row.isEligibleForCompletion}
              title={
                row.isEligibleForCompletion
                  ? 'Grant final clearance & mark completed'
                  : `Minimum ${row.minRequiredWeeks ?? 5} distinct weeks required`
              }
              onClick={() => handleCompleteProject(row)}
            >
              Clearance
            </Button>
          )}
        </div>
      ),
    },
  ];

  const companyColumns = [
    { key: 'name', label: 'Company Name' },
    { key: 'location', label: 'Location' },
    { key: 'industry', label: 'Industry' },
    { key: 'hrContact', label: 'HR Contact' },
  ];

  return (
    <Layout title="Company & Project Management">
      <div className="space-y-8">
        {errorMsg && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}
        {/* Projects & Guide Allocation */}
        <div>
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            Allocated Projects & Guides
          </h2>
          <DataTable
            columns={projectColumns}
            data={filteredProjects}
            loading={loading}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search by Project ID, student, company, or guide..."
            emptyMessage="No projects allocated yet."
          />
        </div>

        {/* Registered Companies */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Partner Companies
            </h2>
            <Button size="sm" onClick={() => setCompanyModal(true)}>
              <Plus className="w-4 h-4" />
              <span>Add Company</span>
            </Button>
          </div>
          <DataTable
            columns={companyColumns}
            data={companies}
            loading={loading}
            emptyMessage="No companies registered."
          />
        </div>
      </div>

      {/* Add Company Modal */}
      <Modal
        isOpen={companyModal}
        onClose={() => setCompanyModal(false)}
        title="Add Partner Company"
      >
        <form onSubmit={handleAddCompany} className="space-y-4">
          <Input
            label="Company Name"
            value={companyForm.name}
            onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
            required
          />
          <Input
            label="Location"
            value={companyForm.location}
            onChange={(e) => setCompanyForm({ ...companyForm, location: e.target.value })}
            required
          />
          <Input
            label="Industry"
            value={companyForm.industry}
            onChange={(e) => setCompanyForm({ ...companyForm, industry: e.target.value })}
            required
          />
          <Input
            label="HR Contact Email"
            type="email"
            value={companyForm.hrContact}
            onChange={(e) => setCompanyForm({ ...companyForm, hrContact: e.target.value })}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCompanyModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Company</Button>
          </div>
        </form>
      </Modal>

      {/* Reassign Guide Modal */}
      <Modal
        isOpen={Boolean(assignModal)}
        onClose={() => setAssignModal(null)}
        title={`Change Guide — ${assignModal?.id || ''}`}
      >
        <form onSubmit={handleReassignGuide} className="space-y-4">
          <p className="text-sm text-slate-600">
            Student: <span className="font-medium text-slate-900">{assignModal?.studentName}</span>
          </p>
          <Select
            label="Select Faculty Guide"
            value={selectedGuide}
            onChange={(e) => setSelectedGuide(e.target.value)}
            options={guides.map((g) => ({
              value: String(g.id),
              label: `${g.name} (${g.department})`,
            }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAssignModal(null)}>
              Cancel
            </Button>
            <Button type="submit">Update Guide</Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
