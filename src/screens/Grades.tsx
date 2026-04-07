import { useState, useEffect } from "react";
import { 
  Trophy, 
  BookOpen, 
  GraduationCap, 
  ChevronDown, 
  ChevronUp, 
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
  TrendingUp,
  Award,
  Target
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import api from "../services/api";

export default function Grades() {
  const [grades, setGrades] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedCourse, setExpandedCourse] = useState<number | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [gradesRes, coursesRes] = await Promise.all([
        api.get("/grades"),
        api.get("/courses")
      ]);
      setGrades(gradesRes.data);
      setCourses(coursesRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const calculateGPA = () => {
    if (grades.length === 0) return "0.00";
    // Simple GPA calculation: average of grades
    const total = grades.reduce((acc, g) => acc + g.grade, 0);
    return (total / grades.length).toFixed(2);
  };

  const getGradeLetter = (grade: number) => {
    if (grade >= 4.0) return "A+";
    if (grade >= 3.7) return "A";
    if (grade >= 3.3) return "B+";
    if (grade >= 3.0) return "B";
    if (grade >= 2.7) return "B-";
    return "C";
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col">
          <h2 className="text-2xl font-bold text-slate-900">Grades & Performance</h2>
          <p className="text-sm text-slate-500 font-medium">Monitor your academic progress and GPA performance</p>
        </div>
        <button className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 py-3 rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2">
          <TrendingUp size={20} />
          Performance Report
        </button>
      </div>

      {/* Top Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: "Current GPA", value: calculateGPA(), icon: Award, color: "text-indigo-600", bg: "bg-indigo-50" },
          { label: "Total Courses", value: courses.length, icon: BookOpen, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Best Course", value: "Computer Science", icon: Target, color: "text-emerald-600", bg: "bg-emerald-50" },
        ].map((stat, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4"
          >
            <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm", stat.bg, stat.color)}>
              <stat.icon size={24} />
            </div>
            <div>
              <div className="text-xl font-bold text-slate-900 tracking-tight">{stat.value}</div>
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{stat.label}</div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Course Grades */}
      <div className="space-y-4">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="animate-spin text-indigo-600" size={32} />
          </div>
        ) : courses.length === 0 ? (
          <div className="bg-white p-20 rounded-3xl border border-slate-100 shadow-sm flex flex-col items-center justify-center text-slate-400">
            <Trophy size={64} className="mb-6 opacity-10" />
            <h3 className="text-lg font-bold text-slate-900 mb-2">No grades recorded</h3>
            <p className="text-sm font-medium">Your academic performance will appear here</p>
          </div>
        ) : (
          courses.map((course, i) => {
            const courseGrades = grades.filter(g => g.course_id === course.id);
            const avgGrade = courseGrades.length > 0 
              ? (courseGrades.reduce((acc, g) => acc + g.grade, 0) / courseGrades.length).toFixed(2)
              : "0.00";
            const avgPercentage = courseGrades.length > 0
              ? (courseGrades.reduce((acc, g) => acc + g.percentage, 0) / courseGrades.length).toFixed(0)
              : "0";
            const isExpanded = expandedCourse === course.id;

            return (
              <motion.div
                key={course.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="bg-white rounded-[32px] border border-slate-100 shadow-sm overflow-hidden transition-all"
              >
                <div 
                  onClick={() => setExpandedCourse(isExpanded ? null : course.id)}
                  className="p-8 flex items-center justify-between cursor-pointer hover:bg-slate-50/50 transition-colors"
                >
                  <div className="flex items-center gap-6">
                    <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400">
                      <BookOpen size={24} />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{course.code}</span>
                      <h3 className="text-lg font-bold text-slate-900">{course.name}</h3>
                      <p className="text-xs text-slate-500 font-medium">Instructor: {course.instructor}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-12">
                    <div className="hidden md:block w-48">
                      <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                        <span>Progress</span>
                        <span>{avgPercentage}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${avgPercentage}%` }}></div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-slate-900">{getGradeLetter(parseFloat(avgGrade))}</div>
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{avgGrade} / 4.0</div>
                    </div>
                    <div className="p-2 text-slate-400">
                      {isExpanded ? <ChevronUp size={24} /> : <ChevronDown size={24} />}
                    </div>
                  </div>
                </div>

                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="border-t border-slate-50 bg-slate-50/30"
                    >
                      <div className="p-8 space-y-4">
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Assessment Breakdown</h4>
                        {courseGrades.length === 0 ? (
                          <p className="text-sm text-slate-400 italic">No assessments recorded for this course.</p>
                        ) : (
                          courseGrades.map((grade, j) => (
                            <div key={j} className="bg-white p-4 rounded-2xl border border-slate-100 flex items-center justify-between">
                              <div className="flex items-center gap-4">
                                <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400">
                                  <GraduationCap size={20} />
                                </div>
                                <div>
                                  <p className="text-sm font-bold text-slate-900">{grade.assessment_name}</p>
                                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Weight: 25%</p>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="text-sm font-bold text-indigo-600">{grade.grade} / 4.0</p>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{grade.percentage}%</p>
                              </div>
                            </div>
                          ))
                        )}
                        <button className="w-full py-4 border-2 border-dashed border-slate-200 rounded-2xl text-xs font-bold text-slate-400 hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50/30 transition-all flex items-center justify-center gap-2">
                          <Plus size={16} /> Add Assessment
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(" ");
}
