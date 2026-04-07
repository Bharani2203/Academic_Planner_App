import { useState, useEffect } from "react";
import { 
  Bell, 
  CheckCheck, 
  Clock, 
  BookOpen, 
  GraduationCap, 
  AlertCircle, 
  Trophy,
  MoreVertical,
  X,
  Loader2
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { motion, AnimatePresence } from "motion/react";
import api from "../services/api";

export default function Notifications() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await api.get("/notifications");
      setNotifications(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkRead = async (id: number) => {
    try {
      await api.patch(`/notifications/${id}`);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: 1 } : n));
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.post("/notifications/read-all");
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
    } catch (err) {
      console.error(err);
    }
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const getIcon = (title: string) => {
    if (title.toLowerCase().includes("assignment")) return <BookOpen size={20} className="text-blue-500" />;
    if (title.toLowerCase().includes("exam")) return <GraduationCap size={20} className="text-red-500" />;
    if (title.toLowerCase().includes("grade")) return <Trophy size={20} className="text-amber-500" />;
    return <AlertCircle size={20} className="text-indigo-500" />;
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div className="flex flex-col">
          <h2 className="text-2xl font-bold text-slate-900">Notifications</h2>
          <p className="text-sm text-slate-500 font-medium">Stay updated with your academic activities</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-indigo-50 px-4 py-2 rounded-xl border border-indigo-100">
            <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
            <span className="text-xs font-bold text-indigo-600">{unreadCount} unread</span>
          </div>
          <button 
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-100 rounded-xl text-xs font-bold text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckCheck size={16} />
            Mark all as read
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="animate-spin text-indigo-600" size={32} />
          </div>
        ) : notifications.length === 0 ? (
          <div className="bg-white p-20 rounded-3xl border border-slate-100 shadow-sm flex flex-col items-center justify-center text-slate-400">
            <Bell size={64} className="mb-6 opacity-10" />
            <h3 className="text-lg font-bold text-slate-900 mb-2">All caught up!</h3>
            <p className="text-sm font-medium">No new notifications at the moment</p>
          </div>
        ) : (
          <AnimatePresence>
            {notifications.map((notification, i) => (
              <motion.div
                key={notification.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => !notification.is_read && handleMarkRead(notification.id)}
                className={cn(
                  "group relative bg-white p-6 rounded-3xl border transition-all cursor-pointer",
                  notification.is_read 
                    ? "border-slate-100 opacity-70" 
                    : "border-indigo-100 shadow-md shadow-indigo-500/5 ring-1 ring-indigo-500/10"
                )}
              >
                <div className="flex gap-5">
                  <div className={cn(
                    "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-colors",
                    notification.is_read ? "bg-slate-50" : "bg-indigo-50"
                  )}>
                    {getIcon(notification.title)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <h4 className={cn(
                        "text-sm font-bold truncate pr-4",
                        notification.is_read ? "text-slate-600" : "text-slate-900"
                      )}>
                        {notification.title}
                      </h4>
                      <span className="text-[10px] font-bold text-slate-400 whitespace-nowrap">
                        {format(parseISO(notification.timestamp), "h:mm a")}
                      </span>
                    </div>
                    <p className={cn(
                      "text-sm leading-relaxed",
                      notification.is_read ? "text-slate-400" : "text-slate-600"
                    )}>
                      {notification.message}
                    </p>
                    <div className="flex items-center gap-4 mt-4">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400">
                        <Clock size={12} />
                        {format(parseISO(notification.timestamp), "MMM d, yyyy")}
                      </div>
                      {!notification.is_read && (
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-indigo-500">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                          New
                        </div>
                      )}
                    </div>
                  </div>
                  <button className="p-2 text-slate-300 hover:text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity">
                    <MoreVertical size={18} />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(" ");
}
