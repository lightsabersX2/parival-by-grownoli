import { a as withKeys, i as vShow, n as createApp, o as withModifiers, r as vModelText, t as Transition } from "./vue-runtime-dom-B2dr5LnG.js";
import { C as withCtx, S as watch, _ as nextTick, b as openBlock, c as createBlock, f as createStaticVNode, h as defineComponent, i as Teleport, l as createCommentVNode, m as createVNode, o as computed, p as createTextVNode, r as Fragment, s as createBaseVNode, u as createElementBlock, v as onBeforeUnmount, w as withDirectives, x as renderList, y as onMounted } from "./vue-runtime-core-Dka7Ph4p.js";
import { Q as normalizeStyle, Z as normalizeClass, _ as shallowRef, et as toDisplayString, f as reactive, p as ref, w as unref } from "./vue-reactivity-CKuNBnRY.js";
import { t as purify_default } from "./dompurify-B37S_0yx.js";
import { t as x } from "./marked-DgCVPZEW.js";
// \0vite/modulepreload-polyfill.js
(function polyfill() {
	const relList = document.createElement("link").relList;
	if (relList && relList.supports && relList.supports("modulepreload")) return;
	for (const link of document.querySelectorAll("link[rel=\"modulepreload\"]")) processPreload(link);
	new MutationObserver((mutations) => {
		for (const mutation of mutations) {
			if (mutation.type !== "childList") continue;
			for (const node of mutation.addedNodes) if (node.tagName === "LINK" && node.rel === "modulepreload") processPreload(node);
		}
	}).observe(document, {
		childList: true,
		subtree: true
	});
	function getFetchOpts(link) {
		const fetchOpts = {};
		if (link.integrity) fetchOpts.integrity = link.integrity;
		if (link.referrerPolicy) fetchOpts.referrerPolicy = link.referrerPolicy;
		if (link.crossOrigin === "use-credentials") fetchOpts.credentials = "include";
		else if (link.crossOrigin === "anonymous") fetchOpts.credentials = "omit";
		else fetchOpts.credentials = "same-origin";
		return fetchOpts;
	}
	function processPreload(link) {
		if (link.ep) return;
		link.ep = true;
		const fetchOpts = getFetchOpts(link);
		fetch(link.href, fetchOpts);
	}
})();
// server/merge.ts
var newerSet = (a, b) => b.date.localeCompare(a.date) || b.run.localeCompare(a.run);
/** Adds to `shown` what `next` has that it lacks; returns the ids of the runs added. */
function mergeProjects(shown, next) {
	const added = [];
	for (const p of next) {
		const here = shown.find((x) => x.key === p.key);
		if (!here) {
			shown.push(p);
			added.push(...p.sets.map((s) => s.id));
			continue;
		}
		for (const s of p.sets) if (!here.sets.some((x) => x.id === s.id)) here.sets.push(s), added.push(s.id);
		here.sets.sort(newerSet);
	}
	return added;
}
/** A project's latest run date, for sorting the sidebar by recency. */
var latest = (p) => p.sets.reduce((d, s) => s.date > d ? s.date : d, "");
var recentFirst = (a, b) => latest(b).localeCompare(latest(a)) || a.name.localeCompare(b.name, "en");
/** The projects whose name holds the search text, ignoring case and accents: "malmo" finds Malmö Bageri. */
var fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
var matchingProjects = (ps, query) => {
	const q = fold(query.trim());
	return q ? ps.filter((p) => fold(p.name).includes(q)) : ps;
};
// server/feedback.ts
function byVersion(fb, latest) {
	const out = {};
	for (const [k, v] of Object.entries(fb?.versions ?? {})) out[Number(k)] = { ...v };
	if (fb && (fb.rating || fb.note)) {
		const n = fb.round ?? latest;
		out[n] = {
			...fb.rating && { rating: fb.rating },
			...fb.note && { note: fb.note },
			...out[n]
		};
	}
	return out;
}
function applyVersion(fb, latest, round, patch) {
	const all = byVersion(fb, latest);
	const v = { ...all[round] };
	if (patch.rating !== void 0) patch.rating ? v.rating = patch.rating : delete v.rating;
	if (patch.note !== void 0) patch.note ? v.note = patch.note : delete v.note;
	if (patch.pins !== void 0) patch.pins.length ? v.pins = patch.pins : delete v.pins;
	all[round] = v;
	const versions = {};
	for (const [k, x] of Object.entries(all)) if (x.rating || x.note || x.pins?.length) versions[k] = x;
	return { versions };
}
/** The version the person rated highest for this ad, a star beating a thumbs up and a tie going to the later one; null when
* they gave no version a thumbs up or a star. Drives the My Favourites view. */
function favouriteRound(fb, latest) {
	const rank = {
		star: 2,
		up: 1
	};
	let best = null;
	let top = 0;
	for (const [k, v] of Object.entries(byVersion(fb, latest))) {
		const r = rank[v.rating ?? ""] ?? 0;
		if (r && r >= top && (r > top || Number(k) > (best ?? 0))) [top, best] = [r, Number(k)];
	}
	return best;
}
var avg = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
/** A critic average this far above the latest version's is a real preference; less is critic noise. */
var CLEARLY_BETTER = .5;
/** The ad's best version: the latest, unless an earlier one scored at least CLEARLY_BETTER higher, the later one
* winning a tie. A latest version without a critique is the final render and stays the best. */
function bestRound(ad) {
	if (ad.kept) return ad.kept;
	const last = ad.rounds[ad.rounds.length - 1];
	const lastScores = Object.values(last.critique?.scores ?? {});
	if (!lastScores.length) return last.n;
	let best = last.n;
	let top = avg(lastScores) + CLEARLY_BETTER;
	for (const r of ad.rounds.slice(0, -1)) {
		const s = Object.values(r.critique?.scores ?? {});
		if (s.length && avg(s) >= top) [top, best] = [avg(s), r.n];
	}
	return best;
}
/** The version a set opens on: 0, each ad at its best version, when the critic scored any of them; otherwise the latest. */
var startRound = (set) => set.ads.some((a) => a.rounds.some((r) => r.critique?.scores)) ? 0 : set.maxRound;
/** Per version: each criterion's average over the round's ads, and how many ads got each rating. Column 0 is each ad
* at its own best version. */
function criteriaTable(set) {
	const sums = {};
	const every = {};
	const add = (n, r) => {
		for (const [k, v] of Object.entries(r.critique?.scores ?? {})) {
			((sums[k] ??= {})[n] ??= []).push(v);
			(every[n] ??= []).push(v);
		}
	};
	for (const ad of set.ads) {
		for (const r of ad.rounds) add(r.n, r);
		add(0, ad.rounds.find((r) => r.n === bestRound(ad)));
	}
	const criteria = {};
	for (const [k, per] of Object.entries(sums)) for (const [n, xs] of Object.entries(per)) (criteria[k] ??= {})[Number(n)] = Math.round(avg(xs) * 10) / 10;
	const ratings = {};
	for (const ad of set.ads) {
		const all = byVersion(set.feedback.ads[ad.format], set.maxRound);
		for (const [n, v] of Object.entries(all)) if (v.rating) (ratings[Number(n)] ??= {
			down: 0,
			up: 0,
			star: 0
		})[v.rating]++;
		const b = all[bestRound(ad)]?.rating;
		if (b) (ratings[0] ??= {
			down: 0,
			up: 0,
			star: 0
		})[b]++;
	}
	const overall = {};
	for (const [n, xs] of Object.entries(every)) overall[Number(n)] = Math.round(avg(xs) * 10) / 10;
	return {
		criteria,
		ratings,
		overall
	};
}
/** The version columns Scores per Version shows: the three latest, so the table stays one width. */
var shownVersions = (maxRound, keep = 3) => Array.from({ length: Math.min(maxRound, keep) }, (_, i) => maxRound - Math.min(maxRound, keep) + i + 1);
// src/history.ts
var History = class {
	done = [];
	undone = [];
	push(step) {
		this.done.push(step);
		this.undone = [];
	}
	undo() {
		const s = this.done.pop() ?? null;
		if (s) this.undone.push(s);
		return s;
	}
	redo() {
		const s = this.undone.pop() ?? null;
		if (s) this.done.push(s);
		return s;
	}
};
// server/status.ts
/** Sets already on screen whose ads have gained or lost a version since; new sets are counted elsewhere. */
function changedSets(shown, now) {
	const sig = (s) => s.ads.map((a) => a.rounds.length).join(",");
	const before = new Map(shown.flatMap((p) => p.sets.map((s) => [s.id, sig(s)])));
	return now.flatMap((p) => p.sets).filter((s) => before.has(s.id) && before.get(s.id) !== sig(s)).map((s) => s.id);
}
/** What the update notice names: each project with a new run, then each with new versions of a run on screen. */
function projectUpdates(shown, now) {
	const known = new Set(shown.flatMap((p) => p.sets.map((s) => s.id)));
	const changed = new Set(changedSets(shown, now));
	const runs = now.filter((p) => p.sets.some((s) => !known.has(s.id))).map((p) => ({
		key: p.key,
		name: p.name,
		kind: "run"
	}));
	const versions = now.filter((p) => !runs.some((r) => r.key === p.key) && p.sets.some((s) => changed.has(s.id))).map((p) => ({
		key: p.key,
		name: p.name,
		kind: "versions"
	}));
	return [...runs, ...versions];
}
// src/state.ts
var projects = ref([]);
var pending = shallowRef(null);
var loaded = ref(false);
var loadFailed = ref(false);
var setIds = (ps) => new Set(ps.flatMap((p) => p.sets.map((s) => s.id)));
computed(() => pending.value ? changedSets(projects.value, pending.value).length : 0);
computed(() => {
	if (!pending.value) return 0;
	const known = setIds(projects.value);
	return [...setIds(pending.value)].filter((id) => !known.has(id)).length;
});
var SEEN_KEY = "parival.seenRuns";
function readSeen() {
	try {
		const v = localStorage.getItem(SEEN_KEY);
		return v ? new Set(JSON.parse(v)) : null;
	} catch {
		return null;
	}
}
var seenRuns = ref(/* @__PURE__ */ new Set());
function saveSeen() {
	try {
		localStorage.setItem(SEEN_KEY, JSON.stringify([...seenRuns.value]));
	} catch {}
}
var isNew = (p) => p.sets.some((s) => !seenRuns.value.has(s.id));
function markSeen(p) {
	if (!p || !isNew(p)) return;
	seenRuns.value = /* @__PURE__ */ new Set([...seenRuns.value, ...p.sets.map((s) => s.id)]);
	saveSeen();
}
/** The sidebar's order: newest run first, or by name. */
var projectSort = ref((() => {
	try {
		return localStorage.getItem("parival.projectSort") === "name" ? "name" : "recent";
	} catch {
		return "recent";
	}
})());
watch(projectSort, (v) => {
	try {
		localStorage.setItem("parival.projectSort", v);
	} catch {}
});
var sortedProjects = computed(() => [...projects.value].sort(projectSort.value === "name" ? (a, b) => a.name.localeCompare(b.name, "en") : recentFirst));
async function fetchList() {
	const r = await fetch("/api/list");
	if (!r.ok) throw new Error(String(r.status));
	return r.json();
}
async function load() {
	try {
		projects.value = await fetchList();
		pending.value = null;
		loadFailed.value = false;
		const stored = readSeen();
		seenRuns.value = stored ?? new Set(projects.value.flatMap((p) => p.sets.map((s) => s.id)));
		if (!stored) saveSeen();
	} catch {
		loadFailed.value = true;
	}
	loaded.value = true;
}
/** Looks for new sets, and new versions of sets on screen, without touching what is on screen. */
async function check() {
	try {
		const next = await fetchList();
		mergeProjects(projects.value, next);
		pending.value = changedSets(projects.value, next).length ? next : null;
	} catch {}
}
/** The projects the update notice names, new runs first. */
var updates = computed(() => pending.value ? projectUpdates(projects.value, pending.value) : []);
/** Shows the new list and opens the first project the notice named. */
async function showPending() {
	const first = updates.value[0];
	await load();
	if (first) go(first.key);
}
var app = ref(null);
var post = (path, body) => fetch(path, {
	method: "POST",
	headers: { "Content-Type": "application/json" },
	body: JSON.stringify(body)
});
async function loadApp() {
	try {
		const r = await fetch("/api/state");
		if (r.ok) app.value = await r.json();
	} catch {}
}
/** The first-open question was answered: share, or do not share. */
async function answerNotice(statistics) {
	if (app.value) app.value = {
		...app.value,
		statistics,
		noticeShown: true
	};
	await post("/api/notice", { statistics }).catch(() => {});
}
async function setStatistics(on) {
	if (app.value) app.value = {
		...app.value,
		statistics: on,
		noticeShown: app.value.noticeShown || on
	};
	await post("/api/statistics", { on }).catch(() => {});
}
/** The donation ask is due and waits for a quiet moment: no panel, no enlarged ad, no comment being written. */
var supportAsk = ref(false);
var reported = /* @__PURE__ */ new Set();
/** The person opened an ad of a finished run. The server says whether that run is new to them and the ask is due. */
async function openedRun(setId) {
	if (!findSet(setId)?.complete || reported.has(setId)) return;
	reported.add(setId);
	try {
		const r = await post("/api/opened", { set: setId });
		if (r.ok && (await r.json()).ask) supportAsk.value = true;
	} catch {}
}
/** The ask was shown, or the person said they have already supported. */
async function supportAnswer(action) {
	if (action === "supported" && app.value) app.value = {
		...app.value,
		supported: true
	};
	await post("/api/support", { action }).catch(() => {});
}
var hash = ref(location.hash);
window.addEventListener("hashchange", () => hash.value = location.hash);
var route = computed(() => {
	const m = /^#\/p\/([^/]+)/.exec(hash.value);
	return { project: m ? decodeURIComponent(m[1]) : null };
});
var go = (key) => {
	if (key !== route.value.project) window.scrollTo({ top: 0 });
	location.hash = `#/p/${encodeURIComponent(key)}`;
	hash.value = location.hash;
};
var currentProject = computed(() => projects.value.find((p) => p.key === route.value.project) ?? sortedProjects.value[0] ?? null);
watch(() => [currentProject.value?.key, currentProject.value?.sets.length], () => markSeen(currentProject.value));
/** The version chosen per set; 0 means each ad at the version the critic scored highest, which sets open on. */
var chosenRound = reactive({});
var roundOf = (set) => chosenRound[set.id] ?? startRound(set);
/** The round shown for an ad: its best one, or the set's chosen version, or the nearest earlier one this ad has. */
function shownRound(ad, n) {
	if (n === 0) n = bestRound(ad);
	return [...ad.rounds].reverse().find((r) => r.n <= n) ?? ad.rounds[0];
}
/** The person's rating and note on one version of an ad. */
var versionFeedback = (set, format, n) => byVersion(set.feedback.ads[format], set.maxRound)[n] ?? {};
/** Versions of the ad, other than `n`, that carry a note. */
var otherNotes = (set, format, n) => Object.entries(byVersion(set.feedback.ads[format], set.maxRound)).filter(([k, v]) => Number(k) !== n && v.note).map(([k, v]) => ({
	n: Number(k),
	note: v.note
}));
var panel = ref(null);
/** The pin comment being written or edited, and in which view: the panel or the full view. */
var openPin = ref(null);
/** Bumped to put the cursor in the panel's note field. */
var noteFocus = ref(0);
/** The ad shown full size over the page, or null. */
var zoom = ref(null);
/** The ad whose loops are shown side by side over the page, or null. */
var loops = ref(null);
/** One click on an ad: select it, which opens the side panel. */
var select = (set, format) => {
	panel.value = {
		set,
		format
	};
	zoom.value = null;
	openedRun(set);
};
/** The magnifying glass: select the ad and show it big. */
var enlarge = (set, format) => {
	panel.value = {
		set,
		format
	};
	zoom.value = {
		set,
		format
	};
	openedRun(set);
};
/** The ad `by` steps away in the set, wrapping at the ends. */
function stepFormat(set, format, by) {
	const n = set.ads.length;
	return set.ads[(set.ads.findIndex((a) => a.format === format) + by + n) % n].format;
}
var findSet = (id) => projects.value.flatMap((p) => p.sets).find((s) => s.id === id);
var size = (format) => format.split("-")[0];
var ratio = (format) => size(format).replace("x", ":");
var aspect = (format) => size(format).replace("x", " / ");
function dateLabel(set, siblings = [], short = false) {
	const d = set.date ? (/* @__PURE__ */ new Date(`${set.date}T12:00:00`)).toLocaleDateString("en-GB", {
		day: "numeric",
		month: short ? "short" : "long",
		...short ? {} : { year: "numeric" }
	}) : set.run;
	if (set.label) return `${d}, ${set.label}`;
	return siblings.some((s) => s !== set && s.date === set.date) ? `${d} (${set.run})` : d;
}
var fileUrl = (rel) => `/api/file?path=${encodeURIComponent(rel)}`;
/** The small JPEG of an image, for rows of ads. */
var thumbUrl = (rel) => `${fileUrl(rel)}&small`;
var saveError = ref(false);
async function saveFeedback(set, patch) {
	const before = JSON.parse(JSON.stringify(set.feedback));
	const fb = set.feedback;
	if (patch.format) fb.ads[patch.format] = applyVersion(fb.ads[patch.format], set.maxRound, patch.round ?? set.maxRound, patch);
	if (patch.setNote !== void 0) fb.set_note = patch.setNote;
	if (patch.setRating !== void 0) fb.set_rating = patch.setRating;
	try {
		const r = await fetch("/api/feedback", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				set: set.id,
				latest: set.maxRound,
				...patch
			})
		});
		if (!r.ok) throw new Error(String(r.status));
		saveError.value = false;
	} catch {
		set.feedback = before;
		saveError.value = true;
		throw new Error("not saved");
	}
}
var history = new History();
/** What the last undo or redo did, shown briefly at the bottom of the page. */
var lastAction = ref(null);
var RATING = {
	down: "Thumbs down",
	up: "Thumbs up",
	star: "Star"
};
/** A change the person made: saved, and kept so ⌘Z can put it back. */
async function change(set, patch) {
	const v = patch.format ? versionFeedback(set, patch.format, patch.round ?? set.maxRound) : null;
	const undo = v ? {
		format: patch.format,
		round: patch.round,
		...patch.rating !== void 0 && { rating: v.rating ?? null },
		...patch.note !== void 0 && { note: v.note ?? "" },
		...patch.pins !== void 0 && { pins: v.pins ?? [] }
	} : {
		...patch.setNote !== void 0 && { setNote: set.feedback.set_note ?? "" },
		...patch.setRating !== void 0 && { setRating: set.feedback.set_rating ?? null }
	};
	await saveFeedback(set, patch);
	const what = patch.rating !== void 0 || patch.setRating !== void 0 ? patch.rating ?? patch.setRating ? RATING[patch.rating ?? patch.setRating] : "Rating removed" : patch.pins !== void 0 ? "Comment on the image" : "Note";
	const where = patch.format ? `${ratio(patch.format)}, version ${patch.round}` : dateLabel(set);
	history.push({
		label: `${what} on ${where}`,
		undo: {
			set: set.id,
			patch: undo
		},
		redo: {
			set: set.id,
			patch
		}
	});
}
async function replay(step, side) {
	if (!step) return;
	const set = findSet(step[side].set);
	if (!set) return;
	await saveFeedback(set, step[side].patch).catch(() => {});
	lastAction.value = {
		text: `${side === "undo" ? "Undid" : "Redid"}: ${step.label}`,
		at: Date.now()
	};
}
var undo = () => replay(history.undo(), "undo");
var redo = () => replay(history.redo(), "redo");
var filter = ref("all");
/** The version shown for an ad: under My Favourites the one the person rated highest, otherwise the set's chosen version. */
function shownFor(set, ad) {
	if (filter.value === "liked") {
		const n = favouriteRound(set.feedback.ads[ad.format], set.maxRound);
		const r = ad.rounds.find((x) => x.n === n);
		if (r) return r;
	}
	return shownRound(ad, roundOf(set));
}
var matches = (r, f) => f === "all" || (f === "unrated" ? !r : r === "up" || r === "star");
var SCORE = {
	message_clear_3s: "Message clear in three seconds",
	exact_copy: "Copy matches the brief",
	hierarchy: "Clear hierarchy",
	legibility_phone: "Readable on a phone",
	text_amount: "Not too much text",
	photo_colour: "Natural photo colour",
	overlay_craft: "Clean shading behind the words",
	brand_fit: "Fits the brand",
	place: "The place is recognisable",
	ambition: "A designer would show it",
	desire: "Makes you want it",
	owner_would_pay: "The owner would pay to run it"
};
var scoreLabel = (k) => SCORE[k] ?? (k.endsWith("would_pay") ? SCORE.owner_would_pay : k.replace(/_/g, " "));
/** Opens these files or folders (paths inside the runs folder) in Finder. */
var reveal = (paths) => void fetch("/api/reveal", {
	method: "POST",
	headers: { "content-type": "application/json" },
	body: JSON.stringify({ paths })
});
/** A brand's runs, as the folders that hold them. */
var clientFolders = (p) => [...new Set(p.sets.map((s) => s.id.split("/")[0]))];
// src/sidebar.ts
function remembered(key) {
	let start = false;
	try {
		start = localStorage.getItem(key) === "1";
	} catch {}
	const r = ref(start);
	watch(r, (v) => {
		try {
			localStorage.setItem(key, v ? "1" : "0");
		} catch {}
	});
	return r;
}
var projectsHidden = remembered("parival.sidebar.projectsHidden");
var sidebarFolded = remembered("parival.sidebar.folded");
// src/keys.ts
var settingsOpen = ref(false);
var SHORTCUTS = [
	{
		group: "Rating",
		keys: [
			[["P"], "Thumbs up"],
			[["X"], "Thumbs down"],
			[["S"], "Star"],
			[["U"], "Remove rating"],
			[[
				"1",
				"2",
				"3"
			], "Thumbs down, thumbs up, star"],
			[["0"], "Remove rating"]
		]
	},
	{
		group: "View",
		keys: [
			[["←", "→"], "Previous and next ad"],
			[["E"], "Enlarge the ad, or go back"],
			[["Space"], "Enlarge the ad, or go back"],
			[["[", "]"], "Previous and next version"],
			[["B"], "Smart Pick of versions"],
			[["C"], "Compare every version side by side"],
			[["↓"], "In full view, move to the versions"],
			[["↑"], "In full view, move back to the ads"],
			[["Esc"], "Close"]
		]
	},
	{
		group: "Notes",
		keys: [[["Return"], "Write a note on the ad"]]
	},
	{
		group: "Changes",
		keys: [[["⌘", "Z"], "Undo"], [[
			"⇧",
			"⌘",
			"Z"
		], "Redo"]]
	},
	{
		group: "Help",
		keys: [
			[["⌘", "/"], "Show keyboard shortcuts"],
			[["⌘", ","], "Settings"],
			[["⌘", "B"], "Hide or show the sidebar"]
		]
	}
];
var RATE = {
	p: "up",
	x: "down",
	s: "star",
	u: null,
	"1": "down",
	"2": "up",
	"3": "star",
	"0": null
};
function onKey(e) {
	const typing = !!e.target.closest?.("input, textarea, select, [contenteditable]");
	const mod = e.metaKey || e.ctrlKey;
	const k = e.key.toLowerCase();
	if (settingsOpen.value && e.key === "Escape") {
		e.stopImmediatePropagation();
		return stop(e, () => settingsOpen.value = false);
	}
	if (settingsOpen.value && e.key !== "Tab") e.stopImmediatePropagation();
	if (mod && (k === "/" || k === ",")) return stop(e, () => settingsOpen.value = !settingsOpen.value);
	if (mod && k === "b") return stop(e, () => sidebarFolded.value = !sidebarFolded.value);
	if (mod && k === "z" && !typing) return stop(e, () => void (e.shiftKey ? redo() : undo()));
	if (typing || mod || e.altKey || settingsOpen.value) return;
	if (e.key === "?") return stop(e, () => settingsOpen.value = true);
	const set = panel.value ? findSet(panel.value.set) : void 0;
	const ad = set?.ads.find((a) => a.format === panel.value?.format);
	if (!set || !ad) {
		const first = currentProject.value?.sets[0];
		if (first?.ads[0] && (e.key === "ArrowRight" || e.key === "ArrowLeft")) stop(e, () => select(first.id, first.ads[0].format));
		return;
	}
	const n = shownFor(set, ad).n;
	if (k in RATE) return stop(e, () => void change(set, {
		format: ad.format,
		round: n,
		rating: RATE[k]
	}).catch(() => {}));
	if (k === "e" || e.key === " ") return stop(e, () => zoom.value ? zoom.value = null : enlarge(set.id, ad.format));
	if (k === "c") return stop(e, () => {
		zoom.value = null;
		loops.value = loops.value ? null : {
			set: set.id,
			format: ad.format
		};
	});
	if (e.key === "Enter") return stop(e, () => {
		zoom.value = null;
		noteFocus.value++;
	});
	if (k === "b") return stop(e, () => chosenRound[set.id] = roundOf(set) === 0 ? set.maxRound : 0);
	if (e.key === "[" || e.key === "]") {
		const cur = roundOf(set) === 0 ? n : roundOf(set);
		return stop(e, () => chosenRound[set.id] = Math.min(set.maxRound, Math.max(1, cur + (e.key === "]" ? 1 : -1))));
	}
}
function stop(e, run) {
	e.preventDefault();
	run();
}
// src/menu.ts
var menu = ref(null);
function openMenu(e, items) {
	e.preventDefault();
	e.stopPropagation();
	const r = e.type === "click" ? e.currentTarget?.getBoundingClientRect() : null;
	menu.value = {
		x: r ? r.left : e.clientX,
		y: r ? r.bottom + 4 : e.clientY,
		items
	};
}
var closeMenu = () => menu.value = null;
// src/theme.ts
var read = () => {
	try {
		return localStorage.getItem("theme") || "auto";
	} catch {
		return "auto";
	}
};
var theme = ref(read());
function setTheme(t) {
	theme.value = t;
	if (t === "auto") delete document.documentElement.dataset.theme;
	else document.documentElement.dataset.theme = t;
	try {
		localStorage.setItem("theme", t);
	} catch {}
}
var THEMES = [
	["light", "Light"],
	["dark", "Dark"],
	["auto", "Auto"]
];
// src/components/AppSidebar.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$15 = { class: "flex items-center gap-3 md:flex md:min-h-0 md:flex-1 md:flex-col md:items-stretch md:gap-0" };
var _hoisted_2$14 = {
	class: "flex min-w-0 flex-1 gap-0.5 overflow-x-auto md:min-h-0 md:flex-col md:overflow-visible",
	"aria-label": "Projects"
};
var _hoisted_3$12 = { class: "flex items-center justify-between pr-1 max-md:hidden" };
var _hoisted_4$10 = ["aria-expanded"];
var _hoisted_5$10 = ["title"];
var _hoisted_6$8 = { class: "mx-1 mb-1.5 flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-hover px-2 text-ink-3 focus-within:ring-2 focus-within:ring-ring max-md:hidden" };
var _hoisted_7$7 = {
	key: 0,
	class: "px-2.5 text-[12px] text-ink-3 max-md:hidden"
};
var _hoisted_8$7 = { class: "max-md:contents md:-mx-1 md:flex md:min-h-0 md:flex-1 md:flex-col md:gap-0.5 md:overflow-y-auto md:px-1" };
var _hoisted_9$7 = {
	key: 0,
	class: "px-2.5 py-1.5 text-[12px] text-ink-3 max-md:hidden"
};
var _hoisted_10$6 = ["aria-current", "onClick"];
var _hoisted_11$6 = {
	key: 0,
	class: "new-badge ml-auto"
};
var _hoisted_12$6 = {
	key: 1,
	class: "ml-auto text-[11px] tabular-nums text-ink-3"
};
var _hoisted_13$5 = { class: "flex shrink-0 flex-col gap-3 border-line pt-3 max-md:hidden md:mt-auto md:border-t" };
var _hoisted_14$5 = {
	class: "seg self-center",
	role: "group",
	"aria-label": "Appearance"
};
var _hoisted_15$5 = [
	"aria-pressed",
	"aria-label",
	"title",
	"onClick"
];
var _hoisted_16$3 = {
	viewBox: "0 0 16 16",
	class: "h-3.5 w-3.5 shrink-0",
	fill: "none",
	stroke: "currentColor",
	"stroke-width": "1.4",
	"stroke-linecap": "round",
	"aria-hidden": "true"
};
var _hoisted_17$3 = {
	key: 1,
	d: "M13.25 9.6A5.5 5.5 0 1 1 6.4 2.75a4.5 4.5 0 0 0 6.85 6.85Z",
	"stroke-linejoin": "round"
};
var _hoisted_18$3 = { key: 0 };
// src/components/AppSidebar.vue
var AppSidebar_default = /* @__PURE__ */ defineComponent({
	__name: "AppSidebar",
	setup(__props) {
		const query = ref("");
		const shown = computed(() => matchingProjects(sortedProjects.value, query.value));
		const themeMenu = (e) => openMenu(e, THEMES.map(([t, label]) => ({
			label,
			checked: theme.value === t,
			action: () => setTheme(t)
		})));
		const item = (on) => ["flex h-8 shrink-0 items-center gap-2 rounded-md px-2.5 text-left text-[13px] whitespace-nowrap transition-colors", on ? "bg-selected font-medium text-ink" : "text-ink-2 hover:bg-hover hover:text-ink"];
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("aside", { class: normalizeClass([unref(sidebarFolded) && "md:hidden", "relative flex shrink-0 flex-col gap-3 border-line bg-sidebar px-3 py-3 max-md:border-b md:sticky md:top-0 md:h-screen md:w-60 md:border-r md:py-5"]) }, [
				createBaseVNode("button", {
					type: "button",
					class: "group absolute inset-y-0 -right-2 z-10 hidden w-4 cursor-w-resize md:block",
					"aria-label": "Hide Sidebar",
					title: "Hide Sidebar (⌘B)",
					tabindex: "-1",
					onClick: _cache[0] || (_cache[0] = ($event) => sidebarFolded.value = true)
				}, [..._cache[6] || (_cache[6] = [createBaseVNode("span", {
					class: "absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-transparent transition-colors group-hover:bg-line-strong",
					"aria-hidden": "true"
				}, null, -1)])]),
				createBaseVNode("div", _hoisted_1$15, [
					_cache[11] || (_cache[11] = createStaticVNode("<div class=\"flex shrink-0 items-center gap-2.5 px-2.5 md:mb-5\"><svg viewBox=\"0 0 64 64\" class=\"h-7 w-7 shrink-0 rounded-[6px] ring-1 ring-line-strong\" aria-hidden=\"true\"><rect width=\"64\" height=\"64\" rx=\"14\" fill=\"#17171d\"></rect><path d=\"M13.5 32.5c0-12 8-21 20-21 6 0 10 2 13 5l-6 7c-2-2-4-3-7-3-6 0-10 5-10 12s4 12 10 12c3 0 6-1 8-3v-5H31.5v-8h19v17c-4 4-10 7-17 7-12 0-20-8-20-20Z\" fill=\"#f8fafc\"></path></svg><p class=\"display text-[17px] leading-tight font-bold\">Parival<span class=\"block text-[11px] font-medium tracking-normal text-ink-3 max-md:hidden\">by Grownoli</span></p></div>", 1)),
					createBaseVNode("nav", _hoisted_2$14, [
						createBaseVNode("div", _hoisted_3$12, [createBaseVNode("button", {
							type: "button",
							class: "label flex items-center gap-1 rounded-sm px-2.5 pb-1 hover:text-ink",
							"aria-expanded": !unref(projectsHidden),
							onClick: _cache[1] || (_cache[1] = ($event) => projectsHidden.value = !unref(projectsHidden))
						}, [_cache[8] || (_cache[8] = createTextVNode(" Projects ", -1)), (openBlock(), createElementBlock("svg", {
							viewBox: "0 0 16 16",
							class: normalizeClass(["h-3 w-3 transition-transform duration-150", unref(projectsHidden) && "-rotate-90"]),
							fill: "none",
							stroke: "currentColor",
							"stroke-width": "1.8",
							"stroke-linecap": "round",
							"stroke-linejoin": "round",
							"aria-hidden": "true"
						}, [..._cache[7] || (_cache[7] = [createBaseVNode("path", { d: "m4.5 6.5 3.5 3.5 3.5-3.5" }, null, -1)])], 2))], 8, _hoisted_4$10), withDirectives(createBaseVNode("button", {
							type: "button",
							class: "label rounded-sm px-1.5 pb-1 normal-case tracking-normal hover:text-ink",
							title: unref(projectSort) === "recent" ? "Sorted by latest run. Click to sort by name." : "Sorted by name. Click to sort by latest run.",
							onClick: _cache[2] || (_cache[2] = ($event) => projectSort.value = unref(projectSort) === "recent" ? "name" : "recent")
						}, toDisplayString(unref(projectSort) === "recent" ? "Recent" : "A to Z"), 9, _hoisted_5$10), [[vShow, !unref(projectsHidden)]])]),
						withDirectives(createBaseVNode("label", _hoisted_6$8, [_cache[9] || (_cache[9] = createBaseVNode("svg", {
							viewBox: "0 0 16 16",
							class: "h-3.5 w-3.5 shrink-0",
							fill: "none",
							stroke: "currentColor",
							"stroke-width": "1.5",
							"stroke-linecap": "round",
							"aria-hidden": "true"
						}, [createBaseVNode("circle", {
							cx: "7",
							cy: "7",
							r: "4.25"
						}), createBaseVNode("path", { d: "m10.25 10.25 3.25 3.25" })], -1)), withDirectives(createBaseVNode("input", {
							"onUpdate:modelValue": _cache[3] || (_cache[3] = ($event) => query.value = $event),
							type: "search",
							placeholder: "Search",
							"aria-label": "Search Projects",
							class: "min-w-0 flex-1 bg-transparent text-[13px] text-ink placeholder:text-ink-3 focus-visible:outline-none",
							onKeydown: _cache[4] || (_cache[4] = withKeys(($event) => query.value = "", ["esc"]))
						}, null, 544), [[vModelText, query.value]])], 512), [[vShow, !unref(projectsHidden) && unref(loaded)]]),
						unref(projectsHidden) && unref(loaded) ? (openBlock(), createElementBlock("p", _hoisted_7$7, toDisplayString(unref(projects).length) + " hidden", 1)) : createCommentVNode("", true),
						!unref(loaded) ? (openBlock(), createElementBlock(Fragment, { key: 1 }, renderList([
							70,
							52,
							84,
							60,
							46,
							74
						], (w) => {
							return createBaseVNode("div", {
								key: w,
								class: "skeleton mx-2.5 my-2.5 h-3 shrink-0 max-md:w-16",
								style: normalizeStyle({ width: `${w}%` }),
								"aria-hidden": "true"
							}, null, 4);
						}), 64)) : createCommentVNode("", true),
						createBaseVNode("div", _hoisted_8$7, [query.value && !shown.value.length && !unref(projectsHidden) ? (openBlock(), createElementBlock("p", _hoisted_9$7, "No matching projects")) : createCommentVNode("", true), (openBlock(true), createElementBlock(Fragment, null, renderList(shown.value, (p) => {
							return withDirectives((openBlock(), createElementBlock("button", {
								key: p.key,
								type: "button",
								class: normalizeClass(item(unref(currentProject)?.key === p.key)),
								"aria-current": unref(currentProject)?.key === p.key ? "page" : void 0,
								onClick: ($event) => unref(go)(p.key)
							}, [createBaseVNode("span", { class: normalizeClass(["min-w-0 truncate", unref(isNew)(p) && "font-semibold text-ink"]) }, toDisplayString(p.name), 3), unref(isNew)(p) && unref(currentProject)?.key !== p.key ? (openBlock(), createElementBlock("span", _hoisted_11$6, "New")) : (openBlock(), createElementBlock("span", _hoisted_12$6, toDisplayString(p.sets.length), 1))], 10, _hoisted_10$6)), [[vShow, !unref(projectsHidden)]]);
						}), 128))])
					]),
					createBaseVNode("button", {
						type: "button",
						class: "icon-btn shrink-0 md:hidden",
						"aria-label": "Appearance",
						title: "Appearance",
						"aria-haspopup": "menu",
						onClick: themeMenu
					}, [..._cache[10] || (_cache[10] = [createBaseVNode("svg", {
						viewBox: "0 0 16 16",
						class: "h-4 w-4",
						fill: "none",
						stroke: "currentColor",
						"stroke-width": "1.4",
						"aria-hidden": "true"
					}, [createBaseVNode("circle", {
						cx: "8",
						cy: "8",
						r: "5.75"
					}), createBaseVNode("path", {
						d: "M8 2.25v11.5A5.75 5.75 0 0 0 8 2.25Z",
						fill: "currentColor"
					})], -1)])])
				]),
				createBaseVNode("div", _hoisted_13$5, [createBaseVNode("button", {
					type: "button",
					class: "flex h-8 items-center gap-2 rounded-md px-2.5 text-[13px] text-ink-2 hover:bg-hover hover:text-ink",
					onClick: _cache[5] || (_cache[5] = ($event) => settingsOpen.value = true)
				}, [..._cache[12] || (_cache[12] = [createTextVNode(" Settings", -1), createBaseVNode("kbd", { class: "kbd ml-auto" }, "⌘,", -1)])]), createBaseVNode("div", _hoisted_14$5, [(openBlock(true), createElementBlock(Fragment, null, renderList(unref(THEMES), ([t, label]) => {
					return openBlock(), createElementBlock("button", {
						key: t,
						type: "button",
						class: "flex items-center gap-1.5",
						"aria-pressed": unref(theme) === t,
						"aria-label": label,
						title: label,
						onClick: ($event) => unref(setTheme)(t)
					}, [(openBlock(), createElementBlock("svg", _hoisted_16$3, [t === "light" ? (openBlock(), createElementBlock(Fragment, { key: 0 }, [_cache[13] || (_cache[13] = createBaseVNode("circle", {
						cx: "8",
						cy: "8",
						r: "2.75"
					}, null, -1)), _cache[14] || (_cache[14] = createBaseVNode("path", { d: "M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.06 1.06M11.54 11.54l1.06 1.06M3.4 12.6l1.06-1.06M11.54 4.46l1.06-1.06" }, null, -1))], 64)) : t === "dark" ? (openBlock(), createElementBlock("path", _hoisted_17$3)) : (openBlock(), createElementBlock(Fragment, { key: 2 }, [_cache[15] || (_cache[15] = createBaseVNode("circle", {
						cx: "8",
						cy: "8",
						r: "5.75"
					}, null, -1)), _cache[16] || (_cache[16] = createBaseVNode("path", {
						d: "M8 2.25v11.5A5.75 5.75 0 0 0 8 2.25Z",
						fill: "currentColor"
					}, null, -1))], 64))])), unref(theme) === t ? (openBlock(), createElementBlock("span", _hoisted_18$3, toDisplayString(label), 1)) : createCommentVNode("", true)], 8, _hoisted_15$5);
				}), 128))])])
			], 2);
		};
	}
});
// src/components/ContextMenu.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$14 = {
	key: 0,
	class: "mx-2.5 my-1 h-px bg-line",
	role: "separator"
};
var _hoisted_2$13 = ["onPointerenter", "onClick"];
var _hoisted_3$11 = {
	class: "w-4 shrink-0 text-xs",
	"aria-hidden": "true"
};
// src/components/ContextMenu.vue
var ContextMenu_default = /* @__PURE__ */ defineComponent({
	__name: "ContextMenu",
	setup(__props) {
		const el = ref(null);
		const pos = ref({
			left: 0,
			top: 0
		});
		const active = ref(-1);
		const items = computed(() => menu.value?.items ?? []);
		watch(menu, async (m) => {
			document.removeEventListener("pointerdown", onOutside, true);
			if (!m) return;
			active.value = -1;
			pos.value = {
				left: m.x,
				top: m.y
			};
			await nextTick();
			const r = el.value?.getBoundingClientRect();
			if (r) pos.value = {
				left: Math.max(8, Math.min(m.x, innerWidth - r.width - 8)),
				top: Math.max(8, Math.min(m.y, innerHeight - r.height - 8))
			};
			el.value?.focus();
			document.addEventListener("pointerdown", onOutside, true);
		});
		function onOutside(e) {
			if (!el.value?.contains(e.target)) closeMenu();
		}
		function choose(item) {
			if (!("action" in item)) return;
			closeMenu();
			item.action();
		}
		function move(dir) {
			const list = items.value;
			for (let n = 1; n <= list.length; n++) {
				const i = (active.value + dir * n + list.length) % list.length;
				if ("action" in list[i]) return void (active.value = i);
			}
		}
		function onKey(e) {
			e.stopPropagation();
			if (e.key === "Escape") closeMenu();
			else if (e.key === "ArrowDown") e.preventDefault(), move(1);
			else if (e.key === "ArrowUp") e.preventDefault(), move(-1);
			else if (e.key === "Enter" && active.value >= 0) e.preventDefault(), choose(items.value[active.value]);
		}
		onBeforeUnmount(() => document.removeEventListener("pointerdown", onOutside, true));
		return (_ctx, _cache) => {
			return openBlock(), createBlock(Teleport, { to: "body" }, [unref(menu) ? (openBlock(), createElementBlock("div", {
				key: 0,
				ref_key: "el",
				ref: el,
				class: "fixed z-[120] min-w-52 rounded-lg border border-line-strong bg-raised py-1 text-[13px] shadow-[0_8px_28px_rgba(0,0,0,0.18)] outline-none",
				style: normalizeStyle({
					left: `${pos.value.left}px`,
					top: `${pos.value.top}px`
				}),
				role: "menu",
				tabindex: "-1",
				onKeydown: onKey,
				onWheelPassive: _cache[0] || (_cache[0] = (...args) => unref(closeMenu) && unref(closeMenu)(...args)),
				onContextmenu: _cache[1] || (_cache[1] = withModifiers(() => {}, ["prevent"]))
			}, [(openBlock(true), createElementBlock(Fragment, null, renderList(items.value, (item, i) => {
				return openBlock(), createElementBlock(Fragment, { key: i }, ["separator" in item ? (openBlock(), createElementBlock("div", _hoisted_1$14)) : (openBlock(), createElementBlock("button", {
					key: 1,
					type: "button",
					role: "menuitem",
					class: normalizeClass(["mx-1 flex w-[calc(100%-0.5rem)] items-center rounded px-1.5 py-1 text-left text-ink", active.value === i ? "bg-selected" : "hover:bg-hover"]),
					onPointerenter: ($event) => active.value = i,
					onClick: ($event) => choose(item)
				}, [createBaseVNode("span", _hoisted_3$11, toDisplayString(item.checked ? "✓" : ""), 1), createTextVNode(toDisplayString(item.label), 1)], 42, _hoisted_2$13))], 64);
			}), 128))], 36)) : createCommentVNode("", true)]);
		};
	}
});
// server/critic.ts
var scoreAverage = (s) => {
	const v = Object.values(s ?? {}).filter((x) => typeof x === "number");
	return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 100) / 100 : null;
};
// src/components/PinLayer.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$13 = { class: "relative inline-block max-h-full max-w-full leading-none" };
var _hoisted_2$12 = ["src", "alt"];
var _hoisted_3$10 = [
	"aria-label",
	"title",
	"onClick"
];
var _hoisted_4$9 = { class: "mb-1.5 block text-[12px] font-semibold" };
var _hoisted_5$9 = { class: "mt-2 flex items-center gap-2" };
// src/components/PinLayer.vue
var PinLayer_default = /* @__PURE__ */ defineComponent({
	__name: "PinLayer",
	props: {
		set: {},
		format: {},
		n: {},
		src: {},
		alt: {},
		where: {},
		imgClass: {},
		imgStyle: {}
	},
	setup(__props) {
		const props = __props;
		const pins = computed(() => (versionFeedback(props.set, props.format, props.n).pins ?? []).map((p) => ({ ...p })));
		const draft = ref(null);
		const text = ref("");
		const field = ref(null);
		const mine = computed(() => openPin.value?.where === props.where ? openPin.value : null);
		watch(mine, async (o) => {
			draft.value = o ? pins.value.find((p) => p.id === o.id) ?? (o.at ? {
				id: o.id,
				...o.at,
				text: ""
			} : null) : null;
			text.value = draft.value?.text ?? "";
			await nextTick();
			field.value?.focus();
		}, { immediate: true });
		watch(() => [props.format, props.n], () => openPin.value = null);
		function place(e) {
			const box = e.currentTarget.getBoundingClientRect();
			const at = {
				x: round((e.clientX - box.left) / box.width),
				y: round((e.clientY - box.top) / box.height)
			};
			openPin.value = {
				id: Math.random().toString(36).slice(2, 9),
				where: props.where,
				at
			};
		}
		const round = (v) => Math.min(1, Math.max(0, Math.round(v * 1e3) / 1e3));
		async function save() {
			const d = draft.value;
			if (!d) return;
			const t = text.value.trim();
			const known = pins.value.some((p) => p.id === d.id);
			const next = !t ? pins.value.filter((p) => p.id !== d.id) : known ? pins.value.map((p) => p.id === d.id ? {
				...p,
				text: t
			} : p) : [...pins.value, {
				...d,
				text: t
			}];
			openPin.value = null;
			if (t !== (pins.value.find((p) => p.id === d.id)?.text ?? "")) await change(props.set, {
				format: props.format,
				round: props.n,
				pins: next
			}).catch(() => {});
		}
		const remove = () => {
			text.value = "";
			save();
		};
		function key(e) {
			e.stopPropagation();
			if (e.key === "Enter" && !e.shiftKey) {
				e.preventDefault();
				save();
			} else if (e.key === "Escape") {
				e.preventDefault();
				openPin.value = null;
			}
		}
		const number = (p) => pins.value.findIndex((x) => x.id === p.id) + 1 || pins.value.length + 1;
		const side = (p) => ({
			left: `${p.x * 100}%`,
			top: `${p.y * 100}%`,
			transform: `translate(${p.x > .55 ? "calc(-100% - 14px)" : "14px"}, ${p.y > .6 ? "calc(-100% + 12px)" : "-12px"})`
		});
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("div", _hoisted_1$13, [
				createBaseVNode("img", {
					src: __props.src,
					alt: __props.alt,
					class: normalizeClass([__props.imgClass, "cursor-crosshair"]),
					style: normalizeStyle(__props.imgStyle),
					draggable: "false",
					onClick: place
				}, null, 14, _hoisted_2$12),
				(openBlock(true), createElementBlock(Fragment, null, renderList(pins.value, (p) => {
					return openBlock(), createElementBlock("button", {
						key: p.id,
						type: "button",
						class: normalizeClass(["absolute flex h-6 min-w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full rounded-bl-none border-2 border-white bg-[#ff6d56] px-1 text-[11px] font-bold text-white shadow-[0_2px_8px_rgba(0,0,0,0.35)] transition-transform duration-150 hover:scale-110", draft.value?.id === p.id && "scale-110 ring-2 ring-[#ff6d56]/40"]),
						style: normalizeStyle({
							left: `${p.x * 100}%`,
							top: `${p.y * 100}%`
						}),
						"aria-label": `Comment ${number(p)}: ${p.text}`,
						title: p.text,
						onClick: withModifiers(($event) => openPin.value = {
							id: p.id,
							where: __props.where
						}, ["stop"])
					}, toDisplayString(number(p)), 15, _hoisted_3$10);
				}), 128)),
				draft.value && !pins.value.some((p) => p.id === draft.value.id) ? (openBlock(), createElementBlock("span", {
					key: 0,
					class: "pointer-events-none absolute flex h-6 min-w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full rounded-bl-none border-2 border-white bg-[#ff6d56] px-1 text-[11px] font-bold text-white shadow-[0_2px_8px_rgba(0,0,0,0.35)]",
					style: normalizeStyle({
						left: `${draft.value.x * 100}%`,
						top: `${draft.value.y * 100}%`
					}),
					"aria-hidden": "true"
				}, toDisplayString(pins.value.length + 1), 5)) : createCommentVNode("", true),
				draft.value ? (openBlock(), createElementBlock("div", {
					key: 1,
					class: "absolute z-10 w-64 rounded-md border border-line-strong bg-raised p-2.5 text-left leading-normal text-ink shadow-[0_12px_32px_rgba(0,0,0,0.25)]",
					style: normalizeStyle(side(draft.value)),
					onClick: _cache[2] || (_cache[2] = withModifiers(() => {}, ["stop"]))
				}, [
					createBaseVNode("label", _hoisted_4$9, "Comment " + toDisplayString(number(draft.value)) + " on version " + toDisplayString(__props.n), 1),
					withDirectives(createBaseVNode("textarea", {
						ref_key: "field",
						ref: field,
						"onUpdate:modelValue": _cache[0] || (_cache[0] = ($event) => text.value = $event),
						rows: "3",
						class: "field block w-full resize-none px-2.5 py-1.5 text-[13px]",
						placeholder: "What should change here?",
						onKeydown: key
					}, null, 544), [[vModelText, text.value]]),
					createBaseVNode("div", _hoisted_5$9, [
						pins.value.some((p) => p.id === draft.value.id) ? (openBlock(), createElementBlock("button", {
							key: 0,
							type: "button",
							class: "text-[12px] text-ink-2 underline underline-offset-2 hover:text-ink",
							onClick: remove
						}, "Delete")) : createCommentVNode("", true),
						createBaseVNode("button", {
							type: "button",
							class: "btn ml-auto !h-7 !px-2.5 !text-[12px]",
							onClick: _cache[1] || (_cache[1] = ($event) => openPin.value = null)
						}, "Cancel"),
						createBaseVNode("button", {
							type: "button",
							class: "btn-primary !h-7 !px-2.5 !text-[12px]",
							onClick: save
						}, "Save")
					])
				], 4)) : createCommentVNode("", true)
			]);
		};
	}
});
// server/types.ts
/** What each rating means. The page's tooltips and the campaign-run skill use these words. */
var RATING_MEANING = {
	star: "Locked. Agents keep this version as it is.",
	up: "Good direction. Agents build on this version.",
	down: "Wrong direction, or you dislike it. Agents move away from it."
};
// src/components/RatingControl.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$12 = {
	class: "inline-flex shrink-0 items-center",
	role: "group",
	"aria-label": "Rating"
};
var _hoisted_2$11 = [
	"aria-pressed",
	"aria-label",
	"title",
	"onClick"
];
var _hoisted_3$9 = {
	key: 0,
	viewBox: "0 0 16 16",
	class: "h-4 w-4",
	fill: "none",
	stroke: "currentColor",
	"stroke-width": "1.4",
	"stroke-linejoin": "round",
	"aria-hidden": "true"
};
var _hoisted_4$8 = ["fill"];
var _hoisted_5$8 = ["fill"];
var _hoisted_6$7 = ["fill"];
// src/components/RatingControl.vue
var RatingControl_default = /* @__PURE__ */ defineComponent({
	__name: "RatingControl",
	props: {
		value: {},
		quiet: { type: Boolean }
	},
	emits: ["change"],
	setup(__props, { emit: __emit }) {
		const props = __props;
		const emit = __emit;
		const STEPS = [
			"down",
			"up",
			"star"
		];
		const LABEL = {
			down: ["Thumbs Down", "Remove Thumbs Down"],
			up: ["Thumbs Up", "Remove Thumbs Up"],
			star: ["Star", "Remove Star"]
		};
		const pick = (s) => emit("change", props.value === s ? null : s);
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("span", _hoisted_1$12, [(openBlock(), createElementBlock(Fragment, null, renderList(STEPS, (s) => {
				return createBaseVNode("button", {
					key: s,
					type: "button",
					class: normalizeClass(["h-7 w-7 items-center justify-center rounded transition-[color,opacity,background-color] duration-150 hover:bg-hover", [__props.value === s ? s === "star" ? "text-star" : "text-ink" : "text-ink-3 hover:text-ink", __props.quiet && __props.value !== s ? "hidden group-hover/item:inline-flex group-focus-within/item:inline-flex" : "inline-flex"]]),
					"aria-pressed": __props.value === s,
					"aria-label": LABEL[s][__props.value === s ? 1 : 0],
					title: `${LABEL[s][__props.value === s ? 1 : 0]}: ${unref(RATING_MEANING)[s]}`,
					onClick: withModifiers(($event) => pick(s), ["stop"])
				}, [s === "star" ? (openBlock(), createElementBlock("svg", _hoisted_3$9, [createBaseVNode("path", {
					d: "M8 1.9l1.8 3.75 4.1.55-3 2.85.75 4.07L8 11.15l-3.65 1.97.75-4.07-3-2.85 4.1-.55Z",
					fill: __props.value === s ? "currentColor" : "none"
				}, null, 8, _hoisted_4$8)])) : (openBlock(), createElementBlock("svg", {
					key: 1,
					viewBox: "0 0 16 16",
					class: normalizeClass(["h-4 w-4", s === "down" && "-scale-y-100"]),
					fill: "none",
					stroke: "currentColor",
					"stroke-width": "1.4",
					"stroke-linejoin": "round",
					"aria-hidden": "true"
				}, [createBaseVNode("rect", {
					x: "1.75",
					y: "7",
					width: "2.5",
					height: "7",
					rx: "0.75",
					fill: __props.value === s ? "currentColor" : "none"
				}, null, 8, _hoisted_5$8), createBaseVNode("path", {
					d: "M6 13.25V7.6l2.6-4.7a1.2 1.2 0 0 1 2.2.85L10.3 6.5h2.4a1.5 1.5 0 0 1 1.47 1.8l-.85 4.3a1.6 1.6 0 0 1-1.57 1.3H6.75a.75.75 0 0 1-.75-.65Z",
					fill: __props.value === s ? "currentColor" : "none"
				}, null, 8, _hoisted_6$7)], 2))], 10, _hoisted_2$11);
			}), 64))]);
		};
	}
});
// src/components/ScoreGrid.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$11 = { class: "w-full border-collapse text-[12.5px]" };
var _hoisted_2$10 = { class: "text-ink-3" };
var _hoisted_3$8 = { class: "pb-1.5 text-left font-medium" };
var _hoisted_4$7 = ["title"];
var _hoisted_5$7 = { key: 0 };
var _hoisted_6$6 = { class: "border-b border-line text-[13.5px]" };
var _hoisted_7$6 = { class: "py-1 pr-2" };
var _hoisted_8$6 = { class: "text-ink-3" };
var _hoisted_9$6 = { class: "py-1" };
// src/components/ScoreGrid.vue
var ScoreGrid_default = /* @__PURE__ */ defineComponent({
	__name: "ScoreGrid",
	props: { set: {} },
	setup(__props) {
		const props = __props;
		const table = computed(() => criteriaTable(props.set));
		const scored = computed(() => Object.keys(table.value.criteria).length > 0);
		const versions = computed(() => [...shownVersions(props.set.maxRound), ...scored.value ? [0] : []]);
		const fmt = (v) => v === void 0 ? "–" : v.toLocaleString("en-GB", {
			minimumFractionDigits: 1,
			maximumFractionDigits: 1
		});
		const top = (row) => Math.max(...versions.value.filter((n) => n !== 0 && row[n] !== void 0).map((n) => row[n]));
		const cell = (row, n) => ["py-1 pr-3 pl-3 text-right tabular-nums", n === 0 ? "bg-hover font-semibold" : row[n] !== void 0 && row[n] === top(row) && props.set.maxRound > 1 ? "font-semibold" : "text-ink-2"];
		const RATINGS = [
			["star", "Star"],
			["up", "Thumbs up"],
			["down", "Thumbs down"]
		];
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("table", _hoisted_1$11, [
				createBaseVNode("thead", null, [createBaseVNode("tr", _hoisted_2$10, [createBaseVNode("th", _hoisted_3$8, toDisplayString(scored.value ? "Critic average, out of 5" : "The critic has not scored this run"), 1), (openBlock(true), createElementBlock(Fragment, null, renderList(versions.value, (n) => {
					return openBlock(), createElementBlock("th", {
						key: n,
						class: normalizeClass(["pr-3 pb-1.5 pl-3 text-right font-medium", n === 0 && "rounded-t-sm bg-hover text-ink-2"]),
						title: n ? "" : "Each ad at the version that won its blind test. Without one, the latest version, unless the critic scored an earlier version at least half a point higher"
					}, toDisplayString(n ? `v${n}` : "Smart Pick"), 11, _hoisted_4$7);
				}), 128))])]),
				scored.value ? (openBlock(), createElementBlock("tbody", _hoisted_5$7, [createBaseVNode("tr", _hoisted_6$6, [_cache[0] || (_cache[0] = createBaseVNode("th", { class: "py-1.5 text-left font-semibold" }, "Average", -1)), (openBlock(true), createElementBlock(Fragment, null, renderList(versions.value, (n) => {
					return openBlock(), createElementBlock("td", {
						key: n,
						class: normalizeClass([cell(table.value.overall, n), "py-1.5 text-ink font-semibold"])
					}, toDisplayString(fmt(table.value.overall[n])), 3);
				}), 128))]), (openBlock(true), createElementBlock(Fragment, null, renderList(table.value.criteria, (per, k) => {
					return openBlock(), createElementBlock("tr", { key: k }, [createBaseVNode("td", _hoisted_7$6, toDisplayString(unref(scoreLabel)(String(k))), 1), (openBlock(true), createElementBlock(Fragment, null, renderList(versions.value, (n) => {
						return openBlock(), createElementBlock("td", {
							key: n,
							class: normalizeClass(cell(per, n))
						}, toDisplayString(fmt(per[n])), 3);
					}), 128))]);
				}), 128))])) : createCommentVNode("", true),
				createBaseVNode("tbody", null, [createBaseVNode("tr", _hoisted_8$6, [_cache[1] || (_cache[1] = createBaseVNode("th", { class: "pt-3 pb-1 text-left font-medium" }, "Your ratings, number of ads", -1)), (openBlock(true), createElementBlock(Fragment, null, renderList(versions.value, (n) => {
					return openBlock(), createElementBlock("td", {
						key: n,
						class: normalizeClass(n === 0 && "bg-hover")
					}, null, 2);
				}), 128))]), (openBlock(), createElementBlock(Fragment, null, renderList(RATINGS, ([r, label]) => {
					return createBaseVNode("tr", { key: r }, [createBaseVNode("td", _hoisted_9$6, toDisplayString(label), 1), (openBlock(true), createElementBlock(Fragment, null, renderList(versions.value, (n) => {
						return openBlock(), createElementBlock("td", {
							key: n,
							class: normalizeClass(["py-1 pr-3 pl-3 text-right tabular-nums", [
								table.value.ratings[n]?.[r] ? "" : "text-ink-3",
								n === 0 && "bg-hover",
								n === 0 && r === "down" && "rounded-b-sm"
							]])
						}, toDisplayString(table.value.ratings[n]?.[r] ?? 0), 3);
					}), 128))]);
				}), 64))])
			]);
		};
	}
});
// src/components/DetailPanel.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$10 = ["aria-label"];
var _hoisted_2$9 = { class: "flex items-center gap-2 border-b border-line px-5 py-3" };
var _hoisted_3$7 = { class: "min-w-0 flex-1" };
var _hoisted_4$6 = { class: "display truncate text-lg font-semibold" };
var _hoisted_5$6 = {
	key: 0,
	class: "truncate text-[12px] text-ink-3"
};
var _hoisted_6$5 = { class: "flex-1 space-y-6 overflow-y-auto px-5 py-5" };
var _hoisted_7$5 = {
	key: 0,
	class: "flex justify-center rounded-sm bg-muted p-3"
};
var _hoisted_8$5 = { class: "flex flex-wrap items-center gap-3" };
var _hoisted_9$5 = {
	key: 0,
	class: "ml-auto text-[12px] text-ink-3"
};
var _hoisted_10$5 = {
	key: 1,
	class: "ml-auto flex items-center gap-2"
};
var _hoisted_11$5 = {
	class: "seg",
	role: "group",
	"aria-label": "Version"
};
var _hoisted_12$5 = ["aria-pressed", "onClick"];
var _hoisted_13$4 = ["aria-pressed"];
var _hoisted_14$4 = { class: "block" };
var _hoisted_15$4 = { class: "mb-1.5 flex items-baseline gap-2 text-[13px] font-semibold" };
var _hoisted_16$2 = {
	key: 0,
	class: "text-[12px] font-normal text-ink-2",
	role: "status"
};
var _hoisted_17$2 = {
	key: 1,
	class: "text-[12px] font-normal text-ink-3",
	role: "status"
};
var _hoisted_18$2 = ["placeholder"];
var _hoisted_19$2 = {
	key: 2,
	class: "-mt-3 list-none space-y-1.5 p-0 text-[13px]",
	"aria-label": "Notes on other versions"
};
var _hoisted_20$2 = ["title", "onClick"];
var _hoisted_21$1 = { class: "min-w-0 text-ink-2" };
var _hoisted_22$1 = {
	key: 3,
	class: "space-y-2"
};
var _hoisted_23$1 = {
	key: 4,
	class: "space-y-2"
};
var _hoisted_24$1 = {
	key: 0,
	class: "text-[13px] text-ink-2"
};
var _hoisted_25$1 = {
	key: 1,
	class: "list-none space-y-1 p-0 text-[13px]"
};
var _hoisted_26 = ["title", "onClick"];
var _hoisted_27 = { class: "flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full rounded-bl-none bg-[#ff6d56] px-1 text-[10.5px] font-bold text-white" };
var _hoisted_28 = { class: "min-w-0 flex-1" };
var _hoisted_29 = ["title"];
var _hoisted_30 = {
	key: 5,
	class: "space-y-2"
};
var _hoisted_31 = { class: "grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1.5 text-[13px]" };
var _hoisted_32 = ["href"];
var _hoisted_33 = {
	key: 6,
	class: "space-y-3"
};
var _hoisted_34 = { class: "label" };
var _hoisted_35 = {
	key: 0,
	class: "text-[13px] text-ink-2"
};
var _hoisted_36 = {
	key: 1,
	class: "list-none space-y-1 p-0 text-[13px]"
};
var _hoisted_37 = {
	key: 0,
	class: "flex items-baseline gap-3 border-b border-line pb-1.5 font-semibold"
};
var _hoisted_38 = { class: "tabular-nums whitespace-nowrap" };
var _hoisted_39 = ["title"];
var _hoisted_40 = { class: "flex-1" };
var _hoisted_41 = { class: "tabular-nums whitespace-nowrap text-ink-2" };
var _hoisted_42 = {
	key: 2,
	class: "space-y-3 rounded-sm bg-muted px-3.5 py-3",
	lang: "en"
};
var _hoisted_43 = { key: 0 };
var _hoisted_44 = { class: "list-disc space-y-1 pl-5 text-[13px] text-ink-2" };
var _hoisted_45 = { key: 1 };
var _hoisted_46 = { class: "text-[13px] text-ink-2" };
var _hoisted_47 = {
	key: 7,
	class: "group border-t border-line pt-4"
};
var _hoisted_48 = ["innerHTML"];
var DetailPanel_vue_vue_type_script_setup_true_lang_default = /*@__PURE__*/ defineComponent({
	__name: "DetailPanel",
	setup(__props) {
		const set = computed(() => panel.value ? findSet(panel.value.set) : void 0);
		const ad = computed(() => set.value?.ads.find((a) => a.format === panel.value?.format));
		const round = computed(() => set.value && ad.value ? shownFor(set.value, ad.value) : void 0);
		const judged = computed(() => round.value?.critique ? round.value : [...ad.value?.rounds ?? []].reverse().find((r) => r.critique && r.n < (round.value?.n ?? 0)));
		const critique = computed(() => judged.value?.critique);
		const hasCritic = computed(() => !!set.value?.ads.some((a) => a.rounds.some((r) => r.critique?.scores)));
		const mine = computed(() => set.value && ad.value && round.value ? versionFeedback(set.value, ad.value.format, round.value.n) : null);
		const others = computed(() => set.value && ad.value && round.value ? otherNotes(set.value, ad.value.format, round.value.n) : []);
		const stored = () => (ad.value ? mine.value?.note : set.value?.feedback.set_note) ?? "";
		const note = ref("");
		const saved = ref(false);
		const failed = ref(false);
		let target = null;
		let timer;
		async function saveNote() {
			clearTimeout(timer);
			timer = void 0;
			const t = target;
			if (!t) return;
			const before = t.format ? versionFeedback(t.set, t.format, t.n).note ?? "" : t.set.feedback.set_note ?? "";
			if (note.value === before) return;
			try {
				await change(t.set, t.format ? {
					format: t.format,
					round: t.n,
					note: note.value
				} : { setNote: note.value });
				saved.value = true;
				failed.value = false;
			} catch {
				failed.value = true;
			}
		}
		watch([
			set,
			ad,
			() => round.value?.n
		], async () => {
			if (timer) await saveNote();
			target = set.value ? {
				set: set.value,
				format: ad.value?.format,
				n: round.value?.n
			} : null;
			note.value = stored();
			saved.value = failed.value = false;
		}, { immediate: true });
		watch(stored, (v) => {
			if (!timer) note.value = v;
		});
		function onInput() {
			saved.value = false;
			clearTimeout(timer);
			timer = setTimeout(saveNote, 700);
		}
		const rate = (r) => set.value && change(set.value, ad.value ? {
			format: ad.value.format,
			rating: r,
			round: round.value?.n
		} : { setRating: r }).catch(() => {});
		const field = ref(null);
		watch(noteFocus, async () => {
			await nextTick();
			field.value?.focus();
		});
		const notes = ref(null);
		watch(() => set.value?.notes, async (rel) => {
			notes.value = null;
			if (!rel) return;
			const md = await fetch(fileUrl(rel)).then((r) => r.ok ? r.text() : "").catch(() => "");
			notes.value = purify_default.sanitize(await x.parse(md)).replaceAll("<a ", "<a target=\"_blank\" rel=\"noreferrer noopener\" ");
		}, { immediate: true });
		function close() {
			saveNote();
			panel.value = null;
		}
		function step(dir) {
			const s = set.value;
			if (!s || !ad.value) return;
			saveNote();
			panel.value = {
				set: s.id,
				format: stepFormat(s, ad.value.format, dir)
			};
		}
		function onKey(e) {
			if (!panel.value || zoom.value || e.target.closest("textarea, input, select")) return;
			if (e.key === "Escape") close();
			else if (e.key === "ArrowRight") step(1);
			else if (e.key === "ArrowLeft") step(-1);
		}
		window.addEventListener("keydown", onKey);
		onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
		return (_ctx, _cache) => {
			return openBlock(), createBlock(Transition, { name: "panel" }, {
				default: withCtx(() => [set.value ? (openBlock(), createElementBlock("aside", {
					key: 0,
					class: "fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-line-strong bg-raised shadow-[-24px_0_60px_rgba(0,0,0,0.14)] sm:w-[440px] min-[1500px]:shadow-none",
					"aria-label": ad.value ? `Ad ${unref(ratio)(ad.value.format)}` : "Run"
				}, [createBaseVNode("header", _hoisted_2$9, [
					createBaseVNode("div", _hoisted_3$7, [createBaseVNode("h2", _hoisted_4$6, toDisplayString(ad.value ? unref(ratio)(ad.value.format) : unref(dateLabel)(set.value)), 1), ad.value ? (openBlock(), createElementBlock("p", _hoisted_5$6, toDisplayString(unref(dateLabel)(set.value)), 1)) : createCommentVNode("", true)]),
					ad.value && round.value ? (openBlock(), createElementBlock("button", {
						key: 0,
						type: "button",
						class: "icon-btn",
						"aria-label": "Show image in Finder",
						title: "Show in Finder",
						onClick: _cache[0] || (_cache[0] = ($event) => unref(reveal)([round.value.image]))
					}, [..._cache[6] || (_cache[6] = [createBaseVNode("svg", {
						viewBox: "0 0 16 16",
						class: "h-4 w-4",
						fill: "none",
						stroke: "currentColor",
						"stroke-width": "1.4",
						"stroke-linejoin": "round",
						"aria-hidden": "true"
					}, [createBaseVNode("path", { d: "M1.5 4.5v8a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1H8L6.5 3h-4a1 1 0 0 0-1 1.5Z" })], -1)])])) : createCommentVNode("", true),
					ad.value && set.value.ads.length > 1 ? (openBlock(), createElementBlock(Fragment, { key: 1 }, [createBaseVNode("button", {
						type: "button",
						class: "icon-btn",
						"aria-label": "Previous Ad",
						title: "Previous Ad",
						onClick: _cache[1] || (_cache[1] = ($event) => step(-1))
					}, [..._cache[7] || (_cache[7] = [createBaseVNode("svg", {
						viewBox: "0 0 16 16",
						class: "h-4 w-4",
						fill: "none",
						stroke: "currentColor",
						"stroke-width": "1.6",
						"stroke-linecap": "round",
						"stroke-linejoin": "round",
						"aria-hidden": "true"
					}, [createBaseVNode("path", { d: "M10 3.5 5.5 8l4.5 4.5" })], -1)])]), createBaseVNode("button", {
						type: "button",
						class: "icon-btn",
						"aria-label": "Next Ad",
						title: "Next Ad",
						onClick: _cache[2] || (_cache[2] = ($event) => step(1))
					}, [..._cache[8] || (_cache[8] = [createBaseVNode("svg", {
						viewBox: "0 0 16 16",
						class: "h-4 w-4",
						fill: "none",
						stroke: "currentColor",
						"stroke-width": "1.6",
						"stroke-linecap": "round",
						"stroke-linejoin": "round",
						"aria-hidden": "true"
					}, [createBaseVNode("path", { d: "m6 3.5 4.5 4.5L6 12.5" })], -1)])])], 64)) : createCommentVNode("", true),
					createBaseVNode("button", {
						type: "button",
						class: "icon-btn",
						"aria-label": "Close",
						title: "Close",
						onClick: close
					}, [..._cache[9] || (_cache[9] = [createBaseVNode("svg", {
						viewBox: "0 0 16 16",
						class: "h-4 w-4",
						fill: "none",
						stroke: "currentColor",
						"stroke-width": "1.6",
						"stroke-linecap": "round",
						"aria-hidden": "true"
					}, [createBaseVNode("path", { d: "M4 4l8 8M12 4l-8 8" })], -1)])])
				]), createBaseVNode("div", _hoisted_6$5, [
					ad.value && round.value ? (openBlock(), createElementBlock("div", _hoisted_7$5, [createVNode(PinLayer_default, {
						set: set.value,
						format: ad.value.format,
						n: round.value.n,
						src: unref(fileUrl)(round.value.image),
						alt: ad.value.text?.headline ?? "",
						where: "panel",
						"img-class": "block max-h-[52vh] max-w-full object-contain",
						"img-style": { aspectRatio: unref(aspect)(ad.value.format) }
					}, null, 8, [
						"set",
						"format",
						"n",
						"src",
						"alt",
						"img-style"
					])])) : createCommentVNode("", true),
					ad.value && ad.value.rounds.length + (ad.value.lost?.length ?? 0) > 1 ? (openBlock(), createElementBlock("button", {
						key: 1,
						type: "button",
						class: "btn w-full justify-center",
						title: "Every version side by side (C)",
						onClick: _cache[3] || (_cache[3] = ($event) => loops.value = {
							set: set.value.id,
							format: ad.value.format
						})
					}, "Compare Versions")) : createCommentVNode("", true),
					createBaseVNode("div", _hoisted_8$5, [createVNode(RatingControl_default, {
						value: ad.value ? mine.value?.rating : set.value.feedback.set_rating,
						onChange: rate
					}, null, 8, ["value"]), unref(filter) === "liked" && ad.value ? (openBlock(), createElementBlock("span", _hoisted_9$5, "Your favourite version, v" + toDisplayString(round.value?.n), 1)) : set.value.maxRound > 1 ? (openBlock(), createElementBlock("div", _hoisted_10$5, [_cache[10] || (_cache[10] = createBaseVNode("span", { class: "text-[12px] text-ink-3" }, "Version", -1)), createBaseVNode("div", _hoisted_11$5, [(openBlock(true), createElementBlock(Fragment, null, renderList(set.value.maxRound, (n) => {
						return openBlock(), createElementBlock("button", {
							key: n,
							type: "button",
							"aria-pressed": unref(roundOf)(set.value) === n,
							onClick: ($event) => unref(chosenRound)[set.value.id] = n
						}, toDisplayString(n), 9, _hoisted_12$5);
					}), 128)), hasCritic.value ? (openBlock(), createElementBlock("button", {
						key: 0,
						type: "button",
						"aria-pressed": unref(roundOf)(set.value) === unref(0),
						title: "Each ad at the version that won its blind test. Without one, the latest version, unless the critic scored an earlier version at least half a point higher",
						onClick: _cache[4] || (_cache[4] = ($event) => unref(chosenRound)[set.value.id] = unref(0))
					}, "Smart Pick", 8, _hoisted_13$4)) : createCommentVNode("", true)])])) : createCommentVNode("", true)]),
					createBaseVNode("label", _hoisted_14$4, [createBaseVNode("span", _hoisted_15$4, [createTextVNode(toDisplayString(ad.value && round.value ? `Note on version ${round.value.n}` : "Note on the run") + " ", 1), failed.value ? (openBlock(), createElementBlock("span", _hoisted_16$2, "Couldn't save")) : saved.value ? (openBlock(), createElementBlock("span", _hoisted_17$2, "Saved")) : createCommentVNode("", true)]), withDirectives(createBaseVNode("textarea", {
						ref_key: "field",
						ref: field,
						"onUpdate:modelValue": _cache[5] || (_cache[5] = ($event) => note.value = $event),
						rows: "3",
						class: "field block w-full resize-y px-3 py-2 text-[13px]",
						placeholder: ad.value ? "What should change in the next version?" : "What should change in the next run?",
						onInput,
						onBlur: saveNote
					}, null, 40, _hoisted_18$2), [[vModelText, note.value]])]),
					others.value.length ? (openBlock(), createElementBlock("ul", _hoisted_19$2, [(openBlock(true), createElementBlock(Fragment, null, renderList(others.value, (o) => {
						return openBlock(), createElementBlock("li", {
							key: o.n,
							class: "flex gap-2"
						}, [createBaseVNode("button", {
							type: "button",
							class: "shrink-0 font-medium underline underline-offset-2",
							title: `Show version ${o.n}`,
							onClick: ($event) => unref(chosenRound)[set.value.id] = o.n
						}, "Version " + toDisplayString(o.n), 9, _hoisted_20$2), createBaseVNode("span", _hoisted_21$1, toDisplayString(o.note), 1)]);
					}), 128))])) : createCommentVNode("", true),
					!ad.value ? (openBlock(), createElementBlock("section", _hoisted_22$1, [_cache[11] || (_cache[11] = createBaseVNode("h3", { class: "label" }, "Scores per version", -1)), createVNode(ScoreGrid_default, { set: set.value }, null, 8, ["set"])])) : createCommentVNode("", true),
					ad.value && round.value ? (openBlock(), createElementBlock("section", _hoisted_23$1, [_cache[12] || (_cache[12] = createBaseVNode("h3", { class: "label" }, "Comments on the image", -1)), !mine.value?.pins?.length ? (openBlock(), createElementBlock("p", _hoisted_24$1, "Click the image to comment on one spot.")) : (openBlock(), createElementBlock("ol", _hoisted_25$1, [(openBlock(true), createElementBlock(Fragment, null, renderList(mine.value.pins, (p, i) => {
						return openBlock(), createElementBlock("li", { key: p.id }, [createBaseVNode("button", {
							type: "button",
							class: "flex w-full gap-2.5 rounded-sm px-1.5 py-1 text-left hover:bg-hover",
							title: `Edit comment ${i + 1}`,
							onClick: ($event) => openPin.value = {
								id: p.id,
								where: "panel"
							}
						}, [
							createBaseVNode("span", _hoisted_27, toDisplayString(i + 1), 1),
							createBaseVNode("span", _hoisted_28, toDisplayString(p.text), 1),
							createBaseVNode("span", {
								class: "shrink-0 text-[11.5px] whitespace-nowrap text-ink-3 tabular-nums",
								title: `${Math.round(p.x * 100)}% from the left, ${Math.round(p.y * 100)}% from the top`
							}, "x " + toDisplayString(Math.round(p.x * 100)) + "%, y " + toDisplayString(Math.round(p.y * 100)) + "%", 9, _hoisted_29)
						], 8, _hoisted_26)]);
					}), 128))]))])) : createCommentVNode("", true),
					ad.value?.text ? (openBlock(), createElementBlock("section", _hoisted_30, [
						_cache[16] || (_cache[16] = createBaseVNode("h3", { class: "label" }, "Text in the ad", -1)),
						createBaseVNode("dl", _hoisted_31, [
							ad.value.text.headline ? (openBlock(), createElementBlock(Fragment, { key: 0 }, [_cache[13] || (_cache[13] = createBaseVNode("dt", { class: "text-ink-3" }, "Headline", -1)), createBaseVNode("dd", null, toDisplayString(ad.value.text.headline), 1)], 64)) : createCommentVNode("", true),
							ad.value.text.subheadline ? (openBlock(), createElementBlock(Fragment, { key: 1 }, [_cache[14] || (_cache[14] = createBaseVNode("dt", { class: "text-ink-3" }, "Subheadline", -1)), createBaseVNode("dd", null, toDisplayString(ad.value.text.subheadline), 1)], 64)) : createCommentVNode("", true),
							ad.value.text.cta ? (openBlock(), createElementBlock(Fragment, { key: 2 }, [_cache[15] || (_cache[15] = createBaseVNode("dt", { class: "text-ink-3" }, "Button", -1)), createBaseVNode("dd", null, toDisplayString(ad.value.text.cta), 1)], 64)) : createCommentVNode("", true)
						]),
						ad.value.text.photo_source_url ? (openBlock(), createElementBlock("a", {
							key: 0,
							href: ad.value.text.photo_source_url,
							target: "_blank",
							rel: "noreferrer noopener",
							class: "inline-block text-[13px] text-ink-2 underline underline-offset-2 hover:text-ink"
						}, "Photo source", 8, _hoisted_32)) : createCommentVNode("", true)
					])) : createCommentVNode("", true),
					critique.value ? (openBlock(), createElementBlock("section", _hoisted_33, [
						createBaseVNode("h3", _hoisted_34, "Critique of version " + toDisplayString(judged.value?.n), 1),
						judged.value && round.value && judged.value.n !== round.value.n ? (openBlock(), createElementBlock("p", _hoisted_35, "Version " + toDisplayString(round.value.n) + " has no critique of its own. It was made from this critique of version " + toDisplayString(judged.value.n) + ".", 1)) : createCommentVNode("", true),
						critique.value.scores ? (openBlock(), createElementBlock("ul", _hoisted_36, [unref(scoreAverage)(critique.value.scores) !== null ? (openBlock(), createElementBlock("li", _hoisted_37, [_cache[17] || (_cache[17] = createBaseVNode("span", { class: "flex-1" }, "Average", -1)), createBaseVNode("span", _hoisted_38, toDisplayString(unref(scoreAverage)(critique.value.scores)?.toFixed(2)) + " out of 5", 1)])) : createCommentVNode("", true), (openBlock(true), createElementBlock(Fragment, null, renderList(critique.value.scores, (v, k) => {
							return openBlock(), createElementBlock("li", {
								key: k,
								class: "flex items-baseline gap-3",
								title: critique.value.evidence?.[k]
							}, [createBaseVNode("span", _hoisted_40, toDisplayString(unref(scoreLabel)(String(k))), 1), createBaseVNode("span", _hoisted_41, toDisplayString(v) + " out of 5", 1)], 8, _hoisted_39);
						}), 128))])) : createCommentVNode("", true),
						critique.value.defects?.length || critique.value.one_change ? (openBlock(), createElementBlock("div", _hoisted_42, [
							_cache[20] || (_cache[20] = createBaseVNode("h4", { class: "label" }, "Critic's notes", -1)),
							critique.value.defects?.length ? (openBlock(), createElementBlock("div", _hoisted_43, [_cache[18] || (_cache[18] = createBaseVNode("p", { class: "mb-1 text-[12.5px] font-semibold" }, "Defects", -1)), createBaseVNode("ul", _hoisted_44, [(openBlock(true), createElementBlock(Fragment, null, renderList(critique.value.defects, (d) => {
								return openBlock(), createElementBlock("li", { key: d }, toDisplayString(d), 1);
							}), 128))])])) : createCommentVNode("", true),
							critique.value.one_change ? (openBlock(), createElementBlock("div", _hoisted_45, [_cache[19] || (_cache[19] = createBaseVNode("p", { class: "mb-1 text-[12.5px] font-semibold" }, "Most important change", -1)), createBaseVNode("p", _hoisted_46, toDisplayString(critique.value.one_change), 1)])) : createCommentVNode("", true)
						])) : createCommentVNode("", true)
					])) : createCommentVNode("", true),
					set.value.notes ? (openBlock(), createElementBlock("details", _hoisted_47, [_cache[21] || (_cache[21] = createBaseVNode("summary", { class: "cursor-pointer text-[13px] font-semibold select-none" }, "Notes from the run", -1)), createBaseVNode("div", {
						class: "notes mt-2 text-[12.5px] leading-relaxed text-ink-2",
						innerHTML: notes.value ?? ""
					}, null, 8, _hoisted_48)])) : createCommentVNode("", true)
				])], 8, _hoisted_1$10)) : createCommentVNode("", true)]),
				_: 1
			});
		};
	}
});
// \0plugin-vue:export-helper
var _plugin_vue_export_helper_default = (sfc, props) => {
	const target = sfc.__vccOpts || sfc;
	for (const [key, val] of props) target[key] = val;
	return target;
};
// src/components/DetailPanel.vue
var DetailPanel_default = /*#__PURE__*/ _plugin_vue_export_helper_default(DetailPanel_vue_vue_type_script_setup_true_lang_default, [["__scopeId", "data-v-68e579a0"]]);
// src/components/FullView.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$9 = ["aria-label"];
var _hoisted_2$8 = { class: "flex items-center gap-2 px-4 py-3" };
var _hoisted_3$6 = { class: "text-[13px] font-semibold tabular-nums" };
var _hoisted_4$5 = { class: "text-[12px] text-[#a1a1aa] tabular-nums" };
var _hoisted_5$5 = { class: "ml-auto flex items-center gap-2" };
var _hoisted_6$4 = ["title"];
var _hoisted_7$4 = [
	"aria-pressed",
	"title",
	"onClick"
];
var _hoisted_8$4 = ["src"];
var _hoisted_9$4 = ["aria-label"];
var _hoisted_10$4 = {
	key: 0,
	d: "M8 1.9l1.8 3.75 4.1.55-3 2.85.75 4.07L8 11.15l-3.65 1.97.75-4.07-3-2.85 4.1-.55Z"
};
var _hoisted_11$4 = {
	key: 1,
	d: "M6 13.25V7.6l2.6-4.7a1.2 1.2 0 0 1 2.2.85L10.3 6.5h2.4a1.5 1.5 0 0 1 1.47 1.8l-.85 4.3a1.6 1.6 0 0 1-1.57 1.3H6.75a.75.75 0 0 1-.75-.65Z"
};
var _hoisted_12$4 = { class: "flex items-center justify-center gap-3 px-4 pt-1 pb-5 [&_button]:text-[#d4d4d8] [&_button:hover]:bg-white/10" };
var _hoisted_13$3 = ["title"];
var _hoisted_14$3 = {
	viewBox: "0 0 16 16",
	class: "h-3.5 w-3.5",
	fill: "none",
	stroke: "currentColor",
	"stroke-width": "1.4",
	"aria-hidden": "true"
};
var _hoisted_15$3 = ["fill"];
// src/components/FullView.vue
var FullView_default = /* @__PURE__ */ defineComponent({
	__name: "FullView",
	setup(__props) {
		const set = computed(() => zoom.value ? findSet(zoom.value.set) : void 0);
		const index = computed(() => set.value?.ads.findIndex((a) => a.format === zoom.value?.format) ?? -1);
		const ad = computed(() => set.value?.ads[index.value]);
		const picked = ref(null);
		watch(() => zoom.value && `${zoom.value.set}/${zoom.value.format}`, () => picked.value = null);
		const round = computed(() => set.value && ad.value ? ad.value.rounds.find((r) => r.n === picked.value) ?? shownFor(set.value, ad.value) : null);
		function stepVersion(by) {
			const rs = ad.value?.rounds ?? [];
			const i = rs.findIndex((r) => r.n === round.value?.n);
			if (rs.length > 1) picked.value = rs[Math.min(rs.length - 1, Math.max(0, i + by))].n;
		}
		const row = ref("ads");
		watch(zoom, (z) => {
			if (!z) row.value = "ads";
		});
		const stage = ref(null);
		const stageH = ref(0);
		let ro;
		watch(stage, (el) => {
			ro?.disconnect();
			if (el) {
				ro = new ResizeObserver(([e]) => stageH.value = e.contentRect.height);
				ro.observe(el);
			}
		});
		const imgStyle = computed(() => ({ maxHeight: `${Math.max(120, stageH.value)}px` }));
		const ratingOf = (n) => set.value && ad.value ? versionFeedback(set.value, ad.value.format, n).rating : null;
		function step(by) {
			if (!set.value || !zoom.value) return;
			enlarge(zoom.value.set, stepFormat(set.value, zoom.value.format, by));
		}
		const mine = computed(() => set.value && ad.value && round.value ? versionFeedback(set.value, ad.value.format, round.value.n) : null);
		const rate = (r) => set.value && ad.value && change(set.value, {
			format: ad.value.format,
			round: round.value.n,
			rating: r
		}).catch(() => {});
		function writeNote() {
			zoom.value = null;
			noteFocus.value++;
		}
		function details() {
			if (zoom.value) panel.value = { ...zoom.value };
			zoom.value = null;
		}
		function key(e) {
			if (!zoom.value || e.target.closest("textarea")) return;
			if (e.key === "Escape") zoom.value = null;
			else if (e.key === "ArrowRight") row.value === "versions" ? stepVersion(1) : step(1);
			else if (e.key === "ArrowLeft") row.value === "versions" ? stepVersion(-1) : step(-1);
			else if (e.key === "ArrowDown") {
				if ((ad.value?.rounds.length ?? 0) > 1) row.value = "versions";
			} else if (e.key === "ArrowUp") row.value = "ads";
			else return;
			e.preventDefault();
		}
		onMounted(() => window.addEventListener("keydown", key));
		onBeforeUnmount(() => {
			window.removeEventListener("keydown", key);
			ro?.disconnect();
		});
		return (_ctx, _cache) => {
			return ad.value && round.value ? (openBlock(), createElementBlock("div", {
				key: 0,
				class: "fixed inset-0 z-50 flex flex-col bg-[#0b0b0e]/95 text-[#f4f4f5]",
				role: "dialog",
				"aria-modal": "true",
				"aria-label": `${unref(ratio)(ad.value.format)} at full size`,
				onClick: _cache[5] || (_cache[5] = withModifiers(($event) => zoom.value = null, ["self"]))
			}, [
				createBaseVNode("div", _hoisted_2$8, [
					createBaseVNode("span", _hoisted_3$6, toDisplayString(unref(ratio)(ad.value.format)), 1),
					createBaseVNode("span", _hoisted_4$5, "Version " + toDisplayString(round.value.n) + " of " + toDisplayString(ad.value.rounds.length) + ", format " + toDisplayString(index.value + 1) + " of " + toDisplayString(set.value.ads.length), 1),
					createBaseVNode("span", _hoisted_5$5, [
						ad.value.rounds.length + (ad.value.lost?.length ?? 0) > 1 ? (openBlock(), createElementBlock("button", {
							key: 0,
							type: "button",
							class: "h-8 rounded-md border border-white/15 px-3 text-[13px] hover:bg-white/10",
							title: "Every version side by side (C)",
							onClick: _cache[0] || (_cache[0] = ($event) => {
								loops.value = { ...unref(zoom) };
								zoom.value = null;
							})
						}, "Compare Versions")) : createCommentVNode("", true),
						createBaseVNode("button", {
							type: "button",
							class: "h-8 rounded-md border border-white/15 px-3 text-[13px] hover:bg-white/10",
							onClick: details
						}, "Details"),
						createBaseVNode("button", {
							type: "button",
							class: "flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/10",
							"aria-label": "Close",
							title: "Close (Esc)",
							onClick: _cache[1] || (_cache[1] = ($event) => zoom.value = null)
						}, [..._cache[6] || (_cache[6] = [createBaseVNode("svg", {
							viewBox: "0 0 16 16",
							class: "h-4 w-4",
							fill: "none",
							stroke: "currentColor",
							"stroke-width": "1.6",
							"stroke-linecap": "round",
							"aria-hidden": "true"
						}, [createBaseVNode("path", { d: "m4 4 8 8M12 4l-8 8" })], -1)])])
					])
				]),
				createBaseVNode("div", {
					class: "relative flex min-h-0 flex-1 items-center justify-center px-16 py-4",
					onClick: _cache[4] || (_cache[4] = withModifiers(($event) => zoom.value = null, ["self"]))
				}, [
					createBaseVNode("div", {
						ref_key: "stage",
						ref: stage,
						class: "pointer-events-none absolute inset-x-0 inset-y-4",
						"aria-hidden": "true"
					}, null, 512),
					createVNode(PinLayer_default, {
						set: set.value,
						format: ad.value.format,
						n: round.value.n,
						src: unref(fileUrl)(round.value.image),
						alt: ad.value.text?.headline ?? "",
						where: "full",
						"img-class": "block max-w-full object-contain shadow-2xl",
						"img-style": imgStyle.value
					}, null, 8, [
						"set",
						"format",
						"n",
						"src",
						"alt",
						"img-style"
					]),
					set.value.ads.length > 1 ? (openBlock(), createElementBlock("button", {
						key: 0,
						type: "button",
						class: normalizeClass(["absolute top-1/2 left-2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full transition-opacity hover:bg-white/10", row.value === "versions" && "opacity-40"]),
						"aria-label": "Previous",
						title: "Previous (left arrow)",
						onClick: _cache[2] || (_cache[2] = ($event) => step(-1))
					}, [..._cache[7] || (_cache[7] = [createBaseVNode("svg", {
						viewBox: "0 0 16 16",
						class: "h-5 w-5",
						fill: "none",
						stroke: "currentColor",
						"stroke-width": "1.6",
						"stroke-linecap": "round",
						"stroke-linejoin": "round",
						"aria-hidden": "true"
					}, [createBaseVNode("path", { d: "m10 3-5 5 5 5" })], -1)])], 2)) : createCommentVNode("", true),
					set.value.ads.length > 1 ? (openBlock(), createElementBlock("button", {
						key: 1,
						type: "button",
						class: normalizeClass(["absolute top-1/2 right-2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full transition-opacity hover:bg-white/10", row.value === "versions" && "opacity-40"]),
						"aria-label": "Next",
						title: "Next (right arrow)",
						onClick: _cache[3] || (_cache[3] = ($event) => step(1))
					}, [..._cache[8] || (_cache[8] = [createBaseVNode("svg", {
						viewBox: "0 0 16 16",
						class: "h-5 w-5",
						fill: "none",
						stroke: "currentColor",
						"stroke-width": "1.6",
						"stroke-linecap": "round",
						"stroke-linejoin": "round",
						"aria-hidden": "true"
					}, [createBaseVNode("path", { d: "m6 3 5 5-5 5" })], -1)])], 2)) : createCommentVNode("", true)
				]),
				ad.value.rounds.length > 1 ? (openBlock(), createElementBlock("div", {
					key: 0,
					class: normalizeClass(["mx-auto flex shrink-0 justify-center gap-2 overflow-x-auto rounded-lg px-2 pt-1 pb-1 transition-colors", row.value === "versions" ? "bg-white/10 ring-1 ring-white/25" : ""]),
					role: "group",
					"aria-label": "Versions",
					title: row.value === "versions" ? "Left and right choose a version, up goes back to the ads" : "Down arrow moves here"
				}, [(openBlock(true), createElementBlock(Fragment, null, renderList(ad.value.rounds, (r) => {
					return openBlock(), createElementBlock("button", {
						key: r.n,
						type: "button",
						class: normalizeClass(["flex shrink-0 flex-col items-center gap-1 rounded-md p-1 transition-colors duration-150 hover:bg-white/10", r.n === round.value.n && "bg-white/10"]),
						"aria-pressed": r.n === round.value.n,
						title: `Version ${r.n}`,
						onClick: ($event) => {
							picked.value = r.n;
							row.value = "versions";
						}
					}, [createBaseVNode("img", {
						src: unref(fileUrl)(r.image),
						alt: "",
						class: normalizeClass(["h-14 w-auto rounded-sm object-contain outline-2 outline-offset-1", r.n === round.value.n ? "outline-solid outline-white" : "outline-none opacity-60"]),
						loading: "lazy"
					}, null, 10, _hoisted_8$4), createBaseVNode("span", { class: normalizeClass(["flex items-center gap-1 text-[11px] tabular-nums", r.n === round.value.n ? "text-white" : "text-[#a1a1aa]"]) }, [createTextVNode("v" + toDisplayString(r.n), 1), ratingOf(r.n) === "star" || ratingOf(r.n) === "up" ? (openBlock(), createElementBlock("svg", {
						key: 0,
						viewBox: "0 0 16 16",
						class: "h-3 w-3",
						fill: "currentColor",
						stroke: "currentColor",
						"stroke-width": "1",
						"aria-label": ratingOf(r.n) === "star" ? "Star" : "Thumbs up",
						role: "img"
					}, [ratingOf(r.n) === "star" ? (openBlock(), createElementBlock("path", _hoisted_10$4)) : (openBlock(), createElementBlock("path", _hoisted_11$4))], 8, _hoisted_9$4)) : createCommentVNode("", true)], 2)], 10, _hoisted_7$4);
				}), 128))], 10, _hoisted_6$4)) : createCommentVNode("", true),
				_cache[10] || (_cache[10] = createBaseVNode("p", { class: "shrink-0 px-4 pt-2 pb-1 text-center text-[12px] text-[#a1a1aa]" }, "Click the image to comment on a detail", -1)),
				createBaseVNode("div", _hoisted_12$4, [
					createVNode(RatingControl_default, {
						value: mine.value?.rating,
						onChange: rate
					}, null, 8, ["value"]),
					_cache[9] || (_cache[9] = createBaseVNode("span", {
						class: "h-5 w-px bg-white/15",
						"aria-hidden": "true"
					}, null, -1)),
					createBaseVNode("button", {
						type: "button",
						class: "flex h-8 items-center gap-2 rounded-md px-3 text-[13px]",
						title: mine.value?.note ?? "",
						onClick: writeNote
					}, [(openBlock(), createElementBlock("svg", _hoisted_14$3, [createBaseVNode("path", {
						d: "M3 2.75h10v8.5H7l-3 2.5v-2.5H3z",
						"stroke-linejoin": "round",
						fill: mine.value?.note ? "currentColor" : "none"
					}, null, 8, _hoisted_15$3)])), createTextVNode(" " + toDisplayString(mine.value?.note ? "Show Note on Whole Ad" : "Add Note on Whole Ad"), 1)], 8, _hoisted_13$3)
				])
			], 8, _hoisted_1$9)) : createCommentVNode("", true);
		};
	}
});
// src/components/LoopsView.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$8 = ["aria-label"];
var _hoisted_2$7 = { class: "flex items-center gap-3 px-4 py-3" };
var _hoisted_3$5 = { class: "text-[13px] font-semibold" };
var _hoisted_4$4 = { class: "min-w-0 truncate text-[12px] text-[#a1a1aa]" };
var _hoisted_5$4 = [
	"title",
	"aria-label",
	"onClick"
];
var _hoisted_6$3 = ["src"];
var _hoisted_7$3 = ["src"];
var _hoisted_8$3 = { class: "flex min-h-14 flex-col items-center gap-0.5 text-center text-[12px] [&_button]:text-[#d4d4d8] [&_button:hover]:bg-white/10" };
var _hoisted_9$3 = { class: "font-semibold tabular-nums" };
var _hoisted_10$3 = {
	key: 0,
	class: "ml-2 rounded-sm bg-white/15 px-1.5 py-0.5 text-[10.5px] font-semibold"
};
var _hoisted_11$3 = {
	key: 0,
	class: "text-[#a1a1aa]"
};
var _hoisted_12$3 = {
	key: 0,
	class: "text-[#a1a1aa] tabular-nums"
};
// src/components/LoopsView.vue
var LoopsView_default = /* @__PURE__ */ defineComponent({
	__name: "LoopsView",
	setup(__props) {
		const set = computed(() => loops.value ? findSet(loops.value.set) : void 0);
		const ad = computed(() => set.value?.ads.find((a) => a.format === loops.value?.format));
		const all = computed(() => [...(ad.value?.rounds ?? []).map((r) => ({
			...r,
			lost: false
		})), ...(ad.value?.lost ?? []).map((r) => ({
			...r,
			lost: true
		}))].sort((a, b) => a.n - b.n));
		const pick = computed(() => ad.value ? bestRound(ad.value) : 0);
		const ratingOf = (n) => set.value && ad.value ? versionFeedback(set.value, ad.value.format, n).rating : null;
		const rate = (n, r) => set.value && ad.value && change(set.value, {
			format: ad.value.format,
			round: n,
			rating: r
		}).catch(() => {});
		function open(n) {
			if (!set.value || !ad.value) return;
			chosenRound[set.value.id] = n;
			enlarge(set.value.id, ad.value.format);
			loops.value = null;
		}
		function key(e) {
			if (loops.value && e.key === "Escape") {
				loops.value = null;
				e.stopImmediatePropagation();
			}
		}
		onMounted(() => window.addEventListener("keydown", key, true));
		onBeforeUnmount(() => window.removeEventListener("keydown", key, true));
		return (_ctx, _cache) => {
			return set.value && ad.value ? (openBlock(), createElementBlock("div", {
				key: 0,
				class: "fixed inset-0 z-[55] flex flex-col bg-[#0b0b0e]/95 text-[#f4f4f5]",
				role: "dialog",
				"aria-modal": "true",
				"aria-label": `Versions of ${unref(ratio)(ad.value.format)}`,
				onClick: _cache[2] || (_cache[2] = withModifiers(($event) => loops.value = null, ["self"]))
			}, [createBaseVNode("div", _hoisted_2$7, [
				createBaseVNode("h2", _hoisted_3$5, "Versions of " + toDisplayString(unref(ratio)(ad.value.format)), 1),
				createBaseVNode("span", _hoisted_4$4, toDisplayString(ad.value.text?.headline), 1),
				createBaseVNode("button", {
					type: "button",
					class: "ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-md hover:bg-white/10",
					"aria-label": "Close",
					title: "Close (Esc)",
					onClick: _cache[0] || (_cache[0] = ($event) => loops.value = null)
				}, [..._cache[3] || (_cache[3] = [createBaseVNode("svg", {
					viewBox: "0 0 16 16",
					class: "h-4 w-4",
					fill: "none",
					stroke: "currentColor",
					"stroke-width": "1.6",
					"stroke-linecap": "round",
					"aria-hidden": "true"
				}, [createBaseVNode("path", { d: "m4 4 8 8M12 4l-8 8" })], -1)])])
			]), createBaseVNode("div", {
				class: "flex min-h-0 flex-1 items-center gap-5 overflow-x-auto px-6 pb-6 max-sm:flex-col max-sm:items-stretch max-sm:overflow-y-auto",
				onClick: _cache[1] || (_cache[1] = withModifiers(($event) => loops.value = null, ["self"]))
			}, [(openBlock(true), createElementBlock(Fragment, null, renderList(all.value, (r) => {
				return openBlock(), createElementBlock("figure", {
					key: `${r.n}${r.lost}`,
					class: "flex max-h-full min-w-0 flex-1 flex-col items-center gap-2 max-sm:flex-none",
					style: { minWidth: "180px" }
				}, [!r.lost ? (openBlock(), createElementBlock("button", {
					key: 0,
					type: "button",
					class: "min-h-0 rounded-sm outline-offset-2 hover:outline-2 hover:outline-white/60 hover:outline-solid",
					title: `Enlarge version ${r.n}`,
					"aria-label": `Enlarge version ${r.n}`,
					onClick: ($event) => open(r.n)
				}, [createBaseVNode("img", {
					src: unref(fileUrl)(r.image),
					alt: "",
					class: "block max-h-[calc(100vh-190px)] max-w-full object-contain shadow-2xl",
					style: normalizeStyle({ aspectRatio: unref(aspect)(ad.value.format) })
				}, null, 12, _hoisted_6$3)], 8, _hoisted_5$4)) : (openBlock(), createElementBlock("img", {
					key: 1,
					src: unref(thumbUrl)(r.image),
					alt: "",
					class: "block max-h-[calc(100vh-190px)] min-h-0 max-w-full object-contain brightness-[0.65]",
					style: normalizeStyle({ aspectRatio: unref(aspect)(ad.value.format) })
				}, null, 12, _hoisted_7$3)), createBaseVNode("figcaption", _hoisted_8$3, [createBaseVNode("span", _hoisted_9$3, [createTextVNode("Version " + toDisplayString(r.n), 1), !r.lost && r.n === pick.value && all.value.length > 1 ? (openBlock(), createElementBlock("span", _hoisted_10$3, "Smart Pick")) : createCommentVNode("", true)]), r.lost ? (openBlock(), createElementBlock("span", _hoisted_11$3, "Lost its blind comparison with the version before")) : (openBlock(), createElementBlock(Fragment, { key: 1 }, [unref(scoreAverage)(r.critique?.scores) !== null ? (openBlock(), createElementBlock("span", _hoisted_12$3, "Critic's average " + toDisplayString(unref(scoreAverage)(r.critique?.scores)?.toFixed(1)) + " out of 5", 1)) : createCommentVNode("", true), createVNode(RatingControl_default, {
					value: ratingOf(r.n),
					onChange: ($event) => rate(r.n, $event)
				}, null, 8, ["value", "onChange"])], 64))])]);
			}), 128))])], 8, _hoisted_1$8)) : createCommentVNode("", true);
		};
	}
});
// src/components/FirstNotice.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$7 = {
	key: 0,
	class: "fixed inset-0 z-[80] flex items-center justify-center bg-black/30 p-4"
};
var _hoisted_2$6 = {
	class: "w-full max-w-lg rounded-lg border border-line-strong bg-raised p-6 shadow-[0_24px_80px_rgba(0,0,0,0.25)]",
	role: "alertdialog",
	"aria-modal": "true",
	"aria-labelledby": "notice-title",
	"aria-describedby": "notice-text"
};
var _hoisted_3$4 = { class: "mt-5 grid grid-cols-2 gap-2" };
// src/components/FirstNotice.vue
var FirstNotice_default = /* @__PURE__ */ defineComponent({
	__name: "FirstNotice",
	setup(__props) {
		return (_ctx, _cache) => {
			return unref(app) && !unref(app).noticeShown ? (openBlock(), createElementBlock("div", _hoisted_1$7, [createBaseVNode("section", _hoisted_2$6, [
				_cache[2] || (_cache[2] = createBaseVNode("h2", {
					id: "notice-title",
					class: "display text-lg font-semibold"
				}, "Share statistics with Grownoli?", -1)),
				_cache[3] || (_cache[3] = createBaseVNode("div", {
					id: "notice-text",
					class: "mt-3 space-y-3 text-[13px] leading-relaxed text-ink-2"
				}, [
					createBaseVNode("p", null, "If you share, Parival sends Grownoli counts of what the plugin does on this computer: how many runs, ads and formats you make, how the blind comparisons end, how many project files you export for Grownoli Studio, how long a run takes, which kinds of error occur, and the versions of Parival, Node and your operating system."),
					createBaseVNode("p", null, "The counts carry a random ID made on this computer. The ID is not linked to your name, your email or your Claude account."),
					createBaseVNode("p", null, "Parival never sends websites, brand names, ad copy, pictures, file names or comments."),
					createBaseVNode("p", null, "You can change your answer later in Settings.")
				], -1)),
				createBaseVNode("div", _hoisted_3$4, [createBaseVNode("button", {
					type: "button",
					class: "btn justify-center",
					onClick: _cache[0] || (_cache[0] = ($event) => unref(answerNotice)(false))
				}, "Don’t Share"), createBaseVNode("button", {
					type: "button",
					class: "btn justify-center",
					onClick: _cache[1] || (_cache[1] = ($event) => unref(answerNotice)(true))
				}, "Share Statistics")])
			])])) : createCommentVNode("", true);
		};
	}
});
// src/components/SupportPrompt.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$6 = {
	key: 0,
	class: "fixed right-4 bottom-4 z-[65] w-[min(22rem,calc(100vw-2rem))] rounded-lg border border-line-strong bg-raised p-4 shadow-[0_16px_48px_rgba(0,0,0,0.2)]",
	role: "dialog",
	"aria-labelledby": "support-title"
};
var _hoisted_2$5 = {
	id: "support-title",
	class: "display text-[15px] font-semibold"
};
var _hoisted_3$3 = { class: "mt-1.5 text-[13px] leading-relaxed text-ink-2" };
var _hoisted_4$3 = { class: "mt-3 flex flex-wrap items-center gap-2" };
var _hoisted_5$3 = ["href"];
// src/components/SupportPrompt.vue
var SupportPrompt_default = /* @__PURE__ */ defineComponent({
	__name: "SupportPrompt",
	setup(__props) {
		const quiet = computed(() => !panel.value && !zoom.value && !loops.value && !openPin.value && !settingsOpen.value && !!app.value?.noticeShown);
		const open = computed(() => supportAsk.value && quiet.value);
		watch(open, (now, before) => {
			if (now && !before) supportAnswer("shown");
		});
		const close = () => supportAsk.value = false;
		function supported() {
			supportAnswer("supported");
			close();
		}
		return (_ctx, _cache) => {
			return open.value && unref(app) ? (openBlock(), createElementBlock("aside", _hoisted_1$6, [
				createBaseVNode("h2", _hoisted_2$5, toDisplayString(unref(app).supported ? "Thank you for supporting Parival" : "Parival is free"), 1),
				createBaseVNode("p", _hoisted_3$3, toDisplayString(unref(app).supported ? "A further contribution keeps its development going and unlocks nothing." : "A contribution helps its development and unlocks nothing."), 1),
				createBaseVNode("div", _hoisted_4$3, [
					createBaseVNode("a", {
						href: unref(app).supportUrl,
						target: "_blank",
						rel: "noopener noreferrer",
						class: "btn-dark",
						onClick: close
					}, "Contribute", 8, _hoisted_5$3),
					createBaseVNode("button", {
						type: "button",
						class: "btn",
						onClick: close
					}, "Not Now"),
					!unref(app).supported ? (openBlock(), createElementBlock("button", {
						key: 0,
						type: "button",
						class: "btn",
						onClick: supported
					}, "Already Supported")) : createCommentVNode("", true)
				])
			])) : createCommentVNode("", true);
		};
	}
});
// src/components/ScoreTable.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$5 = ["aria-expanded"];
var _hoisted_2$4 = {
	key: 0,
	class: "absolute top-full right-0 z-40 mt-1.5 w-[30rem] max-sm:fixed max-sm:inset-x-4 max-sm:top-28 max-sm:w-auto rounded-md border border-line-strong bg-raised p-4 shadow-[0_12px_40px_rgba(0,0,0,0.16)]",
	role: "dialog",
	"aria-label": "Scores per version"
};
// src/components/ScoreTable.vue
var ScoreTable_default = /* @__PURE__ */ defineComponent({
	__name: "ScoreTable",
	props: { set: {} },
	setup(__props) {
		const open = ref(false);
		const root = ref(null);
		function outside(e) {
			if (open.value && !root.value?.contains(e.target)) open.value = false;
		}
		function key(e) {
			if (open.value && e.key === "Escape") {
				open.value = false;
				e.stopImmediatePropagation();
			}
		}
		window.addEventListener("pointerdown", outside);
		window.addEventListener("keydown", key, true);
		onBeforeUnmount(() => {
			window.removeEventListener("pointerdown", outside);
			window.removeEventListener("keydown", key, true);
		});
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("div", {
				ref_key: "root",
				ref: root,
				class: "relative"
			}, [createBaseVNode("button", {
				type: "button",
				class: "icon-btn",
				"aria-expanded": open.value,
				"aria-label": "Scores per Version",
				title: "Scores per Version",
				onClick: _cache[0] || (_cache[0] = ($event) => open.value = !open.value)
			}, [..._cache[1] || (_cache[1] = [createBaseVNode("svg", {
				viewBox: "0 0 16 16",
				class: "h-4 w-4",
				fill: "none",
				stroke: "currentColor",
				"stroke-width": "1.5",
				"stroke-linecap": "round",
				"aria-hidden": "true"
			}, [createBaseVNode("path", { d: "M3 13.5V9M8 13.5V3M13 13.5V6.5" })], -1)])], 8, _hoisted_1$5), open.value ? (openBlock(), createElementBlock("div", _hoisted_2$4, [createVNode(ScoreGrid_default, { set: __props.set }, null, 8, ["set"])])) : createCommentVNode("", true)], 512);
		};
	}
});
// src/components/SetRow.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$4 = ["aria-label"];
var _hoisted_2$3 = { class: "flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-3.5 pb-3 sm:px-5" };
var _hoisted_3$2 = { class: "display truncate text-[15px] font-semibold hover:underline sm:text-lg" };
var _hoisted_4$2 = { class: "sm:hidden" };
var _hoisted_5$2 = { class: "max-sm:hidden" };
var _hoisted_6$2 = ["title"];
var _hoisted_7$2 = { class: "text-[13px] whitespace-nowrap text-ink-3 max-sm:hidden" };
var _hoisted_8$2 = { class: "ml-auto flex shrink-0 items-center gap-1 max-sm:ml-0 max-sm:w-full max-sm:flex-wrap sm:gap-2" };
var _hoisted_9$2 = {
	key: 0,
	class: "text-[12px] text-ink-3"
};
var _hoisted_10$2 = {
	key: 1,
	class: "flex items-center gap-2"
};
var _hoisted_11$2 = {
	class: "seg",
	role: "group",
	"aria-label": "Version"
};
var _hoisted_12$2 = ["aria-pressed", "onClick"];
var _hoisted_13$2 = ["aria-pressed"];
var _hoisted_14$2 = {
	key: 0,
	class: "px-4 pb-6 text-[13px] text-ink-2 sm:px-5"
};
var _hoisted_15$2 = ["data-open", "onContextmenu"];
var _hoisted_16$1 = [
	"aria-label",
	"aria-pressed",
	"onClick"
];
var _hoisted_17$1 = ["src", "alt"];
var _hoisted_18$1 = ["aria-label", "onClick"];
var _hoisted_19$1 = { class: "mt-1 flex h-7 items-center gap-1" };
var _hoisted_20$1 = { class: "text-[12px] font-medium tabular-nums" };
var _hoisted_21 = {
	key: 0,
	class: "text-[11px] text-ink-3"
};
var _hoisted_22 = { class: "ml-auto flex items-center" };
var _hoisted_23 = [
	"aria-label",
	"title",
	"onClick"
];
var _hoisted_24 = {
	viewBox: "0 0 16 16",
	class: "h-3.5 w-3.5",
	fill: "none",
	stroke: "currentColor",
	"stroke-width": "1.4",
	"aria-hidden": "true"
};
var _hoisted_25 = ["fill"];
// src/components/SetRow.vue
var SetRow_default = /* @__PURE__ */ defineComponent({
	__name: "SetRow",
	props: {
		set: {},
		project: {}
	},
	setup(__props) {
		const props = __props;
		const round = computed(() => roundOf(props.set));
		const shown = (ad) => shownFor(props.set, ad);
		const fbOf = (ad) => versionFeedback(props.set, ad.format, shown(ad).n);
		const ads = computed(() => props.set.ads.filter((a) => matches(fbOf(a).rating, filter.value)));
		const slot = (f) => f.split("-").slice(1).join("-");
		const rows = computed(() => {
			const m = /* @__PURE__ */ new Map();
			for (const a of ads.value) m.set(slot(a.format), [...m.get(slot(a.format)) ?? [], a]);
			return [...m.entries()];
		});
		const rowName = (s, list) => list.find((a) => a.text?.headline)?.text?.headline ?? s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " ");
		const title = computed(() => dateLabel(props.set, props.project.sets));
		const hasCritic = computed(() => props.set.ads.some((a) => a.rounds.some((r) => r.critique?.scores)));
		const shape = (f) => {
			const [w, h] = size(f).split("x").map(Number);
			return w / h;
		};
		const isOpen = (ad) => panel.value?.set === props.set.id && panel.value.format === ad?.format;
		function setMenu() {
			return [
				...[{
					label: "Show Details",
					action: () => panel.value = { set: props.set.id }
				}],
				{ separator: true },
				{
					label: "Show in Finder",
					action: () => reveal([props.set.id])
				}
			];
		}
		function adMenu(ad) {
			const img = shown(ad).image;
			return [
				{
					label: "Show Details",
					action: () => panel.value = {
						set: props.set.id,
						format: ad.format
					}
				},
				{
					label: "Open Image in New Tab",
					action: () => window.open(fileUrl(img), "_blank", "noopener")
				},
				{ separator: true },
				{
					label: "Show in Finder",
					action: () => reveal([img])
				}
			];
		}
		const rowEls = /* @__PURE__ */ new Map();
		const fades = ref({});
		function measure() {
			const next = {};
			for (const [i, el] of rowEls) next[i] = {
				left: el.scrollLeft > 4,
				right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4
			};
			fades.value = next;
		}
		const resize = new ResizeObserver(measure);
		const setRowEl = (i, el) => {
			const old = rowEls.get(i);
			if (old === el) return;
			if (old) resize.unobserve(old);
			if (el instanceof HTMLElement) {
				rowEls.set(i, el);
				resize.observe(el);
			} else rowEls.delete(i);
		};
		onMounted(measure);
		onBeforeUnmount(() => resize.disconnect());
		watch(() => panel.value?.format, async () => {
			if (panel.value?.set !== props.set.id) return;
			await nextTick();
			for (const el of rowEls.values()) el.querySelector("[data-open]")?.scrollIntoView({
				block: "nearest",
				inline: "nearest"
			});
		});
		const fade = (i) => {
			const f = fades.value[i];
			if (!f || !f.left && !f.right) return {};
			return { maskImage: `linear-gradient(to right, ${f.left ? "transparent, black 40px" : "black"}, ${f.right ? "black calc(100% - 40px), transparent" : "black"})` };
		};
		const rate = (patch) => change(props.set, patch).catch(() => {});
		const imgLoaded = (e) => e.target.style.visibility = "";
		function imgFailed(e) {
			const img = e.target;
			img.style.visibility = "hidden";
			const base = img.src.replace(/&retry=\d+$/, "");
			const tries = Number(/&retry=(\d+)$/.exec(img.src)?.[1] ?? 0);
			if (tries < 20) setTimeout(() => img.isConnected && (img.src = `${base}&retry=${tries + 1}`), 3e3);
		}
		const writeNote = (ad) => {
			select(props.set.id, ad.format);
			noteFocus.value++;
		};
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("section", {
				class: "rounded-md border border-line bg-raised",
				"aria-label": title.value,
				onContextmenu: _cache[5] || (_cache[5] = ($event) => unref(openMenu)($event, setMenu()))
			}, [
				createBaseVNode("header", _hoisted_2$3, [
					createBaseVNode("button", {
						type: "button",
						class: "min-w-0 shrink text-left max-sm:w-full",
						onClick: _cache[0] || (_cache[0] = ($event) => panel.value = { set: __props.set.id })
					}, [createBaseVNode("h2", _hoisted_3$2, [createBaseVNode("span", _hoisted_4$2, toDisplayString(unref(dateLabel)(__props.set, __props.project.sets, true)), 1), createBaseVNode("span", _hoisted_5$2, toDisplayString(title.value), 1)])]),
					__props.set.status !== "done" ? (openBlock(), createElementBlock("span", {
						key: 0,
						class: "status-tag",
						title: __props.set.status === "working" ? "The ads are still being reviewed and revised. Not every ad has had its three reviews yet." : "Work stopped before every ad had its three reviews."
					}, [createBaseVNode("span", {
						class: normalizeClass(["status-dot", __props.set.status]),
						"aria-hidden": "true"
					}, null, 2), createTextVNode(toDisplayString(__props.set.status === "working" ? "In progress" : "Unfinished"), 1)], 8, _hoisted_6$2)) : createCommentVNode("", true),
					createBaseVNode("span", _hoisted_7$2, toDisplayString(ads.value.length === __props.set.ads.length ? "" : `${ads.value.length} of `) + toDisplayString(__props.set.ads.length) + " " + toDisplayString(__props.set.ads.length === 1 ? "ad" : "ads"), 1),
					createBaseVNode("div", _hoisted_8$2, [
						unref(filter) === "liked" ? (openBlock(), createElementBlock("span", _hoisted_9$2, "Your favourite version of each ad")) : __props.set.maxRound > 1 ? (openBlock(), createElementBlock("div", _hoisted_10$2, [_cache[6] || (_cache[6] = createBaseVNode("span", { class: "text-[12px] text-ink-3 max-sm:hidden" }, "Version", -1)), createBaseVNode("div", _hoisted_11$2, [(openBlock(true), createElementBlock(Fragment, null, renderList(__props.set.maxRound, (n) => {
							return openBlock(), createElementBlock("button", {
								key: n,
								type: "button",
								"aria-pressed": round.value === n,
								onClick: ($event) => unref(chosenRound)[__props.set.id] = n
							}, toDisplayString(n), 9, _hoisted_12$2);
						}), 128)), hasCritic.value ? (openBlock(), createElementBlock("button", {
							key: 0,
							type: "button",
							"aria-pressed": round.value === unref(0),
							title: "Each ad at the version that won its blind test. Without one, the latest version, unless the critic scored an earlier version at least half a point higher",
							onClick: _cache[1] || (_cache[1] = ($event) => unref(chosenRound)[__props.set.id] = unref(0))
						}, "Smart Pick", 8, _hoisted_13$2)) : createCommentVNode("", true)])])) : createCommentVNode("", true),
						hasCritic.value || __props.set.maxRound > 1 ? (openBlock(), createBlock(ScoreTable_default, {
							key: 2,
							set: __props.set
						}, null, 8, ["set"])) : createCommentVNode("", true),
						createVNode(RatingControl_default, {
							value: __props.set.feedback.set_rating,
							onChange: _cache[2] || (_cache[2] = ($event) => rate({ setRating: $event }))
						}, null, 8, ["value"]),
						createBaseVNode("button", {
							type: "button",
							class: "icon-btn",
							"aria-label": "Show run in Finder",
							title: "Show in Finder",
							onClick: _cache[3] || (_cache[3] = ($event) => unref(reveal)([__props.set.id]))
						}, [..._cache[7] || (_cache[7] = [createBaseVNode("svg", {
							viewBox: "0 0 16 16",
							class: "h-4 w-4",
							fill: "none",
							stroke: "currentColor",
							"stroke-width": "1.4",
							"stroke-linejoin": "round",
							"aria-hidden": "true"
						}, [createBaseVNode("path", { d: "M1.5 4.5v8a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1H8L6.5 3h-4a1 1 0 0 0-1 1.5Z" })], -1)])]),
						createBaseVNode("button", {
							type: "button",
							class: "icon-btn",
							"aria-label": "More",
							title: "More",
							onClick: _cache[4] || (_cache[4] = ($event) => unref(openMenu)($event, setMenu()))
						}, [..._cache[8] || (_cache[8] = [createBaseVNode("svg", {
							viewBox: "0 0 24 24",
							class: "h-4 w-4",
							fill: "currentColor",
							"aria-hidden": "true"
						}, [
							createBaseVNode("circle", {
								cx: "5",
								cy: "12",
								r: "1.8"
							}),
							createBaseVNode("circle", {
								cx: "12",
								cy: "12",
								r: "1.8"
							}),
							createBaseVNode("circle", {
								cx: "19",
								cy: "12",
								r: "1.8"
							})
						], -1)])])
					])
				]),
				!__props.set.ads.length ? (openBlock(), createElementBlock("p", _hoisted_14$2, "The first ads appear here as they're made.")) : createCommentVNode("", true),
				(openBlock(true), createElementBlock(Fragment, null, renderList(rows.value, ([name, list], i) => {
					return openBlock(), createElementBlock(Fragment, { key: name }, [rows.value.length > 1 ? (openBlock(), createElementBlock("h3", {
						key: 0,
						class: normalizeClass(["truncate px-4 pb-2 text-[13px] font-medium text-ink-2 sm:px-5", i > 0 && "border-t border-line pt-3"])
					}, toDisplayString(rowName(name, list)), 3)) : createCommentVNode("", true), createBaseVNode("div", {
						ref_for: true,
						ref: (el) => setRowEl(i, el),
						class: "flex gap-3 overflow-x-auto px-4 pb-4 sm:px-5",
						style: normalizeStyle(fade(i)),
						onScrollPassive: measure
					}, [(openBlock(true), createElementBlock(Fragment, null, renderList(list, (ad) => {
						return openBlock(), createElementBlock("figure", {
							key: ad.format,
							class: "group/item relative flex flex-col",
							style: normalizeStyle({
								flex: `${shape(ad.format)} 1 0`,
								minWidth: `${Math.round(shape(ad.format) * 170)}px`,
								maxWidth: `${Math.round(shape(ad.format) * 420)}px`
							}),
							"data-open": isOpen(ad) || void 0,
							onContextmenu: ($event) => unref(openMenu)($event, adMenu(ad))
						}, [
							createBaseVNode("button", {
								type: "button",
								class: normalizeClass(["skeleton block overflow-hidden !rounded-sm outline-offset-2 transition-[outline-color] duration-150", isOpen(ad) ? "outline-2 outline-ring outline-solid" : "outline-1 outline-transparent outline-solid hover:outline-line-strong"]),
								style: normalizeStyle({ aspectRatio: unref(aspect)(ad.format) }),
								"aria-label": `Select ${unref(ratio)(ad.format)}`,
								"aria-pressed": isOpen(ad),
								onClick: ($event) => unref(select)(__props.set.id, ad.format)
							}, [createBaseVNode("img", {
								src: unref(thumbUrl)(shown(ad).image),
								alt: ad.text?.headline ?? "",
								class: "relative z-[1] h-full w-full object-contain",
								loading: "lazy",
								onLoad: imgLoaded,
								onError: imgFailed
							}, null, 40, _hoisted_17$1)], 14, _hoisted_16$1),
							createBaseVNode("button", {
								type: "button",
								class: "absolute top-1.5 right-1.5 z-[2] flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-[#0b0b0e]/75 text-[#f4f4f5] opacity-0 shadow-md transition-opacity duration-150 hover:bg-[#0b0b0e]/90 group-hover/item:opacity-100 group-focus-within/item:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100",
								"aria-label": `Enlarge ${unref(ratio)(ad.format)}`,
								title: "Enlarge",
								onClick: ($event) => unref(enlarge)(__props.set.id, ad.format)
							}, [..._cache[9] || (_cache[9] = [createBaseVNode("svg", {
								viewBox: "0 0 16 16",
								class: "h-4 w-4",
								fill: "none",
								stroke: "currentColor",
								"stroke-width": "1.6",
								"stroke-linecap": "round",
								"aria-hidden": "true"
							}, [createBaseVNode("circle", {
								cx: "7",
								cy: "7",
								r: "4.25"
							}), createBaseVNode("path", { d: "m10.25 10.25 3.25 3.25M7 5v4M5 7h4" })], -1)])], 8, _hoisted_18$1),
							createBaseVNode("figcaption", _hoisted_19$1, [
								createBaseVNode("span", _hoisted_20$1, toDisplayString(unref(ratio)(ad.format)), 1),
								shown(ad).n !== round.value || unref(filter) === "liked" ? (openBlock(), createElementBlock("span", _hoisted_21, "v" + toDisplayString(shown(ad).n), 1)) : createCommentVNode("", true),
								createBaseVNode("span", _hoisted_22, [createVNode(RatingControl_default, {
									quiet: "",
									value: fbOf(ad).rating,
									onChange: ($event) => rate({
										format: ad.format,
										rating: $event,
										round: shown(ad).n
									})
								}, null, 8, ["value", "onChange"]), createBaseVNode("button", {
									type: "button",
									class: normalizeClass(["icon-btn !h-7 !w-7", fbOf(ad).note ? "text-ink" : "text-ink-3"]),
									"aria-label": fbOf(ad).note ? `Note on version ${shown(ad).n}` : `Write a note on version ${shown(ad).n}`,
									title: fbOf(ad).note ?? `Write a note on version ${shown(ad).n}`,
									onClick: ($event) => writeNote(ad)
								}, [(openBlock(), createElementBlock("svg", _hoisted_24, [createBaseVNode("path", {
									d: "M3 2.75h10v8.5H7l-3 2.5v-2.5H3z",
									"stroke-linejoin": "round",
									fill: fbOf(ad).note ? "currentColor" : "none"
								}, null, 8, _hoisted_25)]))], 10, _hoisted_23)])
							])
						], 44, _hoisted_15$2);
					}), 128))], 36)], 64);
				}), 128))
			], 40, _hoisted_1$4);
		};
	}
});
// src/components/SettingsSheet.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$3 = {
	class: "flex max-h-full w-full max-w-xl md:max-w-4xl flex-col rounded-lg border border-line-strong bg-raised shadow-[0_24px_80px_rgba(0,0,0,0.25)]",
	role: "dialog",
	"aria-modal": "true",
	"aria-labelledby": "settings-title"
};
var _hoisted_2$2 = { class: "flex items-center border-b border-line px-5 py-3" };
var _hoisted_3$1 = { class: "grid gap-x-10 gap-y-5 overflow-y-auto px-5 py-5 md:grid-cols-2" };
var _hoisted_4$1 = { class: "flex items-center gap-4 md:col-span-2" };
var _hoisted_5$1 = {
	class: "seg",
	role: "group",
	"aria-label": "Appearance"
};
var _hoisted_6$1 = ["aria-pressed", "onClick"];
var _hoisted_7$1 = { class: "flex items-baseline gap-4 md:col-span-2" };
var _hoisted_8$1 = { class: "space-y-1 text-[13px] text-ink-2" };
var _hoisted_9$1 = {
	key: 0,
	class: "font-medium text-ink",
	role: "status"
};
var _hoisted_10$1 = {
	key: 0,
	class: "flex items-baseline gap-4 md:col-span-2"
};
var _hoisted_11$1 = { class: "space-y-1.5 text-[13px] text-ink-2" };
var _hoisted_12$1 = { class: "flex items-center gap-2 font-medium text-ink" };
var _hoisted_13$1 = ["checked"];
var _hoisted_14$1 = {
	key: 1,
	class: "flex items-baseline gap-4 md:col-span-2"
};
var _hoisted_15$1 = { class: "space-y-2 text-[13px] text-ink-2" };
var _hoisted_16 = ["href"];
var _hoisted_17 = { class: "label mb-2" };
var _hoisted_18 = { class: "grid grid-cols-[6.5rem_1fr] gap-x-4 gap-y-1.5 text-[13px]" };
var _hoisted_19 = { class: "flex flex-wrap items-start gap-1 self-start" };
var _hoisted_20 = { class: "text-ink-2" };
// src/components/SettingsSheet.vue
var SettingsSheet_default = /* @__PURE__ */ defineComponent({
	__name: "SettingsSheet",
	setup(__props) {
		const VERSION = "0.4.3";
		return (_ctx, _cache) => {
			return unref(settingsOpen) ? (openBlock(), createElementBlock("div", {
				key: 0,
				class: "fixed inset-0 z-[60] flex items-center justify-center bg-black/30 p-4",
				onClick: _cache[2] || (_cache[2] = withModifiers(($event) => settingsOpen.value = false, ["self"])),
				onKeydown: _cache[3] || (_cache[3] = withKeys(withModifiers(($event) => settingsOpen.value = false, ["stop"]), ["esc"]))
			}, [createBaseVNode("section", _hoisted_1$3, [createBaseVNode("header", _hoisted_2$2, [_cache[5] || (_cache[5] = createBaseVNode("h2", {
				id: "settings-title",
				class: "display flex-1 text-lg font-semibold"
			}, "Settings", -1)), createBaseVNode("button", {
				type: "button",
				class: "icon-btn",
				"aria-label": "Close",
				title: "Close (Esc)",
				autofocus: "",
				onClick: _cache[0] || (_cache[0] = ($event) => settingsOpen.value = false)
			}, [..._cache[4] || (_cache[4] = [createBaseVNode("svg", {
				viewBox: "0 0 16 16",
				class: "h-4 w-4",
				fill: "none",
				stroke: "currentColor",
				"stroke-width": "1.6",
				"stroke-linecap": "round",
				"aria-hidden": "true"
			}, [createBaseVNode("path", { d: "M4 4l8 8M12 4l-8 8" })], -1)])])]), createBaseVNode("div", _hoisted_3$1, [
				createBaseVNode("div", _hoisted_4$1, [_cache[6] || (_cache[6] = createBaseVNode("h3", { class: "label w-28" }, "Appearance", -1)), createBaseVNode("div", _hoisted_5$1, [(openBlock(true), createElementBlock(Fragment, null, renderList(unref(THEMES), ([t, label]) => {
					return openBlock(), createElementBlock("button", {
						key: t,
						type: "button",
						"aria-pressed": unref(theme) === t,
						onClick: ($event) => unref(setTheme)(t)
					}, toDisplayString(label), 9, _hoisted_6$1);
				}), 128))])]),
				_cache[20] || (_cache[20] = createBaseVNode("div", { class: "flex items-baseline gap-4 md:col-span-2" }, [createBaseVNode("h3", { class: "label w-28 shrink-0" }, "Support"), createBaseVNode("p", { class: "text-[13px] text-ink-2" }, [
					createTextVNode("For help, or to get in touch, write to "),
					createBaseVNode("a", {
						href: "mailto:hello@grownoli.com",
						class: "font-medium text-ink underline underline-offset-2"
					}, "hello@grownoli.com"),
					createTextVNode(".")
				])], -1)),
				createBaseVNode("div", _hoisted_7$1, [_cache[12] || (_cache[12] = createBaseVNode("h3", { class: "label w-28 shrink-0" }, "About", -1)), createBaseVNode("div", _hoisted_8$1, [
					createBaseVNode("p", null, [_cache[7] || (_cache[7] = createBaseVNode("span", { class: "font-medium text-ink" }, "Parival by Grownoli", -1)), createTextVNode(", version " + toDisplayString(unref(app)?.version ?? unref(VERSION)) + ", beta", 1)]),
					unref(app)?.latest ? (openBlock(), createElementBlock("p", _hoisted_9$1, "Version " + toDisplayString(unref(app).latest) + " is available. Update the plugin in Claude Code.", 1)) : createCommentVNode("", true),
					_cache[8] || (_cache[8] = createBaseVNode("p", null, "Copyright 2026 Adam Lithner", -1)),
					_cache[9] || (_cache[9] = createBaseVNode("p", null, "Open source under the Apache License 2.0", -1)),
					_cache[10] || (_cache[10] = createBaseVNode("p", null, "This page runs on this computer. Parival asks Grownoli which version is the latest, and sends Grownoli the statistics below only if you choose to share them. Parival sends nothing else.", -1)),
					_cache[11] || (_cache[11] = createBaseVNode("p", { class: "flex flex-wrap gap-x-4 pt-1" }, [createBaseVNode("a", {
						href: "/about/licence.txt",
						target: "_blank",
						rel: "noopener",
						class: "font-medium text-ink underline underline-offset-2"
					}, "Licence"), createBaseVNode("a", {
						href: "/about/third-party-notices.txt",
						target: "_blank",
						rel: "noopener",
						class: "font-medium text-ink underline underline-offset-2"
					}, "Third-party notices")], -1))
				])]),
				unref(app) ? (openBlock(), createElementBlock("div", _hoisted_10$1, [_cache[17] || (_cache[17] = createBaseVNode("h3", { class: "label w-28 shrink-0" }, "Statistics", -1)), createBaseVNode("div", _hoisted_11$1, [
					createBaseVNode("label", _hoisted_12$1, [createBaseVNode("input", {
						type: "checkbox",
						class: "h-4 w-4 accent-[var(--ink)]",
						checked: unref(app).statistics,
						onChange: _cache[1] || (_cache[1] = ($event) => unref(setStatistics)($event.target.checked))
					}, null, 40, _hoisted_13$1), _cache[13] || (_cache[13] = createTextVNode("Share statistics", -1))]),
					_cache[14] || (_cache[14] = createBaseVNode("p", null, "When this is on, Parival sends Grownoli counts of what the plugin does, such as runs, ads, formats and errors, with a random ID made on this computer. The ID is not linked to your name, your email or your Claude account. Turning statistics off deletes the ID and sets the counts on this computer back to zero.", -1)),
					_cache[15] || (_cache[15] = createBaseVNode("p", null, [
						createTextVNode("To have Grownoli delete your records sooner, send the ID from Statistics Report to "),
						createBaseVNode("a", {
							href: "mailto:hello@grownoli.com",
							class: "underline underline-offset-2"
						}, "hello@grownoli.com"),
						createTextVNode(" before you turn statistics off.")
					], -1)),
					_cache[16] || (_cache[16] = createBaseVNode("p", null, [createBaseVNode("a", {
						href: "/api/report",
						target: "_blank",
						rel: "noopener",
						class: "font-medium text-ink underline underline-offset-2"
					}, "Statistics Report")], -1))
				])])) : createCommentVNode("", true),
				unref(app) ? (openBlock(), createElementBlock("div", _hoisted_14$1, [_cache[19] || (_cache[19] = createBaseVNode("h3", { class: "label w-28 shrink-0" }, "Contribution", -1)), createBaseVNode("div", _hoisted_15$1, [_cache[18] || (_cache[18] = createBaseVNode("p", null, "Parival is free. A contribution helps its development and unlocks nothing.", -1)), createBaseVNode("a", {
					href: unref(app).supportUrl,
					target: "_blank",
					rel: "noopener noreferrer",
					class: "btn"
				}, "Contribute", 8, _hoisted_16)])])) : createCommentVNode("", true),
				(openBlock(true), createElementBlock(Fragment, null, renderList(unref(SHORTCUTS), (g) => {
					return openBlock(), createElementBlock("div", { key: g.group }, [createBaseVNode("h3", _hoisted_17, toDisplayString(g.group), 1), createBaseVNode("dl", _hoisted_18, [(openBlock(true), createElementBlock(Fragment, null, renderList(g.keys, ([keys, what]) => {
						return openBlock(), createElementBlock(Fragment, { key: what + keys.join() }, [createBaseVNode("dt", _hoisted_19, [(openBlock(true), createElementBlock(Fragment, null, renderList(keys, (k) => {
							return openBlock(), createElementBlock("kbd", {
								key: k,
								class: "kbd"
							}, toDisplayString(k), 1);
						}), 128))]), createBaseVNode("dd", _hoisted_20, toDisplayString(what), 1)], 64);
					}), 128))])]);
				}), 128))
			])])], 32)) : createCommentVNode("", true);
		};
	}
});
// src/components/SkeletonRows.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$2 = {
	class: "mx-auto max-w-7xl space-y-5",
	"aria-hidden": "true"
};
var _hoisted_2$1 = { class: "flex gap-3 overflow-hidden" };
// src/components/SkeletonRows.vue
var SkeletonRows_default = /* @__PURE__ */ defineComponent({
	__name: "SkeletonRows",
	setup(__props) {
		const WIDTHS = [
			1,
			.8,
			.5625,
			1.78,
			1.33
		];
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("div", _hoisted_1$2, [_cache[1] || (_cache[1] = createBaseVNode("div", { class: "space-y-2.5 pb-1" }, [createBaseVNode("div", { class: "skeleton h-8 w-72 max-w-full" }), createBaseVNode("div", { class: "skeleton h-3 w-52" })], -1)), (openBlock(), createElementBlock(Fragment, null, renderList(2, (r) => {
				return createBaseVNode("div", {
					key: r,
					class: "rounded-md border border-line bg-raised px-4 pt-4 pb-4 sm:px-5"
				}, [_cache[0] || (_cache[0] = createBaseVNode("div", { class: "mb-3.5 flex items-center gap-4" }, [createBaseVNode("div", { class: "skeleton h-4 w-44" }), createBaseVNode("div", { class: "skeleton ml-auto h-6 w-28" })], -1)), createBaseVNode("div", _hoisted_2$1, [(openBlock(), createElementBlock(Fragment, null, renderList(WIDTHS, (w, i) => {
					return createBaseVNode("div", {
						key: i,
						class: "skeleton h-[170px] shrink-0",
						style: normalizeStyle({ width: `${Math.round(w * 170)}px` })
					}, null, 4);
				}), 64))])]);
			}), 64))]);
		};
	}
});
// src/components/SidebarTrigger.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$1 = [
	"aria-label",
	"aria-expanded",
	"title"
];
// src/components/SidebarTrigger.vue
var SidebarTrigger_default = /* @__PURE__ */ defineComponent({
	__name: "SidebarTrigger",
	setup(__props) {
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("button", {
				type: "button",
				class: "icon-btn shrink-0 max-md:hidden",
				"aria-label": unref(sidebarFolded) ? "Show Sidebar" : "Hide Sidebar",
				"aria-expanded": !unref(sidebarFolded),
				title: `${unref(sidebarFolded) ? "Show" : "Hide"} Sidebar (⌘B)`,
				onClick: _cache[0] || (_cache[0] = ($event) => sidebarFolded.value = !unref(sidebarFolded))
			}, [..._cache[1] || (_cache[1] = [createBaseVNode("svg", {
				viewBox: "0 0 24 24",
				class: "size-4",
				fill: "none",
				stroke: "currentColor",
				"stroke-width": "2",
				"stroke-linecap": "round",
				"stroke-linejoin": "round",
				"aria-hidden": "true"
			}, [createBaseVNode("rect", {
				width: "18",
				height: "18",
				x: "3",
				y: "3",
				rx: "2"
			}), createBaseVNode("path", { d: "M9 3v18" })], -1)])], 8, _hoisted_1$1);
		};
	}
});
// src/App.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1 = { class: "flex min-h-screen max-md:flex-col" };
var _hoisted_2 = {
	key: 0,
	class: "mb-5 flex items-center justify-between gap-3 rounded-md border border-line bg-raised px-4 py-2.5 text-[13px]",
	role: "status"
};
var _hoisted_3 = {
	key: 1,
	class: "mb-4 text-[13px] text-ink-2",
	role: "status"
};
var _hoisted_4 = {
	key: 2,
	class: "sr-only",
	role: "status"
};
var _hoisted_5 = {
	key: 4,
	class: "text-ink-2"
};
var _hoisted_6 = {
	key: 5,
	class: "max-w-md pt-10"
};
var _hoisted_7 = {
	key: 6,
	class: "mx-auto max-w-7xl space-y-5"
};
var _hoisted_8 = { class: "flex flex-wrap items-center gap-x-4 gap-y-2" };
var _hoisted_9 = { class: "min-w-0 flex-1 max-sm:w-full max-sm:flex-none" };
var _hoisted_10 = { class: "display truncate text-[32px] leading-tight font-extrabold" };
var _hoisted_11 = { class: "truncate text-[13px] text-ink-2" };
var _hoisted_12 = {
	class: "seg",
	role: "group",
	"aria-label": "Show ads"
};
var _hoisted_13 = ["aria-pressed", "onClick"];
var _hoisted_14 = {
	key: 0,
	class: "py-6 text-[13px] text-ink-2"
};
var _hoisted_15 = {
	key: 0,
	class: "fixed top-4 left-1/2 z-[70] -translate-x-1/2 rounded-md bg-ink px-4 py-2 text-[13px] text-raised shadow-lg",
	role: "status"
};
// src/main.ts
createApp(/* @__PURE__ */ defineComponent({
	__name: "App",
	setup(__props) {
		const project = computed(() => currentProject.value);
		const FILTERS = [
			["all", "All"],
			["unrated", "Unrated"],
			["liked", "My Favourites"]
		];
		const shownSets = computed(() => project.value?.sets.filter((s) => !s.ads.length && filter.value === "all" || s.ads.some((a) => matches(versionFeedback(s, a.format, shownFor(s, a).n).rating, filter.value))) ?? []);
		const updateText = computed(() => {
			const [u, ...rest] = updates.value;
			if (!u) return "";
			const what = u.kind === "run" ? `A new run in ${u.name}` : `New versions in ${u.name}`;
			return rest.length ? `${what} and ${rest.length === 1 ? "1 other project" : `${rest.length} other projects`}` : what;
		});
		const latest = computed(() => project.value?.sets[0] ? dateLabel(project.value.sets[0]) : "");
		let timer;
		onMounted(() => {
			load();
			loadApp();
			timer = setInterval(check, 1e4);
			window.addEventListener("focus", check);
			window.addEventListener("keydown", onKey, true);
		});
		onBeforeUnmount(() => {
			clearInterval(timer);
			window.removeEventListener("focus", check);
			window.removeEventListener("keydown", onKey, true);
		});
		const toast = ref(null);
		let toastTimer;
		watch(lastAction, (a) => {
			toast.value = a?.text ?? null;
			clearTimeout(toastTimer);
			toastTimer = setTimeout(() => toast.value = null, 3e3);
		});
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("div", _hoisted_1, [
				createVNode(AppSidebar_default),
				createBaseVNode("main", { class: normalizeClass(["min-w-0 flex-1 px-4 py-5 sm:px-8 sm:py-7", unref(panel) && "min-[1500px]:mr-[440px]"]) }, [
					unref(updates).length ? (openBlock(), createElementBlock("div", _hoisted_2, [createBaseVNode("span", null, toDisplayString(updateText.value), 1), createBaseVNode("button", {
						type: "button",
						class: "btn !h-8",
						onClick: _cache[0] || (_cache[0] = (...args) => unref(showPending) && unref(showPending)(...args))
					}, toDisplayString(unref(updates).length > 1 ? `Show ${unref(updates)[0].name}` : "Show"), 1)])) : createCommentVNode("", true),
					unref(saveError) ? (openBlock(), createElementBlock("p", _hoisted_3, "Couldn't save. Try again.")) : createCommentVNode("", true),
					!unref(loaded) ? (openBlock(), createElementBlock("p", _hoisted_4, "Loading ads")) : createCommentVNode("", true),
					!unref(loaded) ? (openBlock(), createBlock(SkeletonRows_default, { key: 3 })) : unref(loaded) && unref(loadFailed) ? (openBlock(), createElementBlock("p", _hoisted_5, "Couldn't read the ads. Reload the page.")) : unref(loaded) && !project.value ? (openBlock(), createElementBlock("div", _hoisted_6, [..._cache[3] || (_cache[3] = [createBaseVNode("h1", { class: "display text-[28px] font-extrabold" }, "No ads yet", -1), createBaseVNode("p", { class: "text-ink-2" }, "Ask Claude for a campaign. Each run appears here as its ads are made.", -1)])])) : project.value ? (openBlock(), createElementBlock("div", _hoisted_7, [
						createBaseVNode("div", _hoisted_8, [
							createVNode(SidebarTrigger_default, { class: "-ml-2 self-start mt-1.5" }),
							createBaseVNode("div", _hoisted_9, [createBaseVNode("h1", _hoisted_10, toDisplayString(project.value.name), 1), createBaseVNode("p", _hoisted_11, [createTextVNode(toDisplayString(project.value.sets.length === 1 ? "1 run" : `${project.value.sets.length} runs`) + ", latest " + toDisplayString(latest.value), 1), createBaseVNode("button", {
								type: "button",
								"aria-label": "Show in Finder",
								class: "ml-2 text-ink-2 underline decoration-line-strong underline-offset-2 hover:text-ink",
								title: "Opens this brand's runs in Finder",
								onClick: _cache[1] || (_cache[1] = ($event) => unref(reveal)(unref(clientFolders)(project.value)))
							}, "Show in Finder")])]),
							createBaseVNode("div", _hoisted_12, [(openBlock(), createElementBlock(Fragment, null, renderList(FILTERS, ([f, label]) => {
								return createBaseVNode("button", {
									key: f,
									type: "button",
									"aria-pressed": unref(filter) === f,
									onClick: ($event) => filter.value = f
								}, toDisplayString(label), 9, _hoisted_13);
							}), 64))])
						]),
						(openBlock(true), createElementBlock(Fragment, null, renderList(shownSets.value, (s) => {
							return openBlock(), createBlock(SetRow_default, {
								key: s.id,
								set: s,
								project: project.value
							}, null, 8, ["set", "project"]);
						}), 128)),
						!shownSets.value.length ? (openBlock(), createElementBlock("p", _hoisted_14, toDisplayString(unref(filter) === "liked" ? "No favourites yet. Give an ad a thumbs up or a star." : "Every ad has a rating."), 1)) : createCommentVNode("", true)
					])) : createCommentVNode("", true),
					createBaseVNode("button", {
						type: "button",
						class: "mt-8 text-[13px] text-ink-2 underline underline-offset-2 md:hidden",
						onClick: _cache[2] || (_cache[2] = ($event) => settingsOpen.value = true)
					}, "About and Support")
				], 2),
				createVNode(DetailPanel_default),
				createVNode(FullView_default),
				createVNode(LoopsView_default),
				createVNode(SupportPrompt_default),
				createVNode(FirstNotice_default),
				createVNode(ContextMenu_default),
				createVNode(SettingsSheet_default),
				toast.value ? (openBlock(), createElementBlock("p", _hoisted_15, toDisplayString(toast.value), 1)) : createCommentVNode("", true)
			]);
		};
	}
})).mount("#app");
