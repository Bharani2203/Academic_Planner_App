import React, { useState, useEffect } from "react";
import { 
  ClipboardList, 
  Plus, 
  Search, 
  Filter, 
  MoreVertical, 
  Clock, 
  Calendar as CalendarIcon,
  CheckCircle2,
  AlertCircle,
  X,
  Save,
  Loader2,
  BookOpen
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import api from "../services/api";
import { endOfDay, format, isPast, parseISO } from "date-fns";

const PRIORITIES = [
  { id: "HIGH", label: "High", color: "bg-red-500", text: "text-red-600", bg: "bg-red-50" },
  { id: "MEDIUM", label: "Medium", color: "bg-blue-500", text: "text-blue-600", bg: "bg-blue-50" },
  { id: "LOW", label: "Low", color: "bg-emerald-500", text: "text-emerald-600", bg: "bg-emerald-50" },
];

const STATUSES = [
  { id: "TODO", label: "To Do", color: "bg-slate-500", text: "text-slate-600", bg: "bg-slate-50" },
  { id: "IN_PROGRESS", label: "In Progress", color: "bg-indigo-500", text: "text-indigo-600", bg: "bg-indigo-50" },
  { id: "DONE", label: "Done", color: "bg-emerald-500", text: "text-emerald-600", bg: "bg-emerald-50" },
];

export default function Assignments() {
  return <AssignmentList />;
}

export function AssignmentList() {
  const [assignments, setAssignments] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    course_id: "",
    priority: "MEDIUM",
    status: "TODO",
    start_date: format(new Date(), "yyyy-MM-dd"),
    end_date: format(new Date(), "yyyy-MM-dd")
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [assignmentsRes, coursesRes] = await Promise.all([
        api.get("/assignments"),
        api.get("/courses")
      ]);
      setAssignments(assignmentsRes.data);
      setCourses(coursesRes.data);
      if (coursesRes.data.length > 0) {
        setFormData(prev => ({ ...prev, course_id: coursesRes.data[0].id.toString() }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/assignments", {
        ...formData,
        course_id: Number(formData.course_id),
      });
      setIsAddModalOpen(false);
      fetchData();
      setFormData({
        title: "",
        description: "",
        course_id: courses[0]?.id.toString() || "",
        priority: "MEDIUM",
        status: "TODO",
        start_date: format(new Date(), "yyyy-MM-dd"),
        end_date: format(new Date(), "yyyy-MM-dd")
      });
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (id: number, currentStatus: string) => {
    const newStatus = currentStatus === "DONE" ? "TODO" : "DONE";
    try {
      await api.patch(`/assignments/${id}`, { status: newStatus });
      setAssignments(prev => prev.map(a => a.id === id ? { ...a, status: newStatus } : a));
    } catch (err) {
      console.error(err);
    }
  };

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

  const visibleAssignments = assignments.filter((a) => !isCompletedStatus(a?.status) && !isOverdueAssignment(a));

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col">
          <h2 className="text-2xl font-bold text-slate-900">Assignments</h2>
          <p className="text-sm text-slate-500 font-medium">Track and manage your academic tasks and deadlines</p>
        </div>
        <button 
          onClick={() => setIsAddModalOpen(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 py-3 rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
        >
          <Plus size={20} />
          Add Assignment
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full flex items-center justify-center py-20">
            <Loader2 className="animate-spin text-indigo-600" size={32} />
          </div>
        ) : assignments.length === 0 ? (
          <div className="col-span-full bg-white p-20 rounded-3xl border border-slate-100 shadow-sm flex flex-col items-center justify-center text-slate-400">
            <ClipboardList size={64} className="mb-6 opacity-10" />
            <h3 className="text-lg font-bold text-slate-900 mb-2">No assignments yet</h3>
            <p className="text-sm font-medium">Add your first assignment to get started</p>
          </div>
        ) : visibleAssignments.length === 0 ? (
          <div className="col-span-full bg-white p-20 rounded-3xl border border-slate-100 shadow-sm flex flex-col items-center justify-center text-slate-400">
            <CheckCircle2 size={64} className="mb-6 opacity-10" />
            <h3 className="text-lg font-bold text-slate-900 mb-2">No active assignments</h3>
            <p className="text-sm font-medium">Completed and overdue assignments are hidden here.</p>
          </div>
        ) : (
          visibleAssignments.map((assignment, i) => {
            const priority = PRIORITIES.find(p => p.id === assignment.priority) || PRIORITIES[1];
            const status = STATUSES.find(s => s.id === assignment.status) || STATUSES[0];
            const isOverdue = isOverdueAssignment(assignment);

            return (
              <motion.div
                key={assignment.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="group relative bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl hover:shadow-slate-200/50 transition-all"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-indigo-600 bg-indigo-50")}>
                    <BookOpen size={20} />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={cn("w-2 h-2 rounded-full", priority.color)}></div>
                    <span className={cn("text-[10px] font-bold uppercase tracking-wider", priority.text)}>{priority.label}</span>
                  </div>
                </div>

                <div className="mb-6">
                  <h3 className={cn(
                    "text-lg font-bold text-slate-900 mb-2 line-clamp-1",
                    assignment.status === "DONE" && "line-through text-slate-400"
                  )}>
                    {assignment.title}
                  </h3>
                  <p className="text-sm text-slate-500 line-clamp-2 leading-relaxed">{assignment.description}</p>
                </div>

                <div className="flex items-center gap-3 mb-6">
                  <span className="text-[10px] font-bold px-2 py-1 bg-slate-50 text-slate-500 rounded-lg border border-slate-100">
                    {assignment.course_name}
                  </span>
                  <span className={cn(
                    "text-[10px] font-bold px-2 py-1 rounded-lg border",
                    status.bg, status.text, status.color.replace("bg-", "border-").replace("500", "100")
                  )}>
                    {status.label}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-6 border-t border-slate-50">
                  <div className="flex items-center gap-2 text-[11px] font-bold text-slate-400">
                    <CalendarIcon size={14} />
                    <span className={isOverdue ? "text-red-500" : ""}>
                      {format(parseISO(assignment.end_date), "MMM d, yyyy")}
                    </span>
                  </div>
                  <button 
                    onClick={() => handleToggleStatus(assignment.id, assignment.status)}
                    className={cn(
                      "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all",
                      assignment.status === "DONE" 
                        ? "bg-emerald-50 text-emerald-600" 
                        : "bg-slate-50 text-slate-600 hover:bg-indigo-50 hover:text-indigo-600"
                    )}
                  >
                    {assignment.status === "DONE" ? <CheckCircle2 size={16} /> : <div className="w-4 h-4 rounded-full border-2 border-current opacity-30"></div>}
                    {assignment.status === "DONE" ? "Completed" : "Mark Done"}
                  </button>
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Add Assignment Modal */}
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
                    <ClipboardList size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">Add Assignment</h3>
                    <p className="text-sm text-slate-500">Create a new task for your course</p>
                  </div>
                </div>
                <button onClick={() => setIsAddModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all">
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleAddAssignment} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 ml-1">Title</label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    placeholder="e.g. Math Homework"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 ml-1">Description</label>
                  <textarea
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all h-24"
                    placeholder="Brief description of the assignment..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 ml-1">Course</label>
                    <select
                      required
                      value={formData.course_id}
                      onChange={e => setFormData({ ...formData, course_id: e.target.value })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all appearance-none"
                    >
                      {courses.map(course => (
                        <option key={course.id} value={course.id}>{course.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 ml-1">Priority</label>
                    <select
                      required
                      value={formData.priority}
                      onChange={e => setFormData({ ...formData, priority: e.target.value })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all appearance-none"
                    >
                      {PRIORITIES.map(p => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 ml-1">Deadline</label>
                    <input
                      type="date"
                      required
                      value={formData.end_date}
                      onChange={e => setFormData({ ...formData, end_date: e.target.value })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 ml-1">Status</label>
                    <select
                      required
                      value={formData.status}
                      onChange={e => setFormData({ ...formData, status: e.target.value })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all appearance-none"
                    >
                      {STATUSES.map(s => (
                        <option key={s.id} value={s.id}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pt-4 flex gap-4">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 className="animate-spin" size={20} /> : <><Save size={20} /> Save Assignment</>}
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
