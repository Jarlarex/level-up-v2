import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const SCREENS = [
  '/',
  '/skills',
  '/quests',
  '/habits',
  '/character',
  '/achievements',
  '/shop',
  '/insights',
  '/journal',
  '/review',
  '/tree',
  '/settings',
  '/how-xp-works',
]

for (const theme of ['dark', 'light'] as const) {
  test(`no serious accessibility issues in ${theme} mode`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await page.goto('./')
    await page.getByRole('button', { name: 'Just looking? Explore with demo data' }).click()
    await expect(page.getByRole('heading', { name: 'Robin' })).toBeVisible()
    if (theme === 'light') {
      await page.goto('./#/settings')
      await page
        .getByRole('radiogroup', { name: 'Theme' })
        .getByRole('radio', { name: 'Light' })
        .click()
    }

    const problems: string[] = []
    for (const screen of SCREENS) {
      await page.goto(`./#${screen}`)
      await page.waitForLoadState('networkidle')
      await expect(page.locator('main h1, main h2').first()).toBeVisible()
      const results = await new AxeBuilder({ page }).include('#root').analyze()
      for (const v of results.violations) {
        if (v.impact === 'serious' || v.impact === 'critical') {
          problems.push(`${screen}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target.join(' ')}`)
        }
      }
    }
    expect(problems).toEqual([])
  })
}
