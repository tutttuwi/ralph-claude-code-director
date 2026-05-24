import { test, expect } from '@playwright/test';

/**
 * Smoke test for Phase 1 acceptance criteria. Requires Docker + database
 * + runtime up; gated behind PLAYWRIGHT_BASE_URL so CI can opt-in.
 */
test('home page renders Ralph Director chrome', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Ralph Director' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Projects' })).toBeVisible();
});

test('projects index lists registered projects (or empty state)', async ({ page }) => {
  await page.goto('/projects');
  // Empty-state copy or table heading must appear.
  const copy = page.getByText(/まだプロジェクトがありません|Path/);
  await expect(copy.first()).toBeVisible();
});
