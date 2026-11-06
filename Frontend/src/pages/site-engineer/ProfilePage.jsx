import ProfileSettingsView from "../../components/profile/ProfileSettingsView.jsx";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export default function SiteEngineerProfilePage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/site-engineer/dashboard"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Dashboard</span>
        </Link>
      </div>

      <ProfileSettingsView defaultTab="PERSONAL" />
    </div>
  );
}
