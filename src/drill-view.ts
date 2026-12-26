// The conjugation quiz, for the popup in web pages, the app's panel and the language pages:
// what is this form, put the forms of its tense in place (or write them), and for a compound
// tense the participle. After it, a wheel with a segment per tense of the verb. The questions
// and the points are in src/shared/drill.ts.
import {
  countedMoods, FULL, fullName, judge, knownIn, namingOf, nextTense, partPoints, placesSeen, roundOf, shortName, tensePoints, type Drill, type Drills,
} from "./shared/drill.ts";
import { takesBe } from "./shared/conjugate.ts";
import type { FoundVerb, Place } from "./shared/find-verb.ts";
import { textCode, uiOf, type Language } from "./shared/languages.ts";
import type { DrillReply } from "./shared/messages.ts";
import { degreeName, orderMedal, risen } from "./shared/orders.ts";
import { pictureOf } from "./party.ts";

export const DRILL_STYLE = `
  .dr { font-size: 14px; line-height: 1.45; }
  .dr-head { font-weight: 600; margin: 4px 0 8px; }
  .dr-sub { display: block; font-weight: 400; font-size: 12px; color: #555; }
  .dr button { font: inherit; font-size: 14px; min-height: 0; min-width: 0; padding: 6px 12px; border: 1px solid #bbb; border-radius: 7px; background: #fff; color: #1a1a1a; cursor: pointer; }
  .dr button:hover, .dr button:focus-visible { border-color: #2b6cb0; background: #eef5fc; }
  .dr button.dr-main { background: #2b6cb0; border-color: #1d5fa8; color: #fff; font-weight: 600; }
  .dr button.dr-main:disabled { background: #eee; border-color: #ddd; color: #777; cursor: default; }
  .dr button.dr-link { border-color: transparent; background: none; color: #1d5fa8; text-decoration: underline; padding: 6px 4px; }
  .dr-options { display: grid; gap: 6px; }
  .dr-options.dr-few { grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); }
  .dr button.dr-right, .dr .dr-slot.dr-right { border-color: #2a7a2a; background: #e3f3e3; color: #1a1a1a; }
  .dr button.dr-wrong, .dr .dr-slot.dr-wrong { border-color: #c55; background: #fbeaea; color: #1a1a1a; }
  .dr-slots { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 5px 10px; align-items: center; margin-bottom: 12px; }
  .dr-label { color: #555; text-align: right; }
  .dr .dr-slot { box-sizing: border-box; width: 100%; min-height: 34px; padding: 5px 10px; border: 1px dashed #aaa; border-radius: 7px; background: #fff; text-align: left; font: inherit; font-size: 15px; color: #1a1a1a; overflow-wrap: anywhere; }
  .dr input.dr-slot { border-style: solid; }
  .dr .dr-slot.dr-now { border: 2px solid #2b6cb0; padding: 4px 9px; }
  .dr .dr-slot.dr-full { border-style: solid; }
  .dr-slot s { color: #a33; }
  .dr-slot b { color: #1f641f; }
  .dr-pool { display: flex; flex-wrap: wrap; gap: 7px; margin-bottom: 10px; }
  .dr-pool button.dr-used { visibility: hidden; }
  .dr-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; margin-top: 10px; }
  .dr-row .dr-link { margin-right: auto; }
  .dr-medal { display: flex; align-items: center; gap: 12px; margin: 0 0 12px; font-weight: 600; }
  .dr-medal svg { flex: none; width: 48px; height: 88px; }
  .dr-say { margin: 10px 0 0; font-weight: 600; }
  .dr-say.dr-good { color: #1f641f; }
  .dr-say.dr-bad { color: #a33; }
  .dr-note { font-size: 12px; font-weight: 400; color: #555; }
  .dr-score { display: grid; grid-template-columns: minmax(0, 1fr) 60px 62px; gap: 10px; align-items: center; margin: 4px 0; }
  .dr-score i { display: block; height: 8px; border-radius: 4px; background: #ededed; overflow: hidden; }
  .dr-score i > i { border-radius: 0; }
  .dr-score span:last-child { text-align: right; color: #555; font-size: 13px; }
  .dr-wheel { display: block; width: 100%; max-width: 380px; margin: 4px auto 0; font-family: system-ui, sans-serif; }
  .dr-wheel g { cursor: pointer; outline: none; }
  .dr-wheel g:hover path, .dr-wheel g:focus-visible path, .dr-wheel g[aria-pressed="true"] path { stroke: #1a1a1a; stroke-width: 2; }
  .dr-wheel .dr-new { animation: dr-in 1s ease-out; }
  @keyframes dr-in { from { fill-opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .dr-wheel .dr-new { animation: none; } }
  .dr-picked { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 4px 10px; min-height: 36px; text-align: center; }
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function button(text: string, cls: string, onClick: () => void): HTMLButtonElement {
  const b = el("button", cls, text);
  b.type = "button";
  b.addEventListener("click", (ev) => {
    ev.stopPropagation(); // not for the page
    onClick();
  });
  return b;
}

const NS = "http://www.w3.org/2000/svg";
const [WIDTH, HEIGHT, INNER, OUTER] = [380, 262, 54, 106];

/** A segment per tense that counts, by mood: empty, half filled in color, or full with ✓.
 *  `before`: the points until now; segments that got more fade in. */
export function drawWheel(lang: Language, lemma: string, drills: Drills, onPick: (tense: string) => void, before: Drills = drills): SVGSVGElement {
  const svg = document.createElementNS(NS, "svg");
  const add = (parent: Element, tag: string, attributes: Record<string, string | number>, text = "") => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, String(v));
    e.textContent = text;
    parent.append(e);
    return e;
  };
  const moods = countedMoods(lang);
  const all = moods.flatMap((m) => m.forms);
  const known = knownIn(drills, lang, lemma, all);
  const ui = uiOf(lang.code).drill;
  svg.setAttribute("viewBox", `0 0 ${WIDTH} ${HEIGHT}`);
  svg.setAttribute("class", "dr-wheel");
  svg.setAttribute("role", "group");
  svg.setAttribute("aria-label", `${lemma}: ${ui.known(known, all.length)}`);
  const at = (r: number, a: number) => [WIDTH / 2 + r * Math.sin(a), HEIGHT / 2 - r * Math.cos(a)].map((n) => n.toFixed(1)).join(" ");
  const gap = 0.12; // between moods
  const step = (2 * Math.PI - moods.length * gap) / all.length;
  let a = gap / 2;
  const middle = all.length > 14 ? 0.15 : 0.25; // labels centred at the top and bottom would overlap
  for (const mood of moods) {
    for (const tense of mood.forms) {
      const [from, to, mid] = [a + 0.015, a + step - 0.015, a + step / 2];
      const points = tensePoints(drills, lang, lemma, tense);
      const g = add(svg, "g", { role: "button", tabindex: 0, "aria-pressed": "false", "aria-label": `${fullName(lang, tense)}: ${points}/${FULL}`, "data-tense": tense });
      add(g, "path", {
        d: `M${at(INNER, from)}L${at(OUTER, from)}A${OUTER} ${OUTER} 0 0 1 ${at(OUTER, to)}L${at(INNER, to)}A${INNER} ${INNER} 0 0 0 ${at(INNER, from)}Z`,
        fill: points ? lang.colour : "#f1f1f1",
        "fill-opacity": points && points < FULL ? 0.4 : 1,
        stroke: "#bbb",
        class: points > tensePoints(before, lang, lemma, tense) ? "dr-new" : "",
      });
      const side = Math.sin(mid);
      const [x, y] = at(OUTER + 9, mid).split(" ").map(Number) as [number, number];
      add(g, "text", { x, y: y + 4, "font-size": 12, fill: "#444", "text-anchor": side > middle ? "start" : side < -middle ? "end" : "middle" }, shortName(lang, tense));
      if (points >= FULL) {
        const [cx, cy] = at((INNER + OUTER) / 2, mid).split(" ").map(Number) as [number, number];
        add(g, "text", { x: cx, y: cy + 6, "font-size": 18, "font-weight": 700, fill: "#fff", "text-anchor": "middle" }, "✓");
      }
      const pick = () => {
        for (const other of svg.querySelectorAll("g")) other.setAttribute("aria-pressed", String(other === g));
        onPick(tense);
      };
      g.addEventListener("click", (ev) => {
        ev.stopPropagation();
        pick();
      });
      g.addEventListener("keydown", (ev) => {
        const { key } = ev as KeyboardEvent;
        if (key !== "Enter" && key !== " ") return;
        ev.preventDefault();
        ev.stopPropagation();
        pick();
      });
      a += step;
    }
    a += gap;
  }
  add(svg, "text", { x: WIDTH / 2, y: HEIGHT / 2 + 1, "font-size": lemma.length > 10 ? 12 : 17, "font-weight": 600, fill: "#1a1a1a", "text-anchor": "middle" }, lemma);
  add(svg, "text", { x: WIDTH / 2, y: HEIGHT / 2 + 19, "font-size": 12, fill: "#555", "text-anchor": "middle" }, `${known} / ${all.length}`);
  return svg;
}

/** The wheel with, below it, the tense last picked and a button to practise it. */
export function wheelWithPick(lang: Language, lemma: string, drills: Drills, practise: (tense: string) => void, before?: Drills, onPick = (_tense: string) => {}): HTMLElement {
  const ui = uiOf(lang.code).drill;
  const box = el("div", "dr");
  box.lang = textCode(lang.code);
  const picked = el("div", "dr-picked");
  picked.setAttribute("aria-live", "polite");
  picked.append(el("span", "dr-note", ui.pick));
  const wheel = drawWheel(lang, lemma, drills, (tense) => {
    const name = el("span", "", `${fullName(lang, tense)} · ${tensePoints(drills, lang, lemma, tense)}/${FULL}`);
    name.lang = lang.code;
    picked.replaceChildren(name, button(ui.practise, "", () => practise(tense)));
    onPick(tense);
  }, before);
  box.append(wheel, picked);
  return box;
}

const ACCENTS: Record<string, string> = { es: "áéíóúüñ", fr: "éèêëàâîïôûùçœ", it: "àèéìòù", sv: "åäö", nb: "æøå", de: "äöüß" };

export interface DrillView {
  lang: Language;
  /** The verbs the form can be of; one when a tense was chosen. */
  verbs: FoundVerb[];
  /** The form met while reading; none when a tense was chosen. */
  seen?: { word: string; sentence: string };
  tense?: string;
  drills: Drills;
  /** Saves a part done without a mistake. */
  save: (lemma: string, part: string, written: boolean, etre: boolean) => Promise<DrillReply | undefined>;
  /** What to say when that failed. */
  notSaved: string;
  close: () => void;
  /** Called when the quiz has another size, for a popup that must stay inside the window. */
  changed?: () => void;
}

/** Runs the quiz in `box`, from the first question to the wheel. */
export function startDrill(box: HTMLElement, view: DrillView): void {
  const { lang, verbs, seen } = view;
  const ui = uiOf(lang.code).drill;
  let { drills } = view;
  const root = el("div", "dr");
  root.lang = textCode(lang.code);
  // What is typed is not for the page's own shortcuts; Escape still closes the quiz.
  for (const type of ["keydown", "keyup", "keypress"]) root.addEventListener(type, (ev) => (ev as KeyboardEvent).key === "Escape" || ev.stopPropagation());
  box.replaceChildren(root);
  if (view.changed) {
    const { changed } = view;
    new ResizeObserver(() => root.isConnected && changed()).observe(root);
  }

  const own = <T extends HTMLElement>(e: T): T => {
    e.lang = lang.code; // in the language learned
    return e;
  };
  const head = (title: string, sub = "") => {
    const h = el("div", "dr-head", title);
    if (sub) h.append(own(el("span", "dr-sub", sub)));
    return h;
  };
  /** The answer to a question. Empty at first, so that it is read out when it changes. */
  const verdict = () => {
    const p = el("p", "dr-say");
    p.setAttribute("aria-live", "polite");
    return (good: boolean | null, text: string) => {
      p.className = `dr-say${good === null ? "" : good ? " dr-good" : " dr-bad"}`;
      p.textContent = text;
      return p;
    };
  };

  /** One question with a few answers. `then` runs after "Next", with the answer. */
  const choose = (title: string, sub: string, options: { text: string; right: boolean }[], few: boolean, said: (i: number) => string, then: (i: number) => void) => {
    const say = verdict();
    const list = el("div", few ? "dr-options dr-few" : "dr-options");
    const row = el("div", "dr-row");
    let done = false;
    options.forEach((o, i) => {
      const b = own(button(o.text, "", () => {
        if (done) return;
        done = true;
        [...list.children].forEach((c, k) => {
          if (options[k]!.right && (k === i || !options[i]!.right)) c.classList.add("dr-right");
        });
        if (!o.right) b.classList.add("dr-wrong");
        say(o.right, said(i));
        const next = button(ui.next, "dr-main", () => then(i));
        row.append(next);
        next.focus();
      }));
      list.append(b);
    });
    root.replaceChildren(head(title, sub), list, say(null, ""), row);
  };

  const start = (verb: FoundVerb) => {
    const places = seen ? placesSeen(lang, verb.table, verb.places, seen.word, seen.sentence) : [];
    const naming = namingOf(lang, places);
    if (naming && !view.tense) name(verb, places, naming);
    else round(verb, view.tense ?? nextTense(drills, lang, verb.lemma));
  };

  const name = (verb: FoundVerb, places: Place[], naming: NonNullable<ReturnType<typeof namingOf>>) => {
    const names = (forms: string[]) => forms.map((f) => fullName(lang, f)).join(" / ");
    const { word } = seen!;
    choose(ui.whichTense(word), verb.lemma, naming.tenses.map((t) => ({ text: fullName(lang, t.form), right: t.right })), false, (i) => {
      const t = naming.tenses[i]!;
      if (!t.right) return ui.itIs(names(naming.right));
      const also = naming.right.filter((f) => f !== t.form);
      return also.length ? `${ui.right} ${ui.also(names(also))}` : ui.right;
    }, (i) => {
      const tense = naming.tenses[i]!.right ? naming.tenses[i]!.form : naming.right[0]!;
      // Swedish verbs have no persons.
      if (!places.some((p) => p.form === tense && p.person !== null)) return round(verb, tense);
      const persons = new Set(places.filter((p) => p.form === tense).map((p) => p.person));
      // The English "you" is one answer. "I went", "you went", "he went": nothing to ask.
      const people = [...new Set(lang.pronouns)].map((text) => ({ text, right: lang.pronouns.some((p, k) => p === text && persons.has(k)) }));
      const right = people.filter((p) => p.right).map((p) => p.text);
      if (right.length === people.length) return round(verb, tense);
      choose(ui.whichPerson(word), fullName(lang, tense), people, true, (k) =>
        people[k]!.right
          ? right.length > 1 ? `${ui.right} ${ui.also(right.filter((p) => p !== people[k]!.text).join(" / "))}` : ui.right
          : ui.itIs(right.join(" / ")),
      () => round(verb, tense));
    });
  };

  const round = (verb: FoundVerb, tense: string) => {
    const { forms, participle } = roundOf(lang, verb.table, tense, drills);
    const parts = [forms, participle].filter((d) => d !== null);
    const before = drills;
    const run = (i: number) => (i < parts.length ? part(verb, tense, parts[i]!, false, () => run(i + 1)) : finish(verb, tense, parts, before));
    run(0);
  };

  /** Puts the forms of one part in place, or writes them. */
  const part = (verb: FoundVerb, tense: string, drill: Drill, writing: boolean, then: () => void) => {
    const { slots, pool } = drill;
    const single = slots.length === 1;
    // The auxiliary is practised for a compound tense of another verb.
    const sub = drill.lemma === verb.lemma ? `${verb.lemma} · ${fullName(lang, tense)}` : `${fullName(lang, tense)}: ${drill.lemma}`;
    const say = verdict();
    const grid = el("div", "dr-slots");
    const row = el("div", "dr-row");
    const given: (number | null)[] = slots.map(() => null);
    const fields = slots.map((s, i) => {
      const label = own(el("span", "dr-label", s.label));
      const field = own(writing ? el("input", "dr-slot") : button("", "dr-slot", () => take(i)));
      field.setAttribute("aria-label", s.label);
      grid.append(label, field);
      return field;
    });
    const chips = own(el("div", "dr-pool"));
    const check = button(ui.check, "dr-main", () => void judged());
    const other = button(writing ? ui.choose : ui.write, "dr-link", () => part(verb, tense, drill, !writing, then));

    const draw = () => {
      const now = given.indexOf(null);
      fields.forEach((f, i) => {
        f.classList.toggle("dr-now", i === now);
        f.classList.toggle("dr-full", given[i] !== null);
        f.textContent = given[i] === null ? "" : pool[given[i]!]!;
        f.setAttribute("aria-label", `${slots[i]!.label} ${f.textContent}`);
      });
      [...chips.children].forEach((c, k) => c.classList.toggle("dr-used", given.includes(k)));
      check.disabled = now >= 0;
    };
    /** Takes a form back out of its place. */
    const take = (i: number) => {
      if (!chips.isConnected) return;
      given[i] = null;
      draw();
    };

    const judged = async () => {
      const answers = fields.map((f, i) => (writing ? (f as HTMLInputElement).value : pool[given[i]!]!));
      const results = answers.map((a, i) => judge(slots[i]!, a, lang.code));
      const right = results.filter((r) => r === "right").length;
      grid.replaceChildren(...slots.flatMap((s, i) => {
        const line = own(el("div", `dr-slot ${results[i] === "right" ? "dr-right" : "dr-wrong"}`));
        if (results[i] === "right") line.append(`✓ ${answers[i]!.trim()}`);
        else line.append(el("s", "", answers[i]!.trim() || "—"), " ", el("b", "", s.answers.join(" / ")));
        return [own(el("span", "dr-label", s.label)), line];
      }));
      chips.remove();
      const all = right === slots.length;
      const text = all ? ui.all : single ? ui.itIs(slots[0]!.answers.join(" / ")) : ui.some(right, slots.length);
      say(all, results.includes("almost") ? `${text} ${ui.almost}` : text);
      const next = button(ui.next, "dr-main", then);
      row.replaceChildren(...(all ? [] : [button(ui.again, "dr-link", () => part(verb, tense, drill, writing, then))]), next);
      next.focus();
      if (!all) return;
      const reply = await view.save(drill.lemma, drill.part, writing, takesBe(verb.table) && drill.lemma === verb.lemma).catch(() => undefined);
      if (reply?.ok) drills = reply.drills;
      else say(false, view.notSaved);
    };

    if (writing) {
      const inputs = fields as HTMLInputElement[];
      let last = inputs[0]!;
      inputs.forEach((f, i) => {
        Object.assign(f, { type: "text", autocomplete: "off", autocapitalize: "none", spellcheck: false });
        f.setAttribute("autocorrect", "off");
        f.addEventListener("focus", () => (last = f));
        f.addEventListener("keydown", (ev) => {
          if (ev.key !== "Enter") return;
          ev.preventDefault();
          if (inputs[i + 1]) inputs[i + 1]!.focus();
          else void judged();
        });
      });
      for (const letter of ACCENTS[lang.code] ?? "") {
        const key = button(letter, "", () => {
          last.setRangeText(letter, last.selectionStart ?? last.value.length, last.selectionEnd ?? last.value.length, "end");
          last.focus();
        });
        key.addEventListener("mousedown", (ev) => ev.preventDefault()); // keeps the cursor
        chips.append(key);
      }
    } else {
      pool.forEach((form, k) =>
        chips.append(button(form, "", () => {
          const i = given.indexOf(null);
          if (i < 0) return;
          given[i] = k;
          draw();
          if (!given.includes(null)) check.focus();
        })),
      );
      draw();
    }
    row.append(other, check);
    root.replaceChildren(head(writing ? ui.writeForms : single ? ui.whichOne : ui.place, sub), grid, chips, say(null, ""), row);
    if (writing) fields[0]!.focus();
  };

  const finish = (verb: FoundVerb, tense: string, parts: Drill[], before: Drills) => {
    const lines = parts.map((d) => {
      const points = partPoints(drills, lang.code, d.lemma, d.part);
      const line = el("div", "dr-score");
      const bar = el("i");
      const fill = el("i");
      fill.style.width = `${(points / FULL) * 100}%`;
      fill.style.background = lang.colour;
      bar.append(fill);
      line.append(own(el("span", "", `${d.lemma} · ${fullName(lang, d.part)}`)), bar, el("span", "", `${points >= FULL ? "✓ " : ""}${points}/${FULL}`));
      return line;
    });
    const points = tensePoints(drills, lang, verb.lemma, tense);
    const gained = parts.some((d) => partPoints(drills, lang.code, d.lemma, d.part) > partPoints(before, lang.code, d.lemma, d.part));
    const halfway = !gained && parts.some((d) => partPoints(drills, lang.code, d.lemma, d.part) === FULL / 2);
    const note = points >= FULL ? ui.tenseKnown(fullName(lang, tense)) : halfway ? ui.tomorrow : "";
    const wheel = wheelWithPick(lang, verb.lemma, drills, (t) => round(verb, t), before);
    const row = el("div", "dr-row");
    const close = button(ui.done, "dr-main", view.close);
    row.append(button(ui.again, "dr-link", () => round(verb, tense)), close);
    const medals = risen(before, drills, lang.code).map((s) => {
      const p = own(el("p", "dr-medal", `${s.order.name}, ${degreeName(lang.code, s.degree)}`));
      const picture = pictureOf(orderMedal(s.order, s.degree));
      if (picture) p.prepend(picture);
      return p;
    });
    root.replaceChildren(...medals, ...lines, ...(note ? [el("p", points >= FULL ? "dr-say dr-good" : "dr-note", note)] : []), wheel, row);
    close.focus();
  };

  if (verbs.length === 1) start(verbs[0]!);
  else {
    const list = own(el("div", "dr-options dr-few"));
    list.append(...verbs.map((v) => button(v.lemma, "", () => start(v))));
    root.replaceChildren(head(ui.whichVerb), list);
  }
}
