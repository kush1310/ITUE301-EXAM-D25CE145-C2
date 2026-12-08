import { Printer, X } from 'lucide-react';

/**
 * generateBarcodeWidths
 *
 * Deterministically converts a trackingId string into alternating bar widths
 * for rendering a crisp vector SVG barcode without relying on external libraries.
 *
 * @param   {string}   trackingId - Parcel tracking identifier.
 * @returns {number[]}            - Array of bar widths in SVG viewBox units.
 */
function generateBarcodeWidths(trackingId) {
  const safeText = String(trackingId || 'SP000000');
  const bars = [];
  for (let index = 0; index < safeText.length; index += 1) {
    const code = safeText.charCodeAt(index);
    bars.push((code % 3) + 1);
    bars.push(((code >> 2) % 2) + 1);
    bars.push(((code >> 4) % 3) + 1);
  }
  return bars;
}

/**
 * WaybillModal
 *
 * Printable Air Waybill (AWB) shipping label and tariff receipt dialog for
 * any booked parcel. Uses client-side parcel metadata only and invokes
 * window.print() for thermal/desktop printing.
 *
 * @param   {Object}      props         - Component props.
 * @param   {Object|null} props.parcel  - Parcel object to display; null closes modal.
 * @param   {Function}    props.onClose - Callback invoked when closing the modal.
 * @returns {JSX.Element|null}
 */
export default function WaybillModal({ parcel, onClose }) {
  if (!parcel) {
    return null;
  }

  const barWidths = generateBarcodeWidths(parcel.trackingId);
  const weightFee = Math.round(20 * Number(parcel.weightKg || 0));
  const basePlusWeight = 50 + weightFee;
  const originLabel =
    parcel.originHubId && typeof parcel.originHubId === 'object'
      ? `${parcel.originHubId.name} (${parcel.originHubId.city})`
      : 'Regional Dispatch Hub';

  let cursorX = 4;
  const barcodeRects = barWidths.map((width, idx) => {
    const rectX = cursorX;
    cursorX += width + 1.5;
    if (idx % 2 === 1) {
      return null;
    }
    return (
      <rect
        key={`${rectX}-${idx}`}
        x={rectX}
        y={4}
        width={width}
        height={40}
        fill="#0f172a"
      />
    );
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="waybill-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 print:hidden">
          <h2 id="waybill-modal-title" className="text-lg font-bold text-slate-900">
            Air Waybill &amp; Tariff Receipt
          </h2>
          <button
            type="button"
            aria-label="Close waybill dialog"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4 rounded-xl border-2 border-dashed border-slate-300 bg-white p-5">
          <div className="flex items-start justify-between border-b border-slate-200 pb-3">
            <div>
              <p className="text-xl font-extrabold tracking-tight text-slate-900">
                Swift<span className="text-indigo-600">Parcel</span>
              </p>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
                Regional Courier Waybill
              </p>
            </div>
            <span className="rounded-md border border-slate-900 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-slate-900">
              {parcel.serviceType}
            </span>
          </div>

          <div className="flex flex-col items-center rounded-lg bg-slate-50 py-3">
            <svg
              viewBox={`0 0 ${Math.max(cursorX + 4, 120)} 48`}
              className="h-12 w-full max-w-xs"
              role="img"
              aria-label={`Barcode for ${parcel.trackingId}`}
            >
              {barcodeRects}
            </svg>
            <p className="mt-1 font-mono text-sm font-bold tracking-widest text-slate-900">
              {parcel.trackingId}
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="font-semibold uppercase text-slate-500">Origin Hub</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">{originLabel}</dd>
            </div>
            <div>
              <dt className="font-semibold uppercase text-slate-500">Destination City</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">{parcel.destinationCity}</dd>
            </div>
            <div>
              <dt className="font-semibold uppercase text-slate-500">Weight</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">{parcel.weightKg} kg</dd>
            </div>
            <div>
              <dt className="font-semibold uppercase text-slate-500">Status</dt>
              <dd className="mt-0.5 font-semibold capitalize text-slate-900">{parcel.status}</dd>
            </div>
          </dl>

          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
            <div className="flex justify-between">
              <span>Base Dispatch Fee</span>
              <span className="font-mono">₹50</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span>Weight Tariff ({parcel.weightKg} kg × ₹20)</span>
              <span className="font-mono">₹{weightFee}</span>
            </div>
            {parcel.serviceType === 'express' && (
              <div className="mt-1 flex justify-between text-indigo-700">
                <span>Express Priority Multiplier (1.5× on ₹{basePlusWeight})</span>
                <span className="font-mono">Applied</span>
              </div>
            )}
            <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
              <span>Total Charged</span>
              <span className="font-mono">₹{parcel.charge}</span>
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-3 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print Waybill</span>
          </button>
        </div>
      </div>
    </div>
  );
}
