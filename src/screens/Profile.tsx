import React, { useState, useEffect } from "react";
import { 
  User, 
  Mail, 
  GraduationCap, 
  MapPin, 
  Calendar as CalendarIcon,
  Camera,
  Edit2,
  Trophy,
  BookOpen,
  ClipboardList,
  ChevronRight,
  Shield,
  Bell,
  Globe,
  Timer,
  X,
  Save,
  Loader2,
  Clock,
  Moon,
  Sun,
  Smartphone,
  Lock,
  Trash2
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import api from "../services/api";

export default function Profile() {
  const [user, setUser] = useState<any>(JSON.parse(localStorage.getItem("user") || "{}"));
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "settings">("overview");
  const [darkMode, setDarkMode] = useState(false);
  const [formData, setFormData] = useState({
    name: user.name || "",
    location: user.location || "Not set"
  });

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.patch("/user/profile", formData);
      const updatedUser = { ...user, ...res.data.user };
      setUser(updatedUser);
      localStorage.setItem("user", JSON.stringify(updatedUser));
      setIsEditModalOpen(false);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      {/* Profile Header */}
      <div className="bg-white p-10 rounded-[40px] border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row items-center gap-10">
          <div className="relative group">
            <div className="w-32 h-32 rounded-[40px] bg-slate-50 border-4 border-white shadow-xl flex items-center justify-center text-slate-900">
              <User size={72} strokeWidth={1.75} />
            </div>
          </div>

          <div className="flex-1 text-center md:text-left">
            <div className="flex flex-col md:flex-row md:items-center gap-4 mb-4">
              <h2 className="text-3xl font-bold text-slate-900 tracking-tight">{user.name || "Student Name"}</h2>
              <span className="px-4 py-1.5 bg-indigo-50 text-indigo-600 rounded-full text-xs font-bold uppercase tracking-widest border border-indigo-100">
                Undergraduate
              </span>
            </div>
            <div className="flex flex-wrap justify-center md:justify-start gap-6 text-slate-500 font-medium">
              <div className="flex items-center gap-2">
                <Mail size={18} className="text-slate-400" />
                <span>{user.email || "student@university.edu"}</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin size={18} className="text-slate-400" />
                <span>{user.location || "Not set"}</span>
              </div>
              <div className="flex items-center gap-2">
                <CalendarIcon size={18} className="text-slate-400" />
                <span>Joined Sept 2025</span>
              </div>
            </div>
          </div>

          <button 
            onClick={() => setIsEditModalOpen(true)}
            className="bg-slate-900 text-white px-8 py-4 rounded-2xl font-bold shadow-lg shadow-slate-200 hover:bg-slate-800 transition-all flex items-center gap-2"
          >
            <Edit2 size={18} />
            Edit Profile
          </button>
        </div>
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-50 rounded-full -mr-32 -mt-32 blur-3xl opacity-50"></div>
      </div>

      {/* Tabs */}
      <div className="flex p-1 bg-white rounded-2xl border border-slate-100 shadow-sm w-fit">
        <button
          onClick={() => setActiveTab("overview")}
          className={cn(
            "px-6 py-2.5 rounded-xl text-sm font-bold transition-all",
            activeTab === "overview" ? "bg-indigo-600 text-white shadow-md" : "text-slate-500 hover:text-slate-900"
          )}
        >
          Overview
        </button>
        <button
          onClick={() => setActiveTab("settings")}
          className={cn(
            "px-6 py-2.5 rounded-xl text-sm font-bold transition-all",
            activeTab === "settings" ? "bg-indigo-600 text-white shadow-md" : "text-slate-500 hover:text-slate-900"
          )}
        >
          Settings
        </button>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "overview" ? (
          <motion.div
            key="overview"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            {/* Main Stats Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm flex flex-col">
                <h3 className="text-lg font-bold text-slate-900 mb-6">Academic Stats</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
                  {[
                    { label: "Current GPA", value: "3.85", icon: Trophy, color: "text-amber-600", bg: "bg-amber-50" },
                    { label: "Courses Completed", value: "12", icon: BookOpen, color: "text-blue-600", bg: "bg-blue-50" },
                    { label: "Assignments Done", value: "48", icon: ClipboardList, color: "text-emerald-600", bg: "bg-emerald-50" },
                  ].map((stat, i) => (
                    <div key={i} className="flex items-center gap-4 p-4 rounded-3xl bg-slate-50 border border-slate-100/50">
                      <div className={cn("w-10 h-10 rounded-2xl flex items-center justify-center shrink-0", stat.bg, stat.color)}>
                        <stat.icon size={20} />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{stat.label}</p>
                        <p className="text-lg font-bold text-slate-900">{stat.value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm flex flex-col items-center justify-center text-center">
                <div className="w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center text-indigo-600 mb-6 shadow-inner">
                  <CalendarIcon size={40} />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">Monthly Activity</h3>
                <div className="space-y-1">
                  <p className="text-5xl font-bold text-indigo-600">24</p>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Days Visited</p>
                </div>
                <div className="mt-8 w-full max-w-xs h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-500 rounded-full" style={{ width: "80%" }}></div>
                </div>
                <p className="mt-3 text-xs font-bold text-slate-400 uppercase tracking-widest">80% Attendance Rate</p>
              </div>
            </div>

            {/* Achievements Row */}
            <div className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm">
              <h3 className="text-lg font-bold text-slate-900 mb-6">Recent Achievements</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                {[
                  { label: "Straight A's", icon: Trophy, color: "text-amber-500", bg: "bg-amber-50" },
                  { label: "Focus Master", icon: Timer, color: "text-indigo-500", bg: "bg-indigo-50" },
                  { label: "Early Bird", icon: Clock, color: "text-emerald-500", bg: "bg-emerald-50" },
                  { label: "Book Worm", icon: BookOpen, color: "text-blue-500", bg: "bg-blue-50" },
                ].map((item, i) => (
                  <div key={i} className="p-6 rounded-3xl border border-slate-100 flex flex-col items-center gap-4 text-center hover:bg-slate-50 transition-colors">
                    <div className={cn("w-16 h-16 rounded-full flex items-center justify-center", item.bg, item.color)}>
                      <item.icon size={32} />
                    </div>
                    <span className="text-sm font-bold text-slate-900">{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="settings"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Navigation */}
              <div className="lg:col-span-1 space-y-4">
                {[
                  { label: "General", icon: Smartphone, active: true },
                  { label: "Notifications", icon: Bell, active: false },
                  { label: "Security", icon: Shield, active: false },
                  { label: "Language", icon: Globe, active: false },
                ].map((item, i) => (
                  <button
                    key={i}
                    className={cn(
                      "w-full flex items-center gap-4 px-6 py-4 rounded-2xl font-bold transition-all text-left",
                      item.active 
                        ? "bg-white text-indigo-600 shadow-sm border border-slate-100" 
                        : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                    )}
                  >
                    <item.icon size={20} />
                    <span className="text-sm">{item.label}</span>
                  </button>
                ))}
              </div>

              {/* Content */}
              <div className="lg:col-span-2 space-y-8">
                {/* Appearance */}
                <div className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm">
                  <h3 className="text-lg font-bold text-slate-900 mb-8">Appearance</h3>
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400">
                          {darkMode ? <Moon size={24} /> : <Sun size={24} />}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900">Dark Mode</p>
                          <p className="text-xs text-slate-500 font-medium">Adjust the theme of the application</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => setDarkMode(!darkMode)}
                        className={cn(
                          "w-14 h-8 rounded-full p-1 transition-all duration-300",
                          darkMode ? "bg-indigo-600" : "bg-slate-200"
                        )}
                      >
                        <div className={cn(
                          "w-6 h-6 bg-white rounded-full shadow-sm transition-all duration-300",
                          darkMode ? "translate-x-6" : "translate-x-0"
                        )} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Account Details */}
                <div className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm">
                  <h3 className="text-lg font-bold text-slate-900 mb-8">Account Details</h3>
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-slate-700 ml-1">Email Address</label>
                      <div className="relative">
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                        <input
                          type="email"
                          defaultValue={user.email}
                          className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-bold text-slate-700 ml-1">Current Password</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                        <input
                          type="password"
                          placeholder="••••••••"
                          className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Danger Zone */}
                <div className="bg-red-50 p-8 rounded-[40px] border border-red-100">
                  <h3 className="text-lg font-bold text-red-900 mb-2">Danger Zone</h3>
                  <p className="text-red-600/70 text-sm font-medium mb-8">Irreversible actions for your account</p>
                  
                  <div className="space-y-4">
                    <button className="w-full flex items-center justify-between p-4 bg-white rounded-2xl border border-red-100 group hover:bg-red-600 transition-all">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center text-red-600 group-hover:bg-white/20 group-hover:text-white transition-colors">
                          <Trash2 size={20} />
                        </div>
                        <span className="text-sm font-bold text-red-600 group-hover:text-white transition-colors">Delete Account</span>
                      </div>
                      <ChevronRight size={20} className="text-red-200 group-hover:text-white transition-colors" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Profile Modal */}
      <AnimatePresence>
        {isEditModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsEditModalOpen(false)}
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
                    <User size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">Edit Profile</h3>
                    <p className="text-sm text-slate-500">Update your personal information</p>
                  </div>
                </div>
                <button onClick={() => setIsEditModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all">
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleUpdateProfile} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 ml-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    placeholder="Enter your name"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 ml-1">Location</label>
                  <div className="relative">
                    <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                      type="text"
                      required
                      value={formData.location}
                      onChange={e => setFormData({ ...formData, location: e.target.value })}
                      className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                      placeholder="e.g. San Francisco, CA"
                    />
                  </div>
                </div>

                <div className="pt-4 flex gap-4">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 className="animate-spin" size={20} /> : <><Save size={20} /> Save Changes</>}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditModalOpen(false)}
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
