import { Component, ElementRef, OnDestroy, PLATFORM_ID, ViewChild, AfterViewInit, inject, output, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { TURNSTILE_SITE_KEY } from '../../../../environments/env';

declare const turnstile: {
  render(el: HTMLElement, opts: object): string;
  reset(id: string): void;
  remove(id: string): void;
};

@Component({
  selector: 'app-captcha',
  standalone: true,
  templateUrl: './captcha.html',
  styleUrl: './captcha.css',
})
export class Captcha implements AfterViewInit, OnDestroy {
  @ViewChild('box') box!: ElementRef<HTMLElement>;
  solved = output<string>();
  expired = output<void>();
  configurationError = signal('');

  private platformId = inject(PLATFORM_ID);
  private widgetId: string | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private attempts = 0;
  private destroyed = false;

  ngAfterViewInit() {
    if (!isPlatformBrowser(this.platformId)) return;
    if (!TURNSTILE_SITE_KEY) {
      this.configurationError.set('CAPTCHA is unavailable: configure a Cloudflare Turnstile site key.');
      return;
    }
    this.whenReady(() => {
      this.widgetId = turnstile.render(this.box.nativeElement, {
        sitekey: TURNSTILE_SITE_KEY,
        callback: (token: string) => this.solved.emit(token),
        'expired-callback': () => this.expired.emit(),
        'error-callback': () => this.expired.emit(),
      });
    });
  }

  reset() {
    if (this.widgetId) turnstile.reset(this.widgetId);
  }

  ngOnDestroy() {
    this.destroyed = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.widgetId) {
      turnstile.remove(this.widgetId);
      this.widgetId = null;
    }
  }

  private static readonly scriptUrl = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

  /** Loads the Turnstile script the first time a captcha is shown, instead of on every page. */
  private static loadScript() {
    if (document.querySelector(`script[src="${Captcha.scriptUrl}"]`)) return;
    const script = document.createElement('script');
    script.src = Captcha.scriptUrl;
    script.async = true;
    document.head.appendChild(script);
  }

  private whenReady(run: () => void) {
    if (this.destroyed) return;
    if (typeof turnstile !== 'undefined') return run();
    if (this.attempts === 0) Captcha.loadScript();
    if (++this.attempts > 100) {
      this.configurationError.set('CAPTCHA could not be loaded. Check your connection or disable content blockers, then reload.');
      return;
    }
    this.timer = setTimeout(() => this.whenReady(run), 100);
  }
}