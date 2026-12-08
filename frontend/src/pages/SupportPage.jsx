import { useState } from 'react';
import { CheckCircle2, HelpCircle, Mail, MessageSquare, PhoneCall } from 'lucide-react';
import NavBar from '../components/NavBar';

/**
 * SupportPage
 *
 * Contact Us, Help, and Feedback page accessible from the navigation bar so
 * customers and agents can review FAQ guidance or submit operational feedback.
 *
 * @returns {JSX.Element}
 */
export default function SupportPage() {
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [submitted, setSubmitted] = useState(false);

  /**
   * handleFeedbackSubmit
   *
   * Validates and acknowledges customer support feedback submissions.
   *
   * @param   {React.FormEvent<HTMLFormElement>} event - Form submission event.
   * @returns {void}
   */
  function handleFeedbackSubmit(event) {
    event.preventDefault();
    if (!subject.trim() || !details.trim()) {
      return;
    }
    setSubmitted(true);
    setSubject('');
    setDetails('');
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Help, Support &amp; Contact Us
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Reach SwiftParcel Operations or share feedback on your courier booking experience.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <HelpCircle className="h-5 w-5 text-indigo-600" aria-hidden="true" />
              <span>Frequently Asked Questions</span>
            </h2>
            <div className="space-y-3 text-sm text-slate-600">
              <div>
                <p className="font-semibold text-slate-900">How is the courier fare calculated?</p>
                <p>Base ₹50 plus ₹20 per kg, multiplied by 1.5 for express priority.</p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">When can I cancel a booked parcel?</p>
                <p>Parcels can be cancelled while their status is still booked.</p>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 text-sm text-slate-700">
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                <span>support@swiftparcel.in</span>
              </p>
              <p className="mt-1.5 flex items-center gap-2">
                <PhoneCall className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                <span>+91 2692 265011 (Regional Dispatch Desk)</span>
              </p>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <MessageSquare className="h-5 w-5 text-indigo-600" aria-hidden="true" />
              <span>Send Feedback</span>
            </h2>

            {submitted && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>Thank you. Your feedback has been recorded for our support team.</span>
              </div>
            )}

            <form onSubmit={handleFeedbackSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="support-subject"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                >
                  Subject
                </label>
                <input
                  id="support-subject"
                  type="text"
                  required
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  placeholder="Shipment inquiry or service feedback"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="support-details"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                >
                  Message
                </label>
                <textarea
                  id="support-details"
                  rows={4}
                  required
                  value={details}
                  onChange={(event) => setDetails(event.target.value)}
                  placeholder="Include your tracking ID if applicable..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
              >
                Submit Feedback
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
