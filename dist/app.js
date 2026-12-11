import {
	chat,
	parseObject,
	download,
	store,
	restore,
	showError,
} from "./core.js";
import { observation } from "./model.js";
const $ = (id) => document.getElementById(id);
let photo = "",
	stream = null,
	note = null,
	controller = null;
let saved = restore("fieldglass-notes", []);
if (!Array.isArray(saved)) saved = [];
const connect = document.querySelector("polli-connect");
$("note-count").textContent = saved.length;
function cameraOff() {
	stream?.getTracks().forEach((t) => t.stop());
	stream = null;
	$("camera").hidden = true;
	$("capture").hidden = true;
	$("stop-camera").hidden = true;
	$("start-camera").hidden = false;
	$("photo").hidden = !photo;
	$("photo-empty").hidden = !!photo;
}
function selectPhoto(url) {
	photo = url;
	note = null;
	$("photo").src = url;
	cameraOff();
	$("followup").hidden = true;
	$("status").textContent = "Photo ready. Add a question or choose a lens.";
}
$("start-camera").onclick = async () => {
	try {
		stream = await navigator.mediaDevices.getUserMedia({
			video: { facingMode: { ideal: "environment" } },
			audio: false,
		});
		$("camera").srcObject = stream;
		$("camera").hidden = false;
		$("photo").hidden = true;
		$("photo-empty").hidden = true;
		$("capture").hidden = false;
		$("stop-camera").hidden = false;
		$("start-camera").hidden = true;
	} catch (e) {
		showError(
			$("status"),
			new Error(
				"Camera unavailable or permission was declined. You can choose a photo instead.",
			),
		);
	}
};
$("stop-camera").onclick = cameraOff;
$("capture").onclick = () => {
	const video = $("camera");
	if (!video.videoWidth) return;
	const canvas = document.createElement("canvas");
	const scale = Math.min(1, 1280 / video.videoWidth);
	canvas.width = video.videoWidth * scale;
	canvas.height = video.videoHeight * scale;
	canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
	selectPhoto(canvas.toDataURL("image/jpeg", 0.82));
};
$("file").onchange = async (e) => {
	const file = e.target.files[0];
	if (!file) return;
	try {
		if (
			!["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
			file.size > 12 * 1024 * 1024
		)
			throw new Error("Choose a JPEG, PNG or WebP photo smaller than 12 MB.");
		const image = await createImageBitmap(file);
		const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
		const c = document.createElement("canvas");
		c.width = image.width * scale;
		c.height = image.height * scale;
		c.getContext("2d").drawImage(image, 0, 0, c.width, c.height);
		image.close();
		selectPhoto(c.toDataURL("image/jpeg", 0.82));
	} catch (e) {
		showError($("status"), e);
	}
};
function renderNote() {
	const root = $("result");
	root.replaceChildren();
	const h = document.createElement("h2");
	h.textContent = note.title;
	root.append(h);
	for (const [title, body] of [
		["What is visible", note.visible],
		["A possible explanation", note.explanation],
		["What remains uncertain", note.uncertainty],
	]) {
		const heading = document.createElement("h3");
		heading.textContent = title;
		root.append(heading);
		if (Array.isArray(body)) {
			const ul = document.createElement("ul");
			for (const s of body) {
				const li = document.createElement("li");
				li.textContent = s;
				ul.append(li);
			}
			root.append(ul);
		} else {
			const p = document.createElement("p");
			p.textContent = body;
			root.append(p);
		}
	}
	const q = document.createElement("h3");
	q.textContent = "Look a little closer";
	root.append(q);
	for (const question of note.questions) {
		const b = document.createElement("button");
		b.className = "question-chip";
		b.textContent = question;
		b.onclick = () => {
			$("followup-text").value = question;
			$("followup-text").focus();
		};
		root.append(b);
	}
	$("note-date").textContent = new Date(note.date).toLocaleDateString();
	$("followup").hidden = false;
}
async function run(fn) {
	if (controller) return;
	controller = new AbortController();
	$("observe").disabled = $("ask").disabled = true;
	$("cancel").hidden = false;
	$("status").classList.remove("error");
	try {
		await fn(controller.signal);
	} catch (e) {
		$("status").classList.add("error");
		showError($("status"), e);
	} finally {
		controller = null;
		$("observe").disabled = $("ask").disabled = false;
		$("cancel").hidden = true;
	}
}
$("cancel").onclick = () => controller?.abort();
$("observe").onclick = () =>
	run(async (signal) => {
		if (!photo) throw new Error("Take or choose a photo first.");
		$("status").textContent = "Looking for evidence in your photo…";
		const prompt = `Explain this photo through ${$("lens").value}, in ${$("language").value}. ${$("question").value} Return JSON {title,visible:[observations],explanation,uncertainty,questions:[3 useful next questions]}. Distinguish observations from guesses. Do not invent invisible details, claim an exact species, make diagnoses, assess structural safety or decide if something is edible. Keep the explanation under 150 words.`;
		const answer = await chat(
			connect.apiKey,
			"openai/gpt-5.4-nano",
			[
				{
					role: "user",
					content: [
						{ type: "text", text: prompt },
						{ type: "image_url", image_url: { url: photo, detail: "low" } },
					],
				},
			],
			{ signal, json: true, maxTokens: 900 },
		);
		note = {
			...observation(parseObject(answer)),
			date: new Date().toISOString(),
			lens: $("lens").value,
			question: $("question").value,
			followups: [],
		};
		renderNote();
		$("conversation").textContent = "";
		$("status").textContent =
			"Field note ready. Check the uncertain details by observation.";
	});
$("ask").onclick = () =>
	run(async (signal) => {
		if (!note || !photo) return;
		const question = $("followup-text").value.trim();
		if (!question) throw new Error("Write a follow-up question first.");
		$("status").textContent = "Following your question…";
		const answer = await chat(
			connect.apiKey,
			"openai/gpt-5.4-nano",
			[
				{
					role: "user",
					content: [
						{
							type: "text",
							text: `In ${$("language").value}, answer this photo question cautiously in under 100 words: ${question}. Previous note: ${JSON.stringify(note)}. Separate evidence from uncertainty.`,
						},
						{ type: "image_url", image_url: { url: photo, detail: "low" } },
					],
				},
			],
			{ signal, maxTokens: 400 },
		);
		note.followups.push({ question, answer });
		$("conversation").textContent = note.followups
			.map((f) => `${f.question}\n${f.answer}`)
			.join("\n\n");
		$("followup-text").value = "";
		$("status").textContent = "Follow-up added.";
	});
$("save").onclick = () => {
	if (!note) return;
	try {
		saved = [{ ...note }, ...saved.filter((n) => n.date !== note.date)].slice(
			0,
			30,
		);
		store("fieldglass-notes", saved);
		$("note-count").textContent = saved.length;
		$("status").textContent =
			"Saved on this device. Photos are not saved with the note.";
	} catch (e) {
		showError($("status"), e);
	}
};
$("export").onclick = () =>
	note && download("fieldglass-note.json", JSON.stringify(note, null, 2));
$("open-notebook").onclick = () => {
	const root = $("saved-notes");
	root.replaceChildren();
	if (!saved.length) {
		const p = document.createElement("p");
		p.textContent = "Your saved observations will appear here.";
		root.append(p);
	}
	for (const item of saved) {
		const a = document.createElement("article");
		const h = document.createElement("h3");
		h.textContent = item.title;
		const p = document.createElement("p");
		p.textContent = item.explanation;
		const b = document.createElement("button");
		b.textContent = "Export";
		b.onclick = () =>
			download("fieldglass-note.json", JSON.stringify(item, null, 2));
		const remove = document.createElement("button");
		remove.textContent = "Remove from this device";
		remove.onclick = () => {
			saved = saved.filter((n) => n.date !== item.date);
			try {
				store("fieldglass-notes", saved);
				a.remove();
				$("note-count").textContent = saved.length;
			} catch (e) {
				showError($("status"), e);
			}
		};
		a.append(h, p, b, remove);
		root.append(a);
	}
	$("notebook").showModal();
};
window.addEventListener("pagehide", cameraOff);
