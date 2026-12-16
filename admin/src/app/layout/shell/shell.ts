import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';

@Component({ selector: 'app-shell', imports: [RouterOutlet, RouterLink, RouterLinkActive], templateUrl: './shell.html', styleUrl: './shell.css' })
export class Shell {
  auth = inject(AuthService);
  private router = inject(Router);

  private url = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url), startWith(this.router.url)),
    { initialValue: this.router.url },
  );

  /** The build editor (/build) belongs to "Bonbons & bars", so keep that nav item lit there too. */
  onBonbons() {
    const path = this.url().split('?')[0];
    return path.startsWith('/built-products') || path.startsWith('/build');
  }

  logout() { this.auth.logout().subscribe({ complete: () => this.router.navigate(['/login']), error: () => this.router.navigate(['/login']) }); }
}
