const API_BASE_URL = import.meta.env.VITE_TRANSIT_API_BASE_URL ?? '/api';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function isApiConfigured(): boolean {
  return Boolean(API_BASE_URL);
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  if (!API_BASE_URL) {
    throw new ApiError(
      'Chennai MTC API endpoint is not configured. Set VITE_TRANSIT_API_BASE_URL to connect.',
      503
    );
  }

  const url = `${API_BASE_URL.replace(/\/$/, '')}${path}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    signal,
  });

  if (!response.ok) {
    throw new ApiError(`Request failed with status ${response.status}`, response.status);
  }

  return (await response.json()) as T;
}
