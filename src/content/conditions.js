"use strict";

//Named conditions for blocking, fading and hiding content. Refer to them by name from HTML
//(data-block-until, data-fade-until, data-hide-until) or from code with isConditionMet(name).
//A condition is met once EVERY requirement listed in it is met. Available requirement types:
//  flags: ["flag_key"]                      all of these global flags are set
//  tab_unlocks: ["tab_key"]                 all of these tabs are unlocked
//  box_unlocks: ["box_key"]                 all of these boxes are unlocked
//  level: 10                                character level is at least this
//  stats: { strength: 20 }                  every listed total stat is at least its value ("physical_attack.slash" works too)
//  custom: () => boolean                    for complex one-off conditions
//New requirement types are added to condition_checks in src/conditions.js

export const conditions = {};

class Condition {
    constructor({
        condition_id = "default_id", // nothing should use this id
        ...requirements
    }) {
        this.condition_id = condition_id;
        this.requirements = requirements;
    }
}

(function () {
    //boxes (faded in with data-fade-until)
    conditions["box_stats"] = new Condition({
        condition_id: "box_stats",
        box_unlocks: ["stats_box"]
    });
    conditions["box_inventory"] = new Condition({
        condition_id: "box_inventory",
        box_unlocks: ["inventory_box"]
    });
    conditions["box_skills"] = new Condition({
        condition_id: "box_skills",
        box_unlocks: ["skills_box"]
    });
    conditions["box_log"] = new Condition({
        condition_id: "box_log",
        box_unlocks: ["log_box"]
    });
    conditions["box_location_top"] = new Condition({
        condition_id: "box_location_top",
        box_unlocks: ["location_top_box"]
    });
    conditions["box_cultivation"] = new Condition({
        condition_id: "box_cultivation",
        box_unlocks: ["cultivation_box"]
    });
    conditions["box_misc"] = new Condition({
        condition_id: "box_misc",
        box_unlocks: ["misc_box"]
    });

    //tabs (blocked with data-block-until)
    conditions["tab_equipment"] = new Condition({
        condition_id: "tab_equipment",
        tab_unlocks: ["equipment"]
    });
    conditions["tab_stats_detailed"] = new Condition({
        condition_id: "tab_stats_detailed",
        tab_unlocks: ["stats_detailed"]
    });
    conditions["tab_cultivation_world"] = new Condition({
        condition_id: "tab_cultivation_world",
        tab_unlocks: ["cultivation_world"]
    });
    conditions["tab_craft"] = new Condition({
        condition_id: "tab_craft",
        tab_unlocks: ["craft"]
    });
    conditions["tab_combat"] = new Condition({
        condition_id: "tab_combat",
        tab_unlocks: ["combat"]
    });
    conditions["tab_gather"] = new Condition({
        condition_id: "tab_gather",
        tab_unlocks: ["gather"]
    });
    conditions["tab_train"] = new Condition({
        condition_id: "tab_train",
        tab_unlocks: ["train"]
    });
    conditions["tab_cultivate"] = new Condition({
        condition_id: "tab_cultivate",
        tab_unlocks: ["cultivate"]
    });
    conditions["tab_body_cultivation"] = new Condition({
        condition_id: "tab_body_cultivation",
        tab_unlocks: ["body_cultivation"]
    });
    conditions["tab_soul_cultivation"] = new Condition({
        condition_id: "tab_soul_cultivation",
        tab_unlocks: ["soul_cultivation"]
    });
    conditions["tab_bloodline"] = new Condition({
        condition_id: "tab_bloodline",
        tab_unlocks: ["bloodline"]
    });
    conditions["tab_stellar_cultivation"] = new Condition({
        condition_id: "tab_stellar_cultivation",
        tab_unlocks: ["stellar_cultivation"]
    });
    conditions["tab_techniques"] = new Condition({
        condition_id: "tab_techniques",
        tab_unlocks: ["techniques"]
    });
    conditions["tab_arts"] = new Condition({
        condition_id: "tab_arts",
        tab_unlocks: ["arts"]
    });
    conditions["tab_bestiary"] = new Condition({
        condition_id: "tab_bestiary",
        tab_unlocks: ["bestiary"]
    });

    //stats page (hidden with data-hide-until)
    conditions["inner_qi"] = new Condition({
        condition_id: "inner_qi",
        flags: ["inner_qi_unlocked"]
    });
    conditions["body_cultivation"] = new Condition({
        condition_id: "body_cultivation",
        flags: ["body_cultivation_unlocked"]
    });
    conditions["spirit"] = new Condition({
        condition_id: "spirit",
        flags: ["spirit_unlocked"]
    });
    conditions["mind_stats"] = new Condition({
        condition_id: "mind_stats",
        flags: ["mind_stats_unlocked"]
    });

    //examples of combined requirements:
    //conditions["example"] = new Condition({ condition_id: "example", flags: ["inner_qi_unlocked"], level: 10, stats: { strength: 20 } });
})();