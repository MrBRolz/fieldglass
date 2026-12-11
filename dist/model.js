import { text, list } from "./core.js";
export function observation(value) {
	const note = {
		title: text(value.title, 160),
		visible: list(value.visible),
		explanation: text(value.explanation),
		uncertainty: text(value.uncertainty),
		questions: list(value.questions, 3),
	};
	if (
		!note.title ||
		!note.visible.length ||
		!note.explanation ||
		!note.uncertainty
	)
		throw new Error(
			"The model left out the evidence or uncertainty. Try asking again with a clearer photo.",
		);
	return note;
}
