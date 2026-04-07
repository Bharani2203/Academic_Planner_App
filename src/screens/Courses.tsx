import React, { useState, useEffect } from "react";
import { 
  BookOpen, 
  Plus, 
  Search, 
  Filter, 
  MoreVertical, 
  GraduationCap, 
  User, 
  Clock, 
  MapPin,
  X,
  Save,
  Loader2,
  Calendar as CalendarIcon,
  ChevronRight,
  Edit2,
  Trash2
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import api from "../services/api";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const COLORS = [
  { name: "Indigo", value: "bg-indigo-500", border: "border-indigo-100", light: "bg-indigo-50", text: "text-indigo-600" },
  { name: "Rose", value: "bg-rose-500", border: "border-rose-100", light: "bg-rose-50", text: "text-rose-600" },
  { name: "Emerald", value: "bg-emerald-500", border: "border-emerald-100", light: "bg-emerald-50", text: "text-emerald-600" },
  { name: "Amber", value: "bg-amber-500", border: "border-amber-100", light: "bg-amber-50", text: "text-amber-600" },
  { name: "Sky", value: "bg-sky-500", border: "border-sky-100", light: "bg-sky-50", text: "text-sky-600" },
  { name: "Violet", value: "bg-violet-500", border: "border-violet-100", light: "bg-violet-50", text: "text-violet-600" },
];

export default function Courses() {
  const [courses, setCourses] = useState<any[]>([]);
  const [schedule, setSchedule] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState("COURSES");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [openScheduleMenuId, setOpenScheduleMenuId] = useState<number | null>(null);
  const [editingCourse, setEditingCourse] = useState<any | null>(null);
  const [editingSchedule, setEditingSchedule] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    code: "",
    name: "",
    instructor: "",
    credits: 3,
    color: "Indigo"
  });

  const [scheduleFormData, setScheduleFormData] = useState({
    course_id: "",
    day: "Mon",
    start_time: "09:00",
    end_time: "10:30",
    room: ""
  });

  useEffect(() => {
    fetchCourses();
    fetchSchedule();
  }, []);

  const fetchCourses = async () => {
    setLoading(true);
    try {
      const res = await api.get("/courses");
      setCourses(res.data);
    } catch (err) {
      console.error("Failed to fetch courses:", err);
      setError("Failed to load courses. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const fetchSchedule = async () => {
    try {
      const res = await api.get("/courses/schedule");
      setSchedule(res.data);
    } catch (err) {
      console.error("Failed to fetch schedule:", err);
    }
  };

  const handleAddCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (editingCourse) {
        await api.patch(`/courses/${editingCourse.id}`, formData);
      } else {
        await api.post("/courses", formData);
      }
      setIsAddModalOpen(false);
      setEditingCourse(null);
      await fetchCourses();
      setFormData({ code: "", name: "", instructor: "", credits: 3, color: "Indigo" });
    } catch (err: any) {
      console.error("Failed to save course:", err);
      setError(err.response?.data?.error || "Failed to save course. Please check your connection.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCourse = async (id: number) => {
    if (!window.confirm("Are you sure you want to delete this course?")) return;
    try {
      await api.delete(`/courses/${id}`);
      await fetchCourses();
    } catch (err) {
      console.error("Failed to delete course:", err);
      setError("Failed to delete course.");
    }
  };

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (editingSchedule) {
        await api.patch(`/courses/schedule/${editingSchedule.id}`, scheduleFormData);
      } else {
        await api.post(`/courses/${scheduleFormData.course_id}/schedule`, scheduleFormData);
      }
      setIsScheduleModalOpen(false);
      setEditingSchedule(null);
      await fetchSchedule();
      setScheduleFormData({ course_id: "", day: "Mon", start_time: "09:00", end_time: "10:30", room: "" });
    } catch (err: any) {
      console.error("Failed to save schedule:", err);
      setError(err.response?.data?.error || "Failed to save schedule.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSchedule = async (id: number) => {
    if (!window.confirm("Delete this schedule entry?")) return;
    try {
      await api.delete(`/courses/schedule/${id}`);
      await fetchSchedule();
      setOpenScheduleMenuId(null);
    } catch (err) {
      console.error("Failed to delete schedule:", err);
    }
  };

  const openEditScheduleModal = (item: any) => {
    setEditingSchedule(item);
    setScheduleFormData({
      course_id: item.course_id.toString(),
      day: item.day,
      start_time: item.start_time,
      end_time: item.end_time,
      room: item.room || ""
    });
    setIsScheduleModalOpen(true);
    setOpenScheduleMenuId(null);
  };

  const openEditModal = (course: any) => {
    setEditingCourse(course);
    setFormData({
      code: course.code,
      name: course.name,
      instructor: course.instructor,
      credits: course.credits,
      color: course.color
    });
    setIsAddModalOpen(true);
    setOpenMenuId(null);
  };

  const renderCourses = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {loading ? (
        <div className="col-span-full flex items-center justify-center py-20">
          <Loader2 className="animate-spin text-indigo-600" size={32} />
        </div>
      ) : (
        <>
          {courses.map((course, i) => {
            const color = COLORS.find(c => c.name === course.color) || COLORS[0];
            return (
              <motion.div
                key={course.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.05 }}
                className={cn(
                  "group relative bg-white p-6 rounded-3xl border transition-all hover:shadow-xl hover:shadow-slate-200/50",
                  color.border
                )}
              >
                <div className="flex items-start justify-between mb-6">
                  <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg", color.value)}>
                    <BookOpen size={24} />
                  </div>
                  <div className="relative">
                    <button 
                      onClick={() => setOpenMenuId(openMenuId === course.id ? null : course.id)}
                      className="p-2 text-slate-300 hover:text-slate-500 transition-colors"
                    >
                      <MoreVertical size={20} />
                    </button>
                    
                    <AnimatePresence>
                      {openMenuId === course.id && (
                        <>
                          <div 
                            className="fixed inset-0 z-10" 
                            onClick={() => setOpenMenuId(null)}
                          />
                          <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: -10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: -10 }}
                            className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-slate-100 z-20 overflow-hidden"
                          >
                            <button
                              onClick={() => openEditModal(course)}
                              className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50 transition-colors"
                            >
                              <Edit2 size={16} className="text-slate-400" />
                              Edit Course
                            </button>
                            <button
                              onClick={() => handleDeleteCourse(course.id)}
                              className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 size={16} className="text-red-400" />
                              Delete Course
                            </button>
                          </motion.div>
                        </>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
                
                <div className="mb-6">
                  <span className={cn("text-[10px] font-bold px-2 py-1 rounded-lg mb-2 inline-block uppercase tracking-wider", color.light, color.text)}>
                    {course.code}
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 line-clamp-1">{course.name}</h3>
                </div>

                <div className="space-y-3 pt-6 border-t border-slate-50">
                  <div className="flex items-center gap-3 text-sm text-slate-500">
                    <User size={16} className="text-slate-400" />
                    <span className="font-medium">{course.instructor}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-slate-500">
                    <GraduationCap size={16} className="text-slate-400" />
                    <span className="font-medium">{course.credits} Credits</span>
                  </div>
                </div>
              </motion.div>
            );
          })}
          
          <button 
            onClick={() => setIsAddModalOpen(true)}
            className="group relative bg-slate-50 p-6 rounded-3xl border-2 border-dashed border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/30 transition-all flex flex-col items-center justify-center gap-4 min-h-[240px]"
          >
            <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-slate-400 group-hover:text-indigo-500 shadow-sm transition-colors">
              <Plus size={24} />
            </div>
            <div className="text-center">
              <p className="text-sm font-bold text-slate-600 group-hover:text-indigo-600">Add New Course</p>
              <p className="text-xs text-slate-400 mt-1">Expand your academic portfolio</p>
            </div>
          </button>
        </>
      )}
    </div>
  );

  const renderTimetable = () => {
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    return (
      <div className="space-y-6">
        <div className="flex justify-end">
          <button
            onClick={() => setIsScheduleModalOpen(true)}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-2xl font-bold shadow-lg shadow-indigo-200 transition-all"
          >
            <Plus size={20} /> Add Class
          </button>
        </div>
        <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-x-auto">
          <div className="min-w-[1000px]">
            <div className="grid grid-cols-7 border-b border-slate-50">
              {days.map(day => (
                <div key={day} className="p-4 text-center text-[11px] font-bold text-slate-400 uppercase tracking-widest border-r border-slate-50 last:border-r-0">
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 h-[600px]">
              {days.map(day => (
                <div key={day} className="p-4 border-r border-slate-50 last:border-r-0 space-y-4 bg-slate-50/20">
                  {schedule.filter(s => s.day === day).map(item => {
                    const color = COLORS.find(c => c.name === item.course_color) || COLORS[0];
                    return (
                      <div key={item.id} className={cn("p-3 rounded-2xl border relative group", color.light, color.border)}>
                        <div className="absolute top-2 right-2">
                          <button 
                            onClick={() => setOpenScheduleMenuId(openScheduleMenuId === item.id ? null : item.id)}
                            className="p-1 text-slate-400 hover:text-slate-600 transition-colors"
                          >
                            <MoreVertical size={14} />
                          </button>
                          
                          <AnimatePresence>
                            {openScheduleMenuId === item.id && (
                              <>
                                <div 
                                  className="fixed inset-0 z-10" 
                                  onClick={() => setOpenScheduleMenuId(null)}
                                />
                                <motion.div
                                  initial={{ opacity: 0, scale: 0.95, y: -5 }}
                                  animate={{ opacity: 1, scale: 1, y: 0 }}
                                  exit={{ opacity: 0, scale: 0.95, y: -5 }}
                                  className="absolute right-0 mt-1 w-32 bg-white rounded-xl shadow-xl border border-slate-100 z-20 overflow-hidden"
                                >
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openEditScheduleModal(item);
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-[10px] font-bold text-slate-600 hover:bg-slate-50 transition-colors"
                                  >
                                    <Edit2 size={12} className="text-slate-400" />
                                    Edit
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteSchedule(item.id);
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-[10px] font-bold text-red-600 hover:bg-red-50 transition-colors"
                                  >
                                    <Trash2 size={12} className="text-red-400" />
                                    Delete
                                  </button>
                                </motion.div>
                              </>
                            )}
                          </AnimatePresence>
                        </div>
                        <p className={cn("text-[10px] font-bold mb-1", color.text)}>{item.course_code}</p>
                        <p className="text-xs font-bold text-slate-900 mb-2">{item.course_name}</p>
                        <div className="flex items-center gap-2 text-[9px] font-bold text-slate-400">
                          <Clock size={10} /> {item.start_time} - {item.end_time}
                        </div>
                        {item.room && (
                          <div className="flex items-center gap-2 text-[9px] font-bold text-slate-400 mt-1">
                            <MapPin size={10} /> {item.room}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col">
          <h2 className="text-2xl font-bold text-slate-900">Courses & Timetable</h2>
          <p className="text-sm text-slate-500 font-medium">Manage your academic curriculum and schedule</p>
        </div>
        <div className="flex items-center gap-3 bg-white p-1.5 rounded-2xl border border-slate-100 shadow-sm">
          <button
            onClick={() => setActiveTab("COURSES")}
            className={cn(
              "px-6 py-2.5 rounded-xl text-sm font-bold transition-all",
              activeTab === "COURSES" ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" : "text-slate-500 hover:text-slate-900"
            )}
          >
            Courses
          </button>
          <button
            onClick={() => setActiveTab("TIMETABLE")}
            className={cn(
              "px-6 py-2.5 rounded-xl text-sm font-bold transition-all",
              activeTab === "TIMETABLE" ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" : "text-slate-500 hover:text-slate-900"
            )}
          >
            Timetable
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-100 text-red-600 p-4 rounded-2xl text-sm font-medium flex items-center gap-3">
          <X size={18} className="cursor-pointer" onClick={() => setError(null)} />
          {error}
        </div>
      )}

      {activeTab === "COURSES" ? renderCourses() : renderTimetable()}

      {/* Add Course Modal */}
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
                    {editingCourse ? <Edit2 size={24} /> : <Plus size={24} />}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">{editingCourse ? "Edit Course" : "Add New Course"}</h3>
                    <p className="text-sm text-slate-500">{editingCourse ? "Update your course details" : "Enter details for your new course"}</p>
                  </div>
                </div>
                <button onClick={() => setIsAddModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all">
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleAddCourse} className="space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 ml-1">Course Code</label>
                    <input
                      type="text"
                      required
                      value={formData.code}
                      onChange={e => setFormData({ ...formData, code: e.target.value })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                      placeholder="e.g. CS101"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 ml-1">Credits</label>
                    <input
                      type="number"
                      required
                      min="1"
                      max="10"
                      value={formData.credits}
                      onChange={e => setFormData({ ...formData, credits: parseInt(e.target.value) || 0 })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 ml-1">Course Name</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    placeholder="e.g. Introduction to Computer Science"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 ml-1">Instructor</label>
                  <input
                    type="text"
                    required
                    value={formData.instructor}
                    onChange={e => setFormData({ ...formData, instructor: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    placeholder="e.g. Dr. Jane Smith"
                  />
                </div>

                <div className="space-y-3">
                  <label className="text-sm font-bold text-slate-700 ml-1">Color Theme</label>
                  <div className="flex flex-wrap gap-3">
                    {COLORS.map(color => (
                      <button
                        key={color.name}
                        type="button"
                        onClick={() => setFormData({ ...formData, color: color.name })}
                        className={cn(
                          "w-10 h-10 rounded-xl transition-all flex items-center justify-center",
                          color.value,
                          formData.color === color.name ? "ring-4 ring-slate-100 scale-110" : "opacity-60 hover:opacity-100"
                        )}
                      >
                        {formData.color === color.name && <div className="w-2 h-2 rounded-full bg-white"></div>}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-4 flex gap-4">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 className="animate-spin" size={20} /> : <><Save size={20} /> {editingCourse ? "Update Course" : "Save Course"}</>}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddModalOpen(false);
                      setEditingCourse(null);
                      setFormData({ code: "", name: "", instructor: "", credits: 3, color: "Indigo" });
                    }}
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

      {/* Add Schedule Modal */}
      <AnimatePresence>
        {isScheduleModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsScheduleModalOpen(false)}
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
                    {editingSchedule ? <Edit2 size={24} /> : <CalendarIcon size={24} />}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">{editingSchedule ? "Edit Schedule" : "Add Class Schedule"}</h3>
                    <p className="text-sm text-slate-500">{editingSchedule ? "Update your class timing" : "Set the timing for your course"}</p>
                  </div>
                </div>
                <button onClick={() => setIsScheduleModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all">
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleAddSchedule} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 ml-1">Select Course</label>
                  <select
                    required
                    value={scheduleFormData.course_id}
                    onChange={e => setScheduleFormData({ ...scheduleFormData, course_id: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                  >
                    <option value="">Select a course</option>
                    {courses.map(course => (
                      <option key={course.id} value={course.id}>{course.code} - {course.name}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 ml-1">Day</label>
                    <select
                      required
                      value={scheduleFormData.day}
                      onChange={e => setScheduleFormData({ ...scheduleFormData, day: e.target.value })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    >
                      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(day => (
                        <option key={day} value={day}>{day}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 ml-1">Room / Location</label>
                    <input
                      type="text"
                      value={scheduleFormData.room}
                      onChange={e => setScheduleFormData({ ...scheduleFormData, room: e.target.value })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                      placeholder="e.g. Room 302"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 ml-1">Start Time</label>
                    <input
                      type="time"
                      required
                      value={scheduleFormData.start_time}
                      onChange={e => setScheduleFormData({ ...scheduleFormData, start_time: e.target.value })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 ml-1">End Time</label>
                    <input
                      type="time"
                      required
                      value={scheduleFormData.end_time}
                      onChange={e => setScheduleFormData({ ...scheduleFormData, end_time: e.target.value })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    />
                  </div>
                </div>

                <div className="pt-4 flex gap-4">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 className="animate-spin" size={20} /> : <><Save size={20} /> {editingSchedule ? "Update Schedule" : "Save Schedule"}</>}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsScheduleModalOpen(false);
                      setEditingSchedule(null);
                      setScheduleFormData({ course_id: "", day: "Mon", start_time: "09:00", end_time: "10:30", room: "" });
                    }}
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
