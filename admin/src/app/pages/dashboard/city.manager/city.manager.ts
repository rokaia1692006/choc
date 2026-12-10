import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { City, CityWrite } from '@contracts/city';
import { CityService } from '../../../core/services/city.service';
import { ErrorLine } from '../../../shared/components/error-line/error-line';
import { Subscriber } from 'rxjs';
import { Observable } from 'rxjs';
import { DecimalPipe } from '@angular/common';
@Component({
  selector: 'app-city-manager',
  imports: [FormsModule, ErrorLine, DecimalPipe],
  templateUrl: './city.manager.html'
})
export class CityManager implements OnInit {
  private api = inject(CityService);

  cities = signal<City[]>([]);
  editingId = signal<string | null>(null);
  error = signal('');
  note = signal('');

  nameEn = '';
  nameAr = '';
  sortOrder = 0;
  deliveryFee = 0;

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.adminList().subscribe({
      next: c => this.cities.set(c),
      error: () => this.error.set('Could not load the cities.'),
    });
  }

  save() {
    this.error.set('');
    this.note.set('');
    if (!this.nameEn.trim()) {
      this.error.set('Enter the English city name.');
      return;
    }

    const id = this.editingId();
    const current = id ? this.cities().find(c => c.id === id) : null;
    const body: CityWrite = {
      name: { en: this.nameEn.trim(), ar: this.nameAr.trim() },
      isActive: current?.isActive ?? true,
      sortOrder: this.sortOrder,
      deliveryFee: this.deliveryFee,
    };

    const request: Observable<unknown> = id ? this.api.update(id, body) : this.api.create(body);
    request.subscribe({
      next: () => {
        this.note.set(id ? 'City updated.' : 'City added.');
        this.reset();
        this.load();
      },
      error: e => this.error.set(e.error?.message ?? 'Could not save the city.'),
    });
  }

  edit(c: City) {
    this.editingId.set(c.id);
    this.nameEn = c.name.en;
    this.nameAr = c.name.ar;
    this.sortOrder = c.sortOrder;
    this.deliveryFee = c.deliveryFee ?? 0;
    this.note.set('');
  }

  toggleActive(c: City) {
    const body: CityWrite = { name: c.name, isActive: !c.isActive, sortOrder: c.sortOrder, deliveryFee: c.deliveryFee ?? 0 };
    this.api.update(c.id, body).subscribe({
      next: () => this.load(),
      error: () => this.error.set('Could not change the city.'),
    });
  }

  remove(c: City) {
    if (!confirm(`Delete ${c.name.en}?`)) return;
    this.api.remove(c.id).subscribe({
      next: () => this.load(),
      error: e => this.error.set(e.error?.message ?? 'Could not delete the city.'),
    });
  }

  reset() {
    this.editingId.set(null);
    this.nameEn = '';
    this.nameAr = '';
    this.sortOrder = 0;
    this.deliveryFee = 0;
  }
}