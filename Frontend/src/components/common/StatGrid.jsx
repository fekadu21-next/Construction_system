// components/common/StatGrid.jsx
import StatisticsCard from "./StatisticsCard.jsx";

/** items: array of StatisticsCard props */
export default function StatGrid({ items }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {items.map((item) => (
        <StatisticsCard key={item.title} {...item} />
      ))}
    </div>
  );
}