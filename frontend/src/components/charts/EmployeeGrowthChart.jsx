import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useSelector } from 'react-redux';
import { getThemeChartColors } from '../../styles/theme';

export const EmployeeGrowthChart = ({ data = [], title = 'Employee Hiring Trend' }) => {
  const themeKey = useSelector((state) => `${state.ui.themeMode}-${state.ui.themeAccent}`);
  const colors = getThemeChartColors();

  return (
    <div key={themeKey} className="ph-card-padded min-w-0">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="ph-section-title">{title}</h3>
          <p className="text-xs text-muted">Headcount added by joining month</p>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="flex h-64 items-center justify-center text-sm text-muted">
          No employee joining records available yet.
        </div>
      ) : (
        <div className="h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height={256}>
            <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={colors.border} vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: colors.muted }}
                axisLine={{ stroke: colors.border }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 12, fill: colors.muted }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.ink,
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="count" name="Employees" fill={colors.primary} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

export default EmployeeGrowthChart;
