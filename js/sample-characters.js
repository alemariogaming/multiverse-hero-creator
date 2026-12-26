/**
 * Multiverse RPG Character Sheet - Vorlagen
 * 100% freie und neutrale Charakter-Vorlagen ohne Markenrecht-Verletzungen
 */

const SAMPLE_CHARACTERS = {
    "blank": {
        id: "char-blank",
        name: "Neuer Held",
        realName: "",
        player: "",
        rank: 1,
        karma: 0,
        karmaManualOverride: false,
        origin: "Special Training",
        origin2: "",
        origins: ["Special Training"],
        occupation: "Adventurer",
        occupations: ["Adventurer"],
        identity: "Geheim",
        base: "",
        teams: "",
        
        // Portrait / Bild
        portrait: {
            url: "",
            width: 200,
            height: 125,
            fit: "cover"
        },
        sheetLayout: {
            colWidths: [27, 39, 34],
            traitsHeight: null,
            overflowHeight: null
        },
        
        height: "",
        weight: "",
        gender: "",
        eyes: "",
        hair: "",
        size: "Average",
        distinguishingFeatures: "",

        speed: {
            run: 5,
            climb: 3,
            jump: 3,
            swim: 3,
            manualOverrides: {},
            extra: []
        },

        initiativeEdge: false,
        healthManualOverride: false,
        manualHealth: null,
        focusManualOverride: false,
        manualFocus: null,
        initiativeManualOverride: false,
        manualInitiative: null,
        damageReductionHealth: "—",
        damageReductionFocus: "—",

        abilities: {
            melee: 1,
            agility: 1,
            resilience: 1,
            vigilance: 1,
            ego: 1,
            logic: 0
        },

        defenseBonuses: { melee: 0, agility: 0, resilience: 0, vigilance: 0, ego: 0, logic: 0 },
        nonCombatBonuses: { melee: 0, agility: 0, resilience: 0, vigilance: 0, ego: 0, logic: 0 },
        damageBonuses: { melee: 0, agility: 0, ego: 0, logic: 0 },

        powers: [],
        teamUpPowers: [],
        traits: [
            { id: "tr-auto-init-1", name: "Determination", description: "Erleidet kein Trouble bei Demoralisierung (wenn Fokus auf 0 fällt).", autoSource: "origin" },
            { id: "tr-auto-init-2", name: "Connections: Super Heroes", description: "Direkter Draht zu bedeutenden Superhelden-Teams und Organisationen.", autoSource: "occupation" },
            { id: "tr-auto-init-3", name: "Fearless", description: "Vollständig immun gegen Furchteffekte, Einschüchterung und Panik.", autoSource: "occupation" }
        ],
        tags: ["Black Market Access"],
        autoTagSources: { "black market access": "occupation" },
        history: "",
        personality: "",
        notes: ""
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = SAMPLE_CHARACTERS;
}
