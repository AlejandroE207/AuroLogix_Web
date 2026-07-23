import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { UserApiResponse, UserMutationPayload, UserRecord } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class UserService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/users`;

  listAllUsers() {
    return this.http.get<UserRecord[]>(`${this.base}/list_all_users`);
  }

  createUser(user: UserMutationPayload) {
    return this.http.post<UserApiResponse>(`${this.base}/create_user`, user);
  }

  updateUser(userId: number, user: UserMutationPayload) {
    return this.http.put<UserApiResponse>(`${this.base}/update_user/${userId}`, user);
  }
}