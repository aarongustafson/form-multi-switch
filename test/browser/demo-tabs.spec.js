import { expect, test } from '@playwright/test';
import { serveDemo } from './demo-fixture.js';

for (const delayed of [false, true]) {
	test(`demo tabs preserve generated choices and behavior${delayed ? ' after delayed loading' : ''}`, async ({
		page,
	}) => {
		await serveDemo(page, { tabs: true });
		let release;
		const loading = new Promise((resolve) => {
			release = resolve;
		});
		if (delayed) {
			await page.route(
				'https://cdn.jsdelivr.net/npm/@aarongustafson/tabbed-interface@3.2.0/define.js',
				async (route) => {
					await loading;
					await route.fallback();
				},
			);
		}
		await page.goto('http://code-demo.test/demo/index.html', {
			waitUntil: 'domcontentloaded',
		});
		await expect(page.locator('#demo-tabs-controls')).toHaveCount(1);
		const examples = [
			['#attribute-choices', '#billing', 'monthly'],
			['#application-choices', '#js-density', 'compact'],
			['#report-density', '#behavior', 'compact'],
		];
		const toggle = page.locator('#demo-tabs-controls button');
		if (!delayed)
			await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		for (const [section, selector, value] of examples) {
			const example = page.locator(section);
			const control = page.locator(selector);
			await expect(control).toHaveAttribute(
				'data-multi-switch-state',
				'ready',
			);
			if (!delayed)
				await example
					.getByRole('tab', { name: 'Live example', exact: true })
					.click();
			if (selector === '#js-density') {
				await example
					.getByRole('button', { name: 'Set “Compact” via the API' })
					.click();
			} else {
				await control.locator(`input[value="${value}"]`).focus();
				await page.keyboard.press('Space');
			}
			await expect(control).toHaveJSProperty('value', value);
			await control.evaluate((element) => {
				element.dataset.demoReadyEvents = '0';
				element.addEventListener('form-multi-switch:ready', () => {
					element.dataset.demoReadyEvents = String(
						Number(element.dataset.demoReadyEvents) + 1,
					);
				});
			});
		}
		const radios = await Promise.all(
			examples.map(([, selector, value]) =>
				page
					.locator(`${selector} input[value="${value}"]`)
					.elementHandle(),
			),
		);
		release();
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		for (let cycle = 0; cycle < 2; cycle++) {
			for (const on of [false, true]) {
				await toggle.click();
				await expect(toggle).toHaveAttribute(
					'aria-pressed',
					String(on),
				);
				for (const [
					index,
					[section, selector, value],
				] of examples.entries()) {
					const control = page.locator(selector);
					await expect(control).toHaveJSProperty('value', value);
					await expect(control).toHaveAttribute(
						'data-demo-ready-events',
						'0',
					);
					expect(
						await control
							.locator(`input[value="${value}"]`)
							.evaluate(
								(element, original) =>
									element === original && element.checked,
								radios[index],
							),
					).toBe(true);
					await expect(
						page.locator(`${section} .demo`),
					).toBeVisible();
				}
				expect(
					await page
						.locator('[data-preview]')
						.evaluate((element) => element.style.lineHeight),
				).toBe('1.2');
			}
		}
	});
}
