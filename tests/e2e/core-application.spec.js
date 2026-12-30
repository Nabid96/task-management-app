import { expect, test } from '@playwright/test';

const FIXED_NOW = new Date(2026, 11, 30, 12, 0, 0);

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

async function openAddTaskDialog(page) {
    await page.getByRole('button', { name: '+ Add task' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add new task' });
    await expect(dialog).toBeVisible();
    return dialog;
}

async function fillTaskForm(dialog, fields) {
    if (fields.title !== undefined) {
        await dialog.getByLabel('Task title *').fill(fields.title);
    }
    if (fields.description !== undefined) {
        await dialog.getByLabel('Description').fill(fields.description);
    }
    if (fields.priority !== undefined) {
        await dialog.getByLabel('Priority').selectOption(fields.priority);
    }
    if (fields.dueDate !== undefined) {
        await dialog.getByLabel('Due date').fill(fields.dueDate);
    }
}

async function setDeterministicTime(page, time = FIXED_NOW) {
    await page.clock.setFixedTime(time);
}

async function advanceFixedClock(page) {
    const nextTime = await page.evaluate(() => Date.now() + 1000);
    await page.clock.setFixedTime(nextTime);
}

async function createTask(page, fields) {
    const dialog = await openAddTaskDialog(page);
    await fillTaskForm(dialog, fields);
    await dialog.getByRole('button', { name: 'Save task' }).click();
    await expect(dialog).toBeHidden();
    await advanceFixedClock(page);
}

function taskItem(page, title) {
    return page.getByRole('listitem').filter({
        has: page.getByRole('heading', { name: title, exact: true })
    });
}

test.describe('TaskFlow core end-to-end tests', () => {
    let runtimeErrors;

    test.beforeEach(async ({ page }) => {
        runtimeErrors = collectRuntimeErrors(page);
        await setDeterministicTime(page);
        await page.goto('/');
        await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
    });

    test.afterEach(() => {
        expect(runtimeErrors).toEqual([]);
    });

    test.describe('Task creation', () => {
        test('opens the Add task dialog and creates a task with title, description, priority and deadline', async ({ page }) => {
            await createTask(page, {
                title: 'Prepare weekly report',
                description: 'Summarise completed work',
                priority: 'high',
                dueDate: '2026-12-31'
            });

            const createdTask = taskItem(page, 'Prepare weekly report');

            await expect(createdTask).toBeVisible();
            await expect(createdTask.getByText('Summarise completed work')).toBeVisible();
            await expect(createdTask.getByText('High')).toBeVisible();
            await expect(createdTask.getByText('Due 31 Dec 2026')).toBeVisible();
            await expect(page.locator('#total-tasks')).toHaveText('1');
            await expect(page.locator('#pending-tasks')).toHaveText('1');
            await expect(page.locator('#completed-tasks')).toHaveText('0');
            await expect(page.locator('#progress-description')).toHaveText('0 of 1 tasks completed');
        });

        test('rejects an empty task title and leaves the task list unchanged', async ({ page }) => {
            const dialog = await openAddTaskDialog(page);
            await dialog.getByRole('button', { name: 'Save task' }).click();

            await expect(dialog).toBeVisible();
            await expect(page.locator('#task-list .task-item')).toHaveCount(0);
            await expect(page.getByRole('heading', { name: 'No tasks found' })).toBeVisible();
        });

        test('rejects a whitespace-only task title and keeps the dialog open', async ({ page }) => {
            const dialog = await openAddTaskDialog(page);
            await fillTaskForm(dialog, {
                title: '    ',
                description: 'Should not be saved',
                priority: 'low'
            });
            await dialog.getByRole('button', { name: 'Save task' }).click();

            await expect(dialog).toBeVisible();
            await expect(dialog.getByLabel('Task title *')).toHaveAttribute('aria-invalid', 'true');
            await expect(page.locator('#task-list .task-item')).toHaveCount(0);
        });
    });

    test.describe('Task editing', () => {
        test.beforeEach(async ({ page }) => {
            await createTask(page, {
                title: 'Original title',
                description: 'Original description',
                priority: 'low',
                dueDate: '2026-12-30'
            });
        });

        test('updates an existing task title, description, priority and deadline', async ({ page }) => {
            await page.getByRole('button', { name: 'Edit Original title' }).click();
            const dialog = page.getByRole('dialog', { name: 'Edit task' });
            await expect(dialog).toBeVisible();
            await expect(dialog.getByLabel('Task title *')).toHaveValue('Original title');

            await fillTaskForm(dialog, {
                title: 'Updated title',
                description: 'Updated description',
                priority: 'high',
                dueDate: '2027-01-05'
            });
            await dialog.getByRole('button', { name: 'Save task' }).click();
            await expect(dialog).toBeHidden();

            const updatedTask = taskItem(page, 'Updated title');
            await expect(updatedTask).toBeVisible();
            await expect(updatedTask.getByText('Updated description')).toBeVisible();
            await expect(updatedTask.getByText('High')).toBeVisible();
            await expect(updatedTask.getByText('Due 5 Jan 2027')).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Original title' })).toHaveCount(0);
        });

        test('preserves the original task when editing is cancelled', async ({ page }) => {
            await page.getByRole('button', { name: 'Edit Original title' }).click();
            const dialog = page.getByRole('dialog', { name: 'Edit task' });
            await fillTaskForm(dialog, {
                title: 'Unsaved title',
                description: 'Unsaved description',
                priority: 'high',
                dueDate: '2027-01-10'
            });
            await dialog.getByRole('button', { name: 'Cancel' }).click();
            await expect(dialog).toBeHidden();

            const originalTask = taskItem(page, 'Original title');
            await expect(originalTask).toBeVisible();
            await expect(originalTask.getByText('Original description')).toBeVisible();
            await expect(originalTask.getByText('Low')).toBeVisible();
            await expect(originalTask.getByText('Due 30 Dec 2026')).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Unsaved title' })).toHaveCount(0);
        });
    });

    test.describe('Task deletion', () => {
        test.beforeEach(async ({ page }) => {
            await createTask(page, { title: 'Task to delete', priority: 'medium' });
            await createTask(page, { title: 'Task to keep', priority: 'medium' });
        });

        test('deletes a task after the confirmation prompt is accepted', async ({ page }) => {
            page.once('dialog', async (dialog) => {
                expect(dialog.message()).toBe('Are you sure you want to delete "Task to delete"?');
                await dialog.accept();
            });

            await page.getByRole('button', { name: 'Delete Task to delete' }).click();

            await expect(page.getByRole('heading', { name: 'Task to delete' })).toHaveCount(0);
            await expect(page.getByRole('heading', { name: 'Task to keep' })).toBeVisible();
            await expect(page.locator('#total-tasks')).toHaveText('1');
        });

        test('preserves a task when deletion is cancelled', async ({ page }) => {
            page.once('dialog', async (dialog) => {
                expect(dialog.message()).toBe('Are you sure you want to delete "Task to delete"?');
                await dialog.dismiss();
            });

            await page.getByRole('button', { name: 'Delete Task to delete' }).click();

            await expect(page.getByRole('heading', { name: 'Task to delete' })).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Task to keep' })).toBeVisible();
            await expect(page.locator('#total-tasks')).toHaveText('2');
        });
    });

    test.describe('Task completion', () => {
        test.beforeEach(async ({ page }) => {
            await createTask(page, { title: 'Finish checklist', priority: 'medium' });
            await createTask(page, { title: 'Keep pending', priority: 'medium' });
        });

        test('marks a task as completed and updates dashboard statistics and progress', async ({ page }) => {
            await page.getByRole('checkbox', { name: 'Mark Finish checklist as completed' }).click();

            await expect(page.getByRole('checkbox', { name: 'Mark Finish checklist as pending' })).toBeChecked();
            await expect(taskItem(page, 'Finish checklist')).toHaveClass(/completed/);
            await expect(page.locator('#total-tasks')).toHaveText('2');
            await expect(page.locator('#pending-tasks')).toHaveText('1');
            await expect(page.locator('#completed-tasks')).toHaveText('1');
            await expect(page.locator('#progress-percentage')).toHaveText('50%');
            await expect(page.locator('#progress-description')).toHaveText('1 of 2 tasks completed');
        });

        test('marks a completed task as pending and restores the dashboard totals', async ({ page }) => {
            await page.getByRole('checkbox', { name: 'Mark Finish checklist as completed' }).click();
            await page.getByRole('checkbox', { name: 'Mark Finish checklist as pending' }).click();

            await expect(page.getByRole('checkbox', { name: 'Mark Finish checklist as completed' })).not.toBeChecked();
            await expect(taskItem(page, 'Finish checklist')).not.toHaveClass(/completed/);
            await expect(page.locator('#pending-tasks')).toHaveText('2');
            await expect(page.locator('#completed-tasks')).toHaveText('0');
            await expect(page.locator('#progress-percentage')).toHaveText('0%');
            await expect(page.locator('#progress-description')).toHaveText('0 of 2 tasks completed');
        });
    });

    test.describe('Search, filtering and sorting', () => {
        test.beforeEach(async ({ page }) => {
            await createTask(page, {
                title: 'Book dentist appointment',
                description: 'Call the clinic',
                priority: 'high',
                dueDate: '2026-12-28'
            });
            await createTask(page, {
                title: 'Buy groceries',
                description: 'Milk and bread',
                priority: 'medium',
                dueDate: '2026-12-31'
            });
            await createTask(page, {
                title: 'Water the plants',
                description: 'Balcony herbs',
                priority: 'low'
            });
        });

        test('searches tasks by title and description', async ({ page }) => {
            await page.getByLabel('Search tasks').fill('clinic');
            await expect(page.getByRole('heading', { name: 'Book dentist appointment' })).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Buy groceries' })).toHaveCount(0);

            await page.getByLabel('Search tasks').fill('GROCERIES');
            await expect(page.getByRole('heading', { name: 'Buy groceries' })).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Book dentist appointment' })).toHaveCount(0);
        });

        test('filters tasks by the selected priority', async ({ page }) => {
            await page.locator('.filter-group').getByLabel('Priority').selectOption('high');
            await expect(page.getByRole('heading', { name: 'Book dentist appointment' })).toBeVisible();
            await expect(page.locator('#task-list .task-item')).toHaveCount(1);

            await page.locator('.filter-group').getByLabel('Priority').selectOption('low');
            await expect(page.getByRole('heading', { name: 'Water the plants' })).toBeVisible();
            await expect(page.locator('#task-list .task-item')).toHaveCount(1);
        });

        test('sorts tasks with each existing Sort by option', async ({ page }) => {
            const titles = page.locator('#task-list .task-title');

            await page.getByLabel('Sort by').selectOption('newest');
            await expect(titles).toHaveText([
                'Water the plants',
                'Buy groceries',
                'Book dentist appointment'
            ]);

            await page.getByLabel('Sort by').selectOption('oldest');
            await expect(titles).toHaveText([
                'Book dentist appointment',
                'Buy groceries',
                'Water the plants'
            ]);

            await page.getByLabel('Sort by').selectOption('due-date');
            await expect(titles).toHaveText([
                'Book dentist appointment',
                'Buy groceries',
                'Water the plants'
            ]);

            await page.getByLabel('Sort by').selectOption('priority');
            await expect(titles).toHaveText([
                'Book dentist appointment',
                'Buy groceries',
                'Water the plants'
            ]);

            await page.getByLabel('Sort by').selectOption('alphabetical');
            await expect(titles).toHaveText([
                'Book dentist appointment',
                'Buy groceries',
                'Water the plants'
            ]);
        });

        test('shows the empty state when no tasks match the current search', async ({ page }) => {
            await page.getByLabel('Search tasks').fill('no-such-task');

            await expect(page.locator('#task-list .task-item')).toHaveCount(0);
            await expect(page.getByRole('heading', { name: 'No matching tasks' })).toBeVisible();
            await expect(page.getByText('No tasks match the current search or priority filter.')).toBeVisible();
        });
    });

    test.describe('Navigation', () => {
        test('navigates between Dashboard, All tasks, Pending and Completed and shows the matching tasks', async ({ page }) => {
            await createTask(page, { title: 'Pending navigation task', priority: 'medium' });
            await createTask(page, { title: 'Completed navigation task', priority: 'medium' });
            await page.getByRole('checkbox', { name: 'Mark Completed navigation task as completed' }).click();
            await expect(page.getByRole('checkbox', { name: 'Mark Completed navigation task as pending' })).toBeChecked();

            await page.getByRole('button', { name: 'All tasks', exact: true }).click();
            await expect(page.getByRole('heading', { name: 'All tasks', level: 1 })).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Pending navigation task', exact: true })).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Completed navigation task', exact: true })).toBeVisible();

            await page.getByRole('button', { name: 'Pending', exact: true }).click();
            await expect(page.getByRole('heading', { name: 'Pending', level: 1 })).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Pending navigation task', exact: true })).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Completed navigation task', exact: true })).toHaveCount(0);

            await page.getByRole('button', { name: 'Completed', exact: true }).click();
            await expect(page.getByRole('heading', { name: 'Completed', level: 1 })).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Completed navigation task', exact: true })).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Pending navigation task', exact: true })).toHaveCount(0);

            await page.getByRole('button', { name: 'Dashboard', exact: true }).click();
            await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Pending navigation task', exact: true })).toBeVisible();
            await expect(page.getByRole('heading', { name: 'Completed navigation task', exact: true })).toBeVisible();
        });
    });

    test.describe('Persistence', () => {
        test('keeps created, edited and completed tasks after a browser refresh', async ({ page }) => {
            await createTask(page, {
                title: 'Persistent task',
                description: 'Saved in the browser',
                priority: 'high',
                dueDate: '2026-12-31'
            });
            await createTask(page, {
                title: 'Task to edit',
                description: 'Before edit',
                priority: 'low'
            });

            await page.getByRole('button', { name: 'Edit Task to edit' }).click();
            const dialog = page.getByRole('dialog', { name: 'Edit task' });
            await fillTaskForm(dialog, {
                title: 'Edited persistent task',
                description: 'After edit',
                priority: 'medium',
                dueDate: '2027-01-02'
            });
            await dialog.getByRole('button', { name: 'Save task' }).click();
            await expect(dialog).toBeHidden();

            await page.getByRole('checkbox', { name: 'Mark Persistent task as completed' }).click();
            await expect(page.getByRole('checkbox', { name: 'Mark Persistent task as pending' })).toBeChecked();
            await setDeterministicTime(page);
            await page.reload();
            await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();

            await expect(page.getByRole('heading', { name: 'Persistent task', exact: true })).toBeVisible();
            await expect(page.getByRole('checkbox', { name: 'Mark Persistent task as pending' })).toBeChecked();
            await expect(taskItem(page, 'Persistent task').getByText('Saved in the browser')).toBeVisible();

            const editedTask = taskItem(page, 'Edited persistent task');
            await expect(editedTask).toBeVisible();
            await expect(editedTask.getByText('After edit')).toBeVisible();
            await expect(editedTask.getByText('Medium')).toBeVisible();
            await expect(editedTask.getByText('Due 2 Jan 2027')).toBeVisible();
            await expect(page.locator('#completed-tasks')).toHaveText('1');
            await expect(page.locator('#pending-tasks')).toHaveText('1');
        });
    });
});
