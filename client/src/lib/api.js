const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000').replace(/\/$/, '');

let coldStartListener = null;

export function subscribeColdStart(listener) {
  coldStartListener = listener;
  return () => {
    coldStartListener = null;
  };
}

export async function apiFetch(path, options = {}) {
  const { token, body, headers = {}, ...rest } = options;
  const isFormData = body instanceof FormData;

  const finalHeaders = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  };

  let slowTimer = null;
  if (coldStartListener) {
    slowTimer = setTimeout(() => {
      coldStartListener?.(true);
    }, 2500);
  }

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: finalHeaders,
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || `Request failed with status ${response.status}`);
    }
    return data;
  } finally {
    if (slowTimer) clearTimeout(slowTimer);
    coldStartListener?.(false);
  }
}

export { API_BASE_URL };
