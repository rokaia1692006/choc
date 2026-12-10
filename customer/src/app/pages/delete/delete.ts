import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgModel } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import{Error} from '../../shared/components/error/error';
import { AuthService } from '../../core/services/auth';
@Component({
  selector: 'app-delete',
  imports: [FormsModule, RouterLink,Error],
  templateUrl: './delete.html',
  styleUrl: './delete.css',
})
export class Delete {
 private auth = inject(AuthService);
  private router = inject(Router);

  step = signal<1 | 2>(1);
  busy = signal(false);
  error = signal('');
  code = '';

  sendCode() {
    this.busy.set(true);
    this.error.set('');
    this.auth.startAccountDeletion().subscribe({
      next: () => { this.busy.set(false); this.step.set(2); },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        this.error.set(e.error?.message ?? 'Could not send the code. Try again.');
      },
    });
  }

  confirm() {
    if (this.code.trim().length !== 6) return;
    this.busy.set(true);
    this.error.set('');
    this.auth.confirmAccountDeletion(this.code.trim()).subscribe({
      next: () => {
        this.auth.logout();  
        this.router.navigateByUrl('/');
      },
      error: () => {
        this.busy.set(false);
        this.error.set('Wrong or expired code.');
      },
    });
  }
}