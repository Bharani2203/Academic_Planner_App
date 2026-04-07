import { useState, useEffect, useRef } from "react";
import { 
  Timer, 
  Play, 
  Pause, 
  RotateCcw, 
  Coffee, 
  Brain, 
  Settings as SettingsIcon,
  X,
  CheckCircle2,
  ChevronRight,
  ArrowRight,
  Trophy,
  Sparkles
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

type TimerMode = "FOCUS" | "BREAK";

export default function FocusTimer() {
  const [mode, setMode] = useState<TimerMode>("FOCUS");
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);
  const [totalTime, setTotalTime] = useState(60); // minutes
  const [focusDuration, setFocusDuration] = useState(25); // minutes
  const [breakDuration, setBreakDuration] = useState(5); // minutes
  const [sessionsCompleted, setSessionsCompleted] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isActive && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (timeLeft === 0) {
      handleTimerComplete();
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive, timeLeft]);

  const handleTimerComplete = () => {
    if (mode === "FOCUS") {
      setSessionsCompleted(prev => prev + 1);
      setMode("BREAK");
      setTimeLeft(breakDuration * 60);
    } else {
      setMode("FOCUS");
      setTimeLeft(focusDuration * 60);
    }
    
    // Check if total time reached
    const elapsedMinutes = (sessionsCompleted + 1) * (focusDuration + breakDuration);
    if (elapsedMinutes >= totalTime) {
      setIsActive(false);
      setIsFinished(true);
    }
  };

  const toggleTimer = () => setIsActive(!isActive);
  const resetTimer = () => {
    setIsActive(false);
    setMode("FOCUS");
    setTimeLeft(focusDuration * 60);
    setSessionsCompleted(0);
    setIsFinished(false);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const progress = mode === "FOCUS" 
    ? ((focusDuration * 60 - timeLeft) / (focusDuration * 60)) * 100
    : ((breakDuration * 60 - timeLeft) / (breakDuration * 60)) * 100;

  if (isFinished) {
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-xl mx-auto bg-white p-12 rounded-[40px] shadow-2xl border border-slate-100 text-center"
      >
        <div className="w-24 h-24 bg-emerald-50 rounded-[32px] flex items-center justify-center text-emerald-600 mx-auto mb-8 shadow-lg shadow-emerald-100">
          <Trophy size={48} />
        </div>
        <h2 className="text-3xl font-bold text-slate-900 mb-4">Study Session Complete!</h2>
        <p className="text-slate-500 mb-10 leading-relaxed">Amazing work! You've completed your study goal for today. Take a well-deserved rest.</p>
        
        <div className="grid grid-cols-2 gap-6 mb-10">
          <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
            <div className="text-2xl font-bold text-slate-900">{sessionsCompleted}</div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Sessions</div>
          </div>
          <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
            <div className="text-2xl font-bold text-slate-900">{sessionsCompleted * focusDuration}m</div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Focus Time</div>
          </div>
        </div>

        <button 
          onClick={resetTimer}
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-5 rounded-2xl shadow-xl shadow-indigo-200 transition-all flex items-center justify-center gap-3"
        >
          Start New Session
          <ArrowRight size={20} />
        </button>
      </motion.div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
        <div className="flex flex-col">
          <h2 className="text-2xl font-bold text-slate-900">Focus Timer</h2>
          <p className="text-sm text-slate-500 font-medium">Boost your productivity with the Pomodoro technique</p>
        </div>
        <button 
          onClick={() => setShowSettings(true)}
          className="flex items-center gap-2 px-6 py-3 bg-white border border-slate-100 rounded-2xl text-sm font-bold text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition-all shadow-sm"
        >
          <SettingsIcon size={20} />
          Timer Settings
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        {/* Timer Display */}
        <div className="relative flex flex-col items-center">
          <div className="relative w-72 h-72 md:w-96 md:h-96 flex items-center justify-center">
            {/* Background Circle */}
            <svg className="absolute inset-0 w-full h-full -rotate-90">
              <circle
                cx="50%"
                cy="50%"
                r="45%"
                className="fill-none stroke-slate-100 stroke-[10]"
              />
              <motion.circle
                cx="50%"
                cy="50%"
                r="45%"
                className={cn(
                  "fill-none stroke-[10] stroke-linecap-round transition-colors duration-500",
                  mode === "FOCUS" ? "stroke-indigo-500" : "stroke-emerald-500"
                )}
                strokeDasharray="283"
                animate={{ strokeDashoffset: 283 - (283 * progress) / 100 }}
                transition={{ duration: 1, ease: "linear" }}
              />
            </svg>

            <div className="text-center z-10">
              <motion.div 
                key={mode}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "flex items-center gap-2 px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest mx-auto mb-4",
                  mode === "FOCUS" ? "bg-indigo-50 text-indigo-600" : "bg-emerald-50 text-emerald-600"
                )}
              >
                {mode === "FOCUS" ? <Brain size={14} /> : <Coffee size={14} />}
                {mode} MODE
              </motion.div>
              <div className="text-6xl md:text-8xl font-bold text-slate-900 tracking-tighter tabular-nums">
                {formatTime(timeLeft)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-6 mt-12">
            <button 
              onClick={resetTimer}
              className="p-4 bg-white border border-slate-100 text-slate-400 hover:text-slate-600 rounded-2xl shadow-sm transition-all hover:scale-105"
            >
              <RotateCcw size={24} />
            </button>
            <button 
              onClick={toggleTimer}
              className={cn(
                "w-20 h-20 rounded-[32px] flex items-center justify-center text-white shadow-xl transition-all hover:scale-110 active:scale-95",
                isActive ? "bg-slate-900 shadow-slate-200" : "bg-indigo-600 shadow-indigo-200"
              )}
            >
              {isActive ? <Pause size={32} fill="currentColor" /> : <Play size={32} fill="currentColor" className="ml-1" />}
            </button>
            <button className="p-4 bg-white border border-slate-100 text-slate-400 hover:text-slate-600 rounded-2xl shadow-sm transition-all hover:scale-105">
              <ChevronRight size={24} />
            </button>
          </div>
        </div>

        {/* Info & Stats */}
        <div className="space-y-8">
          <div className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-6">Session Progress</h3>
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400">
                    <CheckCircle2 size={24} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">Completed Sessions</p>
                    <p className="text-xs text-slate-500 font-medium">{sessionsCompleted} of 4 sessions</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-lg font-bold text-indigo-600">{Math.round((sessionsCompleted / 4) * 100)}%</span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400">
                    <Timer size={24} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">Total Focus Time</p>
                    <p className="text-xs text-slate-500 font-medium">{sessionsCompleted * focusDuration} minutes</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-lg font-bold text-indigo-600">{totalTime}m goal</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-indigo-50 p-8 rounded-[40px] border border-indigo-100">
            <div className="flex items-center gap-3 mb-4">
              <Sparkles size={20} className="text-indigo-600" />
              <span className="text-sm font-bold text-indigo-600 uppercase tracking-widest">Pro Tip</span>
            </div>
            <p className="text-indigo-900/70 text-sm leading-relaxed font-medium">
              Taking short breaks every 25 minutes helps maintain high cognitive performance and prevents mental fatigue.
            </p>
          </div>
        </div>
      </div>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSettings(false)}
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
                    <SettingsIcon size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">Timer Settings</h3>
                    <p className="text-sm text-slate-500">Customize your focus sessions</p>
                  </div>
                </div>
                <button onClick={() => setShowSettings(false)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all">
                  <X size={24} />
                </button>
              </div>

              <div className="space-y-8">
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="text-sm font-bold text-slate-700">Focus Duration (min)</label>
                    <span className="text-indigo-600 font-bold">{focusDuration}m</span>
                  </div>
                  <input 
                    type="range" 
                    min="5" max="60" step="5"
                    value={focusDuration}
                    onChange={(e) => setFocusDuration(parseInt(e.target.value))}
                    className="w-full h-2 bg-slate-100 rounded-full appearance-none cursor-pointer accent-indigo-600"
                  />
                </div>

                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="text-sm font-bold text-slate-700">Break Duration (min)</label>
                    <span className="text-emerald-600 font-bold">{breakDuration}m</span>
                  </div>
                  <input 
                    type="range" 
                    min="1" max="30" step="1"
                    value={breakDuration}
                    onChange={(e) => setBreakDuration(parseInt(e.target.value))}
                    className="w-full h-2 bg-slate-100 rounded-full appearance-none cursor-pointer accent-emerald-600"
                  />
                </div>

                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="text-sm font-bold text-slate-700">Total Goal (min)</label>
                    <span className="text-slate-900 font-bold">{totalTime}m</span>
                  </div>
                  <input 
                    type="range" 
                    min="30" max="240" step="30"
                    value={totalTime}
                    onChange={(e) => setTotalTime(parseInt(e.target.value))}
                    className="w-full h-2 bg-slate-100 rounded-full appearance-none cursor-pointer accent-slate-900"
                  />
                </div>

                <button
                  onClick={() => {
                    resetTimer();
                    setShowSettings(false);
                  }}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-2xl shadow-lg shadow-indigo-200 transition-all"
                >
                  Apply & Reset Timer
                </button>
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
