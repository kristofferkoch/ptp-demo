import { test, expect } from '@playwright/test'

test.describe('PTP Guide visual snapshots', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    // Wait for network + web fonts (incl. KaTeX) so text rendering is deterministic
    await page.waitForLoadState('networkidle')
    await page.evaluate(() => document.fonts.ready)
  })

  test('overview section', async ({ page }) => {
    await page.locator('#overview').scrollIntoViewIfNeeded()
    await page.waitForTimeout(600)
    await expect(page.locator('#overview')).toHaveScreenshot('overview.png')
  })

  test('network hierarchy section', async ({ page }) => {
    await page.locator('#hierarchy').scrollIntoViewIfNeeded()
    await page.waitForTimeout(600)
    await expect(page.locator('#hierarchy')).toHaveScreenshot('hierarchy.png')
  })

  test('message exchange section — initial state', async ({ page }) => {
    await page.locator('#message-exchange').scrollIntoViewIfNeeded()
    // The diagram auto-plays on mount; Reset pins it to a deterministic frame 0.
    await page.locator('#message-exchange').getByRole('button', { name: 'Reset' }).click()
    await page.waitForTimeout(300)
    await expect(page.locator('#message-exchange')).toHaveScreenshot('message-exchange-initial.png')
  })

  test('message exchange section — after animation', async ({ page }) => {
    await page.locator('#message-exchange').scrollIntoViewIfNeeded()
    // Wait for sequence diagram to finish animating (12 frames at ~1.2fps ≈ 10s)
    await page.waitForTimeout(11_000)
    await expect(page.locator('#message-exchange')).toHaveScreenshot('message-exchange-complete.png')
  })

  test('time math section', async ({ page }) => {
    await page.locator('#time-math').scrollIntoViewIfNeeded()
    await page.waitForTimeout(400)
    await expect(page.locator('#time-math')).toHaveScreenshot('time-math.png')
  })

  test('time math calculator — worked example', async ({ page }) => {
    await page.locator('#time-math').scrollIntoViewIfNeeded()
    // Fill in the worked example values
    const inputs = page.locator('#time-math input[type="number"]')
    await inputs.nth(0).fill('0')
    await inputs.nth(1).fill('150')
    await inputs.nth(2).fill('200')
    await inputs.nth(3).fill('250')
    await page.waitForTimeout(300)
    await expect(page.locator('#time-math')).toHaveScreenshot('time-math-worked-example.png')
  })

  test('clock adjustment section', async ({ page }) => {
    await page.locator('#clock-adjustment').scrollIntoViewIfNeeded()
    await page.waitForTimeout(800)
    await expect(page.locator('#clock-adjustment')).toHaveScreenshot('clock-adjustment.png')
  })

  test('servo loop section', async ({ page }) => {
    await page.locator('#servo-loop').scrollIntoViewIfNeeded()
    await page.waitForTimeout(800)
    await expect(page.locator('#servo-loop')).toHaveScreenshot('servo-loop.png')
  })

  test('playground section — default config', async ({ page }) => {
    await page.locator('#playground').scrollIntoViewIfNeeded()
    await page.waitForTimeout(600)
    await expect(page.locator('#playground')).toHaveScreenshot('playground-default.png')
  })
})

test.describe('Navigation', () => {
  test('sticky nav is visible on wide viewport', async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    const nav = page.locator('nav[aria-label="Page sections"]')
    await expect(nav).toBeVisible()
  })

  test('clicking nav item scrolls to section', async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    await page.click('a[href="#time-math"]')
    await page.waitForTimeout(800)
    const section = page.locator('#time-math')
    await expect(section).toBeInViewport()
  })
})
