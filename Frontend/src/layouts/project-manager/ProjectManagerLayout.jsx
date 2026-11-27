// src/layouts/project-manager/ProjectManagerLayout.jsx
import DashboardLayout from "../shared/DashboardLayout.jsx";
import { projectManagerConfig } from "./projectManager.config.js";

export default function ProjectManagerLayout() {
  return <DashboardLayout config={projectManagerConfig} />;
}