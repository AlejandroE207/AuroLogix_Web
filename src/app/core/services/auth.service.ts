import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs/operators';
import { jwtDecode } from 'jwt-decode';
import { environment } from '../../../environments/environment';
import { LoginRequest, LoginResponse, TokenPayload } from '../models/auth.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly ACCESS_KEY  = 'auro_access';
  private readonly REFRESH_KEY = 'auro_refresh';

  private http   = inject(HttpClient);
  private router = inject(Router);

  private _payload = signal<TokenPayload | null>(this.decodeStored());

  readonly user       = this._payload.asReadonly();
  readonly isLoggedIn = computed(() => {
    const p = this._payload();
    return p ? p.exp * 1000 > Date.now() : false;
  });
  readonly rol    = computed(() => this._payload()?.rol    ?? null);
  readonly nombre = computed(() => this._payload()?.nombre ?? '');

  login(body: LoginRequest) {
    return this.http.post<LoginResponse>(`${environment.apiUrl}/auth/login`, body).pipe(
      tap(res => {
        localStorage.setItem(this.ACCESS_KEY,  res.access_token);
        localStorage.setItem(this.REFRESH_KEY, res.refresh_token);
        this._payload.set(jwtDecode<TokenPayload>(res.access_token));
      })
    );
  }

  logout() {
    const refresh_token = localStorage.getItem(this.REFRESH_KEY) ?? '';
    this.http.post(`${environment.apiUrl}/auth/logout`, { refresh_token })
      .subscribe({ complete: () => this.clear(), error: () => this.clear() });
  }

  refreshToken() {
    const refresh_token = localStorage.getItem(this.REFRESH_KEY) ?? '';
    return this.http.post<LoginResponse>(`${environment.apiUrl}/auth/refresh`, { refresh_token }).pipe(
      tap(res => {
        localStorage.setItem(this.ACCESS_KEY,  res.access_token);
        localStorage.setItem(this.REFRESH_KEY, res.refresh_token);
        this._payload.set(jwtDecode<TokenPayload>(res.access_token));
      })
    );
  }

  getAccessToken() { return localStorage.getItem(this.ACCESS_KEY); }

  private clear() {
    localStorage.removeItem(this.ACCESS_KEY);
    localStorage.removeItem(this.REFRESH_KEY);
    this._payload.set(null);
    this.router.navigate(['/login']);
  }

  private decodeStored(): TokenPayload | null {
    try {
      const t = localStorage.getItem(this.ACCESS_KEY);
      return t ? jwtDecode<TokenPayload>(t) : null;
    } catch { return null; }
  }
}
