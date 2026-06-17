import { test, expect } from '@playwright/test';

/**
 * E2E del flujo de autenticación. Abre un navegador real y se comporta como un
 * usuario: visita la app, ve la pantalla de login y puede navegar a registro.
 */
test.describe('Autenticación', () => {
  test('la landing muestra los CTA de acceso', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: /iniciar sesión/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /empezar gratis/i })).toBeVisible();
  });

  test('la página de login muestra el formulario', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/contraseña|password/i)).toBeVisible();
  });

  test('rechaza credenciales inválidas', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('noexiste@finvault.test');
    await page.getByLabel(/contraseña|password/i).fill('malísima');
    await page.getByRole('button', { name: /iniciar|entrar|login/i }).click();
    // Permanece en login (no entra al dashboard).
    await expect(page).toHaveURL(/\/login/);
  });
});
