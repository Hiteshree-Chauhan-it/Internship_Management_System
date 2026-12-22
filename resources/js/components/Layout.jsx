import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate, Link } from 'react-router-dom';
import {
    LayoutDashboard,
    FilePlus2,
    ClipboardList,
    Bell,
    LogOut,
    Menu,
    X,
    FolderKanban,
    Users,
    FileCheck2,
    GraduationCap,
    BarChart3,
    FileSpreadsheet,
    CalendarCheck2,
    UserCircle,
    UserPlus,
    UserCheck,
    Building2,
    ListChecks,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { api } from '../api';

const NAV_BY_ROLE = {
    student: [
        { label: 'Dashboard', to: '/student/dashboard', icon: LayoutDashboard },
        { label: 'Internship Request', to: '/student/request', icon: FilePlus2 },
        { label: 'Weekly Reports', to: '/student/reports', icon: ClipboardList },
        { label: 'Attendance', to: '/student/attendance', icon: CalendarCheck2 },
        { label: 'Notifications', to: '/notifications', icon: Bell },
        { label: 'Profile', to: '/profile', icon: UserCircle },
    ],
    admin: [
        { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
        { label: 'Internship Requests', to: '/admin/requests', icon: FileCheck2 },
        { label: 'Projects & Guides', to: '/admin/projects', icon: FolderKanban },
        { label: 'Company Partners', to: '/admin/company-partners', icon: Building2 },
        { label: 'Student & Guide Records', to: '/admin/records', icon: Users },
        { label: 'Notifications', to: '/notifications', icon: Bell },
    ],
    guide: [
        { label: 'Assigned Projects', to: '/guide/projects', icon: FolderKanban },
        { label: 'Weekly Tasks', to: '/guide/weekly-tasks', icon: ListChecks },
        { label: 'Attendance', to: '/guide/attendance', icon: CalendarCheck2 },
        { label: 'Notifications', to: '/notifications', icon: Bell },
    ],
    hod: [
        { label: 'HOD Dashboard', to: '/hod/dashboard', icon: BarChart3 },
        { label: 'Allocation Reports', to: '/hod/allocations', icon: FileSpreadsheet },
        { label: 'Company Partners', to: '/hod/company-partners', icon: Building2 },
        { label: 'Add Students', to: '/hod/add-students', icon: UserPlus },
        { label: 'Add Guide', to: '/hod/add-guides', icon: UserCheck },
        { label: 'Notifications', to: '/notifications', icon: Bell },
    ],
};

const ROLE_LABELS = {
    student: 'Student Portal',
    admin: 'Admin / T&P Cell',
    guide: 'Faculty Guide',
    hod: 'Super Admin / HOD',
};

export default function Layout({ title, children }) {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [notifOpen, setNotifOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);

    useEffect(() => {
        if (!user) return;
        api.getNotifications(user).then(setNotifications).catch(() => {});
    }, [user]);

    const unreadCount = notifications.filter((n) => !n.read).length;
    const navItems = NAV_BY_ROLE[user?.role] || [];

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const handleMarkRead = async (id) => {
        await api.markNotificationRead(id);
        setNotifications((prev) =>
            prev.map((n) => (n.id === id ? { ...n, read: true } : n))
        );
    };

    const SidebarContent = () => (
        <div className="flex flex-col h-full bg-white border-r border-slate-200">
            {/* Portal Brand */}
            <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-200 shrink-0">
                <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <GraduationCap className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">Internship Portal</p>
                    <p className="text-xs text-slate-500 truncate">{ROLE_LABELS[user?.role]}</p>
                </div>
            </div>

            {/* Navigation Links */}
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            onClick={() => setSidebarOpen(false)}
                            className={({ isActive }) =>
                                `flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${isActive
                                    ? 'bg-indigo-50 text-indigo-700'
                                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                }`
                            }
                        >
                            <span className="flex items-center gap-3">
                                <Icon className="w-4 h-4 shrink-0" />
                                <span>{item.label}</span>
                            </span>
                            {item.to === '/notifications' && unreadCount > 0 && (
                                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-indigo-600 text-white">
                                    {unreadCount}
                                </span>
                            )}
                        </NavLink>
                    );
                })}
            </nav>

            {/* User Profile Section & Logout */}
            <div className="p-3 border-t border-slate-200 bg-slate-50/70">
                <Link
                    to="/profile"
                    onClick={() => setSidebarOpen(false)}
                    className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-slate-100 transition-colors"
                >
                    <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-sm font-semibold shrink-0">
                        {user?.name?.charAt(0) || 'U'}
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900 truncate">{user?.name}</p>
                        <p className="text-xs text-slate-500 truncate">
                            {user?.role === 'hod' ? 'Information Technology' : user?.department}
                        </p>
                    </div>
                </Link>
                <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-2 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors cursor-pointer"
                >
                    <LogOut className="w-4 h-4" />
                    <span>Logout</span>
                </button>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-slate-50 flex">
            {/* Desktop Sidebar */}
            <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
                <SidebarContent />
            </aside>

            {/* Mobile Sidebar Overlay */}
            {sidebarOpen && (
                <div className="fixed inset-0 z-40 lg:hidden flex">
                    <div
                        className="fixed inset-0 bg-slate-900/40"
                        onClick={() => setSidebarOpen(false)}
                    />
                    <div className="relative w-64 max-w-xs h-full z-50">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(false)}
                            className="absolute top-4 right-3 p-1.5 rounded-md text-slate-500 hover:bg-slate-100 lg:hidden"
                            aria-label="Close sidebar"
                        >
                            <X className="w-5 h-5" />
                        </button>
                        <SidebarContent />
                    </div>
                </div>
            )}

            {/* Main Column */}
            <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
                {/* Top Navbar */}
                <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(true)}
                            className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                            aria-label="Open menu"
                        >
                            <Menu className="w-5 h-5" />
                        </button>
                        <h1 className="text-lg font-semibold text-slate-900 truncate">
                            {title || 'Dashboard'}
                        </h1>
                    </div>

                    <div className="flex items-center gap-3">
                        {/* Notification Bell + Panel */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setNotifOpen((prev) => !prev)}
                                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                                aria-label="Notifications"
                            >
                                <Bell className="w-5 h-5" />
                                {unreadCount > 0 && (
                                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-indigo-600" />
                                )}
                            </button>

                            {notifOpen && (
                                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-slate-200 shadow-lg z-40 overflow-hidden">
                                    <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                                        <span className="text-sm font-semibold text-slate-900">
                                            Notifications ({unreadCount} unread)
                                        </span>
                                        <Link
                                            to="/notifications"
                                            onClick={() => setNotifOpen(false)}
                                            className="text-xs font-medium text-indigo-600 hover:underline"
                                        >
                                            View all
                                        </Link>
                                    </div>
                                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                                        {notifications.length === 0 ? (
                                            <p className="p-4 text-sm text-slate-500 text-center">
                                                No notifications yet.
                                            </p>
                                        ) : (
                                            notifications.slice(0, 5).map((n) => (
                                                <div
                                                    key={n.id}
                                                    onClick={() => handleMarkRead(n.id)}
                                                    className={`px-4 py-3 text-sm cursor-pointer hover:bg-slate-50 ${!n.read ? 'bg-indigo-50/40' : ''
                                                        }`}
                                                >
                                                    <div className="flex items-start justify-between gap-2">
                                                        <p className="font-medium text-slate-800">{n.title}</p>
                                                        {!n.read && (
                                                            <span className="w-2 h-2 mt-1.5 rounded-full bg-indigo-600 shrink-0" />
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                                                        {n.message}
                                                    </p>
                                                    <p className="text-[11px] text-slate-400 mt-1">{n.createdAt}</p>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Topbar User Badge */}
                        <Link
                            to="/profile"
                            className="hidden sm:flex items-center gap-2 pl-3 border-l border-slate-200 hover:opacity-80 transition-opacity"
                        >
                            <div className="text-right">
                                <p className="text-xs font-medium text-slate-900">{user?.name}</p>
                                <p className="text-[11px] text-slate-500 uppercase">{user?.role}</p>
                            </div>
                        </Link>
                    </div>
                </header>

                {/* Main Content Area */}
                <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
                    {children}
                </main>
            </div>
        </div>
    );
}
