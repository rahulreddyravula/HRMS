import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  Banknote,
  CheckSquare,
  Target,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { canManageFinance } from '../../utils/permissions';
import { getBurnoutRadar } from '../radar/radarApi';
import { getTasks } from '../collaboration/collaborationApi';
import { getGoals } from '../performance/performanceApi';
import { getFinancialSummary } from '../finance/financeApi';
import { getMyPayslips } from '../payroll/payrollApi';

export const ModulePulseBar = () => {
  const { role } = useAuth();
  const isFinanceAdmin = canManageFinance(role);

  const radarQuery = useQuery({
    queryKey: ['radar', 'dashboard-pulse'],
    queryFn: () => getBurnoutRadar({ windowDays: 30, lookaheadDays: 30 }),
  });

  const tasksQuery = useQuery({
    queryKey: ['collaboration', 'tasks', 'dashboard-pulse'],
    queryFn: () => getTasks({ page: 1, limit: 50 }),
  });

  const goalsQuery = useQuery({
    queryKey: ['performance', 'goals', 'dashboard-pulse'],
    queryFn: () => getGoals({ page: 1, limit: 50 }),
  });

  const financeQuery = useQuery({
    queryKey: ['finance', 'summary', 'dashboard-pulse'],
    queryFn: () => getFinancialSummary({ fiscalYear: new Date().getFullYear() }),
    enabled: isFinanceAdmin,
  });

  const payslipsQuery = useQuery({
    queryKey: ['payroll', 'my', 'dashboard-pulse'],
    queryFn: () => getMyPayslips({ page: 1, limit: 5 }),
    enabled: !isFinanceAdmin,
  });

  const radarSummary = radarQuery.data?.data?.summary || {};
  const tasks = tasksQuery.data?.data?.tasks || [];
  const openTasksCount = tasks.filter((t) => t.status !== 'done').length;

  const goals = goalsQuery.data?.data?.goals || [];
  const avgGoalPct =
    goals.length > 0
      ? Math.round(goals.reduce((sum, g) => sum + (g.progressPct || 0), 0) / goals.length)
      : 0;

  const finKpis = financeQuery.data?.data?.kpis || {};
  const latestPayslip = payslipsQuery.data?.data?.payslips?.[0] || null;

  const cards = [
    isFinanceAdmin
      ? {
          title: 'Finance & Budgets',
          value: `$${Number(finKpis.totalCollected || 0).toLocaleString()}`,
          subtitle: `Operating outflow: $${Number(
            finKpis.totalOperatingOutflow || 0
          ).toLocaleString()}`,
          to: '/finance',
          icon: Wallet,
          tone: 'text-primary bg-primary-light',
        }
      : {
          title: 'Latest Payslip',
          value: latestPayslip
            ? `${latestPayslip.currency} ${Number(latestPayslip.netPay || 0).toLocaleString()}`
            : 'View Slips',
          subtitle: latestPayslip
            ? `${String(latestPayslip.month).padStart(2, '0')}/${latestPayslip.year} (${latestPayslip.status})`
            : 'Check monthly compensation',
          to: '/payroll',
          icon: Banknote,
          tone: 'text-primary bg-primary-light',
        },
    {
      title: 'Goals & OKRs',
      value: `${avgGoalPct}%`,
      subtitle: `${goals.length} active goal(s) tracked`,
      to: '/performance',
      icon: Target,
      tone: 'text-success bg-success-light',
    },
    {
      title: 'Team Task Board',
      value: openTasksCount,
      subtitle: `${tasks.length} total task(s) in workspace`,
      to: '/workspace',
      icon: CheckSquare,
      tone: 'text-amber-700 bg-warning-light dark:text-amber-200',
    },
    {
      title: 'Burnout & Conflict Radar',
      value: `${radarSummary.averageBurnoutScore ?? 0}/100`,
      subtitle: `${
        (radarSummary.highCount || 0) + (radarSummary.criticalCount || 0)
      } high-risk • ${radarSummary.conflictAlertsCount || 0} leave conflict(s)`,
      to: '/radar',
      icon: Activity,
      tone:
        (radarSummary.highCount || 0) + (radarSummary.criticalCount || 0) > 0
          ? 'text-danger bg-danger-light'
          : 'text-success bg-success-light',
    },
  ];

  return (
    <section aria-label="Workspace Suite Overview" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="ph-section-title">Suite Pulse & Quick Launch</h2>
        <div className="flex items-center gap-3 text-xs font-medium">
          <Link to="/payroll" className="text-primary hover:underline">
            Payroll
          </Link>
          <Link to="/finance" className="text-primary hover:underline">
            Finance
          </Link>
          <Link to="/performance" className="text-primary hover:underline">
            Org Chart
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              to={card.to}
              className="ph-card-padded group block transition-colors hover:border-primary/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted">{card.title}</p>
                  <p className="mt-1.5 text-xl font-bold tracking-tight text-ink">
                    {card.value}
                  </p>
                  <p className="mt-1 truncate text-xs text-muted">{card.subtitle}</p>
                </div>
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${card.tone}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="mt-3 flex items-center gap-1 text-xs font-medium text-primary">
                <span>Open module</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
};

export default ModulePulseBar;
