import { expect, test, type Page } from '@playwright/test'

// 21:00 is local time; pin the zone so the clock below means the same everywhere.
test.use({ timezoneId: 'UTC' })

/**
 * The folder picker is a native dialog Playwright can't drive, so it hands back a folder in the
 * page's private file system instead, which takes the same calls as one on disk.
 */
async function stubFolderPicker(page: Page) {
  await page.addInitScript(() => {
    ;(window as unknown as { showDirectoryPicker: () => Promise<unknown> }).showDirectoryPicker =
      async () =>
        (await navigator.storage.getDirectory()).getDirectoryHandle('backups', { create: true })
  })
}

async function backupFiles(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    const dir = await root.getDirectoryHandle('backups', { create: true })
    const names: string[] = []
    for await (const [name] of (
      dir as unknown as { entries(): AsyncIterable<[string, unknown]> }
    ).entries())
      names.push(name)
    return names.sort()
  })
}

async function onboard(page: Page) {
  await page.goto('./')
  await page.getByLabel('What should we call you?').fill('Ana')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Guitar' }).click()
  await page.getByRole('button', { name: /Start with 1 skill/ }).click()
  await expect(page.getByRole('heading', { name: 'Ana' })).toBeVisible()
}

test('the daily backup saves to the chosen folder now, and again at 21:00 after a change', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-03-10T20:50:00Z') })
  await stubFolderPicker(page)
  await onboard(page)

  await page.goto('./#/settings')
  await page.getByRole('button', { name: 'Choose folder…' }).click()
  await expect(page.getByText(/^Saving to/)).toBeVisible()
  await expect(page.getByText(/Last saved today at 20:5\d/)).toBeVisible()
  await expect
    .poll(() => backupFiles(page))
    .toEqual([expect.stringMatching(/^level-up-auto-2026-03-10-205\d\.json$/)])

  // Something new before 21:00; then 21:00 passes with the app open.
  await page
    .getByRole('button', { name: /Log activity/ })
    .first()
    .click()
  const dialog = page.getByRole('dialog', { name: 'Log activity' })
  await dialog.getByRole('radio', { name: '45 min' }).click()
  await dialog.getByRole('button', { name: /^Log \+\d+ XP$/ }).click()
  const moment = page.getByRole('alertdialog')
  await moment.getByRole('button', { name: 'Continue' }).click()

  await page.clock.fastForward('12:00')
  await expect(page.getByText('Daily backup saved to backups')).toBeVisible()
  await expect.poll(() => backupFiles(page)).toHaveLength(2)
  // Written once 21:00 had passed (the clock jumps a few minutes beyond it).
  expect((await backupFiles(page))[1]).toMatch(/^level-up-auto-2026-03-10-210\d\.json$/)
})
