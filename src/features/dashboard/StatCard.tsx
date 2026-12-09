interface StatCardProps {
  label: string
  // The big number or amount, already formatted for the screen.
  value: string
  // A short line that tells what the number counts.
  hint: string
}

// One small card of the Dashboard: a label, a big value and a hint.
function StatCard({ label, value, hint }: StatCardProps) {
  return (
    <div className="dashboard-card dashboard-stat">
      <p className="dashboard-stat__label">{label}</p>
      <p className="dashboard-stat__value">{value}</p>
      <p className="dashboard-stat__hint">{hint}</p>
    </div>
  )
}

export default StatCard
