import { Component,input,output } from '@angular/core';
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
}
