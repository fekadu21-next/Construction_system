// config/siteEngineer.config.js
import {
  LayoutDashboard, ListChecks, ClipboardList, Boxes, Truck,
  ShieldAlert, ClipboardCheck, Building2, User as UserIcon, Bell,
} from "lucide-react";

const base = "/site-engineer";

export const siteEngineerConfig = {
  badge: "SE",
  subtitle: "Site Operations & Quality",
  roleLabel: "Site Engineer",
  fallbackName: "Site Engineer",
  notificationsPath: `${base}/notifications`,
  showLanguageToggle: true,
  showUserInfoInMenu: true,

  navItems: [
    { label: "Overview", path: `${base}/dashboard`, icon: LayoutDashboard, exact: true },
    { label: "My Projects", path: `${base}/projects`, icon: Building2 },
    { label: "My Activities", path: `${base}/activities`, icon: ListChecks },
    {
      label: "Site Diary & Reports", path: `${base}/reports`, icon: ClipboardList,
      alsoMatch: [`${base}/progress-reports`],
    },
    {
      label: "Material Management", path: `${base}/materials`, icon: Boxes,
      alsoMatch: [`${base}/material-requests`, `${base}/material-tracking`],
    },
    { label: "Equipment Management", path: `${base}/equipment`, icon: Truck },
    { label: "Quality & Safety", path: `${base}/quality-safety`, icon: ShieldAlert },
    { label: "Project Handover", path: `${base}/handover`, icon: ClipboardCheck },
  ],

  menuItems: [
    { label: "Profile Details", path: `${base}/profile`, icon: UserIcon },
    { label: "Notifications", path: `${base}/notifications`, icon: Bell },
  ],
};