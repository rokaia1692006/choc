import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api.config';
import { ScheduleSettings, WeekCapacity } from '../models/dashboard.model';

@Injectable({ providedIn: 'root' })
export class ScheduleService {
  private http = inject(HttpClient);
  private api = `${API_URL}/admin/schedule`;

  closedDays(from: string, to: string): Observable<string[]> {
    return this.http.get<string[]>(`${this.api}/days`, { params: { from, to } });
  }

  setClosed(date: string, closed: boolean): Observable<void> {
    return this.http.put<void>(`${this.api}/days/${date}`, { closed });
  }

  settings(): Observable<ScheduleSettings> {
    return this.http.get<ScheduleSettings>(`${this.api}/settings`);
  }

  saveSettings(s: ScheduleSettings): Observable<void> {
    return this.http.put<void>(`${this.api}/settings`, s);
  }

  weeks(count = 8): Observable<WeekCapacity[]> {
    return this.http.get<WeekCapacity[]>(`${this.api}/weeks`, { params: { count } });
  }

  /** maxUnits: the week's own limit (0 = no limit); null resets it to the default weekly limit. */
  setWeek(weekStart: string, maxUnits: number | null): Observable<void> {
    return this.http.put<void>(`${this.api}/weeks/${weekStart}`, { maxUnits });
  }
}