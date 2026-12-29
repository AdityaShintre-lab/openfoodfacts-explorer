import { describe, it, expect, vi } from 'vitest';
import { wrapFetchWithCredentials } from './utils';

describe('wrapFetchWithCredentials', () => {
	it('removes credentials from URL', () => {
		const url = new URL('https://user:pass@example.com/api');
		const mockFetch = vi.fn();

		const { url: cleanedUrl } = wrapFetchWithCredentials(mockFetch as typeof fetch, url);

		expect(cleanedUrl.toString()).toBe('https://example.com/api');
	});

	it('accepts digits in credentials', async () => {
		const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response());
		const { fetch: wrappedFetch, url: cleanedUrl } = wrapFetchWithCredentials(
			mockFetch,
			new URL('https://user1:pass1@example.com')
		);

		await wrappedFetch(cleanedUrl);

		const [, init] = mockFetch.mock.calls[0];
		expect(new Headers(init?.headers).get('Authorization')).toBe('Basic ' + btoa('user1:pass1'));
	});

	it('accepts and decodes digits and symbols while preserving the request headers', async () => {
		const url = new URL('https://user1%40test:p%3Ass%21%25@example.com/api');
		const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response());
		const { fetch: wrappedFetch, url: cleanedUrl } = wrapFetchWithCredentials(mockFetch, url);

		await wrappedFetch(cleanedUrl, { headers: { 'X-Test': 'kept' } });

		const [input, init] = mockFetch.mock.calls[0];
		const headers = new Headers(init?.headers);
		expect(input).toEqual(new URL('https://example.com/api'));
		expect(headers.get('Authorization')).toBe('Basic ' + btoa('user1@test:p:ss!%'));
		expect(headers.get('X-Test')).toBe('kept');
		expect(url.username).toBe('user1%40test');
		expect(url.password).toBe('p%3Ass%21%25');
	});

	it.each([
		'https://us%00er:pass@example.com',
		'https://user:pa%0Ass@example.com',
		'https://user:pass%0A@example.com',
		'https://user:pa%7Fss@example.com',
		'https://us%C3%A9r:pass@example.com'
	])('rejects non-printable ASCII or non-ASCII credentials', (value) => {
		expect(() => wrapFetchWithCredentials(vi.fn<typeof fetch>(), new URL(value))).toThrow(
			'Credentials must contain only printable ASCII characters'
		);
	});

	it('rejects a percent-encoded colon in the username', () => {
		expect(() =>
			wrapFetchWithCredentials(vi.fn<typeof fetch>(), new URL('https://us%3Aer:pass@example.com'))
		).toThrow('Basic auth username must not contain a colon');
	});

	it('rejects malformed percent encoding without exposing credentials', () => {
		expect(() =>
			wrapFetchWithCredentials(vi.fn<typeof fetch>(), new URL('https://user:pass%ZZ@example.com'))
		).toThrow('Invalid percent-encoding in credentials');
	});

	it('does not modify fetch when no credentials are present', () => {
		const url = new URL('https://example.com/api');
		const mockFetch = vi.fn();

		const result = wrapFetchWithCredentials(mockFetch as typeof fetch, url);

		expect(result.fetch).toBe(mockFetch);
	});
});
