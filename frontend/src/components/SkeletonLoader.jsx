/**
 * ParcelSkeletonGrid
 *
 * Dimension-matched shimmer skeleton cards replacing circular spinners during
 * asynchronous parcel fetching, adhering to the 12-column asymmetric layout.
 *
 * @param   {Object} [props]       - Component props.
 * @param   {number} [props.count] - Number of placeholder cards to render.
 * @returns {JSX.Element}
 */
export function ParcelSkeletonGrid({ count = 4 }) {
  const placeholders = Array.from({ length: count }, (_, idx) => idx);

  return (
    <div
      role="status"
      aria-label="Loading parcels"
      className="grid grid-cols-1 gap-6 md:grid-cols-12"
    >
      {placeholders.map((idx) => {
        const spanClass = idx % 2 === 0 ? 'md:col-span-7' : 'md:col-span-5';
        return (
          <div
            key={idx}
            className={`${spanClass} zine-card animate-shimmer space-y-4 p-5`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="h-3 w-24 rounded bg-ink/15" />
                <div className="h-5 w-44 rounded bg-ink/20" />
              </div>
              <div className="h-6 w-24 rounded-full bg-ink/15" />
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-dashed border-ink/20 pt-4">
              <div className="h-10 rounded bg-ink/10" />
              <div className="h-10 rounded bg-ink/10" />
              <div className="h-10 rounded bg-ink/10" />
              <div className="h-10 rounded bg-ink/10" />
            </div>
          </div>
        );
      })}
      <span className="sr-only">Loading parcel data...</span>
    </div>
  );
}

/**
 * PanelSkeletonBlock
 *
 * Dimension-matched shimmer skeleton used on form, tracking, agent, and admin
 * views while API payloads resolve.
 *
 * @param   {Object} [props]       - Component props.
 * @param   {number} [props.rows]  - Number of skeleton row bars.
 * @returns {JSX.Element}
 */
export function PanelSkeletonBlock({ rows = 4 }) {
  const items = Array.from({ length: rows }, (_, idx) => idx);

  return (
    <div
      role="status"
      aria-label="Loading panel content"
      className="zine-card animate-shimmer space-y-4 p-6"
    >
      <div className="h-6 w-1/3 rounded bg-ink/20" />
      <div className="space-y-3">
        {items.map((idx) => (
          <div key={idx} className="h-14 w-full rounded bg-ink/10" />
        ))}
      </div>
      <span className="sr-only">Loading content...</span>
    </div>
  );
}
