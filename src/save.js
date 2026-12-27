"use strict";

import { character } from "./character.js";
import { leveling } from "./content/leveling.js";
import { settings, isValidSetting } from "./content/settings.js";
import { recalculateEffects } from "./effects.js";
import { applyCompactSettings } from "./display.js";
import { t } from "./localization.js";
import { createSaveName } from "./save_name.js";
import { getLatestSaveVersion, readSaveText } from "./save_upgrades.js";

//Saving, loading, exporting and importing. Saves from older versions are upgraded in save_upgrades.js.
//
//Only things the player did or chose are saved. Anything that can be worked out again on load isn't: base stats, bonuses,
//total stats and perks. That way balance changes also reach existing saves.

//Every GitHub Pages site of the same account shares one localStorage, so the keys need the game's name in them
const storage_key = "cultivating_all_the_above_save";
const backup_key = "cultivating_all_the_above_save_backup"; //the save as it was before it was last upgraded or replaced
const message_duration = 4000; //ms

const saved_character_values = ["name", "race", "gender", "height", "selected_title", "current_world"];
const saved_character_groups = ["misc_stats", "box_unlocks", "tab_unlocks", "global_flags"];
const saved_resources = ["health", "stamina", "mana", "inner_qi", "spirit"]; //current amounts

let game_version = "";
let unreadable_save = null; //text of a stored save that couldn't be loaded. Nothing overwrites it without the player's permission
let is_reloading = false; //an imported save is waiting to be loaded, so the current game must not be saved over it
let message_timeout = null;
let autosave_timer = null;

function pick(source, keys) {
    return Object.fromEntries(keys.map((key) => [key, source[key]]));
}

function getSettingKeys() {
    return Object.keys(settings).filter((key) => typeof settings[key] !== "function");
}

function createSave() {
    return {
        save_version: getLatestSaveVersion(),
        game_version: game_version, //only for information, loading doesn't use it
        saved_at: Date.now(),
        character: {
            ...pick(character, saved_character_values),
            titles: character.titles,
            resources: pick(character.stats.total, saved_resources),
            ...pick(character, saved_character_groups),
        },
        leveling: pick(leveling, ["character_level", "current_xp"]),
        settings: pick(settings, getSettingKeys()),
    };
}

//Copies saved values over the current ones. Values that are missing or of the wrong type keep what the game has now.
function restoreValues(target, saved, keys = Object.keys(target)) {
    keys.forEach((key) => {
        const value = saved?.[key];
        if (typeof value !== typeof target[key]) return;
        if (typeof value === "number" && !(Number.isFinite(value) && value >= 0)) return;
        target[key] = value;
    });
}

function restoreSettings(saved) {
    getSettingKeys().forEach((key) => settings.setSetting(key, saved[key])); //ignores missing values and ones that aren't allowed
}

//Puts save data of the latest version into the game
export function applySave(save) {
    restoreValues(character, save.character, saved_character_values);
    saved_character_groups.forEach((group) => restoreValues(character[group], save.character[group]));
    if (Array.isArray(save.character.titles)) {
        //ids without a matching title are kept, they have no effect
        character.titles = [...new Set(save.character.titles.filter((title_id) => typeof title_id === "string"))];
    }

    restoreValues(leveling, save.leveling, ["character_level", "current_xp"]);
    leveling.character_level = Math.floor(leveling.character_level);
    restoreSettings(save.settings);

    recalculateEffects();
    restoreValues(character.stats.total, save.character.resources, saved_resources);
    saved_resources.forEach((resource) => { //maximums may have become lower since the save was made
        character.stats.total[resource] = Math.min(character.stats.total[resource], character.stats.total[`max_${resource}`]);
    });

    leveling.addXP(0); //levels up if the XP requirements have become lower
    applyCompactSettings(); //also updates all displays
}

//Reads the stored save and upgrades it to the latest version. Returns null if there is none or it can't be used.
export function loadStoredSave() {
    let text = null;
    try {
        text = localStorage.getItem(storage_key);
        if (text === null) return null;
        const save = readSaveText(text);
        if (JSON.parse(text).save_version !== save.save_version) localStorage.setItem(backup_key, text);
        return save;
    } catch (err) {
        console.error("[save] Failed to load:", err);
        unreadable_save = { text: text, reason: err.reason ?? "invalid" };
        return null;
    }
}

function showMessage(key, { stay = false } = {}) {
    const element = document.getElementById("save-message");
    element.textContent = t(`ui.save.${key}`);
    clearTimeout(message_timeout);
    if (!stay) message_timeout = setTimeout(() => element.textContent = "", message_duration);
}

//Returns whether it worked
function storeSave() {
    try {
        localStorage.setItem(storage_key, JSON.stringify(createSave()));
        return true;
    } catch (err) {
        console.error("[save] Failed to save:", err);
        showMessage("save_failed", { stay: true });
        return false;
    }
}

function autosave() {
    if (settings.autosave_interval > 0 && !is_reloading && !unreadable_save) storeSave();
}

//Call after changing the autosave frequency
export function restartAutosave() {
    clearInterval(autosave_timer);
    if (settings.autosave_interval > 0) autosave_timer = setInterval(autosave, settings.autosave_interval * 1000);
}

//Puts the current settings into the stored save and leaves the progress in it alone. Without this, turning autosave off
//would be forgotten on the next visit unless the player also saved manually.
export function saveSettings() {
    if (is_reloading || unreadable_save) return;
    try {
        const text = localStorage.getItem(storage_key);
        const save = text === null ? createSave() : readSaveText(text);
        save.settings = pick(settings, getSettingKeys());
        localStorage.setItem(storage_key, JSON.stringify(save));
    } catch (err) {
        console.error("[save] Failed to save the settings:", err);
        showMessage("save_failed", { stay: true });
    }
}

//Deletes everything, including the settings and the backup, after the player has typed the confirmation text
export function hardReset() {
    const confirmation_text = t("ui.save.reset_confirmation_text");
    const answer = prompt(t("ui.save.confirm_reset", { text: confirmation_text }));
    if (answer === null) return;
    if (answer.trim() !== confirmation_text) {
        showMessage("reset_cancelled");
        return;
    }
    is_reloading = true; //or the autosave on leaving the page would bring everything back
    localStorage.removeItem(storage_key);
    localStorage.removeItem(backup_key);
    location.reload();
}

function saveManually() {
    if (unreadable_save) {
        if (!confirm(t("ui.save.confirm_replace_unreadable"))) return;
        try {
            if (unreadable_save.text !== null) localStorage.setItem(backup_key, unreadable_save.text);
        } catch (err) {
            console.error("[save] Failed to back up:", err);
            showMessage("save_failed", { stay: true });
            return;
        }
        unreadable_save = null;
    }
    if (storeSave()) showMessage("saved");
}

function exportSave() {
    //a save that couldn't be loaded is exported as it is, so it can be kept safe or sent in for a fix
    const text = unreadable_save?.text ?? JSON.stringify(createSave());
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    link.download = `${createSaveName()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    showMessage("exported");
}

async function importSave(file) {
    let save;
    try {
        save = readSaveText(await file.text());
    } catch (err) {
        console.error("[save] Failed to import:", err);
        showMessage(err.reason === "newer" ? "import_newer" : "import_invalid");
        return;
    }
    if (!confirm(t("ui.save.confirm_import"))) return;

    try {
        localStorage.setItem(backup_key, unreadable_save?.text ?? JSON.stringify(createSave()));
        localStorage.setItem(storage_key, JSON.stringify(save));
    } catch (err) {
        console.error("[save] Failed to import:", err);
        showMessage("save_failed", { stay: true });
        return;
    }
    //starting over from the stored save is the only way to be sure nothing of the current game is left behind
    is_reloading = true;
    location.reload();
}

//Sets up the save buttons and autosaving. Call after the stored save has been applied, or a new game would overwrite it.
export function initSaves(version) {
    game_version = version;

    const file_input = document.createElement("input");
    file_input.type = "file";
    file_input.accept = ".json,application/json";
    file_input.addEventListener("change", () => {
        const file = file_input.files[0];
        file_input.value = ""; //so picking the same file again still counts as a change
        if (file) importSave(file);
    });

    document.getElementById("save-button").addEventListener("click", saveManually);
    document.getElementById("export-button").addEventListener("click", exportSave);
    document.getElementById("import-button").addEventListener("click", () => file_input.click());

    if (unreadable_save) showMessage(unreadable_save.reason === "newer" ? "load_newer" : "load_invalid", { stay: true });

    restartAutosave();
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") autosave();
    });
    window.addEventListener("pagehide", autosave);
}