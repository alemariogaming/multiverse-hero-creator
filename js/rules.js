/**
 * Marvel Multiverse Role-Playing Game (MMRPG) - Offizielles Regelwerk & Berechnungen
 * Basierend auf dem offiziellen Marvel Multiverse RPG Core Rulebook
 */

const MMRPG_RULES = {
    RANKS: [1, 2, 3, 4, 5, 6],
    
    RANK_INFO: {
        1: { name: "Rank 1: Rookie / Street-Level", maxAbility: 4, abilityPoints: 5, maxPowers: 4, karma: 1, maxTraits: 1 },
        2: { name: "Rank 2: Local Hero / Enhanced", maxAbility: 5, abilityPoints: 10, maxPowers: 8, karma: 2, maxTraits: 2 },
        3: { name: "Rank 3: Champion / Super Hero", maxAbility: 6, abilityPoints: 15, maxPowers: 12, karma: 3, maxTraits: 3 },
        4: { name: "Rank 4: Legend / Master", maxAbility: 7, abilityPoints: 20, maxPowers: 16, karma: 4, maxTraits: 4 },
        5: { name: "Rank 5: Mythic / Cosmic Force", maxAbility: 8, abilityPoints: 25, maxPowers: 20, karma: 5, maxTraits: 5 },
        6: { name: "Rank 6: Cosmic Entity", maxAbility: 9, abilityPoints: 30, maxPowers: 24, karma: 6, maxTraits: 6 }
    },

    ABILITIES: [
        { key: "melee", letter: "M", name: "Melee", labelDe: "Nahkampf & Kraft" },
        { key: "agility", letter: "A", name: "Agility", labelDe: "Fernkampf & Reflexe" },
        { key: "resilience", letter: "R", name: "Resilience", labelDe: "Zähigkeit & Leben" },
        { key: "vigilance", letter: "V", name: "Vigilance", labelDe: "Wahrnehmung & Fokus" },
        { key: "ego", letter: "E", name: "Ego", labelDe: "Charisma & Willenskraft" },
        { key: "logic", letter: "L", name: "Logic", labelDe: "Wissen & Taktik" }
    ],

    ORIGINS: [
        "Alien",
        "High-Tech",
        "Inhuman",
        "Magic",
        "Magic: Chaos Magic",
        "Mutant",
        "Special Training",
        "Weird Science",
        "Cybernetic",
        "Mythic",
        "Other"
    ],

    OCCUPATIONS: [
        "Adventurer",
        "Assassin",
        "Criminal",
        "Engineer",
        "Journalist",
        "Law Enforcement",
        "Leader",
        "Military",
        "Outsider",
        "Scientist",
        "Spy",
        "Student",
        "Tycoon",
        "Other"
    ],

    SIZES: [
        "Average",
        "Small",
        "Big",
        "Little",
        "Tiny",
        "Miniature",
        "Microscopic",
        "Huge",
        "Gigantic",
        "Titanic",
        "Gargantuan"
    ],

    POWER_SETS: [
        "Basic",
        "Spider-Powers",
        "Martial Arts",
        "Melee Weapons",
        "Ranged Weapons",
        "Shield Bashing",
        "Super-Strength",
        "Super-Speed",
        "Elemental Control",
        "Energy Control",
        "Healing",
        "Illusion",
        "Luck",
        "Magic",
        "Magic (Chaos)",
        "Magic (Demonic)",
        "Magic (Sorcery)",
        "Omniversal Travel",
        "Phasing",
        "Plasticity",
        "Power Control",
        "Resize",
        "Sixth Sense",
        "Tactics",
        "Telekinesis",
        "Telepathy",
        "Teleportation",
        "Translation",
        "Weather Control"
    ],

    ACTION_TYPES: [
        "Standard Action",
        "Reaction",
        "Movement",
        "Free Action",
        "Standard or Reaction",
        "Standard or Movement",
        "Standard, Movement, or Reaction"
    ],

    SIZE_MODIFIERS: {
        "Average":     { defenseMod: 0,  runMod: 0,  speedMult: 1 },
        "Small":       { defenseMod: 1,  runMod: -1, speedMult: 1 },
        "Big":         { defenseMod: -1, runMod: 1,  speedMult: 1 },
        "Little":      { defenseMod: 2,  runMod: 0,  speedMult: 0.75 },
        "Tiny":        { defenseMod: 3,  runMod: 0,  speedMult: 0.5 },
        "Miniature":   { defenseMod: 4,  runMod: 0,  speedMult: 0.25 },
        "Microscopic": { defenseMod: 5,  runMod: 0,  speedMult: 0.25 },
        "Huge":        { defenseMod: -2, runMod: 0,  speedMult: 5 },
        "Gigantic":    { defenseMod: -3, runMod: 0,  speedMult: 20 },
        "Titanic":     { defenseMod: -4, runMod: 0,  speedMult: 100 },
        "Gargantuan":  { defenseMod: -5, runMod: 0,  speedMult: 500 }
    },

    ORIGIN_GRANTS: {
        "Alien":              { traits: [], tags: ["Alien"] },
        "High-Tech":          { traits: ["Tech Reliance"], tags: ["High-Tech"] },
        "Inhuman":            { traits: [], tags: ["Inhuman"] },
        "Magic":              { traits: [], tags: ["Supernatural"] },
        "Magic: Chaos Magic": { traits: [], tags: ["Chaotic", "Supernatural"] },
        "Mutant":             { traits: [], tags: ["Mutant / X-Gene"] },
        "Special Training":   { traits: ["Determination"], tags: [] },
        "Weird Science":      { traits: ["Weird"], tags: [] },
        "Cybernetic":         { traits: ["Tech Reliance"], tags: ["Cybernetic"] },
        "Mythic":             { traits: [], tags: ["Supernatural"] },
        "Other":              { traits: [], tags: [] }
    },

    OCCUPATION_GRANTS: {
        "Adventurer":      { traits: ["Connections: Super Heroes", "Fearless"], tags: ["Black Market Access"] },
        "Assassin":        { traits: ["Connections: Criminal", "Signature Weapon"], tags: ["Black Market Access"] },
        "Criminal":        { traits: ["Connections: Criminal"], tags: ["Black Market Access", "Streetwise"] },
        "Engineer":        { traits: ["Gearhead", "Inventor"], tags: ["Lab Access"] },
        "Journalist":      { traits: ["Audience", "Connections: Sources", "Pundit"], tags: [] },
        "Law Enforcement": { traits: ["Connections: Police", "Interrogation", "Investigation"], tags: ["Heroic"] },
        "Leader":          { traits: ["Dealmaker", "Trustworthy"], tags: ["Code of Honor"] },
        "Military":        { traits: ["Battle Ready", "Connections: Military", "Situational Awareness"], tags: [] },
        "Outsider":        { traits: ["Fresh Eyes", "Unassuming"], tags: ["Non-Human"] },
        "Scientist":       { traits: ["Inventor", "Scientific Expertise"], tags: ["Lab Access"] },
        "Spy":             { traits: ["Connections: Sources", "Leverage", "Sneaky"], tags: ["Black Market Access", "Secret Identity"] },
        "Student":         { traits: ["Quick Learner"], tags: ["Mentor", "Obligation: School", "Young"] },
        "Tycoon":          { traits: ["Connections: High Society", "Famous"], tags: ["Filthy Rich"] },
        "Other":           { traits: [], tags: [] }
    },

    _normalizeOriginKey(val) {
        if (!val) return '';
        const cleaned = String(val).split('(')[0].trim().toLowerCase();
        const aliases = {
            'magisch': 'Magic',
            'magic': 'Magic',
            'magic: chaos magic': 'Magic: Chaos Magic',
            'magie: chaosmagie': 'Magic: Chaos Magic',
            'chaos magic': 'Magic: Chaos Magic',
            'spezielles training': 'Special Training',
            'special training': 'Special Training',
            'außerirdisch': 'Alien',
            'extraterrestre': 'Alien',
            'alien': 'Alien',
            'hochtechnologie': 'High-Tech',
            'high-tech': 'High-Tech',
            'inhuman': 'Inhuman',
            'inhumano': 'Inhuman',
            'mutant': 'Mutant',
            'unerforschte wissenschaft': 'Weird Science',
            'weird science': 'Weird Science',
            'kybernetisch': 'Cybernetic',
            'cybernetic': 'Cybernetic',
            'mythisch': 'Mythic',
            'mythic': 'Mythic'
        };
        if (aliases[cleaned]) return aliases[cleaned];
        return this.ORIGINS.find(o => o.toLowerCase() === cleaned) || '';
    },

    _normalizeOccupationKey(val) {
        if (!val) return '';
        const cleaned = String(val).split('(')[0].trim().toLowerCase();
        const aliases = {
            'abenteurer': 'Adventurer',
            'adventurer': 'Adventurer',
            'attentäter': 'Assassin',
            'assassin': 'Assassin',
            'krimineller': 'Criminal',
            'criminal': 'Criminal',
            'ingenieur': 'Engineer',
            'engineer': 'Engineer',
            'journalist': 'Journalist',
            'polizei / sicherheit': 'Law Enforcement',
            'law enforcement': 'Law Enforcement',
            'anführer': 'Leader',
            'leader': 'Leader',
            'militär': 'Military',
            'military': 'Military',
            'außenseiter': 'Outsider',
            'outsider': 'Outsider',
            'wissenschaftler': 'Scientist',
            'scientist': 'Scientist',
            'spion / geheimagent': 'Spy',
            'spy': 'Spy',
            'schüler / student': 'Student',
            'student': 'Student',
            'unternehmer': 'Tycoon',
            'tycoon': 'Tycoon'
        };
        if (aliases[cleaned]) return aliases[cleaned];
        return this.OCCUPATIONS.find(o => o.toLowerCase() === cleaned) || '';
    },

    getOriginGrants(originsInput) {
        const list = Array.isArray(originsInput) ? originsInput : [originsInput];
        const traits = new Set();
        const tags = new Set();
        list.forEach(raw => {
            const key = this._normalizeOriginKey(raw);
            const grant = key ? this.ORIGIN_GRANTS[key] : null;
            if (grant) {
                (grant.traits || []).forEach(t => traits.add(t));
                (grant.tags || []).forEach(tg => tags.add(tg));
            }
        });
        return { traits: [...traits], tags: [...tags] };
    },

    getOccupationGrants(occupationInput) {
        const list = Array.isArray(occupationInput) ? occupationInput : [occupationInput];
        const traits = new Set();
        const tags = new Set();
        list.forEach(raw => {
            const key = this._normalizeOccupationKey(raw);
            const grant = key ? this.OCCUPATION_GRANTS[key] : null;
            if (grant) {
                (grant.traits || []).forEach(t => traits.add(t));
                (grant.tags || []).forEach(tg => tags.add(tg));
            }
        });
        return { traits: [...traits], tags: [...tags] };
    },

    _countNamedTraits(traits, targetName) {
        if (!Array.isArray(traits)) return 0;
        const target = targetName.trim().toLowerCase();
        return traits.filter(t => ((t && t.name ? String(t.name) : '').trim().toLowerCase() === target)).length;
    },

    _getHighestPowerTier(powers, baseName) {
        if (!Array.isArray(powers)) return 0;
        const target = baseName.toLowerCase();
        const regex = new RegExp(`^${target.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}(?:\\s+(\\d+))?$`, 'i');
        let best = 0;
        powers.forEach(p => {
            const n = (p && p.name ? String(p.name) : '').trim();
            const m = n.match(regex);
            if (m) {
                const tier = m[1] ? parseInt(m[1], 10) : 1;
                if (tier > best) best = tier;
            }
        });
        return best;
    },

    _hasNamedPower(powers, exactName) {
        if (!Array.isArray(powers)) return false;
        const target = exactName.toLowerCase();
        return powers.some(p => p && p.name && String(p.name).trim().toLowerCase() === target);
    },

    _hasNamedTrait(traits, exactName) {
        if (!Array.isArray(traits)) return false;
        const target = exactName.toLowerCase();
        return traits.some(t => t && t.name && String(t.name).trim().toLowerCase() === target);
    },

    hasTag(char, tagName) {
        if (!char || !Array.isArray(char.tags)) return false;
        const target = String(tagName || '').trim().toLowerCase();
        return char.tags.some(t => String(t || '').trim().toLowerCase() === target);
    },

    getDefaultKarma(char) {
        const rank = parseInt(char ? char.rank : 1, 10) || 1;
        return this.hasTag(char, 'Heroic') ? rank : 0;
    },

    _getDistinctThematicSetCount(powers) {
        if (!Array.isArray(powers) || powers.length === 0) return 0;
        const sets = new Set();
        powers.forEach(p => {
            if (!p) return;
            const raw = p.set ? String(p.set).trim() : 'Basic';
            let base = raw.split('(')[0].trim().toLowerCase();
            if (!base || base === 'basic' || base === 'none' || base === 'allgemeine kräfte') return;
            if (base === 'shield bearer') base = 'shield bashing';
            sets.add(base);
        });
        return sets.size;
    },

    /**
     * Berechnet alle abgeleiteten Werte für den Charakter
     */
    calculateDerivedStats(char, options = {}) {
        const rank = parseInt(char.rank, 10) || 1;
        const powers = Array.isArray(char.powers) ? char.powers : [];
        const traits = Array.isArray(char.traits) ? char.traits : [];

        // Kompatibilität mit might -> melee
        const abilities = char.abilities || {};
        const melee = parseInt(abilities.melee !== undefined ? abilities.melee : abilities.might, 10) || 0;
        const agility = parseInt(abilities.agility, 10) || 0;
        const resilience = parseInt(abilities.resilience, 10) || 0;
        const vigilance = parseInt(abilities.vigilance, 10) || 0;
        const ego = parseInt(abilities.ego, 10) || 0;
        const logic = parseInt(abilities.logic, 10) || 0;

        const scores = { melee, agility, resilience, vigilance, ego, logic };

        // Size & Size/Trait-Modifikatoren (z. B. Big: -1 Def / +1 Run; Small: +1 Def / -1 Run)
        const rawSize = (char.size || 'Average').split('(')[0].trim();
        const sizeKey = Object.keys(this.SIZE_MODIFIERS).find(k => k.toLowerCase() === rawSize.toLowerCase()) || 'Average';
        const sizeInfo = this.SIZE_MODIFIERS[sizeKey] || this.SIZE_MODIFIERS.Average;
        let sizeDefMod = sizeInfo.defenseMod;
        let sizeRunMod = sizeInfo.runMod;
        if (sizeKey === 'Average' && this._hasNamedTrait(traits, 'Big')) {
            sizeDefMod = -1;
            sizeRunMod = 1;
        } else if (sizeKey === 'Average' && this._hasNamedTrait(traits, 'Small')) {
            sizeDefMod = 1;
            sizeRunMod = -1;
        }

        // Automatische Power-Boni (nur höchste Stufe zählt je Power-Reihe)
        const mightyTier = this._getHighestPowerTier(powers, 'Mighty');
        const accuracyTier = this._getHighestPowerTier(powers, 'Accuracy');
        const disciplineTier = this._getHighestPowerTier(powers, 'Discipline');
        const brillianceTier = this._getHighestPowerTier(powers, 'Brilliance');
        const sturdyTier = this._getHighestPowerTier(powers, 'Sturdy');
        const uncannyTier = this._getHighestPowerTier(powers, 'Uncanny');
        const flexBonesTier = this._getHighestPowerTier(powers, 'Flexible Bones');
        const hasReinforcedSkeleton = this._hasNamedPower(powers, 'Reinforced Skeleton');
        const hasSpiderSense = this._hasNamedPower(powers, 'Spider-Sense');

        // Boni für Defenses (manuell + automatisch aus Powers/Größe)
        const defenseBonuses = char.defenseBonuses || {};
        const autoDefenseBonuses = {
            melee: sizeDefMod,
            agility: sizeDefMod + (hasSpiderSense ? 2 : 0),
            resilience: 0,
            vigilance: 0,
            ego: 0,
            logic: 0
        };
        const defenses = {
            melee: 10 + melee + (parseInt(defenseBonuses.melee, 10) || 0) + autoDefenseBonuses.melee,
            agility: 10 + agility + (parseInt(defenseBonuses.agility, 10) || 0) + autoDefenseBonuses.agility,
            resilience: 10 + resilience + (parseInt(defenseBonuses.resilience, 10) || 0) + autoDefenseBonuses.resilience,
            vigilance: 10 + vigilance + (parseInt(defenseBonuses.vigilance, 10) || 0) + autoDefenseBonuses.vigilance,
            ego: 10 + ego + (parseInt(defenseBonuses.ego, 10) || 0) + autoDefenseBonuses.ego,
            logic: 10 + logic + (parseInt(defenseBonuses.logic, 10) || 0) + autoDefenseBonuses.logic
        };

        // Boni für Non-Combat Checks (manuell + automatisch durch Mighty/Accuracy/Discipline/Brilliance)
        const nonCombatBonuses = char.nonCombatBonuses || {};
        const autoNonCombatBonuses = {
            melee: mightyTier,
            agility: accuracyTier,
            resilience: 0,
            vigilance: 0,
            ego: disciplineTier,
            logic: brillianceTier
        };
        const nonCombatChecks = {
            melee: melee + (parseInt(nonCombatBonuses.melee, 10) || 0) + autoNonCombatBonuses.melee,
            agility: agility + (parseInt(nonCombatBonuses.agility, 10) || 0) + autoNonCombatBonuses.agility,
            resilience: resilience + (parseInt(nonCombatBonuses.resilience, 10) || 0) + autoNonCombatBonuses.resilience,
            vigilance: vigilance + (parseInt(nonCombatBonuses.vigilance, 10) || 0) + autoNonCombatBonuses.vigilance,
            ego: ego + (parseInt(nonCombatBonuses.ego, 10) || 0) + autoNonCombatBonuses.ego,
            logic: logic + (parseInt(nonCombatBonuses.logic, 10) || 0) + autoNonCombatBonuses.logic
        };

        // Gesundheit & Fokus (Resilience * 30 / Vigilance * 30, offizielles Minimum je 10 bei Score <= 0)
        // Trait "Battle Ready" gewährt +30 Focus (bei Mehrfachauswahl stapelbar)
        const battleReadyCount = this._countNamedTraits(traits, 'Battle Ready');
        const autoFocusBonus = battleReadyCount * 30;
        const autoHealth = Math.max(10, resilience * 30);
        const autoFocus = Math.max(10, vigilance * 30) + autoFocusBonus;

        const allowVitalOverrides = !options.ignoreVitalOverrides;
        const isHealthOverridden = allowVitalOverrides && Boolean(char.healthManualOverride)
            && char.manualHealth !== undefined && char.manualHealth !== null && char.manualHealth !== '';
        const isFocusOverridden = allowVitalOverrides && Boolean(char.focusManualOverride)
            && char.manualFocus !== undefined && char.manualFocus !== null && char.manualFocus !== '';

        const maxHealth = isHealthOverridden ? Math.max(0, parseInt(char.manualHealth, 10) || 0) : autoHealth;
        const maxFocus = isFocusOverridden ? Math.max(0, parseInt(char.manualFocus, 10) || 0) : autoFocus;

        // Offizielle Karma-Regel: Standard = Rank nur mit Tag "Heroic", sonst 0 (falls nicht manuell überschrieben)
        const defaultKarma = this.getDefaultKarma(char);
        const isKarmaOverridden = Boolean(char.karmaManualOverride);
        const effectiveKarma = (isKarmaOverridden && char.karma !== undefined && char.karma !== null && char.karma !== '')
            ? Math.max(0, parseInt(char.karma, 10) || 0)
            : defaultKarma;

        // Schadensmultiplikatoren (Basis = Rank + Power-Bonus + manueller Bonus)
        const damageBonuses = char.damageBonuses || {};
        const autoDamageBonuses = {
            melee: mightyTier,
            agility: accuracyTier,
            ego: disciplineTier,
            logic: brillianceTier
        };
        const damageMultipliers = {
            melee: rank + autoDamageBonuses.melee + (parseInt(damageBonuses.melee, 10) || 0),
            agility: rank + autoDamageBonuses.agility + (parseInt(damageBonuses.agility, 10) || 0),
            ego: rank + autoDamageBonuses.ego + (parseInt(damageBonuses.ego, 10) || 0),
            logic: rank + autoDamageBonuses.logic + (parseInt(damageBonuses.logic, 10) || 0)
        };

        // Automatische Health & Focus Damage Reduction (höchste Stufe zählt)
        const autoDrHealth = Math.max(sturdyTier, hasReinforcedSkeleton ? 1 : 0, flexBonesTier);
        const autoDrFocus = uncannyTier;

        // Offizielle MMRPG-616 Fortbewegung & Power-Speeds
        // Base Run = 5 + floor(max(0, Agility) / 5) + Size-Mod (+ ggf. extremer Size-Multiplikator)
        const rawBaseRun = Math.max(1, 5 + Math.floor(Math.max(0, agility) / 5) + sizeRunMod);
        const baseRunSpeed = sizeInfo.speedMult !== 1
            ? Math.max(1, Math.floor(rawBaseRun * sizeInfo.speedMult))
            : rawBaseRun;
        const baseSubSpeed = Math.ceil(baseRunSpeed / 2);

        const hasSpeedRun = this._hasNamedPower(powers, 'Speed Run 1') || this._hasNamedPower(powers, 'Speed Run 2');
        const hasSpeedSwim = this._hasNamedPower(powers, 'Speed Swim');
        const hasWallcrawling = this._hasNamedPower(powers, 'Wallcrawling');
        const jumpTier = this._getHighestPowerTier(powers, 'Jump');
        const hasFlight = this._hasNamedPower(powers, 'Flight 1') || this._hasNamedPower(powers, 'Flight 2');
        const hasLevitation = this._hasNamedPower(powers, 'Levitation');
        const hasWebgliding = this._hasNamedPower(powers, 'Webgliding');
        const hasWebslinging = this._hasNamedPower(powers, 'Webslinging');

        const autoRunSpeed = hasSpeedRun ? Math.max(baseRunSpeed, baseRunSpeed * rank) : baseRunSpeed;

        const speedObj = (char.speed && typeof char.speed === 'object') ? char.speed : {};
        const overrides = speedObj.manualOverrides || {};
        const parseOptNum = (val) => {
            if (val === undefined || val === null || val === '') return null;
            const n = parseInt(val, 10);
            return isNaN(n) ? null : Math.max(0, n);
        };

        const runOverride = overrides.run ? parseOptNum(speedObj.run) : null;
        const runSpeed = runOverride !== null ? runOverride : autoRunSpeed;

        // Abhängige Power-Speeds nutzen bei manuellem Run ggf. den aktuellen Run-Wert für Wallcrawling/Jump 1/Levitation
        const autoClimbSpeed = hasWallcrawling ? Math.max(baseSubSpeed, runSpeed) : baseSubSpeed;
        let autoJumpSpeed = baseSubSpeed;
        if (jumpTier >= 2) {
            autoJumpSpeed = Math.max(autoJumpSpeed, baseRunSpeed * rank);
        } else if (jumpTier === 1) {
            autoJumpSpeed = Math.max(autoJumpSpeed, runSpeed);
        }
        const autoSwimSpeed = hasSpeedSwim ? Math.max(baseSubSpeed, baseSubSpeed * rank) : baseSubSpeed;

        const climbOverride = overrides.climb ? parseOptNum(speedObj.climb) : null;
        const jumpOverride = overrides.jump ? parseOptNum(speedObj.jump) : null;
        const swimOverride = overrides.swim ? parseOptNum(speedObj.swim) : null;

        const climbSpeed = climbOverride !== null ? climbOverride : autoClimbSpeed;
        const jumpSpeed = jumpOverride !== null ? jumpOverride : autoJumpSpeed;
        const swimSpeed = swimOverride !== null ? swimOverride : autoSwimSpeed;

        const autoExtraSpeeds = [];
        if (hasFlight || hasLevitation) {
            const flightVal = Math.max(
                hasFlight ? baseRunSpeed * rank : 0,
                hasLevitation ? runSpeed : 0
            );
            autoExtraSpeeds.push({
                id: 'auto-spd-flight',
                name: hasFlight ? 'Flight' : 'Levitation',
                value: flightVal,
                isAuto: true
            });
        }
        if (hasWebgliding) {
            autoExtraSpeeds.push({
                id: 'auto-spd-glide',
                name: 'Glide',
                value: 2 * baseRunSpeed,
                isAuto: true
            });
        }
        if (hasWebslinging) {
            autoExtraSpeeds.push({
                id: 'auto-spd-swingline',
                name: 'Swingline',
                value: 3 * baseRunSpeed,
                isAuto: true
            });
        }

        const extraSpeeds = Array.isArray(speedObj.extra) ? speedObj.extra : [];

        // Initiative Modifikator (+Vigilance, automatisch mit Edge bei Spider-Sense oder Fast Reflexes)
        const hasFastReflexes = this._hasNamedTrait(traits, 'Fast Reflexes') || this._hasNamedPower(powers, 'Fast Reflexes');
        const autoInitiativeEdge = hasSpiderSense || hasFastReflexes;
        const initiativeEdge = Boolean(char.initiativeEdge) || autoInitiativeEdge;
        const autoInitiativeBase = vigilance;
        const isInitiativeOverridden = allowVitalOverrides && Boolean(char.initiativeManualOverride)
            && char.manualInitiative !== undefined && char.manualInitiative !== null && char.manualInitiative !== '';
        const initiativeBase = isInitiativeOverridden ? (parseInt(char.manualInitiative, 10) || 0) : autoInitiativeBase;
        const initiativeText = (initiativeBase >= 0 ? `+${initiativeBase}` : `${initiativeBase}`) + (initiativeEdge ? 'E' : '');

        // Schadensreduktion (Manueller Wert überschreibt, sofern nicht leer/'—'; sonst Auto-DR)
        const rawDrH = char.damageReductionHealth !== undefined ? String(char.damageReductionHealth).trim() : '';
        const rawDrF = char.damageReductionFocus !== undefined ? String(char.damageReductionFocus).trim() : '';
        const drHealth = (rawDrH && rawDrH !== '—') ? rawDrH : (autoDrHealth > 0 ? String(autoDrHealth) : '—');
        const drFocus = (rawDrF && rawDrF !== '—') ? rawDrF : (autoDrFocus > 0 ? String(autoDrFocus) : '—');

        // Richtwerte nach Rang
        const rankLimits = this.RANK_INFO[rank] || this.RANK_INFO[1];

        return {
            rank,
            karma: effectiveKarma,
            defaultKarma,
            isKarmaOverridden,
            scores,
            sizeKey,
            defenses,
            defenseBonuses,
            autoDefenseBonuses,
            nonCombatChecks,
            nonCombatBonuses,
            autoNonCombatBonuses,
            maxHealth,
            autoHealth,
            isHealthOverridden,
            maxFocus,
            autoFocus,
            autoFocusBonus,
            battleReadyCount,
            isFocusOverridden,
            damageMultipliers,
            damageBonuses,
            autoDamageBonuses,
            speeds: {
                baseRun: baseRunSpeed,
                baseSub: baseSubSpeed,
                autoRun: autoRunSpeed,
                autoClimb: autoClimbSpeed,
                autoJump: autoJumpSpeed,
                autoSwim: autoSwimSpeed,
                run: runSpeed,
                climb: climbSpeed,
                jump: jumpSpeed,
                swim: swimSpeed,
                isOverridden: {
                    run: runOverride !== null,
                    climb: climbOverride !== null,
                    jump: jumpOverride !== null,
                    swim: swimOverride !== null
                },
                autoExtra: autoExtraSpeeds,
                extra: extraSpeeds
            },
            initiative: {
                base: initiativeBase,
                autoBase: autoInitiativeBase,
                isOverridden: isInitiativeOverridden,
                hasEdge: initiativeEdge,
                autoEdge: autoInitiativeEdge,
                autoEdgeSource: hasSpiderSense ? 'Spider-Sense' : (hasFastReflexes ? 'Fast Reflexes' : ''),
                text: initiativeText
            },
            damageReduction: {
                health: drHealth,
                focus: drFocus,
                autoHealth: autoDrHealth,
                autoFocus: autoDrFocus
            },
            rankLimits
        };
    },

    /**
     * Berechnet die dynamischen Limits und Tausch-Budgets für Ability Points, Kräfte und Traits
     * gemäß Core Rulebook:
     * - Basis-Kräfte: 4 * Rank + Thematic Power Set Bonus (Rank - genutzte Sets ohne Basic)
     * - Basis-Traits: 1 * Rank (Origin- & Occupation-Traits sind zusätzlich/gratis!)
     * - Basis-Ability-Points: 5 * Rank (Cap: Rank + 3, Min: -3)
     * - Ungenutzte Kräfte können 1:1 in Ability Points oder Traits umgewandelt werden.
     */
    calculateRuleLimits(char) {
        const rank = parseInt(char ? char.rank : 1, 10) || 1;
        const rankInfo = this.RANK_INFO[rank] || this.RANK_INFO[1];

        const powers = (char && Array.isArray(char.powers)) ? char.powers.filter(Boolean) : [];
        const traits = (char && Array.isArray(char.traits)) ? char.traits.filter(Boolean) : [];

        const baseRankPowers = rankInfo.maxPowers; // 4 * Rank
        const distinctThematicSets = this._getDistinctThematicSetCount(powers);
        const thematicBonus = powers.length > 0 ? Math.max(0, rank - distinctThematicSets) : 0;
        const basePowers = baseRankPowers + thematicBonus;

        const baseTraits = rankInfo.maxTraits; // 1 * Rank (Gratis-Traits von Origin/Occupation zählen extra)
        const baseAbilityPoints = rankInfo.abilityPoints; // 5 * Rank
        const maxAbility = rankInfo.maxAbility; // Rank + 3

        const actualPowers = powers.length;
        const freeTraits = traits.filter(t => t.autoSource === 'origin' || t.autoSource === 'occupation').length;
        const actualTraits = traits.length;
        const actualBudgetTraits = Math.max(0, actualTraits - freeTraits);

        const abilities = (char && char.abilities) ? char.abilities : {};
        const spentAbilityPoints = ['melee', 'agility', 'resilience', 'vigilance', 'ego', 'logic']
            .reduce((sum, k) => sum + (parseInt(abilities[k], 10) || 0), 0);

        // Ungenutzte Kräfte aus dem Grundkontingent (inkl. Thematic Power Set Bonus)
        const unusedPowers = Math.max(0, basePowers - actualPowers);

        // Über das Grundkontingent (1 pro Rang) hinaus genutzte (nicht-kostenlose) Traits
        const extraTraitsUsed = Math.max(0, actualBudgetTraits - baseTraits);

        // Über das Grundbudget (5 pro Rang) hinaus vergebene Ability Points
        const extraAbilityPointsUsed = Math.max(0, spentAbilityPoints - baseAbilityPoints);

        // Gesamtanzahl der in Traits und Ability Points getauschten Kräfte
        const totalTradedPowers = extraTraitsUsed + extraAbilityPointsUsed;

        // Dynamische Limits
        const allowedPowers = Math.max(0, basePowers - totalTradedPowers);
        const allowedTraits = baseTraits + Math.max(0, unusedPowers - extraAbilityPointsUsed);
        const allowedAbilityPoints = baseAbilityPoints + Math.max(0, unusedPowers - extraTraitsUsed);

        return {
            rank,
            baseRankPowers,
            distinctThematicSets,
            thematicBonus,
            basePowers,
            baseTraits,
            baseAbilityPoints,
            maxAbility,
            actualPowers,
            actualTraits,
            actualBudgetTraits,
            freeTraits,
            spentAbilityPoints,
            unusedPowers,
            extraTraitsUsed,
            extraAbilityPointsUsed,
            totalTradedPowers,
            allowedPowers,
            allowedTraits,
            allowedAbilityPoints
        };
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = MMRPG_RULES;
}
