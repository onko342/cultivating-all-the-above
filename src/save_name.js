"use strict";

import { character } from "./character.js";
import { settings } from "./content/settings.js";

//File names of exported saves, made from the save_name setting. ${name} in it is replaced with one of the variables below.

const max_bytes = 200; //most file systems allow 255 for the whole name, including the extension and " (1)" on duplicates
const fallback_name = "cata-save"; //when nothing usable is left

function pad(number) {
    return String(number).padStart(2, "0");
}

//Every variable and its current value. Their descriptions are at ui.settings.save_name_variables.<name> in the locale files.
export function getSaveNameVariables(date = new Date()) {
    return {
        UTCYear: String(date.getUTCFullYear()),
        UTCMonth: pad(date.getUTCMonth() + 1),
        UTCDay: pad(date.getUTCDate()),
        UTCHour: pad(date.getUTCHours()),
        UTCMinute: pad(date.getUTCMinutes()), //separate from the local one, since some time zones are 30 or 45 minutes off UTC
        localYear: String(date.getFullYear()),
        localMonth: pad(date.getMonth() + 1),
        localDay: pad(date.getDate()),
        localHour: pad(date.getHours()),
        localMinute: pad(date.getMinutes()),
        second: pad(date.getUTCSeconds()),
        playerName: character.name,
    };
}

//Removes everything that Windows, macOS or Linux doesn't allow in a file name
function cleanFileName(name) {
    let cleaned = name
        .replace(/[<>:"/\\|?*\p{Cc}\p{Cs}\u200e\u200f\u2028-\u202e\u2066-\u2069]/gu, "") //includes invisible characters that reverse text
        .replace(/\s+/g, " ");

    const encoder = new TextEncoder();
    const characters = [...cleaned]; //whole characters, so an emoji is never cut in half
    while (encoder.encode(characters.join("")).length > max_bytes) characters.pop();

    cleaned = characters.join("").replace(/^[. ]+|[. ]+$/g, "");
    if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(cleaned)) cleaned = `_${cleaned}`; //names reserved by Windows
    return cleaned || fallback_name;
}

//The file name without its extension. Variable names work in any casing, unknown ones stay as they are so typos are easy to see.
export function createSaveName(format = settings.save_name, date = new Date()) {
    const values = new Map(Object.entries(getSaveNameVariables(date)).map(([name, value]) => [name.toLowerCase(), value]));
    return cleanFileName(format.replace(/\$\{(\w+)\}/g, (match, name) => values.get(name.toLowerCase()) ?? match));
}
