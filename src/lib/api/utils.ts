export function formBody(params: Record<string, string | null | undefined>) {
	const formBody = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value != null) {
			formBody.append(key, value);
		}
	}
	return formBody;
}

const DISALLOWED_CREDENTIALS_REGEX = /[^\x20-\x7E]/;

function decodeCredential(value: string): string {
	try {
		return decodeURIComponent(value);
	} catch {
		throw new Error('Invalid percent-encoding in credentials');
	}
}

export function wrapFetchWithCredentials(
	fetch: typeof globalThis.fetch,
	url: URL
): { fetch: typeof globalThis.fetch; url: URL } {
	let wrappedFetch = fetch;
	if (url.username && url.password) {
		const username = decodeCredential(url.username);
		const password = decodeCredential(url.password);

		if (
			DISALLOWED_CREDENTIALS_REGEX.test(username) ||
			DISALLOWED_CREDENTIALS_REGEX.test(password)
		) {
			throw new Error('Credentials must contain only printable ASCII characters');
		}
		if (username.includes(':')) {
			throw new Error('Basic auth username must not contain a colon');
		}

		wrappedFetch = async (input, init) => {
			const headers = new Headers(init?.headers);
			headers.set('Authorization', 'Basic ' + btoa(username + ':' + password));
			return fetch(input, { ...init, headers });
		};
	}

	const newUrl = new URL(url.toString());
	newUrl.username = '';
	newUrl.password = '';

	return { fetch: wrappedFetch, url: newUrl };
}
