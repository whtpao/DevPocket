import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { test, expect } from '@playwright/test'

const title = '开源许可与版权声明'
const filename = 'THIRD_PARTY_LICENSES.md'
const read = (path: string) => readFile(path, 'utf8')

for (const target of ['website', 'offline file']) {
  test(`${target} · licenses, download and drafts work without a connection`, async ({ page, context }) => {
    const url = target === 'website' ? '/json/' : pathToFileURL('offline/DevPocket.html').href + '#/json/'
    await page.goto(url)
    await page.getByRole('button', { name: '载入示例' }).click()
    await page.getByRole('button', { name: '全屏', exact: true }).click()
    const footer = page.getByRole('contentinfo')
    await expect(footer).toBeHidden()
    await page.keyboard.press('Escape')
    await page.waitForLoadState('networkidle')
    const requests: string[] = []
    page.on('request', (r) => requests.push(r.url()))
    await context.setOffline(true)
    const trigger = footer.getByRole('button', { name: title })
    await trigger.click()
    const dialog = page.getByRole('dialog', { name: title })
    await expect(dialog).toContainText('GitHub, Inc.')
    await expect(dialog.getByText('ISC + MIT')).toBeVisible()
    await dialog.locator('summary').filter({ hasText: 'Inter' }).click()
    await expect(dialog.locator('details[open] pre')).toContainText('SIL OPEN FONT LICENSE Version 1.1')
    await dialog.getByRole('button', { name: '构建工具' }).click()
    await dialog.locator('summary').filter({ hasText: 'Tailwind CSS' }).click()
    await expect(dialog.locator('details[open] pre')).toContainText('Copyright (c) Tailwind Labs, Inc.')
    await dialog
      .locator('summary')
      .filter({ hasText: /^Vite / })
      .click()
    await expect(dialog.locator('details[open] pre')).toContainText('Vite contributors')
    await dialog.getByRole('button', { name: '运行时依赖' }).click()
    await dialog.locator('summary').filter({ hasText: 'jsbi' }).click()
    await expect(dialog.locator('details[open] pre')).toContainText('END OF TERMS AND CONDITIONS')
    const downloading = page.waitForEvent('download')
    await dialog.getByRole('link', { name: '下载完整声明' }).click()
    const download = await downloading
    expect(download.suggestedFilename()).toBe(filename)
    const doc = await read(await download.path())
    expect(doc === (await read('dist/' + filename))).toBe(true)
    expect(doc === (await read(filename)), 'Run npm run licenses after dependency updates').toBe(true)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(trigger).toBeFocused()
    await expect(page.getByText('JSON 校验通过')).toBeVisible()
    for (const name of ['Crontab', '时间戳转换']) {
      await page.getByRole('link', { name, exact: true }).click()
      await trigger.click()
      await dialog.getByRole('button', { name: '关闭' }).click()
      await expect(dialog).toBeHidden()
    }
    expect(requests).toEqual([])
  })
}

test('both themes use official white artwork on the dark navigation with its clear space', async ({
  page,
}) => {
  await page.goto('/')
  const repo = page.getByRole('link', { name: 'GitHub 仓库' })
  await expect(repo).toHaveAttribute('href', 'https://github.com/whtpao/DevPocket')
  const original = await read('src/assets/GitHub_Invertocat_White_Clearspace.svg')
  for (const dark of [false, true]) {
    if (dark) await page.getByRole('button', { name: '切换深色模式' }).click()
    await expect(page.getByRole('banner')).toHaveCSS(
      'background-color',
      dark ? 'rgb(12, 17, 33)' : 'rgb(20, 27, 55)',
    )
    const image = repo.locator('img')
    await expect(image).toBeVisible()
    const svg = await image.evaluate(async (el) => {
      if (!(el instanceof HTMLImageElement)) throw new Error('Missing repository icon')
      await el.decode()
      return decodeURIComponent(el.src.split(',')[1]).replaceAll("'", '"')
    })
    expect(svg).toContain('viewBox="0 0 128 128"')
    expect(svg).toContain('fill="white"')
    expect(svg).toContain(original.match(/<path d="[^"]+"/)![0])
  }
})

test('long license text stays readable and dismissible on a small screen', async ({ page }) => {
  await page.goto('/timestamp/')
  await page.getByRole('button', { name: title }).click()
  const dialog = page.getByRole('dialog', { name: title })
  const tools = dialog.getByRole('button', { name: '构建工具' })
  await tools.click()
  const summary = dialog.locator('summary').filter({ hasText: /^Vite / })
  await summary.click()
  for (const [width, height] of [
    [320, 568],
    [667, 375],
  ]) {
    await page.setViewportSize({ width, height })
    await dialog.locator('details[open] pre').evaluate((text) => {
      text.scrollIntoView({ block: 'center' })
    })
    await expect(dialog.getByRole('button', { name: '关闭' })).toBeInViewport()
    await expect(dialog.getByRole('link', { name: '下载完整声明' })).toBeInViewport()
    await expect(tools).toBeInViewport()
    await expect(summary).toBeInViewport()
    expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true)
  }
  await dialog.getByRole('button', { name: '关闭' }).click()
  await expect(dialog).toBeHidden()
})
