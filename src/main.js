"use strict";

import { character } from "./character.js";
import { initTabs, formatNumber, bindDisplay, updateAllDisplays, styledSpan, applyCompactSettings } from "./display.js";
import { applyConditions } from "./conditions.js";
import { initLocalization, applyTranslationsToDOM, t, tHTML } from "./localization.js";
import { initStatsPage } from "./stats_page.js";
import { leveling } from "./content/leveling.js";
import { settings } from "./content/settings.js";
import { initTooltips, setTooltip } from "./tooltip.js";
import { recalculateEffects, addTitle } from "./effects.js";

const version = "v0.0.6.1";
const changelog_link = document.getElementById("changelog-link");
changelog_link.innerHTML = `&nbsp;${version}&nbsp;`

const name_input = document.getElementById("character-name-input");
name_input.value = character.name;
name_input.addEventListener("change", () => character.name = name_input.value.toString().trim().length > 0 ? name_input.value : "Player");

async function init() {
    applyConditions();

    try {
        await initLocalization();
        applyTranslationsToDOM();
    } catch (err) {
        console.error("[localization] Failed to initialize:", err);
        //falls back to whatever text is already hardcoded in index.html
    }

    //all boxes shown for testing purposes
    Object.keys(character.box_unlocks).forEach(box => {
        character.unlockBox(box);
    })

    initTabs();
    initTooltips();
    initStatsPage();
    recalculateEffects(); //on load: applies the effects of the titles the character already owns

    //testing formatNumber
    settings.setSetting("number_type", "standard");
    console.log(formatNumber(123456));
    console.log(formatNumber(123456.789));
    console.log(formatNumber(12345678));
    settings.setSetting("number_type", "chinese_t");
    console.log(formatNumber(1000.0001e64));
    console.log(formatNumber(1.234e123));
    settings.setSetting("number_type", "emoji");
    console.log(formatNumber(9.99e64));
    settings.setSetting("number_type", "scientific");
    console.log(formatNumber(123456789));
    console.log(formatNumber(234597826347562987345629845, 99, 0))
    console.log(formatNumber(10000000000000));
    settings.setSetting("number_type", "standard");

    //XP test
    leveling.addXP(5000000000);

    //Add placeholder title (remove later)
    addTitle("placeholder");
    ["common_test", "uncommon_test", "rare_test", "epic_test", "legendary_test", "mythic_test", "transcendental_test", "divine_test"].forEach(addTitle);

    //Cultivation flag test (remove later)
    character.setFlag("inner_qi_unlocked", true);
    character.setFlag("body_cultivation_unlocked", true);
    character.setFlag("spirit_unlocked", true);
    character.base_stats.max_health = 123456789012;
    character.base_stats.max_mana = 1234567;
    character.base_stats.max_inner_qi = 80;
    character.stats.total.health = 123456789012;
    character.stats.total.mana = 1234567;
    character.stats.total.inner_qi = 80;
    recalculateEffects();
    settings.setSetting("compact_realms", true);
    settings.setSetting("compact_bars", true);
    applyCompactSettings();
    //character.getRanking = () => 1;
    character.setFlag("mind_stats_unlocked", true);
    updateAllDisplays();
}

init();