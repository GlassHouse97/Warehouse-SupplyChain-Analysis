import { expect, test } from '@playwright/test'
import { text } from 'node:stream/consumers'
import { readFile } from 'node:fs/promises'
import { report } from '../src/report'
import { dayOf } from '../src/model'
import { asOf } from '../src/dataset'

test('open the same practice kit from either learning page', async ({ page }) => {
  const archive = await readFile('public/downloads/Ridgeline-Practice.zip')
  for (const route of ['lessons', 'data']) {
    await page.goto('/#' + route)
    const downloaded = page.waitForEvent('download')
    await page.getByRole('link', { name: 'Download practice kit' }).click()
    const file = await downloaded
    expect(file.suggestedFilename()).toBe('Ridgeline-Practice.zip')
    expect(archive.equals(await readFile(await file.path()))).toBeTruthy()
  }
  const opened = page.waitForEvent('popup')
  await page.getByRole('link', { name: 'Case studies' }).click()
  const tab = await opened
  await expect(tab.getByRole('heading', { name: 'Can the shipment wait?' })).toBeVisible()
})

test('hints, a retry, four checked calculations and an exported buyer note', async ({ page }) => {
  const rows = report({}, 8)
  const mug = rows.find((row) => row.item.sku === 'TM-100')!
  const lamp = rows.find((row) => row.item.sku === 'LT-210')!
  const pack = rows.find((row) => row.item.sku === 'PK-320')!
  const eta = dayOf(asOf, mug.item.receipts[0].eta!)
  const answers = [
    [mug.available, mug.forecast.pace, mug.safety, mug.breach, eta - mug.breach!],
    [lamp.path[14].incoming, 65, lamp.path[14].balance],
    [pack.forecast.pace, pack.safety, pack.regular.quantity, pack.coverage.quantity],
    [12, 13, 84.5, 6],
  ]
  await page.goto('/practice.html')
  await expect(page.locator('#answer')).toBeHidden()
  await page.locator('summary').last().click()
  await expect(page.locator('form details')).toContainText('first whole day')
  await page.locator('#q0').fill('150')
  await page.locator('.check').click()
  await expect(page.locator('#tip0')).toContainText('Subtract commitments')
  await expect(page.locator('#answer')).toBeHidden()
  await page.locator('#reveal').click()
  await expect(page.locator('#answer')).toContainText('May 2')
  for (const [i, values] of answers.entries()) {
    await page.locator('nav button').nth(i).click()
    await expect(page.locator('input')).toHaveCount(values.length)
    for (const [j, value] of values.entries()) await page.locator('#q' + j).fill(String(value))
    await page.locator('textarea').fill('Buyer note number ' + (i + 1))
    await page.locator('.check').click()
    await expect(page.locator('#verdict')).toContainText('All calculations are correct')
  }
  await expect(page.locator('#progress')).toHaveText('4 of 4 cases solved')
  await page.locator('nav button').first().click()
  await expect(page.locator('textarea')).toHaveValue('Buyer note number 1')
  const download = page.waitForEvent('download')
  await page.locator('#export').click()
  const file = await download
  const memo = await text(await file.createReadStream())
  expect(memo).toContain('Buyer note number 4')
  expect(memo.match(/Numbers checked/g)).toHaveLength(4)
  await page.locator('#q0').clear()
  await expect(page.locator('#progress')).toHaveText('3 of 4 cases solved')
})

test('phone users can inspect the data audit without scrolling the whole page horizontally', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/practice.html')
  await page.getByRole('button', { name: /Data audit/ }).click()
  await expect(page.locator('tbody')).toContainText('No row')
  await expect(page.locator('tbody')).toContainText('Blank')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})
