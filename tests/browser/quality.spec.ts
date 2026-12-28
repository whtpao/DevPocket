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
  expect(top.width).toBe(await page.locator('.stamp-page').evaluate((el) => el.clientWidth))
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
