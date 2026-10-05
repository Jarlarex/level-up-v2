import { expect, test, type Page } from '@playwright/test'

async function onboard(page: Page, skills: string[]) {
  await page.goto('./')
  await page.getByLabel('What should we call you?').fill('Sam')
  await page.getByRole('button', { name: 'Next' }).click()
  if (skills.length) {
    for (const s of skills) await page.getByRole('button', { name: s, exact: true }).click()
    await page.getByRole('button', { name: /Start with/ }).click()
  } else {
    await page.getByRole('button', { name: 'Skip for now' }).click()
  }
  await expect(page.getByRole('heading', { name: 'Sam' })).toBeVisible()
}

test('deleting an entry offers Undo instead of asking first', async ({ page }) => {
  await onboard(page, ['Guitar'])
  await page
    .getByRole('button', { name: /Log activity/ })
    .first()
    .click()
  await page
    .getByRole('dialog', { name: 'Log activity' })
    .getByRole('button', { name: /^Log \+/ })
    .click()
  // A first log usually levels the character too, which opens the full card.
  const moment = page.getByRole('alertdialog')
  await page.waitForTimeout(300)
  if (await moment.isVisible().catch(() => false)) {
    await moment.getByRole('button', { name: 'Continue' }).click()
  }
  await expect(moment).toHaveCount(0)

  await page.goto('./#/skills')
  await page.getByText('Guitar', { exact: true }).first().click()
  await page.getByRole('tab', { name: 'History' }).click()
  await page.getByRole('tabpanel').getByRole('button').first().click()
  await page
    .getByRole('dialog', { name: 'Edit entry' })
    .getByRole('button', { name: 'Delete' })
    .click()

  await expect(page.getByText('Entry deleted')).toBeVisible()
  await expect(page.getByText('Nothing logged yet.')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Restored')).toBeVisible()
  await expect(page.getByRole('tabpanel').getByText('30 min')).toBeVisible()
})

test('a missed habit day can be ticked from the habit sheet', async ({ page }) => {
  await onboard(page, [])
  await page.goto('./#/habits')
  await page.getByRole('button', { name: 'New habit' }).first().click()
  const editor = page.getByRole('dialog', { name: 'New habit' })
  await editor.getByLabel('Habit', { exact: true }).fill('Stretch')
  await editor.getByRole('button', { name: 'Add habit' }).click()

  await page.getByRole('button', { name: /^Stretch/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Stretch' })
  const days = sheet.getByRole('group', { name: 'Last 7 days' }).getByRole('checkbox')
  await expect(days).toHaveCount(7)
  // Yesterday is the sixth of seven, today last.
  await days.nth(5).click()
  await expect(days.nth(5)).toHaveAttribute('aria-checked', 'true')
  await days.nth(6).click()
  await expect(days.nth(6)).toHaveAttribute('aria-checked', 'true')
  await expect(sheet.getByText('2 days').first()).toBeVisible()
})

test('the Log shortcut opens Quick Log over Today', async ({ page }) => {
  await onboard(page, ['Guitar'])
  await page.goto('./#/log')
  await expect(page.getByRole('dialog', { name: 'Log activity' })).toBeVisible()
  await expect(page).toHaveURL(/#\/$/)
})
