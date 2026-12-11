export function formatTimeLabel(value?: string): string {
  if (!value) return '—';
  // Static GTFS HH:MM:SS format
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(value.trim())) {
    return value.trim().slice(0, 5);
  }
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return value;
}
