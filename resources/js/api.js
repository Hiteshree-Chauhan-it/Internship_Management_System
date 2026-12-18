const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
const TOKEN_STORAGE_KEY = 'ims_auth_token';
const USER_STORAGE_KEY = 'ims_current_user';

const DEV_DEMO_CREDENTIALS = import.meta.env.DEV
    ? {
          student: { email: 'aarav.sharma@college.edu', password: 'password123' },
          admin: { email: 'admin@college.edu', password: 'password123' },
          guide: { email: 'guide@college.edu', password: 'password123' },
          hod: { email: 'hod@college.edu', password: 'password123' },
      }
    : {};

export function getStoredToken() {
    try {
        return localStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
        return null;
    }
}

export function setStoredAuth(token, user) {
    try {
        if (token) {
            localStorage.setItem(TOKEN_STORAGE_KEY, token);
        }
        if (user) {
            localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
        }
    } catch {
        // Ignore storage errors in restricted environments
    }
}

export function clearStoredAuth() {
    try {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
        // Ignore storage errors
    }
}

function extractErrorMessage(data, fallback = 'Request failed. Please try again.') {
    if (!data || typeof data !== 'object') return fallback;
    if (data.errors && typeof data.errors === 'object') {
        const firstField = Object.values(data.errors)[0];
        if (Array.isArray(firstField) && firstField.length > 0) {
            return firstField[0];
        }
    }
    return data.message || fallback;
}

async function apiRequest(path, options = {}) {
    const token = getStoredToken();
    const isFormData = options.body instanceof FormData;

    const headers = {
        Accept: 'application/json',
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
    };

    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers,
    });

    if (response.status === 401 && !options.skipAuthReset) {
        clearStoredAuth();
        window.dispatchEvent(new Event('ims:unauthorized'));
    }

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data = isJson ? await response.json().catch(() => null) : null;

    if (!response.ok) {
        throw new Error(extractErrorMessage(data, `Request failed (${response.status})`));
    }

    return data;
}

async function fetchAuthorizedBlob(path) {
    const token = getStoredToken();
    const response = await fetch(`${API_BASE_URL}${path}`, {
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
    });

    if (response.status === 401) {
        clearStoredAuth();
        window.dispatchEvent(new Event('ims:unauthorized'));
    }

    if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(extractErrorMessage(data, 'Unable to download file.'));
    }

    const blob = await response.blob();
    return {
        blob,
        contentType: response.headers.get('content-type') || blob.type,
    };
}

export const api = {
    // Auth
    async login(email, password) {
        const data = await apiRequest('/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
            skipAuthReset: true,
        });
        setStoredAuth(data.token, data.user);
        return data.user;
    },

    async loginByRole(role) {
        if (!import.meta.env.DEV) {
            throw new Error('Quick demo login is only available in local development.');
        }
        const creds = DEV_DEMO_CREDENTIALS[role];
        if (!creds) {
            throw new Error('Demo role not configured.');
        }
        return this.login(creds.email, creds.password);
    },

    async logout() {
        try {
            if (getStoredToken()) {
                await apiRequest('/logout', { method: 'POST', skipAuthReset: true });
            }
        } finally {
            clearStoredAuth();
        }
    },

    async getCurrentUser() {
        const data = await apiRequest('/user');
        if (data?.user) {
            setStoredAuth(getStoredToken(), data.user);
        }
        return data.user;
    },

    // Notifications
    async getNotifications() {
        const data = await apiRequest('/notifications');
        return data.notifications || [];
    },

    async markNotificationRead(id) {
        await apiRequest(`/notifications/${id}/read`, { method: 'PUT' });
        return true;
    },

    async markAllNotificationsRead() {
        await apiRequest('/notifications/read-all', { method: 'PUT' });
        return true;
    },

    // Student
    async getStudentDashboard() {
        return apiRequest('/student/dashboard');
    },

    async submitInternshipRequest(_student, payload) {
        const data = await apiRequest('/student/requests', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
        return data.request;
    },

    async submitWeeklyReport(_student, payload) {
        const formData = new FormData();
        if (payload.taskId !== undefined && payload.taskId !== null) {
            formData.append('taskId', String(payload.taskId));
        }
        formData.append('weekNumber', String(payload.weekNumber));
        if (payload.taskTitle) {
            formData.append('taskTitle', payload.taskTitle);
        }
        formData.append('hoursWorked', String(payload.hoursWorked));
        formData.append('summary', payload.summary || '');
        formData.append('challenges', payload.challenges || '');
        if (payload.file) {
            formData.append('file', payload.file);
        }

        const data = await apiRequest('/student/reports', {
            method: 'POST',
            body: formData,
        });
        return data.submission;
    },

    async downloadSubmission(submissionId, filename) {
        const { blob } = await fetchAuthorizedBlob(`/submissions/${submissionId}/download`);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename || `report-${submissionId}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    },

    async fetchSubmissionPreviewUrl(submissionId) {
        const { blob, contentType } = await fetchAuthorizedBlob(`/submissions/${submissionId}/download?inline=1`);
        return {
            url: URL.createObjectURL(blob),
            contentType,
        };
    },

    // Admin
    async getAdminOverview() {
        return apiRequest('/admin/dashboard');
    },

    async getRequestById(id) {
        return apiRequest(`/admin/requests/${id}`);
    },

    async reviewRequest(id, status, adminRemarks) {
        const action = status === 'approved' ? 'approve' : 'reject';
        const data = await apiRequest(`/admin/requests/${id}/${action}`, {
            method: 'PUT',
            body: JSON.stringify({ adminRemarks }),
        });
        return data.request;
    },

    async allocateGuideToRequest(requestId, guideId, projectTitle) {
        const data = await apiRequest(`/admin/projects/${requestId}/allocate-guide`, {
            method: 'POST',
            body: JSON.stringify({ guideId: Number(guideId), projectTitle }),
        });
        return data.projectId;
    },

    async addCompany(company) {
        const data = await apiRequest('/admin/companies', {
            method: 'POST',
            body: JSON.stringify(company),
        });
        return data.company;
    },

    async reassignProjectGuide(projectId, guideId, projectTitle) {
        await apiRequest(`/admin/projects/${encodeURIComponent(projectId)}/reassign-guide`, {
            method: 'PUT',
            body: JSON.stringify({
                guideId: Number(guideId),
                ...(projectTitle ? { projectTitle } : {}),
            }),
        });
        return true;
    },

    async addWeeklyTask(task) {
        let userRole = null;
        try {
            userRole = JSON.parse(localStorage.getItem(USER_STORAGE_KEY) || 'null')?.role;
        } catch {
            userRole = null;
        }

        if (userRole === 'guide' && task.projectId) {
            const data = await apiRequest(`/guide/projects/${encodeURIComponent(task.projectId)}/tasks`, {
                method: 'POST',
                body: JSON.stringify(task),
            });
            return data.task;
        }

        const data = await apiRequest('/admin/tasks', {
            method: 'POST',
            body: JSON.stringify(task),
        });
        return data.task;
    },

    async deleteWeeklyTask(taskId) {
        await apiRequest(`/admin/tasks/${taskId}`, {
            method: 'DELETE',
        });
        return true;
    },

    // Guide
    async getGuideProjects() {
        return apiRequest('/guide/projects');
    },

    async getGuideProjectDetail(projectId) {
        return apiRequest(`/guide/projects/${encodeURIComponent(projectId)}`);
    },

    async evaluateSubmission(submissionId, marks, guideFeedback) {
        const data = await apiRequest(`/guide/submissions/${submissionId}/evaluate`, {
            method: 'POST',
            body: JSON.stringify({
                marks: Number(marks),
                feedback: guideFeedback,
            }),
        });
        return data.submission;
    },

    // Super Admin / HOD
    async getHodOverview() {
        return apiRequest('/hod/dashboard');
    },

    async exportHodAllocationsCsv(filters = {}) {
        const params = new URLSearchParams();
        if (filters.department && filters.department !== 'all') {
            params.set('department', filters.department);
        }
        if (filters.search) {
            params.set('search', filters.search);
        }
        const query = params.toString();
        const { blob } = await fetchAuthorizedBlob(`/hod/allocations/export${query ? `?${query}` : ''}`);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'allocation_report.csv';
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    },
};
