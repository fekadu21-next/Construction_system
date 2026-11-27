// src/layouts/site-engineer/SiteEngineerLayout.jsx
import DashboardLayout from "../shared/DashboardLayout.jsx";
import { siteEngineerConfig } from "./siteEngineer.config.js";

export default function SiteEngineerLayout() {
  return <DashboardLayout config={siteEngineerConfig} />;
}