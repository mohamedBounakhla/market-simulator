// src/modules/auth/api/AuthService.ts

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  password: string;
}

export interface TokenResponse {
  token: string;
  refreshToken?: string;
  expiresIn?: number;
  tokenType?: string;
  username?: string;
  role?: 'CUSTOMER' | 'ADMIN';
}

class AuthService {
  private readonly baseUrl: string;
  private token: string | null = null;
  private refreshToken: string | null = null;
  private username: string | null = null;
  private role: string | null = null;
  private portfolioId: string | null = null;

  constructor(baseUrl = 'http://localhost:8080') {
    this.baseUrl = baseUrl;
    this.loadStoredAuth();
  }

  public async register(request: RegisterRequest): Promise<void> {
    const response = await fetch(`${this.baseUrl}/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Registration failed: ${error}`);
    }
  }

  public async login(request: LoginRequest): Promise<TokenResponse> {
    const response = await fetch(`${this.baseUrl}/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error('Login failed');
    }

    const tokenResponse: TokenResponse = await response.json();

    // Store auth data
    this.token = tokenResponse.token;
    this.refreshToken = tokenResponse.refreshToken || null;
    this.username = request.username; // Use the username from request since backend might not return it
    this.role = tokenResponse.role || 'CUSTOMER';

    // IMPORTANT: Portfolio ID format must match backend expectation
    // Backend expects: "portfolio-{username}"
    this.portfolioId = `portfolio-${request.username}`;

    this.saveAuth({
      ...tokenResponse,
      username: request.username,
      role: this.role
    });

    return {
      ...tokenResponse,
      username: request.username,
      role: this.role as 'CUSTOMER' | 'ADMIN'
    };
  }

  public async refreshAuthToken(): Promise<void> {
    if (!this.refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await fetch(`${this.baseUrl}/refresh?token=${this.refreshToken}`, {
      method: 'POST',
    });

    if (!response.ok) {
      this.logout();
      throw new Error('Token refresh failed');
    }

    const tokenResponse: TokenResponse = await response.json();

    this.token = tokenResponse.token;
    this.refreshToken = tokenResponse.refreshToken || this.refreshToken;

    // Update stored token
    localStorage.setItem('auth_token', tokenResponse.token);
    if (tokenResponse.refreshToken) {
      localStorage.setItem('refresh_token', tokenResponse.refreshToken);
    }
  }

  public logout(): void {
    this.token = null;
    this.refreshToken = null;
    this.username = null;
    this.role = null;
    this.portfolioId = null;

    localStorage.removeItem('auth_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('username');
    localStorage.removeItem('role');
    localStorage.removeItem('portfolioId');
  }

  public getToken(): string | null {
    return this.token;
  }

  public getAuthHeaders(): Record<string, string> {
    if (this.token) {
      return { 'Authorization': `Bearer ${this.token}` };
    }
    return {};
  }

  public isAuthenticated(): boolean {
    return !!this.token;
  }

  public getUsername(): string | null {
    return this.username;
  }

  public getRole(): string | null {
    return this.role;
  }

  public getPortfolioId(): string | null {
    // Ensure portfolio ID is valid
    if (!this.portfolioId || this.portfolioId === 'undefined' || this.portfolioId === 'null') {
      if (this.username) {
        // Reconstruct portfolio ID from username
        this.portfolioId = `portfolio-${this.username}`;
        localStorage.setItem('portfolioId', this.portfolioId);
      } else {
        return null;
      }
    }
    return this.portfolioId;
  }

  public async authenticatedFetch(url: string, options: RequestInit = {}): Promise<Response> {
    if (!this.token) {
      throw new Error('Not authenticated');
    }

    const authHeaders = this.getAuthHeaders();
    const response = await fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        ...authHeaders,
      },
    });

    if (response.status === 401 && this.refreshToken) {
      try {
        await this.refreshAuthToken();

        const newAuthHeaders = this.getAuthHeaders();
        return fetch(url, {
          ...options,
          headers: {
            ...options.headers,
            ...newAuthHeaders,
          },
        });
      } catch (error) {
        this.logout();
        throw new Error('Authentication failed. Please login again.');
      }
    }

    return response;
  }

  private saveAuth(tokenResponse: {
    expiresIn?: number;
    role: string;
    tokenType?: string;
    token: string;
    refreshToken?: string;
    username: string
  }): void {
    localStorage.setItem('auth_token', tokenResponse.token);
    if (tokenResponse.refreshToken) {
      localStorage.setItem('refresh_token', tokenResponse.refreshToken);
    }
    localStorage.setItem('username', tokenResponse.username);
    localStorage.setItem('role', tokenResponse.role || 'CUSTOMER');

    // IMPORTANT: Save portfolio ID with correct format
    const portfolioId = `portfolio-${tokenResponse.username}`;
    localStorage.setItem('portfolioId', portfolioId);
  }

  private loadStoredAuth(): void {
    this.token = localStorage.getItem('auth_token');
    this.refreshToken = localStorage.getItem('refresh_token');
    this.username = localStorage.getItem('username');
    this.role = localStorage.getItem('role');
    this.portfolioId = localStorage.getItem('portfolioId');

    // Validate and fix portfolio ID if needed
    if (this.username && (!this.portfolioId || this.portfolioId === 'undefined')) {
      this.portfolioId = `portfolio-${this.username}`;
      localStorage.setItem('portfolioId', this.portfolioId);
    }
  }

  // Helper method to ensure we have valid auth state
  public validateAuthState(): boolean {
    if (!this.isAuthenticated()) {
      return false;
    }

    const portfolioId = this.getPortfolioId();
    if (!portfolioId || portfolioId === 'undefined' || portfolioId === 'null') {
      console.error('Invalid portfolio ID state');
      return false;
    }

    return true;
  }
}

export const authService = new AuthService();