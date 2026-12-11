import { useEffect, useState } from 'react';
import { Bell, CheckCheck, Loader2 } from 'lucide-react';
import ShellLayout from '../../components/ShellLayout';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

export default function CitizenNotificationsPage() {
  const { token } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [marking, setMarking] = useState(false);

  async function loadNotifications() {
    if (!token) return;
    setLoading(true);
    try {
      const res = await apiFetch('/api/notifications', { token });
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotifications();
  }, [token]);

  async function handleMarkAllRead() {
    setMarking(true);
    try {
      await apiFetch('/api/notifications/read-all', { method: 'PATCH', token });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark read:', err);
    } finally {
      setMarking(false);
    }
  }

  return (
    <ShellLayout unreadCount={unreadCount}>
      <div className="flex items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Notifications</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time status updates for your reported civic issues.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            disabled={marking}
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl bg-[#0f7686] text-white hover:bg-[#0d6472] transition disabled:opacity-60"
          >
            <CheckCheck className="w-4 h-4" />
            Mark all read
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5">
        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#0f7686]" />
            Loading notifications...
          </div>
        ) : notifications.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No notifications yet.
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  n.is_read
                    ? 'bg-slate-50/40 border-slate-200/70'
                    : 'bg-teal-50/50 border-[#0f7686]/30'
                }`}
              >
                <div className="w-8 h-8 rounded-full bg-[#0f7686]/10 text-[#0f7686] flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-800">{n.message}</p>
                  <div className="text-xs text-slate-500 mt-1 flex items-center gap-3">
                    <span>{new Date(n.created_at).toLocaleString()}</span>
                    {n.cluster?.ticket_code && (
                      <span className="font-mono text-[#0f7686]">#{n.cluster.ticket_code}</span>
                    )}
                  </div>
                </div>
                {!n.is_read && (
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 mt-2 shrink-0" />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </ShellLayout>
  );
}
