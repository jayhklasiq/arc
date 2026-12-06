// Fixed-window rate limiting for public endpoints. Counters live in this
// process's memory, which is enough for the single Node server that runs this
// app: a restart clears the windows and a second instance would keep its own.
// A multi-instance deployment needs to count in MongoDB instead.

// Next.js re-evaluates modules on every change, so the store is cached on
// globalThis to keep the counters across reloads, the same way store.js keeps
// its connection.
const globalForThrottle = globalThis;

if (!globalForThrottle.__arcThrottle) {
	globalForThrottle.__arcThrottle = { windows: new Map() };
}

/** Drops windows that have already reset, so the map cannot grow forever. */
function sweep(now) {
	const { windows } = globalForThrottle.__arcThrottle;

	for (const [key, window] of windows) {
		if (window.resetAt <= now) {
			windows.delete(key);
		}
	}
}

/**
 * Counts one attempt against a key inside the current window.
 *
 * Returns `allowed` and, when it is false, the `retryAfter` seconds a caller
 * should wait before trying again.
 */
export function consume({ key, limit, windowMs, now = Date.now() }) {
	const { windows } = globalForThrottle.__arcThrottle;
	const window = windows.get(key);

	// Pruning on write keeps the cost off the common path.
	if (windows.size > 500) {
		sweep(now);
	}

	if (!window || window.resetAt <= now) {
		windows.set(key, { count: 1, resetAt: now + windowMs });
		return { allowed: true, retryAfter: 0 };
	}

	if (window.count >= limit) {
		return { allowed: false, retryAfter: Math.ceil((window.resetAt - now) / 1000) };
	}

	window.count += 1;
	return { allowed: true, retryAfter: 0 };
}

/**
 * The address to count a request against. Behind a proxy the client is the
 * first entry of x-forwarded-for; without one the request has no useful
 * address, so every such caller shares the "unknown" bucket and only the
 * overall limit applies to them.
 */
export function clientKey(request) {
	const forwarded = request.headers.get("x-forwarded-for");

	if (forwarded) {
		const first = forwarded.split(",")[0].trim();
		if (first) return first;
	}

	return request.headers.get("x-real-ip")?.trim() || "unknown";
}
