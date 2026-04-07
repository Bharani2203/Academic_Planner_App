import React, { useState, useEffect } from "react";
import { 
  GraduationCap, 
  Plus, 
  Search, 
  Filter, 
  MoreVertical, 
  Clock, 
  Calendar as CalendarIcon,
  MapPin,
  X,
  Save,
  Loader2,
  BookOpen,
  Sparkles,
  ChevronRight,
  BrainCircuit,
  FileText,
  HelpCircle,
  Youtube,
  Link as LinkIcon,
  File,
  ImagePlus,
  Image as ImageIcon,
  Trash2,
  Edit,
  CheckCircle2
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import api from "../services/api";
import { format, parseISO, differenceInDays } from "date-fns";
import { useNavigate } from "react-router-dom";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function Exams() {
  const navigate = useNavigate();
  const [exams, setExams] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedExam, setSelectedExam] = useState<any>(null);
  const [isExamMenuOpen, setIsExamMenuOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<any>(null);
  const [isCompleteExamModalOpen, setIsCompleteExamModalOpen] = useState(false);
  const [completeExamScore, setCompleteExamScore] = useState("");
  const [completeExamError, setCompleteExamError] = useState("");
  const [isCompletingExam, setIsCompletingExam] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  // Sub-view state
  const [activeSubView, setActiveSubView] = useState<"NOTES" | "RESOURCES" | "QUIZ" | "AI" | null>(null);
  const [examNotes, setExamNotes] = useState<any[]>([]);
  const [examResources, setExamResources] = useState<any[]>([]);
  const [isFetchingDetails, setIsFetchingDetails] = useState(false);
  const [resourceFilter, setResourceFilter] = useState<"ALL" | "PDF" | "IMAGE" | "LINK">("ALL");
  const [isResourceFilterMenuOpen, setIsResourceFilterMenuOpen] = useState(false);
  
  // Note form state
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<any>(null);
  const [noteContent, setNoteContent] = useState("");
  
  // Resource form state
  const [isResourceModalOpen, setIsResourceModalOpen] = useState(false);
  const [resourceData, setResourceData] = useState({ name: "", url: "", type: "LINK" });
  const [resourceImageFiles, setResourceImageFiles] = useState<File[]>([]);
  const [resourceImagePreviewUrls, setResourceImagePreviewUrls] = useState<string[]>([]);
  const [resourcePdfFile, setResourcePdfFile] = useState<File | null>(null);

  // Form state for adding exam
  const [formData, setFormData] = useState({
    name: "",
    course_id: "",
    date: format(new Date(), "yyyy-MM-dd"),
    room: ""
  });

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (selectedExam) {
      fetchExamDetails(selectedExam.id);
    } else {
      setActiveSubView(null);
      setIsCompleteExamModalOpen(false);
      setCompleteExamScore("");
      setCompleteExamError("");
    }
  }, [selectedExam]);

  useEffect(() => {
    setIsExamMenuOpen(false);
    setIsResourceFilterMenuOpen(false);
  }, [selectedExam]);

  useEffect(() => {
    setIsResourceFilterMenuOpen(false);
    setResourceFilter("ALL");
  }, [activeSubView]);

  useEffect(() => {
    if (!isExamMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("[data-exam-menu]")) return;
      setIsExamMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [isExamMenuOpen]);

  useEffect(() => {
    if (!isResourceFilterMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("[data-resource-filter-menu]")) return;
      setIsResourceFilterMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [isResourceFilterMenuOpen]);

  useEffect(() => {
    if (!successMessage) return;
    const timeout = window.setTimeout(() => setSuccessMessage(""), 2600);
    return () => window.clearTimeout(timeout);
  }, [successMessage]);

  useEffect(() => {
    if (resourceImagePreviewUrls.length === 0) return;
    return () => {
      resourceImagePreviewUrls
        .filter((u) => typeof u === "string" && u.startsWith("blob:"))
        .forEach((u) => URL.revokeObjectURL(u));
    };
  }, [resourceImagePreviewUrls]);

  useEffect(() => {
    if (isResourceModalOpen) return;
    setResourceImageFiles([]);
    setResourceImagePreviewUrls([]);
    setResourcePdfFile(null);
  }, [isResourceModalOpen]);

  const fetchData = async () => {
    try {
      const [examsRes, coursesRes] = await Promise.all([
        api.get("/exams"),
        api.get("/courses")
      ]);
      setExams(examsRes.data);
      setCourses(coursesRes.data);
      if (coursesRes.data.length > 0 && !formData.course_id) {
        setFormData(prev => ({ ...prev, course_id: coursesRes.data[0].id.toString() }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchExamDetails = async (examId: number) => {
    setIsFetchingDetails(true);
    try {
      const [notesRes, resourcesRes] = await Promise.all([
        api.get(`/exams/${examId}/notes`),
        api.get(`/exams/${examId}/resources`)
      ]);
      setExamNotes(notesRes.data);
      setExamResources(resourcesRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsFetchingDetails(false);
    }
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingExam) {
        const updated = await api.patch(`/exams/${editingExam.id}`, {
          ...formData,
          course_id: Number(formData.course_id),
        });
        setSelectedExam((prev: any) => (prev ? { ...prev, ...(updated.data ?? {}) } : prev));
      } else {
        await api.post("/exams", {
          ...formData,
          course_id: Number(formData.course_id),
        });
      }
      setIsAddModalOpen(false);
      setEditingExam(null);
      fetchData();
      setFormData({
        name: "",
        course_id: courses[0]?.id.toString() || "",
        date: format(new Date(), "yyyy-MM-dd"),
        room: ""
      });
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const openEditExam = () => {
    if (!selectedExam) return;
    setEditingExam(selectedExam);
    setFormData({
      name: selectedExam.name ?? "",
      course_id: selectedExam.course_id != null ? String(selectedExam.course_id) : "",
      date: selectedExam.date ?? format(new Date(), "yyyy-MM-dd"),
      room: selectedExam.room ?? "",
    });
    setIsAddModalOpen(true);
    setIsExamMenuOpen(false);
  };

  const openCompleteExamModal = () => {
    setIsExamMenuOpen(false);
    setCompleteExamScore("");
    setCompleteExamError("");
    setIsCompleteExamModalOpen(true);
  };

  const handleCompleteExamScoreChange = (value: string) => {
    if (value === "") {
      setCompleteExamScore("");
      setCompleteExamError("");
      return;
    }

    if (!/^\d{0,3}$/.test(value)) return;

    const numericValue = Number(value);
    if (numericValue > 100) return;

    setCompleteExamScore(value);
    if (completeExamError) {
      setCompleteExamError("");
    }
  };

  const handleCompleteExam = async () => {
    if (!selectedExam) return;

    const trimmedScore = completeExamScore.trim();
    if (!trimmedScore) {
      setCompleteExamError("Score is required.");
      return;
    }

    const numericScore = Number(trimmedScore);
    if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > 100) {
      setCompleteExamError("Score must be a number between 0 and 100.");
      return;
    }

    setIsCompletingExam(true);
    setCompleteExamError("");

    try {
      const token = localStorage.getItem("token");
      await api.post(
        `/exams/${selectedExam.id}/complete`,
        { score: numericScore },
        {
          skipAuthRedirect: true,
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        } as any
      );
      setExams((prev) => prev.filter((exam) => exam.id !== selectedExam.id));
      setSuccessMessage("Exam saved to grades");
      setIsCompleteExamModalOpen(false);
      setSelectedExam(null);
    } catch (err) {
      const apiError = (err as any)?.response?.data?.error;
      const status = (err as any)?.response?.status;
      setCompleteExamError(
        typeof apiError === "string" && apiError.trim()
          ? apiError
          : status === 401 || status === 403
            ? "Your session was rejected for this request. Please log in again."
            : "Unable to save exam score. Please try again."
      );
      console.error(err);
    } finally {
      setIsCompletingExam(false);
    }
  };

  const handleAddNote = async () => {
    if (!noteContent.trim()) return;
    setSubmitting(true);
    try {
      if (editingNote) {
        await api.patch(`/exam-notes/${editingNote.id}`, { content: noteContent });
      } else {
        await api.post(`/exams/${selectedExam.id}/notes`, { content: noteContent });
      }
      setNoteContent("");
      setEditingNote(null);
      setIsNoteModalOpen(false);
      fetchExamDetails(selectedExam.id);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteNote = async (id: number) => {
    try {
      await api.delete(`/exam-notes/${id}`);
      fetchExamDetails(selectedExam.id);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddResource = async () => {
    const hasName = Boolean(resourceData.name.trim());
    const isImage = resourceData.type === "IMAGE";
    const isPdf = resourceData.type === "PDF";
    const hasUrl = Boolean(resourceData.url.trim());
    const hasFiles = resourceImageFiles.length > 0;
    const hasPdfFile = Boolean(resourcePdfFile);

    if (!hasName) return;
    if (!isImage && !isPdf && !hasUrl) return;
    if (isImage && !hasUrl && !hasFiles) return;
    if (isPdf && !hasUrl && !hasPdfFile) return;

    setSubmitting(true);
    try {
      if (isImage) {
        const urlsToAdd: string[] = [];

        if (resourceImageFiles.length > 0) {
          const maxBytes = 5 * 1024 * 1024;
          const maxCount = 10;
          if (resourceImageFiles.length > maxCount) {
            alert(`Please select up to ${maxCount} images at a time.`);
            return;
          }

          for (const file of resourceImageFiles) {
            if (file.size > maxBytes) {
              alert("One of the images is too large. Please choose images under 5MB.");
              return;
            }
            const dataUrl: string = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onerror = () => reject(new Error("Failed to read file"));
              reader.onload = () => resolve(String(reader.result || ""));
              reader.readAsDataURL(file);
            });
            urlsToAdd.push(dataUrl);
          }
        } else {
          urlsToAdd.push(
            ...resourceData.url
              .split(/[\n,]/g)
              .map((s) => s.trim())
              .filter(Boolean)
          );
        }

        for (const url of urlsToAdd) {
          await api.post(
            `/exams/${selectedExam.id}/resources`,
            { ...resourceData, url },
            { skipAuthRedirect: true } as any
          );
        }
      } else if (isPdf && resourcePdfFile) {
        const maxBytes = 5 * 1024 * 1024;
        if (resourcePdfFile.size > maxBytes) {
          alert("PDF is too large. Please choose a PDF under 5MB.");
          return;
        }
        const dataUrl: string = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error("Failed to read file"));
          reader.onload = () => resolve(String(reader.result || ""));
          reader.readAsDataURL(resourcePdfFile);
        });
        await api.post(
          `/exams/${selectedExam.id}/resources`,
          { ...resourceData, url: dataUrl },
          { skipAuthRedirect: true } as any
        );
      } else {
        await api.post(`/exams/${selectedExam.id}/resources`, resourceData);
      }
      setResourceData({ name: "", url: "", type: "LINK" });
      setResourceImageFiles([]);
      setResourceImagePreviewUrls([]);
      setResourcePdfFile(null);
      setIsResourceModalOpen(false);
      fetchExamDetails(selectedExam.id);
    } catch (err) {
      const status = (err as any)?.response?.status;
      const apiError = (err as any)?.response?.data?.error;
      if (status === 413) {
        alert("Image is too large for the server. Please use a smaller image.");
      } else if (status === 401) {
        alert("Your session is not accepted by the server. Please log in again and retry.");
      } else if (typeof apiError === "string" && apiError.trim()) {
        alert(apiError);
      } else {
        alert("Failed to add resource. Please try again.");
      }
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteResource = async (id: number) => {
    try {
      await api.delete(`/exam-resources/${id}`);
      fetchExamDetails(selectedExam.id);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-8">
      <AnimatePresence>
        {successMessage && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            className="fixed top-24 left-1/2 -translate-x-1/2 z-[120] px-4"
          >
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-white px-4 py-3 shadow-xl shadow-emerald-100/60">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 size={20} />
              </div>
              <div className="text-sm font-bold text-slate-900">{successMessage}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col">
          <h2 className="text-2xl font-bold text-slate-900">Exams</h2>
          <p className="text-sm text-slate-500 font-medium">Prepare for your upcoming assessments with AI-powered study plans</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/timetable")}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 py-3 rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
          >
            <Clock size={20} />
            Timetable
          </button>
          <button 
            onClick={() => setIsAddModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 py-3 rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
          >
            <Plus size={20} />
            Add Exam
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full flex items-center justify-center py-20">
            <Loader2 className="animate-spin text-indigo-600" size={32} />
          </div>
        ) : exams.length === 0 ? (
          <div className="col-span-full bg-white p-20 rounded-3xl border border-slate-100 shadow-sm flex flex-col items-center justify-center text-slate-400">
            <GraduationCap size={64} className="mb-6 opacity-10" />
            <h3 className="text-lg font-bold text-slate-900 mb-2">No exams scheduled</h3>
            <p className="text-sm font-medium">Add your first exam to start planning</p>
          </div>
        ) : (
          exams.map((exam, i) => {
            const daysLeft = differenceInDays(parseISO(exam.date), new Date());
            return (
              <motion.div
                key={exam.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => setSelectedExam(exam)}
                className="group relative bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl hover:shadow-slate-200/50 transition-all cursor-pointer"
              >
                <div className="flex items-start justify-between mb-6">
                  <div className="w-12 h-12 bg-red-50 rounded-2xl flex items-center justify-center text-red-600 shadow-sm">
                    <GraduationCap size={24} />
                  </div>
                  <div className={cn(
                    "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                    daysLeft <= 3 ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"
                  )}>
                    {daysLeft <= 0 ? "Today" : `${daysLeft} Days Left`}
                  </div>
                </div>

                <div className="mb-6">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">
                    {exam.course_name}
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 mb-4">{exam.name}</h3>
                  
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 text-sm text-slate-500">
                      <CalendarIcon size={16} className="text-slate-400" />
                      <span className="font-medium">{format(parseISO(exam.date), "MMMM d, yyyy")}</span>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-slate-500">
                      <MapPin size={16} className="text-slate-400" />
                      <span className="font-medium">Room: {exam.room}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-50 flex items-center justify-end">
                  <div className="flex items-center gap-1 text-indigo-600 font-bold text-xs">
                    View Details <ChevronRight size={14} />
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {/* AI Study Plan Banner */}
      <div className="bg-gradient-to-r from-indigo-600 to-violet-600 p-8 rounded-[40px] shadow-xl shadow-indigo-200 text-white flex flex-col lg:flex-row items-center justify-between gap-8 relative overflow-hidden">
        <div className="relative z-10 flex-1">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-white/20 rounded-xl backdrop-blur-md">
              <Sparkles size={24} />
            </div>
            <span className="text-sm font-bold uppercase tracking-widest text-indigo-100">AI Study Planner</span>
          </div>
          <h3 className="text-3xl font-bold mb-4">Optimize your study distribution</h3>
          <p className="text-indigo-100 text-lg max-w-xl leading-relaxed">Our AI analyzes your upcoming exams and redistributes your available study time based on difficulty and time remaining.</p>
        </div>
        <button className="relative z-10 bg-white text-indigo-600 px-8 py-4 rounded-2xl font-bold shadow-lg hover:bg-indigo-50 transition-all flex items-center gap-3 group">
          Generate Study Plan
          <BrainCircuit size={20} className="group-hover:rotate-12 transition-transform" />
        </button>
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full -mr-20 -mt-20 blur-3xl"></div>
      </div>

      {/* Add Exam Modal */}
      <AnimatePresence>
        {isAddModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setIsAddModalOpen(false);
                setEditingExam(null);
              }}
              className="fixed inset-0 bg-black/20 backdrop-blur-sm z-[80]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="fixed inset-0 m-auto w-full max-w-lg h-fit bg-white rounded-[40px] shadow-2xl z-[90] p-10 overflow-hidden"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-red-50 rounded-2xl flex items-center justify-center text-red-600">
                    <GraduationCap size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">{editingExam ? "Edit Exam" : "Add Exam"}</h3>
                    <p className="text-sm text-slate-500">{editingExam ? "Update the assessment details" : "Schedule a new assessment"}</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingExam(null);
                  }}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                >
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleSaveExam} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 ml-1">Exam Name</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    placeholder="e.g. Midterm Exam"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 ml-1">Course</label>
                  <select
                    required
                    value={formData.course_id}
                    onChange={e => setFormData({ ...formData, course_id: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all appearance-none"
                  >
                    <option value="">Select a course</option>
                    {courses.map(course => (
                      <option key={course.id} value={course.id}>{course.name}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 ml-1">Date</label>
                    <input
                      type="date"
                      required
                      value={formData.date}
                      onChange={e => setFormData({ ...formData, date: e.target.value })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 ml-1">Room</label>
                    <input
                      type="text"
                      required
                      value={formData.room}
                      onChange={e => setFormData({ ...formData, room: e.target.value })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                      placeholder="e.g. Hall A"
                    />
                  </div>
                </div>

                <div className="pt-4 flex gap-4">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 className="animate-spin" size={20} /> : <><Save size={20} /> {editingExam ? "Update Exam" : "Save Exam"}</>}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddModalOpen(false);
                      setEditingExam(null);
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
      {/* Exam Detail Modal */}
      <AnimatePresence>
        {selectedExam && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedExam(null)}
              className="fixed inset-0 bg-black/40 backdrop-blur-md z-[60]"
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="fixed top-0 right-0 bottom-0 w-full max-w-md sm:max-w-xl bg-gradient-to-b from-white via-slate-50 to-slate-100 shadow-2xl z-[70] flex flex-col"
            >
              <div className="relative border-b border-slate-200/70 bg-white/90 px-6 pb-6 pt-6 backdrop-blur-xl">
                <div className="pointer-events-none absolute inset-x-6 top-0 h-28 rounded-b-[32px] bg-gradient-to-b from-red-50/80 via-transparent to-transparent" />

                <div className="relative flex items-center justify-between">
                  <button
                    onClick={() => setSelectedExam(null)}
                    className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-100 bg-white text-slate-400 shadow-sm shadow-slate-200/60 transition-all hover:text-slate-600 hover:shadow-md"
                  >
                    <X size={24} />
                  </button>

                  <div className="relative" data-exam-menu>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsExamMenuOpen((v) => !v);
                      }}
                      className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-100 bg-white text-slate-400 shadow-sm shadow-slate-200/60 transition-all hover:bg-slate-50 hover:text-slate-700 hover:shadow-md"
                      aria-haspopup="menu"
                      aria-expanded={isExamMenuOpen}
                    >
                      <MoreVertical size={20} />
                    </button>

                    <AnimatePresence>
                      {isExamMenuOpen && (
                        <motion.div
                          role="menu"
                          initial={{ opacity: 0, y: 8, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 8, scale: 0.96 }}
                          transition={{ duration: 0.18, ease: "easeOut" }}
                          className="absolute right-0 top-full z-10 mt-3 w-52 overflow-hidden rounded-[28px] border border-slate-100 bg-white p-2 shadow-[0_24px_48px_rgba(15,23,42,0.12)]"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={openEditExam}
                            className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-base font-bold text-slate-700 transition-all hover:bg-slate-50"
                          >
                            <Edit size={18} className="text-slate-400" />
                            Edit Exam
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={openCompleteExamModal}
                            className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-base font-bold text-red-600 transition-all hover:bg-red-50"
                          >
                            <Trash2 size={18} className="text-red-500" />
                            Delete Exam
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                <div className="relative mt-8 flex items-start gap-4">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[30px] bg-red-50 text-red-600 shadow-sm shadow-red-100/80">
                    <GraduationCap size={34} />
                  </div>
                  <div className="min-w-0 pt-1">
                    <span className="mb-2 block text-xs font-bold uppercase tracking-[0.24em] text-slate-400">
                      {selectedExam.course_name || "Exam"}
                    </span>
                    <h3 className="text-[2rem] font-bold leading-tight tracking-tight text-slate-950">
                      {selectedExam.name}
                    </h3>
                  </div>
                </div>

                <div className="relative mt-7 grid grid-cols-2 gap-4">
                  <div className="rounded-[28px] border border-slate-100 bg-slate-50/90 p-4 shadow-sm shadow-slate-200/60">
                    <div className="mb-2 flex items-center gap-2 text-slate-400">
                      <CalendarIcon size={16} />
                      <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Date</span>
                    </div>
                    <p className="text-base font-bold text-slate-950">{format(parseISO(selectedExam.date), "MMMM d, yyyy")}</p>
                  </div>
                  <div className="rounded-[28px] border border-slate-100 bg-slate-50/90 p-4 shadow-sm shadow-slate-200/60">
                    <div className="mb-2 flex items-center gap-2 text-slate-400">
                      <MapPin size={16} />
                      <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Room</span>
                    </div>
                    <p className="text-base font-bold text-slate-950">{selectedExam.room || "TBA"}</p>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-6 pb-8 pt-6">
                {!activeSubView ? (
                  <div className="space-y-5">
                    <div className="px-1">
                      <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-slate-400">Quick Access</div>
                      <h4 className="mt-2 text-lg font-bold text-slate-900">Study tools for this exam</h4>
                      <p className="mt-1 text-sm font-medium text-slate-500">Keep everything you need in one calm, focused place.</p>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      {[
                        { label: "Study Notes", icon: FileText, color: "text-blue-600", bg: "bg-blue-50", key: "NOTES" },
                        { label: "Practice Quiz", icon: HelpCircle, color: "text-amber-600", bg: "bg-amber-50", key: "QUIZ" },
                        { label: "AI Help", icon: Sparkles, color: "text-indigo-600", bg: "bg-indigo-50", key: "AI" },
                        { label: "Resources", icon: BookOpen, color: "text-emerald-600", bg: "bg-emerald-50", key: "RESOURCES" },
                      ].map((item, i) => (
                        <button 
                          key={i} 
                          onClick={() => setActiveSubView(item.key as any)}
                          className="bg-white p-5 rounded-[28px] border border-slate-100 shadow-sm hover:shadow-md transition-all flex flex-col items-center gap-4 group"
                        >
                          <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform", item.bg, item.color)}>
                            <item.icon size={24} />
                          </div>
                          <span className="text-sm font-bold text-slate-700 text-center">{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between mb-4">
                      <button 
                        onClick={() => setActiveSubView(null)}
                        className="flex items-center gap-2 text-sm font-bold text-indigo-600 hover:text-indigo-700"
                      >
                        <ChevronRight size={16} className="rotate-180" />
                        Back to Overview
                      </button>
                      <h4 className="text-lg font-bold text-slate-900">
                        {activeSubView === "NOTES" && "Study Notes"}
                        {activeSubView === "RESOURCES" && "Resources"}
                        {activeSubView === "QUIZ" && "Practice Quiz"}
                        {activeSubView === "AI" && "AI Help"}
                      </h4>
                    </div>

                    {activeSubView === "NOTES" && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <button 
                            onClick={() => {
                              setEditingNote(null);
                              setNoteContent("");
                              setIsNoteModalOpen(true);
                            }}
                            className="py-4 bg-indigo-50 text-indigo-600 rounded-2xl border border-indigo-100 font-bold text-sm flex items-center justify-center gap-2 hover:bg-indigo-100 transition-all"
                          >
                            <Plus size={18} />
                            Add New Note
                          </button>
                          <button
                            onClick={() => {
                              setResourceData({ name: "", url: "", type: "IMAGE" });
                              setIsResourceModalOpen(true);
                            }}
                            className="py-4 bg-emerald-50 text-emerald-700 rounded-2xl border border-emerald-100 font-bold text-sm flex items-center justify-center gap-2 hover:bg-emerald-100 transition-all"
                          >
                            <ImagePlus size={18} />
                            Add Image
                          </button>
                        </div>
                        
                        {isFetchingDetails ? (
                          <div className="flex justify-center py-10"><Loader2 className="animate-spin text-indigo-600" /></div>
                        ) : examNotes.length === 0 ? (
                          <div className="text-center py-10 text-slate-400">
                            <FileText size={40} className="mx-auto mb-4 opacity-10" />
                            <p className="text-sm font-medium">No notes yet. Start writing!</p>
                          </div>
                        ) : (
                          examNotes.map((note) => (
                            <div key={note.id} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm group">
                              <div className="flex justify-between items-start mb-4">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                  {format(parseISO(note.created_at), "MMM d, yyyy")}
                                </span>
                                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button 
                                    onClick={() => {
                                      setEditingNote(note);
                                      setNoteContent(note.content);
                                      setIsNoteModalOpen(true);
                                    }}
                                    className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                                  >
                                    <Edit size={14} />
                                  </button>
                                  <button 
                                    onClick={() => handleDeleteNote(note.id)}
                                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </div>
                              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{note.content}</p>
                            </div>
                          ))
                        )}

                        {!isFetchingDetails && (examResources || []).some((r) => r?.type === "IMAGE") && (
                          <div className="pt-2">
                            <div className="flex items-center gap-2 text-slate-500 mb-3">
                              <ImageIcon size={16} className="text-slate-400" />
                              <span className="text-xs font-bold uppercase tracking-widest">Images</span>
                            </div>
                            <div className="space-y-6">
                              {(() => {
                                const groups = (examResources || [])
                                  .filter((r) => r?.type === "IMAGE")
                                  .reduce((acc: Record<string, any[]>, img: any) => {
                                    const key = String(img?.name ?? "").trim() || "Untitled";
                                    (acc[key] ??= []).push(img);
                                    return acc;
                                  }, {});

                                return (Object.entries(groups) as Array<[string, any[]]>).map(([topic, imgs]) => (
                                  <div key={topic} className="space-y-3">
                                    <div className="flex items-center justify-between">
                                      <div className="text-sm font-bold text-slate-700 truncate">{topic}</div>
                                      <div className="text-xs font-bold text-slate-400">{imgs.length} image{imgs.length === 1 ? "" : "s"}</div>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                                        {imgs.map((img: any) => (
                                          <a
                                            key={img.id}
                                            href={img.url}
                                            target="_blank"
                                          rel="noreferrer"
                                          className="group relative bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden"
                                          title={topic}
                                        >
                                          <div className="aspect-square bg-slate-50">
                                            <img
                                              src={img.url}
                                              alt={topic}
                                              className="w-full h-full object-cover"
                                              loading="lazy"
                                            />
                                          </div>
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              handleDeleteResource(img.id);
                                            }}
                                            className="absolute top-3 right-3 p-2 bg-white/90 backdrop-blur rounded-xl text-slate-400 hover:text-red-600 hover:bg-white opacity-0 group-hover:opacity-100 transition-all"
                                            aria-label="Delete image"
                                          >
                                            <Trash2 size={16} />
                                          </button>
                                        </a>
                                      ))}
                                    </div>
                                  </div>
                                ));
                              })()}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {activeSubView === "RESOURCES" && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-end">
                          <div className="relative" data-resource-filter-menu>
                            <button
                              type="button"
                              onClick={() => setIsResourceFilterMenuOpen((v) => !v)}
                              className="px-4 py-2 rounded-2xl bg-white border border-slate-100 shadow-sm text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all flex items-center gap-2"
                              aria-haspopup="menu"
                              aria-expanded={isResourceFilterMenuOpen}
                            >
                              <Filter size={14} className="text-slate-400" />
                              {resourceFilter === "ALL" ? "All" : resourceFilter === "PDF" ? "PDFs" : resourceFilter === "IMAGE" ? "Images" : "Links"}
                            </button>

                            {isResourceFilterMenuOpen && (
                              <div
                                role="menu"
                                className="absolute right-0 top-full mt-2 w-44 bg-white rounded-2xl border border-slate-100 shadow-xl overflow-hidden z-10"
                              >
                                {[
                                  { key: "ALL" as const, label: "All" },
                                  { key: "PDF" as const, label: "PDF" },
                                  { key: "IMAGE" as const, label: "Images" },
                                  { key: "LINK" as const, label: "Links" },
                                ].map((opt) => (
                                  <button
                                    key={opt.key}
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setResourceFilter(opt.key);
                                      setIsResourceFilterMenuOpen(false);
                                    }}
                                    className={cn(
                                      "w-full px-4 py-3 text-left text-sm font-bold hover:bg-slate-50 flex items-center justify-between",
                                      resourceFilter === opt.key ? "text-indigo-600" : "text-slate-700"
                                    )}
                                  >
                                    <span>{opt.label}</span>
                                    {resourceFilter === opt.key && <span className="text-[10px] font-bold text-indigo-600">Selected</span>}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                          <button 
                            onClick={() => {
                              setResourceData({ name: "", url: "", type: "PDF" });
                              setIsResourceModalOpen(true);
                            }}
                            className="p-4 bg-red-50 text-red-600 rounded-2xl border border-red-100 font-bold text-xs flex flex-col items-center gap-2 hover:bg-red-100 transition-all"
                          >
                            <File size={20} />
                            Add PDF
                          </button>
                          <button 
                            onClick={() => {
                              setResourceData({ name: "", url: "", type: "YOUTUBE" });
                              setIsResourceModalOpen(true);
                            }}
                            className="p-4 bg-indigo-50 text-indigo-600 rounded-2xl border border-indigo-100 font-bold text-xs flex flex-col items-center gap-2 hover:bg-indigo-100 transition-all"
                          >
                            <Youtube size={20} />
                            Add YouTube
                          </button>
                          <button
                            onClick={() => {
                              setResourceData({ name: "", url: "", type: "IMAGE" });
                              setIsResourceModalOpen(true);
                            }}
                            className="p-4 bg-emerald-50 text-emerald-700 rounded-2xl border border-emerald-100 font-bold text-xs flex flex-col items-center gap-2 hover:bg-emerald-100 transition-all"
                          >
                            <ImagePlus size={20} />
                            Add Image
                          </button>
                        </div>

                        {isFetchingDetails ? (
                          <div className="flex justify-center py-10"><Loader2 className="animate-spin text-indigo-600" /></div>
                        ) : (
                          (() => {
                            const filtered = examResources
                            .filter((res) => {
                              if (resourceFilter === "ALL") return true;
                              if (resourceFilter === "PDF") return res?.type === "PDF";
                              if (resourceFilter === "IMAGE") return res?.type === "IMAGE";
                              // LINK includes YOUTUBE and LINK
                              return res?.type === "YOUTUBE" || res?.type === "LINK";
                            });

                            if (examResources.length === 0) {
                              return (
                                <div className="text-center py-10 text-slate-400">
                                  <BookOpen size={40} className="mx-auto mb-4 opacity-10" />
                                  <p className="text-sm font-medium">No resources uploaded yet.</p>
                                </div>
                              );
                            }

                            if (filtered.length === 0) {
                              return (
                                <div className="text-center py-10 text-slate-400">
                                  <BookOpen size={40} className="mx-auto mb-4 opacity-10" />
                                  <p className="text-sm font-medium">No {resourceFilter === "ALL" ? "" : resourceFilter.toLowerCase()} resources found.</p>
                                </div>
                              );
                            }

                            return filtered.map((res) => (
                            <div key={res.id} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 group">
                              <div className={cn(
                                "w-10 h-10 rounded-xl flex items-center justify-center",
                                res.type === "PDF"
                                  ? "bg-red-50 text-red-600"
                                  : res.type === "IMAGE"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-indigo-50 text-indigo-600"
                              )}>
                                {res.type === "PDF" ? <File size={20} /> : res.type === "IMAGE" ? <ImageIcon size={20} /> : <Youtube size={20} />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <h5 className="text-sm font-bold text-slate-900 truncate">{res.name}</h5>
                                {res.type === "IMAGE" ? (
                                  <a href={res.url} target="_blank" rel="noreferrer" className="text-[10px] text-indigo-600 font-bold hover:underline truncate block">
                                    {typeof res.url === "string" && res.url.startsWith("data:") ? "Local image" : res.url}
                                  </a>
                                ) : res.type === "PDF" ? (
                                  <a href={res.url} target="_blank" rel="noreferrer" className="text-[10px] text-indigo-600 font-bold hover:underline truncate block">
                                    {typeof res.url === "string" && res.url.startsWith("data:application/pdf") ? "Local PDF" : res.url}
                                  </a>
                                ) : (
                                  <a href={res.url} target="_blank" rel="noreferrer" className="text-[10px] text-indigo-600 font-bold hover:underline truncate block">
                                    {res.url}
                                  </a>
                                )}
                              </div>
                              <button 
                                onClick={() => handleDeleteResource(res.id)}
                                className="p-2 text-slate-300 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-all"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                            ));
                          })()
                        )}
                      </div>
                    )}

                    {(activeSubView === "QUIZ" || activeSubView === "AI") && (
                      <div className="bg-indigo-50 p-8 rounded-3xl border border-indigo-100 text-center">
                        <Sparkles size={40} className="text-indigo-600 mx-auto mb-4" />
                        <h5 className="text-lg font-bold text-indigo-900 mb-2">Coming Soon!</h5>
                        <p className="text-sm text-indigo-700/70">We're working on AI-powered quiz generation and study assistance for this exam.</p>
                      </div>
                    )}
                  </div>
                )}

                {!activeSubView && (
                  <div className="mt-8 bg-white p-8 rounded-[32px] border border-slate-100 shadow-sm">
                    <h4 className="text-lg font-bold text-slate-900 mb-6">Study Progress</h4>
                    <div className="space-y-6">
                      <div>
                        <div className="flex justify-between text-sm font-bold mb-2">
                          <span className="text-slate-600">Core Concepts</span>
                          <span className="text-indigo-600">85%</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-indigo-500 rounded-full" style={{ width: "85%" }}></div>
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-sm font-bold mb-2">
                          <span className="text-slate-600">Practice Problems</span>
                          <span className="text-indigo-600">40%</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-indigo-500 rounded-full" style={{ width: "40%" }}></div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isCompleteExamModalOpen && selectedExam && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                if (isCompletingExam) return;
                setIsCompleteExamModalOpen(false);
                setCompleteExamError("");
              }}
              className="fixed inset-0 bg-slate-950/30 backdrop-blur-sm z-[100]"
            />
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.96 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="fixed inset-x-6 top-1/2 z-[110] mx-auto w-[calc(100%-3rem)] max-w-sm -translate-y-1/2 rounded-[32px] border border-slate-100 bg-white p-6 shadow-[0_32px_80px_rgba(15,23,42,0.18)]"
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleCompleteExam();
                }}
              >
                <div className="mb-6">
                  <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-slate-400">Complete Exam</div>
                  <h3 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Enter Exam Score</h3>
                  <p className="mt-2 text-sm font-medium text-slate-500">
                    Save the final score to grades and remove this exam from the active list.
                  </p>
                </div>

                <div className="space-y-2">
                  <label htmlFor="complete-exam-score" className="text-sm font-bold text-slate-700">
                    Score
                  </label>
                  <input
                    id="complete-exam-score"
                    type="text"
                    inputMode="numeric"
                    autoFocus
                    value={completeExamScore}
                    onChange={(e) => handleCompleteExamScoreChange(e.target.value)}
                    className={cn(
                      "w-full rounded-2xl border bg-slate-50 px-4 py-3 text-lg font-bold text-slate-900 outline-none transition-all",
                      completeExamError
                        ? "border-red-200 focus:border-red-400 focus:ring-4 focus:ring-red-100"
                        : "border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    )}
                    placeholder="0 - 100"
                    aria-invalid={Boolean(completeExamError)}
                    aria-describedby={completeExamError ? "complete-exam-score-error" : undefined}
                  />
                  {completeExamError && (
                    <p id="complete-exam-score-error" className="text-sm font-bold text-red-600">
                      {completeExamError}
                    </p>
                  )}
                </div>

                <div className="mt-6 flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCompleteExamModalOpen(false);
                      setCompleteExamError("");
                    }}
                    disabled={isCompletingExam}
                    className="flex-1 rounded-2xl bg-slate-100 px-4 py-3 text-sm font-bold text-slate-700 transition-all hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCompletingExam}
                    className="flex-1 rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-all hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 flex items-center justify-center gap-2"
                  >
                    {isCompletingExam ? <Loader2 size={18} className="animate-spin" /> : "Submit"}
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Note Modal */}
      <AnimatePresence>
        {isNoteModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsNoteModalOpen(false)}
              className="fixed inset-0 bg-black/20 backdrop-blur-sm z-[80]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="fixed inset-0 m-auto w-full max-w-lg h-fit bg-white rounded-[40px] shadow-2xl z-[90] p-10 overflow-hidden"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
                    <FileText size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">{editingNote ? "Edit Note" : "Add Note"}</h3>
                    <p className="text-sm text-slate-500">Write down your study points</p>
                  </div>
                </div>
                <button onClick={() => setIsNoteModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all">
                  <X size={24} />
                </button>
              </div>

              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 ml-1">Content</label>
                  <textarea
                    required
                    rows={6}
                    value={noteContent}
                    onChange={e => setNoteContent(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-none"
                    placeholder="Write your notes here..."
                  />
                </div>

                <div className="pt-4 flex gap-4">
                  <button
                    onClick={handleAddNote}
                    disabled={submitting}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 className="animate-spin" size={20} /> : <><Save size={20} /> {editingNote ? "Update" : "Save"} Note</>}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Resource Modal */}
      <AnimatePresence>
        {isResourceModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsResourceModalOpen(false)}
              className="fixed inset-0 bg-black/20 backdrop-blur-sm z-[80]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="fixed inset-0 m-auto w-full max-w-lg h-fit bg-white rounded-[40px] shadow-2xl z-[90] p-10 overflow-hidden"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600">
                    <BookOpen size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">Add Resource</h3>
                    <p className="text-sm text-slate-500">Link a PDF, YouTube video, or image</p>
                  </div>
                </div>
                <button onClick={() => setIsResourceModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all">
                  <X size={24} />
                </button>
              </div>

              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 ml-1">Resource Name</label>
                  <input
                    type="text"
                    required
                    value={resourceData.name}
                    onChange={e => setResourceData({ ...resourceData, name: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    placeholder={resourceData.type === "IMAGE" ? "e.g. Diagram / Screenshot" : "e.g. Lecture PDF"}
                  />
                  {resourceData.type === "IMAGE" && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {Array.from(
                        new Set(
                          (examResources || [])
                            .filter((r) => r?.type === "IMAGE")
                            .map((r) => String(r?.name ?? "").trim())
                            .filter(Boolean)
                        )
                      )
                        .slice(0, 8)
                        .map((topic) => (
                          <button
                            key={topic}
                            type="button"
                            onClick={() => setResourceData((prev) => ({ ...prev, name: topic }))}
                            className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold hover:bg-slate-200 transition-all"
                            title="Use existing topic"
                          >
                            {topic}
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                {resourceData.type === "IMAGE" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-bold text-slate-700 ml-1">Upload Images</label>
                      {(resourceImageFiles.length > 0 || resourceImagePreviewUrls.length > 0) && (
                        <button
                          type="button"
                          onClick={() => {
                            setResourceImageFiles([]);
                            setResourceImagePreviewUrls([]);
                          }}
                          className="text-xs font-bold text-slate-500 hover:text-slate-700"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => {
                        const files = Array.from(e.target.files ?? []) as File[];
                        setResourceImageFiles(files);
                        setResourceImagePreviewUrls((prev) => {
                          prev
                            .filter((u) => typeof u === "string" && u.startsWith("blob:"))
                            .forEach((u) => URL.revokeObjectURL(u));
                          return files.map((f) => URL.createObjectURL(f));
                        });
                        if (files.length > 0 && !resourceData.name.trim()) {
                          setResourceData((prev) => ({ ...prev, name: files[0].name.replace(/\.[^/.]+$/, "") }));
                        }
                      }}
                      className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-2xl file:border-0 file:text-sm file:font-bold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 text-slate-500"
                    />

                    {resourceImageFiles.length > 0 && (
                      <div className="text-xs text-slate-500 font-medium">
                        Selected: <span className="font-bold">{resourceImageFiles.length}</span> image{resourceImageFiles.length === 1 ? "" : "s"}
                      </div>
                    )}

                    {resourceImagePreviewUrls.length > 0 && (
                      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                        <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50">
                          {resourceImagePreviewUrls.slice(0, 6).map((u, idx) => (
                            <div key={idx} className="aspect-video bg-white rounded-2xl overflow-hidden border border-slate-100">
                              <img src={u} alt={`Selected ${idx + 1}`} className="w-full h-full object-cover" />
                            </div>
                          ))}
                          {resourceImagePreviewUrls.length > 6 && (
                            <div className="aspect-video bg-white rounded-2xl overflow-hidden border border-slate-100 flex items-center justify-center text-xs font-bold text-slate-500">
                              +{resourceImagePreviewUrls.length - 6} more
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="text-xs text-slate-400 font-medium">Or paste image URL(s) below (one per line).</div>
                  </div>
                )}

                {resourceData.type === "PDF" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-bold text-slate-700 ml-1">Upload PDF</label>
                      {resourcePdfFile && (
                        <button
                          type="button"
                          onClick={() => setResourcePdfFile(null)}
                          className="text-xs font-bold text-slate-500 hover:text-slate-700"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    <input
                      type="file"
                      accept="application/pdf"
                      onChange={(e) => {
                        const f = (e.target.files?.[0] ?? null) as File | null;
                        setResourcePdfFile(f);
                        if (f && !resourceData.name.trim()) {
                          setResourceData((prev) => ({ ...prev, name: f.name.replace(/\.[^/.]+$/, "") }));
                        }
                      }}
                      className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-2xl file:border-0 file:text-sm file:font-bold file:bg-red-50 file:text-red-700 hover:file:bg-red-100 text-slate-500"
                    />

                    {resourcePdfFile && (
                      <div className="text-xs text-slate-500 font-medium">
                        Selected: <span className="font-bold">{resourcePdfFile.name}</span>
                      </div>
                    )}

                    <div className="text-xs text-slate-400 font-medium">Or paste a PDF URL below.</div>
                  </div>
                )}

                {resourceData.type === "IMAGE" ? (
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 ml-1">Image URL(s)</label>
                    <textarea
                      rows={4}
                      value={resourceData.url}
                      onChange={(e) => setResourceData({ ...resourceData, url: e.target.value })}
                      disabled={resourceImageFiles.length > 0}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-none"
                      placeholder={"https://example.com/image1.png\nhttps://example.com/image2.jpg"}
                    />
                  </div>
                ) : resourceData.type === "PDF" ? (
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 ml-1">PDF URL</label>
                    <div className="relative">
                      <LinkIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                      <input
                        type="url"
                        required={!resourcePdfFile}
                        value={resourceData.url}
                        onChange={e => setResourceData({ ...resourceData, url: e.target.value })}
                        disabled={Boolean(resourcePdfFile)}
                        className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                        placeholder="https://..."
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 ml-1">URL</label>
                    <div className="relative">
                      <LinkIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                      <input
                        type="url"
                        required
                        value={resourceData.url}
                        onChange={e => setResourceData({ ...resourceData, url: e.target.value })}
                        className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                        placeholder="https://..."
                      />
                    </div>
                  </div>
                )}

                <div className="pt-4 flex gap-4">
                  <button
                    onClick={handleAddResource}
                    disabled={submitting}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 className="animate-spin" size={20} /> : (
                      <>
                        <Save size={20} /> Add{" "}
                        {resourceData.type === "IMAGE"
                          ? (resourceImageFiles.length > 1 ? "Images" : "Image")
                          : resourceData.type === "PDF"
                            ? "PDF"
                          : "Resource"}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
