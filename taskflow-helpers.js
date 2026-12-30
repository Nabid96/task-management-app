'use strict';

/*
 * Pure TaskFlow helpers shared by the browser application and
 * the Vitest unit tests. These functions do not read the DOM,
 * localStorage or application state.
 */

/* Supported priority values must match the task form options. */
export const SUPPORTED_PRIORITIES = ['low', 'medium', 'high'];

/* Supported sorting values must match the Settings and Sort by options. */
export const SUPPORTED_SORT_OPTIONS = ['newest', 'oldest', 'due-date', 'priority', 'alphabetical'];

/* Used when no valid saved default priority exists. */
export const DEFAULT_PRIORITY = 'medium';

/* Used when no valid saved default sorting exists. */
export const DEFAULT_SORT = 'newest';

/**
 * Checks whether a value is a supported task priority.
 *
 * @param {*} value - The value to check.
 * @returns {boolean} True when the value is low, medium or high.
 */
export function isSupportedPriority(value) {
    return SUPPORTED_PRIORITIES.indexOf(value) !== -1;
}

/**
 * Checks whether a value is a supported sorting option.
 *
 * @param {*} value - The value to check.
 * @returns {boolean} True when the value is a supported sort option.
 */
export function isSupportedSortOption(value) {
    return SUPPORTED_SORT_OPTIONS.indexOf(value) !== -1;
}

/**
 * Checks a stored due date. An empty string means no due date.
 * The value must use YYYY-MM-DD and represent a real calendar date.
 *
 * @param {string} dueDate - The stored due date value.
 * @returns {boolean} True when the due date is empty or a real YYYY-MM-DD date.
 */
export function isValidStoredDueDate(dueDate) {
    if (dueDate === '') {
        return true;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
        return false;
    }

    const dateParts = dueDate.split('-');
    const year = Number(dateParts[0]);
    const month = Number(dateParts[1]);
    const day = Number(dateParts[2]);
    const localDate = new Date(year, month - 1, day);

    return localDate.getFullYear() === year &&
        localDate.getMonth() === month - 1 &&
        localDate.getDate() === day;
}

/**
 * Validates one stored task and copies only the known properties.
 *
 * @param {*} storedTask - A parsed value from localStorage.
 * @returns {Object|null} A valid task object, or null when the data is unusable.
 */
export function createTaskFromStoredData(storedTask) {
    if (!storedTask || typeof storedTask !== 'object' || Array.isArray(storedTask)) {
        return null;
    }

    if (typeof storedTask.id !== 'string' || storedTask.id.trim() === '') {
        return null;
    }

    if (typeof storedTask.title !== 'string' || storedTask.title.trim() === '') {
        return null;
    }

    if (typeof storedTask.description !== 'string') {
        return null;
    }

    const title = storedTask.title.trim();
    const description = storedTask.description.trim();

    if (SUPPORTED_PRIORITIES.indexOf(storedTask.priority) === -1) {
        return null;
    }

    if (typeof storedTask.dueDate !== 'string' || !isValidStoredDueDate(storedTask.dueDate)) {
        return null;
    }

    if (typeof storedTask.completed !== 'boolean') {
        return null;
    }

    if (typeof storedTask.createdAt !== 'string' || Number.isNaN(Date.parse(storedTask.createdAt))) {
        return null;
    }

    return {
        id: storedTask.id,
        title: title,
        description: description,
        priority: storedTask.priority,
        dueDate: storedTask.dueDate,
        completed: storedTask.completed,
        createdAt: storedTask.createdAt
    };
}

/**
 * Validates the entire imported task list against the TaskFlow schema.
 * Duplicate IDs inside the file are treated as an invalid structure.
 *
 * @param {*} parsedValue - The value returned by JSON.parse().
 * @returns {Object[]|null} Valid tasks, or null when the file must be rejected.
 */
export function getValidImportedTasks(parsedValue) {
    if (!Array.isArray(parsedValue)) {
        console.error('TaskFlow rejected the import file because it was not a task list.');
        return null;
    }

    const importedTasks = [];
    const seenIds = {};

    for (let index = 0; index < parsedValue.length; index += 1) {
        const task = createTaskFromStoredData(parsedValue[index]);

        if (!task) {
            console.error('TaskFlow rejected the import file because a task at index ' + index + ' was invalid.');
            return null;
        }

        if (seenIds[task.id]) {
            console.error('TaskFlow rejected the import file because it contained a duplicate task ID: ' + task.id);
            return null;
        }

        seenIds[task.id] = true;
        importedTasks.push(task);
    }

    return importedTasks;
}

/**
 * Converts parsed localStorage data into a list of valid tasks.
 * Invalid items are skipped so one damaged record does not
 * discard every other saved task.
 *
 * @param {*} parsedValue - The value returned by JSON.parse().
 * @returns {Object[]} Valid restored tasks.
 */
export function getValidStoredTasks(parsedValue) {
    if (!Array.isArray(parsedValue)) {
        console.error('TaskFlow ignored saved data because it was not a task list.');
        return [];
    }

    const restoredTasks = [];
    const seenIds = {};

    parsedValue.forEach((item, index) => {
        const task = createTaskFromStoredData(item);

        if (!task) {
            console.warn('TaskFlow skipped an invalid saved task at index ' + index + '.');
            return;
        }

        if (seenIds[task.id]) {
            console.warn('TaskFlow skipped a saved task with a duplicate ID: ' + task.id);
            return;
        }

        seenIds[task.id] = true;
        restoredTasks.push(task);
    });

    return restoredTasks;
}

/**
 * Converts parsed preference data into a valid preference object.
 * Invalid fields fall back independently so one bad value does not
 * discard the other saved preference.
 *
 * @param {*} parsedValue - The value returned by JSON.parse().
 * @returns {{defaultPriority: string, defaultSort: string}} Validated preferences.
 */
export function getValidStoredPreferences(parsedValue) {
    const preferences = {
        defaultPriority: DEFAULT_PRIORITY,
        defaultSort: DEFAULT_SORT
    };

    if (!parsedValue || typeof parsedValue !== 'object' || Array.isArray(parsedValue)) {
        console.error('TaskFlow ignored saved preferences because they were not a preference object.');
        return preferences;
    }

    if (isSupportedPriority(parsedValue.defaultPriority)) {
        preferences.defaultPriority = parsedValue.defaultPriority;
    } else if (typeof parsedValue.defaultPriority !== 'undefined') {
        console.warn('TaskFlow ignored an invalid saved default priority.');
    }

    if (isSupportedSortOption(parsedValue.defaultSort)) {
        preferences.defaultSort = parsedValue.defaultSort;
    } else if (typeof parsedValue.defaultSort !== 'undefined') {
        console.warn('TaskFlow ignored an invalid saved default sorting option.');
    }

    return preferences;
}

/**
 * Checks whether an incomplete task is overdue.
 * Tasks due today, tasks without a due date and completed tasks
 * are not treated as overdue.
 *
 * @param {{completed: boolean, dueDate: string}} task - The task to check.
 * @param {string} today - Today's local calendar date in YYYY-MM-DD format.
 * @returns {boolean} True when the task is incomplete and due before today.
 */
export function isTaskOverdue(task, today) {
    if (task.completed || task.dueDate === '') {
        return false;
    }

    return task.dueDate < today;
}

/**
 * Returns today's local calendar date as YYYY-MM-DD.
 * Local date parts are used so the overdue check does not shift by timezone.
 *
 * @returns {string} Today's date in YYYY-MM-DD format.
 */
export function getTodayDateString() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return year + '-' + month + '-' + day;
}
