import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const FIXED_NOW = new Date(2026, 11, 30, 12, 0, 0);
const EXPECTED_EXPORT_FILENAME = 'taskflow-tasks-2026-12-30.json';
const TASKS_STORAGE_KEY = 'taskflow-tasks';
const THEME_STORAGE_KEY = 'taskflow-theme';
const PREFERENCES_STORAGE_KEY = 'taskflow-preferences';

function createImportTask(overrides = {}) {
    return {
        id: 'imported-task-1',
        title: 'Imported planning task',
        description: 'From a JSON file',
        priority: 'high',
        dueDate: '2027-01-04',
        completed: false,
        createdAt: '2026-12-24T09:00:00.000Z',
        ...overrides
    };
}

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

async function preparePage(page, options = {}) {
    await page.clock.setFixedTime(FIXED_NOW);
    await page.emulateMedia({ colorScheme: options.colorScheme || 'light' });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
}

async function openSettings(page) {
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
}

async function openDashboard(page) {
    await page.getByRole('button', { name: 'Dashboard', exact: true }).click();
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
    if (fields.dueDate !== undefined) {
        await dialog.getByLabel('Due date').fill(fields.dueDate);
    }

    await dialog.getByRole('button', { name: 'Save task' }).click();
    await expect(dialog).toBeHidden();

    const nextTime = await page.evaluate(() => Date.now() + 1000);
    await page.clock.setFixedTime(nextTime);
}

function taskItem(page, title) {
    return page.getByRole('listitem').filter({
        has: page.getByRole('heading', { name: title, exact: true })
    });
}

async function readStoredTasks(page) {
    return page.evaluate((storageKey) => {
        const storedValue = localStorage.getItem(storageKey);
        return storedValue ? JSON.parse(storedValue) : [];
    }, TASKS_STORAGE_KEY);
}

async function importJsonContents(page, fileName, contents) {
    const fileChooserPromise = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Import tasks' }).click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles({
        name: fileName,
        mimeType: 'application/json',
        buffer: Buffer.from(contents, 'utf8')
    });
}

async function exportTasks(page) {
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export tasks' }).click();
    const download = await downloadPromise;
    const downloadPath = await download.path();
    const jsonText = await readFile(downloadPath, 'utf8');

    return {
        download,
        jsonText,
        tasks: JSON.parse(jsonText)
    };
}

test.describe('TaskFlow Settings end-to-end tests', () => {
    let runtimeErrors;
    let allowedConsoleErrors;

    test.beforeEach(async ({ page }) => {
        runtimeErrors = collectRuntimeErrors(page);
        allowedConsoleErrors = [];
        await preparePage(page);
    });

    test.afterEach(() => {
        const unexpectedErrors = runtimeErrors.filter((message) => {
            return !allowedConsoleErrors.some((allowed) => message.includes(allowed));
        });

        expect(unexpectedErrors).toEqual([]);
    });

    test.describe('Appearance', () => {
        test('selects the Light theme', async ({ page }) => {
            await openSettings(page);
            await page.getByRole('radio', { name: 'Light' }).check();

            await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
            await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'light');
            await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();
            await expect.poll(async () => {
                return page.evaluate((storageKey) => localStorage.getItem(storageKey), THEME_STORAGE_KEY);
            }).toBe('light');
        });

        test('selects the Dark theme', async ({ page }) => {
            await openSettings(page);
            await page.getByRole('radio', { name: 'Dark' }).check();

            await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
            await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'dark');
            await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
            await expect.poll(async () => {
                return page.evaluate((storageKey) => localStorage.getItem(storageKey), THEME_STORAGE_KEY);
            }).toBe('dark');
        });

        test('selects System default and follows the simulated colour scheme', async ({ page }) => {
            await openSettings(page);
            await page.getByRole('radio', { name: 'Dark' }).check();
            await page.getByRole('radio', { name: 'System default' }).check();

            await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'system');
            await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
            await expect(page.getByRole('radio', { name: 'System default' })).toBeChecked();
        });

        test('follows simulated system colour scheme changes only for System default', async ({ page }) => {
            await openSettings(page);
            await page.getByRole('radio', { name: 'System default' }).check();
            await page.emulateMedia({ colorScheme: 'dark' });

            await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
            await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'system');

            await page.getByRole('radio', { name: 'Light' }).check();
            await page.emulateMedia({ colorScheme: 'light' });
            await page.emulateMedia({ colorScheme: 'dark' });

            await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
            await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'light');
        });

        test('preserves the selected theme after refreshing', async ({ page }) => {
            await openSettings(page);
            await page.getByRole('radio', { name: 'Dark' }).check();
            await page.clock.setFixedTime(FIXED_NOW);
            await page.reload();

            await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
            await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'dark');

            await openSettings(page);
            await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
        });
    });

    test.describe('Task preferences', () => {
        test('changes the default task priority and applies it when creating a task', async ({ page }) => {
            await openSettings(page);
            await page.getByLabel('Default task priority').selectOption('low');
            await expect(page.getByLabel('Default task priority')).toHaveValue('low');

            await openDashboard(page);
            await page.getByRole('button', { name: '+ Add task' }).click();
            const dialog = page.getByRole('dialog', { name: 'Add new task' });
            await expect(dialog.getByLabel('Priority')).toHaveValue('low');
            await dialog.getByLabel('Task title *').fill('Uses default priority');
            await dialog.getByRole('button', { name: 'Save task' }).click();
            await expect(dialog).toBeHidden();

            await expect(taskItem(page, 'Uses default priority').getByText('Low')).toBeVisible();
            const storedTasks = await readStoredTasks(page);
            expect(storedTasks).toHaveLength(1);
            expect(storedTasks[0].priority).toBe('low');
        });

        test('changes the default sorting option and applies it to existing tasks', async ({ page }) => {
            await createTask(page, { title: 'charlie filing', priority: 'medium' });
            await createTask(page, { title: 'alpha notes', priority: 'low' });
            await createTask(page, { title: 'Bravo review', priority: 'high' });

            await openSettings(page);
            await page.getByLabel('Default sorting').selectOption('alphabetical');
            await expect(page.getByLabel('Default sorting')).toHaveValue('alphabetical');

            await openDashboard(page);
            await expect(page.getByLabel('Sort by')).toHaveValue('alphabetical');
            await expect(page.locator('#task-list .task-title')).toHaveText([
                'alpha notes',
                'Bravo review',
                'charlie filing'
            ]);
        });

        test('preserves preferences after refreshing', async ({ page }) => {
            await openSettings(page);
            await page.getByLabel('Default task priority').selectOption('high');
            await page.getByLabel('Default sorting').selectOption('priority');
            await page.clock.setFixedTime(FIXED_NOW);
            await page.reload();

            await openSettings(page);
            await expect(page.getByLabel('Default task priority')).toHaveValue('high');
            await expect(page.getByLabel('Default sorting')).toHaveValue('priority');

            const storedPreferences = await page.evaluate((storageKey) => {
                return JSON.parse(localStorage.getItem(storageKey));
            }, PREFERENCES_STORAGE_KEY);
            expect(storedPreferences).toEqual({
                defaultPriority: 'high',
                defaultSort: 'priority'
            });
        });

        test('leaves existing task priorities unchanged when the default priority changes', async ({ page }) => {
            await createTask(page, { title: 'Existing medium task', priority: 'medium' });

            await openSettings(page);
            await page.getByLabel('Default task priority').selectOption('high');
            await page.getByLabel('Default sorting').selectOption('priority');

            await openDashboard(page);
            await expect(taskItem(page, 'Existing medium task').locator('.priority-badge')).toHaveText('Medium');

            const storedTasks = await readStoredTasks(page);
            expect(storedTasks).toHaveLength(1);
            expect(storedTasks[0].title).toBe('Existing medium task');
            expect(storedTasks[0].priority).toBe('medium');
        });
    });

    test.describe('Export tasks', () => {
        test('downloads a dated JSON file that preserves every stored task property', async ({ page }) => {
            await createTask(page, {
                title: 'Pending export task',
                description: 'Keep this description',
                priority: 'high',
                dueDate: '2026-12-31'
            });
            await createTask(page, {
                title: 'Completed export task',
                description: '',
                priority: 'low'
            });
            await page.getByRole('checkbox', { name: 'Mark Completed export task as completed' }).click();
            await expect(page.getByRole('checkbox', { name: 'Mark Completed export task as pending' })).toBeChecked();

            const storedTasks = await readStoredTasks(page);
            await openSettings(page);
            const exported = await exportTasks(page);

            expect(exported.download.suggestedFilename()).toBe(EXPECTED_EXPORT_FILENAME);
            expect(exported.tasks).toEqual(storedTasks);
            expect(exported.tasks).toHaveLength(2);
            expect(exported.tasks[0]).toEqual(expect.objectContaining({
                title: 'Pending export task',
                description: 'Keep this description',
                priority: 'high',
                dueDate: '2026-12-31',
                completed: false
            }));
            expect(exported.tasks[1]).toEqual(expect.objectContaining({
                title: 'Completed export task',
                description: '',
                priority: 'low',
                dueDate: '',
                completed: true
            }));
            expect(exported.tasks[0].id).toEqual(expect.any(String));
            expect(exported.tasks[0].createdAt).toEqual(expect.any(String));
            await expect(page.locator('#export-status')).toHaveText(
                'A JSON download of 2 tasks has started. Check your browser downloads.'
            );
        });

        test('exports every stored task even when search, filters or the current view hide some tasks', async ({ page }) => {
            await createTask(page, {
                title: 'Book dentist appointment',
                description: 'Call the clinic',
                priority: 'high'
            });
            await createTask(page, {
                title: 'Buy groceries',
                description: 'Milk and bread',
                priority: 'medium'
            });
            await createTask(page, {
                title: 'Water the plants',
                description: 'Balcony herbs',
                priority: 'low'
            });
            await page.getByRole('checkbox', { name: 'Mark Water the plants as completed' }).click();

            await page.getByLabel('Search tasks').fill('clinic');
            await page.locator('.filter-group').getByLabel('Priority').selectOption('high');
            await page.getByRole('button', { name: 'Completed', exact: true }).click();
            await expect(page.locator('#task-list .task-item')).toHaveCount(0);

            const storedTasks = await readStoredTasks(page);
            await openSettings(page);
            const exported = await exportTasks(page);

            expect(exported.tasks).toHaveLength(3);
            expect(exported.tasks.map((task) => task.title)).toEqual(storedTasks.map((task) => task.title));
            expect(exported.tasks.map((task) => task.id)).toEqual(storedTasks.map((task) => task.id));
        });

        test('exports an empty task list as a dated empty JSON array', async ({ page }) => {
            await openSettings(page);
            const exported = await exportTasks(page);

            expect(exported.download.suggestedFilename()).toBe(EXPECTED_EXPORT_FILENAME);
            expect(exported.tasks).toEqual([]);
            await expect(page.locator('#export-status')).toHaveText(
                'A JSON download of an empty task list has started. Check your browser downloads.'
            );
        });
    });

    test.describe('Import tasks', () => {
        test('imports a valid JSON file and renders the imported task', async ({ page }) => {
            const importedTask = createImportTask();

            await openSettings(page);
            await importJsonContents(page, 'valid-tasks.json', JSON.stringify([importedTask]));

            await expect(page.locator('#import-status')).toHaveText('Imported 1 task.');
            await openDashboard(page);
            await expect(page.getByRole('heading', { name: 'Imported planning task', exact: true })).toBeVisible();
            await expect(taskItem(page, 'Imported planning task').getByText('From a JSON file')).toBeVisible();
            expect(await readStoredTasks(page)).toEqual([importedTask]);
        });

        test('merges imported tasks with existing tasks and skips duplicate IDs without overwriting', async ({ page }) => {
            await createTask(page, {
                title: 'Existing task',
                description: 'Keep me',
                priority: 'medium'
            });
            const existingTasks = await readStoredTasks(page);
            const duplicateTask = createImportTask({
                id: existingTasks[0].id,
                title: 'Imported replacement',
                description: 'Should not overwrite'
            });
            const newTask = createImportTask({
                id: 'imported-2',
                title: 'Brand new imported task',
                createdAt: '2026-12-25T09:00:00.000Z'
            });

            await openSettings(page);
            await importJsonContents(
                page,
                'merge-tasks.json',
                JSON.stringify([duplicateTask, newTask])
            );

            await expect(page.locator('#import-status')).toHaveText(
                'Imported 1 task. Skipped 1 task with a duplicate ID.'
            );

            const storedTasks = await readStoredTasks(page);
            expect(storedTasks).toHaveLength(2);
            expect(storedTasks[0]).toEqual(existingTasks[0]);
            expect(storedTasks[1]).toEqual(newTask);

            await openDashboard(page);
            await expect(page.getByRole('heading', { name: 'Existing task', exact: true })).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Brand new imported task', exact: true })).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Imported replacement', exact: true })).toHaveCount(0);
        });

        test('rejects malformed JSON and leaves existing tasks unchanged', async ({ page }) => {
            allowedConsoleErrors.push('TaskFlow rejected the import file because it was not valid JSON.');
            await createTask(page, { title: 'Keep after bad JSON', priority: 'medium' });

            await openSettings(page);
            await importJsonContents(page, 'malformed.json', '{not valid json');

            await expect(page.locator('#import-status')).toHaveText(
                'The selected file is not valid JSON. Existing tasks were not changed.'
            );
            await expect(page.locator('#import-status')).toHaveClass(/is-error/);
            expect(await readStoredTasks(page)).toHaveLength(1);

            await openDashboard(page);
            await expect(page.getByRole('heading', { name: 'Keep after bad JSON', exact: true })).toBeVisible();
        });

        test('rejects an invalid task structure and leaves existing tasks unchanged', async ({ page }) => {
            allowedConsoleErrors.push('TaskFlow rejected the import file because it was not a task list.');
            await createTask(page, { title: 'Keep after invalid structure', priority: 'medium' });

            await openSettings(page);
            await importJsonContents(page, 'invalid-structure.json', JSON.stringify({ title: 'Not a list' }));

            await expect(page.locator('#import-status')).toHaveText(
                'The selected file does not contain a valid TaskFlow task list. Existing tasks were not changed.'
            );
            expect(await readStoredTasks(page)).toHaveLength(1);
        });

        test('rejects duplicate IDs within an imported file', async ({ page }) => {
            allowedConsoleErrors.push('TaskFlow rejected the import file because it contained a duplicate task ID: dup-id');
            const firstTask = createImportTask({ id: 'dup-id', title: 'First duplicate' });
            const secondTask = createImportTask({
                id: 'dup-id',
                title: 'Second duplicate',
                createdAt: '2026-12-21T09:00:00.000Z'
            });

            await openSettings(page);
            await importJsonContents(page, 'duplicate-ids.json', JSON.stringify([firstTask, secondTask]));

            await expect(page.locator('#import-status')).toHaveText(
                'The selected file does not contain a valid TaskFlow task list. Existing tasks were not changed.'
            );
            expect(await readStoredTasks(page)).toEqual([]);
            await openDashboard(page);
            await expect(page.locator('#task-list .task-item')).toHaveCount(0);
        });

        test('rejects mixed valid and invalid records without importing the valid tasks', async ({ page }) => {
            allowedConsoleErrors.push('TaskFlow rejected the import file because a task at index 1 was invalid.');
            const validTask = createImportTask({
                id: 'valid-import',
                title: 'Valid imported task'
            });
            const invalidTask = {
                id: 'invalid-import',
                title: 'Missing fields'
            };

            await openSettings(page);
            await importJsonContents(
                page,
                'mixed-tasks.json',
                JSON.stringify([validTask, invalidTask])
            );

            await expect(page.locator('#import-status')).toHaveText(
                'The selected file does not contain a valid TaskFlow task list. Existing tasks were not changed.'
            );
            expect(await readStoredTasks(page)).toEqual([]);
            await openDashboard(page);
            await expect(page.getByRole('heading', { name: 'Valid imported task', exact: true })).toHaveCount(0);
        });

        test('accepts an empty JSON array and leaves existing tasks unchanged', async ({ page }) => {
            await createTask(page, { title: 'Still here', priority: 'medium' });

            await openSettings(page);
            await importJsonContents(page, 'empty-tasks.json', '[]');

            await expect(page.locator('#import-status')).toHaveText(
                'The selected file contained no tasks. Existing tasks were not changed.'
            );
            expect(await readStoredTasks(page)).toHaveLength(1);
            await openDashboard(page);
            await expect(page.getByRole('heading', { name: 'Still here', exact: true })).toBeVisible();
        });

        test('preserves imported tasks after refreshing', async ({ page }) => {
            const importedTask = createImportTask({
                id: 'reload-import',
                title: 'Survives reload',
                completed: true
            });

            await openSettings(page);
            await importJsonContents(page, 'reload-tasks.json', JSON.stringify([importedTask]));
            await expect(page.locator('#import-status')).toHaveText('Imported 1 task.');

            await page.clock.setFixedTime(FIXED_NOW);
            await page.reload();
            await openDashboard(page);

            await expect(page.getByRole('heading', { name: 'Survives reload', exact: true })).toBeVisible();
            await expect(page.getByRole('checkbox', { name: 'Mark Survives reload as pending' })).toBeChecked();
            expect(await readStoredTasks(page)).toEqual([importedTask]);
        });
    });

    test.describe('Clear all tasks', () => {
        test.beforeEach(async ({ page }) => {
            await createTask(page, { title: 'First clear task', priority: 'medium' });
            await createTask(page, { title: 'Second clear task', priority: 'high' });
            await page.getByRole('checkbox', { name: 'Mark Second clear task as completed' }).click();
            await openSettings(page);
            await page.getByRole('radio', { name: 'Dark' }).check();
            await page.getByLabel('Default task priority').selectOption('high');
            await page.getByLabel('Default sorting').selectOption('priority');
        });

        test('opens the confirmation dialog', async ({ page }) => {
            await page.getByRole('button', { name: 'Clear all tasks' }).click();
            const dialog = page.getByRole('dialog', { name: 'Clear all tasks' });

            await expect(dialog).toBeVisible();
            await expect(dialog.getByText('This permanently removes all tasks stored in TaskFlow.')).toBeVisible();
            expect(await readStoredTasks(page)).toHaveLength(2);
        });

        test('cancels without deleting tasks', async ({ page }) => {
            await page.getByRole('button', { name: 'Clear all tasks' }).click();
            const dialog = page.getByRole('dialog', { name: 'Clear all tasks' });
            await dialog.getByRole('button', { name: 'Cancel' }).click();

            await expect(dialog).toBeHidden();
            expect(await readStoredTasks(page)).toHaveLength(2);
            await openDashboard(page);
            await expect(page.getByRole('heading', { name: 'First clear task', exact: true })).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Second clear task', exact: true })).toBeVisible();
        });

        test('dismisses the confirmation dialog with Escape without deleting tasks', async ({ page }) => {
            await page.getByRole('button', { name: 'Clear all tasks' }).click();
            const dialog = page.getByRole('dialog', { name: 'Clear all tasks' });
            await expect(dialog).toBeVisible();
            await page.keyboard.press('Escape');

            await expect(dialog).toBeHidden();
            expect(await readStoredTasks(page)).toHaveLength(2);
            await openDashboard(page);
            await expect(page.locator('#task-list .task-item')).toHaveCount(2);
        });

        test('confirms deletion and resets dashboard statistics and completion progress', async ({ page }) => {
            await page.getByRole('button', { name: 'Clear all tasks' }).click();
            const dialog = page.getByRole('dialog', { name: 'Clear all tasks' });
            await dialog.getByRole('button', { name: 'Clear all tasks' }).click();

            await expect(dialog).toBeHidden();
            await expect(page.locator('#clear-status')).toHaveText('All tasks have been cleared.');
            expect(await readStoredTasks(page)).toEqual([]);

            await openDashboard(page);
            await expect(page.locator('#task-list .task-item')).toHaveCount(0);
            await expect(page.locator('#total-tasks')).toHaveText('0');
            await expect(page.locator('#pending-tasks')).toHaveText('0');
            await expect(page.locator('#completed-tasks')).toHaveText('0');
            await expect(page.locator('#overdue-tasks')).toHaveText('0');
            await expect(page.locator('#progress-percentage')).toHaveText('0%');
            await expect(page.locator('#progress-description')).toHaveText('0 of 0 tasks completed');
        });

        test('preserves the empty task list, theme and preferences after refreshing', async ({ page }) => {
            await page.getByRole('button', { name: 'Clear all tasks' }).click();
            await page.getByRole('dialog', { name: 'Clear all tasks' })
                .getByRole('button', { name: 'Clear all tasks' })
                .click();
            await expect(page.locator('#clear-status')).toHaveText('All tasks have been cleared.');

            await page.clock.setFixedTime(FIXED_NOW);
            await page.reload();

            expect(await readStoredTasks(page)).toEqual([]);
            await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
            await expect(page.getByLabel('Sort by')).toHaveValue('priority');

            const storedPreferences = await page.evaluate((storageKey) => {
                return JSON.parse(localStorage.getItem(storageKey));
            }, PREFERENCES_STORAGE_KEY);
            expect(storedPreferences).toEqual({
                defaultPriority: 'high',
                defaultSort: 'priority'
            });
            await expect.poll(async () => {
                return page.evaluate((storageKey) => localStorage.getItem(storageKey), THEME_STORAGE_KEY);
            }).toBe('dark');

            await openDashboard(page);
            await expect(page.locator('#task-list .task-item')).toHaveCount(0);
            await expect(page.getByRole('heading', { name: 'No tasks found' })).toBeVisible();
        });
    });

    test('reports that there is nothing to clear when the task list is already empty', async ({ page }) => {
        await openSettings(page);
        await page.getByRole('button', { name: 'Clear all tasks' }).click();

        await expect(page.getByRole('dialog', { name: 'Clear all tasks' })).toBeHidden();
        await expect(page.locator('#clear-status')).toHaveText('There are no tasks to clear.');
        expect(await readStoredTasks(page)).toEqual([]);
    });
});
