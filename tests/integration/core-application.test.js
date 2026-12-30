import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadTaskFlow, reloadTaskFlow } from '../helpers/load-taskflow.js';
import {
    FIXED_NOW,
    TASKS_STORAGE_KEY,
    createOverdueFixtures,
    createSearchAndFilterFixtures,
    createSortingFixtures,
    createTaskFixture
} from '../fixtures/tasks.js';

describe('TaskFlow core application integration tests', () => {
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

    describe('Application initialisation', () => {
        it('starts with an empty dashboard when localStorage has no saved tasks', () => {
            expect(app.getElement('#page-title').textContent).toBe('Dashboard');
            expect(app.getElement('#total-tasks').textContent).toBe('0');
            expect(app.getElement('#pending-tasks').textContent).toBe('0');
            expect(app.getElement('#completed-tasks').textContent).toBe('0');
            expect(app.getElement('#overdue-tasks').textContent).toBe('0');
            expect(app.getElement('#progress-percentage').textContent).toBe('0%');
            expect(app.getElement('#progress-description').textContent).toBe('0 of 0 tasks completed');
            expect(app.getTaskItems()).toHaveLength(0);
            expect(app.getElement('#empty-state').hidden).toBe(false);
            expect(app.getElement('#empty-state h3').textContent).toBe('No tasks found');
            expect(app.localStorage.getItem(TASKS_STORAGE_KEY)).toBeNull();
        });

        it('loads previously saved tasks into the list and dashboard', () => {
            app.destroy();
            app = loadTaskFlow({
                tasks: [
                    createTaskFixture({
                        id: 'saved-1',
                        title: 'Saved pending task',
                        completed: false
                    }),
                    createTaskFixture({
                        id: 'saved-2',
                        title: 'Saved completed task',
                        completed: true,
                        createdAt: '2026-12-21T09:00:00.000Z'
                    })
                ]
            });

            expect(app.getVisibleTaskTitles()).toEqual([
                'Saved completed task',
                'Saved pending task'
            ]);
            expect(app.getElement('#total-tasks').textContent).toBe('2');
            expect(app.getElement('#pending-tasks').textContent).toBe('1');
            expect(app.getElement('#completed-tasks').textContent).toBe('1');
            expect(app.getElement('#empty-state').hidden).toBe(true);
        });

        it('initialises event handlers only once so a single save creates one task', () => {
            app.addTask({
                title: 'Initialise once',
                description: '',
                priority: 'medium',
                dueDate: ''
            });

            expect(app.getVisibleTaskTitles()).toEqual(['Initialise once']);
            expect(app.readStoredTasks()).toHaveLength(1);
        });
    });

    describe('Adding tasks', () => {
        it('adds a valid task through the task form and shows it in the list', () => {
            app.addTask({
                title: '  Write meeting notes  ',
                description: '  Capture actions  ',
                priority: 'high',
                dueDate: '2026-12-31'
            });

            const taskItem = app.getTaskItemByTitle('Write meeting notes');

            expect(app.getElement('#task-modal').open).toBe(false);
            expect(taskItem.querySelector('.task-description').textContent).toBe('Capture actions');
            expect(taskItem.querySelector('.priority-badge').textContent).toBe('High');
            expect(taskItem.querySelector('.task-meta').textContent).toContain('Due 31 Dec 2026');
            expect(app.getElement('#empty-state').hidden).toBe(true);
            expect(app.getElement('#total-tasks').textContent).toBe('1');
        });

        it('rejects an empty task title and leaves the task list unchanged', () => {
            app.openAddTaskModal();
            app.fillTaskForm({
                title: '',
                description: 'Should not be saved',
                priority: 'medium',
                dueDate: ''
            });
            app.saveTaskForm();

            expect(app.getTaskItems()).toHaveLength(0);
            expect(app.readStoredTasks()).toHaveLength(0);
            expect(app.getElement('#task-modal').open).toBe(true);
        });

        it('rejects a whitespace-only task title and shows validation feedback', () => {
            app.openAddTaskModal();
            app.fillTaskForm({
                title: '    ',
                description: 'Should not be saved',
                priority: 'low',
                dueDate: ''
            });
            app.saveTaskForm();

            const titleField = app.getElement('#task-title');

            expect(app.getTaskItems()).toHaveLength(0);
            expect(app.readStoredTasks()).toHaveLength(0);
            expect(titleField.getAttribute('aria-invalid')).toBe('true');
            expect(titleField.validationMessage).toBe('Please enter a task title.');
            expect(app.getElement('#task-modal').open).toBe(true);
        });
    });

    describe('Editing tasks', () => {
        beforeEach(() => {
            app.destroy();
            app = loadTaskFlow({
                tasks: [
                    createTaskFixture({
                        id: 'edit-task',
                        title: 'Original title',
                        description: 'Original description',
                        priority: 'low',
                        dueDate: '2026-12-30'
                    })
                ]
            });
        });

        it('updates an existing task through the edit form', () => {
            app.getTaskItemByTitle('Original title').querySelector('.edit-btn').click();

            expect(app.getElement('#modal-title').textContent).toBe('Edit task');
            expect(app.getElement('#task-title').value).toBe('Original title');

            app.fillTaskForm({
                title: 'Updated title',
                description: 'Updated description',
                priority: 'high',
                dueDate: '2027-01-05'
            });
            app.saveTaskForm();

            const updatedItem = app.getTaskItemByTitle('Updated title');
            const storedTasks = app.readStoredTasks();

            expect(app.getVisibleTaskTitles()).toEqual(['Updated title']);
            expect(updatedItem.querySelector('.task-description').textContent).toBe('Updated description');
            expect(updatedItem.querySelector('.priority-badge').textContent).toBe('High');
            expect(storedTasks).toHaveLength(1);
            expect(storedTasks[0].id).toBe('edit-task');
            expect(storedTasks[0].title).toBe('Updated title');
            expect(storedTasks[0].completed).toBe(false);
            expect(storedTasks[0].createdAt).toBe('2026-12-20T09:00:00.000Z');
        });

        it('cancels editing without changing the stored task', () => {
            app.getTaskItemByTitle('Original title').querySelector('.edit-btn').click();
            app.fillTaskForm({
                title: 'Unsaved title',
                description: 'Unsaved description',
                priority: 'high',
                dueDate: '2027-01-10'
            });
            app.click('#cancel-task-btn');

            const storedTasks = app.readStoredTasks();

            expect(app.getElement('#task-modal').open).toBe(false);
            expect(app.getVisibleTaskTitles()).toEqual(['Original title']);
            expect(storedTasks[0].title).toBe('Original title');
            expect(storedTasks[0].description).toBe('Original description');
            expect(storedTasks[0].priority).toBe('low');
            expect(storedTasks[0].dueDate).toBe('2026-12-30');
        });
    });

    describe('Deleting tasks', () => {
        beforeEach(() => {
            app.destroy();
            app = loadTaskFlow({
                tasks: [
                    createTaskFixture({
                        id: 'delete-task',
                        title: 'Task to delete'
                    }),
                    createTaskFixture({
                        id: 'keep-task',
                        title: 'Task to keep',
                        createdAt: '2026-12-21T09:00:00.000Z'
                    })
                ]
            });
        });

        it('deletes a task after the confirmation prompt is accepted', () => {
            app.setConfirmResult(true);
            app.getTaskItemByTitle('Task to delete').querySelector('.delete-btn').click();

            expect(app.getVisibleTaskTitles()).toEqual(['Task to keep']);
            expect(app.readStoredTasks().map((task) => task.id)).toEqual(['keep-task']);
            expect(app.getElement('#total-tasks').textContent).toBe('1');
        });

        it('keeps a task when deletion is cancelled', () => {
            app.setConfirmResult(false);
            app.getTaskItemByTitle('Task to delete').querySelector('.delete-btn').click();

            expect(app.getVisibleTaskTitles()).toEqual(['Task to keep', 'Task to delete']);
            expect(app.readStoredTasks()).toHaveLength(2);
        });
    });

    describe('Task completion', () => {
        beforeEach(() => {
            app.destroy();
            app = loadTaskFlow({
                tasks: [
                    createTaskFixture({
                        id: 'complete-task',
                        title: 'Finish checklist',
                        completed: false
                    }),
                    createTaskFixture({
                        id: 'pending-task',
                        title: 'Keep pending',
                        completed: false,
                        createdAt: '2026-12-21T09:00:00.000Z'
                    })
                ]
            });
        });

        it('marks a task as completed when its checkbox is selected', () => {
            const checkbox = app.getTaskItemByTitle('Finish checklist').querySelector('.task-checkbox');
            checkbox.click();

            const completedItem = app.getTaskItemByTitle('Finish checklist');
            const storedTask = app.readStoredTasks().find((task) => task.id === 'complete-task');

            expect(completedItem.classList.contains('completed')).toBe(true);
            expect(completedItem.querySelector('.task-checkbox').checked).toBe(true);
            expect(storedTask.completed).toBe(true);
            expect(app.getElement('#completed-tasks').textContent).toBe('1');
            expect(app.getElement('#pending-tasks').textContent).toBe('1');
        });

        it('marks a completed task as pending when its checkbox is cleared', () => {
            app.getTaskItemByTitle('Finish checklist').querySelector('.task-checkbox').click();
            app.getTaskItemByTitle('Finish checklist').querySelector('.task-checkbox').click();

            const pendingItem = app.getTaskItemByTitle('Finish checklist');
            const storedTask = app.readStoredTasks().find((task) => task.id === 'complete-task');

            expect(pendingItem.classList.contains('completed')).toBe(false);
            expect(pendingItem.querySelector('.task-checkbox').checked).toBe(false);
            expect(storedTask.completed).toBe(false);
            expect(app.getElement('#completed-tasks').textContent).toBe('0');
            expect(app.getElement('#pending-tasks').textContent).toBe('2');
        });
    });

    describe('Dashboard statistics and progress', () => {
        it('updates dashboard statistics after tasks are added and completed', () => {
            app.destroy();
            app = loadTaskFlow({
                tasks: [
                    createTaskFixture({
                        id: 'stat-1',
                        title: 'Pending task',
                        completed: false,
                        dueDate: ''
                    }),
                    createTaskFixture({
                        id: 'stat-2',
                        title: 'Second pending task',
                        completed: false,
                        dueDate: '',
                        createdAt: '2026-12-21T09:00:00.000Z'
                    })
                ]
            });

            expect(app.getElement('#total-tasks').textContent).toBe('2');
            expect(app.getElement('#pending-tasks').textContent).toBe('2');
            expect(app.getElement('#completed-tasks').textContent).toBe('0');

            app.getTaskItemByTitle('Pending task').querySelector('.task-checkbox').click();

            expect(app.getElement('#total-tasks').textContent).toBe('2');
            expect(app.getElement('#pending-tasks').textContent).toBe('1');
            expect(app.getElement('#completed-tasks').textContent).toBe('1');
        });

        it('updates completion progress from the stored tasks', () => {
            app.destroy();
            app = loadTaskFlow({
                tasks: [
                    createTaskFixture({
                        id: 'progress-1',
                        title: 'First progress task',
                        completed: true,
                        dueDate: ''
                    }),
                    createTaskFixture({
                        id: 'progress-2',
                        title: 'Second progress task',
                        completed: false,
                        dueDate: '',
                        createdAt: '2026-12-21T09:00:00.000Z'
                    }),
                    createTaskFixture({
                        id: 'progress-3',
                        title: 'Third progress task',
                        completed: false,
                        dueDate: '',
                        createdAt: '2026-12-22T09:00:00.000Z'
                    })
                ]
            });

            expect(app.getElement('#progress-percentage').textContent).toBe('33%');
            expect(app.getElement('#completion-progress').value).toBe(33);
            expect(app.getElement('#progress-description').textContent).toBe('1 of 3 tasks completed');

            app.getTaskItemByTitle('Second progress task').querySelector('.task-checkbox').click();

            expect(app.getElement('#progress-percentage').textContent).toBe('67%');
            expect(app.getElement('#progress-description').textContent).toBe('2 of 3 tasks completed');
        });

        it('counts only incomplete tasks whose due date is before today as overdue', () => {
            app.destroy();
            app = loadTaskFlow({
                tasks: createOverdueFixtures()
            });

            expect(app.getElement('#overdue-tasks').textContent).toBe('1');
            expect(app.getElement('#pending-tasks').textContent).toBe('4');
            expect(app.getElement('#completed-tasks').textContent).toBe('1');
            expect(app.getElement('#total-tasks').textContent).toBe('5');
        });
    });

    describe('Search, filter, navigation and sorting', () => {
        beforeEach(() => {
            app.destroy();
            app = loadTaskFlow({
                tasks: createSearchAndFilterFixtures()
            });
        });

        it('searches tasks by title and description', () => {
            app.setValue('#task-search', 'clinic', 'input');

            expect(app.getVisibleTaskTitles()).toEqual(['Book dentist appointment']);

            app.setValue('#task-search', 'GROCERIES', 'input');

            expect(app.getVisibleTaskTitles()).toEqual(['Buy groceries']);
        });

        it('filters tasks by the selected priority', () => {
            app.setValue('#priority-filter', 'high', 'change');

            expect(app.getVisibleTaskTitles()).toEqual(['Book dentist appointment']);

            app.setValue('#priority-filter', 'low', 'change');

            expect(app.getVisibleTaskTitles()).toEqual(['Water the plants']);
        });

        it('navigates between All tasks, Pending and Completed views', () => {
            app.navigateTo('all');

            expect(app.getElement('#page-title').textContent).toBe('All tasks');
            expect(app.getVisibleTaskTitles()).toHaveLength(3);

            app.navigateTo('pending');

            expect(app.getElement('#page-title').textContent).toBe('Pending');
            expect(app.getVisibleTaskTitles()).toEqual([
                'Buy groceries',
                'Book dentist appointment'
            ]);

            app.navigateTo('completed');

            expect(app.getElement('#page-title').textContent).toBe('Completed');
            expect(app.getVisibleTaskTitles()).toEqual(['Water the plants']);
        });

        it('shows the matching empty state when search or filters hide every task', () => {
            app.setValue('#task-search', 'no-such-task', 'input');

            expect(app.getTaskItems()).toHaveLength(0);
            expect(app.getElement('#empty-state').hidden).toBe(false);
            expect(app.getElement('#empty-state h3').textContent).toBe('No matching tasks');
            expect(app.getElement('#empty-state p').textContent).toBe(
                'No tasks match the current search or priority filter.'
            );
        });

        it('shows view-specific empty states for pending and completed lists', () => {
            app.destroy();
            app = loadTaskFlow({
                tasks: [
                    createTaskFixture({
                        id: 'only-completed',
                        title: 'Already finished',
                        completed: true,
                        dueDate: ''
                    })
                ]
            });

            app.navigateTo('pending');

            expect(app.getElement('#empty-state h3').textContent).toBe('No pending tasks');
            expect(app.getElement('#empty-state p').textContent).toBe(
                'You have no incomplete tasks right now.'
            );

            app.destroy();
            app = loadTaskFlow({
                tasks: [
                    createTaskFixture({
                        id: 'only-pending',
                        title: 'Still open',
                        completed: false,
                        dueDate: ''
                    })
                ]
            });

            app.navigateTo('completed');

            expect(app.getElement('#empty-state h3').textContent).toBe('No completed tasks');
            expect(app.getElement('#empty-state p').textContent).toBe(
                'Complete a task to see it here.'
            );
        });
    });

    describe('Task sorting', () => {
        beforeEach(() => {
            app.destroy();
            app = loadTaskFlow({
                tasks: createSortingFixtures()
            });
        });

        it('sorts tasks with each existing Sort by option', () => {
            app.setValue('#task-sort', 'newest', 'change');
            expect(app.getVisibleTaskTitles()).toEqual([
                'charlie filing',
                'Bravo review',
                'alpha notes'
            ]);

            app.setValue('#task-sort', 'oldest', 'change');
            expect(app.getVisibleTaskTitles()).toEqual([
                'alpha notes',
                'Bravo review',
                'charlie filing'
            ]);

            app.setValue('#task-sort', 'due-date', 'change');
            expect(app.getVisibleTaskTitles()).toEqual([
                'Bravo review',
                'charlie filing',
                'alpha notes'
            ]);

            app.setValue('#task-sort', 'priority', 'change');
            expect(app.getVisibleTaskTitles()).toEqual([
                'Bravo review',
                'charlie filing',
                'alpha notes'
            ]);

            app.setValue('#task-sort', 'alphabetical', 'change');
            expect(app.getVisibleTaskTitles()).toEqual([
                'alpha notes',
                'Bravo review',
                'charlie filing'
            ]);
        });
    });

    describe('Persistence', () => {
        it('saves task changes to localStorage after a task is created', () => {
            app.addTask({
                title: 'Persist this task',
                description: 'Saved immediately',
                priority: 'medium',
                dueDate: '2026-12-30'
            });

            const storedTasks = app.readStoredTasks();

            expect(storedTasks).toHaveLength(1);
            expect(storedTasks[0].title).toBe('Persist this task');
            expect(storedTasks[0].description).toBe('Saved immediately');
            expect(storedTasks[0].priority).toBe('medium');
            expect(storedTasks[0].dueDate).toBe('2026-12-30');
            expect(storedTasks[0].completed).toBe(false);
            expect(typeof storedTasks[0].id).toBe('string');
            expect(storedTasks[0].id.length).toBeGreaterThan(0);
        });

        it('reloads previously saved task data in a new application window', () => {
            app.addTask({
                title: 'Reload saved task',
                description: 'Should survive reload',
                priority: 'high',
                dueDate: ''
            });
            app.getTaskItemByTitle('Reload saved task').querySelector('.task-checkbox').click();

            app = reloadTaskFlow(app);

            const restoredItem = app.getTaskItemByTitle('Reload saved task');

            expect(app.getVisibleTaskTitles()).toEqual(['Reload saved task']);
            expect(restoredItem.classList.contains('completed')).toBe(true);
            expect(app.getElement('#completed-tasks').textContent).toBe('1');
            expect(app.readStoredTasks()[0].description).toBe('Should survive reload');
        });
    });
});
