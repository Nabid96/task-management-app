import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import {
    PREFERENCES_STORAGE_KEY,
    TASKS_STORAGE_KEY,
    THEME_STORAGE_KEY
} from '../fixtures/tasks.js';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const indexHtml = readFileSync(resolve(projectRoot, 'index.html'), 'utf8');
const helperScript = readFileSync(resolve(projectRoot, 'taskflow-helpers.js'), 'utf8');
const applicationScript = readFileSync(resolve(projectRoot, 'script.js'), 'utf8');

/**
 * Loads the real TaskFlow HTML and JavaScript into an isolated jsdom window.
 * Production functions stay private; tests interact through the DOM.
 *
 * @param {{
 *   tasks?: object[],
 *   storage?: Record<string, string>,
 *   confirmResult?: boolean,
 *   prefersDark?: boolean,
 *   scriptSource?: string
 * }} [options]
 * @returns {ReturnType<typeof createTaskFlowApi>}
 */
export function loadTaskFlow(options = {}) {
    const dom = new JSDOM(indexHtml, {
        url: 'http://localhost:8000/',
        pretendToBeVisual: true,
        runScripts: 'outside-only'
    });

    const { window } = dom;
    installUnsupportedBrowserApis(window, options);
    installWindowClock(window);
    seedStorage(window, options);
    runDocumentScripts(window, options.scriptSource);
    startApplicationOnce(window);

    return createTaskFlowApi(dom);
}

/**
 * Reloads TaskFlow in a new isolated window using every value saved
 * by the previous environment. The original window is closed first.
 *
 * @param {ReturnType<typeof createTaskFlowApi>} currentApp
 * @param {{prefersDark?: boolean, scriptSource?: string}} [options]
 * @returns {ReturnType<typeof createTaskFlowApi>}
 */
export function reloadTaskFlow(currentApp, options = {}) {
    const storage = currentApp.readAllStorage();
    const prefersDark = typeof options.prefersDark === 'boolean'
        ? options.prefersDark
        : currentApp.getPrefersDark();

    currentApp.destroy();

    return loadTaskFlow({
        storage,
        prefersDark,
        scriptSource: options.scriptSource
    });
}

function installUnsupportedBrowserApis(window, options) {
    let confirmResult = options.confirmResult !== false;
    let prefersDark = options.prefersDark === true;
    const mediaChangeListeners = new Set();
    const objectUrls = new Map();
    const downloads = [];
    let objectUrlCount = 0;

    /*
     * jsdom 31 exposes HTMLDialogElement.open but does not implement
     * showModal() or close(), which TaskFlow uses for the task form
     * and the clear-all confirmation dialog.
     */
    window.HTMLDialogElement.prototype.showModal = function showModal() {
        this.open = true;
    };

    window.HTMLDialogElement.prototype.close = function close() {
        if (!this.open) {
            return;
        }

        this.open = false;
        this.dispatchEvent(new window.Event('close'));
    };

    /*
     * jsdom reports confirm() as not implemented and returns undefined,
     * which would cancel every deletion.
     */
    window.confirm = function confirm() {
        return confirmResult;
    };

    window.alert = function alert() {
        return undefined;
    };

    /*
     * jsdom always reports a light colour scheme and cannot emit an
     * operating-system theme change, so TaskFlow's System default path
     * needs a controllable matchMedia implementation.
     */
    window.matchMedia = function matchMedia(query) {
        const mediaQuery = String(query);

        return {
            media: mediaQuery,
            get matches() {
                if (mediaQuery.includes('prefers-color-scheme: dark')) {
                    return prefersDark;
                }

                if (mediaQuery.includes('prefers-color-scheme: light')) {
                    return !prefersDark;
                }

                return false;
            },
            addEventListener(type, callback) {
                if (type === 'change') {
                    mediaChangeListeners.add(callback);
                }
            },
            removeEventListener(type, callback) {
                mediaChangeListeners.delete(callback);
            },
            addListener(callback) {
                mediaChangeListeners.add(callback);
            },
            removeListener(callback) {
                mediaChangeListeners.delete(callback);
            }
        };
    };

    /*
     * jsdom does not implement Blob object URLs, which TaskFlow uses
     * to start a JSON download.
     */
    window.URL.createObjectURL = function createObjectURL(blob) {
        objectUrlCount += 1;
        const objectUrl = 'blob:taskflow-test-' + objectUrlCount;
        objectUrls.set(objectUrl, blob);
        return objectUrl;
    };

    window.URL.revokeObjectURL = function revokeObjectURL(objectUrl) {
        objectUrls.delete(objectUrl);
    };

    const originalAnchorClick = window.HTMLAnchorElement.prototype.click;
    window.HTMLAnchorElement.prototype.click = function click() {
        if (this.hasAttribute('download')) {
            downloads.push({
                fileName: this.download,
                blob: objectUrls.get(this.href) || objectUrls.get(this.getAttribute('href'))
            });
            return;
        }

        return originalAnchorClick.call(this);
    };

    window.__taskflowSetConfirmResult = function setConfirmResult(nextResult) {
        confirmResult = Boolean(nextResult);
    };

    window.__taskflowSetPrefersDark = function setPrefersDark(nextValue) {
        prefersDark = Boolean(nextValue);
        const event = {
            matches: prefersDark,
            media: '(prefers-color-scheme: dark)'
        };

        mediaChangeListeners.forEach((callback) => {
            callback(event);
        });
    };

    window.__taskflowGetPrefersDark = function getPrefersDark() {
        return prefersDark;
    };

    window.__taskflowDownloads = downloads;
}

function installWindowClock(window) {
    /*
     * Vitest fake timers replace the test environment Date, but each
     * isolated jsdom window keeps its own Date constructor. Application
     * helpers such as getTodayDateString() call that window Date, so the
     * window clock must follow the current test time.
     */
    const RealDate = window.Date;

    function WindowDate(...args) {
        if (!(this instanceof WindowDate)) {
            return new RealDate(Date.now()).toString();
        }

        if (args.length === 0) {
            return new RealDate(Date.now());
        }

        return new RealDate(...args);
    }

    WindowDate.now = function now() {
        return Date.now();
    };
    WindowDate.parse = RealDate.parse.bind(RealDate);
    WindowDate.UTC = RealDate.UTC.bind(RealDate);
    WindowDate.prototype = RealDate.prototype;

    window.Date = WindowDate;
}

function seedStorage(window, options) {
    window.localStorage.clear();

    if (options.storage) {
        Object.entries(options.storage).forEach(([key, value]) => {
            window.localStorage.setItem(key, value);
        });
    }

    if (Array.isArray(options.tasks)) {
        window.localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(options.tasks));
    }
}

function runDocumentScripts(window, scriptSource) {
    const inlineScripts = window.document.querySelectorAll('script:not([src])');

    inlineScripts.forEach((script) => {
        window.eval(script.textContent);
    });

    /*
     * jsdom eval cannot execute ES module import/export syntax, so the
     * loader evaluates the same production helper and controller source
     * after converting those module statements into equivalent bindings.
     */
    window.eval(createClassicApplicationScript(helperScript, scriptSource || applicationScript));
}

function createClassicApplicationScript(helpersSource, controllerSource) {
    const helperBody = helpersSource
        .replace(/^'use strict';\s*/m, '')
        .replace(/^export /gm, '');
    const exportedNames = [
        ...helpersSource.matchAll(/^export (?:const|function) ([A-Za-z0-9_]+)/gm)
    ].map((match) => match[1]);
    const controllerBody = controllerSource.replace(
        /import\s*\{[\s\S]*?\}\s*from\s*['"]\.\/taskflow-helpers\.js['"];?/,
        ''
    );

    return [
        "'use strict';",
        'const TaskFlowHelpers = (function () {',
        helperBody,
        'return {',
        exportedNames.map((name) => '    ' + name + ': ' + name).join(',\n'),
        '};',
        '}());',
        'const {',
        '    ' + exportedNames.join(',\n    '),
        '} = TaskFlowHelpers;',
        controllerBody
    ].join('\n');
}

function startApplicationOnce(window) {
    window.document.dispatchEvent(new window.Event('DOMContentLoaded'));
}

function createTaskFlowApi(dom) {
    const { window } = dom;
    const { document } = window;

    const api = {
        window,
        document,
        localStorage: window.localStorage,

        getElement(selector) {
            const element = document.querySelector(selector);

            if (!element) {
                throw new Error('Expected to find element: ' + selector);
            }

            return element;
        },

        click(selector) {
            api.getElement(selector).click();
        },

        setValue(selector, value, eventName) {
            const element = api.getElement(selector);
            element.value = value;
            element.dispatchEvent(new window.Event(eventName, { bubbles: true }));
        },

        setConfirmResult(result) {
            window.__taskflowSetConfirmResult(result);
        },

        setPrefersDark(prefersDark) {
            window.__taskflowSetPrefersDark(prefersDark);
        },

        getPrefersDark() {
            return window.__taskflowGetPrefersDark();
        },

        openAddTaskModal() {
            api.click('#add-task-btn');
        },

        fillTaskForm(fields) {
            if (Object.prototype.hasOwnProperty.call(fields, 'title')) {
                api.getElement('#task-title').value = fields.title;
            }
            if (Object.prototype.hasOwnProperty.call(fields, 'description')) {
                api.getElement('#task-description').value = fields.description;
            }
            if (Object.prototype.hasOwnProperty.call(fields, 'priority')) {
                api.getElement('#task-priority').value = fields.priority;
            }
            if (Object.prototype.hasOwnProperty.call(fields, 'dueDate')) {
                api.getElement('#task-due-date').value = fields.dueDate;
            }
        },

        saveTaskForm() {
            api.click('#save-task-btn');
        },

        addTask(fields) {
            api.openAddTaskModal();
            api.fillTaskForm(fields);
            api.saveTaskForm();
        },

        getTaskItems() {
            return Array.from(document.querySelectorAll('#task-list .task-item'));
        },

        getVisibleTaskTitles() {
            return api.getTaskItems().map((item) => {
                const title = item.querySelector('.task-title');
                return title ? title.textContent : '';
            });
        },

        getTaskItemByTitle(title) {
            const item = api.getTaskItems().find((taskItem) => {
                const heading = taskItem.querySelector('.task-title');
                return heading && heading.textContent === title;
            });

            if (!item) {
                throw new Error('Expected to find a visible task titled: ' + title);
            }

            return item;
        },

        readStoredTasks() {
            const storedValue = window.localStorage.getItem(TASKS_STORAGE_KEY);

            if (storedValue === null || storedValue === '') {
                return [];
            }

            return JSON.parse(storedValue);
        },

        readAllStorage() {
            const storage = {};

            for (let index = 0; index < window.localStorage.length; index += 1) {
                const key = window.localStorage.key(index);
                storage[key] = window.localStorage.getItem(key);
            }

            return storage;
        },

        navigateTo(view) {
            api.click('.nav-link[data-view="' + view + '"]');
        },

        openSettings() {
            api.navigateTo('settings');
        },

        selectTheme(theme) {
            api.openSettings();
            api.click('#theme-' + theme);
        },

        pressEscape(selector) {
            api.getElement(selector).dispatchEvent(new window.KeyboardEvent('keydown', {
                key: 'Escape',
                bubbles: true
            }));
        },

        async exportTasks() {
            api.openSettings();
            window.__taskflowDownloads.length = 0;
            api.click('#export-tasks-btn');

            const download = window.__taskflowDownloads[0];

            if (!download || !download.blob) {
                throw new Error('Expected TaskFlow to start a JSON download.');
            }

            return {
                fileName: download.fileName,
                jsonText: await download.blob.text(),
                status: api.getElement('#export-status').textContent
            };
        },

        async importJsonText(jsonText, fileName = 'taskflow-import.json') {
            api.openSettings();

            const file = new window.File([jsonText], fileName, {
                type: 'application/json'
            });
            const input = api.getElement('#import-tasks-input');
            const fileList = {
                0: file,
                length: 1,
                item(index) {
                    return index === 0 ? file : null;
                }
            };

            Object.defineProperty(input, 'files', {
                configurable: true,
                get() {
                    return fileList;
                }
            });

            input.dispatchEvent(new window.Event('change', { bubbles: true }));
            await waitForImportStatus(api);

            return api.getElement('#import-status').textContent;
        },

        failTaskStorageWrites() {
            const storagePrototype = window.Storage.prototype;
            const originalSetItem = storagePrototype.setItem;

            storagePrototype.setItem = function setItem(key, value) {
                if (key === TASKS_STORAGE_KEY) {
                    throw new window.DOMException('The quota has been exceeded.', 'QuotaExceededError');
                }

                return originalSetItem.call(this, key, value);
            };

            api.restoreTaskStorageWrites = function restoreTaskStorageWrites() {
                storagePrototype.setItem = originalSetItem;
            };
        },

        destroy() {
            if (typeof api.restoreTaskStorageWrites === 'function') {
                api.restoreTaskStorageWrites();
            }

            window.localStorage.clear();
            window.close();
        }
    };

    return api;
}

async function waitForImportStatus(api) {
    for (let attempt = 0; attempt < 50; attempt += 1) {
        if (api.getElement('#import-status').textContent !== '') {
            return;
        }

        await new Promise((resolve) => {
            setTimeout(resolve, 10);
        });
    }

    throw new Error('Timed out waiting for the import status message.');
}

export {
    PREFERENCES_STORAGE_KEY,
    TASKS_STORAGE_KEY,
    THEME_STORAGE_KEY
};
