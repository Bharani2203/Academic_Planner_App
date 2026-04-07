import React, { useState } from "react";
import { ArrowLeft, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { addManyTimetableItems, makeTimetableId } from "./timetableStore";
import { addDays, format, parseISO } from "date-fns";

export default function GenerateTimetable() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    subjects: "",
    startDate: "",
    examDuration: "2 hours",
    gapDays: "1",
  });
  const [generating, setGenerating] = useState(false);

  const generate = async () => {
    const subjects = form.subjects
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (subjects.length === 0) {
      alert("Please enter subjects (comma separated).");
      return;
    }
    if (!form.startDate.trim()) {
      alert("Please choose a start date.");
      return;
    }

    const gap = Number(form.gapDays);
    if (!Number.isFinite(gap) || gap < 0 || gap > 30) {
      alert("Gap between exams should be between 0 and 30 days.");
      return;
    }

    setGenerating(true);
    try {
      // Simple local generator (placeholder for AI).
      const start = parseISO(form.startDate);
      const items = subjects.map((subjectName, idx) => {
        const date = addDays(start, idx * (gap + 1));
        return {
          id: makeTimetableId(),
          subjectName,
          date: format(date, "yyyy-MM-dd"),
          time: "09:00",
          duration: form.examDuration.trim(),
          venue: "TBD",
          module: "TBD",
        };
      });

      addManyTimetableItems(items);
      navigate("/timetable");
    } finally {
      setGenerating(false);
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
          <h2 className="text-2xl font-bold text-slate-900">Generate Timetable</h2>
          <p className="text-sm text-slate-500 font-medium">Generate a simple timetable (AI placeholder)</p>
        </div>
      </div>

      <div className="bg-white rounded-[40px] border border-slate-100 shadow-sm p-8 space-y-6">
        <div className="space-y-2">
          <label className="text-sm font-bold text-slate-700 ml-1">Courses (comma separated)</label>
          <textarea
            rows={3}
            value={form.subjects}
            onChange={(e) => setForm((p) => ({ ...p, subjects: e.target.value }))}
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-none"
            placeholder="AI, Big Data, Machine Learning"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 ml-1">Start Date</label>
            <input
              type="date"
              value={form.startDate}
              onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 ml-1">Exam Duration</label>
            <input
              value={form.examDuration}
              onChange={(e) => setForm((p) => ({ ...p, examDuration: e.target.value }))}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              placeholder="e.g. 2 hours"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 ml-1">Gap Between Exams (days)</label>
            <input
              type="number"
              min={0}
              max={30}
              value={form.gapDays}
              onChange={(e) => setForm((p) => ({ ...p, gapDays: e.target.value }))}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              placeholder="1"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            onClick={generate}
            disabled={generating}
            className="bg-slate-900 hover:bg-slate-950 disabled:opacity-60 text-white font-bold px-6 py-3 rounded-2xl shadow-lg shadow-slate-300/20 transition-all flex items-center justify-center gap-2"
          >
            <Sparkles size={18} />
            {generating ? "Generating..." : "Generate"}
          </button>
        </div>
      </div>
    </div>
  );
}
