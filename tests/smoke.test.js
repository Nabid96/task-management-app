import { beforeEach, describe, expect, it } from 'vitest';

/*
 * Confirms that Vitest can run and that jsdom provides a
 * document and isolated localStorage for later TaskFlow tests.
 * This smoke test does not load the production application.
 */
describe('Vitest and jsdom smoke test', () => {
    beforeEach(() => {
        document.body.innerHTML = '<main id="smoke-root"><h1>TaskFlow</h1></main>';
        localStorage.clear();
    });

    it('renders and queries DOM content through jsdom', () => {
        const heading = document.querySelector('#smoke-root h1');

        expect(heading).not.toBeNull();
        expect(heading.textContent).toBe('TaskFlow');
    });

    it('stores and reads values through the jsdom localStorage API', () => {
        localStorage.setItem('taskflow-smoke-test', 'ok');

        expect(localStorage.getItem('taskflow-smoke-test')).toBe('ok');
        expect(window.localStorage).toBe(localStorage);
    });
});
