const API_URL = (import.meta as any).env?.VITE_API_URL || '';

export async function apiRequest<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    const errorMsg = data.error?.message || 'An error occurred';
    const err: any = new Error(errorMsg);
    err.code = data.error?.code;
    err.status = response.status;
    throw err;
  }

  return data.data;
}
