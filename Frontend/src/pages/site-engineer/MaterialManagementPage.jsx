import React, { useState } from "react";
import { Package, Boxes } from "lucide-react";
import { PageHeader, Tabs } from "../../components/common/index.js";
import SEMaterialRequestsPage from "./MaterialRequestsPage.jsx";
import SEMaterialTrackingPage from "./MaterialTrackingPage.jsx";

export default function SEMaterialManagementPage() {
  const [activeTab, setActiveTab] = useState("requests");

  const tabs = [
    { id: "requests", label: "My Requests", icon: Package },
    { id: "tracking", label: "Deliveries, Usage & Stock", icon: Boxes },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Material Management"
        subtitle="Submit material requests, record deliveries & inspections, log consumption, and view project stock."
      />
      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "requests" && <SEMaterialRequestsPage />}
      {activeTab === "tracking" && <SEMaterialTrackingPage />}
    </div>
  );
}
