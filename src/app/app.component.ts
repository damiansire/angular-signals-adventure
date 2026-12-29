import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  Injector,
  viewChild,
} from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, skip } from 'rxjs';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet],
})
export class AppComponent {
  protected readonly textos = {
    saltarAlContenido: $localize`Saltar al contenido`,
  };

  private readonly contenido = viewChild.required<ElementRef<HTMLElement>>('contenido');

  constructor() {
    const injector = inject(Injector);
    // The root lives as long as the page: nothing to unsubscribe from.
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        skip(1), // the first page keeps the browser's own focus
      )
      .subscribe(() => afterNextRender(() => this.enfocarLaPantallaNueva(), { injector }));
  }

  /**
   * The link that opened this screen left with its own, and the focus fell to the body: with the
   * keyboard, the next Tab started over from the top. A screen that takes the focus keeps it.
   */
  private enfocarLaPantallaNueva(): void {
    const contenido = this.contenido().nativeElement;
    const { activeElement, body } = contenido.ownerDocument;
    if (activeElement === body) contenido.focus({ preventScroll: true });
  }

  /**
   * Con `<base href>`, `#main-content` apunta a la raíz del sitio y no a esta página: seguir el
   * enlace sacaba del carrito y recargaba la app entera. El salto se hace a mano.
   */
  protected saltarAlContenido(e: Event, contenido: HTMLElement): void {
    e.preventDefault();
    contenido.focus();
  }
}
