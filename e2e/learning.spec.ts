import { expect, test, type Page } from '@playwright/test'
import { text } from 'node:stream/consumers'

test.beforeEach(async ({ context, baseURL }) => {
  const preview = new URL(baseURL!)
  expect(['localhost', '127.0.0.1', '[::1]']).toContain(preview.hostname)
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === preview.origin ? route.continue() : route.abort(),
  )
})

async function exportLines(page: Page, filename: string) {
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export CSV' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe(filename)
  const csv = await text(await file.createReadStream())
  return csv.replace(/^\uFEFF/, '').split(/\r?\n/)
}

test('a wrong answer explains the mistake, then progress resumes after a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Start learning' }).click()
  const feedback = page.getByRole('main').getByRole('status')
  const next = page.getByRole('button', { name: 'Next lesson' })
  const answer = (name: string) => page.getByRole('button', { name, exact: true }).click()

  await answer('150 cases')
  await expect(feedback).toContainText('Try again.')
  await expect(feedback).toContainText('15 committed')
  await expect(next).toHaveCount(0)
  await page.reload()
  await expect(page.getByText(/Lesson 1 of 5.*0 complete/)).toBeVisible()

  await answer('135 cases')
  await expect(feedback).toContainText('Correct.')
  await expect(next).toBeVisible()
  await page.reload()
  await expect(page.getByText(/Lesson 2 of 5.*1 complete/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Availability, completed' })).toBeVisible()

  // Check the buyer's conclusions independently from the in-app answer key.
  for (const [choice, explanation] of [
    ['8 cases', '7.84 cases per week'],
    ['91 cases', '6 cases below target'],
    ['4 days', 'May 2 through May 5'],
  ]) {
    await answer(choice)
    await expect(feedback).toContainText(explanation)
    await next.click()
  }
  await answer('77 cases')
  await expect(feedback).toContainText('Try again.')
  await expect(page.getByText(/Lesson 5 of 5.*4 complete/)).toBeVisible()
  await answer('27 cases')
  await expect(feedback).toContainText('26.75 cases')
  await page.getByRole('button', { name: 'Review availability' }).click()
  await answer('135 cases')
  await page.reload()
  await expect(page.getByText(/Lesson 1 of 5.*5 complete/)).toBeVisible()
  await expect(
    page.getByRole('navigation', { name: 'Lessons' }).getByRole('button', { name: /completed/ }),
  ).toHaveCount(5)
})

test('inspect opens the lesson SKU and each CSV respects the selected item', async ({ page }) => {
  await page.goto('/#lessons')
  await page.getByRole('button', { name: 'Inspect raw data' }).click()
  await expect(page).toHaveURL(/#data$/)
  const filter = page.getByRole('combobox', { name: 'Filter data by SKU' })
  await expect(filter).toHaveValue('TM-100')
  await expect(page.getByRole('button', { name: 'History', pressed: true })).toBeVisible()
  await expect(page.locator('tbody tr')).toHaveCount(200)
  const history = await exportLines(page, 'history.csv')
  expect(history).toHaveLength(277)
  expect(history[0]).toBe('"sku","week_start","cases","revenue"')
  expect(history[1]).toBe('"TM-100","2026-03-30",20,1459.2')
  expect(history.slice(1).every((line) => line.startsWith('"TM-100",'))).toBe(true)

  await page.getByRole('button', { name: 'Items', exact: true }).click()
  await filter.selectOption('TM-130')
  const inventory = await exportLines(page, 'items.csv')
  expect(inventory).toHaveLength(2)
  expect(inventory[0]).toMatch(/"on_hand","committed"$/)
  expect(inventory[1]).toMatch(/^"TM-130","Foldaway Spork",.*,$/)

  await page.getByRole('button', { name: 'Receipts', exact: true }).click()
  await filter.selectOption('LT-210')
  expect(await exportLines(page, 'receipts.csv')).toEqual([
    '"sku","po_id","eta","cases"',
    '"LT-210","PO-4200","2026-03-30",40',
    '"LT-210","PO-4201","2026-04-20",100',
    '"LT-210","PO-4202",,25',
  ])
  await filter.selectOption('PK-320')
  await expect(page.getByText(/No matching rows/)).toBeVisible()
  expect(await exportLines(page, 'receipts.csv')).toEqual(['"sku","po_id","eta","cases"'])
})

test('full history download includes rows beyond the preview, returns, zeroes and blanks', async ({
  page,
}) => {
  await page.goto('/#data')
  await page.getByRole('button', { name: 'History', exact: true }).click()
  await expect(page.locator('tbody tr')).toHaveCount(200)
  const history = await exportLines(page, 'history.csv')
  expect(history).toHaveLength(16_958)
  expect(history).toContain('"HL-280","2026-03-02",,')
  expect(history).toContain('"WS-580","2026-03-30",0,0')
  expect(history).toContain('"NV-820","2026-03-16",-1.5,-155.04')
  expect(history).toContain('"TM-100","2020-12-21",20,1459.2')
})
