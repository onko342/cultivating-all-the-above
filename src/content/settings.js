"use strict";

export const settings = {
    language: "en-us",
    number_type: "standard", //allowed values are in setting_options
    compact_realms: false, //show cultivation realms two per line
    compact_bars: false, //show ST/MP and QI/SP bars two per line (XP and HP always get their own line)
    //other settings here
}

//Allowed values of the settings that have a fixed list of them. Saved values that aren't listed here are ignored on load.
export const setting_options = {
    language: ["en-us", "zh-tw"],
    number_type: ["standard", "chinese_t", "chinese_s", "scientific", "emoji"],
}

settings.setSetting = function (key, value) {
    settings[key] = value;
}