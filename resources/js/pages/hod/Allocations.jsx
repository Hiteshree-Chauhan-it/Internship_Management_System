import React, { useEffect, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  X,
  Download,
  FileSpreadsheet,
  FileText,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Eye,
  ExternalLink,
} from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { Button, Input, Select } from '../../components/FormFields';
import { api } from '../../api';

const DEFAULT_FILTERS = {
  search: '',
  student_id: '',
  student_name: '',
  email: '',
  batch: 'all',
  semester: 'all',
  division: 'all',
  placement_status: 'all',
  company_name: '',
  company_location: 'all',
  company_ids: [],
  project_id: '',
  project_name: '',
  project_status: 'all',
  technologies: [],
  tech_match: 'any',
  guide_id: 'all',
  guide_allocated: 'all',
  work_mode: 'all',
  start_date: '',
  end_date: '',
  submission_status: 'all',
  attendance_type: 'all',
  has_website: false,
  has_linkedin: false,
};

export default function HodAllocations() {
  const [options, setOptions] = useState({
    companies: [],
    guides: [],
    technologies: [],
    projects: [],
    batches: [],
    semesters: [],
    divisions: [],
    locations: [],
  });

  const [draft, setDraft] = useState(DEFAULT_FILTERS);
  const [applied, setApplied] = useState(DEFAULT_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [techSearch, setTechSearch] = useState('');
  const [companySearch, setCompanySearch] = useState('');

  const [students, setStudents] = useState([]);
  const [meta, setMeta] = useState({ total: 0, perPage: 15, currentPage: 1, lastPage: 1 });
  const [sortBy, setSortBy] = useState('roll_no');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [detailModal, setDetailModal] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    api
      .getHodFilterOptions()
      .then((opt) => setOptions(opt))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');

    api
      .getHodStudents({
        ...applied,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        per_page: perPage,
      })
      .then((res) => {
        if (cancelled) return;
        setStudents(res.data || []);
        setMeta(res.meta || { total: 0, perPage, currentPage: 1, lastPage: 1 });
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err.message || 'Failed to fetch student allocation records.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [applied, sortBy, sortDir, page, perPage]);

  const handleApplyFilters = (e) => {
    if (e) e.preventDefault();
    setApplied({ ...draft });
    setPage(1);
  };

  const handleResetFilters = () => {
    setDraft(DEFAULT_FILTERS);
    setApplied(DEFAULT_FILTERS);
    setTechSearch('');
    setCompanySearch('');
    setPage(1);
  };

  const toggleArrayFilter = (field, value) => {
    setDraft((prev) => {
      const current = prev[field] || [];
      const exists = current.includes(value);
      return {
        ...prev,
        [field]: exists ? current.filter((v) => v !== value) : [...current, value],
      };
    });
  };

  const removeChip = (key, value = null) => {
    const updater = (prev) => {
      if (Array.isArray(prev[key]) && value !== null) {
        return { ...prev, [key]: prev[key].filter((v) => v !== value) };
      }
      return { ...prev, [key]: DEFAULT_FILTERS[key] };
    };
    setDraft(updater);
    setApplied(updater);
    setPage(1);
  };

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortDir('asc');
    }
    setPage(1);
  };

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

  const handleExport = async (format) => {
    setErrorMsg('');
    try {
      await api.exportHodFiltered({ ...applied, sort_by: sortBy, sort_dir: sortDir }, format);
    } catch (err) {
      setErrorMsg(err.message || `Failed to export ${format.toUpperCase()}.`);
    }
  };

  const chips = [];
  if (applied.search) chips.push({ key: 'search', label: `Search: ${applied.search}` });
  if (applied.student_id) chips.push({ key: 'student_id', label: `ID: ${applied.student_id}` });
  if (applied.student_name) chips.push({ key: 'student_name', label: `Name: ${applied.student_name}` });
  if (applied.email) chips.push({ key: 'email', label: `Email: ${applied.email}` });
  if (applied.batch !== 'all') chips.push({ key: 'batch', label: `Batch: ${applied.batch}` });
  if (applied.semester !== 'all') chips.push({ key: 'semester', label: `Sem: ${applied.semester}` });
  if (applied.division !== 'all') chips.push({ key: 'division', label: `Div: ${applied.division}` });
  if (applied.placement_status !== 'all') chips.push({ key: 'placement_status', label: `Status: ${applied.placement_status}` });
  if (applied.company_name) chips.push({ key: 'company_name', label: `Company: ${applied.company_name}` });
  if (applied.company_location !== 'all') chips.push({ key: 'company_location', label: `Location: ${applied.company_location}` });
  applied.company_ids.forEach((cid) => {
    const comp = options.companies.find((c) => String(c.id) === String(cid));
    chips.push({ key: 'company_ids', value: cid, label: `Company: ${comp?.name || cid}` });
  });
  if (applied.project_id) chips.push({ key: 'project_id', label: `Project ID: ${applied.project_id}` });
  if (applied.project_name) chips.push({ key: 'project_name', label: `Project: ${applied.project_name}` });
  if (applied.project_status !== 'all') chips.push({ key: 'project_status', label: `Proj Status: ${applied.project_status}` });
  applied.technologies.forEach((tech) => {
    chips.push({ key: 'technologies', value: tech, label: `Tech: ${tech}` });
  });
  if (applied.guide_id !== 'all') {
    const g = options.guides.find((x) => String(x.id) === String(applied.guide_id));
    chips.push({ key: 'guide_id', label: `Guide: ${g?.name || applied.guide_id}` });
  }
  if (applied.guide_allocated !== 'all') chips.push({ key: 'guide_allocated', label: `Guide: ${applied.guide_allocated}` });
  if (applied.work_mode !== 'all') chips.push({ key: 'work_mode', label: `Mode: ${applied.work_mode}` });
  if (applied.start_date) chips.push({ key: 'start_date', label: `From: ${applied.start_date}` });
  if (applied.end_date) chips.push({ key: 'end_date', label: `To: ${applied.end_date}` });
  if (applied.submission_status !== 'all') chips.push({ key: 'submission_status', label: `Sub: ${applied.submission_status}` });
  if (applied.attendance_type !== 'all') chips.push({ key: 'attendance_type', label: `Att: ${applied.attendance_type}` });
  if (applied.has_website) chips.push({ key: 'has_website', label: 'Has Website' });
  if (applied.has_linkedin) chips.push({ key: 'has_linkedin', label: 'Has LinkedIn' });

  const visibleCompanies = options.companies.filter(
    (c) => !companySearch || c.name.toLowerCase().includes(companySearch.toLowerCase())
  );
  const visibleTechnologies = options.technologies.filter(
    (t) => !techSearch || t.name.toLowerCase().includes(techSearch.toLowerCase())
  );

  return (
    <Layout title="Allocation Reports — Information Technology">
      <div className="space-y-4">
        {errorMsg && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Compact Collapsible Filter Panel */}
        <form onSubmit={handleApplyFilters} className="bg-white rounded-lg border border-slate-200 shadow-xs">
          <div className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={draft.search}
                onChange={(e) => setDraft({ ...draft, search: e.target.value })}
                placeholder="Search by Student ID, Name, Email, Company, Project ID or Project Name..."
                className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setFiltersOpen((o) => !o)}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{filtersOpen ? 'Hide Filters' : 'Filters'}</span>
                {filtersOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={handleResetFilters}>
                Reset
              </Button>
              <Button type="submit" size="sm">
                Apply Filters
              </Button>
            </div>
          </div>

          {filtersOpen && (
            <div className="p-4 bg-slate-50/60 border-t border-slate-200 space-y-4">
              {/* Group 1: Student Information */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  1. Student Information
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  <Input
                    label="Student ID"
                    value={draft.student_id}
                    onChange={(e) => setDraft({ ...draft, student_id: e.target.value })}
                    placeholder="e.g. IT2023"
                  />
                  <Input
                    label="Student Name"
                    value={draft.student_name}
                    onChange={(e) => setDraft({ ...draft, student_name: e.target.value })}
                    placeholder="Name..."
                  />
                  <Input
                    label="Email"
                    value={draft.email}
                    onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                    placeholder="@college.edu"
                  />
                  <Select
                    label="Batch"
                    value={draft.batch}
                    onChange={(e) => setDraft({ ...draft, batch: e.target.value })}
                    options={[
                      { value: 'all', label: 'All Batches' },
                      ...options.batches.map((b) => ({ value: b, label: b })),
                    ]}
                  />
                  <Select
                    label="Semester"
                    value={draft.semester}
                    onChange={(e) => setDraft({ ...draft, semester: e.target.value })}
                    options={[
                      { value: 'all', label: 'All Semesters' },
                      ...options.semesters.map((s) => ({ value: s, label: s })),
                    ]}
                  />
                  <Select
                    label="Division"
                    value={draft.division}
                    onChange={(e) => setDraft({ ...draft, division: e.target.value })}
                    options={[
                      { value: 'all', label: 'All Divisions' },
                      ...options.divisions.map((d) => ({ value: d, label: `Div ${d}` })),
                    ]}
                  />
                </div>
              </div>

              {/* Group 2: Placement Information */}
              <div className="pt-3 border-t border-slate-200">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  2. Placement & Company Information
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-2.5">
                  <Select
                    label="Placement / Application Status"
                    value={draft.placement_status}
                    onChange={(e) => setDraft({ ...draft, placement_status: e.target.value })}
                    options={[
                      { value: 'all', label: 'All Statuses' },
                      { value: 'placed', label: 'Placed' },
                      { value: 'not_placed', label: 'Not Placed' },
                      { value: 'approved', label: 'Internship Approved' },
                      { value: 'pending', label: 'Pending Verification' },
                      { value: 'rejected', label: 'Internship Rejected' },
                      { value: 'working', label: 'Currently Working' },
                      { value: 'completed', label: 'Internship Completed' },
                    ]}
                  />
                  <Input
                    label="Company Name"
                    value={draft.company_name}
                    onChange={(e) => setDraft({ ...draft, company_name: e.target.value })}
                    placeholder="Search company..."
                  />
                  <Select
                    label="Company Location"
                    value={draft.company_location}
                    onChange={(e) => setDraft({ ...draft, company_location: e.target.value })}
                    options={[
                      { value: 'all', label: 'All Locations' },
                      ...options.locations.map((loc) => ({ value: loc, label: loc })),
                    ]}
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-medium text-slate-700">
                      Multiple Company Selection
                    </span>
                    <input
                      type="text"
                      value={companySearch}
                      onChange={(e) => setCompanySearch(e.target.value)}
                      placeholder="Filter companies..."
                      className="px-2 py-0.5 text-xs rounded border border-slate-300 bg-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto p-2 bg-white rounded-lg border border-slate-200">
                    {visibleCompanies.map((c) => {
                      const active = draft.company_ids.includes(String(c.id));
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleArrayFilter('company_ids', String(c.id))}
                          className={`px-2 py-0.5 rounded text-xs font-medium border cursor-pointer ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {c.name} ({c.studentCount})
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Group 3 & 4: Project + Guide Information */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
                <div className="space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    3. Project & Technology Stack
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      label="Project ID"
                      value={draft.project_id}
                      onChange={(e) => setDraft({ ...draft, project_id: e.target.value })}
                      placeholder="PRJ-2026..."
                    />
                    <Input
                      label="Project Name"
                      value={draft.project_name}
                      onChange={(e) => setDraft({ ...draft, project_name: e.target.value })}
                      placeholder="Title..."
                    />
                    <Select
                      label="Status"
                      value={draft.project_status}
                      onChange={(e) => setDraft({ ...draft, project_status: e.target.value })}
                      options={[
                        { value: 'all', label: 'All' },
                        { value: 'active', label: 'Active' },
                        { value: 'completed', label: 'Completed' },
                      ]}
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-medium text-slate-700">Technology Stack</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={techSearch}
                          onChange={(e) => setTechSearch(e.target.value)}
                          placeholder="Search tech..."
                          className="px-2 py-0.5 text-xs rounded border border-slate-300 bg-white focus:outline-none focus:border-indigo-500"
                        />
                        <select
                          value={draft.tech_match}
                          onChange={(e) => setDraft({ ...draft, tech_match: e.target.value })}
                          className="px-2 py-0.5 text-xs rounded border border-slate-300 bg-white"
                        >
                          <option value="any">Match ANY</option>
                          <option value="all">Match ALL</option>
                        </select>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto p-2 bg-white rounded-lg border border-slate-200">
                      {visibleTechnologies.map((t) => {
                        const active = draft.technologies.includes(t.name);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => toggleArrayFilter('technologies', t.name)}
                            className={`px-2 py-0.5 rounded text-xs font-medium border cursor-pointer ${
                              active
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {t.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Group 4 & 5 & 6 */}
                <div className="space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    4. Internal Guide, Internship & Links
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <Select
                      label="Internal Guide"
                      value={draft.guide_id}
                      onChange={(e) => setDraft({ ...draft, guide_id: e.target.value })}
                      options={[
                        { value: 'all', label: 'All Guides' },
                        ...options.guides.map((g) => ({
                          value: String(g.id),
                          label: `${g.name} (${g.allocatedCount}/${g.maxProjects})`,
                        })),
                      ]}
                    />
                    <Select
                      label="Guide Allocation"
                      value={draft.guide_allocated}
                      onChange={(e) => setDraft({ ...draft, guide_allocated: e.target.value })}
                      options={[
                        { value: 'all', label: 'All' },
                        { value: 'allocated', label: 'Allocated' },
                        { value: 'unallocated', label: 'Unallocated' },
                      ]}
                    />
                    <Select
                      label="Work Mode"
                      value={draft.work_mode}
                      onChange={(e) => setDraft({ ...draft, work_mode: e.target.value })}
                      options={[
                        { value: 'all', label: 'All Modes' },
                        { value: 'online', label: 'Online' },
                        { value: 'offline', label: 'Offline' },
                        { value: 'hybrid', label: 'Hybrid' },
                      ]}
                    />
                    <Input
                      label="Start Date (From)"
                      type="date"
                      value={draft.start_date}
                      onChange={(e) => setDraft({ ...draft, start_date: e.target.value })}
                    />
                    <Input
                      label="End Date (To)"
                      type="date"
                      value={draft.end_date}
                      onChange={(e) => setDraft({ ...draft, end_date: e.target.value })}
                    />
                    <Select
                      label="Submission Status"
                      value={draft.submission_status}
                      onChange={(e) => setDraft({ ...draft, submission_status: e.target.value })}
                      options={[
                        { value: 'all', label: 'All' },
                        { value: 'submitted', label: 'Submitted' },
                        { value: 'evaluated', label: 'Reviewed' },
                        { value: 'revision_required', label: 'Revision Required' },
                        { value: 'none', label: 'None' },
                      ]}
                    />
                    <Select
                      label="Assessment Attendance"
                      value={draft.attendance_type}
                      onChange={(e) => setDraft({ ...draft, attendance_type: e.target.value })}
                      options={[
                        { value: 'all', label: 'All' },
                        { value: 'online', label: 'Online' },
                        { value: 'offline', label: 'Offline' },
                        { value: 'absent', label: 'Absent' },
                      ]}
                    />
                    <div className="col-span-2 flex flex-wrap items-end gap-4 pb-1.5 text-xs text-slate-700">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.has_website}
                          onChange={(e) => setDraft({ ...draft, has_website: e.target.checked })}
                          className="rounded border-slate-300 text-indigo-600"
                        />
                        <span>Has Website URL</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.has_linkedin}
                          onChange={(e) => setDraft({ ...draft, has_linkedin: e.target.checked })}
                          className="rounded border-slate-300 text-indigo-600"
                        />
                        <span>Has LinkedIn URL</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {chips.length > 0 && (
            <div className="px-4 py-2.5 border-t border-slate-200 flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-slate-500">Active:</span>
              {chips.map((chip, idx) => (
                <span
                  key={`${chip.key}-${chip.value || idx}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200"
                >
                  <span>{chip.label}</span>
                  <button
                    type="button"
                    onClick={() => removeChip(chip.key, chip.value ?? null)}
                    className="hover:text-indigo-950 cursor-pointer"
                    aria-label="Remove filter"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </form>

        {/* Clean Student Records Table (No Department Column) */}
        <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-slate-600">
              Showing <strong className="text-slate-900">{students.length}</strong> of{' '}
              <strong className="text-slate-900">{meta.total}</strong> matching student(s)
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={String(perPage)}
                onChange={(e) => {
                  setPerPage(Number(e.target.value));
                  setPage(1);
                }}
                options={[
                  { value: '15', label: '15 / page' },
                  { value: '25', label: '25 / page' },
                  { value: '50', label: '50 / page' },
                  { value: '100', label: '100 / page' },
                ]}
              />
              <Button variant="secondary" size="sm" onClick={() => handleExport('csv')}>
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={() => handleExport('xlsx')}>
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Excel</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={() => handleExport('pdf')}>
                <FileText className="w-3.5 h-3.5 text-rose-600" />
                <span>PDF</span>
              </Button>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              <div className="inline-block w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mb-2" />
              <p>Loading records...</p>
            </div>
          ) : students.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No student records match the selected filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th
                      onClick={() => handleSort('roll_no')}
                      className="px-3.5 py-2.5 whitespace-nowrap cursor-pointer hover:text-slate-800"
                    >
                      <span className="inline-flex items-center gap-1">
                        Student ID <ArrowUpDown className="w-3 h-3" />
                      </span>
                    </th>
                    <th
                      onClick={() => handleSort('name')}
                      className="px-3.5 py-2.5 whitespace-nowrap cursor-pointer hover:text-slate-800"
                    >
                      <span className="inline-flex items-center gap-1">
                        Student Name <ArrowUpDown className="w-3 h-3" />
                      </span>
                    </th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Email</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Company</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Placement</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Project ID</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Project Name</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Tech Stack</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Internal Guide</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Mode</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Dates</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {students.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-3.5 py-2.5 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                        {row.rollNo}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <p className="font-medium text-slate-900">{row.studentName}</p>
                        <p className="text-[11px] text-slate-500">
                          Batch {row.batch} • Div {row.division}
                        </p>
                      </td>
                      <td className="px-3.5 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                        {row.email}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        {row.companyName ? (
                          <div>
                            <p className="font-medium text-slate-900">{row.companyName}</p>
                            <p className="text-[11px] text-slate-500">{row.companyLocation}</p>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <StatusBadge status={row.placementStatus === 'placed' ? 'approved' : 'unallocated'} />
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-xs text-indigo-700 whitespace-nowrap">
                        {row.projectId || <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-3.5 py-2.5 max-w-[180px]">
                        <span
                          className="block truncate text-slate-800 font-medium"
                          title={row.projectTitle || ''}
                        >
                          {row.projectTitle || '—'}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="flex flex-wrap gap-1 max-w-[160px]">
                          {row.technologies.length > 0 ? (
                            row.technologies.map((t) => (
                              <span
                                key={t}
                                className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium"
                              >
                                {t}
                              </span>
                            ))
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-700">
                        {row.guideName || <span className="text-slate-400">Unallocated</span>}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        {row.workMode ? <StatusBadge status={row.workMode} /> : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap text-xs text-slate-600">
                        {row.startDate ? `${row.startDate} → ${row.endDate}` : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <Button size="sm" variant="secondary" onClick={() => openStudentDetail(row.id)}>
                          <Eye className="w-3.5 h-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>
              Page <strong>{meta.currentPage}</strong> of <strong>{meta.lastPage}</strong> ({meta.total} total)
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={meta.currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Prev</span>
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={meta.currentPage >= meta.lastPage}
                onClick={() => setPage((p) => p + 1)}
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Student Detail Modal */}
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
          </div>
        )}
      </Modal>
    </Layout>
  );
}
