function MetricCard({ icon: Icon, label, value, subtitle, tone = "blue", loading = false }) {
  return (
    <article className={`metric-card tone-${tone}`}>
      <div className="metric-card-header">
        <span className="metric-label">{label}</span>
        {Icon && (
          <span className="metric-icon" aria-hidden="true">
            <Icon size={18} />
          </span>
        )}
      </div>

      <div className="metric-value tabular-nums">
        {loading ? <span className="skeleton skeleton-value" /> : value}
      </div>

      {subtitle && <p className="metric-subtitle">{subtitle}</p>}
    </article>
  );
}

export default MetricCard;
