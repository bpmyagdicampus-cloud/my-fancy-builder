import { useEffect } from "react";
import { useCloud } from "@/lib/cloud";
import { loadCampusDisplay, refreshCampusDisplay } from "@/lib/campus-display";

/** Keeps the campus name, address, chief and department head up to date for every screen and printout. */
export function CampusDisplaySync() {
  const cl = useCloud();
  const userId = cl.status === "ready" ? cl.userId : null;
  useEffect(() => {
    void loadCampusDisplay(userId);
    if (!userId) return;
    const onVisible = () => document.visibilityState === "visible" && void refreshCampusDisplay();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [userId]);
  return null;
}
