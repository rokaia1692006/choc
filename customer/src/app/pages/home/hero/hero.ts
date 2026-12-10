import { Component } from '@angular/core';
import { inject } from '@angular/core';
import { LanguageService } from '../../../core/services/language';

@Component({
  selector: 'app-hero',
  imports: [],
  templateUrl: './hero.html',
  styleUrl: './hero.css',
})
export class Hero {
  lang = inject(LanguageService);
}
