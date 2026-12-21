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

export const api = {
  // Auth
  async login(email, password = 'password123') {
    const data = await request('/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(data.token);
    return data.user;
  },

  async loginByRole(role) {
    const demoEmails = {
      student: 'aarav.sharma@college.edu',
      admin: 'admin@college.edu',
      guide: 'guide@college.edu',
      hod: 'hod@college.edu',
    };
    const email = demoEmails[role];
    if (!email) throw new Error('Role not found.');
    return this.login(email, 'password123');
  },

  async logout() {
    try {
      if (getAuthToken()) {
        await request('/logout', { method: 'POST' });
      }
    } catch {
      // Ignore logout network errors
    } finally {
      setAuthToken('');
    }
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

  async submitInternshipRequest(_student, payload) {
    const data = await request('/student/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.request;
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

  // Admin
  async getAdminOverview() {
    const [reqRes, projRes, compRes, studRes, guideRes, taskRes] = await Promise.all([
      request('/admin/requests'),
      request('/admin/projects'),
      request('/admin/companies'),
      request('/admin/students'),
      request('/admin/guides'),
      request('/admin/tasks'),
    ]);

    return {
      requests: reqRes.requests || [],
      projects: projRes.projects || [],
      companies: compRes.companies || [],
      students: studRes.students || [],
      guides: guideRes.guides || [],
      tasks: taskRes.tasks || [],
    };
  },

  async getRequestById(id) {
    const [reqRes, guideRes] = await Promise.all([
      request(`/admin/requests/${id}`),
      request('/admin/guides'),
    ]);
    return {
      request: reqRes.request,
      project: reqRes.project || null,
      guides: guideRes.guides || [],
    };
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

  async getGuideAttendances(filters = {}) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== 'all') params.set(k, String(v));
    });
    const qs = params.toString();
    return request(`/guide/attendances${qs ? `?${qs}` : ''}`);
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
    a.download = format === 'xlsx' ? 'internship_analytics_report.xlsx' : 'internship_analytics_report.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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
