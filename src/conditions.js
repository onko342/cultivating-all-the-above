"use strict";

import { character } from "./character.js";
import { conditions } from "./content/conditions.js";
import { leveling } from "./content/leveling.js";

//One check per requirement type. Each receives that requirement's parameters and returns whether it is met.
//Skill possession/level checks go here once skills exist.
const condition_checks = {
    flags: (keys) => keys.every((key) => character.global_flags[key]),
    tab_unlocks: (keys) => keys.every((key) => character.tab_unlocks[key]),
    box_unlocks: (keys) => keys.every((key) => character.box_unlocks[key]),
    level: (min_level) => leveling.character_level >= min_level,
    stats: (minimums) => Object.entries(minimums).every(([stat_key, min]) =>
        stat_key.split(".").reduce((value, key) => value?.[key], character.stats.total) >= min),
    custom: (check) => check(),
};

//Unknown conditions, unknown requirement types and empty conditions count as not met, so mistakes never reveal anything
export function isConditionMet(condition_name) {
    const condition = conditions[condition_name];
    if (!condition) {
        console.warn(`[conditions] Unknown condition "${condition_name}"`);
        return false;
    }
    const requirements = Object.entries(condition.requirements);
    return requirements.length > 0 && requirements.every(([type, parameters]) => {
        if (condition_checks[type]) return condition_checks[type](parameters);
        console.warn(`[conditions] Unknown requirement type "${type}" in "${condition_name}"`);
        return false;
    });
}

//Every visible character becomes "?", whitespace stays so the text keeps its shape
export function maskText(text) {
    return text.replace(/\S/gu, "?");
}

const text_records = new WeakMap(); //text node -> { original, masked }

//Whether the node is inside any element whose data-block-until condition isn't met yet
function isBlocked(node) {
    for (let element = node.parentElement; element; element = element.parentElement) {
        const condition_name = element.dataset.blockUntil;
        if (condition_name && !isConditionMet(condition_name)) return true;
    }
    return false;
}

//Masks or restores every text node under an element
function updateBlockedText(element) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        let record = text_records.get(node);
        //text that isn't our mask was written by something else, so it's the new original
        if (record && node.nodeValue !== record.masked) record = null;

        if (isBlocked(node)) {
            record ??= { original: node.nodeValue, masked: maskText(node.nodeValue) };
            text_records.set(node, record);
            if (node.nodeValue !== record.masked) node.nodeValue = record.masked;
        } else if (record) {
            text_records.delete(node);
            node.nodeValue = record.original;
        }
    }
}

//Keeps blocked text blocked when translations or display updates rewrite it
const block_observer = new MutationObserver((mutations) => {
    mutations.forEach(({ target }) => {
        const element = target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement;
        const blocked_element = element?.closest("[data-block-until]");
        if (blocked_element) updateBlockedText(element);
    });
});

function findAll(root, selector) {
    const found = [...root.querySelectorAll(selector)];
    if (root.matches?.(selector)) found.unshift(root);
    return found;
}

/**
 * Applies every condition declared on elements under root (root included):
 *  data-block-until: text shows as question marks until met; buttons and inputs are also disabled
 *  data-fade-until: invisible (opacity) and not interactive until met, still takes up space
 *  data-hide-until: gets the hidden attribute until met, so it takes up no space
 * updateAllDisplays() calls this. Call it directly on newly created elements that use these attributes.
 */
export function applyConditions(root = document) {
    findAll(root, "[data-hide-until]").forEach((element) => {
        element.hidden = !isConditionMet(element.dataset.hideUntil);
    });

    findAll(root, "[data-fade-until]").forEach((element) => {
        const met = isConditionMet(element.dataset.fadeUntil);
        element.classList.toggle("is-unlocked", met);
        element.inert = !met;
    });

    findAll(root, "[data-block-until]").forEach((element) => {
        if ("disabled" in element) element.disabled = !isConditionMet(element.dataset.blockUntil);
        updateBlockedText(element);
        block_observer.observe(element, { childList: true, characterData: true, subtree: true });
    });
}