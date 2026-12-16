import { Component, ElementRef, effect, inject, input, output } from '@angular/core';
export type MessageType = 'error' | 'warning' | 'success';
@Component({
  selector: 'app-error',
  imports: [],
  templateUrl: './error.html',
  styleUrl: './error.css',
  standalone: true,
})
export class Error {
  message = input<string | null | undefined>('');
  type = input<MessageType>('error');
  dismissible = input(false);

  dismissed = output<void>();

  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    // A new error scrolls into view, so it's seen even when the button that caused it is far down a long form.
    effect(() => {
      const message = this.message();
      if (!message || this.type() === 'success' || typeof window === 'undefined') return;
      setTimeout(() => this.host.nativeElement.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' }));
    });
  }
}
