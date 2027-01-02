import { expect, test, type Page } from '@playwright/test';

async function fillOnboarding(page: Page, name = 'Ana') {
  await page.goto('/');
  await expect(page.getByText(/Plan hasta el día 0/)).toBeVisible();
  await page.getByLabel('Cómo te llamamos').fill(name);
  await page.getByRole('button', { name: 'Continuar' }).click();
}

async function completeOnboarding(page: Page, name = 'Ana') {
  await page.clock.install({ time: new Date('2027-01-01T12:00:00') });
  await fillOnboarding(page, name);
  await page.getByRole('button', { name: 'Empezar el plan' }).click();
  await expect(page.getByRole('button', { name: /Acabo de fumar/ })).toBeVisible();
  await page.clock.setSystemTime(new Date('2027-01-07T12:00:00'));
  await page.reload();
  await page.getByRole('button', { name: /Empezar reducción/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Empezar reducción/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Acabo de fumar/ })).toBeVisible();
}

async function completeObserveOnboarding(page: Page, name = 'Ana') {
  await fillOnboarding(page, name);
  await page.getByRole('button', { name: 'Empezar el plan' }).click();
  await expect(page.getByRole('button', { name: /Acabo de fumar/ })).toBeVisible();
}

async function dismissRecentSmokeNudge(page: Page) {
  await expect(page.getByRole('heading', { name: '¿Qué estaba pasando?' })).toBeVisible();
  const nudge = page.getByRole('dialog', { name: /Oye, fumaste/ });
  const appeared = await nudge
    .waitFor({ state: 'visible', timeout: 1000 })
    .then(() => true)
    .catch(() => false);
  if (!appeared) return;
  await nudge.getByRole('button', { name: 'No' }).click();
  await expect(nudge).toBeHidden();
}

async function skipContext(page: Page) {
  await dismissRecentSmokeNudge(page);
  const dialog = page.getByRole('dialog', { name: '¿Qué estaba pasando?' });
  await expect(dialog.getByRole('heading', { name: '¿Qué estaba pasando?' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Saltar' }).click();
  await expect(dialog).toBeHidden();
}

async function logAllowedCigarette(page: Page) {
  await page.getByRole('button', { name: /Acabo de fumar/ }).first().click();
  await skipContext(page);
}

function todaySummary(page: Page) {
  return page.getByRole('region', { name: 'Resumen de hoy' });
}

test('onboarding does not offer a skip for observe', async ({ page }) => {
  await fillOnboarding(page);
  await expect(page.getByRole('checkbox', { name: /Ya conozco mi consumo/ })).toHaveCount(0);
  await expect(page.getByText(/7 días de observación/)).toBeVisible();
});

test('home shows pack card and calendar replaces planes', async ({ page }) => {
  await completeObserveOnboarding(page);
  await logAllowedCigarette(page);
  await expect(page.getByText('Calendario, hucha y reciente')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Caja actual' })).toContainText('19');
  await expect(page.getByRole('button', { name: 'Compré una caja' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Planes' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Calendario' }).click();
  await expect(page.getByRole('heading', { name: 'Calendario' })).toBeVisible();
  await page.getByRole('button', { name: 'Compré una caja' }).count();
});

test('buying a pack resets the remaining cigarettes', async ({ page }) => {
  await completeObserveOnboarding(page);
  await logAllowedCigarette(page);
  await page.getByRole('button', { name: 'Compré una caja' }).click();
  await expect(page.getByRole('region', { name: 'Caja actual' })).toContainText('20');
  await expect(page.getByRole('region', { name: 'Caja actual' })).toContainText('En cajas');
  await expect(page.getByRole('region', { name: 'Caja actual' })).toContainText('$5.50');
  await expect(page.getByRole('region', { name: 'Caja actual' })).toContainText('Fumado');
});

test('buying a pack appears in the cigarette log with the time', async ({ page }) => {
  await completeObserveOnboarding(page);
  await page.getByRole('button', { name: 'Compré una caja' }).click();
  await todaySummary(page).getByRole('button', { name: 'Ver todos los registros' }).click();
  await expect(page.getByRole('heading', { name: 'Registros' })).toBeVisible();
  await expect(page.getByText('Compré una caja')).toBeVisible();
  await expect(page.locator('ol li').first()).toContainText(/\d{2}:\d{2}/);
  await expect(page.locator('ol li').first()).toContainText('$5.50');
  await expect(page.getByText('En cajas $5.50')).toBeVisible();
  await expect(page.getByText(/Fumado \$/)).toBeVisible();
});

test('pack gear modal updates smoked and remaining counts', async ({ page }) => {
  await completeObserveOnboarding(page);
  await page.getByRole('button', { name: 'Ajustar la caja' }).click();
  const dialog = page.getByRole('dialog', { name: 'Ajustar la caja' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Ya fumados').fill('7');
  await dialog.getByLabel('Quedan').fill('13');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(dialog).toBeHidden();
  const pack = page.getByRole('region', { name: 'Caja actual' });
  await expect(pack).toContainText('13');
  await expect(pack).toContainText('7 fumados de 20');
  await logAllowedCigarette(page);
  await expect(pack).toContainText('12');
  await expect(pack).toContainText('8 fumados de 20');
});

test('observe home does not show craving plans', async ({ page }) => {
  await completeObserveOnboarding(page);
  await expect(page.getByRole('button', { name: /Acabo de fumar/ })).toBeVisible();
  await expect(page.getByText('Si llega la gana')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tengo ganas: respirar' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Ya tengo mi basal|Empezar reducción/ })).toHaveCount(0);
});

test('onboarding reaches home with today\'s quota', async ({ page }) => {
  await completeOnboarding(page);
  await expect(page.getByText(/Último cigarro|Todavía no hay un cigarro registrado/)).toBeVisible();
  await expect(todaySummary(page)).toBeVisible();
  await expect(todaySummary(page)).toContainText(/0\s*\/\s*\d+/);
});

test('logging one cigarette updates the count to 1', async ({ page }) => {
  await completeOnboarding(page);
  await logAllowedCigarette(page);
  await expect(todaySummary(page)).toContainText(/1\s*\/\s*\d+/);
});

test('opening the log modal does not count until save', async ({ page }) => {
  await completeOnboarding(page);
  await page.getByRole('button', { name: /Acabo de fumar/ }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: '¿Qué estaba pasando?' })).toBeVisible();
  await expect(todaySummary(page)).toContainText(/0\s*\/\s*\d+/);
  await dialog.getByRole('button', { name: 'Cerrar' }).click();
  await expect(dialog).toBeHidden();
  await expect(todaySummary(page)).toContainText(/0\s*\/\s*\d+/);
  await page.getByRole('button', { name: /Acabo de fumar/ }).first().click();
  await skipContext(page);
  await expect(todaySummary(page)).toContainText(/1\s*\/\s*\d+/);
});

test('selecting a reason does not save until Guardar selección', async ({ page }) => {
  await completeObserveOnboarding(page);
  await page.getByRole('button', { name: /Acabo de fumar/ }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: '¿Qué estaba pasando?' })).toBeVisible();
  await dialog.getByRole('region', { name: 'Razones frecuentes' }).getByRole('button').first().click();
  await expect(dialog).toBeVisible();
  await expect(todaySummary(page)).toContainText(/0 registrados/);
  await expect(dialog.getByRole('button', { name: 'Guardar selección' })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Guardar selección' }).click();
  await expect(dialog).toBeHidden();
  await expect(todaySummary(page)).toContainText(/1 registrados/);
});

test('7am shows morning context options', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-01T07:00:00') });
  await completeObserveOnboarding(page);
  await page.getByRole('button', { name: /Acabo de fumar/ }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: '¿Qué estaba pasando?' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Nada más despertar, sin agua y sin lavarme los dientes' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Con el primer café' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Al desayunar' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Saltar' })).toBeVisible();
  await expect(todaySummary(page)).toContainText(/Hoy/);
  await expect(todaySummary(page)).toContainText(/0 registrados/);
  await skipContext(page);
  await expect(todaySummary(page)).toContainText(/1 registrados/);
});

test('recent cigarette nudge No returns to the log modal before saving', async ({ page }) => {
  await completeObserveOnboarding(page);
  await logAllowedCigarette(page);
  await page.getByRole('button', { name: /Acabo de fumar/ }).first().click();
  const nudge = page.getByRole('dialog', { name: /Oye, fumaste/ });
  await expect(nudge).toBeVisible();
  await expect(nudge.getByText(/respirar y esperar un poco/)).toBeVisible();
  await expect(todaySummary(page)).toContainText(/1 registrados/);
  await nudge.getByRole('button', { name: 'No' }).click();
  await expect(nudge).toBeHidden();
  const dialog = page.getByRole('dialog', { name: '¿Qué estaba pasando?' });
  await expect(dialog).toBeVisible();
  await expect(todaySummary(page)).toContainText(/1 registrados/);
  await dialog.getByRole('button', { name: 'Saltar' }).click();
  await expect(dialog).toBeHidden();
  await expect(todaySummary(page)).toContainText(/2 registrados/);
});

test('recent cigarette nudge Sí opens breathing without saving', async ({ page }) => {
  await completeObserveOnboarding(page);
  await logAllowedCigarette(page);
  await page.getByRole('button', { name: /Acabo de fumar/ }).first().click();
  const nudge = page.getByRole('dialog', { name: /Oye, fumaste/ });
  await expect(nudge).toBeVisible();
  await nudge.getByRole('button', { name: 'Sí' }).click();
  await expect(nudge).toBeHidden();
  await expect(page.getByText(/4 ciclos · unos 4 minutos/)).toBeVisible();
  await expect(page.getByRole('dialog', { name: '¿Qué estaba pasando?' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Salir sin contar' }).click();
  await expect(todaySummary(page)).toContainText(/1 registrados/);
});

test('second immediate tap shows the wait state', async ({ page }) => {
  await completeOnboarding(page);
  await logAllowedCigarette(page);
  await page.getByRole('button', { name: 'Acabo de fumar' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Todavía no toca' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Fumé igual, registrarlo' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Esperar con respiración 4-4-4-4' })).toBeVisible();
});

test('reload persists the cigarette count', async ({ page }) => {
  await completeOnboarding(page);
  await logAllowedCigarette(page);
  await expect(todaySummary(page)).toContainText(/1\s*\/\s*\d+/);
  await page.reload();
  await expect(page.getByRole('button', { name: /Esperar con respiración|Tengo ganas: respirar/ })).toBeVisible();
  await expect(todaySummary(page)).toContainText(/1\s*\/\s*\d+/);
  await expect(page.getByText('Plan hasta el día 0')).toHaveCount(0);
});

test('home shows only the last five cigarettes', async ({ page }) => {
  await completeObserveOnboarding(page);
  for (let i = 0; i < 6; i += 1) {
    await logAllowedCigarette(page);
  }
  await expect(todaySummary(page)).toContainText(/6 registrados/);
  await expect(todaySummary(page).locator('li')).toHaveCount(5);
  await todaySummary(page).getByRole('button', { name: 'Ver todos los registros' }).click();
  await expect(page.getByRole('heading', { name: 'Registros' })).toBeVisible();
  await expect(page.getByText('6 cigarrillos')).toBeVisible();
  await expect(page.locator('ol li')).toHaveCount(6);
});

test('detail can delete a mistaken cigarette', async ({ page }) => {
  await completeObserveOnboarding(page);
  await logAllowedCigarette(page);
  await todaySummary(page).getByRole('button', { name: 'Ver todos los registros' }).click();
  await page.getByRole('button', { name: /Eliminar registro/ }).click();
  await page.getByRole('button', { name: 'Eliminar', exact: true }).click();
  await expect(page.getByText('0 cigarrillos')).toBeVisible();
  await expect(page.getByText('Todavía no hay cigarrillos registrados.')).toBeVisible();
});

test('today card opens the full cigarette log', async ({ page }) => {
  await completeObserveOnboarding(page);
  await logAllowedCigarette(page);
  await todaySummary(page).getByRole('button', { name: 'Ver todos los registros' }).click();
  await expect(page.getByRole('heading', { name: 'Registros' })).toBeVisible();
  await expect(page.getByText('1 cigarrillo')).toBeVisible();
  await expect(page.getByText('Sin contexto')).toBeVisible();
  await page.getByRole('button', { name: 'Inicio' }).first().click();
  await expect(page.getByRole('heading', { name: 'Observar' })).toBeVisible();
});

test('system back closes the log detail instead of leaving the app', async ({ page }) => {
  await completeObserveOnboarding(page);
  await todaySummary(page).getByRole('button', { name: 'Ver todos los registros' }).click();
  await expect(page.getByRole('heading', { name: 'Registros' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Observar' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Acabo de fumar/ })).toBeVisible();
});

test('system back closes the smoke log sheet', async ({ page }) => {
  await completeObserveOnboarding(page);
  await page.getByRole('button', { name: /Acabo de fumar/ }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Observar' })).toBeVisible();
});

test('reset data restarts the observation day counter', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-01T12:00:00') });
  await completeObserveOnboarding(page);
  await expect(page.getByText('Día 1 de 7', { exact: true })).toBeVisible();
  await page.clock.setSystemTime(new Date('2027-01-02T12:00:00'));
  await page.reload();
  await expect(page.getByText('Día 2 de 7', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await page.getByRole('button', { name: 'Reiniciar datos' }).click();
  await page.getByRole('button', { name: 'Sí, reiniciar' }).click();
  await expect(page.getByText(/Plan hasta el día 0/)).toBeVisible();
  await page.getByLabel('Cómo te llamamos').fill('Ana');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Empezar el plan' }).click();
  await expect(page.getByText('Día 1 de 7', { exact: true })).toBeVisible();
  await expect(page.getByText('Día 2 de 7', { exact: true })).toHaveCount(0);
});

test('reset data returns to onboarding', async ({ page }) => {
  await completeObserveOnboarding(page);
  await logAllowedCigarette(page);
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await page.getByRole('button', { name: 'Reiniciar datos' }).click();
  await expect(page.getByRole('heading', { name: '¿Reiniciar todos los datos?' })).toBeVisible();
  await page.getByRole('button', { name: 'Sí, reiniciar' }).click();
  await expect(page.getByText(/Plan hasta el día 0/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Acabo de fumar/ })).toHaveCount(0);
});

test('breathing screen can open and exit without counting', async ({ page }) => {
  await completeOnboarding(page);
  await page.getByRole('button', { name: /Tengo ganas: respirar/ }).click();
  await expect(page.getByText(/4 ciclos · unos 4 minutos/)).toBeVisible();
  await page.getByRole('button', { name: 'Salir sin contar' }).click();
  await expect(page.getByRole('button', { name: 'Acabo de fumar' })).toBeVisible();
});
