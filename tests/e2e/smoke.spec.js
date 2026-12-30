import { expect, test } from '@playwright/test';

function collectRuntimeErrors(page) {
    const errors = [];

    page.on('pageerror', (error) => {
        errors.push(error.message);
    });

    page.on('console', (message) => {
        if (message.type() === 'error') {
            errors.push(message.text());
        }
    });

    return errors;
}

test.describe('TaskFlow browser smoke tests', () => {
    test('loads the Dashboard with an empty task list in a fresh browser context', async ({ page }) => {
        const runtimeErrors = collectRuntimeErrors(page);

        await page.goto('/');

        await expect(page).toHaveTitle('TaskFlow | Task Management Application');
        await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
        await expect(page.locator('#total-tasks')).toHaveText('0');
        await expect(page.locator('#pending-tasks')).toHaveText('0');
        await expect(page.locator('#completed-tasks')).toHaveText('0');
        await expect(page.locator('#task-list .task-item')).toHaveCount(0);
        await expect(page.getByRole('heading', { name: 'No tasks found' })).toBeVisible();
        await expect(page.getByRole('button', { name: '+ Add task' })).toBeVisible();
        expect(runtimeErrors).toEqual([]);
    });

    test('navigates to Settings and shows the Settings sections', async ({ page }) => {
        const runtimeErrors = collectRuntimeErrors(page);

        await page.goto('/');
        await page.getByRole('button', { name: 'Settings' }).click();

        await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Appearance' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Task preferences' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Data management' })).toBeVisible();
        expect(runtimeErrors).toEqual([]);
    });
});
