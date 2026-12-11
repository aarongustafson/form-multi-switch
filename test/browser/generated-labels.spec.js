import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

test('generated translations retain native selection, focus, nodes and reset defaults', async ({
	page,
}) => {
	await page.route('http://component.test/**', async (route) => {
		const path = new URL(route.request().url()).pathname;
		if (path === '/fixture') {
			return route.fulfill({
				contentType: 'text/html',
				body: `<!doctype html><html lang="en"><body><form>
					<form-multi-switch name="density" label="Display density" required value="comfortable"
						choices='[{"label":"Comfortable","value":"comfortable"},{"label":"Compact","value":"compact"},{"label":"Condensed","value":"condensed","disabled":true}]'>
					</form-multi-switch></form><script type="module" src="/define.js"></script></body></html>`,
			});
		}
		if (!['/define.js', '/form-multi-switch.js'].includes(path))
			return route.abort();
		return route.fulfill({
			contentType: 'text/javascript',
			body: await readFile(new URL(`../..${path}`, import.meta.url)),
		});
	});
	await page.goto('http://component.test/fixture');
	const control = page.locator('form-multi-switch');
	await expect(control).toHaveAttribute('data-multi-switch-state', 'ready');
	await control
		.getByRole('radio', { name: 'Comfortable', exact: true })
		.focus();
	await page.keyboard.press('ArrowRight');
	await expect(
		control.getByRole('radio', { name: 'Compact', exact: true }),
	).toBeChecked();
	await page.evaluate(async () => {
		const control = document.querySelector('form-multi-switch');
		window.retainedRadio = control.querySelector('input[value="compact"]');
		control
			.querySelector('fieldset')
			.append(control.querySelector('label'));
		await control.refresh();
		window.interactionEvents = [];
		window.nativeClicks = 0;
		window.retainedRadio.addEventListener(
			'click',
			() => window.nativeClicks++,
		);
		for (const name of ['activate', 'change'])
			control.addEventListener(`form-multi-switch:${name}`, (event) =>
				window.interactionEvents.push(event.detail),
			);
	});
	for (const part of ['legend', 'choices']) {
		await control.evaluate(async (element, part) => {
			if (part === 'legend') element.label = 'Densité';
			else
				element.setAttribute(
					'choices',
					JSON.stringify([
						{ label: 'Confortable', value: 'comfortable' },
						{ label: 'Compacte', value: 'compact' },
						{
							label: 'Condensée',
							value: 'condensed',
							disabled: true,
						},
					]),
				);
			await element.ready;
		}, part);
		expect(
			await control.evaluate((element) => {
				const input = element.querySelector('input[value="compact"]');
				return {
					retained: input === window.retainedRadio,
					focused: document.activeElement === input,
					value: element.value,
					submitted: new FormData(element.closest('form')).get(
						'density',
					),
					defaultChecked: input.defaultChecked,
					valid: input.checkValidity(),
					events: window.interactionEvents,
					labels: Object.fromEntries(
						[...element.querySelectorAll('input')].map((input) => [
							input.value,
							input.labels[0].textContent,
						]),
					),
				};
			}),
		).toEqual({
			retained: true,
			focused: true,
			value: 'compact',
			submitted: 'compact',
			defaultChecked: false,
			valid: true,
			events: [],
			labels:
				part === 'legend'
					? {
							comfortable: 'Comfortable',
							compact: 'Compact',
							condensed: 'Condensed',
						}
					: {
							comfortable: 'Confortable',
							compact: 'Compacte',
							condensed: 'Condensée',
						},
		});
	}
	await expect(control.getByRole('group')).toHaveAccessibleName('Densité');
	await expect(
		control.getByRole('radio', { name: 'Condensée' }),
	).toBeDisabled();
	await control.evaluate((element) => element.closest('form').reset());
	await expect(control.locator('[data-selected]')).toHaveAttribute(
		'data-value',
		'comfortable',
	);
	await control
		.getByRole('radio', { name: 'Compacte', exact: true })
		.press('Space');
	expect(
		await page.evaluate(() => ({
			clicks: window.nativeClicks,
			details: window.interactionEvents,
		})),
	).toEqual({
		clicks: 1,
		details: [
			{ value: 'compact', previousValue: 'comfortable', index: 0 },
			{ value: 'compact', previousValue: 'comfortable', index: 0 },
		],
	});
	await control.evaluate((element) => {
		element.value = null;
	});
	expect(
		await control
			.getByRole('radio', { name: 'Compacte', exact: true })
			.evaluate((input) => input.validity.valueMissing),
	).toBe(true);
});
