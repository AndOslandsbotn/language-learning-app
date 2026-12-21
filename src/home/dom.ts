// Small helpers for the home page.
import { ext } from "../shared/ext.ts";
import type { Request as Message } from "../shared/messages.ts";

export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function make<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

/** Asks the background script. */
export const ask = <T>(msg: Message) => ext.runtime.sendMessage(msg) as Promise<T>;
