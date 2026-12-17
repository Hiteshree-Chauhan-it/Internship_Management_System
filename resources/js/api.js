// Mock API & Data Store for the College Internship Management System
// Uses localStorage so demo actions (requests, approvals, guide allocation, reports, marks) persist.
// Structured cleanly so each function can be replaced with real fetch()/axios calls to /api/* later.

const STORAGE_KEY = 'ims_portal_data_v1';

const initialData = {
    users: [
        {
            id: 1,
            name: 'Aarav Sharma',
            email: 'aarav.sharma@college.edu',
            role: 'student',
            department: 'Computer Engineering',
            rollNo: 'CE2023014',
            semester: '8th Semester',
            phone: '+91 98765 43210',
            cgpa: '8.65',
        },
        {
            id: 2,
            name: 'Priya Patel',
            email: 'priya.patel@college.edu',
            role: 'student',
            department: 'Information Technology',
            rollNo: 'IT2023029',
            semester: '8th Semester',
            phone: '+91 98765 43211',
            cgpa: '8.90',
        },
        {
            id: 3,
            name: 'Rohan Deshmukh',
            email: 'rohan.d@college.edu',
            role: 'student',
            department: 'Computer Engineering',
            rollNo: 'CE2023041',
            semester: '8th Semester',
            phone: '+91 98765 43212',
            cgpa: '7.95',
        },
        {
            id: 4,
            name: 'Sneha Nair',
            email: 'sneha.nair@college.edu',
            role: 'student',
            department: 'Electronics & Comm.',
            rollNo: 'EC2023018',
            semester: '8th Semester',
            phone: '+91 98765 43213',
            cgpa: '8.40',
        },
        {
            id: 5,
            name: 'Prof. Vikram Joshi',
            email: 'admin@college.edu',
            role: 'admin',
            department: 'Training & Placement Cell',
            designation: 'Internship Coordinator',
        },
        {
            id: 6,
            name: 'Dr. Meera Kulkarni',
            email: 'guide@college.edu',
            role: 'guide',
            department: 'Computer Engineering',
            designation: 'Associate Professor',
            specialization: 'Web & Cloud Systems',
            maxProjects: 5,
        },
        {
            id: 7,
            name: 'Prof. Rajesh Verma',
            email: 'rajesh.verma@college.edu',
            role: 'guide',
            department: 'Information Technology',
            designation: 'Assistant Professor',
            specialization: 'Data Science & AI',
            maxProjects: 5,
        },
        {
            id: 8,
            name: 'Dr. Anand Iyer',
            email: 'anand.iyer@college.edu',
            role: 'guide',
            department: 'Electronics & Comm.',
            designation: 'Associate Professor',
            specialization: 'Embedded & IoT',
            maxProjects: 4,
        },
        {
            id: 9,
            name: 'Dr. Sunita Deshpande',
            email: 'hod@college.edu',
            role: 'hod',
            department: 'Computer Engineering',
            designation: 'Head of Department (HOD)',
        },
    ],

    companies: [
        { id: 1, name: 'Infosys Ltd.', location: 'Pune, MH', industry: 'IT Services', hrContact: 'hr-campus@infosys.com' },
        { id: 2, name: 'TCS Innovation Labs', location: 'Mumbai, MH', industry: 'Software & Consulting', hrContact: 'careers@tcs.com' },
        { id: 3, name: 'Zoho Corporation', location: 'Chennai, TN', industry: 'SaaS / Product', hrContact: 'university@zoho.com' },
        { id: 4, name: 'Bosch India', location: 'Bengaluru, KA', industry: 'Embedded & Automotive', hrContact: 'campus@bosch.in' },
    ],

    internshipRequests: [
        {
            id: 101,
            studentId: 1,
            studentName: 'Aarav Sharma',
            rollNo: 'CE2023014',
            department: 'Computer Engineering',
            companyName: 'Infosys Ltd.',
            companyWebsite: 'https://www.infosys.com',
            companyLinkedin: 'https://www.linkedin.com/company/infosys',
            location: 'Pune, MH',
            roleTitle: 'Full Stack Developer Intern',
            duration: '16 Weeks',
            startDate: '2026-01-12',
            endDate: '2026-05-02',
            stipend: '₹20,000 / month',
            offerLetterRef: 'INF-2026-8841.pdf',
            description: 'Working with the enterprise React and Laravel microservices team on internal HR portals.',
            status: 'approved',
            adminRemarks: 'Offer letter verified. Project PRJ-2026-001 created and guide allocated.',
            submittedAt: '2026-01-04',
            projectId: 'PRJ-2026-001',
        },
        {
            id: 102,
            studentId: 2,
            studentName: 'Priya Patel',
            rollNo: 'IT2023029',
            department: 'Information Technology',
            companyName: 'Zoho Corporation',
            companyWebsite: 'https://www.zoho.com',
            companyLinkedin: 'https://www.linkedin.com/company/zoho',
            location: 'Chennai, TN',
            roleTitle: 'Cloud & Analytics Intern',
            duration: '16 Weeks',
            startDate: '2026-01-15',
            endDate: '2026-05-05',
            stipend: '₹25,000 / month',
            offerLetterRef: 'ZOHO-INT-442.pdf',
            description: 'Building automated reporting pipelines and dashboard widgets for Zoho Analytics.',
            status: 'approved',
            adminRemarks: 'Verified with HR email confirmation.',
            submittedAt: '2026-01-05',
            projectId: 'PRJ-2026-002',
        },
        {
            id: 103,
            studentId: 3,
            studentName: 'Rohan Deshmukh',
            rollNo: 'CE2023041',
            department: 'Computer Engineering',
            companyName: 'TCS Innovation Labs',
            companyWebsite: 'https://www.tcs.com',
            companyLinkedin: 'https://www.linkedin.com/company/tata-consultancy-services',
            location: 'Mumbai, MH',
            roleTitle: 'Software Engineering Intern',
            duration: '16 Weeks',
            startDate: '2026-01-20',
            endDate: '2026-05-10',
            stipend: '₹18,000 / month',
            offerLetterRef: 'TCS-OFFER-9921.pdf',
            description: 'Assisting in API testing, CI/CD automation, and internal tooling development.',
            status: 'pending',
            adminRemarks: '',
            submittedAt: '2026-01-09',
            projectId: null,
        },
        {
            id: 104,
            studentId: 4,
            studentName: 'Sneha Nair',
            rollNo: 'EC2023018',
            department: 'Electronics & Comm.',
            companyName: 'Bosch India',
            companyWebsite: 'https://www.bosch.in',
            companyLinkedin: 'https://www.linkedin.com/company/bosch-india',
            location: 'Bengaluru, KA',
            roleTitle: 'Embedded Firmware Intern',
            duration: '16 Weeks',
            startDate: '2026-01-18',
            endDate: '2026-05-08',
            stipend: '₹22,000 / month',
            offerLetterRef: 'BOSCH-EMB-113.pdf',
            description: 'CAN-bus diagnostics firmware testing and sensor calibration.',
            status: 'pending',
            adminRemarks: '',
            submittedAt: '2026-01-10',
            projectId: null,
        },
        {
            id: 105,
            studentId: 3,
            studentName: 'Rohan Deshmukh',
            rollNo: 'CE2023041',
            department: 'Computer Engineering',
            companyName: 'Local Web Studio',
            companyWebsite: 'https://localwebstudio.example.com',
            companyLinkedin: 'https://www.linkedin.com/company/local-web-studio',
            location: 'Nagpur, MH',
            roleTitle: 'WordPress Intern',
            duration: '6 Weeks',
            startDate: '2026-01-10',
            endDate: '2026-02-20',
            stipend: 'Unpaid',
            offerLetterRef: 'LWS-DRAFT.pdf',
            description: 'Basic website maintenance.',
            status: 'rejected',
            adminRemarks: 'Minimum internship duration required by university norms is 12 weeks.',
            submittedAt: '2025-12-28',
            projectId: null,
        },
    ],

    projects: [
        {
            id: 'PRJ-2026-001',
            title: 'Enterprise HR Workflow Portal',
            companyName: 'Infosys Ltd.',
            studentId: 1,
            studentName: 'Aarav Sharma',
            rollNo: 'CE2023014',
            department: 'Computer Engineering',
            guideId: 6,
            guideName: 'Dr. Meera Kulkarni',
            status: 'active',
            allocatedAt: '2026-01-06',
        },
        {
            id: 'PRJ-2026-002',
            title: 'Automated BI Reporting Widgets',
            companyName: 'Zoho Corporation',
            studentId: 2,
            studentName: 'Priya Patel',
            rollNo: 'IT2023029',
            department: 'Information Technology',
            guideId: 7,
            guideName: 'Prof. Rajesh Verma',
            status: 'active',
            allocatedAt: '2026-01-07',
        },
    ],

    weeklyTasks: [
        {
            id: 1,
            weekNumber: 1,
            title: 'Onboarding & System Architecture Study',
            description: 'Document company tech stack, team workflow, and project objectives.',
            dueDate: '2026-01-24',
        },
        {
            id: 2,
            weekNumber: 2,
            title: 'Requirement Analysis & Module Design',
            description: 'Prepare ER diagram / component plan for your assigned module.',
            dueDate: '2026-01-31',
        },
        {
            id: 3,
            weekNumber: 3,
            title: 'Core Implementation — Sprint 1',
            description: 'Submit progress on core feature implementation and unit tests.',
            dueDate: '2026-02-07',
        },
    ],

    submissions: [
        {
            id: 201,
            projectId: 'PRJ-2026-001',
            studentId: 1,
            studentName: 'Aarav Sharma',
            weekNumber: 1,
            taskTitle: 'Onboarding & System Architecture Study',
            summary: 'Completed environment setup, Git workflow training, and documented the HR portal REST APIs.',
            hoursWorked: 40,
            challenges: 'Understanding legacy authentication middleware took extra time.',
            attachmentName: 'Week1_Report_Aarav.pdf',
            submittedAt: '2026-01-23',
            status: 'evaluated',
            marks: 92,
            guideFeedback: 'Well-structured architecture summary. Keep up the detailed documentation.',
        },
        {
            id: 202,
            projectId: 'PRJ-2026-001',
            studentId: 1,
            studentName: 'Aarav Sharma',
            weekNumber: 2,
            taskTitle: 'Requirement Analysis & Module Design',
            summary: 'Designed the leave approval UI wireframes and database schema proposal for Sprint 1.',
            hoursWorked: 42,
            challenges: 'Aligning validation rules across frontend and backend.',
            attachmentName: 'Week2_Report_Aarav.pdf',
            submittedAt: '2026-01-30',
            status: 'submitted',
            marks: null,
            guideFeedback: '',
        },
        {
            id: 203,
            projectId: 'PRJ-2026-002',
            studentId: 2,
            studentName: 'Priya Patel',
            weekNumber: 1,
            taskTitle: 'Onboarding & System Architecture Study',
            summary: 'Completed Zoho Analytics SDK onboarding and reviewed existing chart components.',
            hoursWorked: 38,
            challenges: 'None.',
            attachmentName: 'Week1_Report_Priya.pdf',
            submittedAt: '2026-01-24',
            status: 'submitted',
            marks: null,
            guideFeedback: '',
        },
    ],

    notifications: [
        {
            id: 1,
            role: 'student',
            userId: 1,
            title: 'Internship Request Approved',
            message: 'Your internship at Infosys Ltd. was approved. Project ID PRJ-2026-001 has been assigned.',
            createdAt: '2026-01-06 10:30 AM',
            read: false,
        },
        {
            id: 2,
            role: 'student',
            userId: 1,
            title: 'Guide Allocated',
            message: 'Dr. Meera Kulkarni has been assigned as your faculty guide for PRJ-2026-001.',
            createdAt: '2026-01-06 11:00 AM',
            read: false,
        },
        {
            id: 3,
            role: 'student',
            userId: 1,
            title: 'Week 1 Report Evaluated',
            message: 'Dr. Meera Kulkarni evaluated your Week 1 report with 92/100 marks.',
            createdAt: '2026-01-25 04:15 PM',
            read: true,
        },
        {
            id: 4,
            role: 'admin',
            userId: 5,
            title: '2 Pending Internship Requests',
            message: 'Rohan Deshmukh and Sneha Nair have submitted internship verification requests.',
            createdAt: '2026-01-10 09:45 AM',
            read: false,
        },
        {
            id: 5,
            role: 'guide',
            userId: 6,
            title: 'New Weekly Report Submitted',
            message: 'Aarav Sharma submitted Week 2 report for PRJ-2026-001. Ready for evaluation.',
            createdAt: '2026-01-30 05:20 PM',
            read: false,
        },
        {
            id: 6,
            role: 'hod',
            userId: 9,
            title: 'Department Allocation Summary Updated',
            message: '2 out of 4 eligible sample students are currently allocated to faculty guides.',
            createdAt: '2026-01-10 12:00 PM',
            read: false,
        },
    ],

    departmentStats: [
        { department: 'Computer Engineering', eligible: 65, allocated: 52, pending: 8, remaining: 5 },
        { department: 'Information Technology', eligible: 60, allocated: 49, pending: 6, remaining: 5 },
        { department: 'Electronics & Comm.', eligible: 55, allocated: 40, pending: 9, remaining: 6 },
        { department: 'Mechanical Engineering', eligible: 50, allocated: 34, pending: 7, remaining: 9 },
    ],
};

function loadStore() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(initialData));
            return structuredClone(initialData);
        }
        const parsed = JSON.parse(raw);
        // Safely backfill new fields onto existing stored requests without removing user data
        if (Array.isArray(parsed.internshipRequests)) {
            const sampleById = new Map(initialData.internshipRequests.map((r) => [r.id, r]));
            parsed.internshipRequests = parsed.internshipRequests.map((r) => {
                const sample = sampleById.get(r.id);
                return {
                    companyWebsite: sample?.companyWebsite || '',
                    companyLinkedin: sample?.companyLinkedin || '',
                    ...r,
                };
            });
        }
        return parsed;
    } catch {
        return structuredClone(initialData);
    }
}

function saveStore(data) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
        // Ignore storage quota errors in restricted environments
    }
}

export function resetDemoData() {
    saveStore(structuredClone(initialData));
}

export const api = {
    // Auth
    async login(email) {
        const store = loadStore();
        const user = store.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
        if (!user) throw new Error('Invalid email or user not found.');
        return user;
    },

    async loginByRole(role) {
        const store = loadStore();
        const user = store.users.find((u) => u.role === role);
        if (!user) throw new Error('Role not found.');
        return user;
    },

    // Notifications
    async getNotifications(user) {
        const store = loadStore();
        return store.notifications.filter(
            (n) => n.userId === user.id || n.role === user.role
        );
    },

    async markNotificationRead(id) {
        const store = loadStore();
        store.notifications = store.notifications.map((n) =>
            n.id === id ? { ...n, read: true } : n
        );
        saveStore(store);
        return true;
    },

    async markAllNotificationsRead(user) {
        const store = loadStore();
        store.notifications = store.notifications.map((n) =>
            n.userId === user.id || n.role === user.role ? { ...n, read: true } : n
        );
        saveStore(store);
        return true;
    },

    // Student
    async getStudentDashboard(studentId) {
        const store = loadStore();
        const requests = store.internshipRequests.filter((r) => r.studentId === studentId);
        const project = store.projects.find((p) => p.studentId === studentId) || null;
        const guide = project ? store.users.find((u) => u.id === project.guideId) || null : null;
        const submissions = store.submissions.filter((s) => s.studentId === studentId);
        const tasks = store.weeklyTasks
            .filter((t) => !t.projectId || (project && t.projectId === project.id))
            .sort((a, b) => a.weekNumber - b.weekNumber);
        return { requests, project, guide, submissions, tasks };
    },

    async submitInternshipRequest(student, payload) {
        const store = loadStore();
        const newReq = {
            id: Date.now(),
            studentId: student.id,
            studentName: student.name,
            rollNo: student.rollNo || 'CE2023000',
            department: student.department,
            ...payload,
            status: 'pending',
            adminRemarks: '',
            submittedAt: new Date().toISOString().slice(0, 10),
            projectId: null,
        };
        store.internshipRequests.unshift(newReq);
        store.notifications.unshift({
            id: Date.now() + 1,
            role: 'admin',
            userId: 5,
            title: 'New Internship Request',
            message: `${student.name} submitted an internship request for ${payload.companyName}.`,
            createdAt: 'Just now',
            read: false,
        });
        saveStore(store);
        return newReq;
    },

    async submitWeeklyReport(student, payload) {
        const store = loadStore();
        const project = store.projects.find((p) => p.studentId === student.id);
        if (!project) {
            throw new Error('You must have an allocated project before submitting weekly reports.');
        }
        const newSub = {
            id: Date.now(),
            projectId: project.id,
            studentId: student.id,
            studentName: student.name,
            ...payload,
            submittedAt: new Date().toISOString().slice(0, 10),
            status: 'submitted',
            marks: null,
            guideFeedback: '',
        };
        store.submissions.unshift(newSub);
        store.notifications.unshift({
            id: Date.now() + 2,
            role: 'guide',
            userId: project.guideId,
            title: 'New Weekly Report Submitted',
            message: `${student.name} submitted Week ${payload.weekNumber} report for ${project.id}.`,
            createdAt: 'Just now',
            read: false,
        });
        saveStore(store);
        return newSub;
    },

    // Admin
    async getAdminOverview() {
        const store = loadStore();
        const requests = store.internshipRequests;
        const projects = store.projects;
        const companies = store.companies;
        const students = store.users.filter((u) => u.role === 'student');
        const guides = store.users.filter((u) => u.role === 'guide');
        const tasks = store.weeklyTasks;
        return { requests, projects, companies, students, guides, tasks };
    },

    async getRequestById(id) {
        const store = loadStore();
        const request = store.internshipRequests.find((r) => String(r.id) === String(id));
        const guides = store.users.filter((u) => u.role === 'guide');
        const project = request?.projectId
            ? store.projects.find((p) => p.id === request.projectId)
            : null;
        return { request, guides, project };
    },

    async reviewRequest(id, status, adminRemarks) {
        const store = loadStore();
        let updated = null;
        store.internshipRequests = store.internshipRequests.map((r) => {
            if (String(r.id) === String(id)) {
                updated = { ...r, status, adminRemarks };
                return updated;
            }
            return r;
        });
        if (updated) {
            store.notifications.unshift({
                id: Date.now(),
                role: 'student',
                userId: updated.studentId,
                title: `Internship Request ${status === 'approved' ? 'Approved' : 'Rejected'}`,
                message: `Your request for ${updated.companyName} was ${status}. ${adminRemarks || ''}`,
                createdAt: 'Just now',
                read: false,
            });
        }
        saveStore(store);
        return updated;
    },

    async allocateGuideToRequest(requestId, guideId, projectTitle) {
        const store = loadStore();
        const req = store.internshipRequests.find((r) => String(r.id) === String(requestId));
        const guide = store.users.find((u) => String(u.id) === String(guideId));
        if (!req || !guide) throw new Error('Request or guide not found.');

        const projectId = req.projectId || `PRJ-2026-00${store.projects.length + 1}`;
        const existing = store.projects.find((p) => p.id === projectId);

        if (existing) {
            existing.guideId = guide.id;
            existing.guideName = guide.name;
            existing.title = projectTitle || existing.title;
        } else {
            store.projects.unshift({
                id: projectId,
                title: projectTitle || req.roleTitle,
                companyName: req.companyName,
                studentId: req.studentId,
                studentName: req.studentName,
                rollNo: req.rollNo,
                department: req.department,
                guideId: guide.id,
                guideName: guide.name,
                status: 'active',
                allocatedAt: new Date().toISOString().slice(0, 10),
            });
        }

        store.internshipRequests = store.internshipRequests.map((r) =>
            String(r.id) === String(requestId)
                ? { ...r, status: 'approved', projectId }
                : r
        );

        store.notifications.unshift({
            id: Date.now(),
            role: 'student',
            userId: req.studentId,
            title: 'Guide & Project Allocated',
            message: `${guide.name} has been assigned to your project ${projectId}.`,
            createdAt: 'Just now',
            read: false,
        });
        store.notifications.unshift({
            id: Date.now() + 1,
            role: 'guide',
            userId: guide.id,
            title: 'New Project Assigned',
            message: `You have been allocated ${projectId} (${req.studentName} — ${req.companyName}).`,
            createdAt: 'Just now',
            read: false,
        });

        saveStore(store);
        return projectId;
    },

    async addCompany(company) {
        const store = loadStore();
        const newCompany = { id: Date.now(), ...company };
        store.companies.unshift(newCompany);
        saveStore(store);
        return newCompany;
    },

    async reassignProjectGuide(projectId, guideId) {
        const store = loadStore();
        const guide = store.users.find((u) => String(u.id) === String(guideId));
        if (!guide) throw new Error('Guide not found.');
        store.projects = store.projects.map((p) =>
            p.id === projectId ? { ...p, guideId: guide.id, guideName: guide.name } : p
        );
        saveStore(store);
        return true;
    },

    async addWeeklyTask(task) {
        const store = loadStore();
        const newTask = {
            id: Date.now(),
            ...task,
            weekNumber: Number(task.weekNumber),
            projectId: task.projectId || null,
        };
        store.weeklyTasks.push(newTask);
        store.weeklyTasks.sort((a, b) => a.weekNumber - b.weekNumber);

        if (newTask.projectId) {
            const project = store.projects.find((p) => p.id === newTask.projectId);
            if (project) {
                store.notifications.unshift({
                    id: Date.now() + 1,
                    role: 'student',
                    userId: project.studentId,
                    title: `New Week ${newTask.weekNumber} Task Assigned`,
                    message: `${newTask.title} (Due: ${newTask.dueDate})`,
                    createdAt: 'Just now',
                    read: false,
                });
            }
        }

        saveStore(store);
        return newTask;
    },

    async deleteWeeklyTask(taskId) {
        const store = loadStore();
        store.weeklyTasks = store.weeklyTasks.filter((t) => t.id !== taskId);
        saveStore(store);
        return true;
    },

    // Guide
    async getGuideProjects(guideId) {
        const store = loadStore();
        const projects = store.projects.filter((p) => p.guideId === guideId);
        const projectIds = new Set(projects.map((p) => p.id));
        const submissions = store.submissions.filter((s) => projectIds.has(s.projectId));
        return { projects, submissions };
    },

    async getGuideProjectDetail(projectId) {
        const store = loadStore();
        const project = store.projects.find((p) => p.id === projectId);
        const student = project ? store.users.find((u) => u.id === project.studentId) : null;
        const request = project
            ? store.internshipRequests.find((r) => r.projectId === project.id) || null
            : null;
        const submissions = store.submissions.filter((s) => s.projectId === projectId);
        const tasks = store.weeklyTasks
            .filter((t) => !t.projectId || t.projectId === projectId)
            .sort((a, b) => a.weekNumber - b.weekNumber);
        return { project, student, request, submissions, tasks };
    },

    async evaluateSubmission(submissionId, marks, guideFeedback) {
        const store = loadStore();
        let updated = null;
        store.submissions = store.submissions.map((s) => {
            if (s.id === submissionId) {
                updated = {
                    ...s,
                    marks: Number(marks),
                    guideFeedback,
                    status: 'evaluated',
                };
                return updated;
            }
            return s;
        });
        if (updated) {
            store.notifications.unshift({
                id: Date.now(),
                role: 'student',
                userId: updated.studentId,
                title: `Week ${updated.weekNumber} Report Evaluated`,
                message: `You received ${updated.marks}/100 marks for Week ${updated.weekNumber}.`,
                createdAt: 'Just now',
                read: false,
            });
        }
        saveStore(store);
        return updated;
    },

    // Super Admin / HOD
    async getHodOverview() {
        const store = loadStore();
        const departmentStats = store.departmentStats;
        const projects = store.projects;
        const requests = store.internshipRequests;
        const guides = store.users.filter((u) => u.role === 'guide');
        return { departmentStats, projects, requests, guides };
    },
};
