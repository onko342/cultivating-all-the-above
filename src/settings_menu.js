"use strict";

import { settings, setting_definitions, setting_sections, isValidSetting } from "./content/settings.js";
import { message_types } from "./content/message_types.js";
import { applyCompactSettings, formatNumber, updateAllDisplays } from "./display.js";
import { makeFloatingWindow } from "./floating_window.js";
import { applyTranslationsToDOM, escapeHTML, setLanguage, t, tHTML } from "./localization.js";
import { applyLogSettings, logError, purgeMessages, refreshMessages } from "./message_log.js";
import { hardReset, restartAutosave, saveSettings } from "./save.js";
import { createSaveName, getSaveNameVariables } from "./save_name.js";
import { hideTooltip, refreshTooltip, setTooltip } from "./tooltip.js";

//The settings menu. Which settings exist, their types and their sections are defined in content/settings.js.

//What has to happen after a setting was changed
const setting_effects = {
    language: refreshAllText,
    number_type: refreshAllText,
    compact_realms: applyCompactSettings,
    compact_bars: applyCompactSettings,
    autosave_interval: restartAutosave,
    ...Object.fromEntries(message_types.map((type) => [`log_limit_${type}`, applyLogSettings])),
};

function refreshAllText() {
    updateAllDisplays();
    refreshMessages();
}

const button_actions = {
    hard_reset: hardReset,
    purge_messages: purgeMessages,
};

//Tooltips that need more than the text at ui.settings.tooltips.<key>
const tooltip_builders = {
    save_name: getSaveNameTooltip,
    ...Object.fromEntries(message_types.map((type) => [`log_limit_${type}`, () => getLogLimitTooltip(type)])),
};

const controls = {}; //setting key -> { element, refresh }. refresh() makes the control show the setting's current value

function getLogLimitTooltip(type) {
    const text_key = type === "rare" ? "log_limit_rare" : "log_limit";
    return { body: tHTML(`ui.settings.tooltips.${text_key}`, { type: t(`ui.log_box.types.${type}.name`) }) };
}

function getSaveNameTooltip() {
    const rows = Object.entries(getSaveNameVariables()).map(([name, value]) => [
        escapeHTML(`\${${name}}`),
        tHTML(`ui.settings.save_name_variables.${name}`),
        escapeHTML(value.length > 20 ? `${value.slice(0, 20)}…` : value),
    ]);
    return {
        body: tHTML("ui.settings.tooltips.save_name"),
        sections: [{
            table: {
                head: ["variable", "meaning", "current_value"].map((column) => tHTML(`ui.settings.save_name_table.${column}`)),
                rows: rows,
            },
        }],
        footer: tHTML("ui.settings.save_name_preview", { name: `${createSaveName()}.json` }),
    };
}

//Changes a setting if the value is allowed. Either way the control ends up showing the value that is actually in use.
async function changeSetting(key, value) {
    if (isValidSetting(key, value) && value !== settings[key]) {
        try {
            if (key === "language") await setLanguage(value);
            else settings.setSetting(key, value);
            setting_effects[key]?.();
            saveSettings();
        } catch (err) {
            console.error(`[settings] Failed to change "${key}":`, err);
            logError(err.message);
        }
    }
    refreshControls(); //all of them, since the language and number type also affect how others look
    refreshTooltip();
}

function refreshControls() {
    Object.values(controls).forEach((control) => control.refresh());
}

function createElement(tag, class_name, i18n_key = null) {
    const element = document.createElement(tag);
    if (class_name) element.className = class_name;
    if (i18n_key) element.dataset.i18n = i18n_key;
    return element;
}

//One function per setting type. id goes on the element the player interacts with, which the setting's name is the accessible name of.
//Controls look values up in the definition instead of reading them from the page, since the page can be edited.
const control_builders = {
    dropdown(key, { options }, id) {
        const element = createElement("select", "setting-dropdown");
        element.id = id;
        options.forEach((option) => element.appendChild(createElement("option", null, `ui.settings.options.${key}.${option}`)));
        element.addEventListener("change", () => changeSetting(key, options[element.selectedIndex]));
        return {
            element: element,
            refresh: () => element.selectedIndex = options.indexOf(settings[key]),
        };
    },

    selection(key, { options }, id) {
        const element = createElement("div", "setting-selection");
        element.id = id;
        element.setAttribute("role", "radiogroup");
        const inputs = options.map((option) => {
            const label = createElement("label", "setting-selection-option");
            const input = createElement("input");
            input.type = "radio";
            input.name = id;
            input.addEventListener("change", () => changeSetting(key, option));
            label.append(input, createElement("span", null, `ui.settings.options.${key}.${option}`));
            element.appendChild(label);
            return input;
        });
        return {
            element: element,
            refresh: () => inputs.forEach((input, index) => input.checked = options[index] === settings[key]),
        };
    },

    toggle(key, definition, id) {
        const element = createElement("button", "setting-toggle");
        element.id = id;
        element.type = "button";
        element.setAttribute("role", "switch");
        element.addEventListener("click", () => changeSetting(key, !settings[key]));
        return {
            element: element,
            refresh: () => element.setAttribute("aria-checked", String(settings[key])),
        };
    },

    slider(key, { min, max, step }, id) {
        const element = createElement("div", "setting-slider");
        const min_label = createElement("span", "setting-slider-limit");
        const max_label = createElement("span", "setting-slider-limit");
        const range = createElement("input", "setting-slider-range");
        range.type = "range";
        range.id = id;
        const text_box = createElement("input", "setting-text setting-slider-value");
        text_box.type = "text";
        text_box.inputMode = "decimal";
        text_box.setAttribute("aria-labelledby", `${id}-name`);

        //A continuous slider would otherwise give values with a dozen decimals. Typed values are not rounded.
        const decimals = Math.min(20, Math.max(0, 3 - Math.floor(Math.log10(max - min))));
        function readRange() {
            const value = Number(range.value);
            return step === undefined ? Math.min(max, Math.max(min, Number(value.toFixed(decimals)))) : value;
        }

        //changed limits would let the slider point at values that aren't allowed
        function areLimitsIntact() {
            return Number(range.min) === min && Number(range.max) === max && range.step === String(step ?? "any");
        }

        range.addEventListener("input", () => {
            if (!areLimitsIntact()) refresh();
            else text_box.value = String(readRange());
        });
        range.addEventListener("change", () => changeSetting(key, areLimitsIntact() ? readRange() : settings[key]));
        text_box.addEventListener("change", () => {
            const text = text_box.value.trim();
            changeSetting(key, text === "" ? NaN : Number(text)); //Number("") would be 0
        });

        function refresh() {
            range.min = min;
            range.max = max;
            range.step = step ?? "any";
            range.value = settings[key];
            text_box.value = String(settings[key]);
            min_label.textContent = formatNumber(min, 6, 6);
            max_label.textContent = formatNumber(max, 6, 6);
        }
        element.append(min_label, range, max_label, text_box);
        return { element: element, refresh: refresh };
    },

    text(key, { max_length, default: default_value }, id) {
        const element = createElement("input", "setting-text");
        element.id = id;
        element.type = "text";
        element.maxLength = max_length;
        element.spellcheck = false;
        element.autocomplete = "off";
        element.addEventListener("change", () => changeSetting(key, element.value.trim() === "" ? default_value : element.value));
        element.addEventListener("keydown", (event) => {
            if (event.key === "Enter") element.blur();
        });
        return {
            element: element,
            refresh: () => {
                if (element.value !== settings[key]) element.value = settings[key];
            },
        };
    },

    button(key, definition, id) {
        const element = createElement("button", "setting-button", `ui.settings.buttons.${key}`);
        element.id = id;
        element.type = "button";
        element.addEventListener("click", () => button_actions[key]());
        return { element: element, refresh: () => { } };
    },
};

function buildSetting(key) {
    const definition = setting_definitions[key];
    const id = `setting-${key.replaceAll("_", "-")}`;
    const row = createElement("div", `setting-row setting-row-${definition.type}`);

    //Not a <label>: hovering or clicking one also hovers or clicks its control, wherever that is in the row
    const name = createElement("span", "setting-name", `ui.settings.names.${key}`);
    name.id = `${id}-name`;
    if (definition.has_tooltip) {
        name.classList.add("has-tooltip");
        setTooltip(name, tooltip_builders[key] ?? (() => ({ body: tHTML(`ui.settings.tooltips.${key}`) })));
    }

    const control = control_builders[definition.type](key, definition, id);
    controls[key] = control;
    row.append(name, control.element);
    //for screen readers. A button keeps its own text as well
    row.querySelector(`#${id}`).setAttribute("aria-labelledby", definition.type === "button" ? `${name.id} ${id}` : name.id);
    return row;
}

function buildSection({ id, settings: setting_keys }) {
    const section = createElement("details", "settings-section");
    section.open = true;
    const grid = createElement("div", "settings-grid");
    grid.append(...setting_keys.map(buildSetting));
    section.append(createElement("summary", "settings-heading", `ui.settings.sections.${id}`), grid);
    return section;
}

//Call after the stored save has been applied and the tooltips are set up
export function initSettingsMenu() {
    const menu = document.getElementById("settings-menu");
    const button = document.getElementById("settings-button");
    document.getElementById("settings-content").append(...setting_sections.map(buildSection));
    applyTranslationsToDOM(menu);
    refreshControls();

    const menu_window = makeFloatingWindow(menu, { min_width: 400, min_height: 120 });

    function closeMenu() {
        if (!menu_window.isOpen()) return;
        if (menu.contains(document.activeElement)) document.activeElement.blur(); //text that is still being typed counts as entered
        menu_window.close();
        hideTooltip(); //its owner is gone, so its mouseout would never fire
    }

    button.addEventListener("click", () => {
        hideTooltip();
        menu_window.isOpen() ? closeMenu() : menu_window.open();
    });
    document.getElementById("settings-close-button").addEventListener("click", closeMenu);

    //pointerdown instead of click, so dragging something in the menu and letting go outside doesn't close it
    document.addEventListener("pointerdown", (event) => {
        const is_inside = [menu, button].some((element) => element.contains(event.target));
        if (!is_inside && !event.target.closest?.(".tooltip")) closeMenu(); //a tooltip held open with Ctrl belongs to the menu
    }, true);
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeMenu();
    });
}
