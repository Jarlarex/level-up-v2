import { expect, test, type Page } from '@playwright/test'

async function onboard(page: Page, name = 'Ana') {
  await page.goto('./')
  await expect(page).toHaveURL(/#\/welcome/)
  await page.getByLabel('What should we call you?').fill(name)
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Guitar' }).click()
  await page.getByRole('button', { name: /Start with 1 skill/ }).click()
  await expect(page.getByRole('heading', { name })).toBeVisible()
}

async function openQuickLog(page: Page) {
  // Phone: the bar button; desktop: the sidebar button. Both are labelled for the action.
  await page
    .getByRole('button', { name: /Log activity/ })
    .first()
    .click()
  await expect(page.getByRole('dialog', { name: 'Log activity' })).toBeVisible()
}

test('onboard, log, level up, and see it everywhere', async ({ page }) => {
  // The production build carries a Content-Security-Policy; this journey must not trip it.
  const cspErrors: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error' && /content security policy/i.test(m.text())) cspErrors.push(m.text())
  })
  await onboard(page)

  await openQuickLog(page)
  const dialog = page.getByRole('dialog', { name: 'Log activity' })
  await dialog.getByRole('radio', { name: '45 min' }).click()
  await expect(dialog.getByText('Reaches level 2')).toBeVisible()
  await dialog.getByRole('button', { name: 'Log +99 XP' }).click()

  // One card for everything the log earned, one dismiss.
  const moment = page.getByRole('alertdialog')
  await expect(moment).toContainText('+99 XP')
  await expect(moment).toContainText('Guitar reached level 2')
  await expect(moment).toContainText('Your character reached level 2')
  await moment.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('alertdialog')).toHaveCount(0)

  await page.goto('./#/skills')
  await expect(page.getByRole('img', { name: 'Guitar, level 2' })).toBeVisible()
  await page.goto('./#/journal')
  await expect(page.getByText(/45 min on Guitar · 99 XP/)).toBeVisible()
  expect(cspErrors).toEqual([])
})

test('a bookmark to the welcome page goes to Today once set up, adding nothing', async ({
  page,
}) => {
  await onboard(page)
  await page.goto('./#/welcome')
  await expect(page.getByRole('heading', { name: 'Ana' })).toBeVisible()
  await expect(page).not.toHaveURL(/#\/welcome/)
  await page.goto('./#/skills')
  await expect(page.getByRole('img', { name: /^Guitar, level/ })).toHaveCount(1)
})

test('a quest completes itself when logging meets its target', async ({ page }) => {
  await onboard(page)
  await page.goto('./#/quests')
  await page.getByRole('button', { name: 'New quest' }).click()
  const sheet = page.getByRole('dialog', { name: 'New quest' })
  await sheet.getByLabel('Quest', { exact: true }).fill('Practise for 20 minutes')
  await sheet.getByRole('radio', { name: 'Minutes' }).click()
  await sheet.getByLabel('Target').fill('20')
  await sheet.getByRole('button', { name: 'Add quest' }).click()
  await expect(page.getByText('Practise for 20 minutes')).toBeVisible()

  await openQuickLog(page)
  const dialog = page.getByRole('dialog', { name: 'Log activity' })
  await dialog.getByLabel('Duration (min)').fill('20')
  await dialog.getByRole('button', { name: /^Log \+/ }).click()
  await expect(page.getByText('Quest complete: Practise for 20 minutes')).toBeVisible()
})

test('demo mode is separate from real data', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Just looking? Explore with demo data' }).click()
  await expect(page.getByText('You’re exploring demo data')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Robin' })).toBeVisible()
  await page.getByRole('button', { name: 'Leave demo' }).click()
  await expect(page).toHaveURL(/#\/welcome/)
})

test('backup round trip restores a wiped profile', async ({ page }) => {
  await onboard(page, 'Kit')
  await openQuickLog(page)
  await page
    .getByRole('dialog', { name: 'Log activity' })
    .getByRole('button', { name: /^Log \+/ })
    .click()
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Continue' })
    .click()
    .catch(() => {})

  await page.goto('./#/settings')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup' }).click()
  const file = await (await download).path()

  await page.getByRole('button', { name: 'Delete…' }).click()
  const wipe = page.getByRole('dialog', { name: 'Delete everything?' })
  await wipe.getByRole('textbox').fill('delete')
  await wipe.getByRole('button', { name: 'Delete everything' }).click()
  await expect(page).toHaveURL(/#\/welcome/)

  // Restore through the settings screen of a fresh profile.
  await page.getByLabel('What should we call you?').fill('Temp')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Skip for now' }).click()
  // Let onboarding finish its own redirect before navigating away.
  await expect(page.getByRole('heading', { name: 'Temp' })).toBeVisible()
  await page.goto('./#/settings')
  await page.locator('input[type=file]').setInputFiles(file)
  const sheet = page.getByRole('dialog', { name: 'Import backup' })
  await expect(sheet).toContainText('Kit’s backup')
  await sheet.getByRole('button', { name: 'Replace everything' }).click()
  await sheet.getByRole('button', { name: 'Yes, replace everything on this device' }).click()
  await page.goto('./#/')
  await expect(page.getByRole('heading', { name: 'Kit' })).toBeVisible()
})
