import api from "../services/api";

export type TimetableItem = {
  id: number;
  subjectName: string;
  date: string;
  dayLabel?: string;
  timeSlot: string;
  time: string;
  duration: string;
  venue: string;
  module: string;
  source: string;
};

function authConfig() {
  const token = localStorage.getItem("token");
  return {
    skipAuthRedirect: true,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  } as any;
}

export async function getTimetable() {
  const response = await api.get("/timetable", authConfig());
  return response.data as TimetableItem[];
}

export async function generateTimetable() {
  const response = await api.post("/timetable/generate", undefined, authConfig());
  return response.data as TimetableItem[];
}

export async function createTimetableItem(payload: Omit<TimetableItem, "id">) {
  const response = await api.post("/timetable", payload, authConfig());
  return response.data as TimetableItem;
}

export async function updateTimetableItem(id: number, payload: Partial<Omit<TimetableItem, "id">>) {
  const response = await api.patch(`/timetable/${id}`, payload, authConfig());
  return response.data as TimetableItem;
}

export async function deleteTimetableItem(id: number) {
  await api.delete(`/timetable/${id}`, authConfig());
}
