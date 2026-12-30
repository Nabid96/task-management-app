import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const FIXED_NOW = new Date(2026, 11, 30, 12, 0, 0);
const WCAG_22_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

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

async function createTask(page, fields) {
    await page.getByRole('button', { name: '+ Add task' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add new task' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Task title *').fill(fields.title);

    if (fields.priority !== undefined) {
        await dialog.getByLabel('Priority').selectOption(fields.priority);
    }

    await dialog.getByRole('button', { name: 'Save task' }).click();
    await expect(dialog).toBeHidden();
}

async function openSettings(page) {
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
}

async function applyTheme(page, themeName) {
    await openSettings(page);
    await page.getByRole('radio', { name: themeName }).check();
    await page.getByRole('button', { name: 'Dashboard', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
}

function formatAxeViolations(violations) {
    if (violations.length === 0) {
        return 'No axe violations.';
    }

    return violations.map((violation) => {
        const nodes = violation.nodes.map((node) => {
            const target = Array.isArray(node.target) ? node.target.join(' ') : String(node.target);
            return `    - ${target}: ${node.failureSummary || node.html}`;
        }).join('\n');

        return [
            `${violation.id} (${violation.impact}): ${violation.help}`,
            `  ${violation.helpUrl}`,
            nodes
        ].join('\n');
    }).join('\n\n');
}

async function expectNoAxeViolations(page) {
    const results = await new AxeBuilder({ page })
        .withTags(WCAG_22_AA_TAGS)
        .analyze();

    expect(results.violations, formatAxeViolations(results.violations)).toEqual([]);
}

async function tabUntil(page, locator, maximumTabs = 40) {
    for (let index = 0; index < maximumTabs; index += 1) {
        if (await locator.evaluate((element) => element === document.activeElement)) {
            return;
        }

        await page.keyboard.press('Tab');
    }

    await expect(locator).toBeFocused();
}

async function expectVisibleFocusIndicator(locator) {
    const focusStyles = await locator.evaluate((element) => {
        const styles = window.getComputedStyle(element);
        return {
            outlineStyle: styles.outlineStyle,
            outlineWidth: styles.outlineWidth,
            outlineColor: styles.outlineColor,
            boxShadow: styles.boxShadow
        };
    });

    const outlineWidth = Number.parseFloat(focusStyles.outlineWidth);
    const hasOutline = focusStyles.outlineStyle !== 'none' && outlineWidth >= 2;
    const hasShadow = focusStyles.boxShadow !== 'none';

    expect(hasOutline || hasShadow).toBe(true);
}

async function expectModalFocusTrap(page, dialogSelector) {
    const focusState = await page.evaluate((selector) => {
        const dialog = document.querySelector(selector);
        const activeElement = document.activeElement;
        const backgroundControlFocused = Boolean(
            activeElement &&
            activeElement !== document.body &&
            !dialog.contains(activeElement)
        );

        return {
            dialogOpen: dialog.open,
            inDialog: dialog.contains(activeElement),
            onBody: activeElement === document.body,
            backgroundControlFocused
        };
    }, dialogSelector);

    expect(focusState.dialogOpen).toBe(true);
    expect(focusState.backgroundControlFocused).toBe(false);
    expect(focusState.inDialog || focusState.onBody).toBe(true);
}

test.describe('TaskFlow accessibility end-to-end tests', () => {
    let runtimeErrors;

    test.beforeEach(async ({ page }) => {
        runtimeErrors = collectRuntimeErrors(page);
        await preparePage(page);
    });

    test.afterEach(() => {
        expect(runtimeErrors).toEqual([]);
    });

    test('supports keyboard-only navigation between the main views', async ({ page }) => {
        const dashboardButton = page.getByRole('button', { name: 'Dashboard', exact: true });
        await tabUntil(page, dashboardButton);
        await expect(dashboardButton).toBeFocused();
        await expectVisibleFocusIndicator(dashboardButton);

        await page.keyboard.press('Tab');
        const allTasksButton = page.getByRole('button', { name: 'All tasks', exact: true });
        await expect(allTasksButton).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page.getByRole('heading', { name: 'All tasks', level: 1 })).toBeVisible();
        await expect(allTasksButton).toHaveAttribute('aria-current', 'true');
        await expect(dashboardButton).not.toHaveAttribute('aria-current', 'true');

        await tabUntil(page, page.getByRole('button', { name: 'Pending', exact: true }));
        await page.keyboard.press('Enter');
        await expect(page.getByRole('heading', { name: 'Pending', level: 1 })).toBeVisible();

        await tabUntil(page, page.getByRole('button', { name: 'Completed', exact: true }));
        await page.keyboard.press(' ');
        await expect(page.getByRole('heading', { name: 'Completed', level: 1 })).toBeVisible();

        await tabUntil(page, page.getByRole('button', { name: 'Settings', exact: true }));
        await page.keyboard.press('Enter');
        await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
        await expect(page.getByRole('button', { name: '+ Add task' })).toBeHidden();
    });

    test('exposes accessible names and associated labels for core controls', async ({ page }) => {
        await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Dashboard', exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: 'All tasks', exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Pending', exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Completed', exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: '+ Add task' })).toBeVisible();
        await expect(page.getByLabel('Search tasks')).toBeVisible();
        await expect(page.locator('.filter-group').getByLabel('Priority')).toBeVisible();
        await expect(page.getByLabel('Sort by')).toBeVisible();

        await createTask(page, { title: 'Accessible task', priority: 'medium' });
        await expect(page.getByRole('checkbox', { name: 'Mark Accessible task as completed' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Edit Accessible task' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Delete Accessible task' })).toBeVisible();

        await page.getByRole('button', { name: '+ Add task' }).click();
        const dialog = page.getByRole('dialog', { name: 'Add new task' });
        await expect(dialog.getByLabel('Task title *')).toBeVisible();
        await expect(dialog.getByLabel('Description')).toBeVisible();
        await expect(dialog.getByLabel('Priority')).toBeVisible();
        await expect(dialog.getByLabel('Due date')).toBeVisible();
        await expect(dialog.getByRole('button', { name: 'Close task form' })).toBeVisible();
        await dialog.getByRole('button', { name: 'Cancel' }).click();

        await openSettings(page);
        await expect(page.getByRole('radio', { name: 'Light' })).toBeVisible();
        await expect(page.getByRole('radio', { name: 'Dark' })).toBeVisible();
        await expect(page.getByRole('radio', { name: 'System default' })).toBeVisible();
        await expect(page.getByLabel('Default task priority')).toBeVisible();
        await expect(page.getByLabel('Default sorting')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Export tasks' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Import tasks' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Clear all tasks' })).toBeVisible();
        await expect(page.locator('#export-status')).toHaveAttribute('aria-live', 'polite');
        await expect(page.locator('#import-status')).toHaveAttribute('aria-live', 'polite');
        await expect(page.locator('#clear-status')).toHaveAttribute('aria-live', 'polite');
    });

    test('shows a visible focus indicator on keyboard-focused form controls', async ({ page }) => {
        const searchField = page.getByLabel('Search tasks');
        await tabUntil(page, searchField);
        await expect(searchField).toBeFocused();
        await expectVisibleFocusIndicator(searchField);

        await page.getByRole('button', { name: '+ Add task' }).click();
        const titleField = page.getByRole('dialog', { name: 'Add new task' }).getByLabel('Task title *');
        await expect(titleField).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab');
        await expect(titleField).toBeFocused();
        await expectVisibleFocusIndicator(titleField);
    });

    test('activates Add task from the keyboard and reports invalid titles with aria-invalid', async ({ page }) => {
        await tabUntil(page, page.getByRole('button', { name: '+ Add task' }));
        await page.keyboard.press('Enter');

        const dialog = page.getByRole('dialog', { name: 'Add new task' });
        await expect(dialog).toBeVisible();
        await expect(dialog.getByLabel('Task title *')).toBeFocused();

        await dialog.getByLabel('Task title *').fill('    ');
        await dialog.getByRole('button', { name: 'Save task' }).click();
        await expect(dialog).toBeVisible();
        await expect(dialog.getByLabel('Task title *')).toHaveAttribute('aria-invalid', 'true');
        await expect(dialog.getByLabel('Task title *')).toBeFocused();
    });

    test('completes a task with the Space key', async ({ page }) => {
        await createTask(page, { title: 'Keyboard completion task', priority: 'medium' });

        const checkbox = page.getByRole('checkbox', { name: 'Mark Keyboard completion task as completed' });
        await tabUntil(page, checkbox);
        await expect(checkbox).toBeFocused();
        await page.keyboard.press(' ');

        await expect(page.getByRole('checkbox', { name: 'Mark Keyboard completion task as pending' })).toBeChecked();
        await expect(page.locator('#completed-tasks')).toHaveText('1');
    });

    test('manages focus for the Add task dialog, including trapping and Escape restoration', async ({ page }) => {
        const addTaskButton = page.getByRole('button', { name: '+ Add task' });
        await addTaskButton.click();

        const dialog = page.getByRole('dialog', { name: 'Add new task' });
        await expect(dialog).toBeVisible();
        await expect(dialog.getByLabel('Task title *')).toBeFocused();

        for (let index = 0; index < 12; index += 1) {
            await page.keyboard.press('Tab');
            await expectModalFocusTrap(page, '#task-modal');
        }

        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(addTaskButton).toBeFocused();
    });

    test('manages focus for the Edit task dialog and restores focus to the Edit button', async ({ page }) => {
        await createTask(page, { title: 'Editable accessibility task', priority: 'medium' });

        const editButton = page.getByRole('button', { name: 'Edit Editable accessibility task' });
        await editButton.click();

        const dialog = page.getByRole('dialog', { name: 'Edit task' });
        await expect(dialog).toBeVisible();
        await expect(dialog.getByLabel('Task title *')).toBeFocused();
        await expect(dialog.getByLabel('Task title *')).toHaveValue('Editable accessibility task');

        for (let index = 0; index < 12; index += 1) {
            await page.keyboard.press('Tab');
            await expectModalFocusTrap(page, '#task-modal');
        }

        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(editButton).toBeFocused();
    });

    test('manages focus for the Clear all tasks dialog, including trapping, Escape dismissal and restoration', async ({ page }) => {
        await createTask(page, { title: 'Task kept after Escape', priority: 'medium' });
        await openSettings(page);

        const clearButton = page.getByRole('button', { name: 'Clear all tasks' });
        await clearButton.click();

        const dialog = page.getByRole('dialog', { name: 'Clear all tasks' });
        await expect(dialog).toBeVisible();
        await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
        await expect(dialog).toHaveAttribute('aria-describedby', 'clear-modal-description');

        for (let index = 0; index < 8; index += 1) {
            await page.keyboard.press('Tab');
            await expectModalFocusTrap(page, '#clear-modal');
        }

        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(clearButton).toBeFocused();
        await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();

        await page.getByRole('button', { name: 'Dashboard', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Task kept after Escape', exact: true })).toBeVisible();
    });

    test.describe('Axe WCAG 2.2 AA scans', () => {
        for (const theme of [
            { name: 'Light', preference: 'light' },
            { name: 'Dark', preference: 'dark' }
        ]) {
            test(`reports no WCAG 2.2 AA violations on the empty Dashboard in the ${theme.preference} theme`, async ({ page }) => {
                await applyTheme(page, theme.name);
                await expect(page.locator('html')).toHaveAttribute('data-theme', theme.preference);
                await expectNoAxeViolations(page);
            });

            test(`reports no WCAG 2.2 AA violations on a populated task list in the ${theme.preference} theme`, async ({ page }) => {
                await createTask(page, { title: 'Pending axe task', priority: 'high' });
                await createTask(page, { title: 'Completed axe task', priority: 'low' });
                await page.getByRole('checkbox', { name: 'Mark Completed axe task as completed' }).click();
                await applyTheme(page, theme.name);
                await page.getByRole('button', { name: 'All tasks', exact: true }).click();
                await expect(page.getByRole('heading', { name: 'All tasks', level: 1 })).toBeVisible();
                await expectNoAxeViolations(page);
            });

            test(`reports no WCAG 2.2 AA violations on Settings in the ${theme.preference} theme`, async ({ page }) => {
                await applyTheme(page, theme.name);
                await openSettings(page);
                await expectNoAxeViolations(page);
            });

            test(`reports no WCAG 2.2 AA violations with the Add task dialog open in the ${theme.preference} theme`, async ({ page }) => {
                await applyTheme(page, theme.name);
                await page.getByRole('button', { name: '+ Add task' }).click();
                await expect(page.getByRole('dialog', { name: 'Add new task' })).toBeVisible();
                await expectNoAxeViolations(page);
            });

            test(`reports no WCAG 2.2 AA violations with the Edit task dialog open in the ${theme.preference} theme`, async ({ page }) => {
                await createTask(page, { title: 'Axe edit task', priority: 'medium' });
                await applyTheme(page, theme.name);
                await page.getByRole('button', { name: 'Edit Axe edit task' }).click();
                await expect(page.getByRole('dialog', { name: 'Edit task' })).toBeVisible();
                await expectNoAxeViolations(page);
            });

            test(`reports no WCAG 2.2 AA violations with the Clear all tasks dialog open in the ${theme.preference} theme`, async ({ page }) => {
                await createTask(page, { title: 'Axe clear task', priority: 'medium' });
                await applyTheme(page, theme.name);
                await openSettings(page);
                await page.getByRole('button', { name: 'Clear all tasks' }).click();
                await expect(page.getByRole('dialog', { name: 'Clear all tasks' })).toBeVisible();
                await expectNoAxeViolations(page);
            });
        }
    });
});
