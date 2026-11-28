import React from "react";
import { Layers, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { StatGrid } from "../../../components/common/index.js";

export default function AiInsightsSummary({ summary }) {
  const items = [
    {
      title: "Analyzed projects",
      value: summary.analyzedProjects || 0,
      subtitle: "Across your portfolio",
      icon: Layers,
      color: "blue",
    },
    {
      title: "Schedule risk",
      value: `${summary.highRiskCount || 0} projects`,
      subtitle: "SPI below 0.80",
      icon: ShieldAlert,
      color: "rose",
    },
    {
      title: "On track",
      value: `${summary.onTrackCount || 0} projects`,
      subtitle: "Within schedule & budget",
      icon: ShieldCheck,
      color: "emerald",
    },
    {
      title: "Confidence",
      value: `${summary.averageConfidence || 88}%`,
      subtitle: "Calibrated from field data",
      icon: Sparkles,
      color: "blue",
    },
  ];

  return <StatGrid items={items} />;
}