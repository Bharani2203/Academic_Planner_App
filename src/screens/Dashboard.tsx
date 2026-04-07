import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { 
  ClipboardList, 
  GraduationCap, 
  AlertCircle, 
  Trophy, 
  CheckCircle2, 
  Clock, 
  MoreVertical,
  ChevronRight,
  ArrowUpRight
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { motion } from "motion/react";
import api from "../services/api";
import {
  differenceInCalendarDays,
  endOfDay,
  format,
  isAfter,
  isBefore,
  isPast,
  isWithinInterval,
  parseISO,
  startOfDay,
  subDays,
  subYears,
} from "date-fns";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const COLORS = ["#6366f1", "#ef4444", "#e2e8f0"];

export default function Dashboard() {
  const navigate = useNavigate();
  const taskFeedRef = useRef<HTMLDivElement | null>(null);

  const [assignments, setAssignments] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("TODO");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyFilterActive, setHistoryFilterActive] = useState(false);
  const [rangeError, setRangeError] = useState<string | null>(null);

  const createDefaultRange = () => {
    const now = new Date();
    return {
      from: startOfDay(subDays(now, 6)),
      to: endOfDay(now),
    };
  };

  const [taskDateRange, setTaskDateRange] = useState<{ from: Date; to: Date }>(() => createDefaultRange());
  const [rangeDraft, setRangeDraft] = useState<{ from: string; to: string }>(() => {
    const range = createDefaultRange();
    return {
      from: format(range.from, "yyyy-MM-dd"),
      to: format(range.to, "yyyy-MM-dd"),
    };
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [assignmentsRes, examsRes] = await Promise.all([
        api.get("/assignments/history"),
        api.get("/exams")
      ]);
      setAssignments(assignmentsRes.data);
      setExams(examsRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (id: number, currentStatus: string) => {
    const newStatus = currentStatus === "DONE" ? "TODO" : "DONE";
    try {
      await api.patch(`/assignments/${id}`, { status: newStatus });
      setAssignments(prev =>
        prev.map(a =>
          a.id === id
            ? {
                ...a,
                status: newStatus,
                is_archived: newStatus === "DONE",
                completed_date: newStatus === "DONE" ? format(new Date(), "yyyy-MM-dd") : null,
              }
            : a
        )
      );
    } catch (err) {
      console.error(err);
    }
  };

  const activeAssignments = assignments.filter((a) => !a?.is_archived);

  const isCompletedStatus = (status: unknown) => {
    const normalized = String(status ?? "").trim().toUpperCase();
    return normalized === "DONE" || normalized === "COMPLETED";
  };

  const isOverdueAssignment = (assignment: any) => {
    if (!assignment?.end_date) return false;
    const due = parseISO(assignment.end_date);
    if (Number.isNaN(due.getTime())) return false;
    return !isCompletedStatus(assignment.status) && isPast(endOfDay(due));
  };

  const getCompletionDateForHistory = (assignment: any) => {
    if (!isCompletedStatus(assignment?.status)) return null;

    const todayIso = format(new Date(), "yyyy-MM-dd");
    const completedIso =
      typeof assignment?.completed_date === "string" && assignment.completed_date.trim()
        ? assignment.completed_date.trim()
        : null;

    const endIso = typeof assignment?.end_date === "string" && assignment.end_date.trim() ? assignment.end_date.trim() : null;
    const fallbackIso = endIso ? (endIso < todayIso ? endIso : todayIso) : todayIso;

    const completion = parseISO(completedIso ?? fallbackIso);
    if (Number.isNaN(completion.getTime())) return null;
    return completion;
  };

  const stats = {
    pending: activeAssignments.filter((a) => !isCompletedStatus(a?.status)).length,
    exams: exams.length,
    overdue: activeAssignments.filter((a) => isOverdueAssignment(a)).length,
    gpa: "3.8" // Mock GPA for now
  };

  const scrollToTaskFeed = () => {
    taskFeedRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const minSelectableDate = startOfDay(subYears(new Date(), 1));
  const minSelectableIso = format(minSelectableDate, "yyyy-MM-dd");
  const maxSelectableIso = format(new Date(), "yyyy-MM-dd");

  const parseAndValidateRange = (draft: { from: string; to: string }) => {
    if (!draft.from || !draft.to) return { range: null, error: "Pick both dates." as string | null };

    const from = startOfDay(parseISO(draft.from));
    const to = endOfDay(parseISO(draft.to));

    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return { range: null, error: "Invalid date." as string | null };
    }

    if (isBefore(to, from)) return { range: null, error: "'To' must be on/after 'From'." as string | null };

    if (isBefore(from, minSelectableDate)) {
      return {
        range: null,
        error: `Select dates within the last year (from ${format(minSelectableDate, "MMM d, yyyy")}).` as string | null,
      };
    }

    if (isAfter(to, endOfDay(new Date()))) {
      return { range: null, error: "'To' cannot be in the future." as string | null };
    }

    if (differenceInCalendarDays(to, from) > 366) {
      return { range: null, error: "Date range cannot exceed one year." as string | null };
    }

    return { range: { from, to }, error: null as string | null };
  };

  const openHistory = () => {
    const sourceRange = historyFilterActive ? taskDateRange : createDefaultRange();
    setRangeDraft({
      from: format(sourceRange.from, "yyyy-MM-dd"),
      to: format(sourceRange.to, "yyyy-MM-dd"),
    });
    setRangeError(null);
    setHistoryOpen(true);
  };

  const handleDraftChange = (nextDraft: { from: string; to: string }) => {
    setRangeDraft(nextDraft);
    setRangeError(parseAndValidateRange(nextDraft).error);
  };

  const applyDraftRange = () => {
    const { range, error } = parseAndValidateRange(rangeDraft);
    if (!range || error) {
      setRangeError(error ?? "Invalid date range.");
      return;
    }
    setTaskDateRange(range);
    setHistoryFilterActive(true);

    const dueAssignmentsInDraftRange = assignments.filter((a) => {
      if (!a?.end_date) return false;
      const due = parseISO(a.end_date);
      if (Number.isNaN(due.getTime())) return false;
      return isWithinInterval(due, { start: range.from, end: range.to });
    });

    const completedAssignmentsInDraftRange = assignments.filter((a) => {
      const completed = getCompletionDateForHistory(a);
      if (!completed) return false;
      return isWithinInterval(completed, { start: range.from, end: range.to });
    });

    if (completedAssignmentsInDraftRange.some((a) => isCompletedStatus(a?.status))) {
      setActiveTab("DONE");
    } else if (dueAssignmentsInDraftRange.some((a) => isOverdueAssignment(a))) {
      setActiveTab("OVERDUE");
    }

    setHistoryOpen(false);
  };

  const resetRange = () => {
    const range = createDefaultRange();
    setTaskDateRange(range);
    setHistoryFilterActive(false);
    setRangeDraft({
      from: format(range.from, "yyyy-MM-dd"),
      to: format(range.to, "yyyy-MM-dd"),
    });
    setRangeError(null);
    setHistoryOpen(false);
  };

  const dueAssignmentsInRange = assignments.filter((a) => {
    if (!a?.end_date) return false;
    const due = parseISO(a.end_date);
    if (Number.isNaN(due.getTime())) return false;
    return isWithinInterval(due, { start: taskDateRange.from, end: taskDateRange.to });
  });

  const completedAssignmentsInRange = assignments.filter((a) => {
    const completed = getCompletionDateForHistory(a);
    if (!completed) return false;
    return isWithinInterval(completed, { start: taskDateRange.from, end: taskDateRange.to });
  });

  const completedCount = historyFilterActive
    ? completedAssignmentsInRange.filter((a) => isCompletedStatus(a?.status)).length
    : assignments.filter((a) => isCompletedStatus(a?.status)).length;

  const overdueCount = historyFilterActive
    ? dueAssignmentsInRange.filter((a) => isOverdueAssignment(a)).length
    : assignments.filter((a) => isOverdueAssignment(a)).length;

  const remainingCount = historyFilterActive
    ? dueAssignmentsInRange.filter((a) => !isCompletedStatus(a?.status) && !isOverdueAssignment(a)).length
    : assignments.filter((a) => !isCompletedStatus(a?.status) && !isOverdueAssignment(a)).length;

  const totalForChart = completedCount + overdueCount + remainingCount;

  const completionPercent = totalForChart > 0 ? Math.round((completedCount / totalForChart) * 100) : 0;

  const weeklyProgressChartData =
    totalForChart === 0
      ? [{ name: "No data", value: 1 }]
      : [
          { name: "Completed", value: completedCount },
          { name: "Overdue", value: overdueCount },
          { name: "Remaining", value: remainingCount },
        ];

  const feedAssignments = historyFilterActive
    ? activeTab === "DONE"
      ? completedAssignmentsInRange
      : dueAssignmentsInRange
    : activeAssignments;

  const overdueInRangeCount = dueAssignmentsInRange.filter((a) => isOverdueAssignment(a)).length;

  const filteredTasks = feedAssignments.filter((a) => {
    if (activeTab === "OVERDUE") return isOverdueAssignment(a);
    if (activeTab === "DONE") return isCompletedStatus(a?.status);
    return a?.status === activeTab;
  });

  useEffect(() => {
    if (!historyFilterActive) return;
    if (filteredTasks.length > 0) return;

    if (completedAssignmentsInRange.length > 0 && activeTab !== "DONE") {
      setActiveTab("DONE");
      return;
    }

    if (overdueInRangeCount > 0 && activeTab !== "OVERDUE") {
      setActiveTab("OVERDUE");
    }
  }, [historyFilterActive, filteredTasks.length, completedAssignmentsInRange.length, overdueInRangeCount, activeTab]);

  return (
    <div className="space-y-8">
      {/* Header Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          {
            label: "Pending Assignments",
            value: stats.pending,
            icon: ClipboardList,
            color: "text-blue-600",
            bg: "bg-blue-50",
            onClick: () => {
              setHistoryFilterActive(false);
              setActiveTab("TODO");
              scrollToTaskFeed();
            },
          },
          {
            label: "Upcoming Exams",
            value: stats.exams,
            icon: GraduationCap,
            color: "text-indigo-600",
            bg: "bg-indigo-50",
            onClick: () => navigate("/exams"),
          },
          {
            label: "Overdue Tasks",
            value: stats.overdue,
            icon: AlertCircle,
            color: "text-red-600",
            bg: "bg-red-50",
            onClick: () => {
              setHistoryFilterActive(false);
              setActiveTab("OVERDUE");
              scrollToTaskFeed();
            },
          },
          { label: "Current GPA", value: stats.gpa, icon: Trophy, color: "text-amber-600", bg: "bg-amber-50" },
        ].map((stat, i) => (
          stat.onClick ? (
            <motion.button
              key={i}
              type="button"
              onClick={stat.onClick}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="group text-left bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-200"
            >
              <div className="flex items-center justify-between mb-3">
                <div className={stat.bg + " p-2.5 rounded-xl " + stat.color}>
                  <stat.icon size={20} />
                </div>
                <span className="text-slate-400 group-hover:text-slate-600">
                  <ChevronRight size={16} />
                </span>
              </div>
              <div className="text-xl font-bold text-slate-900">{stat.value}</div>
              <div className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">{stat.label}</div>
            </motion.button>
          ) : (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between mb-3">
                <div className={stat.bg + " p-2.5 rounded-xl " + stat.color}>
                  <stat.icon size={20} />
                </div>
                <button className="text-slate-400 hover:text-slate-600">
                  <MoreVertical size={16} />
                </button>
              </div>
              <div className="text-xl font-bold text-slate-900">{stat.value}</div>
              <div className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">{stat.label}</div>
            </motion.div>
          )
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Progress Charts */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
            <div className="flex items-start justify-between mb-6 gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Weekly Progress</h3>
                <div className="mt-1 text-[11px] text-slate-500 font-bold uppercase tracking-wider">
                  {historyFilterActive
                    ? `${format(taskDateRange.from, "MMM d, yyyy")} to ${format(taskDateRange.to, "MMM d, yyyy")}`
                    : "All tasks"}
                </div>
              </div>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => (historyOpen ? setHistoryOpen(false) : openHistory())}
                  className={cn(
                    "px-3 py-2 rounded-xl text-xs font-bold border transition-colors",
                    historyOpen
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  )}
                >
                  <span className="flex items-center gap-2">
                    History
                    {historyFilterActive && <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>}
                  </span>
                </button>

                {historyOpen && (
                  <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-2xl border border-slate-200 shadow-lg p-4 z-20">
                    <div className="text-xs font-bold text-slate-900 mb-3">Select date range</div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          From
                        </label>
                        <input
                          type="date"
                          value={rangeDraft.from}
                          min={minSelectableIso}
                          max={maxSelectableIso}
                          onChange={(e) => handleDraftChange({ ...rangeDraft, from: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          To
                        </label>
                        <input
                          type="date"
                          value={rangeDraft.to}
                          min={minSelectableIso}
                          max={maxSelectableIso}
                          onChange={(e) => handleDraftChange({ ...rangeDraft, to: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                        />
                      </div>
                    </div>

                    {rangeError && <div className="mt-3 text-xs font-medium text-red-600">{rangeError}</div>}
                    {!rangeError && (
                      <div className="mt-3 text-[11px] text-slate-500 font-medium">Supports up to 1 year of history.</div>
                    )}

                    <div className="mt-4 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={resetRange}
                        className="text-xs font-bold text-slate-500 hover:text-slate-700"
                      >
                        Reset
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setHistoryOpen(false)}
                          className="px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={applyDraftRange}
                          disabled={!!rangeError}
                          className={cn(
                            "px-3 py-2 rounded-xl text-xs font-bold transition-colors",
                            rangeError ? "bg-slate-200 text-slate-400 cursor-not-allowed" : "bg-indigo-600 text-white hover:bg-indigo-700"
                          )}
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="h-48 min-h-48 relative">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                <PieChart>
                  <Pie
                    data={weeklyProgressChartData}
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {weeklyProgressChartData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.name === "No data" ? "#e2e8f0" : COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-bold text-slate-900">
                  {completionPercent}%
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Done</span>
              </div>
            </div>
            <div className="mt-6 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-indigo-500"></div>
                  <span className="text-slate-500">Completed</span>
                </div>
                <span className="font-bold text-slate-900">{completedCount}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-red-500"></div>
                  <span className="text-slate-500">Overdue</span>
                </div>
                <span className="font-bold text-slate-900">{overdueCount}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-slate-200"></div>
                  <span className="text-slate-500">Remaining</span>
                </div>
                <span className="font-bold text-slate-900">{remainingCount}</span>
              </div>
            </div>
          </div>

          <div className="bg-indigo-600 p-8 rounded-3xl shadow-lg shadow-indigo-200 text-white relative overflow-hidden group">
            <div className="relative z-10">
              <h3 className="text-lg font-bold mb-2">Study Smart with AI</h3>
              <p className="text-indigo-100 text-sm mb-6 leading-relaxed">Let our AI analyze your schedule and optimize your study sessions.</p>
              <button className="bg-white text-indigo-600 px-6 py-3 rounded-2xl font-bold text-sm flex items-center gap-2 hover:bg-indigo-50 transition-colors">
                Try AI Tutor
                <ArrowUpRight size={18} />
              </button>
            </div>
            <div className="absolute -right-4 -bottom-4 w-32 h-32 bg-white/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500"></div>
          </div>
        </div>

        {/* Task Feed */}
        <div
          ref={taskFeedRef}
          className="lg:col-span-2 bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden flex flex-col"
        >
          <div className="p-6 border-b border-slate-50 flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900">Task Feed</h3>
            <div className="flex items-center gap-3">
              {historyFilterActive && (
                <button
                  type="button"
                  onClick={resetRange}
                  className="px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Clear Dates
                </button>
              )}
              <div className="flex bg-slate-50 p-1 rounded-xl">
                {["TODO", "IN_PROGRESS", "DONE", "OVERDUE"].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      "px-4 py-2 rounded-lg text-xs font-bold transition-all",
                      activeTab === tab 
                        ? "bg-white text-indigo-600 shadow-sm" 
                        : "text-slate-400 hover:text-slate-600"
                    )}
                  >
                    {tab.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-4 max-h-[600px]">
            {filteredTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <ClipboardList size={48} className="mb-4 opacity-20" />
                <p className="text-sm font-medium">
                  {historyFilterActive ? "No tasks found for this date range" : "No tasks found in this category"}
                </p>
              </div>
            ) : (
              filteredTasks.map((task, i) => (
                <motion.div
                  key={task.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="group flex items-center gap-4 p-4 bg-slate-50/50 hover:bg-slate-50 rounded-2xl border border-transparent hover:border-slate-100 transition-all"
                >
                  <button 
                    onClick={() => handleToggleStatus(task.id, task.status)}
                    className={cn(
                      "w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all",
                      task.status === "DONE" 
                        ? "bg-indigo-500 border-indigo-500 text-white" 
                        : "border-slate-300 bg-white group-hover:border-indigo-400"
                    )}
                  >
                    {task.status === "DONE" && <CheckCircle2 size={16} />}
                  </button>
                  <div className="flex-1">
                    <h4 className={cn(
                      "text-sm font-bold text-slate-900",
                      task.status === "DONE" && "line-through text-slate-400"
                    )}>
                      {task.title}
                    </h4>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-100 text-slate-500">
                        {task.course_name}
                      </span>
                      <div className="flex items-center gap-1 text-[10px] text-slate-400 font-medium">
                        <Clock size={12} />
                        {format(parseISO(task.end_date), "MMM d, yyyy")}
                      </div>
                    </div>
                  </div>
                  <div className={cn(
                    "w-1.5 h-8 rounded-full",
                    task.priority === "HIGH" ? "bg-red-400" : task.priority === "MEDIUM" ? "bg-blue-400" : "bg-emerald-400"
                  )}></div>
                </motion.div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
