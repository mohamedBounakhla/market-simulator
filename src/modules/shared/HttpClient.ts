import { authService } from '@/modules/auth/api/AuthService';

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  errors?: string[];
}

export class ApiError extends Error {
  public statusCode: number;
  public response: any;

  constructor(message: string, statusCode: number, response?: any) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.response = response;
  }
}

export class HttpClient {
  private readonly baseUrl: string;

  constructor(baseUrl = 'http://localhost:8080') {
    this.baseUrl = baseUrl;
  }

  private getFullUrl(path: string): string {
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }
    if (path.startsWith('/')) {
      return `${this.baseUrl}${path}`;
    }
    return `${this.baseUrl}/${path}`;
  }

  private async request<T = any>(
    path: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = this.getFullUrl(path);

    const headers: Record<string, string> = {
      ...options.headers as Record<string, string>
    };

    if (authService.isAuthenticated()) {
      const authHeaders = authService.getAuthHeaders();
      Object.assign(headers, authHeaders);
    }

    if ((options.method === 'POST' || options.method === 'PUT') && options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(url, {
      ...options,
      headers
    });

    // Handle 401 Unauthorized - try to refresh token
    if (response.status === 401 && authService.isAuthenticated()) {
      try {
        await authService.refreshAuthToken();

        const newAuthHeaders = authService.getAuthHeaders();
        const retryResponse = await fetch(url, {
          ...options,
          headers: {
            ...headers,
            ...newAuthHeaders
          }
        });

        if (!retryResponse.ok) {
          return this.handleErrorResponse(retryResponse);
        }

        return this.parseResponse<T>(retryResponse);
      } catch (error) {
        authService.logout();
        throw new ApiError('Authentication failed. Please login again.', 401);
      }
    }

    if (!response.ok) {
      return this.handleErrorResponse(response);
    }

    return this.parseResponse<T>(response);
  }

  private async handleErrorResponse(response: Response): Promise<never> {
    let errorMessage = `Request failed: ${response.statusText}`;
    let errorData = null;

    try {
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        errorData = await response.json();

        // Check for standard error response structure
        if (errorData.message) {
          errorMessage = errorData.message;
        } else if (errorData.error) {
          errorMessage = errorData.error;
        } else if (errorData.errors && Array.isArray(errorData.errors)) {
          errorMessage = errorData.errors.join(', ');
        }
      } else {
        const text = await response.text();
        if (text) {
          errorMessage = text;
        }
      }
    } catch (e) {
      // Keep the default error message if parsing fails
      console.error('Failed to parse error response:', e);
    }

    throw new ApiError(errorMessage, response.status, errorData);
  }

  private async parseResponse<T>(response: Response): Promise<T> {
    const contentType = response.headers.get('content-type');

    if (contentType && contentType.includes('application/json')) {
      return response.json();
    }

    return response.text() as unknown as T;
  }

  public async get<T = any>(path: string, params?: URLSearchParams | Record<string, any>): Promise<T> {
    let url = path;

    if (params) {
      // If it's already URLSearchParams, use it directly
      if (params instanceof URLSearchParams) {
        url = `${path}${path.includes('?') ? '&' : '?'}${params.toString()}`;
      } else {
        // Convert object to URLSearchParams, ensuring all values are strings
        const searchParams = new URLSearchParams();

        for (const [key, value] of Object.entries(params)) {
          if (value !== undefined && value !== null) {
            // Ensure the value is converted to string properly
            // This prevents Date objects from being toString()'d incorrectly
            const stringValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
            searchParams.append(key, stringValue);
          }
        }

        const queryString = searchParams.toString();
        if (queryString) {
          url = `${path}${path.includes('?') ? '&' : '?'}${queryString}`;
        }
      }
    }

    return this.request<T>(url, { method: 'GET' });
  }

  public async post<T = any>(path: string, body?: any): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined
    });
  }

  public async put<T = any>(path: string, body?: any): Promise<T> {
    return this.request<T>(path, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined
    });
  }

  public async delete<T = any>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'DELETE' });
  }

  public async patch<T = any>(path: string, body?: any): Promise<T> {
    return this.request<T>(path, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined
    });
  }
}

// Export singleton instances for different API versions
export const httpClient = new HttpClient('http://localhost:8080');
export const apiV1Client = new HttpClient('http://localhost:8080/api/v1');