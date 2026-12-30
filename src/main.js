"use strict";

import { character } from "./character.js";
import { initTabs, bindDisplay, styledSpan } from "./display.js";
import { applyConditions } from "./conditions.js";
import { initLocalization, applyTranslationsToDOM, t, tHTML } from "./localization.js";
import { initStatsPage } from "./stats_page.js";
import { settings, isValidSetting } from "./content/settings.js";
import { initTooltips, setTooltip } from "./tooltip.js";
import { recalculateEffects } from "./effects.js";
import { loadStoredSave, applySave, initSaves, saveSettings } from "./save.js";
import { initErrorLogging, initMessageLog, logError } from "./message_log.js";
import { initSettingsMenu } from "./settings_menu.js";

const version = "v0.0.7.1";
const changelog_link = document.getElementById("changelog-link");
changelog_link.innerHTML = `&nbsp;${version}&nbsp;`

const name_input = document.getElementById("character-name-input");
name_input.value = character.name;
name_input.addEventListener("change", () => character.name = name_input.value.toString().trim().length > 0 ? name_input.value : "Player");

async function init() {
    initErrorLogging();
    const save = loadStoredSave();
    if (isValidSetting("language", save?.settings.language)) settings.language = save.settings.language; //needed before the locale files load
    applyConditions();

    try {
        await initLocalization();
        applyTranslationsToDOM();
    } catch (err) {
        console.error("[localization] Failed to initialize:", err);
        //falls back to whatever text is already hardcoded in index.html
        logError(err.message);
    }
    initMessageLog(saveSettings);

    //all boxes shown until the game has a way to unlock them
    Object.keys(character.box_unlocks).forEach(box => {
        character.unlockBox(box);
    })

    initTabs();
    initTooltips();
    initStatsPage();
    recalculateEffects(); //on load: applies the effects of the titles the character already owns

    if (save) {
        applySave(save);
        name_input.value = character.name;
    }
    initSaves(version);
    initSettingsMenu();
}

init();