import { expect, test } from '@playwright/test';

const FIXED_NOW = new Date(2026, 11, 30, 12, 0, 0);
const LONG_TASK_TITLE = 'Prepare the complete quarterly operations review and circulate the final notes now';
const VIEWPORTS = [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
    { width: 320, height: 568 }
];
const TASK_VIEWS = [
    { button: 'Dashboard', heading: 'Dashboard' },
    { button: 'All tasks', heading: 'All tasks' },
    { button: 'Pending', heading: 'Pending' },
    { button: 'Completed', heading: 'Completed' }
];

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

async function preparePage(page, viewport) {
    await page.setViewportSize(viewport);
    await page.clock.setFixedTime(FIXED_NOW);
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
}

async function createTask(page, fields) {
    await page.getByRole('button', { name: '+ Add task' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add new task' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Task title *').fill(fields.title);

    if (fields.description !== undefined) {
        await dialog.getByLabel('Description').fill(fields.description);
    }
    if (fields.priority !== undefined) {
        await dialog.getByLabel('Priority').selectOption(fields.priority);
    }

    await dialog.getByRole('button', { name: 'Save task' }).click();
    await expect(dialog).toBeHidden();
}

async function populateTaskList(page) {
    await createTask(page, {
        title: 'Pending planning task',
        description: 'Keep this pending task visible in the default list.',
        priority: 'high'
    });
    await createTask(page, {
        title: LONG_TASK_TITLE,
        description: 'A long title should wrap instead of forcing horizontal scrolling.',
        priority: 'medium'
    });
    await createTask(page, {
        title: 'Completed filing task',
        description: 'This completed task appears in the Completed view.',
        priority: 'low'
    });
    await page.getByRole('checkbox', { name: 'Mark Completed filing task as completed' }).click();
    await expect(page.getByRole('checkbox', { name: 'Mark Completed filing task as pending' })).toBeChecked();
}

async function expectNoHorizontalOverflow(page) {
    const overflow = await page.evaluate(() => {
        const documentElement = document.documentElement;
        const body = document.body;

        return {
            documentScrollWidth: documentElement.scrollWidth,
            documentClientWidth: documentElement.clientWidth,
            bodyScrollWidth: body.scrollWidth,
            bodyClientWidth: body.clientWidth
        };
    });

    expect(overflow.documentScrollWidth).toBeLessThanOrEqual(overflow.documentClientWidth + 1);
    expect(overflow.bodyScrollWidth).toBeLessThanOrEqual(overflow.bodyClientWidth + 1);
}

async function expectControlUsable(locator) {
    await expect(locator).toBeVisible();
    await expect(locator).toBeEnabled();

    const box = await locator.boundingBox();
    expect(box).not.toBeNull();
    expect(box.width).toBeGreaterThan(0);
    expect(box.height).toBeGreaterThan(0);
}

async function openView(page, buttonName, headingName) {
    const navigationButton = page.getByRole('button', { name: buttonName, exact: true });
    await expectControlUsable(navigationButton);
    await navigationButton.click();
    await expect(page.getByRole('heading', { name: headingName, level: 1 })).toBeVisible();
    await expect(navigationButton).toHaveAttribute('aria-current', 'true');
}

test.describe('TaskFlow responsive end-to-end tests', () => {
    for (const viewport of VIEWPORTS) {
        test.describe(`${viewport.width}x${viewport.height}`, () => {
            let runtimeErrors;

            test.beforeEach(async ({ page }) => {
                runtimeErrors = collectRuntimeErrors(page);
                await preparePage(page, viewport);
                await populateTaskList(page);
            });

            test.afterEach(() => {
                expect(runtimeErrors).toEqual([]);
            });

            test('keeps Dashboard, task views and Settings free of unintended horizontal overflow', async ({ page }) => {
                for (const view of TASK_VIEWS) {
                    await openView(page, view.button, view.heading);
                    await expectNoHorizontalOverflow(page);
                }

                await openView(page, 'All tasks', 'All tasks');
                await expect(page.getByRole('heading', { name: LONG_TASK_TITLE, exact: true })).toBeVisible();
                await expectNoHorizontalOverflow(page);

                await openView(page, 'Settings', 'Settings');
                await expect(page.getByRole('heading', { name: 'Appearance' })).toBeVisible();
                await expectNoHorizontalOverflow(page);
            });

            test('keeps navigation and populated task controls usable', async ({ page }) => {
                await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();

                for (const view of TASK_VIEWS) {
                    await openView(page, view.button, view.heading);
                }

                await openView(page, 'Dashboard', 'Dashboard');
                await expectControlUsable(page.getByRole('button', { name: '+ Add task' }));
                await expectControlUsable(page.getByLabel('Search tasks'));
                await expectControlUsable(page.locator('.filter-group').getByLabel('Priority'));
                await expectControlUsable(page.getByLabel('Sort by'));

                const longTask = page.getByRole('listitem').filter({
                    has: page.getByRole('heading', { name: LONG_TASK_TITLE, exact: true })
                });
                await expectControlUsable(longTask.getByRole('checkbox', { name: `Mark ${LONG_TASK_TITLE} as completed` }));
                await expectControlUsable(longTask.getByRole('button', { name: `Edit ${LONG_TASK_TITLE}` }));
                await expectControlUsable(longTask.getByRole('button', { name: `Delete ${LONG_TASK_TITLE}` }));

                await openView(page, 'Pending', 'Pending');
                await expect(page.getByRole('heading', { name: 'Pending planning task', exact: true })).toBeVisible();
                await expect(page.getByRole('heading', { name: 'Completed filing task', exact: true })).toHaveCount(0);

                await openView(page, 'Completed', 'Completed');
                await expect(page.getByRole('heading', { name: 'Completed filing task', exact: true })).toBeVisible();
                await expect(page.getByRole('heading', { name: 'Pending planning task', exact: true })).toHaveCount(0);
            });

            test('keeps the Add task and Edit task dialogs usable', async ({ page }) => {
                await page.getByRole('button', { name: '+ Add task' }).click();
                const addDialog = page.getByRole('dialog', { name: 'Add new task' });
                await expect(addDialog).toBeVisible();
                await expectControlUsable(addDialog.getByLabel('Task title *'));
                await expectControlUsable(addDialog.getByLabel('Description'));
                await expectControlUsable(addDialog.getByLabel('Priority'));
                await expectControlUsable(addDialog.getByLabel('Due date'));
                await expectControlUsable(addDialog.getByRole('button', { name: 'Cancel' }));
                await expectControlUsable(addDialog.getByRole('button', { name: 'Save task' }));
                await expectControlUsable(addDialog.getByRole('button', { name: 'Close task form' }));
                await expectNoHorizontalOverflow(page);
                await addDialog.getByRole('button', { name: 'Cancel' }).click();
                await expect(addDialog).toBeHidden();

                await page.getByRole('button', { name: 'Edit Pending planning task' }).click();
                const editDialog = page.getByRole('dialog', { name: 'Edit task' });
                await expect(editDialog).toBeVisible();
                await expect(editDialog.getByLabel('Task title *')).toHaveValue('Pending planning task');
                await expectControlUsable(editDialog.getByLabel('Task title *'));
                await expectControlUsable(editDialog.getByRole('button', { name: 'Save task' }));
                await expectNoHorizontalOverflow(page);
                await editDialog.getByRole('button', { name: 'Cancel' }).click();
                await expect(editDialog).toBeHidden();
            });

            test('keeps Settings controls usable', async ({ page }) => {
                await openView(page, 'Settings', 'Settings');

                await expectControlUsable(page.getByRole('radio', { name: 'Light' }));
                await expectControlUsable(page.getByRole('radio', { name: 'Dark' }));
                await expectControlUsable(page.getByRole('radio', { name: 'System default' }));
                await expectControlUsable(page.getByLabel('Default task priority'));
                await expectControlUsable(page.getByLabel('Default sorting'));
                await expectControlUsable(page.getByRole('button', { name: 'Export tasks' }));
                await expectControlUsable(page.getByRole('button', { name: 'Import tasks' }));
                await expectControlUsable(page.getByRole('button', { name: 'Clear all tasks' }));

                await page.getByRole('radio', { name: 'Dark' }).check();
                await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
                await page.getByLabel('Default task priority').selectOption('high');
                await expect(page.getByLabel('Default task priority')).toHaveValue('high');
                await expectNoHorizontalOverflow(page);
            });
        });
    }
});
