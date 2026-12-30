import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadTaskFlow, reloadTaskFlow } from '../helpers/load-taskflow.js';
import {
    FIXED_NOW,
    PREFERENCES_STORAGE_KEY,
    TASKS_STORAGE_KEY,
    THEME_STORAGE_KEY,
    createSearchAndFilterFixtures,
    createSortingFixtures,
    createTaskFixture
} from '../fixtures/tasks.js';

describe('TaskFlow Settings integration tests', () => {
    let app;

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(FIXED_NOW);
        app = loadTaskFlow();
    });

    afterEach(() => {
        if (app) {
            app.destroy();
            app = null;
        }

        vi.useRealTimers();
    });

    describe('Appearance', () => {
        it('applies and stores the Light theme when that option is selected', () => {
            app.selectTheme('light');

            expect(app.document.documentElement.getAttribute('data-theme')).toBe('light');
            expect(app.document.documentElement.getAttribute('data-theme-preference')).toBe('light');
            expect(app.getElement('#theme-light').checked).toBe(true);
            expect(app.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
        });

        it('applies and stores the Dark theme when that option is selected', () => {
            app.selectTheme('dark');

            expect(app.document.documentElement.getAttribute('data-theme')).toBe('dark');
            expect(app.document.documentElement.getAttribute('data-theme-preference')).toBe('dark');
            expect(app.getElement('#theme-dark').checked).toBe(true);
            expect(app.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
        });

        it('follows the current colour scheme when System default is selected', () => {
            app.destroy();
            app = loadTaskFlow({ prefersDark: true });
            app.selectTheme('dark');
            app.selectTheme('system');

            expect(app.document.documentElement.getAttribute('data-theme')).toBe('dark');
            expect(app.document.documentElement.getAttribute('data-theme-preference')).toBe('system');
            expect(app.getElement('#theme-system').checked).toBe(true);
            expect(app.localStorage.getItem(THEME_STORAGE_KEY)).toBe('system');
        });

        it('restores the saved theme after the application is reloaded', () => {
            app.selectTheme('dark');
            app = reloadTaskFlow(app);

            expect(app.document.documentElement.getAttribute('data-theme')).toBe('dark');
            expect(app.document.documentElement.getAttribute('data-theme-preference')).toBe('dark');
            expect(app.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
        });

        it('falls back to System default when the stored theme is invalid', () => {
            app.destroy();
            app = loadTaskFlow({
                storage: {
                    [THEME_STORAGE_KEY]: 'neon'
                }
            });

            expect(app.document.documentElement.getAttribute('data-theme-preference')).toBe('system');
            expect(app.document.documentElement.getAttribute('data-theme')).toBe('light');
            expect(app.getElement('#theme-system').checked).toBe(true);
        });

        it('updates System default when the colour scheme changes and leaves explicit themes unchanged', () => {
            app.selectTheme('system');
            app.setPrefersDark(true);

            expect(app.document.documentElement.getAttribute('data-theme')).toBe('dark');
            expect(app.document.documentElement.getAttribute('data-theme-preference')).toBe('system');

            app.selectTheme('light');
            app.setPrefersDark(false);
            app.setPrefersDark(true);

            expect(app.document.documentElement.getAttribute('data-theme')).toBe('light');
            expect(app.document.documentElement.getAttribute('data-theme-preference')).toBe('light');
        });
    });

    describe('Task preferences', () => {
        it('saves the selected default priority and restores it after reload', () => {
            app.openSettings();
            app.setValue('#default-priority', 'high', 'change');

            expect(JSON.parse(app.localStorage.getItem(PREFERENCES_STORAGE_KEY))).toEqual({
                defaultPriority: 'high',
                defaultSort: 'newest'
            });

            app = reloadTaskFlow(app);
            app.openSettings();

            expect(app.getElement('#default-priority').value).toBe('high');
        });

        it('applies the saved default priority when a new task is created', () => {
            app.openSettings();
            app.setValue('#default-priority', 'low', 'change');
            app.navigateTo('dashboard');
            app.openAddTaskModal();

            expect(app.getElement('#task-priority').value).toBe('low');

            app.fillTaskForm({
                title: 'Uses default priority',
                description: '',
                dueDate: ''
            });
            app.saveTaskForm();

            expect(app.readStoredTasks()[0].priority).toBe('low');
            expect(app.getTaskItemByTitle('Uses default priority').querySelector('.priority-badge').textContent).toBe('Low');
        });

        it('saves the selected default sorting, applies it immediately and restores it after reload', () => {
            app.destroy();
            app = loadTaskFlow({
                tasks: createSortingFixtures()
            });
            app.openSettings();
            app.setValue('#default-sort', 'alphabetical', 'change');

            expect(app.getElement('#task-sort').value).toBe('alphabetical');
            expect(JSON.parse(app.localStorage.getItem(PREFERENCES_STORAGE_KEY)).defaultSort).toBe('alphabetical');

            app.navigateTo('dashboard');
            expect(app.getVisibleTaskTitles()).toEqual([
                'alpha notes',
                'Bravo review',
                'charlie filing'
            ]);

            app = reloadTaskFlow(app);

            expect(app.getElement('#task-sort').value).toBe('alphabetical');
            expect(app.getVisibleTaskTitles()).toEqual([
                'alpha notes',
                'Bravo review',
                'charlie filing'
            ]);
        });

        it('falls back to Medium and Newest first when stored preferences are invalid', () => {
            app.destroy();
            app = loadTaskFlow({
                storage: {
                    [PREFERENCES_STORAGE_KEY]: JSON.stringify({
                        defaultPriority: 'urgent',
                        defaultSort: 'random'
                    })
                }
            });
            app.openSettings();

            expect(app.getElement('#default-priority').value).toBe('medium');
            expect(app.getElement('#default-sort').value).toBe('newest');
            expect(app.getElement('#task-sort').value).toBe('newest');
        });

        it('leaves existing tasks unchanged when default preferences change', () => {
            app.destroy();
            app = loadTaskFlow({
                tasks: [
                    createTaskFixture({
                        id: 'existing-task',
                        title: 'Existing task',
                        priority: 'medium'
                    })
                ]
            });
            app.openSettings();
            app.setValue('#default-priority', 'high', 'change');
            app.setValue('#default-sort', 'priority', 'change');

            const storedTask = app.readStoredTasks()[0];

            expect(storedTask.priority).toBe('medium');
            expect(storedTask.title).toBe('Existing task');
            expect(app.getTaskItemByTitle('Existing task').querySelector('.priority-badge').textContent).toBe('Medium');
        });
    });

    describe('Export tasks', () => {
        it('exports every task as valid JSON and preserves the stored task fields', async () => {
            const tasks = [
                createTaskFixture({
                    id: 'export-1',
                    title: 'Pending export task',
                    description: 'Keep this description',
                    priority: 'high',
                    dueDate: '2026-12-31',
                    completed: false
                }),
                createTaskFixture({
                    id: 'export-2',
                    title: 'Completed export task',
                    description: '',
                    priority: 'low',
                    dueDate: '',
                    completed: true,
                    createdAt: '2026-12-21T09:00:00.000Z'
                })
            ];

            app.destroy();
            app = loadTaskFlow({ tasks });

            const exported = await app.exportTasks();
            const parsedTasks = JSON.parse(exported.jsonText);

            expect(parsedTasks).toEqual(tasks);
            expect(exported.status).toBe('A JSON download of 2 tasks has started. Check your browser downloads.');
        });

        it('exports every stored task even when search, filters or the current view hide some tasks', async () => {
            app.destroy();
            app = loadTaskFlow({
                tasks: createSearchAndFilterFixtures()
            });
            app.setValue('#task-search', 'clinic', 'input');
            app.setValue('#priority-filter', 'high', 'change');
            app.navigateTo('completed');

            expect(app.getVisibleTaskTitles()).toEqual([]);

            const exported = await app.exportTasks();
            const parsedTasks = JSON.parse(exported.jsonText);

            expect(parsedTasks).toHaveLength(3);
            expect(parsedTasks.map((task) => task.id)).toEqual([
                'search-high',
                'search-medium',
                'search-low'
            ]);
        });

        it('exports an empty task list as an empty JSON array', async () => {
            const exported = await app.exportTasks();

            expect(JSON.parse(exported.jsonText)).toEqual([]);
            expect(exported.status).toBe(
                'A JSON download of an empty task list has started. Check your browser downloads.'
            );
        });

        it('uses the dated TaskFlow JSON filename for the download', async () => {
            const exported = await app.exportTasks();

            expect(exported.fileName).toBe('taskflow-tasks-2026-12-29.json');
        });
    });

    describe('Import tasks', () => {
        it('imports valid task data and renders the imported tasks', async () => {
            const importedTask = createTaskFixture({
                id: 'imported-1',
                title: 'Imported planning task',
                description: 'From a JSON file',
                priority: 'high',
                dueDate: '2027-01-04',
                completed: false
            });

            const status = await app.importJsonText(JSON.stringify([importedTask]));

            expect(status).toBe('Imported 1 task.');
            expect(app.getVisibleTaskTitles()).toEqual(['Imported planning task']);
            expect(app.readStoredTasks()).toEqual([importedTask]);
        });

        it('merges imported tasks with existing tasks and skips duplicate IDs', async () => {
            const existingTask = createTaskFixture({
                id: 'existing-1',
                title: 'Existing task',
                description: 'Keep me'
            });
            const duplicateTask = createTaskFixture({
                id: 'existing-1',
                title: 'Imported replacement',
                description: 'Should not overwrite'
            });
            const newTask = createTaskFixture({
                id: 'imported-2',
                title: 'Brand new imported task',
                createdAt: '2026-12-24T09:00:00.000Z'
            });

            app.destroy();
            app = loadTaskFlow({ tasks: [existingTask] });

            const status = await app.importJsonText(JSON.stringify([duplicateTask, newTask]));
            const storedTasks = app.readStoredTasks();

            expect(status).toBe('Imported 1 task. Skipped 1 task with a duplicate ID.');
            expect(storedTasks).toHaveLength(2);
            expect(storedTasks[0]).toEqual(existingTask);
            expect(storedTasks[1]).toEqual(newTask);
            expect(app.getVisibleTaskTitles()).toContain('Existing task');
            expect(app.getVisibleTaskTitles()).toContain('Brand new imported task');
            expect(app.getVisibleTaskTitles()).not.toContain('Imported replacement');
        });

        it('rejects malformed JSON without changing existing tasks', async () => {
            app.destroy();
            app = loadTaskFlow({
                tasks: [createTaskFixture({ title: 'Keep after bad JSON' })]
            });

            const status = await app.importJsonText('{not valid json');

            expect(status).toBe('The selected file is not valid JSON. Existing tasks were not changed.');
            expect(app.getElement('#import-status').classList.contains('is-error')).toBe(true);
            expect(app.readStoredTasks()).toHaveLength(1);
            expect(app.getVisibleTaskTitles()).toEqual(['Keep after bad JSON']);
        });

        it('rejects an invalid task structure without changing existing tasks', async () => {
            app.destroy();
            app = loadTaskFlow({
                tasks: [createTaskFixture({ title: 'Keep after invalid structure' })]
            });

            const status = await app.importJsonText(JSON.stringify({ title: 'Not a list' }));

            expect(status).toBe(
                'The selected file does not contain a valid TaskFlow task list. Existing tasks were not changed.'
            );
            expect(app.readStoredTasks()).toHaveLength(1);
        });

        it('rejects a file that contains duplicate IDs', async () => {
            const firstTask = createTaskFixture({ id: 'dup-id', title: 'First duplicate' });
            const secondTask = createTaskFixture({
                id: 'dup-id',
                title: 'Second duplicate',
                createdAt: '2026-12-21T09:00:00.000Z'
            });

            const status = await app.importJsonText(JSON.stringify([firstTask, secondTask]));

            expect(status).toBe(
                'The selected file does not contain a valid TaskFlow task list. Existing tasks were not changed.'
            );
            expect(app.readStoredTasks()).toEqual([]);
            expect(app.getTaskItems()).toHaveLength(0);
        });

        it('rejects a mixed valid and invalid file without importing the valid tasks', async () => {
            const validTask = createTaskFixture({
                id: 'valid-import',
                title: 'Valid imported task'
            });
            const invalidTask = {
                id: 'invalid-import',
                title: 'Missing fields'
            };

            const status = await app.importJsonText(JSON.stringify([validTask, invalidTask]));

            expect(status).toBe(
                'The selected file does not contain a valid TaskFlow task list. Existing tasks were not changed.'
            );
            expect(app.readStoredTasks()).toEqual([]);
            expect(app.getVisibleTaskTitles()).toEqual([]);
        });

        it('accepts an empty JSON array and leaves existing tasks unchanged', async () => {
            app.destroy();
            app = loadTaskFlow({
                tasks: [createTaskFixture({ title: 'Still here' })]
            });

            const status = await app.importJsonText('[]');

            expect(status).toBe('The selected file contained no tasks. Existing tasks were not changed.');
            expect(app.readStoredTasks()).toHaveLength(1);
            expect(app.getVisibleTaskTitles()).toEqual(['Still here']);
        });

        it('keeps imported tasks after the application is reloaded', async () => {
            const importedTask = createTaskFixture({
                id: 'reload-import',
                title: 'Survives reload',
                completed: true
            });

            await app.importJsonText(JSON.stringify([importedTask]));
            app = reloadTaskFlow(app);

            expect(app.getVisibleTaskTitles()).toEqual(['Survives reload']);
            expect(app.getTaskItemByTitle('Survives reload').classList.contains('completed')).toBe(true);
            expect(app.readStoredTasks()).toEqual([importedTask]);
        });

        it('keeps existing tasks when saving imported tasks fails', async () => {
            const existingTask = createTaskFixture({
                id: 'keep-on-import-failure',
                title: 'Existing before failed import'
            });
            const importedTask = createTaskFixture({
                id: 'failed-import',
                title: 'Should not be saved',
                createdAt: '2026-12-24T09:00:00.000Z'
            });

            app.destroy();
            app = loadTaskFlow({ tasks: [existingTask] });
            app.failTaskStorageWrites();

            const status = await app.importJsonText(JSON.stringify([importedTask]));

            expect(status).toBe('TaskFlow could not save the imported tasks. Existing tasks were kept.');
            expect(app.readStoredTasks()).toEqual([existingTask]);
            expect(app.getVisibleTaskTitles()).toEqual(['Existing before failed import']);
        });

        it('renders imported titles and descriptions as text rather than HTML', async () => {
            const unsafeTask = createTaskFixture({
                id: 'unsafe-import',
                title: '<img src=x onerror=alert(1)>',
                description: '<script>alert("xss")</script>'
            });

            await app.importJsonText(JSON.stringify([unsafeTask]));

            const taskItem = app.getTaskItemByTitle('<img src=x onerror=alert(1)>');

            expect(taskItem.querySelector('.task-title').textContent).toBe('<img src=x onerror=alert(1)>');
            expect(taskItem.querySelector('.task-description').textContent).toBe('<script>alert("xss")</script>');
            expect(taskItem.querySelector('img')).toBeNull();
            expect(taskItem.querySelector('script')).toBeNull();
            expect(app.document.querySelector('#task-list img')).toBeNull();
        });
    });

    describe('Clear all tasks', () => {
        beforeEach(() => {
            app.destroy();
            app = loadTaskFlow({
                tasks: [
                    createTaskFixture({
                        id: 'clear-1',
                        title: 'First clear task',
                        completed: false
                    }),
                    createTaskFixture({
                        id: 'clear-2',
                        title: 'Second clear task',
                        completed: true,
                        createdAt: '2026-12-21T09:00:00.000Z'
                    })
                ],
                storage: {
                    [THEME_STORAGE_KEY]: 'dark',
                    [PREFERENCES_STORAGE_KEY]: JSON.stringify({
                        defaultPriority: 'high',
                        defaultSort: 'priority'
                    }),
                    [TASKS_STORAGE_KEY]: JSON.stringify([
                        createTaskFixture({
                            id: 'clear-1',
                            title: 'First clear task',
                            completed: false
                        }),
                        createTaskFixture({
                            id: 'clear-2',
                            title: 'Second clear task',
                            completed: true,
                            createdAt: '2026-12-21T09:00:00.000Z'
                        })
                    ])
                }
            });
        });

        it('opens the clear confirmation dialog from Settings', () => {
            app.openSettings();
            app.click('#clear-tasks-btn');

            expect(app.getElement('#clear-modal').open).toBe(true);
            expect(app.readStoredTasks()).toHaveLength(2);
        });

        it('keeps every task when clear all is cancelled', () => {
            app.openSettings();
            app.click('#clear-tasks-btn');
            app.click('#cancel-clear-btn');

            expect(app.getElement('#clear-modal').open).toBe(false);
            expect(app.readStoredTasks()).toHaveLength(2);
            expect(app.getVisibleTaskTitles()).toHaveLength(2);
        });

        it('closes the confirmation dialog without deleting tasks', () => {
            app.openSettings();
            app.click('#clear-tasks-btn');
            app.click('#close-clear-modal-btn');

            expect(app.getElement('#clear-modal').open).toBe(false);
            expect(app.readStoredTasks()).toHaveLength(2);
        });

        it('dismisses the confirmation dialog with Escape without deleting tasks', () => {
            app.openSettings();
            app.click('#clear-tasks-btn');
            app.pressEscape('#clear-modal');

            expect(app.getElement('#clear-modal').open).toBe(false);
            expect(app.readStoredTasks()).toHaveLength(2);
        });

        it('deletes every task after confirmation and resets dashboard statistics and progress', () => {
            app.openSettings();
            app.click('#clear-tasks-btn');
            app.click('#confirm-clear-btn');

            expect(app.getElement('#clear-modal').open).toBe(false);
            expect(app.getElement('#clear-status').textContent).toBe('All tasks have been cleared.');
            expect(app.readStoredTasks()).toEqual([]);

            app.navigateTo('dashboard');

            expect(app.getTaskItems()).toHaveLength(0);
            expect(app.getElement('#total-tasks').textContent).toBe('0');
            expect(app.getElement('#pending-tasks').textContent).toBe('0');
            expect(app.getElement('#completed-tasks').textContent).toBe('0');
            expect(app.getElement('#overdue-tasks').textContent).toBe('0');
            expect(app.getElement('#progress-percentage').textContent).toBe('0%');
            expect(app.getElement('#progress-description').textContent).toBe('0 of 0 tasks completed');
        });

        it('keeps the empty task list after reloading and preserves theme and preferences', () => {
            app.openSettings();
            app.click('#clear-tasks-btn');
            app.click('#confirm-clear-btn');
            app = reloadTaskFlow(app);

            expect(app.readStoredTasks()).toEqual([]);
            expect(app.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
            expect(JSON.parse(app.localStorage.getItem(PREFERENCES_STORAGE_KEY))).toEqual({
                defaultPriority: 'high',
                defaultSort: 'priority'
            });
            expect(app.document.documentElement.getAttribute('data-theme')).toBe('dark');
            expect(app.getElement('#task-sort').value).toBe('priority');
        });

        it('reports that there is nothing to clear when the task list is already empty', () => {
            app.destroy();
            app = loadTaskFlow();
            app.openSettings();
            app.click('#clear-tasks-btn');

            expect(app.getElement('#clear-modal').open).toBe(false);
            expect(app.getElement('#clear-status').textContent).toBe('There are no tasks to clear.');
            expect(app.readStoredTasks()).toEqual([]);
        });

        it('keeps existing tasks when saving the cleared list fails', () => {
            app.failTaskStorageWrites();
            app.openSettings();
            app.click('#clear-tasks-btn');
            app.click('#confirm-clear-btn');

            expect(app.getElement('#clear-status').textContent).toBe(
                'TaskFlow could not clear your tasks. Existing tasks were kept.'
            );
            expect(app.readStoredTasks()).toHaveLength(2);
            expect(app.getVisibleTaskTitles()).toHaveLength(2);
        });
    });
});
