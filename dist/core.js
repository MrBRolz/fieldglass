export const API = "https://gen.pollinations.ai";

export async function request(
	path,
	{ key, body, signal, method = "POST", binary = false } = {},
) {
	if (!key)
		throw new Error(
			"Connect your Pollinations account first. Your own approved credit pays for each request.",
		);
	const headers = { Authorization: `Bearer ${key}` };
	if (body && !(body instanceof FormData))
		headers["Content-Type"] = "application/json";
	const response = await fetch(`${API}${path}`, {
		method,
		headers,
		signal,
		body:
			body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
		credentials: "omit",
	});
	if (!response.ok) {
		let message = `Pollinations returned HTTP ${response.status}.`;
		try {
			const data = await response.json();
			message = data.error?.message || data.message || message;
		} catch {}
		if (response.status === 401)
			message =
				"Your connection expired. Disconnect and reconnect Pollinations.";
		if (response.status === 402)
			message =
				"The approved credit or key budget is insufficient. Check your Pollinations dashboard or reconnect with a suitable budget.";
		throw new Error(message);
	}
	return binary ? response.blob() : response.json();
}

export async function chat(key, model, messages, options = {}) {
	const result = await request("/v1/chat/completions", {
		key,
		signal: options.signal,
		body: {
			model,
			messages,
			...(model === "openai/gpt-5.4-nano" ? { reasoning_effort: "none" } : {}),
			max_tokens: options.maxTokens || 1000,
			...(options.json ? { response_format: { type: "json_object" } } : {}),
		},
	});
	const content = result.choices?.[0]?.message?.content;
	if (typeof content !== "string" || !content.trim())
		throw new Error(
			"The model returned no usable answer. No result was saved.",
		);
	return content;
}

export function parseObject(text) {
	const clean = text
		.trim()
		.replace(/^```(?:json)?\s*/i, "")
		.replace(/\s*```$/, "");
	let value;
	try {
		value = JSON.parse(clean);
	} catch {
		throw new Error(
			"The model did not return valid JSON. Try a shorter, more specific request.",
		);
	}
	if (!value || typeof value !== "object" || Array.isArray(value))
		throw new Error("The model returned the wrong result shape.");
	return value;
}

export async function catalog(query = "") {
	const response = await fetch(`${API}/v1/models${query}`, {
		credentials: "omit",
	});
	if (!response.ok)
		throw new Error("The live model list is unavailable. Reload to try again.");
	const value = await response.json();
	const models = Array.isArray(value) ? value : value.data;
	if (!Array.isArray(models))
		throw new Error("The model list could not be read.");
	return models;
}

export const text = (value, max = 4000) =>
	typeof value === "string" ? value.slice(0, max) : "";
export const list = (value, max = 6) =>
	Array.isArray(value)
		? value
				.slice(0, max)
				.filter((v) => typeof v === "string")
				.map((v) => v.slice(0, 1200))
		: [];
export function download(name, body, type = "application/json") {
	const url = URL.createObjectURL(new Blob([body], { type }));
	const a = document.createElement("a");
	a.href = url;
	a.download = name;
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function store(key, value) {
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {
		throw new Error(
			"This device could not save the record. Export it as a file instead.",
		);
	}
}
export function restore(key, fallback) {
	try {
		return JSON.parse(localStorage.getItem(key)) ?? fallback;
	} catch {
		return fallback;
	}
}
export function showError(element, error) {
	element.textContent =
		error.name === "AbortError"
			? "Request cancelled. Work already performed by a provider may still be billed."
			: error.message;
}
