import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';
import { Button } from '../../../components/ui/Button';
import { InputField, TextareaField } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { ErrorBanner } from '../../../components/feedback/StatusStates';
import {
  extractApiFieldErrors,
  focusFirstInvalidField,
  isValidPhone,
  type FieldErrors,
} from '../../../lib/validation';

export function SubmitNewShopModal({
  open,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [form, setForm] = useState({
    shopName: '',
    projectName: '',
    spokenTo: '',
    contactNumber: '',
    address: '',
    initialRemark: '',
    extraProjectAmount: '0',
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      apiRequest('/sales/executive-shops', {
        method: 'POST',
        body: JSON.stringify({ ...form, extraProjectAmount: form.extraProjectAmount.trim() === '' ? 0 : Number(form.extraProjectAmount) }),
      }),
    onSuccess: () => {
      setForm({
        shopName: '',
        projectName: '',
        spokenTo: '',
        contactNumber: '',
        address: '',
        initialRemark: '',
        extraProjectAmount: '0',
      });
      onSubmitted();
    },
  });

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs: FieldErrors = {};
    if (form.shopName.trim().length < 2) errs.shopName = 'Shop Name must be at least 2 characters';
    if (form.projectName.trim().length < 2) {
      errs.projectName = 'Project / Requirement must be at least 2 characters';
    }
    if (!isValidPhone(form.contactNumber)) {
      errs.contactNumber = 'Contact Number must be a valid 6–20 digit phone number';
    }
    if (form.address.trim().length < 2) errs.address = 'Shop Address must be at least 2 characters';
    if (form.extraProjectAmount.trim() !== '' && (!Number.isFinite(Number(form.extraProjectAmount)) || Number(form.extraProjectAmount) < 0)) {
      errs.extraProjectAmount = 'Project Estimated Amount must be zero or greater';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      focusFirstInvalidField(errs, e.currentTarget);
      return;
    }
    setFieldErrors({});
    submitMutation.mutate(undefined, {
      onError: (err) => {
        const parsed = extractApiFieldErrors(err);
        if (Object.keys(parsed.fieldErrors).length > 0) setFieldErrors(parsed.fieldErrors);
      },
    });
  };

  return (
    <Modal open={open} onClose={onClose} title="Submit New Field Shop" maxWidth="max-w-lg">
      <form className="flex flex-col gap-md" onSubmit={handleSubmit} noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
          <InputField
            label="Shop / Company Name"
            name="shopName"
            value={form.shopName}
            error={fieldErrors.shopName}
            onChange={(e) => setForm({ ...form, shopName: e.target.value })}
            required
          />
          <InputField
            label="Project / Requirement"
            name="projectName"
            value={form.projectName}
            error={fieldErrors.projectName}
            onChange={(e) => setForm({ ...form, projectName: e.target.value })}
            required
          />
          <InputField
            label="Spoken To"
            name="spokenTo"
            value={form.spokenTo}
            error={fieldErrors.spokenTo}
            onChange={(e) => setForm({ ...form, spokenTo: e.target.value })}
          />
          <InputField
            label="Contact Number"
            name="contactNumber"
            value={form.contactNumber}
            error={fieldErrors.contactNumber}
            onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
            required
          />
        </div>
        <InputField
          label="Shop Address"
          name="address"
          value={form.address}
          error={fieldErrors.address}
          onChange={(e) => setForm({ ...form, address: e.target.value })}
          required
        />
        <InputField
          label="Project Estimated Amount (INR)"
          name="extraProjectAmount"
          type="number"
          min="0"
          step="0.01"
          value={form.extraProjectAmount}
          error={fieldErrors.extraProjectAmount}
          onChange={(e) => setForm({ ...form, extraProjectAmount: e.target.value })}
        />
        <TextareaField
          label="Initial Remark"
          rows={3}
          value={form.initialRemark}
          onChange={(e) => setForm({ ...form, initialRemark: e.target.value })}
        />
        {submitMutation.error && <ErrorBanner message={submitMutation.error.message} />}
        <div className="flex justify-end gap-sm pt-sm border-t border-light-border">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="sales" loading={submitMutation.isPending}>
            Submit for Review
          </Button>
        </div>
      </form>
    </Modal>
  );
}
