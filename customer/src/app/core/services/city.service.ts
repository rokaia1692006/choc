import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api.config';
import { City } from '@contracts/city';

export type { City };

@Injectable({ providedIn: 'root' })
export class CityService {
  private http = inject(HttpClient);

  list(): Observable<City[]> {
    return this.http.get<City[]>(`${API_URL}/cities`);
  }
}