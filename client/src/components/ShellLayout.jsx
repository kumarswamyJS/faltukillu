import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  FilePlus2,
  Flame,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MapPin,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  User,
  Users,
  Building2,
  FileBarChart2,
  Loader2,
  Leaf,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL, subscribeColdStart } from '../lib/api';
import { DavangereCrest } from './CivicArtwork';

const CITIZEN_NAV = [
  { id: 'dashboard', path: '/citizen/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'report', path: '/citizen/report', label: 'Report Complaint', icon: FilePlus2 },
  { id: 'my-complaints', path: '/citizen/my-complaints', label: 'My Complaints', icon: ListChecks },
  { id: 'track', path: '/citizen/track', label: 'Track Status', icon: Search },
  { id: 'analytics', path: '/citizen/analytics', label: 'View Analytics', icon: TrendingUp },
  { id: 'notifications', path: '/citizen/notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', path: '/citizen/profile', label: 'Profile', icon: User },
];

const OFFICIAL_NAV = [
  { id: 'dashboard', path: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'manage', path: '/admin/complaints', label: 'Manage Complaints', icon: ListChecks },
  { id: 'map', path: '/admin/map-analytics', label: 'Map & Analytics', icon: MapPin },
  { id: 'hotspots', path: '/admin/hotspots', label: 'Hotspot Analysis', icon: Flame },
  { id: 'departments', path: '/admin/departments', label: 'Departments', icon: Building2 },
  { id: 'users', path: '/admin/users', label: 'Users', icon: Users },
  { id: 'reports', path: '/admin/reports', label: 'Reports', icon: FileBarChart2 },
  { id: 'settings', path: '/admin/settings', label: 'Settings', icon: Settings },
];

export default function ShellLayout({
  activeTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  unreadCount: propUnreadCount,
  children,
}) {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [coldStarting, setColdStarting] = useState(false);
  const [now, setNow] = useState(new Date());
  const [fetchedUnread, setFetchedUnread] = useState(0);

  const isOfficial = user?.role === 'official';
  const navItems = isOfficial ? OFFICIAL_NAV : CITIZEN_NAV;
  const unreadCount = propUnreadCount !== undefined ? propUnreadCount : fetchedUnread;

  useEffect(() => {
    const unsub = subscribeColdStart(setColdStarting);
    return unsub;
  }, []);

  // Automatic /health retry while Render cold-start banner is visible
  useEffect(() => {
    if (!coldStarting) return;
    let active = true;
    const pingHealth = () => {
      fetch(`${API_BASE_URL}/health`)
        .then((res) => {
          if (res.ok && active) setColdStarting(false);
        })
        .catch(() => {});
    };
    const interval = setInterval(pingHealth, 3500);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [coldStarting]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (isOfficial || !token || propUnreadCount !== undefined) return;
    let active = true;
    fetch(`${API_BASE_URL}/api/notifications`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((res) => {
        if (active && res) setFetchedUnread(res.unreadCount || 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOfficial, token, propUnreadCount, location.pathname]);

  function handleNavClick(item) {
    if (item.path) {
      navigate(item.path);
    } else {
      onSelectTab?.(item.id);
    }
  }

  return (
    <div className="min-h-screen flex bg-[#f3f7f9] text-slate-800">
      {/* Left Dark-Teal Sidebar */}
      <aside className="w-64 shrink-0 bg-[#052c36] text-white flex-col justify-between hidden lg:flex">
        <div>
          <div className="px-6 pt-6 pb-4 flex flex-col items-center border-b border-white/10">
            <DavangereCrest className="w-28 h-14 mb-2" />
            <h2 className="text-xl font-bold tracking-tight">Davangere</h2>
            <p className="text-[11px] text-teal-200/80">Smart City, Better Tomorrow</p>
          </div>

          <nav className="px-3 py-4 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.path
                ? location.pathname === item.path
                : activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item)}
                  title={item.label}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#0f7686] text-white shadow-sm'
                      : 'text-teal-100/85 hover:bg-[#083844] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'notifications' && unreadCount > 0 && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-500 text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={logout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-teal-100/85 hover:bg-rose-500/20 hover:text-rose-200 transition mt-2"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Logout</span>
            </button>
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="px-5 pb-5 pt-3 flex flex-col items-center text-center border-t border-white/10">
          <DavangereCrest className="w-32 h-14 opacity-70 mb-2" />
          {isOfficial ? (
            <div className="w-full bg-[#083844] rounded-xl px-3 py-2 text-xs">
              <div className="flex items-center justify-center gap-1.5 text-emerald-300 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                System Online
              </div>
              <div className="text-teal-200/70 mt-0.5 text-[11px]">
                {now.toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}{' '}
                •{' '}
                {now.toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false,
                })}
              </div>
            </div>
          ) : (
            <div className="text-xs text-teal-100/80 flex flex-col items-center gap-1">
              <Leaf className="w-4 h-4 text-emerald-400" />
              <span>Together for a</span>
              <span className="font-semibold text-white">Cleaner &amp; Greener Davangere</span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-slate-200/80 px-4 lg:px-7 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-4 min-w-0">
            {isOfficial && (
              <h1 className="text-sm lg:text-base font-bold text-slate-800 truncate hidden sm:block">
                Intelligent Civic Complaint Intelligence and Prioritization System
              </h1>
            )}
            <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 shrink-0">
              <MapPin className="w-4 h-4 text-[#0f7686]" />
              <span>Davangere</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </div>
          </div>

          <div className="flex-1 max-w-md hidden md:block">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery || ''}
                onChange={(e) => onSearchChange?.(e.target.value)}
                placeholder={
                  isOfficial ? 'Search complaints, locations...' : 'Search complaints...'
                }
                className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-full focus:outline-none focus:ring-2 focus:ring-[#0f7686]/30 focus:border-[#0f7686]"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => !isOfficial && navigate('/citizen/notifications')}
              className="relative p-2 rounded-full hover:bg-slate-100 text-slate-600"
              title="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="w-8 h-8 rounded-full object-cover border border-slate-200"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#052c36] text-white flex items-center justify-center text-xs font-bold">
                  {isOfficial ? 'AD' : (user?.name?.[0] || 'C').toUpperCase()}
                </div>
              )}
              <div className="hidden sm:block text-left">
                <div className="text-xs font-semibold text-slate-800 leading-tight">
                  {isOfficial ? 'Admin' : user?.name || 'Citizen'}
                </div>
                <div className="text-[11px] text-slate-500 flex items-center gap-1">
                  {isOfficial && <ShieldCheck className="w-3 h-3 text-[#0f7686]" />}
                  <span>{isOfficial ? 'Official' : 'Citizen'}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="lg:hidden text-xs text-rose-600 font-medium ml-2"
              >
                Logout
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Nav Bar */}
        <div className="lg:hidden bg-white border-b border-slate-200 px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
          {navItems.map((item) => {
            const active = location.pathname === item.path;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item)}
                className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium ${
                  active ? 'bg-[#0f7686] text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Render Cold-Start Wake-Up Banner */}
        {coldStarting && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex items-center justify-center gap-2.5 text-xs sm:text-sm text-amber-800">
            <Loader2 className="w-4 h-4 animate-spin text-amber-600 shrink-0" />
            <span>
              Waking up the Davangere AI Backend on Render (free tier cold start). This may take a
              few seconds...
            </span>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
