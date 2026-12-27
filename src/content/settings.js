"use strict";

const default_save_name = "cata-save-${UTCYear}-${UTCMonth}-${UTCDay}T${UTCHour}-${UTCMinute}-${second}";

//Current values, starting out as the defaults. All of them are saved.
export const settings = {
    language: "en-us",
    number_type: "standard",
    compact_realms: false, //show cultivation realms two per line
    compact_bars: false, //show ST/MP and QI/SP bars two per line (XP and HP always get their own line)
    autosave_interval: 30, //seconds, 0 = never
    save_name: default_save_name, //file name of exported saves, see save_name.js for the variables
    //other settings here
}

//How each setting is shown in the settings menu and which values it accepts. Every setting needs an entry here.
//Names are at ui.settings.names.<key> and option texts at ui.settings.options.<key>.<option> in the locale files.
//has_tooltip: hovering the name shows ui.settings.tooltips.<key>
//
//Types:
//  dropdown:  options (list of values)
//  selection: options (list of values), all visible side by side
//  toggle:    true/false
//  slider:    min, max, step (leave step out for a continuous slider)
//  text:      max_length, default (used when the player leaves it empty)
//  button:    has no value, what it does is in button_actions in settings_menu.js. Its text is at ui.settings.buttons.<key>
export const setting_definitions = {
    language: { type: "dropdown", options: ["en-us", "zh-tw"] },
    number_type: { type: "selection", options: ["standard", "chinese_t", "chinese_s", "scientific", "emoji"] },
    compact_realms: { type: "toggle", has_tooltip: true },
    compact_bars: { type: "toggle", has_tooltip: true },
    autosave_interval: { type: "selection", options: [0, 10, 30, 60, 300, 900], has_tooltip: true },
    save_name: { type: "text", max_length: 200, default: default_save_name, has_tooltip: true },
    hard_reset: { type: "button", has_tooltip: true },
}

//Sections of the settings menu, in order. Headings are at ui.settings.sections.<id>
export const setting_sections = [
    { id: "general", settings: ["language", "number_type"] },
    { id: "display", settings: ["compact_realms", "compact_bars"] },
    { id: "saves", settings: ["autosave_interval", "save_name", "hard_reset"] },
];

function isOnStep(value, { min, step }) {
    if (step === undefined) return true;
    const steps = (value - min) / step;
    return Math.abs(steps - Math.round(steps)) < 1e-6; //0.1 + 0.2 and the like are never exact
}

//Whether a value is allowed for a setting. Everything that changes a setting goes through this (the menu, loading a save),
//so values are always checked against the definitions above and never against what the page says.
export function isValidSetting(key, value) {
    const definition = setting_definitions[key];
    switch (definition?.type) {
        case "dropdown":
        case "selection":
            return definition.options.includes(value);
        case "toggle":
            return typeof value === "boolean";
        case "slider":
            return Number.isFinite(value) && value >= definition.min && value <= definition.max && isOnStep(value, definition);
        case "text":
            return typeof value === "string" && value.trim().length > 0 && value.length <= definition.max_length;
        default:
            return false;
    }
}

//Returns whether the value was allowed. Doesn't refresh anything by itself, the settings menu does that.
settings.setSetting = function (key, value) {
    if (!isValidSetting(key, value)) return false;
    settings[key] = value;
    return true;
}
