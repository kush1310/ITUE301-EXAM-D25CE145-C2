import { useState } from 'react';
import { CheckCircle2, HelpCircle, Mail, MessageSquare, PhoneCall } from 'lucide-react';
import NavBar from '../components/NavBar';

/**
 * SupportPage
 *
 * Contact Us, Help, and Feedback page styled in the zine/manifest aesthetic
 * using an asymmetric 5/7 grid layout.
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
    <div className="min-h-[100dvh]">
      <NavBar />

      <main className="mx-auto max-w-[1280px] space-y-8 px-6 py-8">
        <div className="animate-entry border-b-2 border-ink pb-5">
          <p className="text-xs font-bold uppercase tracking-widest text-burnt-orange">
            Operations Desk &amp; Help
          </p>
          <h1 className="mt-1 text-4xl font-bold text-ink">
            Help, Support &amp; Contact Us
          </h1>
          <p className="mt-1.5 text-sm text-concrete">
            Reach SwiftParcel Operations or log feedback regarding your shipments.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <section className="duct-tape zine-card space-y-4 p-6 lg:col-span-5">
            <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
              <HelpCircle className="h-5 w-5 text-burnt-orange" aria-hidden="true" />
              <span>Frequently Asked Questions</span>
            </h2>
            <div className="space-y-3 text-sm text-ink/85">
              <div>
                <p className="font-bold text-ink">How is the courier fare calculated?</p>
                <p className="text-xs text-concrete">
                  Base ₹50 plus ₹20 per kg, multiplied by 1.5 for express priority.
                </p>
              </div>
              <div>
                <p className="font-bold text-ink">When can I cancel a booked parcel?</p>
                <p className="text-xs text-concrete">
                  Shipments can be cancelled while status remains booked.
                </p>
              </div>
            </div>

            <div className="torn-divider pt-4 text-xs text-ink">
              <p className="flex items-center gap-2 font-bold">
                <Mail className="h-4 w-4 text-burnt-orange" aria-hidden="true" />
                <span>support@swiftparcel.in</span>
              </p>
              <p className="mt-2 flex items-center gap-2 font-bold">
                <PhoneCall className="h-4 w-4 text-burnt-orange" aria-hidden="true" />
                <span>+91 2692 265011 (Regional Dispatch Desk)</span>
              </p>
            </div>
          </section>

          <section className="zine-card p-6 lg:col-span-7">
            <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
              <MessageSquare className="h-5 w-5 text-burnt-orange" aria-hidden="true" />
              <span>Send Feedback</span>
            </h2>

            {submitted && (
              <div className="zine-stamp mt-4 flex items-center gap-2 bg-olive-drab/15 p-3 text-sm font-bold text-ink">
                <CheckCircle2 className="h-4 w-4 text-olive-drab" aria-hidden="true" />
                <span>Thank you. Your feedback has been logged for our support team.</span>
              </div>
            )}

            <form onSubmit={handleFeedbackSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="support-subject"
                  className="block text-xs font-bold uppercase tracking-wider text-ink"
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
                  className="mt-1.5 w-full rounded-lg border border-ink bg-paper px-3.5 py-2.5 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2"
                />
              </div>

              <div>
                <label
                  htmlFor="support-details"
                  className="block text-xs font-bold uppercase tracking-wider text-ink"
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
                  className="mt-1.5 w-full rounded-lg border border-ink bg-paper px-3.5 py-2.5 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2"
                />
              </div>

              <button
                type="submit"
                className="w-full cursor-pointer rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-burnt-orange active:-translate-y-px"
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
