import { useEffect, useState } from 'react';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import StatusBadge from '../../components/common/StatusBadge';
import { formatDateKeyDisplay, formatDateTime } from '../../utils/dateUtils';
import { formatFullName } from '../../utils/formatters';

export const LeaveDetails = ({
  leave,
  isOpen,
  onClose,
  canReview = false,
  canCancel = false,
  onApprove,
  onReject,
  onCancel,
  isActionPending = false,
}) => {
  const [reviewComment, setReviewComment] = useState('');

  useEffect(() => {
    setReviewComment('');
  }, [leave?._id, isOpen]);

  if (!leave) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        setReviewComment('');
        onClose();
      }}
      title="Leave Request Details"
      description={`${formatFullName(leave.employeeId)} (${
        leave.employeeId?.employeeCode || '—'
      })`}
      size="md"
      footer={
        <div className="flex w-full flex-wrap items-center justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={isActionPending}>
            Close
          </Button>
          {canCancel && ['pending', 'approved'].includes(leave.status) && (
            <Button
              variant="danger"
              onClick={() => onCancel(leave._id)}
              isLoading={isActionPending}
            >
              Cancel Leave
            </Button>
          )}
          {canReview && leave.status === 'pending' && (
            <>
              <Button
                variant="danger"
                onClick={() => onReject(leave._id, reviewComment)}
                isLoading={isActionPending}
              >
                Reject
              </Button>
              <Button
                variant="success"
                onClick={() => onApprove(leave._id, reviewComment)}
                isLoading={isActionPending}
              >
                Approve
              </Button>
            </>
          )}
        </div>
      }
    >
      <div className="space-y-4 text-sm">
        <div className="flex items-center justify-between rounded-lg border border-border bg-surface-subtle px-4 py-3">
          <div>
            <p className="text-xs text-muted">Leave Type</p>
            <p className="font-semibold text-ink">{leave.leaveType}</p>
          </div>
          <StatusBadge status={leave.status} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-muted">Start Date</p>
            <p className="font-medium text-ink">
              {formatDateKeyDisplay(leave.startDateKey)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted">End Date</p>
            <p className="font-medium text-ink">
              {formatDateKeyDisplay(leave.endDateKey)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted">Total Days</p>
            <p className="font-medium text-ink">{leave.totalDays} day(s)</p>
          </div>
          <div>
            <p className="text-xs text-muted">Department</p>
            <p className="font-medium text-ink">
              {leave.employeeId?.departmentId?.name || '—'}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs text-muted">Reason</p>
          <p className="mt-1 rounded-lg border border-border bg-surface-subtle p-3 text-ink">
            {leave.reason}
          </p>
        </div>

        {leave.reviewedBy && (
          <div className="rounded-lg border border-border bg-surface-subtle p-3 text-xs text-muted">
            Reviewed by <span className="font-medium text-ink">{leave.reviewedBy.email}</span>{' '}
            on {formatDateTime(leave.reviewedAt)}
            {leave.reviewComment ? ` — "${leave.reviewComment}"` : ''}
          </div>
        )}

        {canReview && leave.status === 'pending' && (
          <div>
            <label className="ph-label">
              Review Comment (Optional)
            </label>
            <textarea
              rows={2}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Add approval or rejection notes..."
              className="ph-textarea"
            />
          </div>
        )}
      </div>
    </Modal>
  );
};

export default LeaveDetails;
