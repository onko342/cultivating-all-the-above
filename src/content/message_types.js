"use strict";

//Message types of the message log, in the order of their filter buttons.
//Texts are at ui.log_box.types.<type> in the locale files: button (abbreviation), name and description.
//Every type automatically gets two settings (see settings.js): log_show_<type> for its button and log_limit_<type> for how many are kept.
//The limits are shown in the settings menu, so a new type also needs its name at ui.settings.names.log_limit_<type>.
export const message_types = [
    "breakthrough", //large progression improvements: new ranks, major cultivation realms, titles
    "progression", //smaller ones: levels, skill levels, minor cultivation stages
    "events", //story (path) moving forward, some unlocks such as locations
    "combat", //attacks and other combat messages
    "loot", //item drops from combat
    "activities", //crafting, gathering etc.
    "rare", //any message marked as rare, whatever its actual type is
    "notice", //meta messages: saves, tips
];

//Errors aren't in the list above because they have no filter button and no setting: they are always shown
export const error_limit = 100;
