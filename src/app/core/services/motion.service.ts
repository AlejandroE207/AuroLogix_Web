import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { Motion, MotionFilters } from '../models/motion.model';

@Injectable({ providedIn: 'root' })
export class MotionService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/motion`;

  listMotion(f: MotionFilters) {
    let p = new HttpParams()
      .set('limite', String(f.limite))
      .set('offset', String(f.offset));
    if (f.item)            p = p.set('item',            f.item);
    if (f.tipo_movimiento) p = p.set('tipo_movimiento', f.tipo_movimiento);
    if (f.desde_fecha)     p = p.set('desde_fecha',     f.desde_fecha);
    if (f.hasta_fecha)     p = p.set('hasta_fecha',     f.hasta_fecha);
    return this.http.get<Motion[]>(`${this.base}/list_motion`, { params: p });
  }
}
