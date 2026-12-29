'use strict';

/* ========================================
   TaskFlow Application
   Step 5.7: Clear all tasks
======================================== */

/*
 * Keep application data inside this function scope so
 * task features can share it without adding extra
 * variables to the global window object.
 */
(function () {

    /* ========================================
       1. Task Data Structure
    ======================================== */

    /**
     * A single TaskFlow task.
     *
     * @typedef {Object} Task
     * @property {string} id - Unique identifier for the task.
     * @property {string} title - Short task title.
     * @property {string} description - Optional task details.
     * @property {'low'|'medium'|'high'} priority - Task priority level.
     * @property {string} dueDate - Due date in YYYY-MM-DD format, or an empty string when unset.
     * @property {boolean} completed - Whether the task has been completed.
     * @property {string} createdAt - ISO 8601 timestamp for when the task was created.
     */

    /*
     * The tasks array starts empty. Saved tasks are loaded from
     * localStorage during initialisation. Create, edit, delete
     * and completion actions then update objects that follow the
     * Task structure documented above.
     *
     * Example shape only. Do not add sample tasks here:
     * {
     *     id: 'task-1',
     *     title: 'Example task',
     *     description: '',
     *     priority: 'medium',
     *     dueDate: '',
     *     completed: false,
     *     createdAt: '2026-12-28T21:39:00.000Z'
     * }
     */
    const tasks = [];

    /* Supported priority values must match the task form options. */
    const SUPPORTED_PRIORITIES = ['low', 'medium', 'high'];

    /* Consistent localStorage key used to persist the tasks array. */
    const TASKS_STORAGE_KEY = 'taskflow-tasks';

    /* Separate localStorage key used to persist the theme preference. */
    const THEME_STORAGE_KEY = 'taskflow-theme';

    /* Supported theme preference values must match the Settings radios. */
    const SUPPORTED_THEMES = ['light', 'dark', 'system'];

    /* Used when no valid saved theme preference exists. */
    const DEFAULT_THEME = 'system';

    /* Separate localStorage key used to persist task preferences. */
    const PREFERENCES_STORAGE_KEY = 'taskflow-preferences';

    /* Supported sorting values must match the Settings and Sort by options. */
    const SUPPORTED_SORT_OPTIONS = ['newest', 'oldest', 'due-date', 'priority', 'alphabetical'];

    /* Used when no valid saved default priority exists. */
    const DEFAULT_PRIORITY = 'medium';

    /* Used when no valid saved default sorting exists. */
    const DEFAULT_SORT = 'newest';


    /* ========================================
       2. Application State
    ======================================== */

    /**
     * Shared interface state for TaskFlow.
     * Default values match the current HTML controls:
     * Dashboard is the active view, search is empty,
     * priority filter is "all" and sorting is "newest".
     *
     * @typedef {Object} AppState
     * @property {string} activeView - Current navigation view.
     * @property {string} searchQuery - Current search text.
     * @property {string} priorityFilter - Current priority filter value.
     * @property {string} sortOption - Current sorting option.
     * @property {string|null} editingTaskId - ID of the task being edited, or null when adding a task.
     */
    const appState = {
        activeView: 'dashboard',
        searchQuery: '',
        priorityFilter: 'all',
        sortOption: 'newest',
        editingTaskId: null
    };

    /*
     * Stores the control that opened the modal so keyboard
     * focus can return to it when the dialog closes.
     */
    let lastFocusedElement = null;

    /*
     * Stores the control that opened the clear confirmation so
     * keyboard focus can return to it when the dialog closes.
     */
    let lastClearFocusedElement = null;

    /*
     * Holds the active theme preference so System default can
     * follow operating-system changes without overriding an
     * explicit Light or Dark choice, including when saving fails.
     */
    let currentThemePreference = DEFAULT_THEME;

    /*
     * Holds the saved task preferences so Add task and the
     * initial sort order can reuse them even if saving fails.
     */
    let taskPreferences = {
        defaultPriority: DEFAULT_PRIORITY,
        defaultSort: DEFAULT_SORT
    };


    /* ========================================
       3. Shared DOM References
    ======================================== */

    /*
     * These references are filled during initialisation and
     * then reused by the task, navigation and storage functions.
     */
    const dom = {
        addTaskButton: null,
        taskModal: null,
        modalTitle: null,
        closeModalButton: null,
        cancelTaskButton: null,
        saveTaskButton: null,
        taskForm: null,
        taskId: null,
        taskTitle: null,
        taskDescription: null,
        taskPriority: null,
        taskDueDate: null,
        taskList: null,
        emptyState: null,
        taskSearch: null,
        priorityFilter: null,
        taskSort: null,
        navButtons: null,
        pageTitle: null,
        pageDescription: null,
        statsSection: null,
        progressSection: null,
        tasksSection: null,
        settingsSection: null,
        themeInputs: null,
        defaultPriority: null,
        defaultSort: null,
        exportTasksButton: null,
        exportStatus: null,
        importTasksButton: null,
        importTasksInput: null,
        importStatus: null,
        clearTasksButton: null,
        clearStatus: null,
        clearModal: null,
        closeClearModalButton: null,
        cancelClearButton: null,
        confirmClearButton: null,
        totalTasks: null,
        pendingTasks: null,
        completedTasks: null,
        overdueTasks: null,
        progressPercentage: null,
        completionProgress: null,
        progressDescription: null
    };


    /* ========================================
       4. Application Start
    ======================================== */

    /*
     * Wait until the HTML document has been fully parsed
     * before looking up elements or starting the application.
     */
    document.addEventListener('DOMContentLoaded', initialiseApplication);


    /* ========================================
       5. Application Initialisation
    ======================================== */

    /**
     * Starts TaskFlow after the DOM is available.
     * This step stores DOM references, confirms that every
     * required element is present, and registers events once.
     */
    function initialiseApplication() {
        /* Dashboard statistics */
        const totalTasks = document.getElementById('total-tasks');
        const pendingTasks = document.getElementById('pending-tasks');
        const completedTasks = document.getElementById('completed-tasks');
        const overdueTasks = document.getElementById('overdue-tasks');

        /* Completion progress */
        const progressPercentage = document.getElementById('progress-percentage');
        const completionProgress = document.getElementById('completion-progress');
        const progressDescription = document.getElementById('progress-description');

        /* Task list and empty state */
        const taskList = document.getElementById('task-list');
        const emptyState = document.getElementById('empty-state');

        /* Search, filter and sorting controls */
        const taskSearch = document.getElementById('task-search');
        const priorityFilter = document.getElementById('priority-filter');
        const taskSort = document.getElementById('task-sort');

        /* Navigation and header actions */
        const navButtons = document.querySelectorAll('.nav-link');
        const addTaskButton = document.getElementById('add-task-btn');
        const pageTitle = document.getElementById('page-title');
        const pageDescription = document.getElementById('page-description');

        /* View sections */
        const statsSection = document.getElementById('stats-section');
        const progressSection = document.getElementById('progress-section');
        const tasksSection = document.getElementById('tasks-section');
        const settingsSection = document.getElementById('settings-section');
        const themeInputs = document.querySelectorAll('input[name="theme"]');
        const defaultPriority = document.getElementById('default-priority');
        const defaultSort = document.getElementById('default-sort');
        const exportTasksButton = document.getElementById('export-tasks-btn');
        const exportStatus = document.getElementById('export-status');
        const importTasksButton = document.getElementById('import-tasks-btn');
        const importTasksInput = document.getElementById('import-tasks-input');
        const importStatus = document.getElementById('import-status');
        const clearTasksButton = document.getElementById('clear-tasks-btn');
        const clearStatus = document.getElementById('clear-status');
        const clearModal = document.getElementById('clear-modal');
        const closeClearModalButton = document.getElementById('close-clear-modal-btn');
        const cancelClearButton = document.getElementById('cancel-clear-btn');
        const confirmClearButton = document.getElementById('confirm-clear-btn');

        /* Task modal */
        const taskModal = document.getElementById('task-modal');
        const modalTitle = document.getElementById('modal-title');
        const closeModalButton = document.getElementById('close-modal-btn');
        const cancelTaskButton = document.getElementById('cancel-task-btn');
        const saveTaskButton = document.getElementById('save-task-btn');

        /* Task form fields */
        const taskForm = document.getElementById('task-form');
        const taskId = document.getElementById('task-id');
        const taskTitle = document.getElementById('task-title');
        const taskDescription = document.getElementById('task-description');
        const taskPriority = document.getElementById('task-priority');
        const taskDueDate = document.getElementById('task-due-date');

        const requiredElements = [
            { selector: '#total-tasks', element: totalTasks },
            { selector: '#pending-tasks', element: pendingTasks },
            { selector: '#completed-tasks', element: completedTasks },
            { selector: '#overdue-tasks', element: overdueTasks },
            { selector: '#progress-percentage', element: progressPercentage },
            { selector: '#completion-progress', element: completionProgress },
            { selector: '#progress-description', element: progressDescription },
            { selector: '#task-list', element: taskList },
            { selector: '#empty-state', element: emptyState },
            { selector: '#task-search', element: taskSearch },
            { selector: '#priority-filter', element: priorityFilter },
            { selector: '#task-sort', element: taskSort },
            { selector: '.nav-link', element: navButtons, isCollection: true },
            { selector: '#add-task-btn', element: addTaskButton },
            { selector: '#page-title', element: pageTitle },
            { selector: '#page-description', element: pageDescription },
            { selector: '#stats-section', element: statsSection },
            { selector: '#progress-section', element: progressSection },
            { selector: '#tasks-section', element: tasksSection },
            { selector: '#settings-section', element: settingsSection },
            { selector: 'input[name="theme"]', element: themeInputs, isCollection: true },
            { selector: '#default-priority', element: defaultPriority },
            { selector: '#default-sort', element: defaultSort },
            { selector: '#export-tasks-btn', element: exportTasksButton },
            { selector: '#export-status', element: exportStatus },
            { selector: '#import-tasks-btn', element: importTasksButton },
            { selector: '#import-tasks-input', element: importTasksInput },
            { selector: '#import-status', element: importStatus },
            { selector: '#clear-tasks-btn', element: clearTasksButton },
            { selector: '#clear-status', element: clearStatus },
            { selector: '#clear-modal', element: clearModal },
            { selector: '#close-clear-modal-btn', element: closeClearModalButton },
            { selector: '#cancel-clear-btn', element: cancelClearButton },
            { selector: '#confirm-clear-btn', element: confirmClearButton },
            { selector: '#task-modal', element: taskModal },
            { selector: '#modal-title', element: modalTitle },
            { selector: '#close-modal-btn', element: closeModalButton },
            { selector: '#cancel-task-btn', element: cancelTaskButton },
            { selector: '#save-task-btn', element: saveTaskButton },
            { selector: '#task-form', element: taskForm },
            { selector: '#task-id', element: taskId },
            { selector: '#task-title', element: taskTitle },
            { selector: '#task-description', element: taskDescription },
            { selector: '#task-priority', element: taskPriority },
            { selector: '#task-due-date', element: taskDueDate }
        ];

        if (!validateRequiredElements(requiredElements)) {
            return;
        }

        cacheDomReferences({
            addTaskButton,
            taskModal,
            modalTitle,
            closeModalButton,
            cancelTaskButton,
            saveTaskButton,
            taskForm,
            taskId,
            taskTitle,
            taskDescription,
            taskPriority,
            taskDueDate,
            taskList,
            emptyState,
            taskSearch,
            priorityFilter,
            taskSort,
            navButtons,
            pageTitle,
            pageDescription,
            statsSection,
            progressSection,
            tasksSection,
            settingsSection,
            themeInputs,
            defaultPriority,
            defaultSort,
            exportTasksButton,
            exportStatus,
            importTasksButton,
            importTasksInput,
            importStatus,
            clearTasksButton,
            clearStatus,
            clearModal,
            closeClearModalButton,
            cancelClearButton,
            confirmClearButton,
            totalTasks,
            pendingTasks,
            completedTasks,
            overdueTasks,
            progressPercentage,
            completionProgress,
            progressDescription
        });

        /*
         * Restore saved tasks before the first render so the
         * dashboard, list, search and navigation all start from
         * the persisted data.
         */
        loadTasks();

        /*
         * Theme is applied as early as possible in the document head.
         * This step restores the saved preference, synchronises the
         * Settings radios and starts listening for system changes.
         */
        initialiseTheme();

        /*
         * Restore saved task preferences before the first render
         * so Add task and the task list start from those defaults.
         */
        initialiseTaskPreferences();

        registerEventListeners();
        setActiveView(appState.activeView);
    }

    /**
     * Copies the validated DOM references into the shared
     * dom object so later functions can reuse them.
     *
     * @param {Object} references - Elements collected during initialisation.
     */
    function cacheDomReferences(references) {
        Object.assign(dom, references);
    }


    /* ========================================
       6. Event Listeners
    ======================================== */

    /**
     * Registers modal, task, search, filter, sort and
     * navigation listeners once after the required DOM
     * elements have been confirmed.
     */
    function registerEventListeners() {
        dom.addTaskButton.addEventListener('click', openAddTaskModal);
        dom.closeModalButton.addEventListener('click', closeTaskModal);
        dom.cancelTaskButton.addEventListener('click', closeTaskModal);
        dom.taskModal.addEventListener('keydown', handleTaskModalKeydown);

        /*
         * The close event runs for every supported close method,
         * including the close icon, Cancel button and Escape key.
         */
        dom.taskModal.addEventListener('close', handleTaskModalClose);

        /* Create or update a task when the form is submitted. */
        dom.taskForm.addEventListener('submit', handleTaskFormSubmit);

        /* Clear validation feedback as soon as the user edits a field. */
        dom.taskTitle.addEventListener('input', clearFormValidation);
        dom.taskPriority.addEventListener('change', clearFormValidation);

        /*
         * Edit, Delete and completion controls are created with each
         * rendered task, so the list listeners handle every current
         * and future control.
         */
        dom.taskList.addEventListener('click', handleTaskListClick);
        dom.taskList.addEventListener('change', handleTaskListChange);

        /* Filter the visible task list as the user types in the search box. */
        dom.taskSearch.addEventListener('input', handleSearchInput);

        /* Filter the visible task list when the priority dropdown changes. */
        dom.priorityFilter.addEventListener('change', handlePriorityFilterChange);

        /* Sort the visible task list when the Sort by dropdown changes. */
        dom.taskSort.addEventListener('change', handleSortChange);

        /* Switch views when a sidebar navigation button is used. */
        dom.navButtons.forEach((button) => {
            button.addEventListener('click', handleNavClick);
        });

        /* Apply and save the selected appearance preference. */
        dom.themeInputs.forEach((input) => {
            input.addEventListener('change', handleThemeInputChange);
        });

        /* Save and apply the default task priority and sorting preferences. */
        dom.defaultPriority.addEventListener('change', handleDefaultPriorityChange);
        dom.defaultSort.addEventListener('change', handleDefaultSortChange);

        /* Download every stored task as a JSON file. */
        dom.exportTasksButton.addEventListener('click', handleExportTasksClick);

        /* Open the JSON file picker and import validated tasks. */
        dom.importTasksButton.addEventListener('click', handleImportTasksClick);
        dom.importTasksInput.addEventListener('change', handleImportFileChange);
        dom.importTasksInput.addEventListener('cancel', handleImportFileCancel);

        /* Confirm before permanently removing every stored task. */
        dom.clearTasksButton.addEventListener('click', handleClearTasksClick);
        dom.closeClearModalButton.addEventListener('click', closeClearModal);
        dom.cancelClearButton.addEventListener('click', closeClearModal);
        dom.confirmClearButton.addEventListener('click', confirmClearAllTasks);
        dom.clearModal.addEventListener('keydown', handleClearModalKeydown);
        dom.clearModal.addEventListener('close', handleClearModalClose);
    }


    /* ========================================
       7. Task Modal
    ======================================== */

    /**
     * Opens the task modal in creation mode.
     * The form is reset, the heading and submit button are
     * restored, and focus moves to the task title field.
     */
    function openAddTaskModal() {
        lastFocusedElement = document.activeElement;

        resetTaskForm();
        appState.editingTaskId = null;

        dom.modalTitle.textContent = 'Add new task';
        dom.saveTaskButton.textContent = 'Save task';

        if (!dom.taskModal.open) {
            dom.taskModal.showModal();
        }

        dom.taskTitle.focus();
    }

    /**
     * Opens the task modal in editing mode for the selected task.
     * Missing or invalid IDs are ignored so the original list stays unchanged.
     *
     * @param {string} taskId - The unique ID of the task to edit.
     * @param {HTMLElement} triggerElement - The Edit button that opened the modal.
     */
    function openEditTaskModal(taskId, triggerElement) {
        const task = findTaskById(taskId);

        if (!task) {
            console.warn('Unable to edit the selected task because its ID was missing or invalid.');
            return;
        }

        lastFocusedElement = triggerElement || document.activeElement;

        resetTaskForm();
        populateTaskForm(task);
        appState.editingTaskId = task.id;

        dom.modalTitle.textContent = 'Edit task';
        dom.saveTaskButton.textContent = 'Save task';

        if (!dom.taskModal.open) {
            dom.taskModal.showModal();
        }

        dom.taskTitle.focus();
    }

    /**
     * Fills the task form with the selected task's current values.
     *
     * @param {Task} task - The task being edited.
     */
    function populateTaskForm(task) {
        dom.taskId.value = task.id;
        dom.taskTitle.value = task.title;
        dom.taskDescription.value = task.description;
        dom.taskPriority.value = task.priority;
        dom.taskDueDate.value = task.dueDate;
    }

    /**
     * Closes the task modal using the native dialog method.
     * Shared clean-up runs in the dialog close handler.
     */
    function closeTaskModal() {
        if (dom.taskModal.open) {
            dom.taskModal.close();
        }
    }

    /**
     * Closes the modal when the Escape key is pressed.
     *
     * @param {KeyboardEvent} event - The dialog keydown event.
     */
    function handleTaskModalKeydown(event) {
        if (event.key === 'Escape') {
            event.preventDefault();
            closeTaskModal();
        }
    }

    /**
     * Restores creation-mode state whenever the dialog closes,
     * including when it is closed with the Escape key.
     */
    function handleTaskModalClose() {
        resetTaskForm();
        appState.editingTaskId = null;
        restoreFocusAfterModalClose();
        lastFocusedElement = null;
    }

    /**
     * Returns keyboard focus to the control that opened the modal.
     * After a successful edit the original Edit button is recreated,
     * so focus moves to the matching button in the updated list.
     */
    function restoreFocusAfterModalClose() {
        if (
            lastFocusedElement &&
            document.contains(lastFocusedElement) &&
            typeof lastFocusedElement.focus === 'function'
        ) {
            lastFocusedElement.focus();
            return;
        }

        const editedTaskId = getTaskIdFromElement(lastFocusedElement);
        const restoredEditButton = findTaskEditButton(editedTaskId);

        if (restoredEditButton) {
            restoredEditButton.focus();
            return;
        }

        dom.addTaskButton.focus();
    }

    /**
     * Reads a task ID from a rendered task control.
     *
     * @param {Element|null} element - The control that belonged to a task.
     * @returns {string} The task ID, or an empty string when it cannot be found.
     */
    function getTaskIdFromElement(element) {
        if (!element || typeof element.closest !== 'function') {
            return '';
        }

        const taskItem = element.closest('.task-item');
        return taskItem && taskItem.dataset.taskId ? taskItem.dataset.taskId : '';
    }

    /**
     * Finds the current Edit button for a task after the list has been re-rendered.
     *
     * @param {string} taskId - The task whose Edit button should receive focus.
     * @returns {HTMLButtonElement|null} The matching Edit button, if it exists.
     */
    function findTaskEditButton(taskId) {
        if (typeof taskId !== 'string' || taskId === '') {
            return null;
        }

        const taskItems = dom.taskList.querySelectorAll('.task-item');

        for (let index = 0; index < taskItems.length; index += 1) {
            const taskItem = taskItems[index];

            if (taskItem.dataset.taskId === taskId) {
                return taskItem.querySelector('.edit-btn');
            }
        }

        return null;
    }

    /**
     * Clears the task form and restores the saved default priority.
     */
    function resetTaskForm() {
        dom.taskForm.reset();
        dom.taskId.value = '';
        dom.taskTitle.value = '';
        dom.taskDescription.value = '';
        dom.taskPriority.value = taskPreferences.defaultPriority;
        dom.taskDueDate.value = '';
        clearFormValidation();
    }

    /**
     * Handles task list clicks using event delegation.
     * Edit buttons open the editing modal. Delete buttons start deletion.
     *
     * @param {MouseEvent} event - The click event from the task list.
     */
    function handleTaskListClick(event) {
        const clickTarget = event.target instanceof Element
            ? event.target
            : event.target.parentElement;

        if (!clickTarget) {
            return;
        }

        const deleteButton = clickTarget.closest('.delete-btn');

        if (deleteButton && dom.taskList.contains(deleteButton)) {
            const taskItem = deleteButton.closest('.task-item');
            const taskId = taskItem ? taskItem.dataset.taskId : '';

            deleteTask(taskId, deleteButton);
            return;
        }

        const editButton = clickTarget.closest('.edit-btn');

        if (!editButton || !dom.taskList.contains(editButton)) {
            return;
        }

        const taskItem = editButton.closest('.task-item');
        const taskId = taskItem ? taskItem.dataset.taskId : '';

        openEditTaskModal(taskId, editButton);
    }

    /**
     * Handles task list changes using event delegation.
     * Checkbox changes update the matching task's completion status.
     *
     * @param {Event} event - The change event from the task list.
     */
    function handleTaskListChange(event) {
        const changeTarget = event.target instanceof Element
            ? event.target
            : event.target.parentElement;

        if (!changeTarget) {
            return;
        }

        const checkbox = changeTarget.closest('.task-checkbox');

        if (!checkbox || !dom.taskList.contains(checkbox)) {
            return;
        }

        const taskItem = checkbox.closest('.task-item');
        const taskId = taskItem ? taskItem.dataset.taskId : '';

        updateTaskCompletion(taskId, checkbox.checked);
    }

    /**
     * Handles task form submission.
     * Creation mode adds a new task. Editing mode updates the selected task.
     *
     * @param {SubmitEvent} event - The form submit event.
     */
    function handleTaskFormSubmit(event) {
        event.preventDefault();

        if (appState.editingTaskId !== null) {
            updateTaskFromForm();
            return;
        }

        createTaskFromForm();
    }


    /* ========================================
       8. Task Creation
    ======================================== */

    /**
     * Reads the form, validates the values and adds a new task.
     * The modal closes only after a task has been created.
     */
    function createTaskFromForm() {
        const title = dom.taskTitle.value.trim();
        const description = dom.taskDescription.value.trim();
        const priority = dom.taskPriority.value;
        const dueDate = dom.taskDueDate.value;

        if (!validateTaskForm(title, priority)) {
            return;
        }

        /** @type {Task} */
        const newTask = {
            id: createTaskId(),
            title: title,
            description: description,
            priority: priority,
            dueDate: dueDate,
            completed: false,
            createdAt: new Date().toISOString()
        };

        tasks.push(newTask);
        saveTasks();

        renderTasks();
        closeTaskModal();
    }


    /* ========================================
       9. Task Editing
    ======================================== */

    /**
     * Reads the form, validates the values and updates the task being edited.
     * The original ID, creation timestamp and completion status are preserved.
     */
    function updateTaskFromForm() {
        const title = dom.taskTitle.value.trim();
        const description = dom.taskDescription.value.trim();
        const priority = dom.taskPriority.value;
        const dueDate = dom.taskDueDate.value;

        if (!validateTaskForm(title, priority)) {
            return;
        }

        const task = findTaskById(appState.editingTaskId);

        if (!task) {
            console.warn('Unable to update the task because its ID was missing or invalid.');
            closeTaskModal();
            return;
        }

        task.title = title;
        task.description = description;
        task.priority = priority;
        task.dueDate = dueDate;
        saveTasks();

        renderTasks();
        closeTaskModal();
    }


    /* ========================================
       10. Task Deletion
    ======================================== */

    /**
     * Asks for confirmation, then removes the selected task.
     * Cancelling the prompt leaves the tasks array unchanged.
     *
     * @param {string} taskId - The unique ID of the task to delete.
     * @param {HTMLButtonElement} triggerElement - The Delete button that started deletion.
     */
    function deleteTask(taskId, triggerElement) {
        const task = findTaskById(taskId);

        if (!task) {
            console.warn('Unable to delete the selected task because its ID was missing or invalid.');
            return;
        }

        const confirmed = window.confirm(
            'Are you sure you want to delete "' + task.title + '"?'
        );

        if (!confirmed) {
            if (triggerElement && typeof triggerElement.focus === 'function') {
                triggerElement.focus();
            }
            return;
        }

        const taskIndex = tasks.findIndex((item) => item.id === task.id);

        if (taskIndex === -1) {
            console.warn('Unable to delete the selected task because its ID was missing or invalid.');
            return;
        }

        /*
         * Remember the visible position so focus can return to a
         * remaining search result after the list is re-rendered.
         */
        const visibleIndex = getVisibleTasks().findIndex((item) => item.id === task.id);

        tasks.splice(taskIndex, 1);
        saveTasks();

        renderTasks();
        restoreFocusAfterDeletion(visibleIndex);
    }

    /**
     * Moves keyboard focus after a task has been deleted.
     * Focus goes to the next remaining visible task, the previous
     * visible task, the search box when no results remain, or the
     * Add task button when every task has been removed.
     *
     * @param {number} deletedVisibleIndex - The visible index of the deleted task before removal.
     */
    function restoreFocusAfterDeletion(deletedVisibleIndex) {
        const taskItems = dom.taskList.querySelectorAll('.task-item');

        if (taskItems.length === 0) {
            if (tasks.length === 0) {
                dom.addTaskButton.focus();
                return;
            }

            /* Tasks still exist, but the current search has no matches. */
            dom.taskSearch.focus();
            return;
        }

        const nextIndex = deletedVisibleIndex < 0
            ? 0
            : (deletedVisibleIndex < taskItems.length ? deletedVisibleIndex : taskItems.length - 1);
        const nextItem = taskItems[nextIndex];
        const nextDeleteButton = nextItem ? nextItem.querySelector('.delete-btn') : null;

        if (nextDeleteButton) {
            nextDeleteButton.focus();
            return;
        }

        dom.addTaskButton.focus();
    }


    /* ========================================
       11. Task Completion
    ======================================== */

    /**
     * Updates the completion status of the selected task.
     * Missing or invalid IDs leave the tasks array unchanged.
     *
     * @param {string} taskId - The unique ID of the task to update.
     * @param {boolean} isCompleted - True when the task should be marked completed.
     */
    function updateTaskCompletion(taskId, isCompleted) {
        const task = findTaskById(taskId);

        if (!task) {
            console.warn('Unable to update completion because the task ID was missing or invalid.');
            renderTasks();
            return;
        }

        task.completed = Boolean(isCompleted);
        saveTasks();

        renderTasks();
        restoreFocusAfterCompletionChange(task.id);
    }

    /**
     * Returns keyboard focus to the checkbox of the updated task
     * after the list has been re-rendered.
     *
     * @param {string} taskId - The task whose checkbox should receive focus.
     */
    function restoreFocusAfterCompletionChange(taskId) {
        const checkbox = findTaskCheckbox(taskId);

        if (checkbox) {
            checkbox.focus();
            return;
        }

        dom.addTaskButton.focus();
    }

    /**
     * Finds the current completion checkbox for a task after re-rendering.
     *
     * @param {string} taskId - The task whose checkbox should be found.
     * @returns {HTMLInputElement|null} The matching checkbox, if it exists.
     */
    function findTaskCheckbox(taskId) {
        if (typeof taskId !== 'string' || taskId === '') {
            return null;
        }

        const taskItems = dom.taskList.querySelectorAll('.task-item');

        for (let index = 0; index < taskItems.length; index += 1) {
            const taskItem = taskItems[index];

            if (taskItem.dataset.taskId === taskId) {
                return taskItem.querySelector('.task-checkbox');
            }
        }

        return null;
    }

    /**
     * Finds a task by its unique ID.
     *
     * @param {string} taskId - The task ID to look up.
     * @returns {Task|null} The matching task, or null when the ID is missing or unknown.
     */
    function findTaskById(taskId) {
        if (typeof taskId !== 'string' || taskId === '') {
            return null;
        }

        return tasks.find((task) => task.id === taskId) || null;
    }

    /**
     * Checks the title and priority before a task is created or updated.
     * Invalid fields receive accessible validation feedback.
     *
     * @param {string} title - Trimmed task title.
     * @param {string} priority - Selected priority value.
     * @returns {boolean} True when the form values are valid.
     */
    function validateTaskForm(title, priority) {
        clearFormValidation();

        if (title === '') {
            showFieldValidationError(
                dom.taskTitle,
                'Please enter a task title.'
            );
            return false;
        }

        if (!SUPPORTED_PRIORITIES.includes(priority)) {
            showFieldValidationError(
                dom.taskPriority,
                'Please choose a valid priority.'
            );
            return false;
        }

        return true;
    }

    /**
     * Marks a field as invalid and announces the error message.
     *
     * @param {HTMLInputElement|HTMLSelectElement} field - The invalid form field.
     * @param {string} message - The validation message to announce.
     */
    function showFieldValidationError(field, message) {
        field.setCustomValidity(message);
        field.setAttribute('aria-invalid', 'true');
        field.reportValidity();
        field.focus();
    }

    /**
     * Clears custom validation messages from the task form fields.
     */
    function clearFormValidation() {
        const fields = [dom.taskTitle, dom.taskPriority];

        fields.forEach((field) => {
            field.setCustomValidity('');
            field.removeAttribute('aria-invalid');
        });
    }

    /**
     * Creates a unique task ID.
     * Uses crypto.randomUUID() when the browser supports it.
     *
     * @returns {string} A unique task identifier.
     */
    function createTaskId() {
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
            return window.crypto.randomUUID();
        }

        return 'task-' + Date.now() + '-' + Math.random().toString(16).slice(2);
    }


    /* ========================================
       12. Task Rendering
    ======================================== */

    /**
     * Renders the tasks for the current view after search, priority
     * filtering and sorting. The original tasks array is left unchanged.
     * The list is cleared first so tasks are not duplicated.
     */
    function renderTasks() {
        const visibleTasks = getVisibleTasks();

        dom.taskList.replaceChildren();

        visibleTasks.forEach((task) => {
            dom.taskList.appendChild(createTaskElement(task));
        });

        updateEmptyState(visibleTasks.length);

        /*
         * Dashboard statistics and progress always use every stored
         * task, even when the visible list is filtered.
         */
        const stats = updateDashboardStats();
        updateCompletionProgress(stats.total, stats.completed);
    }

    /**
     * Creates a single task list item from a task object.
     * User-provided text is inserted with textContent.
     *
     * @param {Task} task - The task to display.
     * @returns {HTMLLIElement} The completed task element.
     */
    function createTaskElement(task) {
        const taskItem = document.createElement('li');
        taskItem.className = 'task-item';
        taskItem.dataset.taskId = task.id;

        if (task.completed) {
            taskItem.classList.add('completed');
        }

        taskItem.appendChild(createTaskCheckbox(task));
        taskItem.appendChild(createTaskContent(task));
        taskItem.appendChild(createTaskActions(task));

        return taskItem;
    }

    /**
     * Creates the completion checkbox for a task.
     * The checked state always matches the stored task data.
     *
     * @param {Task} task - The task that owns the checkbox.
     * @returns {HTMLInputElement} The checkbox element.
     */
    function createTaskCheckbox(task) {
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'task-checkbox';
        checkbox.checked = task.completed;
        checkbox.setAttribute(
            'aria-label',
            task.completed
                ? 'Mark ' + task.title + ' as pending'
                : 'Mark ' + task.title + ' as completed'
        );

        return checkbox;
    }

    /**
     * Creates the title, optional description, priority and due date.
     *
     * @param {Task} task - The task whose details should be shown.
     * @returns {HTMLDivElement} The task content container.
     */
    function createTaskContent(task) {
        const content = document.createElement('div');
        content.className = 'task-content';

        const title = document.createElement('h3');
        title.className = 'task-title';
        title.textContent = task.title;
        content.appendChild(title);

        if (task.description !== '') {
            const description = document.createElement('p');
            description.className = 'task-description';
            description.textContent = task.description;
            content.appendChild(description);
        }

        content.appendChild(createTaskMeta(task));

        return content;
    }

    /**
     * Creates the priority badge and optional due date.
     *
     * @param {Task} task - The task whose metadata should be shown.
     * @returns {HTMLDivElement} The metadata container.
     */
    function createTaskMeta(task) {
        const meta = document.createElement('div');
        meta.className = 'task-meta';

        const priorityBadge = document.createElement('span');
        priorityBadge.className = 'priority-badge priority-' + task.priority;
        priorityBadge.textContent = formatPriorityLabel(task.priority);
        meta.appendChild(priorityBadge);

        if (task.dueDate !== '') {
            const dueDate = document.createElement('span');
            dueDate.textContent = 'Due ' + formatDueDate(task.dueDate);
            meta.appendChild(dueDate);
        }

        return meta;
    }

    /**
     * Creates the Edit and Delete buttons for a task.
     *
     * @param {Task} task - The task that owns the action buttons.
     * @returns {HTMLDivElement} The actions container.
     */
    function createTaskActions(task) {
        const actions = document.createElement('div');
        actions.className = 'task-actions';

        const editButton = document.createElement('button');
        editButton.type = 'button';
        editButton.className = 'task-action-btn edit-btn';
        editButton.textContent = 'Edit';
        editButton.setAttribute('aria-label', 'Edit ' + task.title);

        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.className = 'task-action-btn delete-btn';
        deleteButton.textContent = 'Delete';
        deleteButton.setAttribute('aria-label', 'Delete ' + task.title);

        actions.appendChild(editButton);
        actions.appendChild(deleteButton);

        return actions;
    }

    /**
     * Shows the empty state when there are no tasks, when the current
     * view has no matching tasks, or when search and priority filters
     * hide every remaining task. The heading and message change to
     * match that case.
     *
     * @param {number} visibleCount - The number of tasks currently shown.
     */
    function updateEmptyState(visibleCount) {
        const heading = dom.emptyState.querySelector('h3');
        const message = dom.emptyState.querySelector('p');
        const hasStoredTasks = tasks.length > 0;
        const hasVisibleTasks = visibleCount > 0;

        if (hasVisibleTasks) {
            dom.emptyState.hidden = true;
            return;
        }

        const searchIsActive = getNormalisedSearchQuery() !== '';
        const priorityFilterIsActive = appState.priorityFilter !== 'all';

        if (searchIsActive || priorityFilterIsActive) {
            if (heading) {
                heading.textContent = 'No matching tasks';
            }
            if (message) {
                message.textContent = 'No tasks match the current search or priority filter.';
            }
            dom.emptyState.hidden = false;
            return;
        }

        if (!hasStoredTasks) {
            if (heading) {
                heading.textContent = 'No tasks found';
            }
            if (message) {
                message.textContent = 'Add your first task to get started.';
            }
            dom.emptyState.hidden = false;
            return;
        }

        if (appState.activeView === 'pending') {
            if (heading) {
                heading.textContent = 'No pending tasks';
            }
            if (message) {
                message.textContent = 'You have no incomplete tasks right now.';
            }
            dom.emptyState.hidden = false;
            return;
        }

        if (appState.activeView === 'completed') {
            if (heading) {
                heading.textContent = 'No completed tasks';
            }
            if (message) {
                message.textContent = 'Complete a task to see it here.';
            }
            dom.emptyState.hidden = false;
            return;
        }

        if (heading) {
            heading.textContent = 'No matching tasks';
        }
        if (message) {
            message.textContent = 'No tasks match the current search or priority filter.';
        }
        dom.emptyState.hidden = false;
    }


    /* ========================================
       13. Task Search and Priority Filtering
    ======================================== */

    /**
     * Stores the current search text and updates the visible task list.
     * Leading and trailing spaces are ignored when matching tasks.
     */
    function handleSearchInput() {
        appState.searchQuery = dom.taskSearch.value;
        renderTasks();
    }

    /**
     * Stores the selected priority and updates the visible task list.
     * Choosing All priorities removes the priority restriction and
     * keeps the current search query.
     */
    function handlePriorityFilterChange() {
        appState.priorityFilter = dom.priorityFilter.value;
        renderTasks();
    }

    /**
     * Returns the tasks that should appear in the list.
     * View filtering is applied first, then search and priority.
     * Matching tasks are then sorted without changing the original array.
     *
     * @returns {Task[]} The filtered and sorted tasks to display.
     */
    function getVisibleTasks() {
        const query = getNormalisedSearchQuery();
        const matchingTasks = tasks.filter((task) => {
            return taskMatchesView(task) &&
                taskMatchesSearch(task, query) &&
                taskMatchesPriority(task);
        });

        return sortTasks(matchingTasks);
    }

    /**
     * Checks whether a task belongs in the current navigation view.
     * Dashboard and All tasks show every stored task.
     *
     * @param {Task} task - The task to check.
     * @returns {boolean} True when the task should be shown in this view.
     */
    function taskMatchesView(task) {
        if (appState.activeView === 'pending') {
            return task.completed === false;
        }

        if (appState.activeView === 'completed') {
            return task.completed === true;
        }

        return true;
    }

    /**
     * Returns a trimmed, lower-case search query so matching ignores
     * extra spaces and letter case.
     *
     * @returns {string} The normalised search query.
     */
    function getNormalisedSearchQuery() {
        return appState.searchQuery.trim().toLowerCase();
    }

    /**
     * Checks whether a task title or description contains the search query.
     * An empty query matches every task so priority filtering can still apply.
     *
     * @param {Task} task - The task to check.
     * @param {string} query - The normalised search query.
     * @returns {boolean} True when the task should be shown.
     */
    function taskMatchesSearch(task, query) {
        if (query === '') {
            return true;
        }

        const title = task.title.toLowerCase();
        const description = task.description.toLowerCase();

        return title.includes(query) || description.includes(query);
    }

    /**
     * Checks whether a task matches the selected priority filter.
     * All priorities allows every task through.
     *
     * @param {Task} task - The task to check.
     * @returns {boolean} True when the task should be shown.
     */
    function taskMatchesPriority(task) {
        if (appState.priorityFilter === 'all') {
            return true;
        }

        return task.priority === appState.priorityFilter;
    }


    /* ========================================
       14. Task Sorting
    ======================================== */

    /**
     * Stores the selected sort option and updates the visible task list.
     */
    function handleSortChange() {
        appState.sortOption = dom.taskSort.value;
        renderTasks();
    }

    /**
     * Returns a sorted copy of the supplied tasks.
     * The original list and the tasks array are left unchanged.
     *
     * @param {Task[]} taskList - The tasks to sort.
     * @returns {Task[]} A new array in the selected sort order.
     */
    function sortTasks(taskList) {
        const sortedTasks = taskList.slice();

        sortedTasks.sort(compareTasks);
        return sortedTasks;
    }

    /**
     * Compares two tasks using the current sort option.
     * Chronological sorting uses creation timestamps rather than task IDs.
     *
     * @param {Task} firstTask - The first task to compare.
     * @param {Task} secondTask - The second task to compare.
     * @returns {number} A negative, zero or positive sort result.
     */
    function compareTasks(firstTask, secondTask) {
        if (appState.sortOption === 'oldest') {
            return compareCreatedAt(firstTask, secondTask);
        }

        if (appState.sortOption === 'due-date') {
            return compareDueDates(firstTask, secondTask);
        }

        if (appState.sortOption === 'priority') {
            return comparePriorities(firstTask, secondTask);
        }

        if (appState.sortOption === 'alphabetical') {
            return compareTitles(firstTask, secondTask);
        }

        /* Default and "newest" both show the most recently created tasks first. */
        return compareCreatedAt(secondTask, firstTask);
    }

    /**
     * Compares two tasks by creation timestamp, earliest first.
     *
     * @param {Task} firstTask - The first task to compare.
     * @param {Task} secondTask - The second task to compare.
     * @returns {number} A negative, zero or positive sort result.
     */
    function compareCreatedAt(firstTask, secondTask) {
        return firstTask.createdAt.localeCompare(secondTask.createdAt);
    }

    /**
     * Compares two tasks by due date, earliest first.
     * Tasks without a due date appear after tasks that have one.
     *
     * @param {Task} firstTask - The first task to compare.
     * @param {Task} secondTask - The second task to compare.
     * @returns {number} A negative, zero or positive sort result.
     */
    function compareDueDates(firstTask, secondTask) {
        const firstHasDueDate = firstTask.dueDate !== '';
        const secondHasDueDate = secondTask.dueDate !== '';

        if (!firstHasDueDate && !secondHasDueDate) {
            return 0;
        }

        if (!firstHasDueDate) {
            return 1;
        }

        if (!secondHasDueDate) {
            return -1;
        }

        return firstTask.dueDate.localeCompare(secondTask.dueDate);
    }

    /**
     * Compares two tasks by priority.
     * High appears before Medium, and Medium appears before Low.
     *
     * @param {Task} firstTask - The first task to compare.
     * @param {Task} secondTask - The second task to compare.
     * @returns {number} A negative, zero or positive sort result.
     */
    function comparePriorities(firstTask, secondTask) {
        return getPriorityRank(firstTask.priority) - getPriorityRank(secondTask.priority);
    }

    /**
     * Returns a numeric rank for a priority value.
     * Lower numbers are shown first.
     *
     * @param {string} priority - The stored priority value.
     * @returns {number} The sort rank for that priority.
     */
    function getPriorityRank(priority) {
        if (priority === 'high') {
            return 0;
        }

        if (priority === 'medium') {
            return 1;
        }

        return 2;
    }

    /**
     * Compares two task titles alphabetically, ignoring letter case.
     *
     * @param {Task} firstTask - The first task to compare.
     * @param {Task} secondTask - The second task to compare.
     * @returns {number} A negative, zero or positive sort result.
     */
    function compareTitles(firstTask, secondTask) {
        return firstTask.title.localeCompare(secondTask.title, 'en-GB', {
            sensitivity: 'base'
        });
    }


    /* ========================================
       15. Sidebar Navigation
    ======================================== */

    /**
     * Reads the selected view from a navigation button and switches to it.
     *
     * @param {MouseEvent} event - The navigation button click event.
     */
    function handleNavClick(event) {
        const selectedView = event.currentTarget.dataset.view;

        if (!selectedView) {
            return;
        }

        setActiveView(selectedView);
    }

    /**
     * Stores the selected view and updates the page without reloading.
     * Task data, search, filtering and sorting are preserved.
     *
     * @param {string} view - The view to display.
     */
    function setActiveView(view) {
        appState.activeView = view;
        updateActiveNavigation();
        updatePageHeader();
        updateViewVisibility();
        renderTasks();
    }

    /**
     * Highlights the active navigation button and updates aria-current.
     */
    function updateActiveNavigation() {
        dom.navButtons.forEach((button) => {
            const isActive = button.dataset.view === appState.activeView;

            button.classList.toggle('active', isActive);

            if (isActive) {
                button.setAttribute('aria-current', 'true');
            } else {
                button.removeAttribute('aria-current');
            }
        });
    }

    /**
     * Updates the page heading and description for the current view.
     */
    function updatePageHeader() {
        const viewDetails = getViewDetails(appState.activeView);

        dom.pageTitle.textContent = viewDetails.title;
        dom.pageDescription.textContent = viewDetails.description;
    }

    /**
     * Shows only the sections that belong to the current view.
     * Dashboard statistics and progress appear on the Dashboard only.
     */
    function updateViewVisibility() {
        const isDashboard = appState.activeView === 'dashboard';
        const isSettings = appState.activeView === 'settings';

        dom.statsSection.hidden = !isDashboard;
        dom.progressSection.hidden = !isDashboard;
        dom.tasksSection.hidden = isSettings;
        dom.settingsSection.hidden = !isSettings;
        dom.addTaskButton.hidden = isSettings;
    }

    /**
     * Returns the heading and description for a navigation view.
     *
     * @param {string} view - The active view name.
     * @returns {{title: string, description: string}} The heading details.
     */
    function getViewDetails(view) {
        if (view === 'all') {
            return {
                title: 'All tasks',
                description: 'View and manage every task in one place.'
            };
        }

        if (view === 'pending') {
            return {
                title: 'Pending',
                description: 'Focus on tasks that still need to be completed.'
            };
        }

        if (view === 'completed') {
            return {
                title: 'Completed',
                description: 'Review tasks you have already finished.'
            };
        }

        if (view === 'settings') {
            return {
                title: 'Settings',
                description: 'Review appearance, task preferences and data options. All Settings features are available now.'
            };
        }

        return {
            title: 'Dashboard',
            description: 'Organise your tasks and stay productive.'
        };
    }


    /* ========================================
       16. Dashboard Statistics
    ======================================== */

    /**
     * Recalculates the four dashboard statistics from the tasks array
     * and writes the results into the existing statistic cards.
     * An empty array displays zero for every statistic.
     *
     * @returns {{total: number, completed: number}} Task totals reused by the progress bar.
     */
    function updateDashboardStats() {
        const total = tasks.length;
        let pending = 0;
        let completed = 0;
        let overdue = 0;
        const today = getTodayDateString();

        tasks.forEach((task) => {
            if (task.completed) {
                completed += 1;
                return;
            }

            pending += 1;

            if (isTaskOverdue(task, today)) {
                overdue += 1;
            }
        });

        dom.totalTasks.textContent = String(total);
        dom.pendingTasks.textContent = String(pending);
        dom.completedTasks.textContent = String(completed);
        dom.overdueTasks.textContent = String(overdue);

        return {
            total: total,
            completed: completed
        };
    }

    /**
     * Checks whether an incomplete task is overdue.
     * Tasks due today, tasks without a due date and completed tasks
     * are not treated as overdue.
     *
     * @param {Task} task - The task to check.
     * @param {string} today - Today's local calendar date in YYYY-MM-DD format.
     * @returns {boolean} True when the task is incomplete and due before today.
     */
    function isTaskOverdue(task, today) {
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
    function getTodayDateString() {
        const today = new Date();
        const year = today.getFullYear();
        const month = String(today.getMonth() + 1).padStart(2, '0');
        const day = String(today.getDate()).padStart(2, '0');

        return year + '-' + month + '-' + day;
    }

    /* ========================================
       17. Completion Progress
    ======================================== */

    /**
     * Updates the progress bar, percentage text and completion summary.
     * An empty task list shows 0% so the percentage never becomes NaN or Infinity.
     * The percentage is rounded to the nearest whole number.
     *
     * @param {number} total - The total number of tasks.
     * @param {number} completed - The number of completed tasks.
     */
    function updateCompletionProgress(total, completed) {
        const percentage = total === 0
            ? 0
            : Math.round((completed / total) * 100);
        const percentageText = percentage + '%';
        const summary = completed + ' of ' + total + ' tasks completed';

        /* Update the visible percentage, native progress value and summary. */
        dom.progressPercentage.textContent = percentageText;
        dom.completionProgress.value = percentage;
        dom.completionProgress.textContent = percentageText;
        dom.progressDescription.textContent = summary;

        /*
         * Keep the progress bar accessible by announcing the current
         * percentage and the completed-task summary.
         */
        dom.completionProgress.setAttribute('aria-valuenow', String(percentage));
        dom.completionProgress.setAttribute('aria-valuemin', '0');
        dom.completionProgress.setAttribute('aria-valuemax', '100');
        dom.completionProgress.setAttribute(
            'aria-valuetext',
            summary + ' (' + percentageText + ')'
        );
    }


    /* ========================================
       18. Helper Functions
    ======================================== */

    /**
     * Converts a priority value into a readable label.
     *
     * @param {string} priority - The stored priority value.
     * @returns {string} The capitalised priority label.
     */
    function formatPriorityLabel(priority) {
        return priority.charAt(0).toUpperCase() + priority.slice(1);
    }

    /**
     * Formats a YYYY-MM-DD date as a readable British date.
     * The date parts are applied locally so the displayed day does not shift.
     *
     * @param {string} dueDate - The stored due date.
     * @returns {string} The formatted due date.
     */
    function formatDueDate(dueDate) {
        const dateParts = dueDate.split('-');
        const year = Number(dateParts[0]);
        const month = Number(dateParts[1]);
        const day = Number(dateParts[2]);
        const localDate = new Date(year, month - 1, day);

        return localDate.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        });
    }


    /* ========================================
       19. DOM Validation
    ======================================== */

    /**
     * Checks that every required DOM element exists.
     * Missing selectors are listed in the browser console.
     *
     * @param {Array<{selector: string, element: Element|NodeList|null, isCollection?: boolean}>} requiredElements
     * @returns {boolean} True when all required elements were found.
     */
    function validateRequiredElements(requiredElements) {
        const missingSelectors = [];

        requiredElements.forEach(({ selector, element, isCollection }) => {
            const isMissingCollection = isCollection && element.length === 0;
            const isMissingElement = !isCollection && element === null;

            if (isMissingCollection || isMissingElement) {
                missingSelectors.push(selector);
            }
        });

        if (missingSelectors.length > 0) {
            console.error(
                'TaskFlow initialisation failed. The following required DOM elements are missing:',
                missingSelectors.join(', ')
            );
            return false;
        }

        return true;
    }


    /* ========================================
       20. Theme
    ======================================== */

    /**
     * Restores the saved theme, synchronises the Settings radios
     * and listens for operating-system colour-scheme changes.
     */
    function initialiseTheme() {
        currentThemePreference = getStoredThemePreference();

        applyThemePreference(currentThemePreference);
        syncThemeControls(currentThemePreference);
        watchSystemThemeChanges();
    }

    /**
     * Applies the theme chosen in Settings and saves that preference.
     *
     * @param {Event} event - The radio change event.
     */
    function handleThemeInputChange(event) {
        const preference = event.target.value;

        if (!isSupportedTheme(preference)) {
            syncThemeControls(currentThemePreference);
            return;
        }

        currentThemePreference = preference;
        applyThemePreference(preference);
        saveThemePreference(preference);
        syncThemeControls(preference);
    }

    /**
     * Re-applies System default when the operating system theme changes.
     * Explicit Light or Dark preferences are left unchanged.
     */
    function handleSystemThemeChange() {
        if (currentThemePreference === 'system') {
            applyThemePreference('system');
        }
    }

    /**
     * Reads the saved theme preference.
     * Missing, invalid or inaccessible values fall back to System default.
     *
     * @returns {'light'|'dark'|'system'} The theme preference to use.
     */
    function getStoredThemePreference() {
        try {
            const storedValue = localStorage.getItem(THEME_STORAGE_KEY);

            if (isSupportedTheme(storedValue)) {
                return storedValue;
            }
        } catch (error) {
            console.error('TaskFlow could not read the saved theme. Using System default.', error);
        }

        return DEFAULT_THEME;
    }

    /**
     * Saves the selected theme preference without touching task storage.
     *
     * @param {'light'|'dark'|'system'} preference - The theme preference to save.
     * @returns {boolean} True when the preference was saved successfully.
     */
    function saveThemePreference(preference) {
        try {
            localStorage.setItem(THEME_STORAGE_KEY, preference);
            return true;
        } catch (error) {
            console.error('TaskFlow could not save the theme preference.', error);
            return false;
        }
    }

    /**
     * Applies the resolved light or dark theme to the document.
     *
     * @param {'light'|'dark'|'system'} preference - The selected theme preference.
     */
    function applyThemePreference(preference) {
        const resolvedTheme = resolveTheme(preference);

        document.documentElement.setAttribute('data-theme', resolvedTheme);
        document.documentElement.setAttribute('data-theme-preference', preference);
    }

    /**
     * Converts a theme preference into the light or dark theme to display.
     *
     * @param {'light'|'dark'|'system'} preference - The selected theme preference.
     * @returns {'light'|'dark'} The theme that should be shown.
     */
    function resolveTheme(preference) {
        if (preference === 'light' || preference === 'dark') {
            return preference;
        }

        return getSystemTheme();
    }

    /**
     * Detects the operating system colour scheme.
     *
     * @returns {'light'|'dark'} The current system theme.
     */
    function getSystemTheme() {
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            return 'dark';
        }

        return 'light';
    }

    /**
     * Checks the Settings radio that matches the saved theme preference.
     *
     * @param {'light'|'dark'|'system'} preference - The theme preference to show as selected.
     */
    function syncThemeControls(preference) {
        if (!dom.themeInputs) {
            return;
        }

        dom.themeInputs.forEach((input) => {
            input.checked = input.value === preference;
        });
    }

    /**
     * Listens for operating-system theme changes when the browser supports it.
     */
    function watchSystemThemeChanges() {
        if (!window.matchMedia) {
            return;
        }

        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

        if (typeof mediaQuery.addEventListener === 'function') {
            mediaQuery.addEventListener('change', handleSystemThemeChange);
            return;
        }

        if (typeof mediaQuery.addListener === 'function') {
            mediaQuery.addListener(handleSystemThemeChange);
        }
    }

    /**
     * Checks whether a value is a supported theme preference.
     *
     * @param {*} value - The value to check.
     * @returns {boolean} True when the value is light, dark or system.
     */
    function isSupportedTheme(value) {
        return SUPPORTED_THEMES.indexOf(value) !== -1;
    }


    /* ========================================
       21. Task Preferences
    ======================================== */

    /**
     * Restores saved task preferences, synchronises the Settings
     * dropdowns and applies the default sorting to the task list.
     */
    function initialiseTaskPreferences() {
        taskPreferences = getStoredTaskPreferences();
        syncPreferenceControls();
        applyDefaultSort();
    }

    /**
     * Saves the selected default priority without changing existing tasks.
     */
    function handleDefaultPriorityChange() {
        const selectedPriority = dom.defaultPriority.value;

        if (!isSupportedPriority(selectedPriority)) {
            syncPreferenceControls();
            return;
        }

        taskPreferences.defaultPriority = selectedPriority;
        saveTaskPreferences();
        syncPreferenceControls();
    }

    /**
     * Saves the selected default sorting and applies it immediately.
     * The dashboard Sort by control is updated to match the new default.
     */
    function handleDefaultSortChange() {
        const selectedSort = dom.defaultSort.value;

        if (!isSupportedSortOption(selectedSort)) {
            syncPreferenceControls();
            return;
        }

        taskPreferences.defaultSort = selectedSort;
        saveTaskPreferences();
        syncPreferenceControls();
        applyDefaultSort();
        renderTasks();
    }

    /**
     * Reads saved task preferences from localStorage.
     * Missing, invalid or inaccessible values fall back to Medium and Newest first.
     *
     * @returns {{defaultPriority: string, defaultSort: string}} Validated preferences.
     */
    function getStoredTaskPreferences() {
        const fallbackPreferences = {
            defaultPriority: DEFAULT_PRIORITY,
            defaultSort: DEFAULT_SORT
        };

        try {
            const storedValue = localStorage.getItem(PREFERENCES_STORAGE_KEY);

            if (storedValue === null || storedValue === '') {
                return fallbackPreferences;
            }

            return getValidStoredPreferences(JSON.parse(storedValue));
        } catch (error) {
            console.error('TaskFlow could not load saved preferences. Using the default values.', error);
            return fallbackPreferences;
        }
    }

    /**
     * Converts parsed preference data into a valid preference object.
     * Invalid fields fall back independently so one bad value does not
     * discard the other saved preference.
     *
     * @param {*} parsedValue - The value returned by JSON.parse().
     * @returns {{defaultPriority: string, defaultSort: string}} Validated preferences.
     */
    function getValidStoredPreferences(parsedValue) {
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
     * Saves the current task preferences without touching task or theme storage.
     *
     * @returns {boolean} True when the preferences were saved successfully.
     */
    function saveTaskPreferences() {
        try {
            localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify({
                defaultPriority: taskPreferences.defaultPriority,
                defaultSort: taskPreferences.defaultSort
            }));
            return true;
        } catch (error) {
            console.error('TaskFlow could not save task preferences.', error);
            return false;
        }
    }

    /**
     * Updates the Settings dropdowns so they match the saved preferences.
     */
    function syncPreferenceControls() {
        if (dom.defaultPriority) {
            dom.defaultPriority.value = taskPreferences.defaultPriority;
        }

        if (dom.defaultSort) {
            dom.defaultSort.value = taskPreferences.defaultSort;
        }
    }

    /**
     * Applies the saved default sorting to the current view.
     * Temporary Sort by changes are left in place until this is called again.
     */
    function applyDefaultSort() {
        appState.sortOption = taskPreferences.defaultSort;

        if (dom.taskSort) {
            dom.taskSort.value = taskPreferences.defaultSort;
        }
    }

    /**
     * Checks whether a value is a supported task priority.
     *
     * @param {*} value - The value to check.
     * @returns {boolean} True when the value is low, medium or high.
     */
    function isSupportedPriority(value) {
        return SUPPORTED_PRIORITIES.indexOf(value) !== -1;
    }

    /**
     * Checks whether a value is a supported sorting option.
     *
     * @param {*} value - The value to check.
     * @returns {boolean} True when the value is a supported sort option.
     */
    function isSupportedSortOption(value) {
        return SUPPORTED_SORT_OPTIONS.indexOf(value) !== -1;
    }


    /* ========================================
       22. Task Export
    ======================================== */

    /**
     * Starts a JSON download of every task.
     * Search, filters, sorting and the active view are ignored so
     * the exported file always contains the full task list.
     */
    function handleExportTasksClick() {
        try {
            const exportableTasks = getExportableTasks();
            const jsonText = JSON.stringify(exportableTasks, null, 2);
            const fileName = getExportFileName();

            downloadJsonFile(jsonText, fileName);
            showExportStatus(getExportSuccessMessage(exportableTasks.length), false);
        } catch (error) {
            console.error('TaskFlow could not export tasks.', error);
            showExportStatus('TaskFlow could not start a JSON download of your tasks.', true);
        }
    }

    /**
     * Copies every stored task into a new array for export.
     * The original tasks, preferences, theme and localStorage stay unchanged.
     *
     * @returns {Task[]} A full copy of the current tasks.
     */
    function getExportableTasks() {
        return tasks.map((task) => {
            return {
                id: task.id,
                title: task.title,
                description: task.description,
                priority: task.priority,
                dueDate: task.dueDate,
                completed: task.completed,
                createdAt: task.createdAt
            };
        });
    }

    /**
     * Builds the export filename from the local calendar date.
     *
     * @returns {string} A filename such as taskflow-tasks-2026-12-29.json.
     */
    function getExportFileName() {
        return 'taskflow-tasks-' + getTodayDateString() + '.json';
    }

    /**
     * Creates a readable success message for the export status region.
     * The message confirms that a download started and does not claim
     * that the file was saved to disk.
     *
     * @param {number} taskCount - The number of exported tasks.
     * @returns {string} The status message to announce.
     */
    function getExportSuccessMessage(taskCount) {
        if (taskCount === 0) {
            return 'A JSON download of an empty task list has started. Check your browser downloads.';
        }

        if (taskCount === 1) {
            return 'A JSON download of 1 task has started. Check your browser downloads.';
        }

        return 'A JSON download of ' + taskCount + ' tasks has started. Check your browser downloads.';
    }

    /**
     * Downloads JSON text using a Blob and a temporary object URL.
     * The object URL is revoked after the download has been initiated.
     *
     * @param {string} jsonText - The formatted JSON content.
     * @param {string} fileName - The download filename.
     */
    function downloadJsonFile(jsonText, fileName) {
        const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
        let objectUrl = null;
        let downloadLink = null;

        try {
            objectUrl = URL.createObjectURL(blob);

            downloadLink = document.createElement('a');
            downloadLink.href = objectUrl;
            downloadLink.download = fileName;
            downloadLink.rel = 'noopener';

            document.body.appendChild(downloadLink);
            downloadLink.click();
        } finally {
            if (downloadLink && downloadLink.parentNode) {
                downloadLink.parentNode.removeChild(downloadLink);
            }

            revokeObjectUrlSafely(objectUrl);
        }
    }

    /**
     * Revokes a temporary object URL without interrupting the rest of the app.
     * A short delay lets the browser start the download first.
     *
     * @param {string|null} objectUrl - The object URL to revoke.
     */
    function revokeObjectUrlSafely(objectUrl) {
        if (!objectUrl) {
            return;
        }

        window.setTimeout(() => {
            try {
                URL.revokeObjectURL(objectUrl);
            } catch (error) {
                console.error('TaskFlow could not revoke the export download URL.', error);
            }
        }, 0);
    }

    /**
     * Updates the accessible export status message in Settings.
     *
     * @param {string} message - The status text to display.
     * @param {boolean} isError - True when the export failed.
     */
    function showExportStatus(message, isError) {
        if (!dom.exportStatus) {
            return;
        }

        dom.exportStatus.textContent = message;
        dom.exportStatus.classList.toggle('is-error', isError);
        dom.exportStatus.classList.toggle('is-success', !isError);
    }


    /* ========================================
       23. Task Import
    ======================================== */

    /**
     * Opens the hidden file picker so the user can choose a TaskFlow JSON file.
     * The input is cleared first so the same file can be selected again.
     */
    function handleImportTasksClick() {
        dom.importTasksInput.value = '';
        dom.importTasksInput.click();
    }

    /**
     * Leaves existing data unchanged when the file dialog is cancelled.
     */
    function handleImportFileCancel() {
        resetImportFileInput();
    }

    /**
     * Reads the selected JSON file after the user confirms a choice.
     * Cancelling the dialog produces an empty file list and changes nothing.
     */
    function handleImportFileChange() {
        const selectedFile = dom.importTasksInput.files && dom.importTasksInput.files[0];

        if (!selectedFile) {
            resetImportFileInput();
            return;
        }

        readImportFile(selectedFile);
    }

    /**
     * Clears the file input so another import can reuse the same filename.
     */
    function resetImportFileInput() {
        dom.importTasksInput.value = '';
    }

    /**
     * Reads the selected file as text and starts validation.
     * Existing tasks stay unchanged until the whole file has been validated.
     *
     * @param {File} selectedFile - The JSON file chosen by the user.
     */
    function readImportFile(selectedFile) {
        if (typeof FileReader !== 'function') {
            showImportStatus('TaskFlow could not read the selected file in this browser.', true);
            resetImportFileInput();
            return;
        }

        const reader = new FileReader();

        reader.onload = function () {
            try {
                importTasksFromJsonText(String(reader.result || ''));
            } catch (error) {
                console.error('TaskFlow could not import tasks.', error);
                showImportStatus('TaskFlow could not import tasks from the selected file.', true);
            } finally {
                resetImportFileInput();
            }
        };

        reader.onerror = function () {
            console.error('TaskFlow could not read the selected import file.');
            showImportStatus('TaskFlow could not read the selected file.', true);
            resetImportFileInput();
        };

        reader.readAsText(selectedFile);
    }

    /**
     * Parses, validates and merges tasks from JSON text.
     * Invalid files are rejected before any existing task is changed.
     *
     * @param {string} jsonText - The raw contents of the selected file.
     */
    function importTasksFromJsonText(jsonText) {
        let parsedValue;

        try {
            parsedValue = JSON.parse(jsonText);
        } catch (error) {
            console.error('TaskFlow rejected the import file because it was not valid JSON.', error);
            showImportStatus('The selected file is not valid JSON. Existing tasks were not changed.', true);
            return;
        }

        const importedTasks = getValidImportedTasks(parsedValue);

        if (!importedTasks) {
            showImportStatus('The selected file does not contain a valid TaskFlow task list. Existing tasks were not changed.', true);
            return;
        }

        mergeImportedTasks(importedTasks);
    }

    /**
     * Validates the entire imported task list against the TaskFlow schema.
     * Duplicate IDs inside the file are treated as an invalid structure.
     *
     * @param {*} parsedValue - The value returned by JSON.parse().
     * @returns {Task[]|null} Valid tasks, or null when the file must be rejected.
     */
    function getValidImportedTasks(parsedValue) {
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
     * Merges validated imported tasks with the current list.
     * Existing tasks are never overwritten. Duplicate IDs are skipped.
     * If saving fails, the in-memory list is restored so existing tasks are kept.
     *
     * @param {Task[]} importedTasks - Fully validated tasks from the import file.
     */
    function mergeImportedTasks(importedTasks) {
        const previousTasks = tasks.slice();
        const existingIds = {};
        let importedCount = 0;
        let skippedCount = 0;

        previousTasks.forEach((task) => {
            existingIds[task.id] = true;
        });

        importedTasks.forEach((task) => {
            if (existingIds[task.id]) {
                skippedCount += 1;
                return;
            }

            existingIds[task.id] = true;
            tasks.push(task);
            importedCount += 1;
        });

        if (importedCount === 0) {
            showImportStatus(getImportSuccessMessage(importedCount, skippedCount, importedTasks.length), false);
            return;
        }

        if (!saveImportedTasks()) {
            tasks.length = 0;
            previousTasks.forEach((task) => {
                tasks.push(task);
            });
            renderTasks();
            showImportStatus('TaskFlow could not save the imported tasks. Existing tasks were kept.', true);
            return;
        }

        renderTasks();
        showImportStatus(getImportSuccessMessage(importedCount, skippedCount, importedTasks.length), false);
    }

    /**
     * Saves imported tasks without using the generic task-save alert.
     * A failed write leaves localStorage unchanged.
     *
     * @returns {boolean} True when the merged task list was saved.
     */
    function saveImportedTasks() {
        try {
            if (!isLocalStorageAvailable()) {
                console.error('TaskFlow could not access local storage while importing tasks.');
                return false;
            }

            localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
            return true;
        } catch (error) {
            console.error('TaskFlow could not save imported tasks to local storage.', error);
            return false;
        }
    }

    /**
     * Builds an accessible import result message.
     *
     * @param {number} importedCount - The number of tasks added.
     * @param {number} skippedCount - The number of duplicate IDs skipped.
     * @param {number} fileCount - The number of valid tasks in the file.
     * @returns {string} The status message to announce.
     */
    function getImportSuccessMessage(importedCount, skippedCount, fileCount) {
        if (fileCount === 0) {
            return 'The selected file contained no tasks. Existing tasks were not changed.';
        }

        let message = importedCount === 1
            ? 'Imported 1 task.'
            : 'Imported ' + importedCount + ' tasks.';

        if (skippedCount === 1) {
            message += ' Skipped 1 task with a duplicate ID.';
        } else if (skippedCount > 1) {
            message += ' Skipped ' + skippedCount + ' tasks with duplicate IDs.';
        }

        return message;
    }

    /**
     * Updates the accessible import status message in Settings.
     *
     * @param {string} message - The status text to display.
     * @param {boolean} isError - True when the import failed.
     */
    function showImportStatus(message, isError) {
        if (!dom.importStatus) {
            return;
        }

        dom.importStatus.textContent = message;
        dom.importStatus.classList.toggle('is-error', isError);
        dom.importStatus.classList.toggle('is-success', !isError);
    }


    /* ========================================
       24. Clear All Tasks
    ======================================== */

    /**
     * Starts the clear-all flow.
     * An empty task list is reported immediately. Otherwise a
     * confirmation dialog is shown before any tasks are removed.
     */
    function handleClearTasksClick() {
        if (tasks.length === 0) {
            showClearStatus('There are no tasks to clear.', false);
            return;
        }

        openClearModal();
    }

    /**
     * Opens the confirmation dialog and moves focus to Cancel.
     * Cancel is focused first so a destructive action is not the default.
     */
    function openClearModal() {
        lastClearFocusedElement = document.activeElement;

        if (!dom.clearModal.open) {
            dom.clearModal.showModal();
        }

        dom.cancelClearButton.focus();
    }

    /**
     * Closes the confirmation dialog without changing any tasks.
     */
    function closeClearModal() {
        if (dom.clearModal.open) {
            dom.clearModal.close();
        }
    }

    /**
     * Closes the confirmation dialog when Escape is pressed.
     *
     * @param {KeyboardEvent} event - The dialog keydown event.
     */
    function handleClearModalKeydown(event) {
        if (event.key === 'Escape') {
            event.preventDefault();
            closeClearModal();
        }
    }

    /**
     * Restores focus after the confirmation dialog closes,
     * including when it is dismissed with Escape.
     */
    function handleClearModalClose() {
        restoreFocusAfterClearModalClose();
        lastClearFocusedElement = null;
    }

    /**
     * Returns keyboard focus to the Clear all tasks button.
     */
    function restoreFocusAfterClearModalClose() {
        if (
            lastClearFocusedElement &&
            document.contains(lastClearFocusedElement) &&
            typeof lastClearFocusedElement.focus === 'function'
        ) {
            lastClearFocusedElement.focus();
            return;
        }

        if (dom.clearTasksButton) {
            dom.clearTasksButton.focus();
        }
    }

    /**
     * Removes every task after the user confirms.
     * Only task storage is updated. Theme and preferences stay unchanged.
     * If saving fails, the previous tasks are restored and no success
     * message is shown.
     */
    function confirmClearAllTasks() {
        const previousTasks = tasks.slice();

        tasks.length = 0;

        if (!saveClearedTasks()) {
            previousTasks.forEach((task) => {
                tasks.push(task);
            });
            renderTasks();
            closeClearModal();
            showClearStatus('TaskFlow could not clear your tasks. Existing tasks were kept.', true);
            return;
        }

        renderTasks();
        closeClearModal();
        showClearStatus('All tasks have been cleared.', false);
    }

    /**
     * Saves the emptied task list without using the generic task-save alert.
     * A failed write leaves localStorage unchanged.
     *
     * @returns {boolean} True when the empty task list was saved.
     */
    function saveClearedTasks() {
        try {
            if (!isLocalStorageAvailable()) {
                console.error('TaskFlow could not access local storage while clearing tasks.');
                return false;
            }

            localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
            return true;
        } catch (error) {
            console.error('TaskFlow could not save the cleared task list to local storage.', error);
            return false;
        }
    }

    /**
     * Updates the accessible clear-all status message in Settings.
     *
     * @param {string} message - The status text to display.
     * @param {boolean} isError - True when clearing failed.
     */
    function showClearStatus(message, isError) {
        if (!dom.clearStatus) {
            return;
        }

        dom.clearStatus.textContent = message;
        dom.clearStatus.classList.toggle('is-error', isError);
        dom.clearStatus.classList.toggle('is-success', !isError);
    }


    /* ========================================
       25. Local Storage
    ======================================== */

    /**
     * Loads saved tasks from localStorage into the tasks array.
     * Missing, invalid or inaccessible data leaves the array empty
     * so the application can still start.
     */
    function loadTasks() {
        tasks.length = 0;

        try {
            if (!isLocalStorageAvailable()) {
                console.error('TaskFlow could not access local storage. Saved tasks were not loaded.');
                return;
            }

            const storedValue = localStorage.getItem(TASKS_STORAGE_KEY);

            /* A missing key means this browser has no saved TaskFlow data yet. */
            if (storedValue === null || storedValue === '') {
                return;
            }

            const parsedTasks = JSON.parse(storedValue);
            const restoredTasks = getValidStoredTasks(parsedTasks);

            restoredTasks.forEach((task) => {
                tasks.push(task);
            });
        } catch (error) {
            tasks.length = 0;
            console.error('TaskFlow could not load saved tasks. Starting with an empty task list.', error);
        }
    }

    /**
     * Saves the current tasks array to localStorage.
     * Write failures are reported to the user and do not crash the app.
     *
     * @returns {boolean} True when the tasks were saved successfully.
     */
    function saveTasks() {
        try {
            if (!isLocalStorageAvailable()) {
                reportTaskSaveFailure('TaskFlow could not access local storage.');
                return false;
            }

            localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
            return true;
        } catch (error) {
            reportTaskSaveFailure('TaskFlow could not save tasks to local storage.', error);
            return false;
        }
    }

    /**
     * Checks whether localStorage can be read from and written to.
     * Some browsers throw when storage is blocked or unavailable.
     *
     * @returns {boolean} True when localStorage is usable.
     */
    function isLocalStorageAvailable() {
        const testKey = '__taskflow_storage_test__';

        try {
            localStorage.setItem(testKey, '1');
            localStorage.removeItem(testKey);
            return true;
        } catch (error) {
            return false;
        }
    }

    /**
     * Converts parsed localStorage data into a list of valid tasks.
     * Invalid items are skipped so one damaged record does not
     * discard every other saved task.
     *
     * @param {*} parsedValue - The value returned by JSON.parse().
     * @returns {Task[]} Valid restored tasks.
     */
    function getValidStoredTasks(parsedValue) {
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
     * Validates one stored task and copies only the known properties.
     *
     * @param {*} storedTask - A parsed value from localStorage.
     * @returns {Task|null} A valid task object, or null when the data is unusable.
     */
    function createTaskFromStoredData(storedTask) {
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
     * Checks a stored due date. An empty string means no due date.
     * The value must use YYYY-MM-DD and represent a real calendar date.
     *
     * @param {string} dueDate - The stored due date value.
     * @returns {boolean} True when the due date is empty or a real YYYY-MM-DD date.
     */
    function isValidStoredDueDate(dueDate) {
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
     * Reports a localStorage save failure without claiming that
     * the tasks were stored successfully.
     *
     * @param {string} message - The failure message to report.
     * @param {*} [error] - The original storage error, when available.
     */
    function reportTaskSaveFailure(message, error) {
        if (error) {
            console.error(message, error);
        } else {
            console.error(message);
        }

        window.alert('TaskFlow could not save your tasks. Changes may be lost after you refresh or close the page.');
    }

}());
