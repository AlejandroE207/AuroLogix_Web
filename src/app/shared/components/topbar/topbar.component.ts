import { Component, inject } from '@angular/core';
import { PageTitleService } from '../../../core/services/page-title.service';

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [],
  templateUrl: './topbar.component.html'
})
export class TopbarComponent {
  private svc   = inject(PageTitleService);
  readonly title    = this.svc.title;
  readonly subtitle = this.svc.subtitle;
  readonly today    = new Date().toLocaleDateString('es-CO', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
}
