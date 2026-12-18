# Internship Management System

A full-stack college **Internship Registration, Verification, Guide Allocation, and Weekly Reporting Portal** built with **Laravel 12 (Sanctum + Eloquent + MySQL)** and **React 19 + Tailwind CSS v4 + Vite 6** in a unified root project.

---

## Technology Stack

- **Backend:** PHP 8.2+, Laravel 12, Laravel Sanctum 4 (Bearer token authentication), Eloquent ORM, REST API
- **Database:** MySQL / MariaDB (`internship_management`)
- **Frontend:** React 19, React Router 7, Tailwind CSS v4, Lucide React, Vite 6

---

## Root Folder Structure

```text
Internship_Management_System/
├── app/
│   ├── Http/
│   │   ├── Controllers/        # Auth, Student, Admin, Guide, HOD, Notification controllers
│   │   └── Middleware/         # RoleMiddleware (role-based route protection)
│   ├── Models/                 # User, StudentProfile, GuideProfile, Company, InternshipRequest,
│   │                           # RequestReview, Project, ProjectGuide, WeeklyTask, Submission,
│   │                           # Evaluation, Notification, ActivityLog
│   ├── Policies/               # InternshipRequestPolicy, ProjectPolicy, SubmissionPolicy
│   ├── Providers/              # AppServiceProvider (policies & login rate limiter)
│   └── Services/               # GoogleDriveService (local private storage + optional Drive config)
├── bootstrap/                  # Laravel bootstrap & providers
├── config/                     # auth, cors, database, filesystems, internship, sanctum, services
├── database/
│   ├── migrations/             # Normalized schema migrations (0000–0005)
│   └── seeders/                # DatabaseSeeder with demo users, requests, projects, reports
├── public/                     # Laravel public web root & Vite production build output
├── resources/
│   ├── css/app.css             # Tailwind CSS v4 entry
│   ├── js/                     # React 19 SPA (App.jsx, AuthContext.jsx, api.js, components, pages)
│   └── views/app.blade.php     # Production/dev SPA shell
├── routes/
│   ├── api.php                 # Sanctum-protected REST API routes
│   └── web.php                 # SPA fallback route (excludes /api, /sanctum, /up)
├── storage/                    # Logs, framework cache, private weekly report uploads
├── tests/Feature/              # PHPUnit feature tests covering all workflows & RBAC
├── .env.example                # Sample environment variables (no secrets)
├── artisan                     # Laravel CLI entry point
├── composer.json               # PHP dependencies
├── index.html                  # Vite dev entry HTML
├── package.json                # Frontend dependencies & scripts
└── vite.config.js              # Vite + React + Tailwind CSS configuration
```

---

## Features by Role

1. **Student**
   - Submit internship requests with company website, LinkedIn, role, duration, dates, stipend, and offer letter reference.
   - Track application status (`pending`, `approved`, `rejected`), admin remarks, allocated Project ID (`PRJ-2026-XXX`), and Faculty Guide details.
   - Upload weekly progress reports (`.pdf`, `.doc`, `.docx`, up to 5 MB) via `FormData` and view marks & feedback.

2. **Admin (Training & Placement Cell)**
   - Review pending internship requests with remarks and full decision audit history (`request_reviews`).
   - Approve or reject requests and allocate Faculty Guides with workload checks and atomic Project ID generation (`PRJ-2026-001`, etc.).
   - Reassign guides while preserving assignment history (`project_guides`).
   - Manage partner companies, view student/guide directories, and create/soft-delete weekly tasks.

3. **Faculty Guide**
   - View assigned projects and student internship details.
   - Assign project-specific weekly tasks.
   - Preview (PDF) or download uploaded weekly reports through authenticated endpoints and evaluate submissions (0–100 marks + feedback).

4. **Super Admin / HOD (Read-Only)**
   - View real-time MySQL-derived department statistics (eligible, allocated, pending, remaining).
   - Search and filter project & guide allocations by department and export CSV reports from `/api/hod/allocations/export`.

---

## Prerequisites (Windows)

- **PHP 8.2+** (e.g., XAMPP `C:\xampp\php`) with extensions: `pdo_mysql`, `mysqli`, `mbstring`, `openssl`, `fileinfo`, `curl`, `xml`
- **Composer 2.x**
- **MySQL 8+ or MariaDB 10.4+** (e.g., XAMPP MySQL/MariaDB on port `3306`)
- **Node.js 18+ (tested with v22) and npm**

---

## Setup Instructions

### 1. Create the MySQL Database

Start MySQL (for example via XAMPP Control Panel or `C:\xampp\mysql_start.bat`), then create the database:

```powershell
C:\xampp\mysql\bin\mysql.exe -u root -e "CREATE DATABASE IF NOT EXISTS internship_management CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

### 2. Configure Environment (`.env`)

Copy `.env.example` to `.env` (if not already present) and update database credentials as needed:

```powershell
Copy-Item .env.example .env
```

Key `.env` variables:
```env
APP_URL=http://127.0.0.1:8000
FRONTEND_URL=http://localhost:5173
VITE_API_BASE_URL=http://127.0.0.1:8000/api
SANCTUM_STATEFUL_DOMAINS=localhost,localhost:5173,127.0.0.1,127.0.0.1:8000

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=internship_management
DB_USERNAME=root
DB_PASSWORD=
```

### 3. Install PHP & Node Dependencies

```powershell
composer install
```
> **Windows XAMPP Note:** If Composer reports that the `zip` extension is missing, run:
> `php -d extension=zip C:\ProgramData\ComposerSetup\bin\composer.phar install`

Install frontend packages:
```powershell
npm install
```

### 4. Generate App Key, Run Migrations & Seed Demo Data

```powershell
php artisan key:generate
php artisan migrate --seed
```

To reset and re-seed the database cleanly:
```powershell
php artisan migrate:fresh --seed
```

---

## Running the Application

### Development Mode (Two Terminals in Root Directory)

1. **Start Laravel API Server** (`http://127.0.0.1:8000`):
   ```powershell
   php artisan serve
   ```
2. **Start Vite React Dev Server** (`http://localhost:5173`):
   ```powershell
   npm run dev
   ```

Open `http://localhost:5173` in your browser.

### Production Build

Build the React assets into `public/build/` and serve the entire app from Laravel:
```powershell
npm run build
php artisan serve
```
Then open `http://127.0.0.1:8000`.

---

## Demo Login Credentials (Local Development)

All seeded demo accounts use the development password: **`password123`**

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **Student** | Aarav Sharma | `aarav.sharma@college.edu` | `password123` |
| **Student** | Priya Patel | `priya.patel@college.edu` | `password123` |
| **Student** | Rohan Deshmukh | `rohan.d@college.edu` | `password123` |
| **Student** | Sneha Nair | `sneha.nair@college.edu` | `password123` |
| **Admin (T&P Cell)** | Prof. Vikram Joshi | `admin@college.edu` | `password123` |
| **Faculty Guide** | Dr. Meera Kulkarni | `guide@college.edu` | `password123` |
| **Faculty Guide** | Prof. Rajesh Verma | `rajesh.verma@college.edu` | `password123` |
| **Faculty Guide** | Dr. Anand Iyer | `anand.iyer@college.edu` | `password123` |
| **HOD / Super Admin** | Dr. Sunita Deshpande | `hod@college.edu` | `password123` |

> Quick Demo Access buttons on the Login screen are enabled only in Vite local development mode (`import.meta.env.DEV`) and authenticate against `/api/login` using Sanctum tokens.

---

## API Overview

- **Auth:** `POST /api/login`, `POST /api/logout`, `GET /api/user`
- **Student (`role:student`):** `GET /api/student/dashboard`, `GET|POST /api/student/requests`, `GET /api/student/requests/{id}`, `GET|POST /api/student/reports`
- **Admin (`role:admin`):** `GET /api/admin/dashboard`, `GET /api/admin/requests`, `GET /api/admin/requests/{id}`, `PUT /api/admin/requests/{id}/approve|reject`, `GET /api/admin/projects`, `POST /api/admin/projects/{id}/allocate-guide`, `PUT /api/admin/projects/{id}/reassign-guide`, `GET /api/admin/students`, `GET /api/admin/guides`, `GET|POST /api/admin/companies`, `PUT|DELETE /api/admin/companies/{id}`, `GET|POST /api/admin/tasks`, `DELETE /api/admin/tasks/{id}`
- **Guide (`role:guide`):** `GET /api/guide/dashboard`, `GET /api/guide/projects`, `GET /api/guide/projects/{id}`, `POST /api/guide/projects/{id}/tasks`, `GET /api/guide/submissions`, `POST /api/guide/submissions/{id}/evaluate`
- **HOD (`role:hod`, read-only):** `GET /api/hod/dashboard`, `GET /api/hod/allocations`, `GET /api/hod/allocations/export`
- **Shared Authenticated:** `GET /api/notifications`, `PUT /api/notifications/{id}/read`, `PUT /api/notifications/read-all`, `GET /api/submissions/{id}/download`

---

## File Uploads & Storage

- Weekly reports accept `.pdf`, `.doc`, and `.docx` files up to **5 MB** (`5120 KB`).
- Files are stored privately on the `reports` disk (`storage/app/reports/`) and are never publicly accessible via URL; downloads and inline PDF previews are streamed through `/api/submissions/{id}/download` after Sanctum authentication and `SubmissionPolicy` authorization.
- Google Drive integration (`app/Services/GoogleDriveService.php`) is disabled by default (`GOOGLE_DRIVE_ENABLED=false`) and does not require credentials to run locally.

---

## Testing

Run backend PHPUnit tests:
```powershell
php artisan test
```

Inspect routes and migration status:
```powershell
php artisan route:list
php artisan migrate:status
```

Run frontend production build check:
```powershell
npm run build
```

---

## Troubleshooting (Windows / XAMPP)

- **MySQL Connection Refused (`127.0.0.1:3306`):** Ensure MySQL/MariaDB is running in XAMPP Control Panel before running `php artisan migrate` or `php artisan serve`.
- **`Unknown collation: 'utf8mb4_0900_ai_ci'` on MariaDB 10.4:** `config/database.php` is pre-configured with `utf8mb4_unicode_ci` for XAMPP MariaDB compatibility.
- **401 Unauthorized after seeding:** Log out and log back in so the frontend receives a fresh Sanctum token from the new database.
- **File Upload Rejected:** Confirm the file extension is `.pdf`, `.doc`, or `.docx`, file size is ≤ 5 MB, and PHP `upload_max_filesize` / `post_max_size` in `C:\xampp\php\php.ini` are at least `10M`.
