"use strict";

//Upgrades saves made by older versions of the game, one save version at a time, until they reach the latest one.
//The save version is separate from the game version: it only goes up when the layout of the save data changes.
//
//save_upgrades[0] turns a version 1 save into version 2, save_upgrades[1] turns version 2 into version 3, and so on.
//Adding a step to the end is all it takes to create a new save version.
//
//Add a step when saved data is renamed, moved, removed, or changes meaning (e.g. a title gets a new id).
//Brand new flags, unlocks, settings and misc stats don't need one: a save without them keeps the starting value.
//
//Rules:
//  - Never edit, reorder or remove a step once a version containing it has been released. Fix mistakes with a new step.
//  - Steps only work on the plain save data they are given. Don't use game content in them (titles, leveling, ...),
//    since that changes over time and the step has to keep doing the same thing forever.
//
//Example:
//  //1 -> 2: "system_awakened" was renamed to "first_awakened"
//  (save) => {
//      save.character.titles = save.character.titles.map((id) => id === "system_awakened" ? "first_awakened" : id);
//      if (save.character.selected_title === "system_awakened") save.character.selected_title = "first_awakened";
//  },
export const save_upgrades = [
];

export function getLatestSaveVersion(upgrades = save_upgrades) {
    return upgrades.length + 1;
}

//reason: "invalid" (not a usable save) or "newer" (made by a newer version of the game than this one)
export class SaveError extends Error {
    constructor(reason, message) {
        super(message);
        this.reason = reason;
    }
}

function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

//Turns save text from any version into save data of the latest version. Throws a SaveError if that isn't possible.
export function readSaveText(text, upgrades = save_upgrades) {
    let save;
    try {
        save = JSON.parse(text);
    } catch {
        throw new SaveError("invalid", "The save is not valid JSON");
    }
    if (!isObject(save) || !Number.isInteger(save.save_version) || save.save_version < 1) {
        throw new SaveError("invalid", "The save has no valid save version");
    }

    const latest_version = getLatestSaveVersion(upgrades);
    if (save.save_version > latest_version) {
        throw new SaveError("newer", `Save version ${save.save_version} is newer than ${latest_version}, the latest one this game knows`);
    }

    while (save.save_version < latest_version) {
        const from_version = save.save_version;
        try {
            upgrades[from_version - 1](save);
        } catch (err) {
            throw new SaveError("invalid", `Upgrading the save from version ${from_version} failed: ${err.message}`);
        }
        save.save_version = from_version + 1;
    }

    if (!isObject(save.character) || !isObject(save.leveling) || !isObject(save.settings)) {
        throw new SaveError("invalid", "The save is missing whole sections");
    }
    return save;
}