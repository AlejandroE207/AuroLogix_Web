import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class PageTitleService {
  private _title    = signal('Dashboard');
  private _subtitle = signal('');

  readonly title    = this._title.asReadonly();
  readonly subtitle = this._subtitle.asReadonly();

  set(title: string, subtitle = '') {
    this._title.set(title);
    this._subtitle.set(subtitle);
  }
}
