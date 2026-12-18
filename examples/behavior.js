export function mountDensity(root) {
	const control = root.querySelector('#js-density');
	const button = root.querySelector('#set-density');
	const controller = new AbortController();
	const hidden = button.hidden;
	customElements.whenDefined('form-multi-switch').then(async () => {
		if (controller.signal.aborted) return;
		try {
			control.configure({
				name: 'density',
				label: 'Display density',
				choices: [
					{ label: 'Comfortable', value: 'comfortable' },
					{ label: 'Compact', value: 'compact' },
					{ label: 'Condensed', value: 'condensed' },
				],
				value: 'comfortable',
			});
			await control.ready;
			if (controller.signal.aborted) return;
			button.hidden = false;
			button.addEventListener(
				'click',
				() => {
					control.value = 'compact';
				},
				{ signal: controller.signal },
			);
		} catch (error) {
			console.error(
				'The configured demo control could not initialize.',
				error,
			);
		}
	});
	return () => {
		controller.abort();
		button.hidden = hidden;
	};
}

export function mountForm(root) {
	const form = root.querySelector('#required-form');
	const controller = new AbortController();
	form.addEventListener(
		'submit',
		(event) => {
			event.preventDefault();
			form.querySelector('output').textContent = JSON.stringify(
				Object.fromEntries(new FormData(form)),
			);
		},
		{ signal: controller.signal },
	);
	return () => controller.abort();
}

export function mountEvents(root) {
	const control = root.querySelector('#event-view');
	const output = root.querySelector('#event-log');
	const controller = new AbortController();
	const entries = [];
	for (const name of ['activate', 'change']) {
		control.addEventListener(
			`form-multi-switch:${name}`,
			(event) => {
				entries.unshift(`${name} ${JSON.stringify(event.detail)}`);
				entries.length = Math.min(entries.length, 6);
				output.textContent = entries.join('\n');
			},
			{ signal: controller.signal },
		);
	}
	return () => controller.abort();
}

export function mountStatus(root) {
	const control = root.querySelector('#behavior');
	const status = root.querySelector('[data-status]');
	const controller = new AbortController();
	const update = () => {
		if (control.state === 'ready')
			status.textContent = status.dataset.readyMessage;
		if (control.state === 'error')
			status.textContent = status.dataset.errorMessage;
	};
	for (const name of ['ready', 'error'])
		control.addEventListener(`form-multi-switch:${name}`, update, {
			signal: controller.signal,
		});
	update();
	return () => controller.abort();
}
