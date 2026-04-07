import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Save } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useLocation, useNavigate } from "react-router-dom";
import { createTimetableItem, getTimetable, type TimetableItem, updateTimetableItem } from "./timetableApi";

function inferTimeSlot(time: string) {
  if (!time.trim()) return "Morning";
  const hour = Number(time.split(":")[0] ?? 9);
  if (!Number.isFinite(hour)) return "Morning";
  if (hour < 12) return "Morning";
  if (hour < 17) return "Afternoon";
  return "Evening";
}

function normalizeTime(time: string) {
  return time.trim();
}

export default function AddTimetable() {
  const navigate = useNavigate();
  const location = useLocation();
  const editingEntry = (location.state as { entry?: TimetableItem } | null)?.entry ?? null;
  const [form, setForm] = useState({
    subjectName: editingEntry?.subjectName ?? "",
    date: editingEntry?.date ?? "",
    time: editingEntry?.time ?? "",
    duration: editingEntry?.duration ?? "",
    venue: editingEntry?.venue ?? "",
    module: editingEntry?.module ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [existingItems, setExistingItems] = useState<TimetableItem[]>([]);
  const [error, setError] = useState("");

  const dayLabel = useMemo(() => {
    if (!form.date.trim()) return "";
    try {
      return format(parseISO(form.date), "EEEE");
    } catch {
      return "";
    }
  }, [form.date]);

  useEffect(() => {
    const loadExistingItems = async () => {
      try {
        const data = await getTimetable();
        setExistingItems(data);
      } catch (err) {
        console.error("Unable to check timetable conflicts:", err);
      }
    };

    loadExistingItems();
  }, []);

  const conflictingEntry = useMemo(() => {
    const date = form.date.trim();
    const time = normalizeTime(form.time);

    if (!date || !time) return null;

    return existingItems.find(
      (item) =>
        item.id !== editingEntry?.id &&
        item.date === date &&
        normalizeTime(item.time) === time
    ) ?? null;
  }, [editingEntry?.id, existingItems, form.date, form.time]);

  const conflictMessage = conflictingEntry
    ? `This time slot is already booked${conflictingEntry.subjectName ? ` for ${conflictingEntry.subjectName}` : ""}.`
    : "";

  const save = async () => {
    if (!form.subjectName.trim() || !form.date.trim()) {
      setError("Please fill Course and Date.");
      return;
    }

    if (conflictMessage) {
      setError(conflictMessage);
      return;
    }

    setSaving(true);
    setError("");
    try {
      const payload = {
        subjectName: form.subjectName.trim(),
        date: form.date.trim(),
        dayLabel,
        timeSlot: inferTimeSlot(form.time),
        time: form.time.trim(),
        duration: form.duration.trim(),
        venue: form.venue.trim(),
        module: form.module.trim(),
        source: editingEntry?.source ?? "manual",
      };

      if (editingEntry) {
        await updateTimetableItem(editingEntry.id, payload);
      } else {
        await createTimetableItem(payload);
      }

      navigate("/timetable");
    } catch (err: any) {
      console.error(err);
      setError(err?.response?.data?.error || "Unable to save timetable entry right now.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-sm font-bold text-indigo-600 hover:text-indigo-700"
        >
          <ArrowLeft size={18} />
          Back
        </button>
        <div className="text-right">
          <h2 className="text-2xl font-bold text-slate-900">{editingEntry ? "Edit Timetable" : "Add Timetable"}</h2>
          <p className="text-sm text-slate-500 font-medium">
            {editingEntry ? "Adjust a generated slot or manual entry" : "Create an exam timetable entry"}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-[40px] border border-slate-100 shadow-sm p-8 space-y-6">
        {error && (
          <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 ml-1">Course</label>
            <input
              value={form.subjectName}
              onChange={(e) => {
                setError("");
                setForm((p) => ({ ...p, subjectName: e.target.value }));
              }}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              placeholder="e.g. Artificial Intelligence"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 ml-1">Date</label>
            <input
              type="date"
              value={form.date}
              onChange={(e) => {
                setError("");
                setForm((p) => ({ ...p, date: e.target.value }));
              }}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 ml-1">Time</label>
            <input
              type="time"
              value={form.time}
              onChange={(e) => {
                setError("");
                setForm((p) => ({ ...p, time: e.target.value }));
              }}
              className={`w-full px-4 py-3 bg-slate-50 border rounded-2xl focus:outline-none focus:ring-2 transition-all ${
                conflictMessage
                  ? "border-red-300 text-red-700 focus:ring-red-500/20 focus:border-red-500"
                  : "border-slate-200 focus:ring-indigo-500/20 focus:border-indigo-500"
              }`}
            />
            {conflictMessage && <p className="text-sm font-medium text-red-600 ml-1">{conflictMessage}</p>}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 ml-1">Duration</label>
            <input
              value={form.duration}
              onChange={(e) => {
                setError("");
                setForm((p) => ({ ...p, duration: e.target.value }));
              }}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              placeholder="e.g. 2 hours"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 ml-1">Venue</label>
            <input
              value={form.venue}
              onChange={(e) => {
                setError("");
                setForm((p) => ({ ...p, venue: e.target.value }));
              }}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              placeholder="e.g. AS-201"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 ml-1">Course No</label>
            <input
              value={form.module}
              onChange={(e) => {
                setError("");
                setForm((p) => ({ ...p, module: e.target.value }));
              }}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              placeholder="e.g. CS301"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            onClick={save}
            disabled={saving}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold px-6 py-3 rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
          >
            <Save size={18} />
            {editingEntry ? "Update Timetable" : "Save Timetable"}
          </button>
        </div>
      </div>
    </div>
  );
}
