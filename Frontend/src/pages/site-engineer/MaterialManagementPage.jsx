import React, { useState } from "react";
import { Package, Boxes } from "lucide-react";
import { PageHeader, Tabs } from "../../components/common/index.js";
import SEMaterialRequestsPage from "./MaterialRequestsPage.jsx";
import SEMaterialTrackingPage from "./MaterialTrackingPage.jsx";

const TABS = [
  { id: "requests", label: "My Requests", icon: Package },
  { id: "tracking", label: "Deliveries, Usage & Stock", icon: Boxes },
];

export default function SEMaterialManagementPage() {
  const [activeTab, setActiveTab] = useState("requests");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Material Management"
        subtitle="Submit material requests, record deliveries & inspections, log consumption, and view project stock."
      />
      <Tabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "requests" && <SEMaterialRequestsPage embedded />}
      {activeTab === "tracking" && <SEMaterialTrackingPage embedded />}
    </div>
  );
}
