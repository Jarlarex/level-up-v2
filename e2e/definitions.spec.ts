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

/** One card per log now: dismiss it if a big one opened, and wait for it to go. */
async function dismissCelebrations(page: Page) {
  const moment = page.getByRole('alertdialog')
  // The card opens once the log has been priced; give it a moment rather than a fixed pause.
  await moment.waitFor({ timeout: 2000 }).catch(() => {})
  if (await moment.isVisible().catch(() => false)) {
    await moment.getByRole('button', { name: 'Continue' }).click()
  }
  await expect(moment).toHaveCount(0)
}

async function openRecords(page: Page) {
  const tab = page.getByRole('tab', { name: 'Records' })
  if (await tab.count()) await tab.click()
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

test('log a gym session in two taps, then note a top set', async ({ page }) => {
  await onboard(page, ['Gym'])

  // The quick path: the day and a duration are already filled in.
  let dialog = await openQuickLog(page)
  await expect(dialog.getByRole('radio', { name: 'Push' })).toHaveAttribute('aria-checked', 'true')
  // Upper and Lower days sit beside Push, Pull and Legs.
  for (const name of ['Upper', 'Lower'])
    await expect(dialog.getByRole('radio', { name, exact: true })).toBeVisible()
  await expect(dialog.getByLabel('Duration (min)')).toHaveValue('60')
  await dialog.getByRole('button', { name: /^Log \+\d+ XP$/ }).click()
  await expect(page.getByText(/\+\d+ XP/).first()).toBeVisible()
  await dismissCelebrations(page)

  // The next log moves on to the next day of the split; this time with a top set.
  dialog = await openQuickLog(page)
  await expect(dialog.getByRole('radio', { name: 'Pull' })).toHaveAttribute('aria-checked', 'true')
  await dialog.getByText('Add detail').click()
  await dialog.getByRole('button', { name: 'Add exercise' }).click()
  await dialog.getByLabel('Find an exercise').fill('dead')
  await dialog.getByLabel('Find an exercise').press('Enter')
  const kg = dialog.getByRole('textbox', { name: 'Deadlift set 1 kg' })
  await expect(kg).toHaveValue('20')
  await dialog.getByRole('button', { name: 'Deadlift set 1 kg, more' }).click()
  await dialog.getByRole('button', { name: 'Deadlift set 1 kg, more' }).click()
  await expect(kg).toHaveValue('25')
  await dialog.getByRole('button', { name: /^Log \+\d+ XP$/ }).click()
  await dismissCelebrations(page)

  await page.goto('./#/skills')
  await page.getByText('Gym', { exact: true }).first().click()
  await page.getByRole('tab', { name: 'History' }).click()
  await expect(page.getByText('Pull · 1 h · Deadlift')).toBeVisible()
  await openRecords(page)
  await expect(page.getByRole('rowheader', { name: 'Deadlift' })).toBeVisible()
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

  // Once 08:00 has passed the screen asks "Held?" in a card instead of listing the row, so the
  // one tap is the card's button then and the row's tick before. Either way, one tap.
  const card = page.getByRole('region', { name: 'Habit check-in' })
  const tick = page.getByRole('checkbox', { name: 'No phone before 08:00: held today' })
  await expect(card.or(tick)).toBeVisible()
  if (await card.isVisible()) await card.getByRole('button', { name: 'Held' }).click()
  else await tick.click()
  await expect(page.getByText('+10 XP · No phone before 08:00')).toBeVisible()
  await expect(page.getByText(/1 of 1 done today/)).toBeVisible()
  await expect(
    page.getByRole('checkbox', { name: 'No phone before 08:00: held today' }),
  ).toHaveAttribute('aria-checked', 'true')
})
