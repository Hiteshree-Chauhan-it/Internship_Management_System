# Internship Management System

A college-level **Internship Registration, Verification, and Guide Allocation System** designed as a clean, role-based department portal.

---

## Current Project Status

- **Frontend UI (Implemented):** Built with **React 19**, **React Router 7**, **Tailwind CSS v4**, **Lucide React**, and **Vite 6**. Uses a `localStorage`-backed mock API (`resources/js/api.js`) so all forms, approvals, guide allocations, weekly reports, evaluations, and notifications work interactively out of the box.
- **Backend Skeleton (Placeholders):** The Laravel project structure (`app/`, `database/`, `routes/`, `config/`, `bootstrap/`) is included as placeholder files ready for backend API implementation.

---

## Features by Role

### 1. Student
- **Dashboard:** View internship application status, assigned Project ID, Faculty Guide details, and report submission summary.
- **Internship Request Form:** Submit internship details (company, location, role, duration, dates, stipend, offer letter reference, description) and track approval status and admin remarks.
- **Weekly Reports:** Submit weekly progress reports against admin-defined weekly tasks and view guide feedback and marks.
- **Notifications:** Receive updates on request approvals, guide allocation, and report evaluations.

### 2. Admin (Training & Placement Cell)
- **Dashboard:** Overview of pending, approved, and rejected internship requests and active projects.
- **Internship Request Verification:** Review student requests, add remarks, approve or reject applications, and allocate a Faculty Guide (which generates a Project ID).
- **Company & Project Management:** Manage partner companies, view allocated projects, and reassign faculty guides.
- **Student & Guide Records:** Searchable directory of students (with allocation status) and faculty guides (with current project workload).
- **Weekly Task Management:** Create and manage weekly internship milestones and due dates.

### 3. Faculty Guide
- **Assigned Projects:** View allocated projects, assigned students, and pending/completed report evaluations.
- **Report Evaluation:** Review student weekly report summaries and assign marks (out of 100) with written feedback.

### 4. Super Admin / HOD
- **HOD Overview:** View total eligible, allocated, remaining, and pending students along with department-wise completion statistics.
- **Read-Only Allocation Reports:** Filter project and guide allocations by department or search query, and export reports to CSV.

---

## Project Structure

```text
Internship_Management_System/
├── index.html                          # Vite entry HTML
├── package.json                        # Frontend dependencies & scripts
├── vite.config.js                      # Vite + React + Tailwind CSS config
├── resources/
│   ├── css/app.css                     # Tailwind CSS entry
│   └── js/
│       ├── App.jsx                     # Application root & role-based routing
│       ├── AuthContext.jsx             # Auth state & demo role login
│       ├── api.js                      # Mock API & localStorage data store
│       ├── components/
│       │   ├── DataTable.jsx           # Searchable table with loading/empty states
│       │   ├── FormFields.jsx          # Reusable Button, Input, Select, Textarea
│       │   ├── Layout.jsx              # Sidebar, Navbar, Notification dropdown, Logout
│       │   ├── Modal.jsx               # Reusable modal dialog
│       │   ├── ProtectedRoute.jsx      # Role-based route guard
│       │   ├── StatCard.jsx            # Dashboard statistic card
│       │   └── StatusBadge.jsx         # Status indicator badges
│       └── pages/
│           ├── Login.jsx               # Sign-in page with Quick Demo Access
│           ├── Notifications.jsx       # Full notifications page
│           ├── student/                # Dashboard.jsx, RequestForm.jsx, Reports.jsx
│           ├── admin/                  # Dashboard.jsx, Requests.jsx, RequestDetail.jsx,
│           │                           # Projects.jsx, Records.jsx, Tasks.jsx
│           ├── guide/                  # Projects.jsx, ProjectDetail.jsx
│           └── hod/                    # Dashboard.jsx, Allocations.jsx
├── app/                                # Laravel Controllers, Models, Policies, Services (placeholders)
├── database/                           # Laravel Migrations & Seeders (placeholders)
└── routes/                             # Laravel API & Web routes (placeholders)
```

---

## Getting Started (Frontend)

### Prerequisites
- **Node.js** (v18+ recommended) and **npm**

### Installation & Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the development server:
   ```bash
   npm run dev
   ```

3. Open the local URL shown in the terminal (by default `http://localhost:5173`).

4. Build for production:
   ```bash
   npm run build
   ```

---

## Demo Accounts

On the Login page, you can use the **Quick Demo Access** buttons or sign in with any of the following sample emails (any password works in demo mode):

| Role | Email |
| :--- | :--- |
| **Student** | `aarav.sharma@college.edu` |
| **Admin (T&P Cell)** | `admin@college.edu` |
| **Faculty Guide** | `guide@college.edu` |
| **Super Admin / HOD** | `hod@college.edu` |

> **Note:** Demo changes (new requests, approvals, guide allocations, evaluations) are saved in your browser's `localStorage` under `ims_portal_data_v1`. Clear site storage to reset to the initial sample dataset.
