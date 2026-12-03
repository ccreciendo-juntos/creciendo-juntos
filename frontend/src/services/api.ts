const DIRECT_WORKER_URL = 'https://creciendo-juntos-api.creciendojuntos.workers.dev/api/v1';

function getApiBaseUrls(): string[] {
  if (import.meta.env.VITE_API_URL) {
    return [import.meta.env.VITE_API_URL];
  }
  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  if (import.meta.env.DEV || isLocalHost) {
    return [DIRECT_WORKER_URL];
  }
  // En producción (Cloudflare Pages): usar primero proxy same-origin (/api/v1) para evitar
  // bloqueos de CORS, antivirus o firewalls a *.workers.dev en cualquier red del mundo,
  // con respaldo automático al Worker directo.
  return ['/api/v1', DIRECT_WORKER_URL];
}

interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

export const request = async <T = any>(
  endpoint: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
  body?: any
): Promise<ApiResponse<T>> => {
  const token = localStorage.getItem('cj_token');
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config: RequestInit = {
    method,
    headers,
  };

  if (body) {
    config.body = JSON.stringify(body);
  }

  const baseUrls = getApiBaseUrls();

  for (let i = 0; i < baseUrls.length; i++) {
    const baseUrl = baseUrls[i];
    const hasFallback = i < baseUrls.length - 1;
    try {
      const response = await fetch(`${baseUrl}${endpoint}`, config);
      const rawText = await response.text();
      let result: ApiResponse<T>;
      try {
        result = JSON.parse(rawText);
      } catch {
        // Si el proxy devolvió HTML o un error de red/gateway, intentar el respaldo
        if (hasFallback) continue;
        return {
          success: false,
          error: {
            code: 'INVALID_RESPONSE',
            message: `Respuesta inesperada del servidor (${response.status}). Intente nuevamente.`,
          },
        };
      }
      if (hasFallback && (response.status === 404 || response.status >= 502) && !result.success) {
        continue;
      }
      return result;
    } catch (err: any) {
      console.error(`Fetch error (${baseUrl}${endpoint}):`, err);
      if (hasFallback) continue;
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: 'No se pudo establecer conexión con el servidor. Verifique su conexión a internet e intente nuevamente.',
        },
      };
    }
  }

  return {
    success: false,
    error: {
      code: 'NETWORK_ERROR',
      message: 'No se pudo establecer conexión con el servidor. Intente nuevamente.',
    },
  };
};
