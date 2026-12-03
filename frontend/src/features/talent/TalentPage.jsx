import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Briefcase,
  CheckSquare,
  ClipboardList,
  GraduationCap,
  Laptop,
  Plus,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Select from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { canManageEmployees, canReviewLeaves } from '../../utils/permissions';
import { extractApiErrorMessage, formatFullName } from '../../utils/formatters';
import { getDepartments } from '../departments/departmentApi';
import { getEmployees } from '../employees/employeeApi';
import {
  assignAsset,
  assignOrEnrollCourse,
  createAsset,
  createCandidate,
  createChecklist,
  createCourse,
  createJob,
  getAssets,
  getCandidates,
  getChecklists,
  getCourses,
  getEnrollments,
  getJobs,
  toggleChecklistItem,
  updateCandidateStage,
  updateEnrollment,
} from './talentApi';

const STAGE_OPTIONS = [
  { value: 'applied', label: 'Applied' },
  { value: 'screening', label: 'Screening' },
  { value: 'interview', label: 'Interview' },
  { value: 'offer', label: 'Offer' },
  { value: 'hired', label: 'Hired' },
  { value: 'rejected', label: 'Rejected' },
];

export const TalentPage = () => {
  const { role } = useAuth();
  const queryClient = useQueryClient();
  const isHrOrAdmin = canManageEmployees(role);
  const canViewPipeline = canReviewLeaves(role);

  const [activeTab, setActiveTab] = useState('jobs');
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [candModalOpen, setCandModalOpen] = useState(false);
  const [checklistModalOpen, setChecklistModalOpen] = useState(false);
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [assignAssetTarget, setAssignAssetTarget] = useState(null);
  const [assignAssetEmpId, setAssignAssetEmpId] = useState('');

  const [courseForm, setCourseForm] = useState({
    title: '',
    category: 'compliance',
    durationMinutes: '60',
    validityDays: '365',
    isMandatory: true,
    description: '',
  });
  const [enrollForm, setEnrollForm] = useState({ courseId: '', employeeId: '' });
  const [assetForm, setAssetForm] = useState({
    assetTag: '',
    name: '',
    category: 'laptop',
    serialNumber: '',
    purchaseValue: '1500',
  });

  const [jobForm, setJobForm] = useState({
    title: '',
    departmentId: '',
    location: 'Remote / Hybrid',
    employmentType: 'full_time',
    openings: '1',
    salaryRange: '',
  });

  const [candForm, setCandForm] = useState({
    jobId: '',
    name: '',
    email: '',
    phone: '',
    notes: '',
  });

  const [checklistForm, setChecklistForm] = useState({
    employeeId: '',
    type: 'onboarding',
  });

  const jobsQuery = useQuery({
    queryKey: ['talent', 'jobs'],
    queryFn: getJobs,
  });

  const candidatesQuery = useQuery({
    queryKey: ['talent', 'candidates'],
    queryFn: () => getCandidates(),
    enabled: canViewPipeline && activeTab === 'candidates',
  });

  const checklistsQuery = useQuery({
    queryKey: ['talent', 'checklists'],
    queryFn: getChecklists,
    enabled: activeTab === 'checklists',
  });

  const coursesQuery = useQuery({
    queryKey: ['talent', 'courses'],
    queryFn: getCourses,
    enabled: activeTab === 'lms',
  });

  const enrollmentsQuery = useQuery({
    queryKey: ['talent', 'enrollments'],
    queryFn: getEnrollments,
    enabled: activeTab === 'lms',
  });

  const assetsQuery = useQuery({
    queryKey: ['talent', 'assets'],
    queryFn: getAssets,
    enabled: activeTab === 'assets',
  });

  const deptQuery = useQuery({
    queryKey: ['departments', 'talent-select'],
    queryFn: () => getDepartments({ page: 1, limit: 100 }),
    enabled: jobModalOpen,
  });

  const empQuery = useQuery({
    queryKey: ['employees', 'talent-select'],
    queryFn: () => getEmployees({ page: 1, limit: 100 }),
    enabled: checklistModalOpen || enrollModalOpen || Boolean(assignAssetTarget),
  });

  const createJobMutation = useMutation({
    mutationFn: createJob,
    onSuccess: () => {
      toast.success('Job posting published.');
      setJobModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['talent', 'jobs'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const createCandMutation = useMutation({
    mutationFn: createCandidate,
    onSuccess: () => {
      toast.success('Candidate added.');
      setCandModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['talent', 'candidates'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const stageMutation = useMutation({
    mutationFn: ({ id, stage }) => updateCandidateStage(id, { stage }),
    onSuccess: () => {
      toast.success('Candidate stage updated.');
      queryClient.invalidateQueries({ queryKey: ['talent', 'candidates'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const createChecklistMutation = useMutation({
    mutationFn: createChecklist,
    onSuccess: () => {
      toast.success('Checklist created.');
      setChecklistModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['talent', 'checklists'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const toggleItemMutation = useMutation({
    mutationFn: ({ id, itemId }) => toggleChecklistItem(id, itemId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['talent', 'checklists'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const createCourseMutation = useMutation({
    mutationFn: createCourse,
    onSuccess: () => {
      toast.success('Training course created.');
      setCourseModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['talent', 'courses'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const enrollMutation = useMutation({
    mutationFn: assignOrEnrollCourse,
    onSuccess: () => {
      toast.success('Course assigned / enrolled.');
      setEnrollModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['talent', 'enrollments'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const updateEnrollMutation = useMutation({
    mutationFn: ({ id, payload }) => updateEnrollment(id, payload),
    onSuccess: () => {
      toast.success('Training progress updated.');
      queryClient.invalidateQueries({ queryKey: ['talent', 'enrollments'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const createAssetMutation = useMutation({
    mutationFn: createAsset,
    onSuccess: () => {
      toast.success('IT asset registered.');
      setAssetModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['talent', 'assets'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const assignAssetMutation = useMutation({
    mutationFn: ({ id, employeeId }) => assignAsset(id, { employeeId }),
    onSuccess: () => {
      toast.success('Asset assignment updated.');
      setAssignAssetTarget(null);
      queryClient.invalidateQueries({ queryKey: ['talent', 'assets'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const jobs = jobsQuery.data?.data?.jobs || [];
  const candidates = candidatesQuery.data?.data?.candidates || [];
  const checklists = checklistsQuery.data?.data?.checklists || [];

  const jobColumns = [
    {
      key: 'title',
      label: 'Role',
      render: (row) => (
        <div>
          <p className="font-medium text-ink">{row.title}</p>
          <p className="text-xs text-muted">
            {row.departmentId?.name || '—'} • {row.location}
          </p>
        </div>
      ),
    },
    { key: 'openings', label: 'Openings' },
    { key: 'salaryRange', label: 'Compensation', render: (row) => row.salaryRange || '—' },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  const candidateColumns = [
    {
      key: 'name',
      label: 'Candidate',
      render: (row) => (
        <div>
          <p className="font-medium text-ink">{row.name}</p>
          <p className="text-xs text-muted">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'job',
      label: 'Applied Role',
      render: (row) => row.jobId?.title || '—',
    },
    {
      key: 'stage',
      label: 'Pipeline Stage',
      render: (row) => (
        <Select
          size="sm"
          containerClassName="w-36"
          value={row.stage}
          onChange={(e) => stageMutation.mutate({ id: row._id, stage: e.target.value })}
          options={STAGE_OPTIONS}
          placeholder=""
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="ph-page-title">Recruitment & Onboarding</h1>
          <p className="ph-page-subtitle">
            Manage open requisitions, candidate ATS pipeline, and onboarding/offboarding checklists
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isHrOrAdmin && activeTab === 'jobs' && (
            <Button onClick={() => setJobModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Post Job
            </Button>
          )}
          {canViewPipeline && activeTab === 'candidates' && (
            <Button onClick={() => setCandModalOpen(true)}>
              <UserPlus className="h-4 w-4" />
              Add Candidate
            </Button>
          )}
          {isHrOrAdmin && activeTab === 'checklists' && (
            <Button onClick={() => setChecklistModalOpen(true)}>
              <Plus className="h-4 w-4" />
              New Checklist
            </Button>
          )}
          {activeTab === 'lms' && (
            <>
              <Button variant="secondary" onClick={() => setEnrollModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Assign / Enroll
              </Button>
              {isHrOrAdmin && (
                <Button onClick={() => setCourseModalOpen(true)}>
                  <Plus className="h-4 w-4" />
                  New Course
                </Button>
              )}
            </>
          )}
          {isHrOrAdmin && activeTab === 'assets' && (
            <Button onClick={() => setAssetModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Register Asset
            </Button>
          )}
        </div>
      </div>

      <div className="ph-tab-strip">
        <Button
          size="sm"
          variant={activeTab === 'jobs' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('jobs')}
        >
          <Briefcase className="h-4 w-4 shrink-0" />
          Job Postings
        </Button>
        {canViewPipeline && (
          <Button
            size="sm"
            variant={activeTab === 'candidates' ? 'primary' : 'ghost'}
            onClick={() => setActiveTab('candidates')}
          >
            <UserPlus className="h-4 w-4 shrink-0" />
            Candidate ATS
          </Button>
        )}
        <Button
          size="sm"
          variant={activeTab === 'checklists' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('checklists')}
        >
          <ClipboardList className="h-4 w-4 shrink-0" />
          Onboarding & Offboarding
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'lms' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('lms')}
        >
          <GraduationCap className="h-4 w-4 shrink-0" />
          LMS & Training
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'assets' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('assets')}
        >
          <Laptop className="h-4 w-4 shrink-0" />
          IT Assets
        </Button>
      </div>

      {activeTab === 'jobs' && (
        <DataTable
          columns={jobColumns}
          data={jobs}
          isLoading={jobsQuery.isLoading}
          emptyTitle="No job postings yet"
        />
      )}

      {activeTab === 'candidates' && canViewPipeline && (
        <DataTable
          columns={candidateColumns}
          data={candidates}
          isLoading={candidatesQuery.isLoading}
          emptyTitle="No candidates in pipeline"
        />
      )}

      {activeTab === 'checklists' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {checklists.length === 0 ? (
            <div className="ph-empty-state md:col-span-2">
              <p className="text-sm font-medium text-ink">No checklists created yet</p>
            </div>
          ) : (
            checklists.map((cl) => {
              const done = cl.items.filter((i) => i.completed).length;
              return (
                <div key={cl._id} className="ph-card-padded space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-ink">
                        {formatFullName(cl.employeeId)} ({cl.type})
                      </h3>
                      <p className="text-xs text-muted">
                        {done}/{cl.items.length} tasks completed
                      </p>
                    </div>
                    <StatusBadge status={cl.status} />
                  </div>
                  <div className="space-y-2">
                    {cl.items.map((item) => (
                      <label
                        key={item._id}
                        className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={item.completed}
                          onChange={() =>
                            toggleItemMutation.mutate({ id: cl._id, itemId: item._id })
                          }
                          className="h-4 w-4 rounded border-border text-primary"
                        />
                        <span className={item.completed ? 'line-through text-muted' : 'text-ink'}>
                          {item.title}
                        </span>
                        <span className="ml-auto rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] uppercase text-muted">
                          {item.category}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      <Modal isOpen={jobModalOpen} onClose={() => setJobModalOpen(false)} title="Post Open Role">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createJobMutation.mutate({
              ...jobForm,
              openings: Number(jobForm.openings) || 1,
            });
          }}
          className="space-y-4"
        >
          <Input
            label="Job Title"
            required
            value={jobForm.title}
            onChange={(e) => setJobForm((p) => ({ ...p, title: e.target.value }))}
          />
          <Select
            label="Department"
            required
            value={jobForm.departmentId}
            onChange={(e) => setJobForm((p) => ({ ...p, departmentId: e.target.value }))}
            options={(deptQuery.data?.data?.departments || []).map((d) => ({
              value: d._id,
              label: d.name,
            }))}
            placeholder="Select department"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Location"
              value={jobForm.location}
              onChange={(e) => setJobForm((p) => ({ ...p, location: e.target.value }))}
            />
            <Input
              label="Salary Range"
              value={jobForm.salaryRange}
              onChange={(e) => setJobForm((p) => ({ ...p, salaryRange: e.target.value }))}
              placeholder="$80k - $110k"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setJobModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createJobMutation.isPending}>
              Publish Job
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={candModalOpen}
        onClose={() => setCandModalOpen(false)}
        title="Add Candidate to ATS"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCandMutation.mutate(candForm);
          }}
          className="space-y-4"
        >
          <Select
            label="Job Posting"
            required
            value={candForm.jobId}
            onChange={(e) => setCandForm((p) => ({ ...p, jobId: e.target.value }))}
            options={jobs.map((j) => ({ value: j._id, label: j.title }))}
            placeholder="Select job"
          />
          <Input
            label="Candidate Name"
            required
            value={candForm.name}
            onChange={(e) => setCandForm((p) => ({ ...p, name: e.target.value }))}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Email"
              type="email"
              required
              value={candForm.email}
              onChange={(e) => setCandForm((p) => ({ ...p, email: e.target.value }))}
            />
            <Input
              label="Phone"
              value={candForm.phone}
              onChange={(e) => setCandForm((p) => ({ ...p, phone: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCandModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createCandMutation.isPending}>
              Add Candidate
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={checklistModalOpen}
        onClose={() => setChecklistModalOpen(false)}
        title="Create Onboarding / Offboarding Checklist"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createChecklistMutation.mutate(checklistForm);
          }}
          className="space-y-4"
        >
          <Select
            label="Employee"
            required
            value={checklistForm.employeeId}
            onChange={(e) =>
              setChecklistForm((p) => ({ ...p, employeeId: e.target.value }))
            }
            options={(empQuery.data?.data?.employees || []).map((e) => ({
              value: e._id,
              label: `${formatFullName(e)} (${e.employeeCode})`,
            }))}
            placeholder="Select employee"
          />
          <Select
            label="Checklist Type"
            value={checklistForm.type}
            onChange={(e) => setChecklistForm((p) => ({ ...p, type: e.target.value }))}
            options={[
              { value: 'onboarding', label: 'Onboarding' },
              { value: 'offboarding', label: 'Offboarding' },
            ]}
            placeholder=""
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setChecklistModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={createChecklistMutation.isPending}>
              <CheckSquare className="h-4 w-4" />
              Create Checklist
            </Button>
          </div>
        </form>
      </Modal>

      {activeTab === 'lms' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {(coursesQuery.data?.data?.courses || []).map((c) => (
              <div key={c._id} className="ph-card-padded space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-ink">{c.title}</h3>
                  {c.isMandatory && <span className="ph-badge ph-badge-warning">Mandatory</span>}
                </div>
                <p className="text-xs text-muted">
                  {c.category} • {c.durationMinutes} mins • Valid {c.validityDays || '∞'}d
                </p>
                {c.description && <p className="text-xs text-muted">{c.description}</p>}
              </div>
            ))}
          </div>

          <DataTable
            columns={[
              {
                key: 'course',
                label: 'Course',
                render: (row) => row.courseId?.title || '—',
              },
              {
                key: 'employee',
                label: 'Employee',
                render: (row) => formatFullName(row.employeeId),
              },
              {
                key: 'progressPct',
                label: 'Progress',
                render: (row) => `${row.progressPct}%`,
              },
              {
                key: 'expiresAt',
                label: 'Expires',
                render: (row) =>
                  row.expiresAt ? (
                    <span className={row.expiringSoon ? 'font-semibold text-amber-600' : ''}>
                      {new Date(row.expiresAt).toISOString().slice(0, 10)}
                      {row.expiringSoon ? ' (Expiring soon)' : ''}
                    </span>
                  ) : (
                    '—'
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
                render: (row) =>
                  row.status !== 'completed' ? (
                    <Button
                      size="sm"
                      variant="success"
                      onClick={() =>
                        updateEnrollMutation.mutate({
                          id: row._id,
                          payload: { progressPct: 100, status: 'completed' },
                        })
                      }
                    >
                      Mark Complete
                    </Button>
                  ) : null,
              },
            ]}
            data={enrollmentsQuery.data?.data?.enrollments || []}
            isLoading={enrollmentsQuery.isLoading}
            emptyTitle="No training enrollments yet"
          />
        </div>
      )}

      {activeTab === 'assets' && (
        <DataTable
          columns={[
            {
              key: 'assetTag',
              label: 'Asset Tag',
              render: (row) => <span className="font-semibold text-primary">{row.assetTag}</span>,
            },
            {
              key: 'name',
              label: 'Asset / Serial',
              render: (row) => (
                <div>
                  <p className="font-medium text-ink">{row.name}</p>
                  <p className="text-xs text-muted">
                    {row.category} • {row.serialNumber || 'No serial'}
                  </p>
                </div>
              ),
            },
            {
              key: 'assignedTo',
              label: 'Assigned Employee',
              render: (row) => (row.assignedTo ? formatFullName(row.assignedTo) : 'In Stock'),
            },
            {
              key: 'status',
              label: 'Status',
              render: (row) => <StatusBadge status={row.status} />,
            },
            ...(isHrOrAdmin
              ? [
                  {
                    key: 'actions',
                    label: 'Action',
                    render: (row) => (
                      <div className="flex gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setAssignAssetTarget(row);
                            setAssignAssetEmpId(row.assignedTo?._id || '');
                          }}
                        >
                          {row.assignedTo ? 'Reassign' : 'Assign'}
                        </Button>
                        {row.assignedTo && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              assignAssetMutation.mutate({ id: row._id, employeeId: null })
                            }
                          >
                            Return
                          </Button>
                        )}
                      </div>
                    ),
                  },
                ]
              : []),
          ]}
          data={assetsQuery.data?.data?.assets || []}
          isLoading={assetsQuery.isLoading}
          emptyTitle="No IT assets registered"
        />
      )}

      <Modal
        isOpen={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        title="Create LMS Training Course"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCourseMutation.mutate({
              ...courseForm,
              durationMinutes: Number(courseForm.durationMinutes) || 60,
              validityDays: Number(courseForm.validityDays) || 365,
            });
          }}
          className="space-y-4"
        >
          <Input
            label="Course Title"
            required
            value={courseForm.title}
            onChange={(e) => setCourseForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g. SOC2 Security & Phishing Awareness"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Category"
              value={courseForm.category}
              onChange={(e) => setCourseForm((p) => ({ ...p, category: e.target.value }))}
              options={[
                { value: 'compliance', label: 'Compliance' },
                { value: 'security', label: 'Security' },
                { value: 'technical', label: 'Technical' },
                { value: 'leadership', label: 'Leadership' },
                { value: 'onboarding', label: 'Onboarding' },
              ]}
              placeholder=""
            />
            <Input
              label="Duration (mins)"
              type="number"
              min="5"
              value={courseForm.durationMinutes}
              onChange={(e) =>
                setCourseForm((p) => ({ ...p, durationMinutes: e.target.value }))
              }
            />
            <Input
              label="Validity (days)"
              type="number"
              min="0"
              value={courseForm.validityDays}
              onChange={(e) =>
                setCourseForm((p) => ({ ...p, validityDays: e.target.value }))
              }
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={courseForm.isMandatory}
              onChange={(e) =>
                setCourseForm((p) => ({ ...p, isMandatory: e.target.checked }))
              }
              className="h-4 w-4 rounded border-border text-primary"
            />
            <span>Mandatory Compliance Course</span>
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCourseModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createCourseMutation.isPending}>
              Create Course
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={enrollModalOpen}
        onClose={() => setEnrollModalOpen(false)}
        title="Assign / Enroll Training Course"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            enrollMutation.mutate({
              courseId: enrollForm.courseId,
              ...(enrollForm.employeeId ? { employeeId: enrollForm.employeeId } : {}),
            });
          }}
          className="space-y-4"
        >
          <Select
            label="Course"
            required
            value={enrollForm.courseId}
            onChange={(e) => setEnrollForm((p) => ({ ...p, courseId: e.target.value }))}
            options={(coursesQuery.data?.data?.courses || []).map((c) => ({
              value: c._id,
              label: c.title,
            }))}
            placeholder="Select course"
          />
          {canViewPipeline && (
            <Select
              label="Employee (Optional)"
              value={enrollForm.employeeId}
              onChange={(e) =>
                setEnrollForm((p) => ({ ...p, employeeId: e.target.value }))
              }
              options={(empQuery.data?.data?.employees || []).map((e) => ({
                value: e._id,
                label: `${formatFullName(e)} (${e.employeeCode})`,
              }))}
              placeholder="Myself"
            />
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setEnrollModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={enrollMutation.isPending}>
              Enroll
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={assetModalOpen}
        onClose={() => setAssetModalOpen(false)}
        title="Register IT Asset"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createAssetMutation.mutate({
              ...assetForm,
              purchaseValue: Number(assetForm.purchaseValue) || 0,
            });
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Asset Tag"
              required
              value={assetForm.assetTag}
              onChange={(e) =>
                setAssetForm((p) => ({ ...p, assetTag: e.target.value.toUpperCase() }))
              }
              placeholder="IT-LAP-001"
            />
            <Select
              label="Category"
              value={assetForm.category}
              onChange={(e) => setAssetForm((p) => ({ ...p, category: e.target.value }))}
              options={[
                { value: 'laptop', label: 'Laptop' },
                { value: 'monitor', label: 'Monitor' },
                { value: 'phone', label: 'Phone' },
                { value: 'badge', label: 'Access Badge' },
                { value: 'license', label: 'Software License' },
                { value: 'other', label: 'Other' },
              ]}
              placeholder=""
            />
          </div>
          <Input
            label="Asset Name / Model"
            required
            value={assetForm.name}
            onChange={(e) => setAssetForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="MacBook Pro 14 M4"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Serial Number"
              value={assetForm.serialNumber}
              onChange={(e) => setAssetForm((p) => ({ ...p, serialNumber: e.target.value }))}
            />
            <Input
              label="Value (USD)"
              type="number"
              min="0"
              value={assetForm.purchaseValue}
              onChange={(e) =>
                setAssetForm((p) => ({ ...p, purchaseValue: e.target.value }))
              }
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setAssetModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createAssetMutation.isPending}>
              Register Asset
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(assignAssetTarget)}
        onClose={() => setAssignAssetTarget(null)}
        title={`Assign Asset — ${assignAssetTarget?.assetTag || ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            assignAssetMutation.mutate({
              id: assignAssetTarget._id,
              employeeId: assignAssetEmpId || null,
            });
          }}
          className="space-y-4"
        >
          <Select
            label="Assign To Employee"
            value={assignAssetEmpId}
            onChange={(e) => setAssignAssetEmpId(e.target.value)}
            options={(empQuery.data?.data?.employees || []).map((e) => ({
              value: e._id,
              label: `${formatFullName(e)} (${e.employeeCode})`,
            }))}
            placeholder="Unassigned (In Stock)"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAssignAssetTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={assignAssetMutation.isPending}>
              Save Assignment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default TalentPage;
