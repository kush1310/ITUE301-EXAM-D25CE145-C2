import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import { Printer, X } from 'lucide-react';

/**
 * WaybillModal
 *
 * Printable Air Waybill (AWB) shipping label and tariff receipt dialog
 * rendered on the z-[300] modal layer. Generates an ISO/IEC 15417 standard
 * Code 128 barcode using JsBarcode so physical and optical scanners decode the
 * exact trackingId accurately.
 *
 * @param   {Object}      props         - Component props.
 * @param   {Object|null} props.parcel  - Parcel object to display; null closes modal.
 * @param   {Function}    props.onClose - Callback invoked when closing the modal.
 * @returns {JSX.Element|null}
 */
export default function WaybillModal({ parcel, onClose }) {
  const barcodeSvgRef = useRef(null);

  useEffect(() => {
    if (!parcel || !parcel.trackingId || !barcodeSvgRef.current) {
      return;
    }

    JsBarcode(barcodeSvgRef.current, String(parcel.trackingId), {
      format: 'CODE128',
      lineColor: '#141413',
      background: '#faf9f5',
      width: 1.8,
      height: 54,
      displayValue: true,
      font: 'Courier Prime, Courier New, monospace',
      fontSize: 13,
      fontOptions: 'bold',
      margin: 12,
    });
  }, [parcel]);

  if (!parcel) {
    return null;
  }

  const weightFee = Math.round(20 * Number(parcel.weightKg || 0));
  const basePlusWeight = 50 + weightFee;
  const originLabel =
    parcel.originHubId && typeof parcel.originHubId === 'object'
      ? `${parcel.originHubId.name} (${parcel.originHubId.city})`
      : 'Regional Dispatch Hub';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="waybill-modal-title"
      className="fixed inset-0 z-[300] flex items-center justify-center bg-ink/75 p-4 backdrop-blur-xs"
    >
      <div className="zine-card-elevated w-full max-w-lg p-6">
        <div className="flex items-center justify-between border-b border-ink/25 pb-4 print:hidden">
          <h2 id="waybill-modal-title" className="text-lg font-bold text-ink">
            Air Waybill &amp; Tariff Receipt
          </h2>
          <button
            type="button"
            aria-label="Close waybill dialog"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-transparent p-1.5 text-ink/70 transition-colors hover:border-ink/30 hover:bg-paper-dark hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="zine-stamp mt-4 space-y-4 bg-paper p-5">
          <div className="flex items-start justify-between border-b border-ink/25 pb-3">
            <div>
              <p className="text-xl font-bold tracking-tight text-ink">
                Swift<span className="text-orange-deep">Parcel</span>
              </p>
              <p className="text-[11px] font-bold uppercase tracking-widest text-concrete">
                Regional Courier Waybill (Code 128)
              </p>
            </div>
            <span className="rounded border-2 border-ink bg-burnt-orange px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-ink">
              {parcel.serviceType}
            </span>
          </div>

          <div className="flex flex-col items-center overflow-x-auto rounded border border-ink/30 bg-paper-light py-2">
            <svg
              ref={barcodeSvgRef}
              className="max-w-full"
              role="img"
              aria-label={`Code 128 barcode for ${parcel.trackingId}`}
            />
          </div>

          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="font-bold uppercase text-concrete">Origin Hub</dt>
              <dd className="mt-0.5 font-bold text-ink">{originLabel}</dd>
            </div>
            <div>
              <dt className="font-bold uppercase text-concrete">Destination City</dt>
              <dd className="mt-0.5 font-bold text-ink">{parcel.destinationCity}</dd>
            </div>
            <div>
              <dt className="font-bold uppercase text-concrete">Weight</dt>
              <dd className="mt-0.5 font-bold text-ink">{parcel.weightKg} kg</dd>
            </div>
            <div>
              <dt className="font-bold uppercase text-concrete">Status</dt>
              <dd className="mt-0.5 font-bold uppercase text-ink">{parcel.status}</dd>
            </div>
          </dl>

          <div className="torn-divider pt-3 text-xs text-ink">
            <div className="flex justify-between">
              <span>Base Dispatch Fee</span>
              <span className="font-bold">₹50</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span>Weight Tariff ({parcel.weightKg} kg × ₹20)</span>
              <span className="font-bold">₹{weightFee}</span>
            </div>
            {parcel.serviceType === 'express' && (
              <div className="mt-1 flex justify-between text-orange-deep">
                <span>Express Multiplier (1.5× on ₹{basePlusWeight})</span>
                <span className="font-bold">Applied</span>
              </div>
            )}
            <div className="mt-2 flex justify-between border-t border-ink/30 pt-2 text-sm font-bold">
              <span>Total Charged</span>
              <span>₹{parcel.charge}</span>
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-3 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border-[1.5px] border-ink bg-paper-light px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-paper-dark"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-burnt-orange px-4 py-2 text-sm font-bold text-ink transition-all duration-200 hover:bg-ink hover:text-paper-light active:-translate-y-px"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print Waybill</span>
          </button>
        </div>
      </div>
    </div>
  );
}
