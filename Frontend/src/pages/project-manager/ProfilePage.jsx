import ProfileSettingsView from "../../components/profile/ProfileSettingsView.jsx";

export default function ProjectManagerProfilePage() {
  return (
    <div className="space-y-6">
      <ProfileSettingsView defaultTab="PERSONAL" />
    </div>
  );
}
