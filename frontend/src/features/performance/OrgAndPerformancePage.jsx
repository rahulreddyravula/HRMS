import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Building2,
  ChevronDown,
  ChevronRight,
  Grid3X3,
  History,
  MessageCircleHeart,
  Network,
  Plus,
  Sparkles,
  Star,
  Target,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Select from '../../components/common/Select';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { canConductReviews, canViewEmployeeDirectory } from '../../utils/permissions';
import { extractApiErrorMessage, formatFullName, getInitials } from '../../utils/formatters';
import { getEmployees } from '../employees/employeeApi';
import {
  createCareerEvent,
  createGoal,
  createPeerFeedback,
  createReview,
  getCareerEvents,
  getGoals,
  getOrgChart,
  getPeerFeedback,
  getReviews,
  getSkills,
  getSuccessionPlans,
  updateGoal,
  updateReview,
  upsertSkill,
  upsertSuccessionPlan,
} from './performanceApi';

const OrgTreeNode = ({ node, depth = 0 }) => {
  const [expanded, setExpanded] = useState(depth < 2);
  const hasChildren = node.children && node.children.length > 0;

  return (
    <div className={depth > 0 ? 'ml-5 border-l border-border pl-4 pt-2' : 'pt-2'}>
      <div className="ph-card flex items-center justify-between gap-3 p-3">
        <div className="flex min-w-0 items-center gap-3">
          {hasChildren ? (
            <button
              type="button"
              onClick={() => setExpanded((p) => !p)}
              className="rounded p-1 text-muted hover:bg-surface-hover hover:text-ink"
              aria-label={expanded ? 'Collapse direct reports' : 'Expand direct reports'}
            >
              {expanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>
          ) : (
            <span className="w-6 shrink-0" />
          )}
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-light text-xs font-bold text-primary">
            {getInitials(node)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{formatFullName(node)}</p>
            <p className="truncate text-xs text-muted">
              {node.designation} • {node.departmentId?.name || 'Unassigned'} ({node.employeeCode})
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {hasChildren && (
            <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-xs font-medium text-muted">
              {node.children.length} report{node.children.length > 1 ? 's' : ''}
            </span>
          )}
          <StatusBadge status={node.employmentStatus} />
        </div>
      </div>

      {expanded && hasChildren && (
        <div className="space-y-1">
          {node.children.map((child) => (
            <OrgTreeNode key={child._id} node={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
};

export const OrgAndPerformancePage = () => {
  const { role } = useAuth();
  const queryClient = useQueryClient();
  const isReviewer = canConductReviews(role);
  const canLoadDirectory = canViewEmployeeDirectory(role);

  const [activeTab, setActiveTab] = useState('org');
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [skillModalOpen, setSkillModalOpen] = useState(false);
  const [careerModalOpen, setCareerModalOpen] = useState(false);
  const [successionModalOpen, setSuccessionModalOpen] = useState(false);
  const [successionForm, setSuccessionForm] = useState({
    employeeId: '',
    targetRole: '',
    performanceScore: '3',
    potentialScore: '3',
    readiness: 'ready_1_year',
    retentionRisk: 'low',
    notes: '',
  });
  const [feedbackForm, setFeedbackForm] = useState({
    toEmployeeId: '',
    relationship: 'peer',
    period: 'Q4 2026',
    rating: '5',
    strengths: '',
    growthAreas: '',
  });
  const [skillForm, setSkillForm] = useState({
    employeeId: '',
    skillName: '',
    category: 'technical',
    proficiency: '4',
    targetProficiency: '5',
    certified: false,
  });
  const [careerForm, setCareerForm] = useState({
    employeeId: '',
    eventType: 'promotion',
    title: '',
    details: '',
    effectiveDate: new Date().toISOString().slice(0, 10),
  });
  const [editingGoal, setEditingGoal] = useState(null);
  const [goalProgressInput, setGoalProgressInput] = useState('0');
  const [selfReviewTarget, setSelfReviewTarget] = useState(null);
  const [selfReviewForm, setSelfReviewForm] = useState({
    selfRating: '4',
    strengths: '',
    improvements: '',
  });

  const [goalForm, setGoalForm] = useState({
    employeeId: '',
    title: '',
    description: '',
    category: 'delivery',
    period: 'Q4 2026',
    targetValue: '100',
    currentValue: '0',
    unit: '%',
  });

  const [reviewForm, setReviewForm] = useState({
    employeeId: '',
    period: 'Q4 2026',
    managerRating: '4',
    finalRating: '4',
    strengths: '',
    improvements: '',
    summary: '',
    status: 'submitted',
  });

  const orgQuery = useQuery({
    queryKey: ['performance', 'org-chart'],
    queryFn: getOrgChart,
    enabled: activeTab === 'org',
  });

  const goalsQuery = useQuery({
    queryKey: ['performance', 'goals'],
    queryFn: () => getGoals({ page: 1, limit: 50 }),
    enabled: activeTab === 'goals',
  });

  const reviewsQuery = useQuery({
    queryKey: ['performance', 'reviews'],
    queryFn: () => getReviews({ page: 1, limit: 50 }),
    enabled: activeTab === 'reviews',
  });

  const feedbackQuery = useQuery({
    queryKey: ['performance', 'feedback'],
    queryFn: getPeerFeedback,
    enabled: activeTab === 'feedback',
  });

  const skillsQuery = useQuery({
    queryKey: ['performance', 'skills'],
    queryFn: getSkills,
    enabled: activeTab === 'skills',
  });

  const careerQuery = useQuery({
    queryKey: ['performance', 'career-events'],
    queryFn: getCareerEvents,
    enabled: activeTab === 'career',
  });

  const successionQuery = useQuery({
    queryKey: ['performance', 'succession'],
    queryFn: getSuccessionPlans,
    enabled: isReviewer && activeTab === 'succession',
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'perf-select'],
    queryFn: () => getEmployees({ page: 1, limit: 100 }),
    enabled:
      canLoadDirectory &&
      (goalModalOpen ||
        reviewModalOpen ||
        feedbackModalOpen ||
        skillModalOpen ||
        careerModalOpen ||
        successionModalOpen),
  });

  const employeeOptions = (employeesQuery.data?.data?.employees || []).map((emp) => ({
    value: emp._id,
    label: `${formatFullName(emp)} (${emp.employeeCode})`,
  }));

  const createGoalMutation = useMutation({
    mutationFn: createGoal,
    onSuccess: () => {
      toast.success('Goal added successfully.');
      setGoalModalOpen(false);
      setGoalForm({
        employeeId: '',
        title: '',
        description: '',
        category: 'delivery',
        period: 'Q4 2026',
        targetValue: '100',
        currentValue: '0',
        unit: '%',
      });
      queryClient.invalidateQueries({ queryKey: ['performance', 'goals'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const updateGoalMutation = useMutation({
    mutationFn: ({ id, payload }) => updateGoal(id, payload),
    onSuccess: () => {
      toast.success('Goal progress updated.');
      setEditingGoal(null);
      queryClient.invalidateQueries({ queryKey: ['performance', 'goals'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const createReviewMutation = useMutation({
    mutationFn: createReview,
    onSuccess: () => {
      toast.success('Performance review saved.');
      setReviewModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['performance', 'reviews'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const updateReviewMutation = useMutation({
    mutationFn: ({ id, payload }) => updateReview(id, payload),
    onSuccess: () => {
      toast.success('Review updated.');
      setSelfReviewTarget(null);
      queryClient.invalidateQueries({ queryKey: ['performance', 'reviews'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const createFeedbackMutation = useMutation({
    mutationFn: createPeerFeedback,
    onSuccess: () => {
      toast.success('360 peer feedback submitted.');
      setFeedbackModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['performance', 'feedback'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const upsertSkillMutation = useMutation({
    mutationFn: upsertSkill,
    onSuccess: () => {
      toast.success('Skill matrix updated.');
      setSkillModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['performance', 'skills'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const createCareerMutation = useMutation({
    mutationFn: createCareerEvent,
    onSuccess: () => {
      toast.success('Career milestone recorded.');
      setCareerModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['performance', 'career-events'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const saveSuccessionMutation = useMutation({
    mutationFn: upsertSuccessionPlan,
    onSuccess: () => {
      toast.success('9-Box succession placement saved.');
      setSuccessionModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['performance', 'succession'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const orgData = orgQuery.data?.data || {};
  const goals = goalsQuery.data?.data?.goals || [];
  const reviews = reviewsQuery.data?.data?.reviews || [];

  const goalColumns = [
    {
      key: 'title',
      label: 'Goal / OKR',
      render: (row) => (
        <div>
          <p className="font-medium text-ink">{row.title}</p>
          <p className="text-xs text-muted">
            {formatFullName(row.employeeId)} • {row.period} • {row.category}
          </p>
        </div>
      ),
    },
    {
      key: 'progress',
      label: 'Progress',
      render: (row) => (
        <div className="min-w-[140px]">
          <div className="mb-1 flex justify-between text-xs">
            <span>
              {row.currentValue}/{row.targetValue} {row.unit}
            </span>
            <span className="font-semibold">{row.progressPct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-hover">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${row.progressPct}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      label: 'Action',
      render: (row) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setEditingGoal(row);
            setGoalProgressInput(String(row.currentValue));
          }}
        >
          Update Progress
        </Button>
      ),
    },
  ];

  const reviewColumns = [
    {
      key: 'employee',
      label: 'Employee',
      render: (row) => (
        <div>
          <p className="font-medium text-ink">{formatFullName(row.employeeId)}</p>
          <p className="text-xs text-muted">
            {row.employeeId?.employeeCode} • {row.employeeId?.designation}
          </p>
        </div>
      ),
    },
    { key: 'period', label: 'Cycle' },
    {
      key: 'ratings',
      label: 'Ratings (Self / Mgr / Final)',
      render: (row) => (
        <span className="text-xs font-medium text-ink">
          {row.selfRating ?? '—'} / {row.managerRating ?? '—'} /{' '}
          <strong className="text-primary">{row.finalRating ?? '—'}</strong> ★
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      label: 'Action',
      render: (row) => (
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setSelfReviewTarget(row);
              setSelfReviewForm({
                selfRating: String(row.selfRating || 4),
                strengths: row.strengths || '',
                improvements: row.improvements || '',
              });
            }}
          >
            Self-Assess / View
          </Button>
          {isReviewer && row.status !== 'finalized' && (
            <Button
              size="sm"
              variant="success"
              onClick={() =>
                updateReviewMutation.mutate({
                  id: row._id,
                  payload: { status: 'finalized', finalRating: row.managerRating || 4 },
                })
              }
            >
              Finalize
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="ph-page-title">Organization & Performance</h1>
          <p className="ph-page-subtitle">
            Explore reporting structure, track employee OKRs/goals, and manage performance reviews
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {activeTab === 'goals' && (
            <Button onClick={() => setGoalModalOpen(true)}>
              <Plus className="h-4 w-4" />
              New Goal
            </Button>
          )}
          {activeTab === 'reviews' && isReviewer && (
            <Button onClick={() => setReviewModalOpen(true)}>
              <Star className="h-4 w-4" />
              Create Review
            </Button>
          )}
          {activeTab === 'feedback' && (
            <Button onClick={() => setFeedbackModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Give 360° Feedback
            </Button>
          )}
          {activeTab === 'skills' && (
            <Button onClick={() => setSkillModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Add / Update Skill
            </Button>
          )}
          {activeTab === 'career' && isReviewer && (
            <Button onClick={() => setCareerModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Log Milestone
            </Button>
          )}
          {activeTab === 'succession' && isReviewer && (
            <Button onClick={() => setSuccessionModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Add to 9-Box Grid
            </Button>
          )}
        </div>
      </div>

      <div className="ph-tab-strip">
        <Button
          size="sm"
          variant={activeTab === 'org' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('org')}
        >
          <Network className="h-4 w-4" />
          Org Chart
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'goals' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('goals')}
        >
          <Target className="h-4 w-4" />
          Goals & OKRs
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'reviews' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('reviews')}
        >
          <Award className="h-4 w-4" />
          Performance Reviews
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'feedback' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('feedback')}
        >
          <MessageCircleHeart className="h-4 w-4" />
          360° Peer Feedback
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'skills' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('skills')}
        >
          <Sparkles className="h-4 w-4" />
          Skill Matrix
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'career' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('career')}
        >
          <History className="h-4 w-4" />
          Career Timeline
        </Button>
        {isReviewer && (
          <Button
            size="sm"
            variant={activeTab === 'succession' ? 'primary' : 'ghost'}
            onClick={() => setActiveTab('succession')}
          >
            <Grid3X3 className="h-4 w-4" />
            9-Box Succession
          </Button>
        )}
      </div>

      {activeTab === 'org' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard
              title="Active Headcount"
              value={orgData.totalEmployees ?? 0}
              subtitle="Employees mapped in reporting structure"
              icon={Users}
              tone="primary"
            />
            <StatCard
              title="Active Departments"
              value={orgData.totalDepartments ?? 0}
              subtitle="Organizational units with assigned heads"
              icon={Building2}
              tone="success"
            />
          </div>

          <div className="ph-card-section">
            <h2 className="ph-section-title mb-3">Reporting Hierarchy</h2>
            {orgQuery.isLoading ? (
              <p className="text-sm text-muted">Loading organization hierarchy...</p>
            ) : (orgData.hierarchy || []).length === 0 ? (
              <p className="text-sm text-muted">No active employees found to build hierarchy.</p>
            ) : (
              <div className="space-y-2">
                {orgData.hierarchy.map((root) => (
                  <OrgTreeNode key={root._id} node={root} />
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {(orgData.departments || []).map((dept) => (
              <div key={dept._id} className="ph-card-padded space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-ink">{dept.name}</h3>
                  <span className="ph-badge ph-badge-info">{dept.memberCount} members</span>
                </div>
                <p className="text-xs text-muted">
                  Head:{' '}
                  {dept.departmentHead
                    ? `${formatFullName(dept.departmentHead)} (${dept.departmentHead.designation})`
                    : 'Not assigned'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'goals' && (
        <DataTable
          columns={goalColumns}
          data={goals}
          isLoading={goalsQuery.isLoading}
          isError={goalsQuery.isError}
          errorMessage={extractApiErrorMessage(goalsQuery.error)}
          emptyTitle="No goals or OKRs yet"
          emptyDescription="Create an employee or team goal to start tracking measurable progress."
        />
      )}

      {activeTab === 'reviews' && (
        <DataTable
          columns={reviewColumns}
          data={reviews}
          isLoading={reviewsQuery.isLoading}
          isError={reviewsQuery.isError}
          errorMessage={extractApiErrorMessage(reviewsQuery.error)}
          emptyTitle="No performance reviews found"
          emptyDescription="Managers and HR can initiate periodic performance reviews here."
        />
      )}

      <Modal
        isOpen={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title="Create Performance Goal / OKR"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createGoalMutation.mutate({
              ...(goalForm.employeeId ? { employeeId: goalForm.employeeId } : {}),
              title: goalForm.title,
              description: goalForm.description,
              category: goalForm.category,
              period: goalForm.period,
              targetValue: Number(goalForm.targetValue) || 100,
              currentValue: Number(goalForm.currentValue) || 0,
              unit: goalForm.unit || '%',
            });
          }}
          className="space-y-4"
        >
          {canLoadDirectory && (
            <Select
              label="Employee (Optional — defaults to yourself)"
              value={goalForm.employeeId}
              onChange={(e) => setGoalForm((p) => ({ ...p, employeeId: e.target.value }))}
              options={employeeOptions}
              placeholder="Myself"
            />
          )}
          <Input
            label="Goal Title"
            required
            value={goalForm.title}
            onChange={(e) => setGoalForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g. Reduce API P95 latency under 180ms"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Category"
              value={goalForm.category}
              onChange={(e) => setGoalForm((p) => ({ ...p, category: e.target.value }))}
              options={[
                { value: 'delivery', label: 'Delivery' },
                { value: 'quality', label: 'Quality' },
                { value: 'leadership', label: 'Leadership' },
                { value: 'learning', label: 'Learning' },
                { value: 'operations', label: 'Operations' },
              ]}
              placeholder=""
            />
            <Input
              label="Period / Quarter"
              required
              value={goalForm.period}
              onChange={(e) => setGoalForm((p) => ({ ...p, period: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Target"
              type="number"
              min="1"
              value={goalForm.targetValue}
              onChange={(e) => setGoalForm((p) => ({ ...p, targetValue: e.target.value }))}
            />
            <Input
              label="Current"
              type="number"
              min="0"
              value={goalForm.currentValue}
              onChange={(e) => setGoalForm((p) => ({ ...p, currentValue: e.target.value }))}
            />
            <Input
              label="Unit"
              value={goalForm.unit}
              onChange={(e) => setGoalForm((p) => ({ ...p, unit: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setGoalModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createGoalMutation.isPending}>
              Create Goal
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(editingGoal)}
        onClose={() => setEditingGoal(null)}
        title="Update Goal Progress"
      >
        {editingGoal && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateGoalMutation.mutate({
                id: editingGoal._id,
                payload: { currentValue: Number(goalProgressInput) || 0 },
              });
            }}
            className="space-y-4"
          >
            <p className="text-sm font-medium text-ink">{editingGoal.title}</p>
            <Input
              label={`Current Value (Target: ${editingGoal.targetValue} ${editingGoal.unit})`}
              type="number"
              min="0"
              max={editingGoal.targetValue}
              value={goalProgressInput}
              onChange={(e) => setGoalProgressInput(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setEditingGoal(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={updateGoalMutation.isPending}>
                Save Progress
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        title="Create Performance Review"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createReviewMutation.mutate({
              employeeId: reviewForm.employeeId,
              period: reviewForm.period,
              managerRating: Number(reviewForm.managerRating),
              finalRating: Number(reviewForm.finalRating),
              strengths: reviewForm.strengths,
              improvements: reviewForm.improvements,
              summary: reviewForm.summary,
              status: reviewForm.status,
            });
          }}
          className="space-y-4"
        >
          <Select
            label="Employee"
            required
            value={reviewForm.employeeId}
            onChange={(e) => setReviewForm((p) => ({ ...p, employeeId: e.target.value }))}
            options={employeeOptions}
            placeholder="Select employee"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Cycle"
              required
              value={reviewForm.period}
              onChange={(e) => setReviewForm((p) => ({ ...p, period: e.target.value }))}
            />
            <Input
              label="Manager Rating (1-5)"
              type="number"
              min="1"
              max="5"
              step="0.5"
              value={reviewForm.managerRating}
              onChange={(e) => setReviewForm((p) => ({ ...p, managerRating: e.target.value }))}
            />
            <Input
              label="Final Rating (1-5)"
              type="number"
              min="1"
              max="5"
              step="0.5"
              value={reviewForm.finalRating}
              onChange={(e) => setReviewForm((p) => ({ ...p, finalRating: e.target.value }))}
            />
          </div>
          <div>
            <label className="ph-label">Key Strengths</label>
            <textarea
              rows={2}
              className="ph-textarea"
              value={reviewForm.strengths}
              onChange={(e) => setReviewForm((p) => ({ ...p, strengths: e.target.value }))}
            />
          </div>
          <div>
            <label className="ph-label">Growth & Improvements</label>
            <textarea
              rows={2}
              className="ph-textarea"
              value={reviewForm.improvements}
              onChange={(e) => setReviewForm((p) => ({ ...p, improvements: e.target.value }))}
            />
          </div>
          <Select
            label="Review Status"
            value={reviewForm.status}
            onChange={(e) => setReviewForm((p) => ({ ...p, status: e.target.value }))}
            options={[
              { value: 'draft', label: 'Draft' },
              { value: 'submitted', label: 'Submitted' },
              { value: 'finalized', label: 'Finalized' },
            ]}
            placeholder=""
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setReviewModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createReviewMutation.isPending}>
              Save Review
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(selfReviewTarget)}
        onClose={() => setSelfReviewTarget(null)}
        title={`Performance Review — ${selfReviewTarget?.period || ''}`}
      >
        {selfReviewTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateReviewMutation.mutate({
                id: selfReviewTarget._id,
                payload: {
                  selfRating: Number(selfReviewForm.selfRating),
                  strengths: selfReviewForm.strengths,
                  improvements: selfReviewForm.improvements,
                },
              });
            }}
            className="space-y-4 text-sm"
          >
            <div className="rounded-lg bg-surface-subtle p-3">
              <p className="font-semibold text-ink">
                {formatFullName(selfReviewTarget.employeeId)}
              </p>
              <p className="text-xs text-muted">
                Manager Rating: {selfReviewTarget.managerRating ?? 'Pending'} • Final:{' '}
                {selfReviewTarget.finalRating ?? 'Pending'}
              </p>
            </div>
            <Input
              label="Self Rating (1-5)"
              type="number"
              min="1"
              max="5"
              step="0.5"
              value={selfReviewForm.selfRating}
              onChange={(e) =>
                setSelfReviewForm((p) => ({ ...p, selfRating: e.target.value }))
              }
            />
            <div>
              <label className="ph-label">Strengths</label>
              <textarea
                rows={2}
                className="ph-textarea"
                value={selfReviewForm.strengths}
                onChange={(e) =>
                  setSelfReviewForm((p) => ({ ...p, strengths: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="ph-label">Areas for Improvement</label>
              <textarea
                rows={2}
                className="ph-textarea"
                value={selfReviewForm.improvements}
                onChange={(e) =>
                  setSelfReviewForm((p) => ({ ...p, improvements: e.target.value }))
                }
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setSelfReviewTarget(null)}
              >
                Close
              </Button>
              <Button type="submit" isLoading={updateReviewMutation.isPending}>
                Update Assessment
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {activeTab === 'feedback' && (
        <DataTable
          columns={[
            {
              key: 'to',
              label: 'Recipient',
              render: (row) => formatFullName(row.toEmployeeId),
            },
            {
              key: 'from',
              label: 'From',
              render: (row) =>
                `${formatFullName(row.fromEmployeeId)} (${row.relationship})`,
            },
            { key: 'period', label: 'Period' },
            {
              key: 'rating',
              label: 'Rating',
              render: (row) => `${row.rating}/5 ★`,
            },
            {
              key: 'strengths',
              label: 'Strengths',
              cellClassName: 'whitespace-normal max-w-md',
            },
          ]}
          data={feedbackQuery.data?.data?.feedbacks || []}
          isLoading={feedbackQuery.isLoading}
          emptyTitle="No 360° peer feedback yet"
        />
      )}

      {activeTab === 'skills' && (
        <DataTable
          columns={[
            {
              key: 'employee',
              label: 'Employee',
              render: (row) => formatFullName(row.employeeId),
            },
            { key: 'skillName', label: 'Skill' },
            { key: 'category', label: 'Category' },
            {
              key: 'proficiency',
              label: 'Proficiency',
              render: (row) => `${row.proficiency} / ${row.targetProficiency}`,
            },
            {
              key: 'certified',
              label: 'Certified',
              render: (row) => (
                <StatusBadge
                  status={row.certified ? 'active' : 'inactive'}
                  label={row.certified ? 'Certified' : 'Unverified'}
                />
              ),
            },
          ]}
          data={skillsQuery.data?.data?.skills || []}
          isLoading={skillsQuery.isLoading}
          emptyTitle="No skills logged in matrix"
        />
      )}

      {activeTab === 'career' && (
        <DataTable
          columns={[
            {
              key: 'effectiveDate',
              label: 'Effective Date',
              render: (row) => new Date(row.effectiveDate).toISOString().slice(0, 10),
            },
            {
              key: 'employee',
              label: 'Employee',
              render: (row) => formatFullName(row.employeeId),
            },
            {
              key: 'eventType',
              label: 'Milestone',
              render: (row) => <StatusBadge status={row.eventType} />,
            },
            { key: 'title', label: 'Title' },
            { key: 'details', label: 'Details', render: (row) => row.details || '—' },
          ]}
          data={careerQuery.data?.data?.events || []}
          isLoading={careerQuery.isLoading}
          emptyTitle="No career milestones recorded"
        />
      )}

      <Modal
        isOpen={feedbackModalOpen}
        onClose={() => setFeedbackModalOpen(false)}
        title="Submit 360° Peer Feedback"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createFeedbackMutation.mutate({
              ...feedbackForm,
              rating: Number(feedbackForm.rating),
            });
          }}
          className="space-y-4"
        >
          <Select
            label="Teammate"
            required
            value={feedbackForm.toEmployeeId}
            onChange={(e) =>
              setFeedbackForm((p) => ({ ...p, toEmployeeId: e.target.value }))
            }
            options={employeeOptions}
            placeholder="Select colleague"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Relationship"
              value={feedbackForm.relationship}
              onChange={(e) =>
                setFeedbackForm((p) => ({ ...p, relationship: e.target.value }))
              }
              options={[
                { value: 'peer', label: 'Peer' },
                { value: 'mentor', label: 'Mentor' },
                { value: 'cross_team', label: 'Cross-Team' },
                { value: 'direct_report', label: 'Direct Report' },
              ]}
              placeholder=""
            />
            <Input
              label="Period"
              required
              value={feedbackForm.period}
              onChange={(e) => setFeedbackForm((p) => ({ ...p, period: e.target.value }))}
            />
            <Input
              label="Rating (1-5)"
              type="number"
              min="1"
              max="5"
              required
              value={feedbackForm.rating}
              onChange={(e) => setFeedbackForm((p) => ({ ...p, rating: e.target.value }))}
            />
          </div>
          <div>
            <label className="ph-label">Strengths</label>
            <textarea
              rows={2}
              required
              className="ph-textarea"
              value={feedbackForm.strengths}
              onChange={(e) =>
                setFeedbackForm((p) => ({ ...p, strengths: e.target.value }))
              }
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFeedbackModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={createFeedbackMutation.isPending}>
              Submit Feedback
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={skillModalOpen}
        onClose={() => setSkillModalOpen(false)}
        title="Add / Update Skill Matrix"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            upsertSkillMutation.mutate({
              ...(skillForm.employeeId ? { employeeId: skillForm.employeeId } : {}),
              skillName: skillForm.skillName,
              category: skillForm.category,
              proficiency: Number(skillForm.proficiency),
              targetProficiency: Number(skillForm.targetProficiency),
              certified: skillForm.certified,
            });
          }}
          className="space-y-4"
        >
          {canLoadDirectory && (
            <Select
              label="Employee (Optional)"
              value={skillForm.employeeId}
              onChange={(e) =>
                setSkillForm((p) => ({ ...p, employeeId: e.target.value }))
              }
              options={employeeOptions}
              placeholder="Myself"
            />
          )}
          <Input
            label="Skill Name"
            required
            value={skillForm.skillName}
            onChange={(e) => setSkillForm((p) => ({ ...p, skillName: e.target.value }))}
            placeholder="e.g. TypeScript, Financial Modeling"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Category"
              value={skillForm.category}
              onChange={(e) => setSkillForm((p) => ({ ...p, category: e.target.value }))}
              options={[
                { value: 'technical', label: 'Technical' },
                { value: 'leadership', label: 'Leadership' },
                { value: 'domain', label: 'Domain' },
                { value: 'communication', label: 'Communication' },
                { value: 'tools', label: 'Tools' },
              ]}
              placeholder=""
            />
            <Input
              label="Proficiency (1-5)"
              type="number"
              min="1"
              max="5"
              value={skillForm.proficiency}
              onChange={(e) =>
                setSkillForm((p) => ({ ...p, proficiency: e.target.value }))
              }
            />
            <Input
              label="Target (1-5)"
              type="number"
              min="1"
              max="5"
              value={skillForm.targetProficiency}
              onChange={(e) =>
                setSkillForm((p) => ({ ...p, targetProficiency: e.target.value }))
              }
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={skillForm.certified}
              onChange={(e) =>
                setSkillForm((p) => ({ ...p, certified: e.target.checked }))
              }
              className="h-4 w-4 rounded border-border text-primary"
            />
            <span>Certified / Verified</span>
          </label>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setSkillModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={upsertSkillMutation.isPending}>
              Save Skill
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={careerModalOpen}
        onClose={() => setCareerModalOpen(false)}
        title="Record Career / Compensation Milestone"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCareerMutation.mutate(careerForm);
          }}
          className="space-y-4"
        >
          <Select
            label="Employee"
            required
            value={careerForm.employeeId}
            onChange={(e) =>
              setCareerForm((p) => ({ ...p, employeeId: e.target.value }))
            }
            options={employeeOptions}
            placeholder="Select employee"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Event Type"
              value={careerForm.eventType}
              onChange={(e) =>
                setCareerForm((p) => ({ ...p, eventType: e.target.value }))
              }
              options={[
                { value: 'promotion', label: 'Promotion' },
                { value: 'salary_revision', label: 'Salary Revision' },
                { value: 'transfer', label: 'Department Transfer' },
                { value: 'award', label: 'Recognition Award' },
                { value: 'hired', label: 'Hired' },
              ]}
              placeholder=""
            />
            <Input
              label="Effective Date"
              type="date"
              required
              value={careerForm.effectiveDate}
              onChange={(e) =>
                setCareerForm((p) => ({ ...p, effectiveDate: e.target.value }))
              }
            />
          </div>
          <Input
            label="Milestone Title"
            required
            value={careerForm.title}
            onChange={(e) => setCareerForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g. Promoted to Staff Engineer"
          />
          <Input
            label="Details"
            value={careerForm.details}
            onChange={(e) => setCareerForm((p) => ({ ...p, details: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCareerModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={createCareerMutation.isPending}>
              Record Milestone
            </Button>
          </div>
        </form>
      </Modal>

      {activeTab === 'succession' && isReviewer && (() => {
        const plans = successionQuery.data?.data?.plans || [];
        const cells = [
          { pot: 3, perf: 1, title: 'Rough Diamond' },
          { pot: 3, perf: 2, title: 'High Potential' },
          { pot: 3, perf: 3, title: 'Top Talent / Star' },
          { pot: 2, perf: 1, title: 'Inconsistent' },
          { pot: 2, perf: 2, title: 'Core Contributor' },
          { pot: 2, perf: 3, title: 'High Performer' },
          { pot: 1, perf: 1, title: 'Underperformer' },
          { pot: 1, perf: 2, title: 'Effective Contributor' },
          { pot: 1, perf: 3, title: 'Trusted Specialist' },
        ];
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {cells.map((cell) => {
                const matched = plans.filter(
                  (p) => p.potentialScore === cell.pot && p.performanceScore === cell.perf
                );
                return (
                  <div key={`${cell.pot}-${cell.perf}`} className="ph-card-padded space-y-2">
                    <div className="flex items-center justify-between border-b border-border pb-1.5">
                      <span className="text-xs font-semibold text-ink">{cell.title}</span>
                      <span className="text-[11px] text-muted">
                        Pot {cell.pot} • Perf {cell.perf}
                      </span>
                    </div>
                    {matched.length === 0 ? (
                      <p className="py-3 text-center text-xs text-muted">No placements</p>
                    ) : (
                      <div className="space-y-1.5">
                        {matched.map((plan) => (
                          <div
                            key={plan._id}
                            className="rounded-lg border border-border bg-surface-subtle p-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-semibold text-ink">
                                {formatFullName(plan.employeeId)}
                              </span>
                              <StatusBadge status={plan.readiness} />
                            </div>
                            <p className="text-[11px] text-muted">
                              Target: {plan.targetRole} • Risk: {plan.retentionRisk}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      <Modal
        isOpen={successionModalOpen}
        onClose={() => setSuccessionModalOpen(false)}
        title="9-Box Talent & Succession Placement"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSuccessionMutation.mutate({
              ...successionForm,
              performanceScore: Number(successionForm.performanceScore),
              potentialScore: Number(successionForm.potentialScore),
            });
          }}
          className="space-y-4"
        >
          <Select
            label="Employee"
            required
            value={successionForm.employeeId}
            onChange={(e) =>
              setSuccessionForm((p) => ({ ...p, employeeId: e.target.value }))
            }
            options={employeeOptions}
            placeholder="Select employee"
          />
          <Input
            label="Target Succession Role"
            required
            value={successionForm.targetRole}
            onChange={(e) =>
              setSuccessionForm((p) => ({ ...p, targetRole: e.target.value }))
            }
            placeholder="e.g. VP of Engineering / Principal Architect"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Performance (1=Low, 3=High)"
              value={successionForm.performanceScore}
              onChange={(e) =>
                setSuccessionForm((p) => ({ ...p, performanceScore: e.target.value }))
              }
              options={[
                { value: '1', label: '1 — Low' },
                { value: '2', label: '2 — Moderate' },
                { value: '3', label: '3 — High' },
              ]}
              placeholder=""
            />
            <Select
              label="Potential (1=Low, 3=High)"
              value={successionForm.potentialScore}
              onChange={(e) =>
                setSuccessionForm((p) => ({ ...p, potentialScore: e.target.value }))
              }
              options={[
                { value: '1', label: '1 — Low' },
                { value: '2', label: '2 — Moderate' },
                { value: '3', label: '3 — High' },
              ]}
              placeholder=""
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Readiness"
              value={successionForm.readiness}
              onChange={(e) =>
                setSuccessionForm((p) => ({ ...p, readiness: e.target.value }))
              }
              options={[
                { value: 'ready_now', label: 'Ready Now' },
                { value: 'ready_1_year', label: 'Ready in 1 Year' },
                { value: 'ready_2_years', label: 'Ready in 2 Years' },
                { value: 'developing', label: 'Developing' },
              ]}
              placeholder=""
            />
            <Select
              label="Retention Risk"
              value={successionForm.retentionRisk}
              onChange={(e) =>
                setSuccessionForm((p) => ({ ...p, retentionRisk: e.target.value }))
              }
              options={[
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
              ]}
              placeholder=""
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setSuccessionModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={saveSuccessionMutation.isPending}>
              Save Placement
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default OrgAndPerformancePage;
