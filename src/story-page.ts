// What a story's page has around the text: its level and grammar at the top, and at the end
// the button for "finished" with what to read next. Used by the extension (src/story.ts) and by
// the app's script in pages (src/app/reader.ts), so it knows nothing but the texts it shows
// (storyView in src/shared/story.ts). In shadow roots, so that no words are marked there.
import { STORY_ID } from "./shared/story-id.ts";
import type { StoryView } from "./shared/story.ts";

const STYLE = `
  :host { all: initial; display: block; font: 16px/1.5 system-ui, sans-serif; color: #1a1a1a; }
  :host(#story-photo) { display: inline; font: inherit; color: inherit; }
  a { color: #1d5fa8; }
  button { all: unset; box-sizing: border-box; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  :is(a, button, summary):focus-visible { outline: 2px solid #2b6cb0; outline-offset: 2px; }
  .top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; }
  .link { min-height: 44px; display: inline-flex; align-items: center; color: #1d5fa8; text-decoration: underline; }
  .levels { display: flex; flex-shrink: 0; border: 1px solid #bbb; border-radius: 8px; overflow: hidden; background: #fff; }
  .levels a { min-width: 44px; min-height: 42px; box-sizing: border-box; padding: 0 8px; display: flex; align-items: center; justify-content: center; gap: 5px;
    color: #1a1a1a; text-decoration: none; }
  .levels a + a { border-left: 1px solid #ddd; }
  .levels a[aria-current] { background: #dfebf8; font-weight: 600; }
  .levels a:focus-visible { outline-offset: -2px; }
  .done { color: #2a7a2a; font-weight: 700; }
  .about { margin: 0 0 14px; color: #595959; font-size: 15px; }
  .focus { margin: 0 0 20px; padding: 10px 14px 12px; border-left: 3px solid #2a7a2a; background: #f1f7f1; font-size: 15px; }
  .focus p { margin: 6px 0 0; }
  summary { cursor: pointer; }
  summary b { font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
  .shape { margin-top: 10px; padding: 0 14px; min-height: 40px; display: inline-flex; align-items: center; border: 1px solid #2a7a2a; border-radius: 20px;
    background: #fff; color: #1f641f; }
  .shape[aria-pressed="true"] { background: #2a7a2a; color: #fff; }
  .end { margin: 28px 0 0; padding-top: 20px; border-top: 1px solid #ddd; }
  .finish { width: 100%; min-height: 50px; padding: 8px 16px; border-radius: 8px; background: #2a7a2a; color: #fff; font-weight: 600; text-align: center; }
  .finish[disabled] { background: #6b6b6b; cursor: default; }
  .state { display: flex; align-items: center; gap: 14px; margin: 0 0 6px; }
  .next { display: block; margin: 0 0 10px; padding: 11px 14px; border: 1px solid #9cc3ef; border-radius: 8px; background: #fff; text-decoration: none; font-weight: 600; }
  .next span { display: block; font-weight: 400; font-size: 14px; color: #595959; }
  :host(#story-scene) { position: absolute; inset: 0; }
  .thing { position: absolute; border-radius: 14px; }
  .thing span { position: absolute; left: 50%; bottom: -20px; transform: translateX(-50%); padding: 1px 11px 3px; border-radius: 14px; background: #1d5fa8; color: #fff;
    font-size: 18px; font-weight: 600; white-space: nowrap; visibility: hidden; pointer-events: none; }
  /* Only the name comes to the front, never the button: a cat on a sofa must be there to tap after the sofa is. */
  .thing:is([aria-pressed="true"], :focus-visible) { box-shadow: 0 0 0 3px #1d5fa8; }
  .thing:is([aria-pressed="true"], :focus-visible) span { visibility: visible; z-index: 1; }
  .named { min-height: 44px; margin: 14px 0 0; display: flex; align-items: center; flex-wrap: wrap; gap: 4px 14px; }
  .named b { font-size: 20px; }
  @media (hover: hover) { .thing:hover span { visibility: visible; z-index: 2; } }
  @media (hover: hover) { .next:hover, .levels a:hover { background: #eef5fc; } .finish:not([disabled]):hover { background: #216121; } }`;

const FOCUS = "wordraven-focus";

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = ""): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};

const roots = new Map<string, ShadowRoot>();
/** The place with this id on the page, emptied. */
function fill(id: string, lang: string, ...content: Node[]) {
  let root = roots.get(id);
  if (!root) {
    const host = document.getElementById(id);
    if (!host) return;
    root = host.attachShadow({ mode: "closed" });
    roots.set(id, root);
  }
  root.host.setAttribute("lang", lang);
  const style = make("style");
  style.textContent = STYLE;
  root.replaceChildren(style, ...content);
}

/** Shows or hides where the grammar of the text is. */
function showFocus(on: boolean) {
  if (typeof CSS === "undefined" || !CSS.highlights) return;
  const article = document.getElementById(STORY_ID);
  if (!on || !article) return void CSS.highlights.delete(FOCUS);
  const texts = [...article.querySelectorAll(":scope > p")].map((p) => [...p.childNodes].find((n): n is Text => n instanceof Text));
  const spans = JSON.parse(article.dataset.spans ?? "[]") as [number, number, number][];
  const ranges = spans.flatMap(([paragraph, start, end]) => {
    const node = texts[paragraph];
    return node && end <= node.length ? [new StaticRange({ startContainer: node, startOffset: start, endContainer: node, endOffset: end })] : [];
  });
  CSS.highlights.set(FOCUS, new Highlight(...ranges));
}
let focusOn = false;
let explained = false;
let drawn = "";
/** The thing tapped in the picture, and if its translation is shown. */
let chosen: string | null = null;
let translated = false;

export interface StoryButtons {
  /** The user has finished the story, or takes that back. */
  onFinish: (on: boolean) => void;
  /** To the list of stories. */
  onAll: () => void;
  /** Reads the name of a thing aloud. */
  onSay: (name: string) => void;
}

/** At A0: the things in the picture, each a button with its name. */
function drawScene({ lang, scene }: StoryView, onSay: StoryButtons["onSay"]) {
  if (!scene) return;
  const own = document.documentElement.lang;
  const line = make("p", "", "named");
  const buttons = scene.words.map(({ name, box: [left, top, width, height] }) => {
    const b = make("button", "", "thing");
    b.lang = own;
    b.append(make("span", name));
    b.style.cssText = `left:${left}%;top:${top}%;width:${width}%;height:${height}%`;
    b.addEventListener("click", () => {
      if (chosen !== name) translated = false;
      chosen = name;
      show();
      onSay(name);
    });
    return b;
  });
  const show = () => {
    scene.words.forEach(({ name }, i) => buttons[i]!.setAttribute("aria-pressed", String(name === chosen)));
    const word = scene.words.find((w) => w.name === chosen);
    if (!word) return line.replaceChildren(scene.hint);
    const name = make("b", word.name);
    name.lang = own;
    const translation = make("span", translated ? word.translation : "");
    translation.setAttribute("role", "status");
    const more = make("button", scene.showTranslation, "link");
    more.addEventListener("click", () => {
      translated = true;
      translation.textContent = word.translation;
      more.remove();
    });
    line.replaceChildren(name, translation, ...(translated ? [] : [more]));
  };
  show();
  fill("story-scene", lang, ...buttons);
  fill("story-thing", lang, line);
}

export function drawStory(view: StoryView, { onFinish, onAll, onSay }: StoryButtons): void {
  // Drawing it again would close what is open and lose the focus.
  const now = JSON.stringify(view);
  if (now === drawn) return;
  drawn = now;

  const all = () => {
    const b = make("button", view.all, "link");
    b.addEventListener("click", onAll);
    return b;
  };
  const top = make("div", "", "top");
  const levels = make("div", "", "levels");
  levels.setAttribute("role", "group");
  levels.setAttribute("aria-label", view.levelLabel);
  for (const { level, href, here, done } of view.levels) {
    const a = make("a", level);
    a.href = href;
    if (here) a.setAttribute("aria-current", "page");
    if (done) {
      const tick = make("span", "✓", "done");
      tick.setAttribute("aria-label", view.finishedLabel);
      a.append(tick);
    }
    levels.append(a);
  }
  top.append(all(), levels);
  fill("story-top", view.lang, top);

  const focus = make("div", "", "focus");
  const details = make("details");
  details.open = explained;
  details.addEventListener("toggle", () => (explained = details.open));
  const summary = make("summary", `${view.focusLabel}: `);
  const name = make("b", view.focus);
  name.lang = document.documentElement.lang;
  summary.append(name, ` – ${view.purpose}`);
  details.append(summary, make("p", view.explanation));
  const example = make("p", `${view.exampleLabel}: `);
  const sentence = make("i", view.example);
  sentence.lang = document.documentElement.lang;
  example.append(sentence);
  const shape = make("button", view.highlight, "shape");
  const press = () => {
    shape.setAttribute("aria-pressed", String(focusOn));
    showFocus(focusOn);
  };
  shape.addEventListener("click", () => {
    focusOn = !focusOn;
    press();
  });
  press();
  focus.append(details, example, shape);
  fill("story-focus", view.lang, make("p", view.about, "about"), focus);
  fill("story-photo", view.lang, make("span", view.photo));
  drawScene(view, onSay);

  const end = make("div", "", "end");
  if (view.finished) {
    const state = make("p", "", "state");
    state.setAttribute("role", "status");
    const undo = make("button", view.undo, "link");
    undo.addEventListener("click", () => onFinish(false));
    state.append(make("span", `✓ ${view.finished}`, "done"), undo);
    end.append(state);
    for (const { href, label, detail } of view.next) {
      const a = make("a", label, "next");
      a.href = href;
      a.append(make("span", detail));
      end.append(a);
    }
    end.append(all());
  } else {
    const finish = make("button", view.finish, "finish");
    finish.addEventListener("click", () => {
      finish.disabled = true;
      setTimeout(() => (finish.disabled = false), 4000); // still there: it could not be saved
      onFinish(true);
    });
    end.append(finish);
  }
  fill("story-end", view.lang, end);
}
