import { routes } from './app.routes';

describe('routes', () => {
  it('el comodín manda a la raíz: es el fallback del que depende el deep-link en Pages', () => {
    const wildcard = routes.find((route) => route.path === '**');
    expect(wildcard).toBeTruthy();
    expect(wildcard?.redirectTo).toBe('');
  });

  it('every screen is lazy: opening one does not download the others', async () => {
    const pantallas = routes.filter((route) => route.redirectTo === undefined);
    expect(pantallas.map((route) => route.path)).toContain('');
    for (const { path, component, loadComponent } of pantallas) {
      expect(component, `/${path}`).toBeUndefined();
      expect(await loadComponent?.(), `/${path}`).toBeTruthy();
    }
  });
});
