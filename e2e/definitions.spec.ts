import { expect, test, type Page } from '@playwright/test'

async function onboard(page: Page, skills: string[]) {
  await page.goto('./')
  await page.getByLabel('What should we call you?').fill('Rory')
  await page.getByRole('button', { name: 'Next' }).click()
  if (skills.length) {
    for (const s of skills) await page.getByRole('button', { name: s, exact: true }).click()
    await page.getByRole('button', { name: /Start with/ }).click()
  } else {
    await page.getByRole('button', { name: 'Skip for now' }).click()
  }
  await expect(page.getByRole('heading', { name: 'Rory' })).toBeVisible()
}

async function dismissCelebrations(page: Page) {
  const moment = page.getByRole('alertdialog')
  for (let i = 0; i < 4; i++) {
    if (!(await moment.isVisible().catch(() => false))) {
      // Give a queued celebration a moment to appear before deciding we're done.
      await page.waitForTimeout(300)
      if (!(await moment.isVisible().catch(() => false))) return
    }
    await moment.getByRole('button', { name: 'Continue' }).click()
  }
}

async function openQuickLog(page: Page) {
  await page
    .getByRole('button', { name: /Log activity/ })
    .first()
    .click()
  const dialog = page.getByRole('dialog', { name: 'Log activity' })
  await expect(dialog).toBeVisible()
  return dialog
}

test('log a gym session from the definition-driven form', async ({ page }) => {
  await onboard(page, ['Gym'])

  let dialog = await openQuickLog(page)
  // A first session starts on the first day of the split.
  await expect(dialog.getByRole('radio', { name: 'Push' })).toHaveAttribute('aria-checked', 'true')
  await dialog.getByRole('button', { name: 'Bench press' }).click()
  await dialog.getByLabel('Bench press set 1 kg').fill('60')
  await dialog.getByRole('button', { name: 'Add set' }).click()
  await expect(dialog.getByLabel('Bench press set 2 kg')).toHaveValue('60')
  await dialog.getByRole('button', { name: /^Log \+\d+ XP$/ }).click()
  await expect(page.getByText(/\+\d+ XP · Gym/)).toBeVisible()
  await dismissCelebrations(page)

  // The next log moves on to the next day of the split.
  dialog = await openQuickLog(page)
  await expect(dialog.getByRole('radio', { name: 'Pull' })).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Escape')

  await page.goto('./#/skills')
  await page.getByText('Gym', { exact: true }).first().click()
  await expect(page.getByRole('heading', { name: 'Records' })).toBeVisible()
  await expect(page.getByRole('rowheader', { name: 'Bench press' })).toBeVisible()
  await expect(page.getByText('Push · 1 exercise · 2 sets')).toBeVisible()
})

test('create an avoid habit and tick it with one tap', async ({ page }) => {
  await onboard(page, [])
  await page.goto('./#/habits')
  await page.getByRole('button', { name: 'New habit' }).first().click()
  const sheet = page.getByRole('dialog', { name: 'New habit' })
  await sheet.getByRole('radio', { name: 'Something to avoid' }).click()
  await sheet.getByLabel('Habit', { exact: true }).fill('No phone before 08:00')
  await sheet.getByRole('radio', { name: 'Before' }).click()
  await sheet.getByRole('button', { name: 'Add habit' }).click()
  await expect(sheet).toHaveCount(0)

  await page.getByRole('checkbox', { name: 'No phone before 08:00: held today' }).click()
  await expect(page.getByText('+10 XP · No phone before 08:00')).toBeVisible()
  await expect(page.getByText(/1 of 1 done today/)).toBeVisible()
  await expect(
    page.getByRole('checkbox', { name: 'No phone before 08:00: held today' }),
  ).toHaveAttribute('aria-checked', 'true')
})
