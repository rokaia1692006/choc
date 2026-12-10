import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_URL } from '../api.config';
import { Category } from '../models/product.model';
import { CategoryInput } from '../models/category.model';

@Injectable({ providedIn: 'root' })
export class CategoryService {
  private http = inject(HttpClient);
  private url = `${API_URL}/admin/categories`;

  list() { 
    return this.http.get<Category[]>(this.url); 
  }
  get(id: number) { 
    return this.http.get<Category>(`${this.url}/${id}`); 
  }
  create(c: CategoryInput) { 
    return this.http.post<Category>(this.url, c); 
  }
  update(id: number, c: CategoryInput) { 
    return this.http.put<Category>(`${this.url}/${id}`, c); }
  remove(id: number) { 
    return this.http.delete<void>(`${this.url}/${id}`); 
  }
}