export const formatWorkingMinutes = (minutes) => {
  const total = Number(minutes) || 0;
  if (total <= 0) return '0h 0m';
  const hrs = Math.floor(total / 60);
  const mins = total % 60;
  return `${hrs}h ${mins}m`;
};

export const formatFullName = (entity) => {
  if (!entity) return '—';
  if (entity.fullName) return entity.fullName;
  const name = `${entity.firstName || ''} ${entity.lastName || ''}`.trim();
  return name || entity.email || '—';
};

export const getInitials = (entity) => {
  const name = formatFullName(entity);
  if (!name || name === '—') return 'PH';
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const formatStatusLabel = (status) => {
  if (!status) return 'Unknown';
  return String(status)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

export const extractApiErrorMessage = (error, fallback = 'An unexpected error occurred.') => {
  if (!error?.response) {
    return 'Unable to reach the PeopleHub server. Please ensure the backend is running.';
  }
  const data = error.response.data;
  if (data?.errors && Array.isArray(data.errors) && data.errors.length > 0) {
    return data.errors.map((e) => e.message).join(' • ');
  }
  return data?.message || error?.message || fallback;
};

export const downloadCsv = (filename, headers, rows) => {
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
