import { expect, test } from '@playwright/test'

// The rest of the suite blocks service workers; this file is about them.
test.use({ serviceWorkers: 'allow' })

test('installs a service worker and keeps working offline', async ({ page, context }) => {
  await page.goto('./')
  await expect(page).toHaveURL(/#\/welcome/)
  // Wait until the worker has installed and activated. (waitForFunction would treat an async
  // predicate's promise as truthy, so poll an evaluation instead.)
  await expect
    .poll(() =>
      page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state),
    )
    .toBe('activated')
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)

  const manifest = await page.evaluate(async () => {
    const href = document.querySelector<HTMLLinkElement>('link[rel=manifest]')!.href
    return (await fetch(href)).json()
  })
  expect(manifest).toMatchObject({ name: 'Level Up', display: 'standalone' })
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('Real life is the game.')).toBeVisible()
  // A screen that loads on demand still opens offline: its chunk was precached.
  await page.getByLabel('What should we call you?').fill('Offline Olu')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await expect(page.getByRole('heading', { name: 'Offline Olu' })).toBeVisible()
  await page.goto('./#/how-xp-works')
  await expect(page.getByRole('heading', { name: 'How XP works' })).toBeVisible()
  await context.setOffline(false)
})
