// API Client for the Laravel Sanctum Backend
// Uses VITE_API_BASE_URL (default: http://127.0.0.1:8000/api)

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api').replace(/\/$/, '');
const TOKEN_KEY = 'ims_auth_token';

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

async function request(path, options = {}) {
  const token = getAuthToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    Accept: 'application/json',
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && !options.skipAuthReset) {
    setAuthToken('');
    try {
      localStorage.removeItem('ims_current_user');
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new Event('ims:unauthorized'));
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    const firstValidationError = data?.errors
      ? Object.values(data.errors).flat()[0]
      : null;
    throw new Error(firstValidationError || data?.message || `Request failed (${response.status})`);
  }

  return data;
}

function uploadWithProgress(path, formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}${path}`);
    xhr.setRequestHeader('Accept', 'application/json');
    const token = getAuthToken();
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    if (xhr.upload && typeof onProgress === 'function') {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
    }

    xhr.onload = () => {
      let data = null;
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        data = null;
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        if (typeof onProgress === 'function') onProgress(100);
        resolve(data);
        return;
      }

      const firstValidationError = data?.errors
        ? Object.values(data.errors).flat()[0]
        : null;
      reject(new Error(firstValidationError || data?.message || `Request failed (${xhr.status})`));
    };

    xhr.onerror = () => reject(new Error('Network error while uploading file.'));
    xhr.send(formData);
  });
}

export const api = {
  // Auth & Profile Password Management
  async login(email, password) {
    const data = await request('/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuthReset: true,
    });
    setAuthToken(data.token);
    return data.user;
  },

  async logout() {
    try {
      if (getAuthToken()) {
        await request('/logout', { method: 'POST', skipAuthReset: true });
      }
    } catch {
      // Ignore logout network errors
    } finally {
      setAuthToken('');
    }
  },

  async changePassword({ currentPassword, newPassword, confirmPassword }) {
    return request('/profile/change-password', {
      method: 'POST',
      body: JSON.stringify({
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
      }),
    });
  },

  async forgotPassword(email) {
    return request('/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
      skipAuthReset: true,
    });
  },

  async resetPassword({ email, token, password, confirmPassword }) {
    return request('/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        email,
        token,
        password,
        password_confirmation: confirmPassword,
      }),
      skipAuthReset: true,
    });
  },

  // Notifications
  async getNotifications() {
    const data = await request('/notifications');
    return data.notifications || [];
  },

  async markNotificationRead(id) {
    await request(`/notifications/${id}/read`, { method: 'PUT' });
    return true;
  },

  async markAllNotificationsRead() {
    await request('/notifications/read-all', { method: 'PUT' });
    return true;
  },

  // Student
  async getStudentDashboard() {
    return request('/student/dashboard');
  },

  async searchCompanies(query = '') {
    const qs = query ? `?q=${encodeURIComponent(query)}` : '';
    const data = await request(`/student/companies${qs}`);
    return data.companies || [];
  },

  async submitInternshipRequest(_student, payload, onProgress) {
    if (payload.offerLetterFile) {
      const formData = new FormData();
      Object.entries(payload).forEach(([key, value]) => {
        if (key === 'offerLetterFile' || value === undefined || value === null || value === '') {
          return;
        }
        formData.append(key, String(value));
      });
      formData.append('offer_letter', payload.offerLetterFile);
      const data = await uploadWithProgress('/student/requests', formData, onProgress);
      return data.request;
    }

    const data = await request('/student/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.request;
  },

  async fetchOfferLetterBlobUrl(requestId, inline = false) {
    const token = getAuthToken();
    const res = await fetch(
      `${API_BASE}/requests/${requestId}/offer-letter${inline ? '?inline=1' : ''}`,
      {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      }
    );
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(data?.message || 'Could not load the offer letter PDF.');
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  async submitWeeklyReport(_student, payload) {
    const formData = new FormData();
    if (payload.taskId) formData.append('task_id', String(payload.taskId));
    formData.append('week_number', String(payload.weekNumber));
    if (payload.taskTitle) formData.append('task_title', payload.taskTitle);
    formData.append('hours_worked', String(payload.hoursWorked));
    formData.append('summary', payload.summary);
    if (payload.challenges) formData.append('challenges', payload.challenges);
    formData.append('work_mode', payload.workMode || 'online');
    if (payload.file) {
      formData.append('file', payload.file);
    }

    return request('/student/reports', {
      method: 'POST',
      body: formData,
    });
  },

  async updateSubmissionWorkMode(submissionId, workMode) {
    return request(`/student/reports/${submissionId}/work-mode`, {
      method: 'PUT',
      body: JSON.stringify({ work_mode: workMode }),
    });
  },

  async getStudentAttendances() {
    return request('/student/attendances');
  },

  async fetchSubmissionBlobUrl(submissionId, inline = false) {
    const token = getAuthToken();
    const res = await fetch(
      `${API_BASE}/submissions/${submissionId}/download${inline ? '?inline=1' : ''}`,
      {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      }
    );
    if (!res.ok) {
      throw new Error('Could not download the submission file.');
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  // Admin (single combined request for fast loading on shared hosting)
  async getAdminOverview() {
    return request('/admin/dashboard');
  },

  async getRequestById(id) {
    const res = await request(`/admin/requests/${id}`);
    return {
      request: res.request,
      project: res.project || null,
      guides: res.guides || [],
      suggestions: res.suggestions || { companies: [], projects: [] },
    };
  },

  async standardizeRequestCompany(requestId, payload) {
    return request(`/admin/requests/${requestId}/standardize-company`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async reviewRequest(id, status, adminRemarks) {
    const endpoint =
      status === 'approved'
        ? `/admin/requests/${id}/approve`
        : `/admin/requests/${id}/reject`;
    const data = await request(endpoint, {
      method: 'PUT',
      body: JSON.stringify({ admin_remarks: adminRemarks }),
    });
    return data.request;
  },

  async allocateGuideToRequest(requestId, guideId, projectTitle, sharedProjectId = null) {
    const body = { guide_id: Number(guideId), title: projectTitle };
    if (sharedProjectId) {
      body.shared_project_id = sharedProjectId;
    }
    const data = await request(`/admin/projects/${requestId}/allocate-guide`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return data.project?.id || data.project?.projectCode;
  },

  async addCompany(company) {
    const data = await request('/admin/companies', {
      method: 'POST',
      body: JSON.stringify(company),
    });
    return data.company;
  },

  async mergeCompany(duplicateCompanyId, canonicalCompanyId) {
    return request(`/admin/companies/${duplicateCompanyId}/merge`, {
      method: 'PUT',
      body: JSON.stringify({ canonical_company_id: Number(canonicalCompanyId) }),
    });
  },

  async reassignProjectGuide(projectId, guideId) {
    const data = await request(`/admin/projects/${projectId}/reassign-guide`, {
      method: 'PUT',
      body: JSON.stringify({ guide_id: Number(guideId) }),
    });
    return data.project;
  },

  async completeProject(projectId) {
    const data = await request(`/admin/projects/${projectId}/complete`, {
      method: 'PUT',
    });
    return data.project;
  },

  async addWeeklyTask(task) {
    if (task.projectId) {
      const data = await request(`/guide/projects/${task.projectId}/tasks`, {
        method: 'POST',
        body: JSON.stringify({
          week_number: Number(task.weekNumber),
          title: task.title,
          description: task.description,
          due_date: task.dueDate,
        }),
      });
      return data.task;
    }

    const data = await request('/admin/tasks', {
      method: 'POST',
      body: JSON.stringify({
        week_number: Number(task.weekNumber),
        title: task.title,
        description: task.description,
        due_date: task.dueDate,
      }),
    });
    return data.task;
  },

  async deleteWeeklyTask(taskId) {
    await request(`/admin/tasks/${taskId}`, { method: 'DELETE' });
    return true;
  },

  // Guide
  async getGuideProjects() {
    return request('/guide/projects');
  },

  async getGuideProjectDetail(projectId) {
    return request(`/guide/projects/${projectId}`);
  },

  async evaluateSubmission(submissionId, marksOrPayload, guideFeedback) {
    const payload =
      typeof marksOrPayload === 'object' && marksOrPayload !== null
        ? marksOrPayload
        : {
            marks: Number(marksOrPayload),
            total_marks: 100,
            assessment_type: 'online',
            feedback: guideFeedback,
          };

    const data = await request(`/guide/submissions/${submissionId}/evaluate`, {
      method: 'POST',
      body: JSON.stringify({
        marks: Number(payload.marks),
        total_marks: Number(payload.totalMarks ?? payload.total_marks ?? 100),
        assessment_type: payload.assessmentType ?? payload.assessment_type ?? 'online',
        assessment_date: payload.assessmentDate ?? payload.assessment_date,
        feedback: payload.feedback ?? guideFeedback,
      }),
    });
    return data.submission;
  },

  async getGuideWeeklyTasks(filters = {}) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== 'all') params.set(k, String(v));
    });
    const qs = params.toString();
    return request(`/guide/weekly-tasks${qs ? `?${qs}` : ''}`);
  },

  async getGuideAttendances(filters = {}) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== 'all') params.set(k, String(v));
    });
    const qs = params.toString();
    return request(`/guide/attendances${qs ? `?${qs}` : ''}`);
  },

  async recordGuideBulkAttendance(payload) {
    return request('/guide/attendances/bulk', {
      method: 'POST',
      body: JSON.stringify({
        project_id: payload.projectId,
        week_number: Number(payload.weekNumber),
        assessment_date: payload.assessmentDate,
        records: (payload.records || []).map((r) => ({
          student_project_id: Number(r.studentProjectId),
          attendance_type: r.attendanceType,
          remarks: r.remarks || '',
        })),
      }),
    });
  },

  async getCompanyPartners(search = '') {
    const qs = search ? `?search=${encodeURIComponent(search)}` : '';
    return request(`/company-partners${qs}`);
  },

  async downloadCompanyPartnersPdf(search = '') {
    const qs = search ? `?search=${encodeURIComponent(search)}` : '';
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/company-partners/export-pdf${qs}`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) {
      throw new Error('Could not download Company Partners PDF.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'company_partners_list.pdf';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  async recordGuideAttendance(payload) {
    const data = await request('/guide/attendances', {
      method: 'POST',
      body: JSON.stringify({
        student_project_id: Number(payload.studentProjectId),
        week_number: Number(payload.weekNumber),
        attendance_type: payload.attendanceType,
        assessment_date: payload.assessmentDate,
        remarks: payload.remarks,
      }),
    });
    return data.attendance;
  },

  async generateProjectAssignments(projectId, role = 'guide') {
    const prefix = role === 'admin' ? '/admin' : '/guide';
    return request(`${prefix}/projects/${projectId}/generate-assignments`, {
      method: 'POST',
    });
  },

  async requestRevision(submissionId, reason) {
    const data = await request(`/guide/submissions/${submissionId}/request-revision`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
    return data.submission;
  },

  // Super Admin / HOD
  async getHodOverview() {
    return request('/hod/dashboard');
  },

  async getHodFilterOptions() {
    return request('/hod/filter-options');
  },

  async getHodStudents(filters = {}) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, val]) => {
      if (Array.isArray(val)) {
        if (val.length > 0) params.set(key, val.join(','));
      } else if (val !== undefined && val !== null && val !== '' && val !== 'all' && val !== false) {
        params.set(key, String(val));
      }
    });
    const qs = params.toString();
    return request(`/hod/students${qs ? `?${qs}` : ''}`);
  },

  async getHodStudentDetail(studentId) {
    return request(`/hod/students/${studentId}`);
  },

  async exportHodFiltered(filters = {}, format = 'csv') {
    const params = new URLSearchParams({ format });
    Object.entries(filters).forEach(([key, val]) => {
      if (Array.isArray(val)) {
        if (val.length > 0) params.set(key, val.join(','));
      } else if (val !== undefined && val !== null && val !== '' && val !== 'all' && val !== false) {
        params.set(key, String(val));
      }
    });

    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/hod/students-export?${params.toString()}`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) {
      throw new Error('Could not export filtered records.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      format === 'xlsx'
        ? 'it_allocation_report.xlsx'
        : format === 'pdf'
          ? 'it_allocation_report.pdf'
          : 'it_allocation_report.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  async downloadStudentImportTemplate(format = 'csv') {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/hod/students-import/template?format=${format}`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) {
      throw new Error('Could not download sample template.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = format === 'xlsx' ? 'student_import_template.xlsx' : 'student_import_template.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  async previewStudentImport(file) {
    const formData = new FormData();
    formData.append('file', file);
    return request('/hod/students-import/preview', {
      method: 'POST',
      body: formData,
    });
  },

  async commitStudentImport(rows) {
    return request('/hod/students-import/commit', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    });
  },

  async downloadGuideImportTemplate(format = 'csv') {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/hod/guides-import/template?format=${format}`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) {
      throw new Error('Could not download sample template.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = format === 'xlsx' ? 'guide_import_template.xlsx' : 'guide_import_template.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  async previewGuideImport(file) {
    const formData = new FormData();
    formData.append('file', file);
    return request('/hod/guides-import/preview', {
      method: 'POST',
      body: formData,
    });
  },

  async commitGuideImport(rows) {
    return request('/hod/guides-import/commit', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    });
  },

  async exportHodAllocationsCsv(filters = {}) {
    const params = new URLSearchParams();
    if (filters.department && filters.department !== 'all') {
      params.set('department', filters.department);
    }
    if (filters.search) {
      params.set('search', filters.search);
    }
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/hod/allocations/export?${params.toString()}`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) {
      throw new Error('Could not export allocations.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'allocation_report.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
