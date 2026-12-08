import { useEffect, useState, type FormEvent } from 'react';
import { SHOP_STATUSES, type DailyAssignmentItem, type ShopStatus } from '../../../types/sales';
import { Button } from '../../../components/ui/Button';
import { InputField, SelectField, TextareaField } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { ErrorBanner } from '../../../components/feedback/StatusStates';

export function LogVisitModal({
  assignment,
  loading,
  error,
  onClose,
  onSubmit,
}: {
  assignment: DailyAssignmentItem | null;
  loading: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (payload: {
    status: ShopStatus;
    remark: string;
    followUpDate: string | null;
  }) => void;
}) {
  const [status, setStatus] = useState<ShopStatus>('Discussed');
  const [remark, setRemark] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (assignment) {
      setStatus(assignment.shopStatus ?? 'Discussed');
      setRemark('');
      setFollowUpDate('');
      setValidationError('');
    }
  }, [assignment]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!remark.trim()) {
      setValidationError('A non-empty visit remark is required');
      return;
    }
    setValidationError('');
    onSubmit({
      status,
      remark: remark.trim(),
      followUpDate: followUpDate || null,
    });
  };

  return (
    <Modal
      open={Boolean(assignment)}
      onClose={onClose}
      title={`Log Shop Visit — ${assignment?.shopName ?? ''}`}
      maxWidth="max-w-md"
    >
      <form className="flex flex-col gap-md" onSubmit={handleSubmit}>
        <SelectField
          label="Updated Shop Status"
          value={status}
          onChange={(e) => setStatus(e.target.value as ShopStatus)}
        >
          {SHOP_STATUSES.filter((s) => s !== 'Cancelled').map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </SelectField>
        <TextareaField
          label="Visit Remark (Required)"
          rows={3}
          placeholder="Summarize conversation, client needs, or outcome..."
          value={remark}
          onChange={(e) => setRemark(e.target.value)}
          error={validationError}
          required
        />
        <InputField
          label="Next Follow-up Date (Optional)"
          type="date"
          value={followUpDate}
          onChange={(e) => setFollowUpDate(e.target.value)}
        />
        {error && <ErrorBanner message={error} />}
        <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="sales" loading={loading}>
            Submit Visit
          </Button>
        </div>
      </form>
    </Modal>
  );
}
