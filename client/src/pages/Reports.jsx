import React, { useEffect, useState, useCallback } from 'react';
import { FileSpreadsheet, FileText, Filter } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { reportService } from '../services/reportService';
import { opsService } from '../services/opsService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import { formatCurrency, humanizeLabel, getApiError } from '../utils/formatters';
import StatCard from '../components/dashboard/StatCard';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { TrendingUp, Percent, BedDouble, Clock, UtensilsCrossed, Wrench, Boxes, AlertCircle } from 'lucide-react';

const REPORT_TYPES = [
  { id: 'daily_revenue', label: 'Daily Revenue' },
  { id: 'monthly_revenue', label: 'Monthly Revenue' },
  { id: 'yearly_revenue', label: 'Yearly Revenue' },
  { id: 'occupancy', label: 'Occupancy Report' },
  { id: 'bookings', label: 'Booking Report' },
  { id: 'guests', label: 'Guest Report' },
  { id: 'payments', label: 'Payment Report' },
];

const sixMonthsAgo = () => new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10);
const nextMonth = () => new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

export default function Reports() {
  const { branding, can } = useAuth();
  const toast = useToast();
  const { isDark } = useTheme();
  const sym = branding?.currency_symbol || '$';

  const [type, setType] = useState('monthly_revenue');
  const [from, setFrom] = useState(sixMonthsAgo());
  const [to, setTo] = useState(nextMonth());
  const [report, setReport] = useState(null);
  const [bi, setBi] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState('');

  useEffect(() => {
    opsService.biStats().then(setBi).catch(() => {});
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reportService.getReport({ type, from, to });
      setReport(res.data);
    } catch (err) {
      toast.error(getApiError(err, 'Failed to generate report.'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, from, to]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExport = async (format) => {
    setExporting(format);
    try {
      await reportService.exportFile(format, { type, from, to });
      toast.success(`${format.toUpperCase()} report downloaded.`);
    } catch (err) {
      toast.error(getApiError(err, `Failed to export ${format.toUpperCase()} report.`));
    } finally {
      setExporting('');
    }
  };

  const isRevenueChart = ['daily_revenue', 'monthly_revenue', 'yearly_revenue'].includes(type);
  const moneyKeys = ['revenue', 'refunded', 'gross_value', 'total_spent', 'amount', 'total_amount', 'amount_paid'];

  return (
    <div className="space-y-5">
      {/* Business Intelligence KPI Strip */}
      {bi?.kpis && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatCard title="Occupancy Rate" value={`${bi.kpis.occupancy_rate}%`} subtitle={`Avg Stay: ${bi.kpis.avg_stay_duration} nights`} icon={BedDouble} accent="dark" />
            <StatCard title="ADR" value={formatCurrency(bi.kpis.adr, sym)} subtitle="Average Daily Rate" icon={TrendingUp} accent="gold" />
            <StatCard title="RevPAR" value={formatCurrency(bi.kpis.revpar, sym)} subtitle={`Growth: ${bi.kpis.monthly_revenue_growth}%`} icon={Percent} accent="emerald" />
            <StatCard title="Cancellation Rate" value={`${bi.kpis.cancellation_rate}%`} subtitle="Of total bookings" icon={Clock} accent="red" />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatCard title="Outstanding" value={formatCurrency(bi.kpis.outstanding_payments, sym)} subtitle="Unpaid invoices" icon={AlertCircle} accent="amber" />
            <StatCard title="Restaurant Rev." value={formatCurrency(bi.kpis.restaurant_revenue, sym)} subtitle="Dining & room service" icon={UtensilsCrossed} accent="gold" />
            <StatCard title="Maintenance Exp." value={formatCurrency(bi.kpis.maintenance_expenses, sym)} subtitle="Actual repair costs" icon={Wrench} accent="red" />
            <StatCard title="Inventory Exp." value={formatCurrency(bi.kpis.inventory_expenses, sym)} subtitle="Recorded purchases" icon={Boxes} accent="slate" />
          </div>
        </div>
      )}

      {/* Report Selector Tabs */}
      <div className="card p-3 flex flex-wrap gap-2">
        {REPORT_TYPES.map((rt) => (
          <button
            key={rt.id}
            type="button"
            onClick={() => setType(rt.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              type === rt.id
                ? 'bg-obsidian-950 text-gold-400 shadow-sm'
                : 'bg-neutral-50 text-neutral-600 hover:bg-gold-50 hover:text-obsidian-950 border border-neutral-200'
            }`}
          >
            {rt.label}
          </button>
        ))}
      </div>

      {/* Filters & Export Buttons */}
      <div className="card p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
          <div>
            <label className="label">From Date</label>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label">To Date</label>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="input-field" />
          </div>
          <Button variant="dark" icon={Filter} onClick={loadReport} loading={loading}>
            Generate
          </Button>
        </div>

        {can('reports', 'export') && (
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              icon={FileText}
              loading={exporting === 'pdf'}
              onClick={() => handleExport('pdf')}
            >
              Export PDF
            </Button>
            <Button
              icon={FileSpreadsheet}
              loading={exporting === 'excel'}
              onClick={() => handleExport('excel')}
            >
              Export Excel
            </Button>
          </div>
        )}
      </div>

      {/* Report Content */}
      {loading ? (
        <LoadingSpinner text="Generating report from database..." />
      ) : (
        <div className="space-y-5">
          {isRevenueChart && report?.rows?.length > 0 && (
            <div className="card p-5">
              <h3 className="text-base font-bold text-obsidian-950 mb-4">{report.title} Visualization</h3>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.rows}>
                    <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(255,255,255,0.08)' : '#E5E7EB'} vertical={false} />
                    <XAxis dataKey="period" tick={{ fontSize: 11, fill: isDark ? '#A1A1AA' : '#6B7280' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: isDark ? '#A1A1AA' : '#6B7280' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${sym}${v}`} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#111113', borderRadius: 10, border: '1px solid rgba(212,175,55,0.4)', color: '#fff', fontSize: 12 }}
                      formatter={(val) => formatCurrency(val, sym)}
                    />
                    <Bar dataKey="revenue" name="Revenue" fill="#D4AF37" radius={[8, 8, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="card overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-obsidian-950">{report?.title}</h3>
              <span className="text-xs font-medium text-neutral-500">{report?.rows?.length || 0} rows</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50/80">
                    {(report?.columns || []).map((col) => (
                      <th key={col} className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {!report?.rows?.length ? (
                    <tr>
                      <td colSpan={report?.columns?.length || 1} className="px-4 py-10 text-center text-sm text-neutral-400">
                        No records found for this report range.
                      </td>
                    </tr>
                  ) : (
                    report.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-gold-50/40">
                        {report.keys.map((k) => (
                          <td key={k} className="px-4 py-3 text-sm text-neutral-700 whitespace-nowrap">
                            {moneyKeys.includes(k)
                              ? formatCurrency(row[k], sym)
                              : k === 'status' || k === 'payment_method'
                                ? humanizeLabel(row[k])
                                : row[k] ?? '—'}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
