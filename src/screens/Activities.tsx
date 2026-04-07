import React, { useState, useEffect } from "react";
import { 
  CheckCircle2, 
  Plus, 
  Search, 
  Filter, 
  MoreVertical, 
  Clock, 
  Calendar as CalendarIcon,
  X,
  Save,
  Loader2,
  Coffee,  Utensils,
  Dumbbell,
  Book,
  Moon,
  Sun,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { format, addDays, subDays, isSameDay } from "date-fns";
import { motion, AnimatePresence } from "motion/react";
import api from "../services/api";

const ACTIVITY_ICONS: Record<string, any> = {
  "Breakfast": Coffee,
  "Lunch": Utensils,
  "Workout": Dumbbell,
  "Reading": Book,
  "Sleep": Moon,
  "Morning Routine": Sun,
};

export default function Activities() {
  return <ActivityFeed />;
}

export function ActivityFeed() {
  const [activities, setActivities] = useState<any[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newActivityName, setNewActivityName] = useState("");
  const [activitySchedule, setActivitySchedule] = useState<"TODAY" | "REPEAT">("TODAY");
  const [repeatDays, setRepeatDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 7]); // 1=Mon .. 7=Sun
  const [submitting, setSubmitting] = useState(false);

  const WEEKDAYS = [
    { id: 1, label: "Mon" },
    { id: 2, label: "Tue" },
    { id: 3, label: "Wed" },
    { id: 4, label: "Thu" },
    { id: 5, label: "Fri" },
    { id: 6, label: "Sat" },
    { id: 7, label: "Sun" },
  ];

  const formatRepeatLabel = (activity: any) => {
    const mask = typeof activity?.repeat_days_mask === "number" ? activity.repeat_days_mask : null;
    if (!mask) return "Today only";
    if (mask === 127) return "Daily";
    const days = WEEKDAYS.filter((d) => (mask & (1 << (d.id - 1))) !== 0).map((d) => d.label).join(", ");
    return days ? `Repeats: ${days}` : "Repeats";
  };

  useEffect(() => {
    fetchActivities();
  }, [selectedDate]);

  const fetchActivities = async () => {
    try {
      const res = await api.get(`/activities?date=${format(selectedDate, "yyyy-MM-dd")}`);
      setActivities(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleActivity = async (id: number) => {
    try {
      await api.post(`/activities/toggle/${id}`);
      setActivities(prev => prev.map(a => a.id === id ? { ...a, completed: 1 - a.completed } : a));
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newActivityName.trim()) return;
    setSubmitting(true);
    try {
      const dateIso = format(selectedDate, "yyyy-MM-dd");
      if (activitySchedule === "TODAY") {
        await api.post("/activities", {
          name: newActivityName,
          date: dateIso,
          repeat: "ONCE",
        });
      } else {
        await api.post("/activities", {
          name: newActivityName,
          date: dateIso,
          startDate: dateIso,
          repeat: "WEEKLY",
          daysOfWeek: repeatDays,
        });
      }
      setNewActivityName("");
      setIsAddModalOpen(false);
      setActivitySchedule("TODAY");
      setRepeatDays([1, 2, 3, 4, 5, 6, 7]);
      fetchActivities();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const completedCount = activities.filter(a => a.completed).length;
  const progress = activities.length > 0 ? (completedCount / activities.length) * 100 : 0;

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col">
          <h2 className="text-2xl font-bold text-slate-900">Daily Activities</h2>
          <p className="text-sm text-slate-500 font-medium">Track your habits and maintain a healthy academic lifestyle</p>
        </div>
        <div className="flex items-center gap-2 bg-white p-1 rounded-2xl border border-slate-100 shadow-sm">
          <button 
            onClick={() => setSelectedDate(subDays(selectedDate, 1))}
            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
          >
            <ChevronLeft size={20} />
          </button>
          <div className="px-4 py-2 text-xs font-bold text-slate-600">
            {isSameDay(selectedDate, new Date()) ? "Today" : format(selectedDate, "MMM d, yyyy")}
          </div>
          <button 
            onClick={() => setSelectedDate(addDays(selectedDate, 1))}
            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      {/* Progress Card */}
      <div className="bg-indigo-600 p-8 rounded-[40px] shadow-xl shadow-indigo-200 text-white relative overflow-hidden">
        <div className="relative z-10 flex items-center justify-between">
          <div>
            <h3 className="text-2xl font-bold mb-2">Daily Progress</h3>
            <p className="text-indigo-100 text-sm font-medium">
              {completedCount} of {activities.length} activities completed
            </p>
          </div>
          <div className="text-right">
            <div className="text-4xl font-bold mb-1">{Math.round(progress)}%</div>
            <div className="text-[10px] font-bold text-indigo-200 uppercase tracking-widest">Completed</div>
          </div>
        </div>
        <div className="mt-8 h-3 bg-white/20 rounded-full overflow-hidden relative z-10">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 1, ease: "easeOut" }}
            className="h-full bg-white rounded-full"
          />
        </div>
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-white/10 rounded-full blur-3xl"></div>
      </div>

      {/* Activity List */}
      <div className="space-y-4">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="animate-spin text-indigo-600" size={32} />
          </div>
        ) : activities.length === 0 ? (
          <div className="bg-white p-20 rounded-3xl border border-slate-100 shadow-sm flex flex-col items-center justify-center text-slate-400">
            <CheckCircle2 size={64} className="mb-6 opacity-10" />
            <h3 className="text-lg font-bold text-slate-900 mb-2">No activities scheduled</h3>
            <p className="text-sm font-medium">Add some daily habits to track your progress</p>
          </div>
        ) : (
          <AnimatePresence>
            {activities.map((activity, i) => {
              const Icon = ACTIVITY_ICONS[activity.name] || CheckCircle2;
              return (
                <motion.div
                  key={activity.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  onClick={() => handleToggleActivity(activity.id)}
                  className={cn(
                    "group flex items-center gap-6 p-6 bg-white rounded-[32px] border transition-all cursor-pointer",
                    activity.completed 
                      ? "border-emerald-100 opacity-70" 
                      : "border-slate-100 hover:shadow-lg hover:shadow-slate-200/50"
                  )}
                >
                  <div className={cn(
                    "w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 transition-colors",
                    activity.completed ? "bg-emerald-50 text-emerald-600" : "bg-slate-50 text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-600"
                  )}>
                    <Icon size={28} />
                  </div>
                  <div className="flex-1">
                    <h4 className={cn(
                      "text-lg font-bold transition-all",
                      activity.completed ? "text-slate-400 line-through" : "text-slate-900"
                    )}>
                      {activity.name}
                    </h4>
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">
                      {formatRepeatLabel(activity)}
                    </p>
                  </div>
                  <div className={cn(
                    "w-8 h-8 rounded-full border-2 flex items-center justify-center transition-all",
                    activity.completed 
                      ? "bg-emerald-500 border-emerald-500 text-white" 
                      : "border-slate-200 bg-white group-hover:border-indigo-400"
                  )}>
                    {activity.completed && <CheckCircle2 size={20} />}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      <button 
        onClick={() => setIsAddModalOpen(true)}
        className="w-full py-6 border-2 border-dashed border-slate-200 rounded-[32px] text-sm font-bold text-slate-400 hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50/30 transition-all flex items-center justify-center gap-3"
      >
        <Plus size={20} /> Add New Activity
      </button>

      {/* Add Activity Modal */}
      <AnimatePresence>
        {isAddModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddModalOpen(false)}
              className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="fixed inset-0 m-auto w-full max-w-lg h-fit bg-white rounded-[40px] shadow-2xl z-50 p-10 overflow-hidden"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
                    <Plus size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">Add Activity</h3>
                    <p className="text-sm text-slate-500">Track a new daily habit</p>
                  </div>
                </div>
                <button onClick={() => setIsAddModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all">
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleAddActivity} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 ml-1">Activity Name</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={newActivityName}
                    onChange={e => setNewActivityName(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    placeholder="e.g. Morning Jog, Meditation..."
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 ml-1">Schedule</label>
                  <div className="flex bg-slate-50 p-1.5 rounded-2xl border border-slate-100 shadow-sm">
                    <button
                      type="button"
                      onClick={() => setActivitySchedule("TODAY")}
                      className={cn(
                        "flex-1 px-4 py-2.5 rounded-xl text-sm font-bold transition-all",
                        activitySchedule === "TODAY" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
                      )}
                    >
                      Only today
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivitySchedule("REPEAT")}
                      className={cn(
                        "flex-1 px-4 py-2.5 rounded-xl text-sm font-bold transition-all",
                        activitySchedule === "REPEAT" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
                      )}
                    >
                      Repeat
                    </button>
                  </div>
                </div>

                {activitySchedule === "REPEAT" && (
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 ml-1">Repeat on</label>
                    <div className="grid grid-cols-7 gap-2">
                      {WEEKDAYS.map((day) => {
                        const isSelected = repeatDays.includes(day.id);
                        return (
                          <button
                            key={day.id}
                            type="button"
                            onClick={() =>
                              setRepeatDays((prev) =>
                                prev.includes(day.id) ? prev.filter((d) => d !== day.id) : [...prev, day.id].sort((a, b) => a - b)
                              )
                            }
                            className={cn(
                              "py-2 rounded-xl text-xs font-bold border transition-all",
                              isSelected
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-600"
                            )}
                          >
                            {day.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-slate-500 font-medium">
                      This activity will automatically appear on the selected days.
                    </p>
                  </div>
                )}

                <div className="pt-4 flex gap-4">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 className="animate-spin" size={20} /> : <><Save size={20} /> Save Activity</>}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-4 rounded-2xl transition-all"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(" ");
}
