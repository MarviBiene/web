import { test, expect } from '@playwright/test'
import {
  expectSelectInputByName,
  expectSwitchByLabel,
  expectTextInputByName,
  fillSelectInputByName,
  fillTextInputByName,
  setSwitchByLabel,
} from '@siafoundation/e2e'
import { afterTest, beforeTest } from '../fixtures/beforeTest'
import { navigateToConfig } from '../fixtures/navigate'

test.beforeEach(async ({ page }) => {
  await beforeTest(page)
})

test.afterEach(async () => {
  await afterTest()
})

test('save contract and pricing settings', async ({ page }) => {
  await navigateToConfig(page)
  // A fresh indexd has no pinned currency, saving does not require one.
  await expectSelectInputByName(page, 'pinnedCurrency', '')
  await fillTextInputByName(page, 'wantedContracts', '20')
  await fillTextInputByName(page, 'periodWeeks', '6')
  await fillTextInputByName(page, 'renewWindowWeeks', '2')
  await fillTextInputByName(page, 'maxStoragePriceTBMonth', '500')
  await fillTextInputByName(page, 'maxIngressPriceTB', '7')
  await fillTextInputByName(page, 'maxEgressPriceTB', '9')
  await fillTextInputByName(page, 'minCollateral', '11')
  await fillTextInputByName(page, 'minProtocolVersion', '1.2.3')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Configuration has been saved')).toBeVisible()

  // The settings persist across a reload.
  await page.reload()
  await expectTextInputByName(page, 'wantedContracts', '20')
  await expectTextInputByName(page, 'periodWeeks', '6')
  await expectTextInputByName(page, 'renewWindowWeeks', '2')
  await expectTextInputByName(page, 'maxStoragePriceTBMonth', '500')
  await expectTextInputByName(page, 'maxIngressPriceTB', '7')
  await expectTextInputByName(page, 'maxEgressPriceTB', '9')
  await expectTextInputByName(page, 'minCollateral', '11')
  await expectTextInputByName(page, 'minProtocolVersion', '1.2.3')
})

test('show the fiat value of siacoin prices', async ({ page }) => {
  await navigateToConfig(page)
  await fillSelectInputByName(page, 'pinnedCurrency', 'usd')
  await fillTextInputByName(page, 'maxIngressPriceTB', '7')
  // 7 SC at the mocked rate of 0.01 USD per SC.
  await expectTextInputByName(page, 'maxIngressPriceTB-fiat', '$0.07')
})

test('pin a price to a fiat currency', async ({ page }) => {
  await navigateToConfig(page)
  await fillSelectInputByName(page, 'pinnedCurrency', 'usd')
  await setSwitchByLabel(page, 'shouldPinMaxStoragePrice', true)
  await fillTextInputByName(page, 'maxStoragePriceTBMonthPinned', '3')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Configuration has been saved')).toBeVisible()

  // The pin persists across a reload.
  await page.reload()
  await expectSwitchByLabel(page, 'shouldPinMaxStoragePrice', true)
  await expectTextInputByName(page, 'maxStoragePriceTBMonthPinned', '$3')
})

test('turn off price pinning by clearing the currency', async ({ page }) => {
  await navigateToConfig(page)
  await fillSelectInputByName(page, 'pinnedCurrency', 'usd')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Configuration has been saved')).toBeVisible()
  await page.reload()
  await expectSelectInputByName(page, 'pinnedCurrency', 'usd')

  await fillSelectInputByName(page, 'pinnedCurrency', '')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Configuration has been saved')).toBeVisible()

  // The currency stays cleared across a reload.
  await page.reload()
  await expectSelectInputByName(page, 'pinnedCurrency', '')
})

test('reject an invalid protocol version', async ({ page }) => {
  await navigateToConfig(page)
  await fillTextInputByName(page, 'minProtocolVersion', 'abc')
  await expect(page.getByText('invalid version')).toBeVisible()
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(
    page.getByText('Min protocol version: invalid version'),
  ).toBeVisible()

  // Nothing was saved.
  await page.reload()
  await expectTextInputByName(page, 'minProtocolVersion', '0.0.0')
})

test('save Pushover settings and test with the stored keys', async ({ page }) => {
  let configured = false
  let tests = 0
  let saved: unknown
  await page.route('**/api/settings/pushover*', async (route) => {
    const req = route.request()
    if (req.method() === 'PUT') {
      saved = req.postDataJSON()
      configured = true
      await route.fulfill({ status: 200, body: '' })
      return
    }
    await route.fulfill({
      json: {
        configured,
        enabled: configured,
        warnings: true,
        thresholdSc: configured ? 550 : 0,
      },
    })
  })
  await page.route('**/api/settings/pushover/test', async (route) => {
    expect(route.request().postDataJSON()).toEqual({})
    tests++
    await route.fulfill({ status: 200, body: '' })
  })
  await navigateToConfig(page)
  await page.getByLabel('Enable Pushover notifications').check()
  await page.getByLabel('Application token').fill('A'.repeat(30))
  await page.getByLabel('User key', { exact: true }).fill('b'.repeat(30))
  await page.getByLabel('Low wallet balance (SC)').fill('550')
  await page.getByRole('button', { name: 'Save Pushover' }).click()
  await expect(page.getByText('Pushover settings saved.')).toBeVisible()
  expect(saved).toMatchObject({
    enabled: true,
    thresholdSc: 550,
    token: 'A'.repeat(30),
    user: 'b'.repeat(30),
  })
  await expect(page.getByLabel('Application token')).toHaveValue('')
  await page.getByRole('button', { name: 'Send test' }).click()
  await expect(page.getByText('Test accepted by Pushover.')).toBeVisible()
  expect(tests).toBe(1)
})
