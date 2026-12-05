import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { getRoleHomeRoute } from '../../../config/navigation';
import { apiRequest } from '../../../lib/api-client';
import { extractApiFieldErrors, type FieldErrors } from '../../../lib/validation';
import { useAuthStore } from '../../../stores/auth.store';
import { Button } from '../../../components/ui/Button';
import { InputField } from '../../../components/ui/Input';

export function ForceChangePasswordPage() {
  const { user, updateUser, clearSession } = useAuthStore();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);

  if (!user) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const errs: FieldErrors = {};
    if (!currentPassword) errs.currentPassword = 'Temporary password is required';
    if (newPassword.length < 8) errs.newPassword = 'New password must be at least 8 characters';
    if (newPassword !== confirmPassword) {
      errs.confirmPassword = 'New password and confirmation do not match';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});

    setLoading(true);
    try {
      await apiRequest('/auth/force-change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      updateUser({ mustChangePassword: false });
      navigate(getRoleHomeRoute(user.role), { replace: true });
    } catch (err) {
      const parsed = extractApiFieldErrors(err);
      setFieldErrors(parsed.fieldErrors);
      setError(parsed.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-lg bg-light-surface dark:bg-dark-surface">
      <div className="bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg p-xl max-w-md w-full shadow-sm flex flex-col gap-lg">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg">Password Change Required</h1>
          <p className="font-body text-body-md text-light-on-surface-secondary">
            Your account ({user.email}) used a temporary password issued by Admin. Set a new
            password to continue.
          </p>
        </div>

        {error && (
          <div className="p-md rounded bg-danger-light text-danger-text font-body text-body-sm">
            {error}
          </div>
        )}

        <form className="flex flex-col gap-md" onSubmit={(e) => void handleSubmit(e)} noValidate>
          <InputField
            label="Temporary Password"
            name="currentPassword"
            type="password"
            value={currentPassword}
            error={fieldErrors.currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
          <InputField
            label="New Password"
            name="newPassword"
            type="password"
            placeholder="Minimum 8 characters"
            value={newPassword}
            error={fieldErrors.newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <InputField
            label="Confirm New Password"
            name="confirmPassword"
            type="password"
            value={confirmPassword}
            error={fieldErrors.confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
          <div className="flex justify-between gap-sm pt-sm">
            <Button
              variant="secondary"
              onClick={() => {
                clearSession(null);
                navigate('/login', { replace: true });
              }}
            >
              Sign Out
            </Button>
            <Button type="submit" loading={loading}>
              Update Password &amp; Continue
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
