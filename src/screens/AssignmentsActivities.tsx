import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import { AssignmentList } from "./Assignments";
import { ActivityFeed } from "./Activities";

type ActiveTab = "assignments" | "activity";

export default function AssignmentsActivities({ initialTab = "assignments" }: { initialTab?: ActiveTab }) {
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-end">
        <div className="flex items-center gap-3 bg-white p-1.5 rounded-2xl border border-slate-100 shadow-sm">
          <button
            onClick={() => setActiveTab("assignments")}
            className="group relative px-6 py-2.5 rounded-xl text-sm font-bold transition-colors"
          >
            {activeTab === "assignments" && (
              <motion.div
                layoutId="assignments-activity-toggle"
                transition={{ type: "spring", damping: 22, stiffness: 260 }}
                className="absolute inset-0 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-200"
              />
            )}
            <span
              className={cn(
                "relative z-10 transition-colors",
                activeTab === "assignments" ? "text-white" : "text-slate-700 group-hover:text-slate-900"
              )}
            >
              Assignments
            </span>
          </button>

          <button
            onClick={() => setActiveTab("activity")}
            className="group relative px-6 py-2.5 rounded-xl text-sm font-bold transition-colors"
          >
            {activeTab === "activity" && (
              <motion.div
                layoutId="assignments-activity-toggle"
                transition={{ type: "spring", damping: 22, stiffness: 260 }}
                className="absolute inset-0 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-200"
              />
            )}
            <span
              className={cn(
                "relative z-10 transition-colors",
                activeTab === "activity" ? "text-white" : "text-slate-700 group-hover:text-slate-900"
              )}
            >
              Activity
            </span>
          </button>
        </div>
      </div>

      {activeTab === "assignments" ? <AssignmentList /> : <ActivityFeed />}
    </div>
  );
}

function cn(...inputs: Array<string | false | null | undefined>) {
  return inputs.filter(Boolean).join(" ");
}
