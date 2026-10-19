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

/** A first log usually levels the character, which opens the full card; see it off before going on. */
async function dismissMoment(page: Page) {
  const moment = page.getByRole('alertdialog')
  // The card opens once the log has been priced; give it a moment rather than a fixed pause.
  await moment.waitFor({ timeout: 2000 }).catch(() => {})
  if (await moment.isVisible().catch(() => false)) {
    await moment.getByRole('button', { name: 'Continue' }).click()
  }
  await expect(moment).toHaveCount(0)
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
  // The card opens once the log has been priced; give it a moment rather than a fixed pause.
  await moment.waitFor({ timeout: 2000 }).catch(() => {})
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

test('long menus offer one-tap chips with the rest under More', async ({ page }) => {
  await onboard(page, ['Prayer'])
  await page
    .getByRole('button', { name: /Log activity/ })
    .first()
    .click()
  const dialog = page.getByRole('dialog', { name: 'Log activity' })
  const types = dialog.getByRole('radiogroup', { name: 'Type' })
  await expect(types.getByRole('radio')).toHaveCount(5)
  await types.getByRole('radio', { name: 'Rosary' }).click()
  await expect(types.getByRole('radio', { name: 'Rosary' })).toHaveAttribute('aria-checked', 'true')
  await dialog.getByRole('button', { name: 'More…' }).click()
  await dialog.getByLabel('All type options').selectOption('mass')
  // The choice from the full menu shows up as a chip, selected.
  await expect(types.getByRole('radio', { name: 'Mass' })).toHaveAttribute('aria-checked', 'true')
})

test('pinned skills lead the picker, and a long list gets a search box', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Just looking? Explore with demo data' }).click()
  await expect(page.getByRole('heading', { name: 'Robin' })).toBeVisible()
  await page.goto('./#/skills')
  await page.getByText('Cooking', { exact: true }).first().click()
  await page.getByRole('button', { name: 'Pin to the log' }).click()
  await expect(page.getByRole('button', { name: 'Pinned to the log' })).toBeVisible()

  await page.goto('./#/log')
  const dialog = page.getByRole('dialog', { name: 'Log activity' })
  await expect(
    dialog.getByRole('radiogroup', { name: 'Skill' }).getByRole('radio').first(),
  ).toContainText('Cooking')
  await dialog.getByLabel('Find a skill').fill('scrip')
  await dialog.getByLabel('Find a skill').press('Enter')
  await expect(dialog.getByRole('radio', { name: 'Scripture' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
})

test('something shared to the app opens a pre-filled log', async ({ page }) => {
  await onboard(page, ['Running', 'Guitar'])
  const text = encodeURIComponent('I ran 5.2 km in 28:14')
  await page.goto(`./?title=Morning%20Run&text=${text}&url=https%3A%2F%2Fstrava.app.link%2Fx#/`)
  const dialog = page.getByRole('dialog', { name: 'Log activity' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('radio', { name: 'Running' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  const duration = dialog.getByRole('group', { name: 'Duration' })
  await expect(duration.getByLabel('Minutes')).toHaveValue('28')
  await expect(duration.getByLabel('Seconds')).toHaveValue('14')
  await expect(dialog.getByLabel('Distance (km)')).toHaveValue('5.2')
  await expect(dialog.getByLabel('Note')).toHaveValue(/Morning Run · I ran 5\.2 km in 28:14/)
  // The address is tidied, so a reload doesn't log it twice.
  expect(new URL(page.url()).search).toBe('')
})

test('Settings is a tap away from the You tab', async ({ page }) => {
  await onboard(page, [])
  // The sidebar that lists Settings is desktop-only; a phone gets there through You.
  await page.getByRole('link', { name: 'You' }).click()
  await expect(page.getByRole('heading', { name: 'Sam' })).toBeVisible()
  const main = page.getByRole('main')
  await main.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await page.goBack()
  await main.getByRole('link', { name: /^Settings Theme/ }).click()
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
})

test('switching tabs opens the new screen at the top', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Just looking? Explore with demo data' }).click()
  await expect(page.getByRole('heading', { name: 'Robin' })).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, 600))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Skills' }).click()
  await expect(page.getByRole('heading', { name: 'Skills' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})

test('the Log button stays in reach while a long form scrolls', async ({ page }) => {
  await onboard(page, ['Reading'])
  await page
    .getByRole('button', { name: /Log activity/ })
    .first()
    .click()
  const dialog = page.getByRole('dialog', { name: 'Log activity' })
  // Reading's label already says what it counts, so no "(pages)" after it.
  await expect(dialog.getByLabel('Pages', { exact: true })).toBeVisible()
  const button = dialog.getByRole('button', { name: /^Log / })
  await expect(button).toBeInViewport()
  await dialog.getByText('More details').click()
  await expect(button).toBeInViewport()
})

test('a quest that counts minutes opens Quick Log with what is left', async ({ page }) => {
  await onboard(page, ['Guitar'])
  await page.goto('./#/quests')
  await page.getByRole('button', { name: 'New quest' }).click()
  const sheet = page.getByRole('dialog', { name: 'New quest' })
  await sheet.getByLabel('Quest', { exact: true }).fill('Practise for 20 minutes')
  await sheet.getByRole('radio', { name: 'Minutes' }).click()
  await sheet.getByLabel('Target').fill('20')
  await sheet.getByRole('button', { name: 'Add quest' }).click()

  await page.goto('./#/')
  await page.getByRole('button', { name: /Practise for 20 minutes/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Log activity' })
  await expect(dialog.getByRole('radio', { name: 'Guitar' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(dialog.getByLabel('Duration (min)')).toHaveValue('20')
})

test('switching skill-page tabs keeps the stuck tab bar in view', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Just looking? Explore with demo data' }).click()
  await expect(page.getByRole('heading', { name: 'Robin' })).toBeVisible()
  await page.goto('./#/skills')
  await page.getByText('Guitar', { exact: true }).first().click()
  await expect(page.getByRole('tab', { name: 'Overview' })).toBeVisible()
  // Scroll the tab bar to the top (as far as the page allows), then switch tabs: the page must
  // not jump back up, so the bar ends no lower than it started.
  const bar = page.getByRole('tablist')
  await bar.evaluate((el) => el.scrollIntoView())
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100)
  const barTopBefore = await bar.evaluate((el) => Math.round(el.getBoundingClientRect().top))
  await page.getByRole('tab', { name: 'History' }).click()
  await expect(page.getByRole('tab', { name: 'History' })).toHaveAttribute('aria-selected', 'true')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100)
  const barTopAfter = await bar.evaluate((el) => Math.round(el.getBoundingClientRect().top))
  expect(barTopAfter).toBeLessThanOrEqual(barTopBefore + 8)
})

test('a quest that counts an amount opens Quick Log with what is left', async ({ page }) => {
  await onboard(page, ['Running'])
  await page.goto('./#/quests')
  await page.getByRole('button', { name: 'New quest' }).click()
  const sheet = page.getByRole('dialog', { name: 'New quest' })
  await sheet.getByRole('radio', { name: 'Weekly' }).click()
  await sheet.getByLabel('Quest', { exact: true }).fill('Run 10 km')
  await sheet.getByRole('radio', { name: 'Amount' }).click()
  await sheet.getByLabel('Target').fill('10')
  await sheet.getByRole('button', { name: 'Add quest' }).click()

  await page.goto('./#/')
  await page.getByRole('button', { name: /Run 10 km/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Log activity' })
  await expect(dialog.getByRole('radio', { name: 'Running' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(dialog.getByLabel('Distance (km)')).toHaveValue('10')
})

test('a habit being asked about shows once, in the check-in card', async ({ page }) => {
  await onboard(page, [])
  // Make the check-in due right now: the day ends at midnight and the habit's time was two
  // minutes ago (the only blind spot is the two minutes after midnight).
  await page.goto('./#/settings')
  await page.getByLabel('Day ends at').selectOption('00:00')
  const twoMinutesAgo = await page.evaluate(() => {
    const d = new Date(Date.now() - 2 * 60_000)
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  })
  await page.goto('./#/habits')
  await page.getByRole('button', { name: 'New habit' }).first().click()
  const editor = page.getByRole('dialog', { name: 'New habit' })
  await editor.getByLabel('Habit', { exact: true }).fill('Stretch')
  await editor.getByRole('radio', { name: 'Before' }).click()
  await editor.getByLabel('Before').fill(twoMinutesAgo)
  await editor.getByRole('button', { name: 'Add habit' }).click()

  const card = page.getByRole('region', { name: 'Habit check-in' })
  await expect(card).toContainText('Stretch')
  // The card is the one place the habit appears until it's answered.
  await expect(page.getByRole('button', { name: /^Stretch/ })).toHaveCount(0)
  await card.getByRole('button', { name: 'Not today' }).click()
  await expect(card).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Stretch/ })).toHaveCount(1)
})

test('genre is a tag field: pick two, add your own, and the book remembers them', async ({
  page,
}) => {
  await onboard(page, ['Reading'])
  await page
    .getByRole('button', { name: /Log activity/ })
    .first()
    .click()
  const dialog = page.getByRole('dialog', { name: 'Log activity' })
  await dialog.getByLabel('Pages', { exact: true }).fill('20')
  await dialog.getByLabel('Book').fill('Hunters of the Dusk')
  await dialog.getByText('More details').click()
  await dialog.getByLabel('Author').fill('Darren Shan')
  const genre = dialog.getByRole('group', { name: 'Genre' })
  await genre.getByRole('checkbox', { name: 'Fiction', exact: true }).click()
  await genre.getByRole('button', { name: 'Add a genre' }).click()
  await dialog.getByLabel('New genre').fill('Horror')
  await dialog.getByLabel('New genre').press('Enter')
  await expect(genre.getByRole('checkbox', { name: 'Horror' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await dialog.getByRole('button', { name: /^Log \+/ }).click()
  await dismissMoment(page)

  // Next time, the title brings its tags with it, and the new tag is on the list for good.
  await page.goto('./#/log')
  const again = page.getByRole('dialog', { name: 'Log activity' })
  await expect(again.getByLabel('Book')).toHaveValue('Hunters of the Dusk')
  await again.getByText('More details').click()
  await expect(again.getByLabel('Author')).toHaveValue('Darren Shan')
  const tags = again.getByRole('group', { name: 'Genre' })
  await expect(tags.getByRole('checkbox', { name: 'Horror' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(tags.getByRole('checkbox', { name: 'Fiction', exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  // Untag, switch to a new title, then type the known one again: its tags come back.
  await tags.getByRole('checkbox', { name: 'Horror' }).click()
  await again.getByLabel('Book').fill('Dune')
  await expect(tags.getByRole('checkbox', { name: 'Horror' })).toHaveAttribute(
    'aria-checked',
    'false',
  )
  await again.getByLabel('Book').fill('Hunters of the Dusk')
  await expect(tags.getByRole('checkbox', { name: 'Horror' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
})

test('an old entry opens with its details ready to fill in', async ({ page }) => {
  await onboard(page, ['Reading'])
  await page
    .getByRole('button', { name: /Log activity/ })
    .first()
    .click()
  const dialog = page.getByRole('dialog', { name: 'Log activity' })
  await dialog.getByLabel('Pages', { exact: true }).fill('20')
  await dialog.getByLabel('Book').fill('Dune')
  await dialog.getByRole('button', { name: /^Log \+/ }).click()
  await dismissMoment(page)

  await page.goto('./#/skills')
  await page.getByRole('link', { name: /^Reading/ }).click()
  await page.getByRole('tab', { name: 'History' }).click()
  const rows = page.getByRole('tabpanel')
  await rows.getByRole('button').first().click()
  const editor = page.getByRole('dialog', { name: 'Edit entry' })
  // No tap on "More details": the author and genre are there as the edit opens.
  await editor.getByLabel('Author').fill('Frank Herbert')
  await editor
    .getByRole('group', { name: 'Genre' })
    .getByRole('checkbox', { name: 'Fiction', exact: true })
    .click()
  await editor.getByRole('button', { name: 'Save changes' }).click()
  await expect(editor).toHaveCount(0)
  await expect(rows.getByText('Frank Herbert')).toBeVisible()

  await rows.getByRole('button').first().click()
  await expect(editor.getByLabel('Author')).toHaveValue('Frank Herbert')
  await expect(editor.getByRole('checkbox', { name: 'Fiction', exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  )
})

test('a run is timed to the second, and its pace follows', async ({ page }) => {
  await onboard(page, ['Running'])
  await page
    .getByRole('button', { name: /Log activity/ })
    .first()
    .click()
  const dialog = page.getByRole('dialog', { name: 'Log activity' })
  const duration = dialog.getByRole('group', { name: 'Duration' })
  await duration.getByLabel('Minutes').fill('45')
  await duration.getByLabel('Seconds').fill('12')
  await dialog.getByLabel('Distance (km)').fill('10')
  await dialog.getByRole('button', { name: /^Log \+/ }).click()
  await dismissMoment(page)

  await page.goto('./#/skills')
  await page.getByRole('link', { name: /^Running/ }).click()
  await page.getByRole('tab', { name: 'History' }).click()
  const rows = page.getByRole('tabpanel')
  await expect(rows.getByText('45:12')).toBeVisible()
  await expect(rows.getByText('4:31 /km')).toBeVisible()

  // Opening it again shows the same seconds, not a rounded minute.
  await rows.getByRole('button').first().click()
  const editor = page.getByRole('dialog', { name: 'Edit entry' })
  await expect(editor.getByRole('group', { name: 'Duration' }).getByLabel('Seconds')).toHaveValue(
    '12',
  )
})
