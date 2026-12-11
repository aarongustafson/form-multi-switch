import { defineFormMultiSwitch } from '@aarongustafson/form-multi-switch/define.js';

const defined: boolean = defineFormMultiSwitch();
const control = document.createElement('form-multi-switch');
const state: 'pending' | 'loading' | 'ready' | 'error' = control.state;
const ready: Promise<void> = control.ready;
control.value = null;
control.addEventListener('form-multi-switch:change', (event) => {
	const previousValue: string | null = event.detail.previousValue;
	const index: number = event.detail.index;
	console.log(previousValue, index);
});
console.log(defined, state, ready);
