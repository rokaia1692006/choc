import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Category } from '../../core/models/product.model';
import { CategoryInput } from '../../core/models/category.model';
import { CategoryService } from '../../core/services/category.service';
import { ErrorLine } from '../../shared/components/error-line/error-line';

const blank = (): CategoryInput => ({ name: { en: '', ar: '' }, sortOrder: 0, isActive: true });
const valid = (c: CategoryInput) => c.name.en.trim().length > 0 && c.sortOrder >= 0;
const bySort = (a: Category, b: Category) => a.sortOrder - b.sortOrder || a.id - b.id;

@Component({
  selector: 'app-categories',
  imports: [FormsModule, ErrorLine],
  templateUrl: './categories.html',
  styleUrl: './categories.css',
})
export class CategoriesPage implements OnInit {
  private api = inject(CategoryService);

  rows = signal<Category[]>([]);
  error = signal('');
  draft: CategoryInput = blank();

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.list().subscribe({
      next: r => this.rows.set(r),
      error: () => this.error.set('Could not load categories. Reload the page.'),
    });
  }

  add() {
    if (!valid(this.draft)) {
      this.error.set('A category needs an English name.');
      return;
    }
    this.api.create(this.draft).subscribe({
      next: made => {
        this.rows.update(x => [...x, made].sort(bySort));
        this.draft = blank();
        this.error.set('');
      },
      error: e => this.fail(e, 'Could not add the category.'),
    });
  }

  save(c: Category) {
    if (!valid(c)) {
      this.error.set('A category needs an English name.');
      this.load();
      return;
    }
    this.api.update(c.id, { name: c.name, sortOrder: c.sortOrder, isActive: c.isActive }).subscribe({
      next: () => this.error.set(''),
      error: e => {
        this.fail(e, `Could not save ${c.name.en}.`);
        this.load();
      },
    });
  }

  remove(c: Category) {
    if (!confirm(`Delete ${c.name.en}? Its products stay but lose this category.`)) return;
    this.api.remove(c.id).subscribe({
      next: () => this.rows.update(x => x.filter(y => y.id !== c.id)),
      error: e => this.fail(e, `Could not delete ${c.name.en}.`),
    });
  }

  private fail(e: HttpErrorResponse, fallback: string) {
    this.error.set(typeof e.error?.message === 'string' ? e.error.message : fallback);
  }
}