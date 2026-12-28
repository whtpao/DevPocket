import { pathToFileURL } from 'node:url'
import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function checkAccessibility(page: Page) {
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => null))),
  )
  const report = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  const issues = report.violations.map((v) => ({
    id: v.id,
    target: v.nodes.slice(0, 8).map((n) => n.target),
    detail: v.nodes[0].failureSummary,
  }))
  expect.soft(issues, page.url()).toEqual([])
}

test('checks contrast, semantic structure and accessible names', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/crontab/')
  await page.getByRole('button', { name: '计算时间' }).waitFor()
  await checkAccessibility(page)
  await page.getByRole('button', { name: '开源许可与版权声明' }).click()
  await page.locator('summary').first().click()
  await checkAccessibility(page)
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: '时间戳转换' }).click()
  await checkAccessibility(page)
  await page.getByRole('button', { name: '批量转换' }).click()
  await page.getByRole('button', { name: '载入示例' }).click()
  await checkAccessibility(page)
  await page.getByRole('link', { name: 'JSON 工具' }).click()
  await page.getByRole('button', { name: '载入示例' }).click()
  await checkAccessibility(page)
  await page.getByRole('button', { name: '切换深色模式' }).click()
  await checkAccessibility(page)
  await page.getByRole('button', { name: '开源许可与版权声明' }).click()
  await page.getByRole('button', { name: '构建工具' }).click()
  await checkAccessibility(page)
})

test('portable document runs from file without loading external assets', async ({ page }) => {
  const requests: string[] = []
  const errors: string[] = []
  page.on('request', (r) => {
    if (!r.url().startsWith('file:')) requests.push(r.url())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL('offline/DevPocket.html').href)
  await expect(page.locator('.run-time')).toHaveCount(7)
  await page.getByRole('link', { name: 'JSON 工具' }).click()
  await page.getByRole('button', { name: '载入示例' }).click()
  await expect(page.getByText('JSON 校验通过')).toBeVisible()
  await page.getByRole('link', { name: '时间戳转换' }).click()
  await expect(page.getByTestId('clock')).toBeVisible()
  await page.goBack()
  await expect(page.getByText('JSON 校验通过')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: '复制结果' })).toBeDisabled()
  expect(errors).toEqual([])
  expect(requests).toEqual([])
})

test('single conversions occupy two full-width rows with timestamp input first', async ({ page }) => {
  await page.goto('/timestamp/')
  const rows = page.locator('.converter')
  await expect(rows).toHaveCount(2)
  await expect(rows.first().getByRole('textbox', { name: '时间戳' })).toBeVisible()
  await expect(rows.last().getByRole('textbox', { name: '日期时间' })).toBeVisible()
  const [top, bottom] = await rows.evaluateAll((cards) =>
    cards.map((card) => card.getBoundingClientRect().toJSON()),
  )
  expect(bottom.top).toBeGreaterThan(top.bottom)
  expect(bottom.left).toBe(top.left)
  expect(bottom.width).toBe(top.width)
  // Use the same subpixel measurements for the container and its two rows.
  const frame = await page.locator('.stamp-page').evaluate((el) => el.getBoundingClientRect().toJSON())
  expect(top.width).toBe(frame.width)
  expect(top.left).toBe(frame.left)
})

test('responsive controls stay inside the viewport', async ({ page }, testInfo) => {
  const widths =
    testInfo.project.name === 'desktop' ? [741, 800, 851, 930, 1024, 1440] : [320, 360, 390, 430, 600, 740]
  await page.goto('/')
  const check = async () => {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 860 })
      const outliers = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('button, .control, .select-wrap, .card, a, h1, table'))
          .filter((x) => {
            const r = x.getBoundingClientRect()
            return r.width > 0 && (r.x < -1 || r.right > window.innerWidth + 1)
          })
          .map((x) => x.outerHTML.slice(0, 120))
      })
      expect.soft(outliers, `${page.url()} at ${width}px`).toEqual([])
    }
  }
  await page.getByRole('button', { name: '计算时间' }).waitFor()
  await check()
  await page.getByRole('link', { name: '时间戳转换' }).click()
  await page.getByRole('button', { name: '毫秒', exact: true }).click()
  await check()
  await page.getByRole('button', { name: '批量转换' }).click()
  await page.getByRole('button', { name: '载入示例' }).click()
  await check()
  await page.getByRole('link', { name: 'JSON 工具' }).click()
  await page.getByRole('button', { name: '载入示例' }).click()
  await check()
})

test('the next seven runs stay directly under the form before and after editing', async ({ page }, info) => {
  const desktop = info.project.name === 'desktop'
  await page.setViewportSize(desktop ? { width: 1360, height: 768 } : { width: 390, height: 844 })
  await page.goto('/crontab/')
  const expression = page.getByRole('textbox', { name: 'Cron 表达式' })
  const rows = page.locator('.runs tbody tr')
  async function expectPlacement() {
    const { form, list, extra, fields } = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect().toJSON()
      return {
        form: rect('.cron-form'),
        list: rect('.run-card'),
        extra: rect('.next-event'),
        fields: rect('.breakdown'),
      }
    })
    expect(list.left).toBe(form.left)
    expect(list.width).toBe(form.width)
    expect(list.top).toBeGreaterThan(form.bottom)
    expect(list.top - form.bottom).toBeLessThanOrEqual(20)
    if (desktop) {
      expect(extra.left).toBeGreaterThan(list.right)
      expect(fields.left).toBe(extra.left)
      expect(list.width).toBeGreaterThan(extra.width)
    } else {
      expect(extra.top).toBeGreaterThan(list.bottom)
      expect(fields.top).toBeGreaterThan(extra.bottom)
    }
  }
  await expect(rows).toHaveCount(7)
  await page.evaluate(() => document.fonts.ready)
  await expectPlacement()
  await expect(rows.last()).toBeInViewport({ ratio: 1 })
  await page.getByRole('textbox', { name: '起始时间' }).fill('2026-12-27 21:38:50')
  await expression.fill('0 9,15 * * 1-5')
  await expect(rows.first()).toContainText('09:00:00')
  await expect(rows.last()).toContainText('2026-12-31')
  await expect(page.locator('.next-event .next-value')).toContainText('09:00:00')
  await expect(page.locator('.next-event .calendar-art text')).toHaveText('28')
  await expectPlacement()
  await expression.fill('60 * * * *')
  await expect(page.locator('.run-empty')).toBeVisible()
  await expect(rows).toHaveCount(0)
  await expect(page.locator('.next-event')).toHaveCount(0)
  await page.getByRole('button', { name: '每小时', exact: true }).click()
  await expect(rows).toHaveCount(7)
  await expectPlacement()
})

test('live edits keep the viewport stable and explicit calculation reveals the list on short screens', async ({
  page,
}, info) => {
  const desktop = info.project.name === 'desktop'
  await page.setViewportSize(desktop ? { width: 1280, height: 610 } : { width: 360, height: 640 })
  await page.goto('/crontab/')
  const input = page.getByRole('textbox', { name: 'Cron 表达式' })
  const rows = page.locator('.runs tbody tr')
  await input.fill('0 15 * * *')
  await expect(rows).toHaveCount(7)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await expect(rows.last()).not.toBeInViewport()
  if (desktop) await input.press('Enter')
  else await page.getByRole('button', { name: '计算时间' }).click()
  await expect(rows.last()).toBeInViewport({ ratio: 1 })
  const title = await page.locator('.run-card h2').boundingBox()
  const top = desktop ? 0 : await page.getByRole('banner').evaluate((el) => el.getBoundingClientRect().bottom)
  expect(title!.y).toBeGreaterThanOrEqual(top)
})
