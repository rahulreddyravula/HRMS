import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { useSelector } from 'react-redux';
import { getThemeChartColors } from '../../styles/theme';

export const DepartmentChart = ({
  data = [],
  title = 'Department Distribution',
  subtitle = 'Active employees across departments',
}) => {
  const themeKey = useSelector((state) => `${state.ui.themeMode}-${state.ui.themeAccent}`);
  const colors = getThemeChartColors();
  const palette = [colors.primary, colors.success, colors.warning, '#0EA5E9', colors.muted, '#8B5CF6'];
  const nonZeroData = data.filter((item) => Number(item.value) > 0);

  return (
    <div key={themeKey} className="ph-card-padded min-w-0">
      <div className="mb-4">
        <h3 className="ph-section-title">{title}</h3>
        <p className="text-xs text-muted">{subtitle}</p>
      </div>

      {nonZeroData.length === 0 ? (
        <div className="flex h-64 items-center justify-center text-sm text-muted">
          No department distribution data available.
        </div>
      ) : (
        <div className="h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height={256}>
            <PieChart>
              <Pie
                data={nonZeroData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="45%"
                innerRadius={52}
                outerRadius={82}
                paddingAngle={2}
              >
                {nonZeroData.map((entry, idx) => (
                  <Cell key={entry.name} fill={palette[idx % palette.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.ink,
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', color: colors.muted }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

export default DepartmentChart;
