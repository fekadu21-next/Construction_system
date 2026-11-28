// features/material-requests/components/RequestStatCards.jsx
import React from "react";
import { CheckCircle2, Clock, Package, Truck, XCircle } from "lucide-react";
import { StatisticsCard } from "../../../components/common/index.js";

const CARDS = [
  { group: "ALL", title: "Total requests", icon: Package, color: "blue" },
  { group: "PENDING", title: "Pending", icon: Clock, color: "amber" },
  { group: "APPROVED", title: "Approved", icon: CheckCircle2, color: "emerald" },
  { group: "REJECTED", title: "Rejected / changes", icon: XCircle, color: "rose" },
  { group: "PROCUREMENT", title: "In procurement", icon: Truck, color: "purple" },
];

/** Clicking a card filters the table; clicking the active card clears the filter. */
export default function RequestStatCards({ counts, active, onSelect, pendingTitle = "Pending" }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
      {CARDS.map(({ group, title, icon, color }) => (
        <StatisticsCard
          key={group}
          title={group === "PENDING" ? pendingTitle : title}
          value={counts[group]}
          icon={icon}
          color={counts[group] === 0 && group !== "ALL" ? "slate" : color}
          active={active === group}
          onClick={() => onSelect(active === group ? "ALL" : group)}
        />
      ))}
    </div>
  );
}