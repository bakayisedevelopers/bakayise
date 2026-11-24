import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { BakayiseProduct } from '../data/products';

interface InquirySectionProps {
  products: BakayiseProduct[];
  preselectedProductId: string;
}

export const InquirySection: React.FC<InquirySectionProps> = ({
  products,
  preselectedProductId,
}) => {
  const [targetEntity, setTargetEntity] = useState<string>(
    preselectedProductId || 'bakayise-parent',
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<{
    name: string;
    entityLabel: string;
    email: string;
  } | null>(null);

  useEffect(() => {
    if (preselectedProductId) {
      setTargetEntity(preselectedProductId);
      setSubmittedRecord(null);
    }
  }, [preselectedProductId]);

  const getEntityLabel = (id: string) => {
    if (id === 'bakayise-parent') return 'Bakayise (Parent Company)';
    return products.find((p) => p.id === id)?.name || 'Bakayise';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) {
      setError('Please enter your full name.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (trimmedMessage.length < 10) {
      setError('Please provide a brief description of your inquiry (at least 10 characters).');
      return;
    }

    setSubmittedRecord({
      name: trimmedName,
      entityLabel: getEntityLabel(targetEntity),
      email: trimmedEmail,
    });
    setFullName('');
    setEmail('');
    setMessage('');
  };

  return (
    <section id="contact" className="py-16 lg:py-20 bg-[#FAFAFA]">
      <div className="max-w-[1200px] mx-auto px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Column: Direct Contact Context */}
          <div className="lg:col-span-5">
            <p className="text-xs font-medium text-[#007A87] mb-2">
              Direct Routing · Product & Corporate Desk
            </p>
            <h2 className="font-display text-3xl lg:text-4xl font-bold text-[#0F1B24] tracking-tight text-balance">
              Connect with Bakayise or a product team
            </h2>
            <p className="mt-4 text-base text-slate-600 leading-relaxed">
              Use this form to contact Bakayise management for partnerships and general inquiries,
              or reach out directly regarding Assistant, Examifying, Uncedo, or other products.
            </p>

            <div className="mt-8 pt-6 border-t border-slate-200 space-y-3 text-sm text-slate-600">
              <div>
                <span className="font-semibold text-[#0F1B24]">Corporate Desk:</span>{' '}
                corporate@bakayise.com
              </div>
              <div>
                <span className="font-semibold text-[#0F1B24]">Business Hours:</span> Monday –
                Friday, 08:00 – 17:00
              </div>
            </div>
          </div>

          {/* Right Column: Validated Inquiry Form */}
          <div className="lg:col-span-7">
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
              {submittedRecord ? (
                <div className="py-6 space-y-4">
                  <div className="inline-flex items-center gap-2 text-[#007A87] font-semibold text-sm">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Inquiry Recorded</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#0F1B24]">
                    Thank you, {submittedRecord.name}.
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Your inquiry has been routed to{' '}
                    <span className="font-semibold text-[#0F1B24]">
                      {submittedRecord.entityLabel}
                    </span>
                    . A representative will respond to{' '}
                    <span className="font-medium text-[#0F1B24]">{submittedRecord.email}</span>{' '}
                    within one business day.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmittedRecord(null)}
                    className="mt-2 px-4 py-2 text-sm font-medium text-[#0F1B24] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    Send Another Inquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                  <div>
                    <label
                      htmlFor="target-entity"
                      className="block text-sm font-medium text-[#0F1B24] mb-1.5"
                    >
                      Select Product or Bakayise Desk
                    </label>
                    <select
                      id="target-entity"
                      value={targetEntity}
                      onChange={(e) => setTargetEntity(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-[#0F1B24] focus:outline-none focus:ring-2 focus:ring-[#008B99] focus:border-transparent"
                    >
                      <option value="bakayise-parent">
                        Bakayise — Parent Company & Partnerships
                      </option>
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name} ({product.website})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label
                        htmlFor="inquiry-name"
                        className="block text-sm font-medium text-[#0F1B24] mb-1.5"
                      >
                        Full Name
                      </label>
                      <input
                        id="inquiry-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Thabo Mokoena"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-[#0F1B24] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#008B99] focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="inquiry-email"
                        className="block text-sm font-medium text-[#0F1B24] mb-1.5"
                      >
                        Email Address
                      </label>
                      <input
                        id="inquiry-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@company.com"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-[#0F1B24] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#008B99] focus:border-transparent"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="inquiry-message"
                      className="block text-sm font-medium text-[#0F1B24] mb-1.5"
                    >
                      Inquiry Details
                    </label>
                    <textarea
                      id="inquiry-message"
                      rows={4}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tell us which Bakayise product or partnership opportunity you are inquiring about..."
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-[#0F1B24] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#008B99] focus:border-transparent resize-y"
                    />
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5"
                    >
                      {error}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-4 pt-1">
                    <span className="text-xs text-slate-500">
                      Direct routing to {getEntityLabel(targetEntity)}
                    </span>
                    <button
                      type="submit"
                      className="px-6 py-2.5 text-sm font-semibold text-white bg-[#008B99] hover:bg-[#084C61] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] focus-visible:ring-offset-2"
                    >
                      Submit Inquiry
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
