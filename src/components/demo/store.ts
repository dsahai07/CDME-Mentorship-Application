"use client";

import {
  createDemoData,
  demoSchema,
  STORAGE_KEY,
  type DemoData,
  type Student,
} from "./data";

type Snapshot = { data: DemoData; warning: string; saved: string };
let snapshot: Snapshot | null = null;
const listeners = new Set<() => void>();
function read(): Snapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return {
      data: raw ? demoSchema.parse(JSON.parse(raw)) : createDemoData(),
      warning: "",
      saved: "Changes save in this browser",
    };
  } catch {
    return {
      data: createDemoData(),
      warning:
        "Saved demo data could not be loaded. Sample data is shown; reset the demo to enable saving again.",
      saved: "Storage unavailable",
    };
  }
}
export const serverSnapshot = () => null;
export function getSnapshot() {
  if (!snapshot) snapshot = read();
  return snapshot;
}
export function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      snapshot = read();
      listeners.forEach((notify) => notify());
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}
function commit(data: DemoData, reset = false) {
  const previous = getSnapshot();
  let warning = reset ? "" : previous.warning;
  let saved = "Saved in this browser";
  try {
    if (warning) throw new Error("Storage requires reset");
    localStorage.setItem(STORAGE_KEY, JSON.stringify(demoSchema.parse(data)));
  } catch {
    warning =
      "Changes are only in memory and will be lost on reload. Browser storage is unavailable or saved data needs a reset.";
    saved = "Not saved to browser";
  }
  snapshot = { data, warning, saved };
  listeners.forEach((notify) => notify());
}
export function updateStudent(
  id: string,
  update: (student: Student) => Student,
) {
  const data = getSnapshot().data;
  commit({
    ...data,
    students: data.students.map((s) => (s.id === id ? update(s) : s)),
  });
}
export function resetDemo() {
  commit(createDemoData(), true);
}
