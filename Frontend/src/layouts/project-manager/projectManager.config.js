// config/projectManager.config.js
import {
  LayoutDashboard, Building2, DollarSign, Calendar, Users,
  Boxes, Truck, Activity, ClipboardCheck, Settings, User as UserIcon,
} from "lucide-react";

const base = "/project-manager";

export const projectManagerConfig = {
  badge: "PM",
  subtitle: "Construction System",
  roleLabel: "Project Manager",
  fallbackName: "Dawit T. (Project Manager)",
  notificationsPath: `${base}/notifications`,
  showLanguageToggle: false,
  showUserInfoInMenu: false,

  navItems: [
    { label: "Overview", path: `${base}/dashboard`, icon: LayoutDashboard, exact: true },
    { label: "My Projects", path: `${base}/projects`, icon: Building2 },
    { label: "Planning & Budget", path: `${base}/planning-budget`, icon: DollarSign },
    { label: "Schedule & Milestones", path: `${base}/schedule`, icon: Calendar },
    { label: "Workforce Management", path: `${base}/workforce`, icon: Users },
    { label: "Material Management", path: `${base}/materials`, icon: Boxes },
    { label: "Equipment Management", path: `${base}/equipment`, icon: Truck },
    { label: "Site Monitoring & Reports", path: `${base}/site-monitoring`, icon: Activity },
    { label: "Project Closeout", path: `${base}/closeout`, icon: ClipboardCheck },
  ],

  menuItems: [
    { label: "My Profile", path: `${base}/profile`, icon: UserIcon },
    { label: "Settings", path: `${base}/settings`, icon: Settings },
  ],
};