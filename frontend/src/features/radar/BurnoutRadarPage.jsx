import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowRightLeft,
  CalendarX2,
  HeartHandshake,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import SearchInput from '../../components/common/SearchInput';
import Select from '../../components/common/Select';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { getThemeChartColors } from '../../styles/theme';
import { canSendWellnessNudge } from '../../utils/permissions';
import { formatDateKeyDisplay } from '../../utils/dateUtils';
import {
  extractApiErrorMessage,
  formatFullName,
  getInitials,
} from '../../utils/formatters';
import { getBurnoutRadar, rebalanceWorkload, sendWellnessNudge } from './radarApi';

const WINDOW_OPTIONS = [
  { value: '14', label: '14 Days' },
  { value: '30', label: '30 Days' },
  { value: '60', label: '60 Days' },
];

const RISK_FILTER_OPTIONS = [
  { key: 'all', label: 'All Risks' },
  { key: 'critical', label: 'Critical' },
  { key: 'high', label: 'High' },
  { key: 'moderate', label: 'Moderate' },
  { key: 'low', label: 'Low' },
];

const RadarTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-surface px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold text-ink">{label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey || entry.name} className="flex items-center gap-2 text-muted">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: entry.color || entry.fill }}
          />
          <span>{entry.name}:</span>
          <span className="font-semibold tabular-nums text-ink">{entry.value}</span>
        </p>
      ))}
    </div>
  );
};

export const BurnoutRadarPage = () => {
  const queryClient = useQueryClient();
  const { role } = useAuth();
  const { themeMode, themeAccent } = useSelector((state) => state.ui);
  const canNudge = canSendWellnessNudge(role);

  const [windowDays, setWindowDays] = useState('30');
  const [riskFilter, setRiskFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [nudgeTarget, setNudgeTarget] = useState(null);
  const [nudgeMessage, setNudgeMessage] = useState(
    'Your recent hours and workload look heavy. Consider taking a breather or scheduling a day off to recharge.'
  );

  const [rebalanceRow, setRebalanceRow] = useState(null);
  const [toEmployeeId, setToEmployeeId] = useState('');
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [rebalanceNote, setRebalanceNote] = useState('');

  const themeColors = useMemo(
    () => getThemeChartColors(),
    // Re-read CSS variables whenever user changes light/dark mode or accent color
    [themeMode, themeAccent]
  );

  const radarQuery = useQuery({
    queryKey: ['radar', windowDays],
    queryFn: () =>
      getBurnoutRadar({
        windowDays: Number(windowDays),
        lookaheadDays: 30,
      }),
  });

  const nudgeMutation = useMutation({
    mutationFn: ({ employeeId, message }) => sendWellnessNudge(employeeId, message),
    onSuccess: () => {
      toast.success('Wellness check-in notification sent.');
      setNudgeTarget(null);
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const rebalanceMutation = useMutation({
    mutationFn: (payload) => rebalanceWorkload(payload),
    onSuccess: (res) => {
      const movedCount = res?.data?.movedCount ?? 1;
      toast.success(`Rebalanced ${movedCount} open task(s) successfully.`);
      setRebalanceRow(null);
      setSelectedTaskIds([]);
      setRebalanceNote('');
      queryClient.invalidateQueries({ queryKey: ['radar'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const data = radarQuery.data?.data || {};
  const summary = data.summary || {};
  const employeeRisks = data.employeeRisks || [];
  const leaveConflicts = data.leaveConflicts || [];
  const monthlyForecastChart = data.monthlyForecastChart || [];

  const filteredEmployeeRisks = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return employeeRisks.filter((row) => {
      if (riskFilter !== 'all' && row.riskLevel !== riskFilter) return false;
      if (!query) return true;
      const fullName = formatFullName(row.employee).toLowerCase();
      const code = String(row.employee?.employeeCode || '').toLowerCase();
      const dept = String(row.employee?.departmentId?.name || '').toLowerCase();
      return fullName.includes(query) || code.includes(query) || dept.includes(query);
    });
  }, [employeeRisks, riskFilter, searchTerm]);

  const urgentSpotlight = useMemo(
    () =>
      employeeRisks.find(
        (r) =>
          (r.riskLevel === 'critical' || r.riskLevel === 'high') &&
          r.rebalanceableTasks?.length > 0 &&
          r.recommendedAssignees?.length > 0
      ) || null,
    [employeeRisks]
  );

  const riskChartData = [
    { name: 'Low', count: summary.lowCount || 0, color: themeColors.success },
    { name: 'Moderate', count: summary.moderateCount || 0, color: themeColors.warning },
    { name: 'High', count: summary.highCount || 0, color: '#ea580c' },
    { name: 'Critical', count: summary.criticalCount || 0, color: themeColors.danger },
  ];

  const openRebalanceModal = (row) => {
    setRebalanceRow(row);
    const defaultTarget = row.recommendedAssignees?.[0]?.employeeId || '';
    setToEmployeeId(defaultTarget);
    setSelectedTaskIds((row.rebalanceableTasks || []).slice(0, 2).map((t) => t._id));
    setRebalanceNote(
      `Proactive workload rebalance from ${formatFullName(row.employee)} (${row.score}/100 burnout index).`
    );
  };

  const toggleTaskSelection = (taskId) => {
    setSelectedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const riskColumns = [
    {
      key: 'employee',
      label: 'Employee',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-light text-xs font-semibold text-primary">
            {getInitials(row.employee)}
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{formatFullName(row.employee)}</p>
            <p className="truncate text-xs text-muted">
              {row.employee.employeeCode} • {row.employee.departmentId?.name || '—'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'score',
      label: 'Burnout Score',
      render: (row) => (
        <div className="min-w-[130px]">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-semibold">
            <span className="tabular-nums text-ink">{row.score}/100</span>
            <StatusBadge status={row.riskLevel} />
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-hover">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                row.score >= 75
                  ? 'bg-danger'
                  : row.score >= 55
                  ? 'bg-orange-500'
                  : row.score >= 30
                  ? 'bg-warning'
                  : 'bg-success'
              }`}
              style={{ width: `${row.score}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      key: 'forecast',
      label: '4-Mo Trajectory & Attrition',
      cellClassName: 'whitespace-normal',
      render: (row) => {
        const trend = row.trend || {};
        const history = trend.history || [];
        return (
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center gap-2">
              <StatusBadge status={trend.trajectory || 'stable'} />
              <span className="font-semibold tabular-nums text-ink">
                Next: {trend.projectedNextScore ?? row.score}/100
              </span>
            </div>
            {history.length > 0 && (
              <div className="flex items-end gap-1 pt-0.5" title="4-month burnout history">
                {history.map((pt) => {
                  const barHeight = Math.max(4, Math.round((pt.score / 100) * 18));
                  const barTone =
                    pt.score >= 75
                      ? 'bg-danger'
                      : pt.score >= 55
                      ? 'bg-orange-500'
                      : pt.score >= 30
                      ? 'bg-warning'
                      : 'bg-success';
                  return (
                    <span
                      key={pt.monthKey}
                      title={`${pt.monthKey}: ${pt.score}/100`}
                      className={`inline-block w-2.5 rounded-t ${barTone}`}
                      style={{ height: `${barHeight}px` }}
                    />
                  );
                })}
                <span className="ml-1.5 text-[11px] text-muted">
                  Attrition:{' '}
                  <strong
                    className={`tabular-nums ${
                      (trend.attritionRiskScore || 0) >= 55 ? 'text-danger' : 'text-ink'
                    }`}
                  >
                    {trend.attritionRiskScore ?? 0}%
                  </strong>
                </span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'signals',
      label: 'Detected Signals',
      cellClassName: 'whitespace-normal max-w-xs',
      render: (row) =>
        row.signals?.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {row.signals.map((sig) => (
              <span
                key={sig}
                className="rounded-md border border-border/70 bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-muted"
              >
                {sig}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-xs text-muted">Balanced recovery & hours</span>
        ),
    },
    {
      key: 'recommendation',
      label: 'Guidance',
      cellClassName: 'whitespace-normal max-w-xs text-xs leading-relaxed text-muted',
      render: (row) => row.recommendation,
    },
    ...(canNudge
      ? [
          {
            key: 'actions',
            label: 'Action',
            render: (row) => (
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setNudgeTarget(row.employee)}
                >
                  <HeartHandshake className="h-3.5 w-3.5" />
                  Check-in
                </Button>
                {row.rebalanceableTasks?.length > 0 && row.recommendedAssignees?.length > 0 && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => openRebalanceModal(row)}
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    Rebalance ({row.rebalanceableTasks.length})
                  </Button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  const conflictColumns = [
    {
      key: 'dateKey',
      label: 'Conflict Date',
      render: (row) => (
        <span className="font-semibold tabular-nums text-ink">
          {formatDateKeyDisplay(row.dateKey)}
        </span>
      ),
    },
    {
      key: 'departmentName',
      label: 'Department',
      render: (row) => <span className="font-medium text-ink">{row.departmentName}</span>,
    },
    {
      key: 'impact',
      label: 'Capacity Impact',
      render: (row) => (
        <span className="font-semibold tabular-nums text-ink">
          {row.absentCount}/{row.departmentSize} away ({row.absencePct}%)
        </span>
      ),
    },
    {
      key: 'severity',
      label: 'Severity',
      render: (row) => <StatusBadge status={row.severity} />,
    },
    {
      key: 'members',
      label: 'Overlapping Leaves',
      cellClassName: 'whitespace-normal max-w-xs',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {row.members.map((m) => (
            <span
              key={m._id}
              className="rounded-md border border-border bg-surface-subtle px-2 py-0.5 text-xs text-ink"
            >
              {formatFullName(m)} ({m.status})
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'backups',
      label: 'Smart Skill & Shift Backups',
      cellClassName: 'whitespace-normal max-w-sm',
      render: (row) =>
        row.backupSuggestions?.length > 0 ? (
          <div className="space-y-1.5">
            {row.backupSuggestions.map((cand) => (
              <div
                key={cand.employeeId}
                className="rounded-lg border border-border/80 bg-surface-subtle px-2.5 py-1.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ink">
                    {formatFullName(cand)} ({cand.employeeCode})
                  </span>
                  <span className="rounded-full bg-primary-light px-2 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                    {cand.matchScore}% match
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-muted">
                  Shift: {cand.shiftName} • Open Tasks: {cand.openTaskCount}
                  {cand.matchedSkills?.length > 0
                    ? ` • Skills: ${cand.matchedSkills.join(', ')}`
                    : ''}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <span className="text-xs text-muted">No active backup candidate available</span>
        ),
    },
  ];

  const fallbackAssigneePool = rebalanceRow
    ? employeeRisks
        .filter((r) => String(r.employee._id) !== String(rebalanceRow.employee._id))
        .map((r) => ({
          value: r.employee._id,
          label: `${formatFullName(r.employee)} (${r.employee.employeeCode} • Score ${r.score}/100 • ${r.metrics?.openTaskCount ?? 0} tasks)`,
        }))
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="ph-page-title">Predictive Burnout & Coverage Radar</h1>
            <span className="ph-badge ph-badge-info">Live Telemetry</span>
          </div>
          <p className="ph-page-subtitle">
            Multi-month burnout & attrition forecasting, skill/shift leave-coverage matching, and one-click workload rebalancing
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
          <div className="ph-tab-strip" role="group" aria-label="Analysis window">
            {WINDOW_OPTIONS.map((opt) => (
              <Button
                key={opt.value}
                size="sm"
                variant={windowDays === opt.value ? 'primary' : 'ghost'}
                onClick={() => setWindowDays(opt.value)}
              >
                {opt.label}
              </Button>
            ))}
          </div>
          <Button
            size="sm"
            variant="secondary"
            isLoading={radarQuery.isFetching}
            onClick={() => radarQuery.refetch()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Average Burnout Index"
          value={`${summary.averageBurnoutScore ?? 0}/100`}
          subtitle={`Next-month forecast: ${summary.projectedNextMonthScore ?? 0}/100`}
          icon={Activity}
          tone="primary"
        />
        <StatCard
          title="High / Critical Risk"
          value={(summary.highCount || 0) + (summary.criticalCount || 0)}
          subtitle={`${summary.criticalCount || 0} critical • ${summary.highAttritionCount || 0} attrition alerts`}
          icon={ShieldAlert}
          tone="danger"
        />
        <StatCard
          title="Rising vs Recovering"
          value={`${summary.risingCount ?? 0} ↑ / ${summary.recoveringCount ?? 0} ↓`}
          subtitle={`${summary.moderateCount ?? 0} moderate watchlist`}
          icon={
            (summary.risingCount || 0) > (summary.recoveringCount || 0)
              ? TrendingUp
              : TrendingDown
          }
          tone="warning"
        />
        <StatCard
          title="Leave-Conflict Days"
          value={summary.conflictAlertsCount ?? 0}
          subtitle="Overlapping absences (next 30d)"
          icon={CalendarX2}
          tone="warning"
        />
      </div>

      {urgentSpotlight && canNudge && (
        <div className="flex flex-col gap-3 rounded-xl border border-primary/25 bg-primary-light/60 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="text-xs sm:text-sm">
              <p className="font-semibold text-ink">
                Recommended Action: Rebalance {urgentSpotlight.rebalanceableTasks.length} urgent
                task(s) from {formatFullName(urgentSpotlight.employee)} ({urgentSpotlight.score}
                /100 burnout)
              </p>
              <p className="mt-0.5 text-xs text-muted">
                Suggested low-utilization teammate:{' '}
                <strong className="text-ink">
                  {formatFullName(urgentSpotlight.recommendedAssignees[0])}
                </strong>{' '}
                (Burnout {urgentSpotlight.recommendedAssignees[0].score}/100 •{' '}
                {urgentSpotlight.recommendedAssignees[0].openTaskCount} open tasks)
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => openRebalanceModal(urgentSpotlight)}
            className="shrink-0"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
            Rebalance Now
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="ph-card-section min-w-0">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="ph-section-title">Workforce Burnout Risk Distribution</h2>
              <p className="text-xs text-muted">Headcount segmented across risk severity tiers</p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-muted">
              <Users className="h-3.5 w-3.5" />
              {summary.evaluatedEmployees ?? 0} evaluated
            </span>
          </div>
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={riskChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={themeColors.border} vertical={false} />
                <XAxis dataKey="name" stroke={themeColors.muted} fontSize={12} tickLine={false} />
                <YAxis
                  allowDecimals={false}
                  stroke={themeColors.muted}
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<RadarTooltip />} cursor={{ fill: 'rgba(148,163,184,0.12)' }} />
                <Bar dataKey="count" name="Employees" radius={[8, 8, 0, 0]} maxBarSize={56}>
                  {riskChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ph-card-section min-w-0">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="ph-section-title flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                Multi-Month Burnout & Forecast Trajectory
              </h2>
              <p className="text-xs text-muted">
                4-month rolling baseline with linear next-month projection
              </p>
            </div>
            <span className="ph-badge ph-badge-neutral">55+ High Alert</span>
          </div>
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={monthlyForecastChart}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="radarBurnoutFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={themeColors.primary} stopOpacity={0.25} />
                    <stop offset="95%" stopColor={themeColors.primary} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={themeColors.border} vertical={false} />
                <XAxis
                  dataKey="month"
                  stroke={themeColors.muted}
                  fontSize={11}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  stroke={themeColors.muted}
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<RadarTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <ReferenceLine
                  y={55}
                  stroke={themeColors.warning}
                  strokeDasharray="4 4"
                  strokeOpacity={0.7}
                />
                <Area
                  type="monotone"
                  dataKey="averageScore"
                  name="Historical Avg Score"
                  stroke={themeColors.primary}
                  strokeWidth={2.5}
                  fill="url(#radarBurnoutFill)"
                  dot={{ r: 4, fill: themeColors.primary }}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="projectedScore"
                  name="Projected Next Month"
                  stroke={themeColors.warning}
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                  dot={{ r: 5, fill: themeColors.warning }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="ph-section-title">Employee Workload, Trajectory & Rebalancing</h2>
            <p className="text-xs text-muted">
              Showing {filteredEmployeeRisks.length} of {employeeRisks.length} team member(s)
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="ph-tab-strip">
              {RISK_FILTER_OPTIONS.map((opt) => (
                <Button
                  key={opt.key}
                  size="sm"
                  variant={riskFilter === opt.key ? 'primary' : 'ghost'}
                  onClick={() => setRiskFilter(opt.key)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
            <div className="w-full sm:w-56">
              <SearchInput
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder="Filter name, ID, dept..."
                ariaLabel="Filter employees"
              />
            </div>
          </div>
        </div>

        <DataTable
          columns={riskColumns}
          data={filteredEmployeeRisks}
          isLoading={radarQuery.isLoading}
          isError={radarQuery.isError}
          errorMessage={extractApiErrorMessage(radarQuery.error)}
          rowKey={(row) => row.employee._id}
          emptyTitle="No employees match this filter"
          emptyDescription="Adjust your risk tier filter or search query to inspect workforce wellness signals."
        />
      </div>

      <div className="space-y-3">
        <div>
          <h2 className="ph-section-title">
            Upcoming Team Leave-Conflict Alerts & Smart Backup Coverage (Next 30 Days)
          </h2>
          <p className="text-xs text-muted">
            Ranks available teammates by skill overlap, shift schedule compatibility, and open workload
          </p>
        </div>
        <DataTable
          columns={conflictColumns}
          data={leaveConflicts}
          isLoading={radarQuery.isLoading}
          rowKey={(row) => `${row.departmentId}-${row.dateKey}`}
          emptyTitle="No leave conflicts detected"
          emptyDescription="No overlapping department absences exceed capacity thresholds in the next 30 days."
        />
      </div>

      <Modal
        isOpen={Boolean(nudgeTarget)}
        onClose={() => setNudgeTarget(null)}
        title={`Send Wellness Check-in — ${formatFullName(nudgeTarget)}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!nudgeTarget) return;
            nudgeMutation.mutate({
              employeeId: nudgeTarget._id,
              message: nudgeMessage,
            });
          }}
          className="space-y-4"
        >
          <div>
            <label className="ph-label">Supportive Check-in Message</label>
            <textarea
              rows={3}
              required
              className="ph-textarea"
              value={nudgeMessage}
              onChange={(e) => setNudgeMessage(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setNudgeTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={nudgeMutation.isPending}>
              Send Wellness Notification
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(rebalanceRow)}
        onClose={() => setRebalanceRow(null)}
        title={`One-Click Workload Rebalancer — ${formatFullName(rebalanceRow?.employee)}`}
      >
        {rebalanceRow && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!toEmployeeId) {
                toast.error('Please select a teammate to receive the reassigned tasks.');
                return;
              }
              rebalanceMutation.mutate({
                fromEmployeeId: rebalanceRow.employee._id,
                toEmployeeId,
                taskIds: selectedTaskIds,
                note: rebalanceNote,
              });
            }}
            className="space-y-4"
          >
            <div className="rounded-xl border border-border bg-surface-subtle p-3.5 text-xs text-muted">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-ink">
                  Burnout Index: {rebalanceRow.score}/100
                </span>
                <div className="flex items-center gap-1.5">
                  <StatusBadge status={rebalanceRow.riskLevel} />
                  <StatusBadge status={rebalanceRow.trend?.trajectory || 'stable'} />
                </div>
              </div>
              <p className="mt-1.5">
                Next-month forecast: {rebalanceRow.trend?.projectedNextScore ?? rebalanceRow.score}
                /100. Select tasks below to move onto a lower-utilization teammate.
              </p>
            </div>

            <div className="space-y-2">
              <label className="ph-label">Tasks to Reassign</label>
              <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-border p-2">
                {rebalanceRow.rebalanceableTasks.map((task) => {
                  const checked = selectedTaskIds.includes(task._id);
                  return (
                    <label
                      key={task._id}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs hover:bg-surface-hover"
                    >
                      <span className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTaskSelection(task._id)}
                          className="h-4 w-4 rounded border-border text-primary"
                        />
                        <span className="font-medium text-ink">{task.title}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        {task.isOverdue && <StatusBadge status="overdue" />}
                        <StatusBadge status={task.priority} />
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <Select
              label="Reassign To (Recommended Low-Utilization Teammate)"
              value={toEmployeeId}
              onChange={(e) => setToEmployeeId(e.target.value)}
              options={
                rebalanceRow.recommendedAssignees?.length > 0
                  ? rebalanceRow.recommendedAssignees.map((c) => ({
                      value: c.employeeId,
                      label: `${formatFullName(c)} (${c.employeeCode} • Score ${c.score}/100 • ${c.openTaskCount} open tasks)`,
                    }))
                  : fallbackAssigneePool
              }
              required
            />

            <Input
              label="Handover Comment"
              value={rebalanceNote}
              onChange={(e) => setRebalanceNote(e.target.value)}
              maxLength={300}
            />

            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setRebalanceRow(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={rebalanceMutation.isPending}>
                <ArrowRightLeft className="h-4 w-4" />
                Confirm Rebalance
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default BurnoutRadarPage;
