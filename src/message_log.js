"use strict";

import { error_limit, message_types } from "./content/message_types.js";
import { settings } from "./content/settings.js";
import { applyConditions } from "./conditions.js";
import { applyTranslationsToDOM, escapeHTML, rawHTML, tHTML, unwrapHTML } from "./localization.js";
import { releaseTooltips, setTooltip } from "./tooltip.js";

//The message log. Everything in the game reports new information with logMessage(), and problems with logError().
//
//Messages are kept in one store per type, each with its own limit. Rare messages go into the "rare" store instead of the one
//of their actual type, so they don't use up its limit. A message exists only once: in one store and as one element.
//Filtered out messages are still kept, their elements are just hidden. The log isn't saved, it starts empty on every visit.

//store key -> messages, oldest first. A message is { id, type, rare, getContent, tooltip, tooltips, element }, element is null until it's drawn
const stores = Object.fromEntries([...message_types, "error"].map((key) => [key, []]));

let next_id = 0;
let list = null; //the element that holds the messages, null until initMessageLog()
let is_draw_scheduled = false;
let is_following = true; //scrolled to the bottom, so new messages scroll into view. Off while the player reads older ones

/**
 * Adds a message to the log.
 * @param {string} type One of message_types
 * @param {() => string} getContent Returns the message as HTML (use tHTML). It's called again when the language or number type
 *  changes, so put values that can change later into a const first
 * @param {Object} [options]
 * @param {boolean} [options.rare = false] Marks the message as rare: shown while its type or "rare" is on, counts towards the limit of "rare"
 * @param {() => Object} [options.tooltip] Tooltip of the whole message, same content as for setTooltip()
 * @param {Object} [options.tooltips] Tooltips of parts of the message: { name: getTooltipContent }, see tooltipSpan()
 */
export function logMessage(type, getContent, { rare = false, tooltip = null, tooltips = {} } = {}) {
    if (!message_types.includes(type)) {
        console.warn(`[log] Unknown message type "${type}"`);
        return;
    }
    addMessage(rare ? "rare" : type, { type, rare, getContent, tooltip, tooltips });
}

/**
 * Adds an error to the log. The player can't hide these.
 * @param {string | () => string} message Plain text. Pass a function for translated text, so it follows the language
 */
export function logError(message) {
    const getMessage = typeof message === "function" ? message : () => message;
    addMessage("error", { type: "error", rare: false, getContent: () => tHTML("log.error", { message: getMessage() }), tooltip: null, tooltips: {} });
}

/**
 * Marks a part of a message that has its own tooltip. Use the result as a {var} inside tHTML().
 * logMessage("loot", () => tHTML("log.x", { item: tooltipSpan("item", "Sword") }), { tooltips: { item: () => ({ title: "Sword" }) } })
 * @param {string} name Which of the message's tooltips it gets
 * @param {*} content Plain text, or the result of styledSpan() or rawHTML()
 */
export function tooltipSpan(name, content) {
    return rawHTML(`<span data-log-tooltip="${escapeHTML(name)}">${unwrapHTML(content)}</span>`);
}

function addMessage(store_key, message) {
    stores[store_key].push({ ...message, id: next_id++, element: null });
    trimStore(store_key);
    scheduleDraw();
}

function getLimit(store_key) {
    return store_key === "error" ? error_limit : settings[`log_limit_${store_key}`];
}

//Deletes the oldest messages over the limit. The store and the page hold the only references to a message, so nothing is left behind.
function trimStore(store_key) {
    const excess = stores[store_key].length - getLimit(store_key);
    if (excess > 0) deleteOldest(store_key, excess);
}

function deleteOldest(store_key, count) {
    stores[store_key].splice(0, count).forEach(({ element }) => {
        if (!element) return;
        releaseTooltips(element);
        element.remove();
    });
}

//Deletes every message, including errors and filtered out ones
export function purgeMessages() {
    Object.entries(stores).forEach(([store_key, messages]) => deleteOldest(store_key, messages.length));
    is_following = true;
}

function isShown({ type, rare }) {
    return type === "error" || settings[`log_show_${type}`] || (rare && settings.log_show_rare);
}

//Drawing waits for the next frame, so many messages at once only cost one layout. Browsers pause frames while the page is
//hidden: messages that arrive and go over the limit in the meantime never get an element at all.
function scheduleDraw() {
    if (!list || is_draw_scheduled) return;
    is_draw_scheduled = true;
    requestAnimationFrame(drawNewMessages);
}

function drawNewMessages() {
    is_draw_scheduled = false;
    const new_messages = Object.values(stores).flat().filter((message) => !message.element).sort((a, b) => a.id - b.id);
    const elements = new_messages.map((message) => {
        message.element = document.createElement("div");
        if (message.tooltip) setTooltip(message.element, message.tooltip);
        fillMessage(message);
        return message.element;
    });
    list.append(...elements);
    if (is_following) scrollToBottom();
}

function fillMessage(message) {
    const { element, tooltips } = message;
    try {
        element.innerHTML = message.getContent();
    } catch (err) {
        //The message turns into an error. Throwing here would stop every other message from being drawn
        console.error(`[log] Failed to build a message of type "${message.type}":`, err);
        message.type = "error";
        message.getContent = () => tHTML("log.error", { message: err?.message ?? err });
        element.innerHTML = message.getContent();
    }
    element.className = `log-message log-message-${message.type}`;
    element.hidden = !isShown(message);
    element.querySelectorAll("[data-log-tooltip]").forEach((part) => {
        const getTooltip = tooltips[part.dataset.logTooltip];
        if (getTooltip) setTooltip(part, getTooltip);
    });
    applyConditions(element);
}

function scrollToBottom() {
    list.scrollTop = list.scrollHeight;
}

function updateFollowing() {
    is_following = list.scrollHeight - list.clientHeight - list.scrollTop < 5; //positions can be fractions of a pixel off
}

//Call when the language or number type changes
export function refreshMessages() {
    Object.values(stores).flat().forEach((message) => {
        if (!message.element) return;
        releaseTooltips(message.element);
        fillMessage(message);
    });
    if (list && is_following) scrollToBottom();
}

//Call when limits or filters have changed
export function applyLogSettings() {
    Object.keys(stores).forEach(trimStore);
    if (!list) return;
    document.querySelectorAll(".log-filter-button").forEach((button) => {
        const is_on = settings[`log_show_${button.dataset.messageType}`];
        button.classList.toggle("is-active", is_on);
        button.setAttribute("aria-pressed", String(is_on));
    });
    Object.values(stores).flat().forEach((message) => {
        if (message.element) message.element.hidden = !isShown(message);
    });
    if (is_following) scrollToBottom();
    else updateFollowing(); //fewer messages may fit without scrolling
}

//The slot around a button makes the gap between buttons, see style.css
function buildFilterButton(type, onFilterChange) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "log-filter-button";
    button.dataset.messageType = type;
    button.dataset.i18n = `ui.log_box.types.${type}.button`;
    setTooltip(button, () => ({
        title: tHTML(`ui.log_box.types.${type}.name`),
        body: tHTML(`ui.log_box.types.${type}.description`),
    }));
    button.addEventListener("click", () => {
        const key = `log_show_${type}`;
        settings.setSetting(key, !settings[key]);
        applyLogSettings();
        onFilterChange();
    });
    const slot = document.createElement("div");
    slot.className = "log-filter-slot";
    slot.appendChild(button);
    return slot;
}

//Reports errors that nothing else handles. Call as early as possible, they are shown once the log exists.
export function initErrorLogging() {
    window.addEventListener("error", (event) => {
        if (event.error) logError(event.error.message ?? String(event.error)); //without one it's a harmless browser notice, e.g. from ResizeObserver
    });
    window.addEventListener("unhandledrejection", (event) => {
        logError(event.reason?.message ?? String(event.reason));
    });
}

//Call once the translations are loaded. onFilterChange is called after the player clicks a filter button.
export function initMessageLog(onFilterChange) {
    list = document.getElementById("log-messages");
    list.addEventListener("scroll", updateFollowing, { passive: true });

    const filters = document.getElementById("log-filters");
    filters.append(...message_types.map((type) => buildFilterButton(type, onFilterChange)));
    applyTranslationsToDOM(filters);
    applyLogSettings();
    scheduleDraw();
}
