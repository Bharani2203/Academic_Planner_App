import React, { useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation, useNavigate } from "react-router-dom";
import { 
  LayoutDashboard, 
  Calendar as CalendarIcon, 
  Bell, 
  BookOpen, 
  ClipboardList, 
  GraduationCap, 
  Trophy, 
  Timer, 
  User, 
  Settings as SettingsIcon,
  List,
  X,
  ChevronRight,
  LogOut,
  Plus,
  Clock,
  AlertCircle,
  MoreVertical,
  Search,
  Filter
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// Utils
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Components
import Dashboard from "./screens/Dashboard";
import Calendar from "./screens/Calendar";
import Notifications from "./screens/Notifications";
import Courses from "./screens/Courses";
import AssignmentsActivities from "./screens/AssignmentsActivities";
import Exams from "./screens/Exams";
import Timetable from "./screens/Timetable";
import AddTimetable from "./screens/AddTimetable";
import GenerateTimetable from "./screens/GenerateTimetable";
import Grades from "./screens/Grades";
import FocusTimer from "./screens/FocusTimer";
import Profile from "./screens/Profile";
import Login from "./screens/Login";
import Register from "./screens/Register";

const MENU_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, path: "/" },
  { id: "calendar", label: "Calendar", icon: CalendarIcon, path: "/calendar" },
  { type: "section", label: "Academic" },
  { id: "courses", label: "Courses & Timetable", icon: BookOpen, path: "/courses" },
  { id: "assignments", label: "Assignments & Activity", icon: ClipboardList, path: "/assignments" },
  { id: "exams", label: "Exams", icon: GraduationCap, path: "/exams" },
  { id: "grades", label: "Grades", icon: Trophy, path: "/grades" },
  { type: "section", label: "Self Care" },
  { id: "focus", label: "Focus Timer", icon: Timer, path: "/focus" },
];

function Sidebar({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  return (
    <>
      {/* Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{ 
          x: isOpen ? 0 : -300,
          opacity: isOpen ? 1 : 0,
          scale: isOpen ? 1 : 0.95
        }}
        transition={{ 
          type: "spring", 
          damping: 20, 
          stiffness: 150,
          mass: 0.8
        }}
        className={cn(
          "fixed top-0 left-0 bottom-0 w-[280px] bg-white border-r border-slate-100 z-50 flex flex-col shadow-2xl shadow-slate-200/50",
          !isOpen && "pointer-events-none"
        )}
      >
        <div className="p-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#DDE1EB] border-2 border-white shadow-lg shadow-slate-200 flex items-center justify-center">
              <GraduationCap size={22} className="text-indigo-600" />
            </div>
            <span className="font-bold text-xl text-slate-900 tracking-tight">Academic</span>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 lg:hidden">
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 py-2 space-y-1">
          {MENU_ITEMS.map((item, index) => {
            if (item.type === "section") {
              return (
                <div key={index} className="px-4 pt-6 pb-2 text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                  {item.label}
                </div>
              );
            }

            const Icon = item.icon!;
            const isActive = location.pathname === item.path;

            return (
              <Link
                key={item.id}
                to={item.path!}
                onClick={() => {
                  if (window.innerWidth < 1024) onClose();
                }}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
                  isActive 
                    ? "bg-indigo-50 text-indigo-600 font-semibold" 
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                <Icon size={20} className={cn(isActive ? "text-indigo-600" : "text-slate-400 group-hover:text-slate-600")} />
                <span className="text-sm">{item.label}</span>
                {isActive && (
                  <motion.div 
                    layoutId="active-indicator"
                    className="ml-auto w-1.5 h-1.5 rounded-full bg-indigo-600" 
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100">
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-500 hover:bg-red-50 transition-colors"
          >
            <LogOut size={20} />
            <span className="text-sm font-medium">Sign Out</span>
          </button>
        </div>
      </motion.aside>
    </>
  );
}

function Layout({ children }: { children: React.ReactNode }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth >= 1024);
  const location = useLocation();

  const pageTitle =
    location.pathname === "/activities"
      ? "Assignments & Activity"
      : MENU_ITEMS.find((item: any) => item.path === location.pathname)?.label || "Academic Planner";

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setIsSidebarOpen(true);
      } else {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <div className="min-h-screen bg-[#F9FAFB] flex">
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      
      <main className={cn(
        "flex-1 transition-all duration-300",
        isSidebarOpen && "lg:pl-[280px]"
      )}>
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-100 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <List size={24} />
            </button>
            <h1 className="text-lg font-bold text-slate-900">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <Link to="/notifications" className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors relative">
              <Bell size={20} />
              <span className="absolute top-2 right-2 w-2 h-2 bg-indigo-500 rounded-full border-2 border-white"></span>
            </Link>
            <Link
              to="/profile"
              className="w-8 h-8 rounded-full bg-white border border-slate-700 flex items-center justify-center hover:ring-2 hover:ring-indigo-500 transition-all"
            >
              <User size={16} className="text-slate-900" />
            </Link>
          </div>
        </header>

        <div className="p-6 max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const token = localStorage.getItem("token");
  return token ? <Layout>{children}</Layout> : <Navigate to="/login" />;
}

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
        <Route path="/calendar" element={<PrivateRoute><Calendar /></PrivateRoute>} />
        <Route path="/notifications" element={<PrivateRoute><Notifications /></PrivateRoute>} />
        <Route path="/courses" element={<PrivateRoute><Courses /></PrivateRoute>} />
        <Route path="/assignments" element={<PrivateRoute><AssignmentsActivities initialTab="assignments" /></PrivateRoute>} />
        <Route path="/exams" element={<PrivateRoute><Exams /></PrivateRoute>} />
        <Route path="/timetable" element={<PrivateRoute><Timetable /></PrivateRoute>} />
        <Route path="/timetable/add" element={<PrivateRoute><AddTimetable /></PrivateRoute>} />
        <Route path="/timetable/generate" element={<PrivateRoute><GenerateTimetable /></PrivateRoute>} />
        <Route path="/grades" element={<PrivateRoute><Grades /></PrivateRoute>} />
        <Route path="/activities" element={<PrivateRoute><AssignmentsActivities initialTab="activity" /></PrivateRoute>} />
        <Route path="/focus" element={<PrivateRoute><FocusTimer /></PrivateRoute>} />
        <Route path="/profile" element={<PrivateRoute><Profile /></PrivateRoute>} />
      </Routes>
    </Router>
  );
}
