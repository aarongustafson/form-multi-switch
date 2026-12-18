import { execFileSync } from 'node:child_process';
import {
	readFileSync,
	writeFileSync,
	mkdtempSync,
	cpSync,
	rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it, vi } from 'vitest';
import { mountDensity, mountEvents } from '../examples/behavior.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');

it('keeps event feedback inside its mounted root and releases its listeners', () => {
	const wrapper = document.createElement('div');
	wrapper.innerHTML = read(
		'examples/index/view-interaction-events/example.html',
	);
	const control = wrapper.querySelector('form-multi-switch');
	const output = wrapper.querySelector('#event-log');
	const cleanup = mountEvents(wrapper);
	control.dispatchEvent(
		new CustomEvent('form-multi-switch:change', {
			detail: { value: 'grid' },
		}),
	);
	expect(output.textContent).toContain('"value":"grid"');
	cleanup();
	const previous = output.textContent;
	control.dispatchEvent(
		new CustomEvent('form-multi-switch:change', {
			detail: { value: 'list' },
		}),
	);
	expect(output.textContent).toBe(previous);
});

it('does not configure a disposed application example after registration resolves', async () => {
	const wrapper = document.createElement('div');
	wrapper.innerHTML = read('examples/index/application-choices/example.html');
	const control = wrapper.querySelector('form-multi-switch');
	const button = wrapper.querySelector('button');
	const cleanup = mountDensity(wrapper);
	cleanup();
	await customElements.whenDefined('form-multi-switch');
	await Promise.resolve();
	expect(control.hasAttribute('choices')).toBe(false);
	expect(button.hidden).toBe(true);
});

it('publishes the existing examples with explicit module and icon closure', () => {
	const catalog = JSON.parse(read('examples/catalog.json'));
	const pkg = JSON.parse(read('package.json'));
	expect(catalog.examples).toHaveLength(21);
	expect(
		catalog.examples.filter((example) => example.storybook !== false),
	).toHaveLength(18);
	expect(pkg.exports['./examples/catalog.json']).toBe(
		'./examples/catalog.json',
	);
	expect(catalog.examples.map((example) => example.id)).toContain(
		'saved-reports-view',
	);
	for (const { output } of catalog.assets) {
		expect(pkg.files).toContain(output);
		expect(read(output).length).toBeGreaterThan(0);
	}
	for (const example of catalog.examples.filter((entry) => entry.behavior)) {
		const file = resolve(root, 'demo', example.behaviorPath);
		expect(readFileSync(file, 'utf8')).toBe(example.behavior);
		const path = file.slice(root.length + 1);
		expect(pkg.files).toContain(path);
		expect(pkg.exports[`./${path}`]).toBe(`./${path}`);
	}
});

it('shows the form and scoped handler needed to reproduce submission feedback', () => {
	const catalog = JSON.parse(read('examples/catalog.json'));
	const example = catalog.examples.find(
		(entry) => entry.id === 'required-preference',
	);
	const html = example.sources.find(
		(source) => source.language === 'html',
	).code;
	expect(html).toContain('<form id="required-form">');
	expect(html).toContain('type="submit"');
	expect(html).toContain('type="reset"');
	expect(html).toContain('<output');
	expect(html).toContain('</form>');
	expect(
		example.sources.some((source) =>
			source.code.includes('export function mountForm(root)'),
		),
	).toBe(true);
	expect(read('demo/index.html')).toContain('mountForm(document);');
});

it('offers external behavior files with their save paths instead of inline exports', () => {
	const catalog = JSON.parse(read('examples/catalog.json'));
	for (const id of ['saved-reports-view', 'report-density']) {
		const example = catalog.examples.find((entry) => entry.id === id);
		const [, script] = /script="([^"]+)"/.exec(example.html);
		expect(example.description).toContain(`href="${script}"`);
		expect(example.description).toContain(`<code>${script}</code>`);
		expect(
			example.sources.map((source) => source.code).join('\n'),
		).not.toContain('export function initialize');
		expect(example.sources[0].code).toContain('</ul>');
	}
});

it('stages the actual script and icon dependencies without authoring inputs', async () => {
	const { buildPages } = await import('../scripts/build-pages.js');
	const fixture = mkdtempSync(join(tmpdir(), 'switch-pages-'));
	try {
		for (const file of [
			'package.json',
			'README.md',
			'LICENSE',
			'index.js',
			'define.js',
			'form-multi-switch.js',
			'custom-elements.json',
			'demo',
			'examples',
		])
			cpSync(join(root, file), join(fixture, file), { recursive: true });
		const stage = await buildPages({ cwd: fixture });
		const catalog = JSON.parse(read('examples/catalog.json'));
		for (const { file, output } of catalog.assets)
			expect(readFileSync(join(stage, output))).toEqual(
				readFileSync(join(root, 'examples', file)),
			);
		expect(() =>
			readFileSync(join(stage, 'examples/index.json')),
		).toThrow();
	} finally {
		rmSync(fixture, { recursive: true, force: true });
	}
});

it('commits rebuilt examples and preserves version and tag pushes', () => {
	const fixture = mkdtempSync(join(root, '.release-fixture-'));
	const remote = mkdtempSync(join(tmpdir(), 'switch-release-origin-'));
	try {
		const developerConfig = join(remote, 'developer.gitconfig');
		writeFileSync(
			developerConfig,
			'[commit]\n\tgpgSign = true\n[gpg]\n\tprogram = missing-fixture-signer\n',
		);
		vi.stubEnv('GIT_CONFIG_GLOBAL', developerConfig);
		vi.stubEnv('GIT_CONFIG_COUNT', '2');
		vi.stubEnv('GIT_CONFIG_KEY_0', 'commit.gpgSign');
		vi.stubEnv('GIT_CONFIG_VALUE_0', 'true');
		vi.stubEnv('GIT_CONFIG_KEY_1', 'gpg.program');
		vi.stubEnv('GIT_CONFIG_VALUE_1', 'missing-fixture-signer');
		for (const file of [
			'package.json',
			'scripts',
			'examples',
			'index.js',
			'define.js',
			'form-multi-switch.js',
			'custom-elements.json',
		])
			cpSync(join(root, file), join(fixture, file), { recursive: true });
		const pkg = JSON.parse(read('package.json'));
		expect(pkg.scripts.postversion).toBe('git push --follow-tags');
		const emptyConfig = join(remote, 'empty.gitconfig');
		writeFileSync(emptyConfig, '');
		const env = {
			...Object.fromEntries(
				Object.entries(process.env).filter(
					([name]) => !name.toUpperCase().startsWith('GIT_'),
				),
			),
			GIT_CONFIG_NOSYSTEM: '1',
			GIT_CONFIG_GLOBAL: emptyConfig,
		};
		const git = (...args) =>
			execFileSync('git', args, { cwd: fixture, encoding: 'utf8', env });
		git('init', '--quiet', '--initial-branch=main');
		git('config', 'user.name', 'Release test');
		git('config', 'user.email', 'release@example.test');
		execFileSync('git', ['init', '--bare', '--quiet', remote], { env });
		git('remote', 'add', 'origin', remote);
		git('add', '.');
		git('commit', '--quiet', '-m', 'Initial fixture');
		git('push', '--quiet', '--set-upstream', 'origin', 'main');
		execFileSync('npm', ['version', `${pkg.version}-rc.1+build.2`], {
			cwd: fixture,
			env,
		});
		execFileSync('npm', ['version', 'patch'], {
			cwd: fixture,
			env,
		});
		for (const file of [
			'examples/catalog.json',
			'examples/esm/registration.html',
			'demo/index.html',
			'demo/esm.html',
			'demo/unpkg.html',
			'demo/styles.css',
			'demo/example-behaviors.js',
			'examples/assets/view-behavior.js',
		])
			expect(git('show', `HEAD:${file}`)).not.toBe('');
		const version = JSON.parse(
			readFileSync(join(fixture, 'package.json'), 'utf8'),
		).version;
		for (const name of ['esm', 'unpkg']) {
			const pin = `@aarongustafson/form-multi-switch@${version}/`;
			expect(
				readFileSync(join(fixture, `demo/${name}.html`), 'utf8'),
			).toContain(pin);
			const authored = git(
				'show',
				`HEAD:examples/${name}/${name}-cdn-import.html`,
			);
			expect(authored).toContain(pin);
			expect(authored).toContain(`<code>${version}</code>`);
		}
		expect(
			JSON.parse(
				readFileSync(join(fixture, 'examples/catalog.json'), 'utf8'),
			).component.version,
		).toBe(version);
		expect(git('status', '--porcelain')).toBe('');
		expect(
			execFileSync(
				'git',
				['--git-dir', remote, 'rev-parse', 'refs/heads/main'],
				{
					encoding: 'utf8',
					env,
				},
			),
		).toBe(git('rev-parse', 'HEAD'));
		expect(
			execFileSync(
				'git',
				['--git-dir', remote, 'rev-parse', `refs/tags/v${version}^{}`],
				{
					encoding: 'utf8',
					env,
				},
			),
		).toBe(git('rev-parse', 'HEAD'));
	} finally {
		vi.unstubAllEnvs();
		rmSync(fixture, { recursive: true, force: true });
		rmSync(remote, { recursive: true, force: true });
	}
});
