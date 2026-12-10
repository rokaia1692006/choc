import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../api.config';
import { CardCustomization, CardCustomizationInput } from '../models/card-customization.model';

@Injectable({ providedIn: 'root' })
export class CardCustomizationService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${API_URL}/admin/card-customizations`;

  list(): Observable<CardCustomization[]> {
    return this.http.get<CardCustomization[]>(this.endpoint);
  }

  create(value: CardCustomizationInput): Observable<CardCustomization> {
    return this.http.post<CardCustomization>(this.endpoint, value);
  }

  update(id: number, value: CardCustomizationInput): Observable<CardCustomization> {
    return this.http.put<CardCustomization>(`${this.endpoint}/${id}`, value);
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${id}`);
  }
}
