import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api.config';
import { City, CityWrite } from '@contracts/city';

@Injectable({ providedIn: 'root' })
export class CityService {
  private http = inject(HttpClient);

  list(): Observable<City[]> {
    return this.http.get<City[]>(`${API_URL}/cities`);
  }

  adminList(): Observable<City[]> {
    return this.http.get<City[]>(`${API_URL}/admin/cities`, { withCredentials: true });
  }

  create(body: CityWrite): Observable<City> {
    return this.http.post<City>(`${API_URL}/admin/cities`, body, { withCredentials: true });
  }

  update(id: string, body: CityWrite): Observable<void> {
    return this.http.put<void>(`${API_URL}/admin/cities/${id}`, body, { withCredentials: true });
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${API_URL}/admin/cities/${id}`, { withCredentials: true });
  }
}