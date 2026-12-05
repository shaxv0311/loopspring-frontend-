export function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const normalized = iso.includes('T') ? iso : `${iso}T00:00:00`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatCurrencyINR(value: number | string | null | undefined): string {
  const num = typeof value === 'string' ? Number.parseFloat(value) : (value ?? 0);
  if (Number.isNaN(num)) return '₹0';
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getInitials(name?: string | null): string {
  if (!name) return 'LS';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function parseClockMinutes(raw: string): number | null {
  const match = /^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i.exec(raw.trim());
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();
  if (Number.isNaN(hours) || Number.isNaN(minutes) || minutes < 0 || minutes > 59) return null;
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === 'AM' && hours === 12) hours = 0;
    else if (meridiem === 'PM' && hours !== 12) hours += 12;
  } else if (hours < 0 || hours > 23) {
    return null;
  }
  return hours * 60 + minutes;
}

export function formatTime12Hour(raw?: string | null): string {
  if (!raw || !raw.trim()) return '—';
  const mins = parseClockMinutes(raw);
  if (mins === null) return raw;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

export function shiftTimePeriod(raw24: string, targetPeriod: 'AM' | 'PM'): string {
  const mins = parseClockMinutes(raw24);
  if (mins === null) return raw24;
  let h24 = Math.floor(mins / 60);
  const m = mins % 60;
  if (targetPeriod === 'AM' && h24 >= 12) h24 -= 12;
  if (targetPeriod === 'PM' && h24 < 12) h24 += 12;
  return `${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
