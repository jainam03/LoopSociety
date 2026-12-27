import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

/**
 * Exact counts transcribed from the 20 attached resident survey responses
 * (public/assets/aistudio/survey_responses_73a873e1.pdf, n = 20).
 */
const REPORTING_CHANNELS = [
  { label: 'WhatsApp group', count: 15, fill: '#0F5C4D' },
  { label: 'Direct call / msg', count: 13, fill: '#1F7A68' },
  { label: 'Physical register', count: 3, fill: '#6E7B76' },
  { label: 'Other', count: 2, fill: '#9AA9A3' },
  { label: 'Existing app', count: 1, fill: '#CBD5D0' },
];

const RESOLUTION_TIMES = [
  { label: 'Same day\n(<24 hrs)', short: '<24 hrs', count: 5, fill: '#0F5C4D' },
  { label: '2–3 days\n(24–72 hrs)', short: '2–3 days', count: 11, fill: '#3B6F63' },
  { label: '4–7 days', short: '4–7 days', count: 3, fill: '#B45309' },
  { label: '>1 week /\nunresolved', short: '>1 week', count: 1, fill: '#B91C1C' },
];

/**
 * Stacked 1–5 importance distribution across the 5 rating columns visible in the PDF.
 * Exact column header text is cropped out of the PDF export, so columns are indexed honestly.
 */
const RATING_DISTRIBUTION = [
  { col: 'Rating 1', avg: '3.65', high: 13, neutral: 3, low: 4 },
  { col: 'Rating 2', avg: '3.95', high: 14, neutral: 2, low: 4 },
  { col: 'Rating 3', avg: '3.85', high: 13, neutral: 4, low: 3 },
  { col: 'Rating 4', avg: '3.90', high: 15, neutral: 2, low: 3 },
  { col: 'Rating 5', avg: '4.00', high: 15, neutral: 1, low: 4 },
];

const MONTHLY_PRICING = [
  { label: 'Free / ads', count: 2, fill: '#9AA9A3' },
  { label: '₹1k–₹2k', count: 12, fill: '#0F5C4D' },
  { label: '₹2k–₹3.5k', count: 3, fill: '#3B6F63' },
  { label: '₹3.5k+', count: 3, fill: '#141C19' },
];

const SAMPLE_QUOTES = [
  '“Lack of accountability and visibility”',
  '“Not resolved until society meetings”',
  '“The biggest frustration is the lack of timely responses and follow-ups”',
];

const tooltipStyle = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #E2E8E5',
  borderRadius: '6px',
  fontSize: '12px',
  color: '#141C19',
  boxShadow: '0 4px 12px rgba(20, 28, 25, 0.08)',
};

export const SurveyInsightsSection: React.FC = () => {
  return (
    <section
      id="research"
      className="border-t border-[#E2E8E5] bg-[#F6F8F7] scroll-mt-16"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 lg:py-24">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-[#0F5C4D]">
              Survey findings · n = 20 residents
            </p>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#141C19]">
              Grounded in real resident responses—including the skepticism.
            </h2>
            <p className="text-sm text-[#4A5752] leading-relaxed">
              Counts below come directly from the 20 attached housing-society survey responses across small (&lt;50 flats: 7), medium (50–150 flats: 7), and large (150+ flats: 6) societies.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E7B76] tabular-nums shrink-0">
            <span>23–27 Dec 2026</span>
            <span aria-hidden="true">·</span>
            <span>All owners &amp; tenants</span>
          </div>
        </div>

        {/* 2x2 Chart Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Chart 1: Reporting channels */}
          <article className="border border-[#E2E8E5] rounded-xl bg-white p-6 flex flex-col">
            <div className="mb-4">
              <h3 className="font-display text-base font-semibold text-[#141C19]">
                Where complaints are reported today
              </h3>
              <p className="text-xs text-[#6E7B76] mt-0.5">
                Multi-select responses (out of 20 residents) · WhatsApp &amp; direct calls dominate
              </p>
            </div>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={REPORTING_CHANNELS}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E5" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, 20]}
                    tick={{ fontSize: 11, fill: '#6E7B76' }}
                    allowDecimals={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={110}
                    tick={{ fontSize: 11, fill: '#141C19' }}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value) => [`${String(value ?? 0)} of 20 residents`, 'Reported via']}
                    cursor={{ fill: '#F6F8F7' }}
                  />
                  <Bar dataKey="count" radius={[0, 3, 3, 0]} barSize={20}>
                    {REPORTING_CHANNELS.map((entry) => (
                      <Cell key={entry.label} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </article>

          {/* Chart 2: Typical resolution time */}
          <article className="border border-[#E2E8E5] rounded-xl bg-white p-6 flex flex-col">
            <div className="mb-4">
              <h3 className="font-display text-base font-semibold text-[#141C19]">
                Typical issue resolution time
              </h3>
              <p className="text-xs text-[#6E7B76] mt-0.5">
                Single-choice (n = 20) · 15 of 20 wait 24 hours or longer for closure
              </p>
            </div>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={RESOLUTION_TIMES}
                  margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E5" vertical={false} />
                  <XAxis
                    dataKey="short"
                    tick={{ fontSize: 11, fill: '#4A5752' }}
                  />
                  <YAxis
                    domain={[0, 12]}
                    tick={{ fontSize: 11, fill: '#6E7B76' }}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value) => [`${String(value ?? 0)} residents`, 'Count']}
                    cursor={{ fill: '#F6F8F7' }}
                  />
                  <Bar dataKey="count" radius={[3, 3, 0, 0]} barSize={40}>
                    {RESOLUTION_TIMES.map((entry) => (
                      <Cell key={entry.short} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </article>

          {/* Chart 3: Rating spread (non-unanimous nuance) */}
          <article className="border border-[#E2E8E5] rounded-xl bg-white p-6 flex flex-col">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#141C19]">
                  Importance rating spread (1–5 scale)
                </h3>
                <p className="text-xs text-[#6E7B76] mt-0.5">
                  3–4 respondents rated every column low (1–2), not unanimous preference
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[#4A5752]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#0F5C4D]" />
                  4–5
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#CBD5D0]" />
                  3
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#B91C1C]" />
                  1–2
                </span>
              </div>
            </div>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={RATING_DISTRIBUTION}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 0, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E5" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, 20]}
                    tick={{ fontSize: 11, fill: '#6E7B76' }}
                    allowDecimals={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="col"
                    width={64}
                    tick={{ fontSize: 11, fill: '#141C19' }}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ fill: '#F6F8F7' }}
                    formatter={(value, name) => {
                      const label =
                        name === 'high'
                          ? 'Rated 4–5 (high)'
                          : name === 'neutral'
                            ? 'Rated 3 (neutral)'
                            : 'Rated 1–2 (low)';
                      return [`${String(value ?? 0)} residents`, label];
                    }}
                  />
                  <Bar dataKey="high" stackId="a" fill="#0F5C4D" barSize={18} />
                  <Bar dataKey="neutral" stackId="a" fill="#CBD5D0" barSize={18} />
                  <Bar dataKey="low" stackId="a" fill="#B91C1C" radius={[0, 3, 3, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-3 text-[11px] text-[#6E7B76]">
              Column averages: 3.65, 3.95, 3.85, 3.90, and 4.00. Exact column headers were clipped in the source PDF export, so columns are numbered neutrally.
            </p>
          </article>

          {/* Chart 4: Monthly willingness to pay */}
          <article className="border border-[#E2E8E5] rounded-xl bg-white p-6 flex flex-col">
            <div className="mb-4">
              <h3 className="font-display text-base font-semibold text-[#141C19]">
                Monthly society price preference
              </h3>
              <p className="text-xs text-[#6E7B76] mt-0.5">
                Single-choice (n = 20) · 12 of 20 cluster around ₹1,000–₹2,000 / month
              </p>
            </div>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={MONTHLY_PRICING}
                  margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E5" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#4A5752' }}
                  />
                  <YAxis
                    domain={[0, 14]}
                    tick={{ fontSize: 11, fill: '#6E7B76' }}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value) => [`${String(value ?? 0)} residents`, 'Selected']}
                    cursor={{ fill: '#F6F8F7' }}
                  />
                  <Bar dataKey="count" radius={[3, 3, 0, 0]} barSize={40}>
                    {MONTHLY_PRICING.map((entry) => (
                      <Cell key={entry.label} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-3 text-[11px] text-[#6E7B76]">
              Supports keeping LoopSociety lean and focused rather than bundling costly ERP bloat.
            </p>
          </article>
        </div>

        {/* Open-text resident quotes strip */}
        <div className="mt-8 border-t border-[#E2E8E5] pt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          {SAMPLE_QUOTES.map((quote) => (
            <blockquote key={quote} className="space-y-1.5">
              <p className="text-sm font-medium text-[#141C19] leading-snug">
                {quote}
              </p>
              <footer className="text-xs text-[#6E7B76]">
                Open-text survey response
              </footer>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
};
