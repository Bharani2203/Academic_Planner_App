import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Calendar as CalendarIcon, Loader2, PencilLine, Plus, Trash2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { motion } from "motion/react";
import { useNavigate } from "react-router-dom";
import {
  deleteTimetableItem,
  generateTimetable as requestGenerateTimetable,
  getTimetable,
  type TimetableItem,
} from "./timetableApi";

function GenerateIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="4" y="5" width="12" height="14" rx="3" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8 10H12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8 13H13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M17.8 4.8L18.3 6.2L19.7 6.7L18.3 7.2L17.8 8.6L17.3 7.2L15.9 6.7L17.3 6.2L17.8 4.8Z" fill="currentColor" />
      <path d="M19.9 8.9L20.7 11.1L22.9 11.9L20.7 12.7L19.9 14.9L19.1 12.7L16.9 11.9L19.1 11.1L19.9 8.9Z" fill="currentColor" />
    </svg>
  );
}

function safeParse(date: string) {
  try {
    const parsed = parseISO(date);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  } catch {
    return null;
  }
}

function getTimeValue(time: string) {
  if (!time?.trim()) return Number.MAX_SAFE_INTEGER;

  const [hourText = "0", minuteText = "0"] = time.split(":");
  const hour = Number(hourText);
  const minute = Number(minuteText);

  if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
    return Number.MAX_SAFE_INTEGER;
  }

  return hour * 60 + minute;
}

function buildTableRows(items: TimetableItem[]) {
  return [...items].sort((a, b) => {
    const dateDiff =
      (safeParse(a.date)?.getTime() ?? Number.MAX_SAFE_INTEGER) -
      (safeParse(b.date)?.getTime() ?? Number.MAX_SAFE_INTEGER);

    if (dateDiff !== 0) return dateDiff;
    return getTimeValue(a.time) - getTimeValue(b.time);
  });
}

export default function Timetable() {
  const navigate = useNavigate();
  const [items, setItems] = useState<TimetableItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const tableRows = useMemo(() => buildTableRows(items), [items]);

  const loadItems = async () => {
    try {
      setError("");
      const data = await getTimetable();
      setItems(data);
    } catch (err) {
      console.error(err);
      setError("Unable to load timetable right now.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    setError("");
    try {
      const data = await requestGenerateTimetable();
      setItems(data);
    } catch (err) {
      console.error(err);
      setError("Unable to generate timetable right now.");
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    setError("");
    try {
      await deleteTimetableItem(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      console.error(err);
      setError("Unable to delete timetable entry right now.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate("/exams")}
        className="inline-flex items-center gap-2 text-indigo-600 hover:text-indigo-700 font-bold transition-all"
      >
        <ArrowLeft size={18} />
        Back
      </button>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col">
          <h2 className="text-2xl font-bold text-slate-900">Timetable</h2>
          <p className="text-sm text-slate-500 font-medium">Generated exam slots with manual edits whenever you need them</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/timetable/add")}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 py-3 rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
          >
            <Plus size={18} />
            Add
          </button>
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold px-6 py-3 rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
          >
            {generating ? <Loader2 size={18} className="animate-spin" /> : <GenerateIcon />}
            {generating ? "Generating..." : "Generate"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-3xl border border-red-100 bg-red-50 px-5 py-4 text-sm font-bold text-red-600">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-[40px] p-10 border border-slate-100 shadow-sm flex flex-col items-center justify-center gap-4 text-slate-500">
          <Loader2 size={28} className="animate-spin text-indigo-600" />
          <div className="text-sm font-bold">Loading timetable...</div>
        </div>
      ) : tableRows.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-[40px] p-8 md:p-10 border border-slate-100 shadow-sm text-center"
        >
          <div className="mx-auto w-16 h-16 rounded-[24px] bg-slate-50 flex items-center justify-center mb-6 border border-slate-100">
            <CalendarIcon size={28} className="text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900">No timetable yet</div>
          <div className="text-sm font-medium text-slate-500 mt-2 max-w-md mx-auto">
            Generate from your upcoming exams or add a manual entry to start building your exam plan.
          </div>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-[36px] border border-slate-100 shadow-sm overflow-hidden"
        >
          <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/70">
            <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-slate-400">Exam Schedule</div>
            <div className="text-xl font-bold text-slate-900 mt-1">Timetable Table Format</div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm text-left">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-100">
                  <th className="px-5 py-4 font-bold text-slate-600 whitespace-nowrap">S.No</th>
                  <th className="px-5 py-4 font-bold text-slate-600 whitespace-nowrap">Date</th>
                  <th className="px-5 py-4 font-bold text-slate-600 whitespace-nowrap">Course No</th>
                  <th className="px-5 py-4 font-bold text-slate-600 whitespace-nowrap">Course Name</th>
                  <th className="px-5 py-4 font-bold text-slate-600 whitespace-nowrap">Time</th>
                  <th className="px-5 py-4 font-bold text-slate-600 whitespace-nowrap">Venue</th>
                  <th className="px-5 py-4 font-bold text-slate-600 whitespace-nowrap text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((item, index) => {
                  const parsedDate = safeParse(item.date);
                  const formattedDate = parsedDate ? format(parsedDate, "dd MMM yyyy") : item.date || "-";

                  return (
                    <tr key={item.id} className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-4 font-semibold text-slate-500 whitespace-nowrap">{index + 1}</td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{formattedDate}</div>
                        {parsedDate && <div className="text-xs font-medium text-slate-400">{format(parsedDate, "EEEE")}</div>}
                      </td>
                      <td className="px-5 py-4 font-semibold text-slate-700 whitespace-nowrap">{item.module?.trim() || "-"}</td>
                      <td className="px-5 py-4 font-bold text-slate-900 whitespace-nowrap">{item.subjectName || "-"}</td>
                      <td className="px-5 py-4 font-medium text-slate-600 whitespace-nowrap">
                        {item.time?.trim() || item.timeSlot || "-"}
                      </td>
                      <td className="px-5 py-4 font-medium text-slate-600 whitespace-nowrap">{item.venue?.trim() || "-"}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => navigate("/timetable/add", { state: { entry: item } })}
                            className="p-2 rounded-xl text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-all"
                            title="Edit"
                          >
                            <PencilLine size={16} />
                          </button>
                          <button
                            onClick={() => handleDelete(item.id)}
                            disabled={deletingId === item.id}
                            className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all disabled:opacity-60"
                            title="Delete"
                          >
                            {deletingId === item.id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}
    </div>
  );
}
