import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { CreateRackRequest, CreateRackResponse } from '../models/rack.model';

@Injectable({ providedIn: 'root' })
export class RackService {
  private http = inject(HttpClient);

  createRack(body: CreateRackRequest) {
    return this.http.post<CreateRackResponse>(
      `${environment.apiUrl}/positions/create_rack`,
      body
    );
  }
}
