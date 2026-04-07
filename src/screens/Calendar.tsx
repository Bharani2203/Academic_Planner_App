import { useState, useEffect } from "react";
import { 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  Calendar as CalendarIcon, 
  BookOpen, 
  GraduationCap, 
  StickyNote,
  X,
  Save,
  Loader2
} from "lucide-react";
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  isSameMonth, 
  isSameDay, 
  addDays, 
  eachDayOfInterval,
  parseISO
} from "date-fns";
import { motion, AnimatePresence } from "motion/react";
import api from "../services/api";

export default function Calendar() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const [noteContent, setNoteContent] = useState("");
  const [noteDirty, setNoteDirty] = useState(false);
  const [noteFetching, setNoteFetching] = useState(false);
  const [loading, setLoading] = useState(false);
  const [topicsLoading, setTopicsLoading] = useState(false);
  const [examTopicsById, setExamTopicsById] = useState<Record<number, string[]>>({});
  const [data, setData] = useState<{ assignments: any[], exams: any[], notes: any[] }>({
    assignments: [],
    exams: [],
    notes: []
  });

  useEffect(() => {
    fetchData();
  }, [currentMonth]);

  const fetchData = async () => {
    try {
      const monthStart = startOfMonth(currentMonth);
      const monthEnd = endOfMonth(monthStart);
      const gridStart = startOfWeek(monthStart);
      const gridEnd = endOfWeek(monthEnd);

      const token = localStorage.getItem("token");

      const [assignmentsRes, examsRes, notesRes] = await Promise.all([
        api.get("/assignments"),
        api.get("/exams"),
        api.get("/notes", {
          params: {
            from: format(gridStart, "yyyy-MM-dd"),
            to: format(gridEnd, "yyyy-MM-dd"),
          },
          // If this call still 403s, it is almost certainly a backend auth mismatch (token invalid for that server),
          // not a missing Authorization header.
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          skipAuthRedirect: true,
        } as any).catch((err) => {
          console.error("Failed to fetch notes range:", err);
          return null;
        }),
      ]);
      setData(prev => ({
        ...prev,
        assignments: assignmentsRes.data,
        exams: examsRes.data,
        notes: notesRes ? (notesRes as any).data : prev.notes,
      }));
    } catch (err) {
      console.error(err);
    }
  };

  const mergeNoteCache = (dateKey: string, content: string) => {
    setData((prev) => {
      const existing = prev.notes.find((n) => typeof n?.date === "string" && n.date.startsWith(dateKey));
      if (existing) {
        return {
          ...prev,
          notes: prev.notes.map((n) =>
            typeof n?.date === "string" && n.date.startsWith(dateKey) ? { ...n, content, date: dateKey } : n
          ),
        };
      }
      return { ...prev, notes: [...prev.notes, { id: `local-${dateKey}`, date: dateKey, content }] };
    });
  };

  useEffect(() => {
    const key = format(selectedDate, "yyyy-MM-dd");
    const existing = data.notes.find((n) => typeof n?.date === "string" && n.date.startsWith(key));
    // Only hydrate from cache when we haven't started editing.
    if (!noteDirty) setNoteContent(existing?.content || "");
  }, [selectedDate, data.notes, noteDirty]);

  useEffect(() => {
    if (!isNoteOpen) return;

    const dateKey = format(selectedDate, "yyyy-MM-dd");
    let cancelled = false;
    setNoteFetching(true);

    api
      .get("/notes", { params: { date: dateKey }, skipAuthRedirect: true } as any)
      .then((res) => {
        if (cancelled) return;
        const content = (res.data?.[0]?.content as string | undefined) ?? "";
        // Don't clobber user typing.
        if (!noteDirty) setNoteContent(content);
        mergeNoteCache(dateKey, content);
      })
      .catch((err) => {
        console.error("Failed to fetch note:", err);
      })
      .finally(() => {
        if (!cancelled) setNoteFetching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isNoteOpen, selectedDate, noteDirty]);

  useEffect(() => {
    if (!isNoteOpen) return;

    const key = format(selectedDate, "yyyy-MM-dd");
    const examsForDay = data.exams.filter((e) => typeof e?.date === "string" && e.date.startsWith(key));

    if (examsForDay.length === 0) {
      setExamTopicsById({});
      return;
    }

    let cancelled = false;
    setTopicsLoading(true);

    (async () => {
      try {
        const results = await Promise.all(
          examsForDay.map(async (exam) => {
            const res = await api.get(`/exams/${exam.id}/notes`);
            return { examId: Number(exam.id), notes: res.data as any[] };
          })
        );

        if (cancelled) return;

        const next: Record<number, string[]> = {};
        for (const r of results) {
          next[r.examId] = (r.notes || [])
            .map((n: any) => String(n?.content ?? "").trim())
            .filter(Boolean);
        }
        setExamTopicsById(next);
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setTopicsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isNoteOpen, selectedDate, data.exams]);

  const handleSaveNote = async () => {
    setLoading(true);
    try {
      const dateKey = format(selectedDate, "yyyy-MM-dd");
      await api.post("/notes", {
        date: dateKey,
        content: noteContent
      });
      mergeNoteCache(dateKey, noteContent);
      setNoteDirty(false);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const renderHeader = () => {
    return (
      <div className="flex items-center justify-between mb-8">
        <div className="flex flex-col">
          <h2 className="text-2xl font-bold text-slate-900">{format(currentMonth, "MMMM yyyy")}</h2>
          <p className="text-sm text-slate-500 font-medium">Schedule and manage your academic activities</p>
        </div>
        <div className="flex items-center gap-2 bg-white p-1 rounded-2xl border border-slate-100 shadow-sm">
          <button 
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
          >
            <ChevronLeft size={20} />
          </button>
          <button 
            onClick={() => setCurrentMonth(new Date())}
            className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-indigo-600 transition-colors"
          >
            Today
          </button>
          <button 
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
    );
  };

  const renderDays = () => {
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return (
      <div className="grid grid-cols-7 mb-4">
        {days.map((day, i) => (
          <div key={i} className="text-center text-[11px] font-bold text-slate-400 uppercase tracking-widest py-2">
            {day}
          </div>
        ))}
      </div>
    );
  };

  const renderCells = () => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);

    const rows = [];
    let days = [];
    let day = startDate;

    while (day <= endDate) {
      for (let i = 0; i < 7; i++) {
        const currentDay = day;
        const formattedDate = format(currentDay, "yyyy-MM-dd");
        const hasAssignment = data.assignments.some(
          (a) => typeof a?.end_date === "string" && a.end_date.startsWith(formattedDate)
        );
        const hasExam = data.exams.some((e) => typeof e?.date === "string" && e.date.startsWith(formattedDate));
        const hasNote = data.notes.some(
          (n) =>
            typeof n?.date === "string" &&
            n.date.startsWith(formattedDate) &&
            String(n?.content ?? "").trim().length > 0
        );
        const isSelected = isSameDay(currentDay, selectedDate);
        const isCurrentMonth = isSameMonth(currentDay, monthStart);

        const dayEvents = [
          hasExam && {
            key: "exam",
            label: "Exam",
            dotClassName: "bg-red-500",
            textClassName: "text-red-700",
            pillClassName: "bg-red-500/10",
          },
          hasAssignment && {
            key: "assignment",
            label: "Assignment",
            dotClassName: "bg-blue-500",
            textClassName: "text-blue-700",
            pillClassName: "bg-blue-500/10",
          },
          hasNote && {
            key: "notes",
            label: "Notes",
            dotClassName: "bg-amber-500",
            textClassName: "text-amber-700",
            pillClassName: "bg-amber-500/10",
          },
        ].filter(Boolean) as Array<{
          key: string;
          label: string;
          dotClassName: string;
          textClassName: string;
          pillClassName: string;
        }>;

        days.push(
          <div
            key={currentDay.toString()}
            onClick={() => {
              setSelectedDate(currentDay);
              setIsNoteOpen(true);
              setNoteDirty(false);
            }}
            className={cn(
              "relative h-24 md:h-32 p-2 border border-slate-50 transition-all cursor-pointer group flex flex-col",
              !isCurrentMonth ? "bg-slate-50/30 text-slate-300" : "bg-white text-slate-900",
              isSelected && "bg-indigo-50/50 ring-2 ring-inset ring-indigo-500/20 z-10"
            )}
          >
            <span className={cn(
              "inline-flex items-center justify-center w-7 h-7 text-xs font-bold rounded-lg transition-all",
              isSelected ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" : "group-hover:bg-slate-100"
            )}>
              {format(currentDay, "d")}
            </span>

            {dayEvents.length > 0 && (
              <div className={cn("mt-auto pt-2 flex flex-col gap-1", !isCurrentMonth && "opacity-60")}>
                {dayEvents.map((event) => (
                  <div
                    key={event.key}
                    title={event.label}
                    className={cn(
                      "w-full rounded-full px-2 py-1 flex items-center gap-1.5",
                      event.pillClassName
                    )}
                  >
                    <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", event.dotClassName)} />
                    <span className={cn("text-[10px] font-bold leading-none truncate", event.textClassName)}>
                      {event.label}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
        day = addDays(day, 1);
      }
      rows.push(
        <div className="grid grid-cols-7" key={day.toString()}>
          {days}
        </div>
      );
      days = [];
    }
    return <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">{rows}</div>;
  };

  return (
    <div className="max-w-6xl mx-auto">
      {renderHeader()}
      {renderDays()}
      {renderCells()}

      <AnimatePresence>
        {isNoteOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsNoteOpen(false)}
              className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed bottom-0 left-0 right-0 bg-white rounded-t-[40px] shadow-2xl z-50 p-8 max-h-[80vh] overflow-y-auto"
            >
              <div className="max-w-2xl mx-auto">
                <div className="flex items-center justify-between mb-8">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
                      <StickyNote size={24} />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-slate-900">{format(selectedDate, "MMMM d, yyyy")}</h3>
                      <p className="text-sm text-slate-500">Exams, assignments, and notes for this day</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setIsNoteOpen(false)}
                    className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                  >
                    <X size={24} />
                  </button>
                </div>

                {(() => {
                  const key = format(selectedDate, "yyyy-MM-dd");
                  const dayExams = data.exams.filter((e) => typeof e?.date === "string" && e.date.startsWith(key));
                  const dayAssignments = data.assignments.filter((a) => typeof a?.end_date === "string" && a.end_date.startsWith(key));
                  const hasExistingNote = String(noteContent ?? "").trim().length > 0;

                  return (
                    <div className="space-y-8">
                      <div className="space-y-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-red-50 rounded-2xl flex items-center justify-center text-red-600">
                            <GraduationCap size={20} />
                          </div>
                          <div>
                            <div className="text-sm font-bold text-slate-900">Exams</div>
                            <div className="text-xs text-slate-500">Scheduled for this date</div>
                          </div>
                        </div>

                        {dayExams.length === 0 ? (
                          <div className="text-sm text-slate-500 bg-slate-50 rounded-2xl p-4">No exams on this day.</div>
                        ) : (
                          <div className="space-y-3">
                            {dayExams.map((exam) => {
                              const topics = examTopicsById[Number(exam.id)] || [];
                              return (
                                <div key={exam.id} className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                                  <div className="flex items-start justify-between gap-4">
                                    <div>
                                      <div className="text-sm font-bold text-slate-900">{exam.name}</div>
                                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                                        <span className="font-bold text-slate-600">{exam.course_name}</span>
                                        {exam.room && <span className="text-slate-400">• {exam.room}</span>}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="mt-3">
                                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                                      Topics Covered
                                    </div>
                                    {topicsLoading ? (
                                      <div className="text-sm text-slate-500">Loading topics...</div>
                                    ) : topics.length === 0 ? (
                                      <div className="text-sm text-slate-500">No topics added yet.</div>
                                    ) : (
                                      <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700">
                                        {topics.slice(0, 5).map((t, idx) => (
                                          <li key={idx}>{t}</li>
                                        ))}
                                      </ul>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="space-y-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600">
                            <BookOpen size={20} />
                          </div>
                          <div>
                            <div className="text-sm font-bold text-slate-900">Assignments</div>
                            <div className="text-xs text-slate-500">Due on this date</div>
                          </div>
                        </div>

                        {dayAssignments.length === 0 ? (
                          <div className="text-sm text-slate-500 bg-slate-50 rounded-2xl p-4">No assignments due on this day.</div>
                        ) : (
                          <div className="space-y-3">
                            {dayAssignments.map((a) => (
                              <div key={a.id} className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                                <div className="flex items-start justify-between gap-4">
                                  <div>
                                    <div className="text-sm font-bold text-slate-900">{a.title}</div>
                                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                                      <span className="font-bold text-slate-600">{a.course_name}</span>
                                      <span className="text-slate-400">•</span>
                                      <span className="uppercase font-bold">{a.status?.replace("_", " ")}</span>
                                      <span className="text-slate-400">•</span>
                                      <span className="uppercase font-bold">{a.priority}</span>
                                    </div>
                                  </div>
                                </div>
                                {a.description && (
                                  <div className="mt-2 text-sm text-slate-600 leading-relaxed">{a.description}</div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="space-y-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600">
                            <StickyNote size={20} />
                          </div>
                          <div>
                            <div className="text-sm font-bold text-slate-900">Notes</div>
                            <div className="text-xs text-slate-500">{hasExistingNote ? "Edit existing note" : "Add a note for this day"}</div>
                          </div>
                        </div>

                        <textarea
                          value={noteContent}
                          onChange={(e) => {
                            setNoteDirty(true);
                            setNoteContent(e.target.value);
                          }}
                          placeholder="Write your notes here..."
                          className="w-full h-40 p-6 bg-slate-50 border border-slate-200 rounded-3xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-700 leading-relaxed"
                        />

                        <button
                          onClick={handleSaveNote}
                          disabled={loading || noteFetching}
                          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
                        >
                          {loading ? <Loader2 className="animate-spin" size={20} /> : <><Save size={20} /> Add Note</>}
                        </button>
                      </div>
                    </div>
                  );
                })()}

                <div className="mt-8">
                  <button
                    onClick={() => setIsNoteOpen(false)}
                    className="w-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-4 rounded-2xl transition-all"
                  >
                    Close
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

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(" ");
}
