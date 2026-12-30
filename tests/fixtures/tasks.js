/*
 * Test fixtures stay separate from production storage keys and
 * sample data in script.js. Each helper returns a fresh copy so
 * tests cannot mutate shared objects.
 */

export const FIXED_NOW = new Date(2026, 11, 29, 12, 0, 0);

export const TASKS_STORAGE_KEY = 'taskflow-tasks';
export const THEME_STORAGE_KEY = 'taskflow-theme';
export const PREFERENCES_STORAGE_KEY = 'taskflow-preferences';

export function createTaskFixture(overrides = {}) {
    return {
        id: 'fixture-task-1',
        title: 'Prepare weekly report',
        description: 'Summarise completed work',
        priority: 'medium',
        dueDate: '2026-12-30',
        completed: false,
        createdAt: '2026-12-20T09:00:00.000Z',
        ...overrides
    };
}

export function createSortingFixtures() {
    return [
        createTaskFixture({
            id: 'sort-alpha',
            title: 'alpha notes',
            description: '',
            priority: 'low',
            dueDate: '',
            completed: false,
            createdAt: '2026-12-21T10:00:00.000Z'
        }),
        createTaskFixture({
            id: 'sort-bravo',
            title: 'Bravo review',
            description: 'Priority check',
            priority: 'high',
            dueDate: '2026-12-28',
            completed: false,
            createdAt: '2026-12-22T10:00:00.000Z'
        }),
        createTaskFixture({
            id: 'sort-charlie',
            title: 'charlie filing',
            description: '',
            priority: 'medium',
            dueDate: '2026-12-31',
            completed: true,
            createdAt: '2026-12-23T10:00:00.000Z'
        })
    ];
}

export function createSearchAndFilterFixtures() {
    return [
        createTaskFixture({
            id: 'search-high',
            title: 'Book dentist appointment',
            description: 'Call the clinic',
            priority: 'high',
            dueDate: '2026-12-30',
            completed: false,
            createdAt: '2026-12-21T08:00:00.000Z'
        }),
        createTaskFixture({
            id: 'search-medium',
            title: 'Buy groceries',
            description: 'Milk and bread',
            priority: 'medium',
            dueDate: '',
            completed: false,
            createdAt: '2026-12-22T08:00:00.000Z'
        }),
        createTaskFixture({
            id: 'search-low',
            title: 'Water the plants',
            description: 'Balcony herbs',
            priority: 'low',
            dueDate: '',
            completed: true,
            createdAt: '2026-12-23T08:00:00.000Z'
        })
    ];
}

export function createOverdueFixtures() {
    return [
        createTaskFixture({
            id: 'overdue-pending',
            title: 'Submit tax return',
            description: '',
            priority: 'high',
            dueDate: '2026-12-28',
            completed: false,
            createdAt: '2026-12-18T08:00:00.000Z'
        }),
        createTaskFixture({
            id: 'due-today',
            title: 'Send status update',
            description: '',
            priority: 'medium',
            dueDate: '2026-12-29',
            completed: false,
            createdAt: '2026-12-19T08:00:00.000Z'
        }),
        createTaskFixture({
            id: 'future-task',
            title: 'Plan January sprint',
            description: '',
            priority: 'low',
            dueDate: '2026-12-31',
            completed: false,
            createdAt: '2026-12-20T08:00:00.000Z'
        }),
        createTaskFixture({
            id: 'completed-overdue-date',
            title: 'Archive old invoices',
            description: '',
            priority: 'medium',
            dueDate: '2026-12-01',
            completed: true,
            createdAt: '2026-12-10T08:00:00.000Z'
        }),
        createTaskFixture({
            id: 'no-due-date',
            title: 'Read design notes',
            description: '',
            priority: 'low',
            dueDate: '',
            completed: false,
            createdAt: '2026-12-21T08:00:00.000Z'
        })
    ];
}
