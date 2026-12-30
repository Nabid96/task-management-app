import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    DEFAULT_PRIORITY,
    DEFAULT_SORT,
    createTaskFromStoredData,
    getTodayDateString,
    getValidImportedTasks,
    getValidStoredPreferences,
    getValidStoredTasks,
    isTaskOverdue,
    isValidStoredDueDate
} from '../../taskflow-helpers.js';

const TODAY = '2026-12-29';

function createValidStoredTask(overrides = {}) {
    return {
        id: 'unit-task-1',
        title: 'Prepare weekly report',
        description: 'Summarise completed work',
        priority: 'medium',
        dueDate: '2026-12-30',
        completed: false,
        createdAt: '2026-12-20T09:00:00.000Z',
        ...overrides
    };
}

describe('TaskFlow helper unit tests', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    describe('isValidStoredDueDate', () => {
        it('accepts a real YYYY-MM-DD calendar date', () => {
            expect(isValidStoredDueDate('2026-12-29')).toBe(true);
            expect(isValidStoredDueDate('2026-01-01')).toBe(true);
        });

        it('accepts an empty date because a due date is optional', () => {
            expect(isValidStoredDueDate('')).toBe(true);
        });

        it('rejects invalid date formats', () => {
            expect(isValidStoredDueDate('29-12-2026')).toBe(false);
            expect(isValidStoredDueDate('2026/12/29')).toBe(false);
            expect(isValidStoredDueDate('2026-12-29T00:00:00.000Z')).toBe(false);
            expect(isValidStoredDueDate('2026-2-09')).toBe(false);
        });

        it('rejects impossible calendar dates', () => {
            expect(isValidStoredDueDate('2026-02-30')).toBe(false);
            expect(isValidStoredDueDate('2026-04-31')).toBe(false);
            expect(isValidStoredDueDate('2026-13-01')).toBe(false);
            expect(isValidStoredDueDate('2026-00-10')).toBe(false);
        });

        it('accepts valid leap-year dates and rejects invalid ones', () => {
            expect(isValidStoredDueDate('2024-02-29')).toBe(true);
            expect(isValidStoredDueDate('2000-02-29')).toBe(true);
            expect(isValidStoredDueDate('2025-02-29')).toBe(false);
            expect(isValidStoredDueDate('1900-02-29')).toBe(false);
        });

        it('rejects unexpected input types using the existing string conversion rules', () => {
            expect(isValidStoredDueDate(null)).toBe(false);
            expect(isValidStoredDueDate(undefined)).toBe(false);
            expect(isValidStoredDueDate(20261229)).toBe(false);
            expect(isValidStoredDueDate({})).toBe(false);
        });
    });

    describe('createTaskFromStoredData', () => {
        it('returns a copy of a valid stored task', () => {
            const storedTask = createValidStoredTask();
            const result = createTaskFromStoredData(storedTask);

            expect(result).toEqual(storedTask);
            expect(result).not.toBe(storedTask);
        });

        it('trims the title and description while preserving the other valid fields', () => {
            const result = createTaskFromStoredData(createValidStoredTask({
                title: '  Weekly report  ',
                description: '  Notes  '
            }));

            expect(result.title).toBe('Weekly report');
            expect(result.description).toBe('Notes');
            expect(result.id).toBe('unit-task-1');
            expect(result.priority).toBe('medium');
            expect(result.dueDate).toBe('2026-12-30');
            expect(result.completed).toBe(false);
            expect(result.createdAt).toBe('2026-12-20T09:00:00.000Z');
        });

        it('rejects missing required properties', () => {
            expect(createTaskFromStoredData({ title: 'No id' })).toBeNull();
            expect(createTaskFromStoredData(createValidStoredTask({ id: undefined }))).toBeNull();
            expect(createTaskFromStoredData(createValidStoredTask({ title: undefined }))).toBeNull();
            expect(createTaskFromStoredData(createValidStoredTask({ description: undefined }))).toBeNull();
        });

        it('rejects empty or whitespace-only titles', () => {
            expect(createTaskFromStoredData(createValidStoredTask({ title: '' }))).toBeNull();
            expect(createTaskFromStoredData(createValidStoredTask({ title: '    ' }))).toBeNull();
        });

        it('rejects invalid priorities', () => {
            expect(createTaskFromStoredData(createValidStoredTask({ priority: 'urgent' }))).toBeNull();
            expect(createTaskFromStoredData(createValidStoredTask({ priority: 'High' }))).toBeNull();
        });

        it('rejects invalid completion values', () => {
            expect(createTaskFromStoredData(createValidStoredTask({ completed: 'false' }))).toBeNull();
            expect(createTaskFromStoredData(createValidStoredTask({ completed: 1 }))).toBeNull();
            expect(createTaskFromStoredData(createValidStoredTask({ completed: null }))).toBeNull();
        });

        it('rejects invalid due dates', () => {
            expect(createTaskFromStoredData(createValidStoredTask({ dueDate: '2026-02-30' }))).toBeNull();
            expect(createTaskFromStoredData(createValidStoredTask({ dueDate: '29-12-2026' }))).toBeNull();
        });

        it('rejects invalid property types and unexpected input', () => {
            expect(createTaskFromStoredData(null)).toBeNull();
            expect(createTaskFromStoredData([])).toBeNull();
            expect(createTaskFromStoredData('task')).toBeNull();
            expect(createTaskFromStoredData(createValidStoredTask({ id: 12 }))).toBeNull();
            expect(createTaskFromStoredData(createValidStoredTask({ description: 5 }))).toBeNull();
            expect(createTaskFromStoredData(createValidStoredTask({ createdAt: 'not-a-date' }))).toBeNull();
        });
    });

    describe('getValidImportedTasks', () => {
        it('returns every task from a valid imported array', () => {
            const tasks = [
                createValidStoredTask({ id: 'import-1', title: 'First imported task' }),
                createValidStoredTask({
                    id: 'import-2',
                    title: 'Second imported task',
                    completed: true
                })
            ];

            expect(getValidImportedTasks(tasks)).toEqual(tasks);
        });

        it('accepts an empty array', () => {
            expect(getValidImportedTasks([])).toEqual([]);
        });

        it('rejects unexpected input types and invalid task structures', () => {
            expect(getValidImportedTasks(null)).toBeNull();
            expect(getValidImportedTasks({ title: 'Not a list' })).toBeNull();
            expect(getValidImportedTasks('[]')).toBeNull();
            expect(getValidImportedTasks([{ id: 'broken' }])).toBeNull();
        });

        it('rejects duplicate IDs inside the imported file', () => {
            const tasks = [
                createValidStoredTask({ id: 'dup-id', title: 'First duplicate' }),
                createValidStoredTask({ id: 'dup-id', title: 'Second duplicate' })
            ];

            expect(getValidImportedTasks(tasks)).toBeNull();
        });

        it('rejects a mixed valid and invalid file without returning a partial list', () => {
            const tasks = [
                createValidStoredTask({ id: 'valid-import', title: 'Valid imported task' }),
                { id: 'invalid-import', title: 'Missing fields' }
            ];

            expect(getValidImportedTasks(tasks)).toBeNull();
        });
    });

    describe('getValidStoredTasks', () => {
        it('keeps valid stored tasks and skips invalid records', () => {
            const validTask = createValidStoredTask({ id: 'stored-valid' });
            const restoredTasks = getValidStoredTasks([
                validTask,
                { id: 'stored-invalid', title: 'Missing fields' },
                createValidStoredTask({ id: 'stored-valid', title: 'Duplicate stored task' })
            ]);

            expect(restoredTasks).toEqual([validTask]);
        });

        it('returns an empty list when the stored value is not an array', () => {
            expect(getValidStoredTasks(null)).toEqual([]);
            expect(getValidStoredTasks({ tasks: [] })).toEqual([]);
        });
    });

    describe('getValidStoredPreferences', () => {
        it('keeps valid priority and sorting preferences', () => {
            expect(getValidStoredPreferences({
                defaultPriority: 'high',
                defaultSort: 'due-date'
            })).toEqual({
                defaultPriority: 'high',
                defaultSort: 'due-date'
            });
        });

        it('falls back independently when one preference is invalid', () => {
            expect(getValidStoredPreferences({
                defaultPriority: 'urgent',
                defaultSort: 'priority'
            })).toEqual({
                defaultPriority: DEFAULT_PRIORITY,
                defaultSort: 'priority'
            });

            expect(getValidStoredPreferences({
                defaultPriority: 'low',
                defaultSort: 'random'
            })).toEqual({
                defaultPriority: 'low',
                defaultSort: DEFAULT_SORT
            });
        });

        it('uses Medium and Newest first when preferences are missing', () => {
            expect(getValidStoredPreferences({})).toEqual({
                defaultPriority: DEFAULT_PRIORITY,
                defaultSort: DEFAULT_SORT
            });
        });

        it('falls back when the stored preferences are not a preference object', () => {
            expect(getValidStoredPreferences(null)).toEqual({
                defaultPriority: DEFAULT_PRIORITY,
                defaultSort: DEFAULT_SORT
            });
            expect(getValidStoredPreferences(['high'])).toEqual({
                defaultPriority: DEFAULT_PRIORITY,
                defaultSort: DEFAULT_SORT
            });
        });
    });

    describe('isTaskOverdue', () => {
        it('treats a pending task due before today as overdue', () => {
            expect(isTaskOverdue({
                completed: false,
                dueDate: '2026-12-28'
            }, TODAY)).toBe(true);
        });

        it('does not treat a task due today as overdue', () => {
            expect(isTaskOverdue({
                completed: false,
                dueDate: TODAY
            }, TODAY)).toBe(false);
        });

        it('does not treat a future task as overdue', () => {
            expect(isTaskOverdue({
                completed: false,
                dueDate: '2026-12-31'
            }, TODAY)).toBe(false);
        });

        it('does not treat a completed task as overdue', () => {
            expect(isTaskOverdue({
                completed: true,
                dueDate: '2026-12-01'
            }, TODAY)).toBe(false);
        });

        it('does not treat a task without a deadline as overdue', () => {
            expect(isTaskOverdue({
                completed: false,
                dueDate: ''
            }, TODAY)).toBe(false);
        });
    });

    describe('getTodayDateString', () => {
        it('returns the local calendar date using explicit fake time', () => {
            vi.useFakeTimers({ toFake: ['Date'] });
            vi.setSystemTime(new Date(2026, 11, 29, 12, 0, 0));

            expect(getTodayDateString()).toBe('2026-12-29');
        });
    });
});
