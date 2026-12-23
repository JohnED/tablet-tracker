import { expect, test } from '@playwright/test';

test.describe('Pain, Tablet & Exercise Tracker', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('ptt.backupState.v1', JSON.stringify({ lastBackupAt: new Date().toISOString() }));
    });
    await page.goto('/');
  });

  test('renders navigation controls and keeps date selection capped at today', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Pain, Tablet & Exercise Tracker' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add Medication' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add Exercise', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export CSV' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Restore backup' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Back up now' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next day' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Today' })).toBeDisabled();

    const selectedDateValue = await page.getByLabel('Selected date').inputValue();
    expect(selectedDateValue).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    await expect(page.getByLabel('Historical date review')).toContainText(selectedDateValue);
    await expect(page.getByText(/Last backup: \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/)).toBeVisible();
  });

  test('supports medication creation, tablet rolling-limit warning, edit, and delete', async ({ page }) => {
    await page.getByRole('button', { name: 'Add Medication' }).click();
    await page.getByLabel(/Medication name/i).fill('Ibuprofen');
    await page.getByLabel(/Dosage/i).fill('200 mg');
    await page.getByLabel(/Schedule/i).fill('Every 6 hours');
    await page.getByLabel(/Tablets per dose/i).fill('2');
    await page.getByLabel(/Max tablets per period/i).fill('3');
    await page.getByLabel(/Period length in hours/i).fill('24');
    await page.getByRole('button', { name: 'Save medication' }).click();

    await page.getByLabel(/^Medication/i).selectOption({ label: 'Ibuprofen — 200 mg' });
    await page.getByLabel(/Actual tablets taken/i).fill('4');
    await expect(page.getByRole('alert')).toContainText('above the 3-tablet limit');
    await page.getByRole('button', { name: 'Save dose log' }).click();

    const logList = page.getByRole('list', { name: 'Tablet dose log history' });
    await expect(logList).toContainText('4 tablets');
    await expect(logList).toContainText(/\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/);

    await logList.getByRole('button', { name: 'Edit' }).click();
    await logList.getByLabel('Actual tablets').fill('2');
    await logList.getByRole('button', { name: 'Save changes' }).click();
    await expect(logList).toContainText('2 tablets');

    await logList.getByRole('button', { name: /Delete Ibuprofen/i }).click();
    await logList.getByRole('button', { name: 'Confirm delete' }).click();
    await expect(page.getByText('No tablet dose logs recorded for this date.')).toBeVisible();
  });

  test('supports pain check-in manual close, edit, and delete', async ({ page }) => {
    await page.getByLabel(/Pain level \(1–10\)/i).selectOption('5');
    await page.getByLabel(/Start note/i).fill('Ache after walk');
    await page.getByRole('button', { name: 'Save pain check-in' }).click();

    const list = page.getByRole('list', { name: 'Pain check-in history' });
    await expect(list).toContainText('5/10 · Very Distressing');
    await expect(list).toContainText('Open');

    await list.getByRole('button', { name: 'Edit / Close' }).click();
    await list.getByLabel('Pain level (1–10)').selectOption('3');
    const startValue = await list.getByLabel('Start date and time').inputValue();
    expect(startValue).toMatch(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
    await list.getByLabel('End date and time').fill(startValue);
    await list.getByLabel('End note').fill('Resolved with rest');
    await list.getByRole('button', { name: 'Save changes' }).click();

    await expect(list).toContainText('3/10 · Tolerable');
    await expect(list).toContainText('Resolved with rest');

    await list.getByRole('button', { name: /Delete pain check-in/i }).click();
    await list.getByRole('button', { name: 'Confirm delete' }).click();
    await expect(page.getByText('No pain check-ins recorded for this date.')).toBeVisible();
  });

  test('supports exercise quick-log, trend filter reset on delete, and backup restore validation', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Add Exercise', exact: true }).click();
    await page.getByLabel(/Exercise name/i).fill('Knee Bends');
    await page.getByRole('button', { name: 'Save exercise' }).click();

    await page.getByRole('button', { name: 'Complete Knee Bends slot 1' }).click();
    const exerciseLogList = page.getByRole('list', { name: 'Exercise log history' });
    await expect(exerciseLogList).toContainText('Knee Bends');
    await expect(exerciseLogList).toContainText(/\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/);

    const filter = page.getByLabel('Filter 30-day exercise trend');
    await filter.selectOption({ label: 'Knee Bends' });

    await page.getByRole('article', { name: 'Knee Bends' }).getByRole('button', { name: 'Edit' }).click();
    await page.getByRole('button', { name: 'Delete exercise' }).click();
    await page.getByRole('button', { name: 'Confirm delete' }).click();
    await expect(filter).toHaveValue('all');

    await page.getByRole('button', { name: 'Restore backup' }).click();
    await page.getByLabel('Backup JSON file').setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{not valid json'),
    });
    await expect(page.getByRole('alert')).toContainText('not valid JSON');
    await page.getByRole('button', { name: 'Close' }).click();

    await page.getByRole('button', { name: 'Export CSV' }).click();
    const [zipDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download all CSVs (.zip)' }).click(),
    ]);
    expect(zipDownload.suggestedFilename()).toMatch(/^tablet-tracker-csv-\d{4}-\d{2}-\d{2}\.zip$/);

    await page.getByRole('button', { name: 'Export CSV' }).click();
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download daily summary (.csv)' }).click(),
    ]);
    expect(csvDownload.suggestedFilename()).toMatch(
      /^tablet-tracker-daily-summary-\d{4}-\d{2}-\d{2}\.csv$/,
    );
  });
});
