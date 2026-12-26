/**
 * Marvel Multiverse RPG - App Controller
 * Unterstützt alle offiziellen Regeln und Felder laut Core Rulebook
 */

document.addEventListener('DOMContentLoaded', () => {
    // -------------------------------------------------------------------------
    // 1. Initialer Zustand & Einstellungen
    // -------------------------------------------------------------------------
    let currentTheme = 'dark';
    try {
        currentTheme = localStorage.getItem('mmrpg_theme') || 'dark';
    } catch (e) {}

    let showPowerDescriptions = false;
    try {
        showPowerDescriptions = localStorage.getItem('mmrpg_show_power_desc') === 'true';
    } catch (e) {}

    let ruleCompliance = true;
    try {
        const savedRules = localStorage.getItem('mmrpg_rule_compliance');
        ruleCompliance = savedRules !== null ? savedRules === 'true' : true;
    } catch (e) {}

    let compendiumMode = 'powers';
    let currentSheetScale = 1;
    let customSheetScale = null;
    let sheetFontScale = 1;
    try {
        const savedFontScale = parseFloat(localStorage.getItem('mmrpg_sheet_font_scale'));
        if (!isNaN(savedFontScale)) {
            sheetFontScale = Math.min(1.3, Math.max(0.85, Math.round(savedFontScale * 20) / 20));
        }
    } catch (e) {}
    let isSheetFullscreen = false;
    let fullscreenLayout = 'a4';
    let fullscreenCustomZoom = null;
    let fullscreenBarHidden = false;
    let fullscreenSavedScrollY = 0;
    let fullscreenOpenedFromEditor = false;
    let wasNativeFullscreen = false;
    let isClosingFullscreen = false;
    let hasWarnedStorageQuota = false;

    function i18nText(key, params, fallback) {
        return (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t(key, params) : (fallback || key);
    }

    function getSortLocale() {
        const lang = (typeof MMRPG_I18N !== 'undefined' && MMRPG_I18N.currentLang) ? MMRPG_I18N.currentLang : 'de';
        return lang || 'de';
    }

    function getCleanPowerSetName(setStr) {
        if (!setStr) return 'Basic';
        if (typeof MMRPG_COMPENDIUM !== 'undefined' && MMRPG_COMPENDIUM.getCleanSetName) {
            return MMRPG_COMPENDIUM.getCleanSetName(setStr);
        }
        return String(setStr).split('(')[0].trim() || 'Basic';
    }

    function comparePowerSets(aSet, bSet, locale) {
        const aNorm = (aSet || 'Basic').trim();
        const bNorm = (bSet || 'Basic').trim();
        const aIsBasic = !aNorm || aNorm.toLowerCase() === 'basic';
        const bIsBasic = !bNorm || bNorm.toLowerCase() === 'basic';
        if (aIsBasic && !bIsBasic) return -1;
        if (!aIsBasic && bIsBasic) return 1;
        return aNorm.localeCompare(bNorm, locale, { sensitivity: 'base' });
    }

    function sortCharacterEntries(options = {}) {
        if (!character) return;
        const loc = getSortLocale();
        const activeEl = document.activeElement;
        const activeInPowers = Boolean(activeEl && activeEl.closest && activeEl.closest('#powers-list'));
        const activeInTraits = Boolean(activeEl && activeEl.closest && activeEl.closest('#traits-list'));
        const activeInMentor = Boolean(activeEl && elements && activeEl === elements.mentorNameInput);

        if (Array.isArray(character.powers) && !(options.skipIfFocused && activeInPowers)) {
            character.powers.sort((a, b) => {
                const setCmp = comparePowerSets(getCleanPowerSetName(a && a.set), getCleanPowerSetName(b && b.set), loc);
                if (setCmp !== 0) return setCmp;
                return String((a && a.name) || '').trim().localeCompare(String((b && b.name) || '').trim(), loc, { sensitivity: 'base' });
            });
        }
        if (Array.isArray(character.traits) && !(options.skipIfFocused && activeInTraits)) {
            character.traits.sort((a, b) =>
                String((a && a.name) || '').trim().localeCompare(String((b && b.name) || '').trim(), loc, { sensitivity: 'base' })
            );
        }
        if (Array.isArray(character.tags) && !(options.skipIfFocused && activeInMentor)) {
            character.tags.sort((a, b) =>
                String(a || '').trim().localeCompare(String(b || '').trim(), loc, { sensitivity: 'base' })
            );
        }
    }

    function getRoster() {
        try {
            const raw = localStorage.getItem('mmrpg_saved_roster');
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            return [];
        }
    }

    let character = loadSavedCharacter();
    if (!character) {
        const roster = getRoster();
        if (roster.length > 0 && roster[0].data) {
            character = JSON.parse(JSON.stringify(roster[0].data));
        } else if (typeof SAMPLE_CHARACTERS !== 'undefined' && SAMPLE_CHARACTERS["blank"]) {
            character = JSON.parse(JSON.stringify(SAMPLE_CHARACTERS["blank"]));
        } else {
            character = {};
        }
    }

    // Sanity checks für fehlende Felder
    ensureCharacterStructure(character);

    // DOM-Elemente
    const elements = {
        // Kern-Metriken
        rank: document.getElementById('char-rank'),
        karma: document.getElementById('char-karma'),
        btnResetKarma: document.getElementById('btn-reset-karma'),
        healthMaxInput: document.getElementById('char-health-max'),
        btnResetHealth: document.getElementById('btn-reset-health'),
        drHealth: document.getElementById('char-dr-health'),
        autoDrHealthBadge: document.getElementById('auto-dr-health-badge'),
        focusMaxInput: document.getElementById('char-focus-max'),
        btnResetFocus: document.getElementById('btn-reset-focus'),
        drFocus: document.getElementById('char-dr-focus'),
        autoDrFocusBadge: document.getElementById('auto-dr-focus-badge'),
        autoFocusBonusBadge: document.getElementById('auto-focus-bonus-badge'),
        initiativeBaseInput: document.getElementById('char-initiative-base'),
        valInitiativeEdgeSuffix: document.getElementById('val-initiative-edge-suffix'),
        btnResetInitiative: document.getElementById('btn-reset-initiative'),
        initiativeEdge: document.getElementById('char-initiative-edge'),
        autoInitEdgeBadge: document.getElementById('auto-init-edge-badge'),
        thematicBonusPill: document.getElementById('thematic-bonus-pill'),
        rankLimitsDisplay: document.getElementById('rank-limits-display'),

        // Identität & Physische Details
        charName: document.getElementById('char-name'),
        realName: document.getElementById('char-real-name'),
        playerName: document.getElementById('char-player-name'),
        height: document.getElementById('char-height'),
        weight: document.getElementById('char-weight'),
        gender: document.getElementById('char-gender'),
        eyes: document.getElementById('char-eyes'),
        hair: document.getElementById('char-hair'),
        size: document.getElementById('char-size'),
        distFeatures: document.getElementById('char-dist-features'),
        originsListEditor: document.getElementById('origins-list-editor'),
        btnAddOrigin: document.getElementById('btn-add-origin'),
        occupationsListEditor: document.getElementById('occupations-list-editor'),
        btnAddOccupation: document.getElementById('btn-add-occupation'),
        identity: document.getElementById('char-identity'),
        base: document.getElementById('char-base'),
        teams: document.getElementById('char-teams'),

        // Fortbewegung (Speed)
        speedRun: document.getElementById('speed-run'),
        speedClimb: document.getElementById('speed-climb'),
        speedJump: document.getElementById('speed-jump'),
        speedSwim: document.getElementById('speed-swim'),
        btnResetSpeedRun: document.getElementById('btn-reset-speed-run'),
        btnResetSpeedClimb: document.getElementById('btn-reset-speed-climb'),
        btnResetSpeedJump: document.getElementById('btn-reset-speed-jump'),
        btnResetSpeedSwim: document.getElementById('btn-reset-speed-swim'),
        autoSpeedsContainer: document.getElementById('auto-speeds-container'),
        extraSpeedsContainer: document.getElementById('extra-speeds-container'),
        btnAddExtraSpeed: document.getElementById('btn-add-extra-speed'),

        // M.A.R.V.E.L. Inputs (Score, Def Bonus, Check Bonus)
        abilities: {
            melee: {
                score: document.getElementById('stat-melee'),
                defVal: document.getElementById('def-val-melee'),
                autoDef: document.getElementById('auto-def-melee'),
                defBonus: document.getElementById('bonus-def-melee'),
                checkVal: document.getElementById('check-val-melee'),
                autoCheck: document.getElementById('auto-check-melee'),
                checkBonus: document.getElementById('bonus-check-melee')
            },
            agility: {
                score: document.getElementById('stat-agility'),
                defVal: document.getElementById('def-val-agility'),
                autoDef: document.getElementById('auto-def-agility'),
                defBonus: document.getElementById('bonus-def-agility'),
                checkVal: document.getElementById('check-val-agility'),
                autoCheck: document.getElementById('auto-check-agility'),
                checkBonus: document.getElementById('bonus-check-agility')
            },
            resilience: {
                score: document.getElementById('stat-resilience'),
                defVal: document.getElementById('def-val-resilience'),
                autoDef: document.getElementById('auto-def-resilience'),
                defBonus: document.getElementById('bonus-def-resilience'),
                checkVal: document.getElementById('check-val-resilience'),
                autoCheck: document.getElementById('auto-check-resilience'),
                checkBonus: document.getElementById('bonus-check-resilience')
            },
            vigilance: {
                score: document.getElementById('stat-vigilance'),
                defVal: document.getElementById('def-val-vigilance'),
                autoDef: document.getElementById('auto-def-vigilance'),
                defBonus: document.getElementById('bonus-def-vigilance'),
                checkVal: document.getElementById('check-val-vigilance'),
                autoCheck: document.getElementById('auto-check-vigilance'),
                checkBonus: document.getElementById('bonus-check-vigilance')
            },
            ego: {
                score: document.getElementById('stat-ego'),
                defVal: document.getElementById('def-val-ego'),
                autoDef: document.getElementById('auto-def-ego'),
                defBonus: document.getElementById('bonus-def-ego'),
                checkVal: document.getElementById('check-val-ego'),
                autoCheck: document.getElementById('auto-check-ego'),
                checkBonus: document.getElementById('bonus-check-ego')
            },
            logic: {
                score: document.getElementById('stat-logic'),
                defVal: document.getElementById('def-val-logic'),
                autoDef: document.getElementById('auto-def-logic'),
                defBonus: document.getElementById('bonus-def-logic'),
                checkVal: document.getElementById('check-val-logic'),
                autoCheck: document.getElementById('auto-check-logic'),
                checkBonus: document.getElementById('bonus-check-logic')
            }
        },

        // Damage Multiplier & Boni
        damage: {
            melee: { disp: document.getElementById('disp-damage-melee'), auto: document.getElementById('auto-dmg-melee'), bonus: document.getElementById('dmg-bonus-melee'), btnDec: document.getElementById('btn-dmg-dec-melee'), btnInc: document.getElementById('btn-dmg-inc-melee') },
            agility: { disp: document.getElementById('disp-damage-agility'), auto: document.getElementById('auto-dmg-agility'), bonus: document.getElementById('dmg-bonus-agility'), btnDec: document.getElementById('btn-dmg-dec-agility'), btnInc: document.getElementById('btn-dmg-inc-agility') },
            ego: { disp: document.getElementById('disp-damage-ego'), auto: document.getElementById('auto-dmg-ego'), bonus: document.getElementById('dmg-bonus-ego'), btnDec: document.getElementById('btn-dmg-dec-ego'), btnInc: document.getElementById('btn-dmg-inc-ego') },
            logic: { disp: document.getElementById('disp-damage-logic'), auto: document.getElementById('auto-dmg-logic'), bonus: document.getElementById('dmg-bonus-logic'), btnDec: document.getElementById('btn-dmg-dec-logic'), btnInc: document.getElementById('btn-dmg-inc-logic') }
        },

        // Powers, Traits & Tags
        powersList: document.getElementById('powers-list'),
        powerCountBadge: document.getElementById('power-count-badge'),
        btnAddPower: document.getElementById('btn-add-power'),
        teamUpPowersList: document.getElementById('teamup-powers-list'),
        teamUpCountBadge: document.getElementById('teamup-count-badge'),
        btnAddTeamUp: document.getElementById('btn-add-teamup'),
        traitsList: document.getElementById('traits-list'),
        traitCountBadge: document.getElementById('trait-count-badge'),
        btnAddTrait: document.getElementById('btn-add-trait'),
        tagsList: document.getElementById('tags-list'),
        tagInput: document.getElementById('tag-input'),
        btnAddTag: document.getElementById('btn-add-tag'),
        mentorTagEditor: document.getElementById('mentor-tag-editor'),
        mentorNameInput: document.getElementById('mentor-name-input'),

        // Texte (History, Personality & Notes)
        history: document.getElementById('char-history'),
        personality: document.getElementById('char-personality'),
        notes: document.getElementById('char-notes'),

        // Navigation Tabs & Main Views
        mainContent: document.querySelector('.main-content'),
        printSheet: document.getElementById('print-sheet'),
        sheetPreviewWrapper: document.getElementById('sheet-preview-wrapper'),
        sheetZoomStage: document.getElementById('sheet-zoom-stage'),
        previewZoomBar: document.getElementById('preview-zoom-bar'),
        btnZoomFit: document.getElementById('btn-zoom-fit'),
        btnZoomOut: document.getElementById('btn-zoom-out'),
        btnZoomIn: document.getElementById('btn-zoom-in'),
        zoomPercentDisplay: document.getElementById('zoom-percent-display'),
        tabEditor: document.getElementById('tab-editor'),
        tabPreview: document.getElementById('tab-preview'),

        // Header Actions
        presetSelect: document.getElementById('preset-select'),
        btnDeleteHero: document.getElementById('btn-delete-hero'),
        btnExportJson: document.getElementById('btn-export-json'),
        btnImportJson: document.getElementById('btn-import-json'),
        fileInput: document.getElementById('file-input'),
        btnPrint: document.getElementById('btn-print'),
        btnResetSheet: document.getElementById('btn-reset-sheet'),
        btnSettingsOpen: document.getElementById('btn-settings-open'),
        sheetOverflowWarning: document.getElementById('sheet-overflow-warning'),

        // Settings Modal
        settingsModal: document.getElementById('settings-modal'),
        btnCloseSettings: document.getElementById('btn-close-settings'),
        btnCloseSettingsDone: document.getElementById('btn-close-settings-done'),
        languageSelect: document.getElementById('language-select'),
        toggleRuleCompliance: document.getElementById('toggle-rule-compliance'),
        toggleRuleComplianceSettings: document.getElementById('toggle-rule-compliance-settings'),
        btnThemeToggle: document.getElementById('btn-theme-toggle'),
        themeIcon: document.getElementById('theme-icon'),
        themeLabel: document.getElementById('theme-label'),

        togglePowerDescEditor: document.getElementById('toggle-power-desc-editor'),
        togglePowerDescPreview: document.getElementById('toggle-power-desc-preview'),
        previewToolbar: document.getElementById('preview-toolbar'),

        // Bogen-Vorschau Toolbar & Portrait
        btnUploadPortrait: document.getElementById('btn-upload-portrait'),
        btnUrlPortrait: document.getElementById('btn-url-portrait'),
        btnRemovePortrait: document.getElementById('btn-remove-portrait'),
        portraitFileInput: document.getElementById('portrait-file-input'),
        portraitWidthRange: document.getElementById('portrait-width-range'),
        portraitWidthNum: document.getElementById('portrait-width-num'),
        portraitHeightRange: document.getElementById('portrait-height-range'),
        portraitHeightNum: document.getElementById('portrait-height-num'),
        btnFitOriginalSize: document.getElementById('btn-fit-original-size'),
        btnResetPortraitSize: document.getElementById('btn-reset-portrait-size'),
        sheetFontScaleRange: document.getElementById('sheet-font-scale-range'),
        btnFontScaleDec: document.getElementById('btn-font-scale-dec'),
        btnFontScaleInc: document.getElementById('btn-font-scale-inc'),
        btnResetFontScale: document.getElementById('btn-reset-font-scale'),
        btnOpenFullscreen: document.getElementById('btn-open-fullscreen'),
        btnMobileFullscreen: document.getElementById('btn-mobile-fullscreen'),
        fullscreenControlsBar: document.getElementById('fullscreen-controls-bar'),
        fullscreenFloatingRestore: document.getElementById('fullscreen-floating-restore'),
        btnExitFullscreen: document.getElementById('btn-exit-fullscreen'),
        btnFsExitFloating: document.getElementById('btn-fs-exit-floating'),
        btnFsLayoutToggle: document.getElementById('btn-fs-layout-toggle'),
        fsZoomControls: document.getElementById('fs-zoom-controls'),
        btnFsZoomFit: document.getElementById('btn-fs-zoom-fit'),
        btnFsZoomOut: document.getElementById('btn-fs-zoom-out'),
        btnFsZoomIn: document.getElementById('btn-fs-zoom-in'),
        fsZoomPercent: document.getElementById('fs-zoom-percent'),
        btnFsFontDec: document.getElementById('btn-fs-font-dec'),
        btnFsFontReset: document.getElementById('btn-fs-font-reset'),
        btnFsFontInc: document.getElementById('btn-fs-font-inc'),
        btnFsNativeToggle: document.getElementById('btn-fs-native-toggle'),
        btnFsPrint: document.getElementById('btn-fs-print'),
        btnFsHideBar: document.getElementById('btn-fs-hide-bar'),
        btnFsShowBar: document.getElementById('btn-fs-show-bar'),

        // Offizielle Regeln & Punktebudget
        valAbilitySpent: document.getElementById('val-ability-spent'),
        valAbilityMax: document.getElementById('val-ability-max'),
        badgeAbilityStatus: document.getElementById('badge-ability-status'),
        abilityPointsBudget: document.getElementById('ability-points-budget'),

        // Compendium / Bibliothek
        btnOpenPowersCompendium: document.getElementById('btn-open-powers-compendium'),
        btnOpenTraitsCompendium: document.getElementById('btn-open-traits-compendium'),
        btnOpenTagsCompendium: document.getElementById('btn-open-tags-compendium'),
        compendiumModal: document.getElementById('compendium-modal'),
        compendiumTitle: document.getElementById('compendium-modal-title'),
        compendiumSlotsPill: document.getElementById('compendium-slots-pill'),
        compendiumSearchInput: document.getElementById('compendium-search-input'),
        compendiumFilterSet: document.getElementById('compendium-filter-set'),
        compendiumResultsList: document.getElementById('compendium-results-list'),
        btnCloseCompendium: document.getElementById('btn-close-compendium'),

        // Language Welcome Modal
        languageWelcomeModal: document.getElementById('language-welcome-modal'),
        btnCloseLangModal: document.getElementById('btn-close-lang-modal'),

        // Toast
        toastContainer: document.getElementById('toast-container')
    };

    // -------------------------------------------------------------------------
    // 2. Initialisierung & Dropdowns
    // -------------------------------------------------------------------------
    function renderMultiFieldList(container, list, presetsObj, placeholderText, presetTitle, onUpdate) {
        if (!container) return;
        const optPresetLabel = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('opt_pick_preset') : '★ Vorgabe...';
        const titleDel = i18nText('btn_delete_title', null, 'Entfernen');
        const optionsHtml = `<option value="">${escapeHtml(optPresetLabel)}</option>` +
            Object.entries(presetsObj).map(([val, label]) =>
                `<option value="${escapeHtml(val)}">${escapeHtml(label)}</option>`
            ).join('');

        const rows = (Array.isArray(list) && list.length > 0) ? list : [''];
        container.innerHTML = rows.map((val, idx) => `
            <div class="multi-field-row" data-index="${idx}">
                <div class="input-with-select-wrap">
                    <input type="text" class="form-input multi-field-input" value="${escapeHtml(val || '')}" placeholder="${escapeHtml(placeholderText)}">
                    <select class="form-select form-select-addon multi-field-select" title="${escapeHtml(presetTitle)}">
                        ${optionsHtml}
                    </select>
                </div>
                ${rows.length > 1 ? `<button type="button" class="btn btn-danger btn-xs btn-remove-multi" data-index="${idx}" title="${escapeHtml(titleDel)}">✕</button>` : ''}
            </div>
        `).join('');

        container.querySelectorAll('.multi-field-input').forEach((input, idx) => {
            input.addEventListener('input', e => {
                onUpdate('set', idx, e.target.value, false);
            });
        });

        container.querySelectorAll('.multi-field-select').forEach((sel, idx) => {
            sel.addEventListener('change', e => {
                const v = e.target.value;
                if (!v) return;
                e.target.value = '';
                onUpdate('set', idx, v, true);
            });
        });

        container.querySelectorAll('.btn-remove-multi').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.index, 10);
                onUpdate('remove', idx, '', true);
            });
        });
    }

    function renderOriginsEditor() {
        const origins = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.getDropdownList('origins') : {};
        const ph = i18nText('ph_origin_entry', null, 'z.B. High-Tech, Mutant, Alien...');
        const title = i18nText('title_origin_preset', null, 'Offizielle Herkunft auswählen');
        if (!Array.isArray(character.origins) || character.origins.length === 0) {
            character.origins = [''];
        }
        renderMultiFieldList(elements.originsListEditor, character.origins, origins, ph, title, (action, idx, val, fullRefresh) => {
            if (action === 'remove') {
                character.origins.splice(idx, 1);
                if (character.origins.length === 0) character.origins = [''];
            } else {
                character.origins[idx] = val;
            }
            syncOriginArray();
            syncOriginOccupationGrants();
            renderAll(fullRefresh);
        });
    }

    function renderOccupationsEditor() {
        const occupations = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.getDropdownList('occupations') : {};
        const ph = i18nText('ph_occupation_entry', null, 'z.B. Adventurer, Scientist, Student...');
        const title = i18nText('title_occupation_preset', null, 'Offiziellen Beruf auswählen');
        if (!Array.isArray(character.occupations) || character.occupations.length === 0) {
            character.occupations = [''];
        }
        renderMultiFieldList(elements.occupationsListEditor, character.occupations, occupations, ph, title, (action, idx, val, fullRefresh) => {
            if (action === 'remove') {
                character.occupations.splice(idx, 1);
                if (character.occupations.length === 0) character.occupations = [''];
            } else {
                character.occupations[idx] = val;
            }
            syncOriginArray();
            syncOriginOccupationGrants();
            renderAll(fullRefresh);
        });
    }

    function populateDropdowns() {
        const sizes = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.getDropdownList('sizes') : {};
        const identities = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.getDropdownList('identities') : {};

        const currentSize = character.size || 'Average';
        const currentIdentity = character.identity || 'Geheim';

        renderOriginsEditor();
        renderOccupationsEditor();

        if (elements.size) {
            elements.size.innerHTML = Object.entries(sizes).map(([val, label]) => 
                `<option value="${escapeHtml(val)}">${escapeHtml(label)}</option>`
            ).join('');
        }

        if (elements.identity) {
            elements.identity.innerHTML = Object.entries(identities).map(([val, label]) => 
                `<option value="${escapeHtml(val)}">${escapeHtml(label)}</option>`
            ).join('');
        }

        // Werte mit Toleranz gegen alte Werte (mit Klammern) abgleichen
        const matchOption = (selectEl, targetVal) => {
            if (!selectEl || !targetVal || !selectEl.options) return;
            const rawLower = String(targetVal).trim().toLowerCase();
            const cleanTarget = (rawLower === 'sonstiges' ? 'other' : targetVal.split('(')[0].trim().toLowerCase());
            for (let i = 0; i < selectEl.options.length; i++) {
                const optVal = selectEl.options[i].value.toLowerCase();
                const optText = selectEl.options[i].text.toLowerCase();
                if (optVal === cleanTarget || optText === cleanTarget || (optVal && cleanTarget.includes(optVal)) || optVal.includes(cleanTarget)) {
                    selectEl.selectedIndex = i;
                    return;
                }
            }
        };

        matchOption(elements.size, currentSize);
        matchOption(elements.identity, currentIdentity);
    }

    // -------------------------------------------------------------------------
    // 3. UI Rendern & Werte synchronisieren
    // -------------------------------------------------------------------------
    function renderAll(renderLists = true) {
        try {
            ensureCharacterStructure(character);
            if (renderLists) {
                sortCharacterEntries({ skipIfFocused: true });
            }
            const derived = MMRPG_RULES.calculateDerivedStats(character, { ignoreVitalOverrides: ruleCompliance });

            // Basis-Metriken (0 explizit erlauben)
            elements.rank.value = character.rank || 1;
            const karmaVal = derived.karma;
            if (!derived.isKarmaOverridden) {
                character.karma = karmaVal;
            }
            if (!(document.activeElement === elements.karma && (elements.karma.value === '' || elements.karma.value === '-'))) {
                elements.karma.value = karmaVal;
            }
            if (elements.btnResetKarma) {
                elements.btnResetKarma.style.display = derived.isKarmaOverridden ? 'inline-flex' : 'none';
            }

            const manualHint = ruleCompliance ? i18nText('title_vital_manual_hint', null, 'Deaktiviere Regeln befolgen für manuelle Überschreibung') : '';
            if (elements.healthMaxInput) {
                elements.healthMaxInput.disabled = ruleCompliance;
                elements.healthMaxInput.title = manualHint;
                if (!(document.activeElement === elements.healthMaxInput && elements.healthMaxInput.value.trim() === '')) {
                    elements.healthMaxInput.value = derived.maxHealth;
                }
            }
            if (elements.btnResetHealth) {
                elements.btnResetHealth.style.display = (!ruleCompliance && derived.isHealthOverridden) ? 'inline-flex' : 'none';
            }
            if (document.activeElement !== elements.drHealth) {
                elements.drHealth.value = character.damageReductionHealth !== undefined ? character.damageReductionHealth : '—';
            }
            if (elements.autoDrHealthBadge) {
                const autoHealthDr = derived.damageReduction ? derived.damageReduction.autoHealth : 0;
                if (autoHealthDr > 0) {
                    elements.autoDrHealthBadge.textContent = `${i18nText('lbl_auto_short', null, 'Auto')}: ${autoHealthDr}`;
                    elements.autoDrHealthBadge.style.display = 'inline-flex';
                } else {
                    elements.autoDrHealthBadge.textContent = '';
                    elements.autoDrHealthBadge.style.display = 'none';
                }
            }
            if (elements.focusMaxInput) {
                elements.focusMaxInput.disabled = ruleCompliance;
                elements.focusMaxInput.title = manualHint;
                if (!(document.activeElement === elements.focusMaxInput && elements.focusMaxInput.value.trim() === '')) {
                    elements.focusMaxInput.value = derived.maxFocus;
                }
            }
            if (elements.btnResetFocus) {
                elements.btnResetFocus.style.display = (!ruleCompliance && derived.isFocusOverridden) ? 'inline-flex' : 'none';
            }
            if (elements.autoFocusBonusBadge) {
                if (derived.autoFocusBonus > 0) {
                    elements.autoFocusBonusBadge.textContent = `${i18nText('lbl_auto_short', null, 'Auto')}: +${derived.autoFocusBonus} (Battle Ready)`;
                    elements.autoFocusBonusBadge.style.display = 'inline-flex';
                } else {
                    elements.autoFocusBonusBadge.textContent = '';
                    elements.autoFocusBonusBadge.style.display = 'none';
                }
            }
            if (document.activeElement !== elements.drFocus) {
                elements.drFocus.value = character.damageReductionFocus !== undefined ? character.damageReductionFocus : '—';
            }
            if (elements.autoDrFocusBadge) {
                const autoFocusDr = derived.damageReduction ? derived.damageReduction.autoFocus : 0;
                if (autoFocusDr > 0) {
                    elements.autoDrFocusBadge.textContent = `${i18nText('lbl_auto_short', null, 'Auto')}: ${autoFocusDr}`;
                    elements.autoDrFocusBadge.style.display = 'inline-flex';
                } else {
                    elements.autoDrFocusBadge.textContent = '';
                    elements.autoDrFocusBadge.style.display = 'none';
                }
            }
            if (elements.initiativeBaseInput) {
                elements.initiativeBaseInput.disabled = ruleCompliance;
                elements.initiativeBaseInput.title = manualHint;
                if (!(document.activeElement === elements.initiativeBaseInput && (elements.initiativeBaseInput.value.trim() === '' || elements.initiativeBaseInput.value.trim() === '-'))) {
                    elements.initiativeBaseInput.value = derived.initiative.base;
                }
            }
            if (elements.valInitiativeEdgeSuffix) {
                elements.valInitiativeEdgeSuffix.style.display = derived.initiative.hasEdge ? 'inline' : 'none';
            }
            if (elements.btnResetInitiative) {
                elements.btnResetInitiative.style.display = (!ruleCompliance && derived.initiative.isOverridden) ? 'inline-flex' : 'none';
            }
            elements.initiativeEdge.checked = Boolean(character.initiativeEdge);
            if (elements.autoInitEdgeBadge) {
                elements.autoInitEdgeBadge.style.display = (derived.initiative && derived.initiative.autoEdge) ? 'inline-flex' : 'none';
            }

            const limits = MMRPG_RULES.calculateRuleLimits(character);

            if (elements.thematicBonusPill) {
                if (ruleCompliance && limits.thematicBonus > 0) {
                    elements.thematicBonusPill.textContent = i18nText('thematic_bonus_tag', { bonus: limits.thematicBonus }, `Thematic +${limits.thematicBonus}`);
                    elements.thematicBonusPill.style.display = 'inline-flex';
                } else {
                    elements.thematicBonusPill.textContent = '';
                    elements.thematicBonusPill.style.display = 'none';
                }
            }

            const freeLabel = i18nText('traits_free_suffix_label', null, 'Origin/Beruf');
            const traitsAllowedLabel = limits.freeTraits > 0 ? `${limits.allowedTraits} (+${limits.freeTraits} ${freeLabel})` : limits.allowedTraits;
            if (elements.rankLimitsDisplay) {
                elements.rankLimitsDisplay.innerHTML = (typeof MMRPG_I18N !== 'undefined')
                    ? MMRPG_I18N.t('rank_limits_display', {
                        maxAbility: limits.maxAbility,
                        actualPowers: limits.actualPowers,
                        allowedPowers: limits.allowedPowers,
                        actualTraits: limits.actualBudgetTraits,
                        allowedTraits: traitsAllowedLabel
                    })
                    : `Max. Attribut: <strong>${limits.maxAbility}</strong> | Powers: <strong>${limits.actualPowers}/${limits.allowedPowers}</strong> | Traits: <strong>${limits.actualBudgetTraits}/${traitsAllowedLabel}</strong>`;
            }

            // Regelkonformitäts-Zustand & Notizen synchronisieren
            document.body.classList.toggle('rules-disabled', !ruleCompliance);
            if (elements.toggleRuleCompliance) elements.toggleRuleCompliance.checked = ruleCompliance;
            if (elements.toggleRuleComplianceSettings) elements.toggleRuleComplianceSettings.checked = ruleCompliance;

            // Regel-Notizen Texte mit dynamischen Werten in aktiver Sprache synchronisieren
            const noteRankText = document.querySelector('#rule-note-rank .rule-note-text');
            if (noteRankText && typeof MMRPG_I18N !== 'undefined') {
                noteRankText.innerHTML = MMRPG_I18N.t('rule_note_rank', {
                    points: limits.baseAbilityPoints,
                    cap: limits.maxAbility,
                    powers: limits.basePowers,
                    traits: limits.baseTraits
                });
            }

            const noteAbilitiesText = document.querySelector('#rule-note-abilities .rule-note-text');
            if (noteAbilitiesText && typeof MMRPG_I18N !== 'undefined') {
                noteAbilitiesText.innerHTML = MMRPG_I18N.t('rule_note_abilities', {
                    points: limits.allowedAbilityPoints,
                    cap: limits.maxAbility
                });
            }

            const noteDamageText = document.querySelector('#rule-note-damage .rule-note-text');
            if (noteDamageText && typeof MMRPG_I18N !== 'undefined') {
                noteDamageText.innerHTML = MMRPG_I18N.t('rule_note_damage');
            }

            const notePowersText = document.querySelector('#rule-note-powers .rule-note-text');
            if (notePowersText && typeof MMRPG_I18N !== 'undefined') {
                notePowersText.innerHTML = MMRPG_I18N.t('rule_note_powers', {
                    powers: limits.allowedPowers
                });
            }

            const noteTraitsText = document.querySelector('#rule-note-traits .rule-note-text');
            if (noteTraitsText && typeof MMRPG_I18N !== 'undefined') {
                noteTraitsText.innerHTML = MMRPG_I18N.t('rule_note_traits', {
                    traits: limits.allowedTraits
                });
            }

            document.querySelectorAll('.rule-rank-num').forEach(el => el.textContent = limits.rank);
            document.querySelectorAll('.rule-base-points-num').forEach(el => el.textContent = limits.baseAbilityPoints);
            document.querySelectorAll('.rule-base-powers-num').forEach(el => el.textContent = limits.basePowers);
            document.querySelectorAll('.rule-base-traits-num').forEach(el => el.textContent = limits.baseTraits);
            document.querySelectorAll('.rule-cap-num').forEach(el => el.textContent = limits.maxAbility);

            // Dynamisch erlaubte Limits (inkl. Tausch von Kräften)
            document.querySelectorAll('.rule-points-num').forEach(el => el.textContent = limits.allowedAbilityPoints);
            document.querySelectorAll('.rule-powers-num').forEach(el => el.textContent = limits.allowedPowers);
            document.querySelectorAll('.rule-traits-num').forEach(el => el.textContent = limits.allowedTraits);

            // Ability Points Budget & Status
            const spentPoints = limits.spentAbilityPoints;
            const basePoints = limits.baseAbilityPoints;
            const allowedPoints = limits.allowedAbilityPoints;

            if (elements.valAbilitySpent) elements.valAbilitySpent.textContent = spentPoints;

            if (!ruleCompliance) {
                if (elements.valAbilityMax) elements.valAbilityMax.textContent = '∞';
                if (elements.badgeAbilityStatus) {
                    elements.badgeAbilityStatus.textContent = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('points_free') : 'Freier Modus';
                    elements.badgeAbilityStatus.className = 'points-status-badge status-free';
                }
                if (elements.abilityPointsBudget) {
                    elements.abilityPointsBudget.title = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_rules_off') : 'Regeln sind deaktiviert. Freie Punkteverteilung ohne Begrenzung.';
                }
            } else {
                if (spentPoints <= basePoints) {
                    if (elements.valAbilityMax) elements.valAbilityMax.textContent = basePoints;
                    const remaining = basePoints - spentPoints;
                    if (elements.badgeAbilityStatus) {
                        if (remaining === 0) {
                            elements.badgeAbilityStatus.textContent = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('points_perfect') : '✓ 0 übrig (Perfekt)';
                            elements.badgeAbilityStatus.className = 'points-status-badge status-exact';
                        } else {
                            elements.badgeAbilityStatus.textContent = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('points_remaining', { n: remaining }) : `${remaining} übrig`;
                            elements.badgeAbilityStatus.className = 'points-status-badge status-under';
                        }
                    }
                    if (elements.abilityPointsBudget) {
                        elements.abilityPointsBudget.title = i18nText('budget_title_under', { base: basePoints, spent: spentPoints, rem: remaining });
                    }
                } else if (spentPoints <= allowedPoints) {
                    const traded = spentPoints - basePoints;
                    if (elements.valAbilityMax) elements.valAbilityMax.textContent = `${basePoints}+${traded}`;
                    if (elements.badgeAbilityStatus) {
                        elements.badgeAbilityStatus.textContent = i18nText('points_traded', { n: traded }, `✓ +${traded} aus Kräften`);
                        elements.badgeAbilityStatus.className = 'points-status-badge status-exact';
                    }
                    if (elements.abilityPointsBudget) {
                        elements.abilityPointsBudget.title = i18nText('budget_title_traded', { traded });
                    }
                } else {
                    const over = spentPoints - allowedPoints;
                    if (elements.valAbilityMax) elements.valAbilityMax.textContent = allowedPoints;
                    if (elements.badgeAbilityStatus) {
                        elements.badgeAbilityStatus.textContent = i18nText('points_over', { n: over }, `⚠️ +${over} zu viel!`);
                        elements.badgeAbilityStatus.className = 'points-status-badge status-over';
                    }
                    if (elements.abilityPointsBudget) {
                        elements.abilityPointsBudget.title = i18nText('budget_title_over', { over });
                    }
                }
            }

            // Identität & Physisches
            if (renderLists) {
                elements.charName.value = character.name || '';
                elements.realName.value = character.realName || '';
                elements.playerName.value = character.player || '';
                elements.height.value = character.height || '';
                elements.weight.value = character.weight || '';
                elements.gender.value = character.gender || '';
                elements.eyes.value = character.eyes || '';
                elements.hair.value = character.hair || '';
                elements.size.value = character.size || MMRPG_RULES.SIZES[0];
                elements.distFeatures.value = character.distinguishingFeatures || '';
                renderOriginsEditor();
                renderOccupationsEditor();
                elements.identity.value = character.identity || 'Geheim';
                elements.base.value = character.base || '';
                elements.teams.value = character.teams || '';
            }

            // Helper um laufende Eingaben ("", "-") nicht während des Tippens zu überschreiben
            const syncNumericField = (el, val) => {
                if (!el) return;
                if (document.activeElement === el) {
                    const cur = el.value.trim();
                    if (cur === '' || cur === '-') return;
                }
                el.value = val;
            };

            // Fortbewegung (Base + Power Speeds + optionale manuelle Overrides)
            syncNumericField(elements.speedRun, derived.speeds.run);
            syncNumericField(elements.speedClimb, derived.speeds.climb);
            syncNumericField(elements.speedJump, derived.speeds.jump);
            syncNumericField(elements.speedSwim, derived.speeds.swim);

            const overridden = derived.speeds.isOverridden || {};
            if (elements.btnResetSpeedRun) elements.btnResetSpeedRun.style.display = overridden.run ? 'inline-flex' : 'none';
            if (elements.btnResetSpeedClimb) elements.btnResetSpeedClimb.style.display = overridden.climb ? 'inline-flex' : 'none';
            if (elements.btnResetSpeedJump) elements.btnResetSpeedJump.style.display = overridden.jump ? 'inline-flex' : 'none';
            if (elements.btnResetSpeedSwim) elements.btnResetSpeedSwim.style.display = overridden.swim ? 'inline-flex' : 'none';
            if (elements.speedRun) elements.speedRun.classList.toggle('is-overridden', Boolean(overridden.run));
            if (elements.speedClimb) elements.speedClimb.classList.toggle('is-overridden', Boolean(overridden.climb));
            if (elements.speedJump) elements.speedJump.classList.toggle('is-overridden', Boolean(overridden.jump));
            if (elements.speedSwim) elements.speedSwim.classList.toggle('is-overridden', Boolean(overridden.swim));

            renderAutoSpeeds(derived);
            if (renderLists) {
                renderExtraSpeeds();
            }

            // M.A.R.V.E.L. Attribute
            ['melee', 'agility', 'resilience', 'vigilance', 'ego', 'logic'].forEach(key => {
                const el = elements.abilities[key];
                if (el) {
                    syncNumericField(el.score, derived.scores[key]);
                    if (ruleCompliance) {
                        el.score.setAttribute('min', '-3');
                        el.score.setAttribute('max', String(derived.rankLimits.maxAbility));
                    } else {
                        el.score.setAttribute('min', '-20');
                        el.score.setAttribute('max', '50');
                    }
                    el.defVal.textContent = derived.defenses[key];
                    if (el.autoDef) {
                        const autoDef = (derived.autoDefenseBonuses && derived.autoDefenseBonuses[key]) || 0;
                        if (autoDef !== 0) {
                            el.autoDef.textContent = `${i18nText('lbl_auto_short', null, 'Auto')}: ${autoDef > 0 ? '+' + autoDef : autoDef}`;
                            el.autoDef.style.display = 'inline-block';
                        } else {
                            el.autoDef.textContent = '';
                            el.autoDef.style.display = 'none';
                        }
                    }
                    syncNumericField(el.defBonus, character.defenseBonuses[key] || 0);
                    el.checkVal.textContent = (derived.nonCombatChecks[key] >= 0 ? `+${derived.nonCombatChecks[key]}` : `${derived.nonCombatChecks[key]}`);
                    if (el.autoCheck) {
                        const autoCheck = (derived.autoNonCombatBonuses && derived.autoNonCombatBonuses[key]) || 0;
                        if (autoCheck !== 0) {
                            el.autoCheck.textContent = `${i18nText('lbl_auto_short', null, 'Auto')}: ${autoCheck > 0 ? '+' + autoCheck : autoCheck}`;
                            el.autoCheck.style.display = 'inline-block';
                        } else {
                            el.autoCheck.textContent = '';
                            el.autoCheck.style.display = 'none';
                        }
                    }
                    syncNumericField(el.checkBonus, character.nonCombatBonuses[key] || 0);
                }
            });

            // Damage Multipliers
            ['melee', 'agility', 'ego', 'logic'].forEach(key => {
                const dmgEl = elements.damage && elements.damage[key];
                if (!dmgEl) return;
                if (dmgEl.disp) dmgEl.disp.textContent = `M-Dice × ${derived.damageMultipliers[key]} + ${derived.scores[key]}`;
                syncNumericField(dmgEl.bonus, character.damageBonuses[key] || 0);
                if (dmgEl.auto) {
                    const autoDmg = (derived.autoDamageBonuses && derived.autoDamageBonuses[key]) || 0;
                    if (autoDmg !== 0) {
                        const formatted = autoDmg > 0 ? `+${autoDmg}` : `${autoDmg}`;
                        const prefix = i18nText('lbl_auto_power_bonus', null, 'Power-Auto:');
                        dmgEl.auto.textContent = `⚡ ${prefix} ${formatted}`;
                        dmgEl.auto.style.display = 'inline-flex';
                    } else {
                        dmgEl.auto.textContent = '';
                        dmgEl.auto.style.display = 'none';
                    }
                }
            });

            if (renderLists) {
                // Texte
                elements.history.value = character.history || '';
                elements.personality.value = character.personality || '';
                if (elements.notes) elements.notes.value = character.notes || '';

                // Listen
                renderPowers();
                renderTeamUpPowers();
                renderTraits();
                renderTags();
            }

            // Print-Sheet aktualisieren
            updatePrintSheet(derived);

            // Auto-Save
            saveCharacterLocally();
        } catch (err) {
            console.error("Fehler beim Rendern des Charakterblatts:", err);
        }
    }

    // -------------------------------------------------------------------------
    // 4. Fortbewegung (Speeds) & Zusätzliche Modi (z.B. Swingline, Glide)
    // -------------------------------------------------------------------------
    function renderAutoSpeeds(derived) {
        if (!elements.autoSpeedsContainer) return;
        const autoList = (derived && derived.speeds && Array.isArray(derived.speeds.autoExtra)) ? derived.speeds.autoExtra : [];
        if (autoList.length === 0) {
            elements.autoSpeedsContainer.innerHTML = '';
            elements.autoSpeedsContainer.style.display = 'none';
            return;
        }
        const badgeLabel = i18nText('badge_auto_speed', null, 'Aus Superkraft');
        elements.autoSpeedsContainer.style.display = '';
        elements.autoSpeedsContainer.innerHTML = `
            <div class="auto-speeds-row">
                ${autoList.map(ex => `
                    <span class="extra-speed-auto-pill" title="${escapeHtml(badgeLabel)}">⚡ ${escapeHtml(ex.name)}: <strong>${ex.value}</strong></span>
                `).join('')}
            </div>
        `;
    }

    function renderExtraSpeeds() {
        const list = character.speed.extra || [];
        if (list.length === 0) {
            const emptyTxt = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('empty_extra_speeds') : 'Keine zusätzlichen Fortbewegungsarten eingetragen.';
            elements.extraSpeedsContainer.innerHTML = `<div style="font-size: 0.8rem; color: var(--text-dim); margin-bottom: 8px;">${emptyTxt}</div>`;
            return;
        }

        const namePh = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('ph_extra_speed_name') : 'z.B. Flight, Swingline, Glide';
        const valPh = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('ph_extra_speed_val') : 'Wert';
        const moveUpTitle = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('btn_move_up') : 'Nach oben verschieben';
        const moveDownTitle = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('btn_move_down') : 'Nach unten verschieben';

        elements.extraSpeedsContainer.innerHTML = list.map((item, idx) => `
            <div class="extra-speed-item" data-index="${idx}">
                <input type="text" class="form-input extra-speed-name" value="${escapeHtml(item.name)}" placeholder="${escapeHtml(namePh)}" style="flex: 2;">
                <input type="number" class="form-input extra-speed-val" value="${item.value !== undefined && item.value !== null ? item.value : 0}" min="0" max="500" style="width: 80px;" placeholder="${escapeHtml(valPh)}">
                <div style="display: flex; gap: 3px; align-items: center;">
                    <button class="btn btn-secondary btn-sm btn-move-speed-up" data-index="${idx}" title="${escapeHtml(moveUpTitle)}" ${idx === 0 ? 'disabled style="opacity: 0.35; cursor: not-allowed;"' : ''}>▲</button>
                    <button class="btn btn-secondary btn-sm btn-move-speed-down" data-index="${idx}" title="${escapeHtml(moveDownTitle)}" ${idx === list.length - 1 ? 'disabled style="opacity: 0.35; cursor: not-allowed;"' : ''}>▼</button>
                    <button class="btn btn-danger btn-sm btn-delete-extra-speed" data-index="${idx}" title="✕">✕</button>
                </div>
            </div>
        `).join('');

        elements.extraSpeedsContainer.querySelectorAll('.extra-speed-name').forEach((inp, idx) => {
            inp.addEventListener('input', e => { character.speed.extra[idx].name = e.target.value; saveCharacterLocally(); updatePrintSheet(); });
        });
        elements.extraSpeedsContainer.querySelectorAll('.extra-speed-val').forEach((inp, idx) => {
            inp.addEventListener('input', e => {
                const parsed = parseInt(e.target.value, 10);
                character.speed.extra[idx].value = isNaN(parsed) ? 0 : Math.max(0, parsed);
                saveCharacterLocally();
                updatePrintSheet();
            });
            inp.addEventListener('blur', e => {
                const parsed = parseInt(e.target.value, 10);
                const val = isNaN(parsed) ? 0 : Math.max(0, parsed);
                character.speed.extra[idx].value = val;
                e.target.value = val;
            });
        });

        elements.extraSpeedsContainer.querySelectorAll('.btn-move-speed-up').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.index, 10);
                if (idx > 0) {
                    const temp = character.speed.extra[idx];
                    character.speed.extra[idx] = character.speed.extra[idx - 1];
                    character.speed.extra[idx - 1] = temp;
                    renderExtraSpeeds();
                    saveCharacterLocally();
                    updatePrintSheet();
                }
            });
        });
        elements.extraSpeedsContainer.querySelectorAll('.btn-move-speed-down').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.index, 10);
                if (idx < character.speed.extra.length - 1) {
                    const temp = character.speed.extra[idx];
                    character.speed.extra[idx] = character.speed.extra[idx + 1];
                    character.speed.extra[idx + 1] = temp;
                    renderExtraSpeeds();
                    saveCharacterLocally();
                    updatePrintSheet();
                }
            });
        });

        elements.extraSpeedsContainer.querySelectorAll('.btn-delete-extra-speed').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.index, 10);
                character.speed.extra.splice(idx, 1);
                renderExtraSpeeds();
                saveCharacterLocally();
                updatePrintSheet();
            });
        });
    }

    if (elements.btnAddExtraSpeed) {
        elements.btnAddExtraSpeed.addEventListener('click', () => {
            if (!character.speed.extra) character.speed.extra = [];
            const defaultSpeedName = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('default_extra_speed_name') : 'Flight';
            character.speed.extra.push({ id: 'spd-' + Date.now(), name: defaultSpeedName, value: 12 });
            renderExtraSpeeds();
            const speedItems = elements.extraSpeedsContainer.querySelectorAll('.extra-speed-item');
            const newItem = speedItems.length ? speedItems[speedItems.length - 1] : null;
            if (newItem) newItem.classList.add('item-newly-added');
            saveCharacterLocally();
            updatePrintSheet();
            showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_speed_added') : "Fortbewegungsart hinzugefügt.");

            const newInput = newItem ? newItem.querySelector('.extra-speed-name') : null;
            if (newInput) {
                newInput.focus();
                newInput.select();
            }
        });
    }

    // -------------------------------------------------------------------------
    // 5. Powers rendern & verwalten
    // -------------------------------------------------------------------------
    function renderPowers() {
        const limits = MMRPG_RULES.calculateRuleLimits(character);
        elements.powerCountBadge.textContent = ruleCompliance ? `${limits.actualPowers} / ${limits.allowedPowers}` : limits.actualPowers;

        if (character.powers.length === 0) {
            const emptyPowers = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('empty_powers_editor') : 'Noch keine Kräfte eingetragen. Klicke auf <strong>+ Neue Kraft</strong>!';
            elements.powersList.innerHTML = `<div class="empty-state">${emptyPowers}</div>`;
            return;
        }

        const lblName = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('lbl_power_name') : 'Kraft-Name';
        const lblSet = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('lbl_power_set') : 'Kraftgruppe (Power Set)';
        const lblAction = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('lbl_power_action') : 'Aktion';
        const lblCost = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('lbl_power_cost') : 'Fokus-Kosten';
        const lblRange = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('lbl_power_range') : 'Reichweite';
        const lblDuration = i18nText('lbl_power_duration', null, 'Dauer');
        const lblTrigger = i18nText('lbl_power_trigger', null, 'Auslöser (Trigger)');
        const lblDesc = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('lbl_power_desc') : 'Beschreibung / Effekt';

        const phName = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('ph_power_name') : 'z.B. Mighty 1, Evasion, Flight';
        const phRange = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('ph_power_range') : 'Nahkampf, 10 Felder...';
        const phDuration = i18nText('ph_power_duration', null, 'Sofort, Konzentration, Permanent...');
        const phTrigger = i18nText('ph_power_trigger', null, 'Optional, z.B. bei Angriff...');
        const phDesc = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('ph_power_desc') : 'Effekt, Schaden, Dauer...';

        const titleDel = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('btn_delete_power_title') : 'Kraft entfernen';
        const titleUp = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('btn_move_up') : 'Nach oben verschieben';
        const titleDown = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('btn_move_down') : 'Nach unten verschieben';

        const curLang = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.currentLang : 'de';

        elements.powersList.innerHTML = character.powers.map((p, idx) => {
            const cleanSet = (typeof MMRPG_COMPENDIUM !== 'undefined' && MMRPG_COMPENDIUM.getCleanSetName)
                ? MMRPG_COMPENDIUM.getCleanSetName(p.set)
                : (p.set ? p.set.split('(')[0].trim() : 'Basic');
            const locP = (typeof MMRPG_COMPENDIUM !== 'undefined' && MMRPG_COMPENDIUM.getLocalizedPower)
                ? MMRPG_COMPENDIUM.getLocalizedPower(p, curLang)
                : p;
            const displayRange = (locP && locP.range !== undefined) ? locP.range : (p.range || '');
            const displayDuration = (locP && locP.duration !== undefined) ? locP.duration : (p.duration || '');
            const displayTrigger = (locP && locP.trigger !== undefined) ? locP.trigger : (p.trigger || '');
            const displayEffect = (locP && locP.effect !== undefined) ? locP.effect : (p.effect || '');

            return `
            <div class="power-item" data-index="${idx}">
                <div class="form-group">
                    <label class="form-label">${escapeHtml(lblName)}</label>
                    <input type="text" class="form-input power-name" value="${escapeHtml(p.name || '')}" placeholder="${escapeHtml(phName)}">
                </div>
                <div class="form-group">
                    <label class="form-label">${escapeHtml(lblSet)}</label>
                    <select class="form-select power-set">
                        ${MMRPG_RULES.POWER_SETS.map(set => {
                            const isSel = (cleanSet === set || p.set === set);
                            return `<option value="${escapeHtml(set)}" ${isSel ? 'selected' : ''}>${escapeHtml(set)}</option>`;
                        }).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">${escapeHtml(lblAction)}</label>
                    <select class="form-select power-action">
                        ${MMRPG_RULES.ACTION_TYPES.map(act => {
                            const locAct = (typeof MMRPG_COMPENDIUM !== 'undefined' && MMRPG_COMPENDIUM.getLocalizedAction) ? MMRPG_COMPENDIUM.getLocalizedAction(act, curLang) : act;
                            return `<option value="${escapeHtml(act)}" ${p.action === act ? 'selected' : ''}>${escapeHtml(locAct)}</option>`;
                        }).join('')}
                        <option value="Permanent" ${p.action === 'Permanent' ? 'selected' : ''}>${(typeof MMRPG_COMPENDIUM !== 'undefined' && MMRPG_COMPENDIUM.getLocalizedAction) ? MMRPG_COMPENDIUM.getLocalizedAction('Permanent', curLang) : 'Permanent'}</option>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">${escapeHtml(lblCost)}</label>
                    <input type="number" class="form-input power-cost" value="${p.cost || 0}" min="0" max="100">
                </div>
                <div class="form-group">
                    <label class="form-label">${escapeHtml(lblRange)}</label>
                    <input type="text" class="form-input power-range" value="${escapeHtml(displayRange)}" placeholder="${escapeHtml(phRange)}">
                </div>
                <div style="display: flex; gap: 4px; align-items: center; justify-content: flex-end;">
                    <button class="btn btn-secondary btn-sm btn-move-power-up" data-index="${idx}" title="${escapeHtml(titleUp)}" ${idx === 0 ? 'disabled style="opacity: 0.35; cursor: not-allowed;"' : ''}>▲</button>
                    <button class="btn btn-secondary btn-sm btn-move-power-down" data-index="${idx}" title="${escapeHtml(titleDown)}" ${idx === character.powers.length - 1 ? 'disabled style="opacity: 0.35; cursor: not-allowed;"' : ''}>▼</button>
                    <button class="btn btn-danger btn-sm btn-delete-power" title="${escapeHtml(titleDel)}">✕</button>
                </div>
                <div class="power-extra-row">
                    <div class="form-group">
                        <label class="form-label">${escapeHtml(lblDuration)}</label>
                        <input type="text" class="form-input power-duration" value="${escapeHtml(displayDuration)}" placeholder="${escapeHtml(phDuration)}">
                    </div>
                    <div class="form-group">
                        <label class="form-label">${escapeHtml(lblTrigger)}</label>
                        <input type="text" class="form-input power-trigger" value="${escapeHtml(displayTrigger)}" placeholder="${escapeHtml(phTrigger)}">
                    </div>
                </div>
                <div class="power-desc-full">
                    <label class="form-label" style="margin-bottom: 3px; display: block;">${escapeHtml(lblDesc)}</label>
                    <textarea class="form-input form-textarea power-effect" rows="3" style="width: 100%;" placeholder="${escapeHtml(phDesc)}">${escapeHtml(displayEffect)}</textarea>
                </div>
            </div>
            `;
        }).join('');

        elements.powersList.querySelectorAll('.power-item').forEach(item => {
            const idx = parseInt(item.dataset.index, 10);
            item.querySelector('.power-name').addEventListener('input', e => { character.powers[idx].name = e.target.value; renderAll(false); });
            item.querySelector('.power-name').addEventListener('blur', () => {
                sortCharacterEntries();
                renderPowers();
                updatePrintSheet();
                saveCharacterLocally();
            });
            item.querySelector('.power-set').addEventListener('change', e => {
                character.powers[idx].set = e.target.value;
                sortCharacterEntries();
                renderAll(true);
            });
            item.querySelector('.power-action').addEventListener('change', e => { character.powers[idx].action = e.target.value; saveCharacterLocally(); updatePrintSheet(); });
            item.querySelector('.power-cost').addEventListener('input', e => { character.powers[idx].cost = parseInt(e.target.value, 10) || 0; saveCharacterLocally(); updatePrintSheet(); });
            item.querySelector('.power-range').addEventListener('input', e => { character.powers[idx].range = e.target.value; saveCharacterLocally(); updatePrintSheet(); });
            item.querySelector('.power-duration').addEventListener('input', e => { character.powers[idx].duration = e.target.value; saveCharacterLocally(); updatePrintSheet(); });
            item.querySelector('.power-trigger').addEventListener('input', e => { character.powers[idx].trigger = e.target.value; saveCharacterLocally(); updatePrintSheet(); });
            item.querySelector('.power-effect').addEventListener('input', e => { character.powers[idx].effect = e.target.value; saveCharacterLocally(); updatePrintSheet(); });
            
            const btnMoveUp = item.querySelector('.btn-move-power-up');
            if (btnMoveUp) {
                btnMoveUp.addEventListener('click', () => {
                    if (idx > 0) {
                        const temp = character.powers[idx];
                        character.powers[idx] = character.powers[idx - 1];
                        character.powers[idx - 1] = temp;
                        renderPowers();
                        updatePrintSheet();
                        saveCharacterLocally();
                    }
                });
            }
            const btnMoveDown = item.querySelector('.btn-move-power-down');
            if (btnMoveDown) {
                btnMoveDown.addEventListener('click', () => {
                    if (idx < character.powers.length - 1) {
                        const temp = character.powers[idx];
                        character.powers[idx] = character.powers[idx + 1];
                        character.powers[idx + 1] = temp;
                        renderPowers();
                        updatePrintSheet();
                        saveCharacterLocally();
                    }
                });
            }

            item.querySelector('.btn-delete-power').addEventListener('click', () => {
                character.powers.splice(idx, 1);
                renderAll();
                showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_power_removed') : "Kraft entfernt.");
            });
        });
    }

    if (elements.btnAddPower) {
        elements.btnAddPower.addEventListener('click', () => {
            if (ruleCompliance) {
                const limits = MMRPG_RULES.calculateRuleLimits(character);
                if (limits.actualPowers >= limits.allowedPowers) {
                    showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_max_powers', { actual: limits.actualPowers, allowed: limits.allowedPowers }) : `Maximale Anzahl an Kräften erreicht: ${limits.actualPowers} von ${limits.allowedPowers}.`);
                    return;
                }
            }
            const defaultPowName = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('default_new_power') : 'Neue Kraft';
            character.powers.push({
                id: 'pow-' + Date.now(),
                name: defaultPowName,
                set: MMRPG_RULES.POWER_SETS[0],
                action: MMRPG_RULES.ACTION_TYPES[0],
                cost: 0,
                range: '',
                duration: 'Instant',
                trigger: '',
                effect: ''
            });
            renderPowers();
            renderTraits();
            renderAll(false);
            const powerItems = elements.powersList.querySelectorAll('.power-item');
            const lastPowerItem = powerItems.length ? powerItems[powerItems.length - 1] : null;
            if (lastPowerItem) lastPowerItem.classList.add('item-newly-added');
            showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_power_added') : "Kraft hinzugefügt.");
            
            const targetInput = lastPowerItem ? lastPowerItem.querySelector('.power-name') : null;
            if (targetInput) {
                targetInput.focus();
                targetInput.select();
            }
        });
    }

    // -------------------------------------------------------------------------
    // 6. Traits & Tags rendern & verwalten
    // -------------------------------------------------------------------------
    function renderTraits() {
        const limits = MMRPG_RULES.calculateRuleLimits(character);
        if (elements.traitCountBadge) {
            const freeLabel = i18nText('traits_free_suffix_label', null, 'Origin/Beruf');
            const freeSuffix = limits.freeTraits > 0 ? ` (+${limits.freeTraits} ${freeLabel})` : '';
            elements.traitCountBadge.textContent = ruleCompliance ? `${limits.actualBudgetTraits} / ${limits.allowedTraits}${freeSuffix}` : limits.actualTraits;
        }

        if (!character.traits || character.traits.length === 0) {
            const emptyTraits = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('empty_traits_editor') : 'Keine Traits eingetragen.';
            elements.traitsList.innerHTML = `<div class="empty-state">${emptyTraits}</div>`;
            return;
        }

        const phName = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('ph_trait_name') : 'Trait-Name';
        const phDesc = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('ph_trait_desc') : 'Beschreibung/Regel des Traits...';
        const titleDel = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('btn_delete_trait_title') : 'Trait entfernen';
        const titleUp = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('btn_move_up') : 'Nach oben verschieben';
        const titleDown = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('btn_move_down') : 'Nach unten verschieben';

        const curLang = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.currentLang : 'de';

        elements.traitsList.innerHTML = character.traits.map((t, idx) => {
            const locT = (typeof MMRPG_COMPENDIUM !== 'undefined' && MMRPG_COMPENDIUM.getLocalizedTrait)
                ? MMRPG_COMPENDIUM.getLocalizedTrait(t, curLang)
                : t;
            const displayDesc = (locT && locT.description !== undefined) ? locT.description : (t.description || '');
            const sourceBadgeHtml = (t.autoSource === 'origin' || t.autoSource === 'occupation')
                ? `<div style="margin-bottom: 4px;"><span class="auto-source-badge source-${t.autoSource}">${escapeHtml(i18nText(t.autoSource === 'origin' ? 'badge_origin_grant' : 'badge_occupation_grant'))}</span></div>`
                : '';
            const isSurprisingPower = /^surprising\s+power$/i.test((t.name || '').trim());
            const phSurprising = i18nText('ph_surprising_power_detail', null, 'Gewählte Kraft / Zusatzinfo...');
            return `
            <div class="trait-item">
                <div style="flex: 1;">
                    ${sourceBadgeHtml}
                    <input type="text" class="form-input trait-name" value="${escapeHtml(t.name || '')}" placeholder="${escapeHtml(phName)}" style="font-weight: bold; margin-bottom: 4px;">
                    ${isSurprisingPower ? `
                    <div class="trait-custom-detail-row">
                        <input type="text" class="form-input trait-custom-detail" value="${escapeHtml(t.customDetail || '')}" placeholder="${escapeHtml(phSurprising)}">
                    </div>
                    ` : ''}
                    <textarea class="form-input form-textarea trait-desc" rows="4" placeholder="${escapeHtml(phDesc)}">${escapeHtml(displayDesc)}</textarea>
                </div>
                <div style="display: flex; flex-direction: column; gap: 4px; align-items: flex-end;">
                    <div style="display: flex; gap: 3px;">
                        <button class="btn btn-secondary btn-sm btn-move-trait-up" data-index="${idx}" title="${escapeHtml(titleUp)}" ${idx === 0 ? 'disabled style="opacity: 0.35; cursor: not-allowed;"' : ''}>▲</button>
                        <button class="btn btn-secondary btn-sm btn-move-trait-down" data-index="${idx}" title="${escapeHtml(titleDown)}" ${idx === character.traits.length - 1 ? 'disabled style="opacity: 0.35; cursor: not-allowed;"' : ''}>▼</button>
                    </div>
                    <button class="btn btn-danger btn-sm btn-delete-trait" data-index="${idx}" title="${escapeHtml(titleDel)}">✕</button>
                </div>
            </div>
            `;
        }).join('');

        elements.traitsList.querySelectorAll('.trait-name').forEach((input, idx) => {
            input.addEventListener('input', e => {
                const wasSurprising = /^surprising\s+power$/i.test((character.traits[idx].name || '').trim());
                character.traits[idx].name = e.target.value;
                const isNowSurprising = /^surprising\s+power$/i.test((e.target.value || '').trim());
                if (wasSurprising !== isNowSurprising) {
                    renderTraits();
                }
                renderAll(false);
            });
            input.addEventListener('blur', () => {
                sortCharacterEntries();
                renderTraits();
                updatePrintSheet();
                saveCharacterLocally();
            });
        });
        elements.traitsList.querySelectorAll('.trait-custom-detail').forEach(input => {
            const itemEl = input.closest('.trait-item');
            const idx = Array.from(elements.traitsList.querySelectorAll('.trait-item')).indexOf(itemEl);
            if (idx >= 0) {
                input.addEventListener('input', e => {
                    character.traits[idx].customDetail = e.target.value;
                    saveCharacterLocally();
                    updatePrintSheet();
                });
            }
        });
        elements.traitsList.querySelectorAll('.trait-desc').forEach((input, idx) => {
            input.addEventListener('input', e => { character.traits[idx].description = e.target.value; saveCharacterLocally(); updatePrintSheet(); });
        });
        
        elements.traitsList.querySelectorAll('.btn-move-trait-up').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.index, 10);
                if (idx > 0) {
                    const temp = character.traits[idx];
                    character.traits[idx] = character.traits[idx - 1];
                    character.traits[idx - 1] = temp;
                    renderTraits();
                    updatePrintSheet();
                    saveCharacterLocally();
                }
            });
        });
        elements.traitsList.querySelectorAll('.btn-move-trait-down').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.index, 10);
                if (idx < character.traits.length - 1) {
                    const temp = character.traits[idx];
                    character.traits[idx] = character.traits[idx + 1];
                    character.traits[idx + 1] = temp;
                    renderTraits();
                    updatePrintSheet();
                    saveCharacterLocally();
                }
            });
        });

        elements.traitsList.querySelectorAll('.btn-delete-trait').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.index, 10);
                character.traits.splice(idx, 1);
                renderAll();
                showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_trait_removed') : "Trait entfernt.");
            });
        });
    }

    if (elements.btnAddTrait) {
        elements.btnAddTrait.addEventListener('click', () => {
            if (ruleCompliance) {
                const limits = MMRPG_RULES.calculateRuleLimits(character);
                if (limits.actualBudgetTraits >= limits.allowedTraits) {
                    showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_max_traits', { actual: limits.actualBudgetTraits, allowed: limits.allowedTraits }) : `Maximale Anzahl an Traits erreicht: ${limits.actualBudgetTraits} von ${limits.allowedTraits}.`);
                    return;
                }
            }
            if (!character.traits) character.traits = [];
            const defaultTraitName = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('default_new_trait') : 'Neuer Trait';
            character.traits.push({ id: 'tr-' + Date.now(), name: defaultTraitName, description: '' });
            renderTraits();
            renderPowers();
            renderAll(false);
            const traitItems = elements.traitsList.querySelectorAll('.trait-item');
            const lastTraitItem = traitItems.length ? traitItems[traitItems.length - 1] : null;
            if (lastTraitItem) lastTraitItem.classList.add('item-newly-added');
            showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_trait_added') : "Trait hinzugefügt.");

            const targetTraitInput = lastTraitItem ? lastTraitItem.querySelector('.trait-name') : null;
            if (targetTraitInput) {
                targetTraitInput.focus();
                targetTraitInput.select();
            }
        });
    }

    function findMentorTagIndex() {
        if (!Array.isArray(character.tags)) return -1;
        return character.tags.findIndex(tag => /^mentor(?::\s*.*)?$/i.test(String(tag || '').trim()));
    }

    function syncMentorTagUI() {
        if (!elements.mentorTagEditor || !elements.mentorNameInput) return;
        const idx = findMentorTagIndex();
        if (idx === -1) {
            elements.mentorTagEditor.style.display = 'none';
            if (document.activeElement !== elements.mentorNameInput) {
                elements.mentorNameInput.value = '';
            }
            return;
        }
        elements.mentorTagEditor.style.display = 'flex';
        if (document.activeElement !== elements.mentorNameInput) {
            const match = String(character.tags[idx] || '').trim().match(/^mentor(?::\s*(.*))?$/i);
            elements.mentorNameInput.value = (match && match[1]) ? match[1].trim() : '';
        }
    }

    function renderTags() {
        if (!character.tags) character.tags = [];
        if (!character.autoTagSources || typeof character.autoTagSources !== 'object') character.autoTagSources = {};
        syncMentorTagUI();
        if (character.tags.length === 0) {
            const emptyTags = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('empty_tags_editor') : 'Keine Tags hinzugefügt.';
            elements.tagsList.innerHTML = `<div style="font-size: 0.8rem; color: var(--text-dim); padding: 4px 0;">${escapeHtml(emptyTags)}</div>`;
            return;
        }

        elements.tagsList.innerHTML = character.tags.map((tag, idx) => {
            const src = character.autoTagSources[tag];
            const srcChip = (src === 'origin' || src === 'occupation')
                ? `<span class="tag-source-chip source-${src}">${escapeHtml(i18nText(src === 'origin' ? 'badge_origin_grant' : 'badge_occupation_grant'))}</span>`
                : '';
            return `
            <span class="tag-pill">
                ${srcChip}
                ${escapeHtml(tag)}
                <span class="remove-btn" data-index="${idx}" title="✕">✕</span>
            </span>
        `;
        }).join('');

        elements.tagsList.querySelectorAll('.remove-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.index, 10);
                const removedTag = character.tags[idx];
                if (removedTag && character.autoTagSources) {
                    delete character.autoTagSources[removedTag];
                }
                character.tags.splice(idx, 1);
                renderAll(true);
            });
        });
    }

    function addTag() {
        if (!elements.tagInput) return;
        const val = elements.tagInput.value.trim();
        if (val) {
            if (!character.tags) character.tags = [];
            const isMentor = /^mentor(?::\s*(.*))?$/i.test(val);
            if (isMentor) {
                const mMatch = val.match(/^mentor(?::\s*(.*))?$/i);
                const mName = (mMatch && mMatch[1]) ? mMatch[1].trim() : '';
                const existingIdx = findMentorTagIndex();
                const formatted = mName ? `Mentor: ${mName}` : 'Mentor';
                if (existingIdx >= 0) {
                    const prevTag = character.tags[existingIdx];
                    if (character.autoTagSources && character.autoTagSources[prevTag]) {
                        character.autoTagSources[formatted] = character.autoTagSources[prevTag];
                        if (prevTag !== formatted) delete character.autoTagSources[prevTag];
                    }
                    character.tags[existingIdx] = formatted;
                } else {
                    character.tags.push(formatted);
                }
            } else {
                character.tags.push(val);
            }
            elements.tagInput.value = '';
            sortCharacterEntries();
            renderAll(true);
            if (isMentor && elements.mentorNameInput && !val.includes(':')) {
                elements.mentorNameInput.focus();
            }
        }
    }

    if (elements.btnAddTag) {
        elements.btnAddTag.addEventListener('click', addTag);
    }
    if (elements.tagInput) {
        elements.tagInput.addEventListener('keydown', e => {
            if (e.key === 'Enter') {
                e.preventDefault();
                addTag();
            }
        });
    }

    if (elements.mentorNameInput) {
        elements.mentorNameInput.addEventListener('input', e => {
            if (!character.tags) character.tags = [];
            const mentorName = e.target.value.trim();
            const newTagVal = mentorName ? `Mentor: ${mentorName}` : 'Mentor';
            const existingIdx = findMentorTagIndex();
            if (existingIdx >= 0) {
                const prevTag = character.tags[existingIdx];
                if (character.autoTagSources && character.autoTagSources[prevTag]) {
                    character.autoTagSources[newTagVal] = character.autoTagSources[prevTag];
                    if (prevTag !== newTagVal) delete character.autoTagSources[prevTag];
                }
                character.tags[existingIdx] = newTagVal;
            } else {
                character.tags.push(newTagVal);
            }
            renderTags();
            updatePrintSheet();
            saveCharacterLocally();
        });
        elements.mentorNameInput.addEventListener('blur', () => {
            sortCharacterEntries();
            renderTags();
            updatePrintSheet();
            saveCharacterLocally();
        });
    }

    // -------------------------------------------------------------------------
    // 6b. Team-Up Powers / Team-Up Maneuvers rendern & verwalten
    // -------------------------------------------------------------------------
    function renderTeamUpPowers() {
        if (!Array.isArray(character.teamUpPowers)) character.teamUpPowers = [];
        if (elements.teamUpCountBadge) {
            elements.teamUpCountBadge.textContent = character.teamUpPowers.length;
        }
        if (!elements.teamUpPowersList) return;

        if (character.teamUpPowers.length === 0) {
            const emptyMsg = i18nText('empty_teamup_editor', null, 'Noch keine Team-Up Powers eingetragen.');
            elements.teamUpPowersList.innerHTML = `<div class="empty-state">${emptyMsg}</div>`;
            return;
        }

        const lblName = i18nText('lbl_teamup_name', null, 'Team-Up Name');
        const phName = i18nText('ph_teamup_name', null, 'z.B. Fastball Special...');
        const lblPrereq = i18nText('lbl_teamup_prereq', null, 'Voraussetzung / Partner');
        const phPrereq = i18nText('ph_teamup_prereq', null, 'z.B. Rank 2, 2+ Helden...');
        const lblCost = i18nText('lbl_teamup_cost', null, 'Fokus-Kosten');
        const lblDesc = i18nText('lbl_teamup_desc', null, 'Beschreibung / Effekt');
        const phDesc = i18nText('ph_teamup_desc', null, 'Ablauf, Kombinationseffekt, Bedingungen...');
        const titleDel = i18nText('btn_delete_teamup_title', null, 'Team-Up Power entfernen');
        const titleUp = i18nText('btn_move_up', null, 'Nach oben verschieben');
        const titleDown = i18nText('btn_move_down', null, 'Nach unten verschieben');

        elements.teamUpPowersList.innerHTML = character.teamUpPowers.map((tp, idx) => `
            <div class="teamup-item" data-index="${idx}">
                <div class="form-group">
                    <label class="form-label">${escapeHtml(lblName)}</label>
                    <input type="text" class="form-input teamup-name" value="${escapeHtml(tp.name || '')}" placeholder="${escapeHtml(phName)}">
                </div>
                <div class="form-group">
                    <label class="form-label">${escapeHtml(lblPrereq)}</label>
                    <input type="text" class="form-input teamup-prereq" value="${escapeHtml(tp.prerequisites || '')}" placeholder="${escapeHtml(phPrereq)}">
                </div>
                <div class="form-group">
                    <label class="form-label">${escapeHtml(lblCost)}</label>
                    <input type="number" class="form-input teamup-cost" value="${tp.cost || 0}" min="0" max="100">
                </div>
                <div style="display: flex; gap: 4px; align-items: center; justify-content: flex-end;">
                    <button class="btn btn-secondary btn-sm btn-move-teamup-up" data-index="${idx}" title="${escapeHtml(titleUp)}" ${idx === 0 ? 'disabled style="opacity: 0.35; cursor: not-allowed;"' : ''}>▲</button>
                    <button class="btn btn-secondary btn-sm btn-move-teamup-down" data-index="${idx}" title="${escapeHtml(titleDown)}" ${idx === character.teamUpPowers.length - 1 ? 'disabled style="opacity: 0.35; cursor: not-allowed;"' : ''}>▼</button>
                    <button class="btn btn-danger btn-sm btn-delete-teamup" data-index="${idx}" title="${escapeHtml(titleDel)}">✕</button>
                </div>
                <div class="power-desc-full">
                    <label class="form-label" style="margin-bottom: 3px; display: block;">${escapeHtml(lblDesc)}</label>
                    <textarea class="form-input form-textarea teamup-effect" rows="3" style="width: 100%;" placeholder="${escapeHtml(phDesc)}">${escapeHtml(tp.effect || '')}</textarea>
                </div>
            </div>
        `).join('');

        elements.teamUpPowersList.querySelectorAll('.teamup-item').forEach(item => {
            const idx = parseInt(item.dataset.index, 10);
            item.querySelector('.teamup-name').addEventListener('input', e => { character.teamUpPowers[idx].name = e.target.value; saveCharacterLocally(); updatePrintSheet(); });
            item.querySelector('.teamup-prereq').addEventListener('input', e => { character.teamUpPowers[idx].prerequisites = e.target.value; saveCharacterLocally(); updatePrintSheet(); });
            item.querySelector('.teamup-cost').addEventListener('input', e => { character.teamUpPowers[idx].cost = parseInt(e.target.value, 10) || 0; saveCharacterLocally(); updatePrintSheet(); });
            item.querySelector('.teamup-effect').addEventListener('input', e => { character.teamUpPowers[idx].effect = e.target.value; saveCharacterLocally(); updatePrintSheet(); });

            const btnUp = item.querySelector('.btn-move-teamup-up');
            if (btnUp) {
                btnUp.addEventListener('click', () => {
                    if (idx > 0) {
                        const tmp = character.teamUpPowers[idx];
                        character.teamUpPowers[idx] = character.teamUpPowers[idx - 1];
                        character.teamUpPowers[idx - 1] = tmp;
                        renderTeamUpPowers();
                        saveCharacterLocally();
                        updatePrintSheet();
                    }
                });
            }
            const btnDown = item.querySelector('.btn-move-teamup-down');
            if (btnDown) {
                btnDown.addEventListener('click', () => {
                    if (idx < character.teamUpPowers.length - 1) {
                        const tmp = character.teamUpPowers[idx];
                        character.teamUpPowers[idx] = character.teamUpPowers[idx + 1];
                        character.teamUpPowers[idx + 1] = tmp;
                        renderTeamUpPowers();
                        saveCharacterLocally();
                        updatePrintSheet();
                    }
                });
            }
            item.querySelector('.btn-delete-teamup').addEventListener('click', () => {
                character.teamUpPowers.splice(idx, 1);
                renderTeamUpPowers();
                saveCharacterLocally();
                updatePrintSheet();
                showToast(i18nText('toast_teamup_removed', null, 'Team-Up Power entfernt.'));
            });
        });
    }

    if (elements.btnAddTeamUp) {
        elements.btnAddTeamUp.addEventListener('click', () => {
            if (!Array.isArray(character.teamUpPowers)) character.teamUpPowers = [];
            character.teamUpPowers.push({
                id: 'teamup-' + Date.now(),
                name: i18nText('default_new_teamup', null, 'Neues Team-Up Power'),
                prerequisites: '',
                cost: 5,
                effect: ''
            });
            renderTeamUpPowers();
            saveCharacterLocally();
            updatePrintSheet();
            const items = elements.teamUpPowersList ? elements.teamUpPowersList.querySelectorAll('.teamup-item') : [];
            const lastItem = items.length ? items[items.length - 1] : null;
            if (lastItem) {
                lastItem.classList.add('item-newly-added');
                const firstInp = lastItem.querySelector('.teamup-name');
                if (firstInp) {
                    firstInp.focus();
                    firstInp.select();
                }
            }
            showToast(i18nText('toast_teamup_added', null, 'Team-Up Power hinzugefügt.'));
        });
    }

    // -------------------------------------------------------------------------
    // 7. Live Event Listener für alle Standard-Eingaben
    // -------------------------------------------------------------------------
    const textBindings = [
        { el: elements.charName, prop: 'name' },
        { el: elements.realName, prop: 'realName' },
        { el: elements.playerName, prop: 'player' },
        { el: elements.height, prop: 'height' },
        { el: elements.weight, prop: 'weight' },
        { el: elements.gender, prop: 'gender' },
        { el: elements.eyes, prop: 'eyes' },
        { el: elements.hair, prop: 'hair' },
        { el: elements.size, prop: 'size' },
        { el: elements.distFeatures, prop: 'distinguishingFeatures' },
        { el: elements.identity, prop: 'identity' },
        { el: elements.base, prop: 'base' },
        { el: elements.teams, prop: 'teams' },
        { el: elements.drHealth, prop: 'damageReductionHealth' },
        { el: elements.drFocus, prop: 'damageReductionFocus' },
        { el: elements.history, prop: 'history' },
        { el: elements.personality, prop: 'personality' },
        { el: elements.notes, prop: 'notes' }
    ];

    function syncOriginArray() {
        const cleanOrigins = Array.isArray(character.origins)
            ? character.origins.map(s => String(s || '').trim()).filter(Boolean)
            : [];
        character.origin = cleanOrigins[0] || '';
        character.origin2 = cleanOrigins[1] || '';

        const cleanOccs = Array.isArray(character.occupations)
            ? character.occupations.map(s => String(s || '').trim()).filter(Boolean)
            : [];
        character.occupation = cleanOccs[0] || '';
    }

    function syncOriginOccupationGrants() {
        if (typeof MMRPG_RULES === 'undefined' || !MMRPG_RULES.getOriginGrants || !MMRPG_RULES.getOccupationGrants) return;
        syncOriginArray();
        if (!Array.isArray(character.traits)) character.traits = [];
        if (!Array.isArray(character.tags)) character.tags = [];
        if (!character.autoTagSources || typeof character.autoTagSources !== 'object') character.autoTagSources = {};

        const originGrants = MMRPG_RULES.getOriginGrants(character.origins);
        const occGrants = MMRPG_RULES.getOccupationGrants(character.occupations);

        const desiredOriginTraits = new Set((originGrants.traits || []).map(s => s.trim().toLowerCase()));
        const desiredOccTraits = new Set((occGrants.traits || []).map(s => s.trim().toLowerCase()));

        // Alte Auto-Traits aufräumen (manuelle Traits ohne autoSource bleiben unberührt)
        character.traits = character.traits.filter(t => {
            if (!t || !t.autoSource) return true;
            const norm = (t.name || '').trim().toLowerCase();
            if (t.autoSource === 'origin') {
                if (desiredOriginTraits.has(norm)) return true;
                if (desiredOccTraits.has(norm)) { t.autoSource = 'occupation'; return true; }
                return false;
            }
            if (t.autoSource === 'occupation') {
                if (desiredOccTraits.has(norm)) return true;
                if (desiredOriginTraits.has(norm)) { t.autoSource = 'origin'; return true; }
                return false;
            }
            return true;
        });

        const addGrantTraits = (names, source) => {
            names.forEach(traitName => {
                const norm = traitName.trim().toLowerCase();
                const exists = character.traits.some(t => (t.name || '').trim().toLowerCase() === norm);
                if (exists) return;
                let desc = '';
                if (typeof MMRPG_COMPENDIUM !== 'undefined' && Array.isArray(MMRPG_COMPENDIUM.TRAITS)) {
                    const comp = MMRPG_COMPENDIUM.TRAITS.find(ct => (ct.name || '').trim().toLowerCase() === norm);
                    if (comp) {
                        const curLang = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.currentLang : 'de';
                        const loc = (typeof MMRPG_COMPENDIUM.getLocalizedTrait === 'function')
                            ? MMRPG_COMPENDIUM.getLocalizedTrait(comp, curLang)
                            : comp;
                        desc = (loc && loc.description) || comp.description || '';
                    }
                }
                character.traits.push({
                    id: 'tr-auto-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
                    name: traitName,
                    description: desc,
                    autoSource: source
                });
            });
        };

        addGrantTraits(originGrants.traits || [], 'origin');
        addGrantTraits(occGrants.traits || [], 'occupation');

        const isMentorTag = (val) => /^mentor(?::\s*.*)?$/i.test(String(val || '').trim());
        const desiredOriginTags = new Set((originGrants.tags || []).map(s => s.trim().toLowerCase()));
        const desiredOccTags = new Set((occGrants.tags || []).map(s => s.trim().toLowerCase()));

        character.tags = character.tags.filter(tag => {
            const src = character.autoTagSources[tag];
            if (!src) return true;
            const norm = isMentorTag(tag) ? 'mentor' : String(tag || '').trim().toLowerCase();
            if (src === 'origin') {
                if (desiredOriginTags.has(norm)) return true;
                if (desiredOccTags.has(norm)) { character.autoTagSources[tag] = 'occupation'; return true; }
                delete character.autoTagSources[tag];
                return false;
            }
            if (src === 'occupation') {
                if (desiredOccTags.has(norm)) return true;
                if (desiredOriginTags.has(norm)) { character.autoTagSources[tag] = 'origin'; return true; }
                delete character.autoTagSources[tag];
                return false;
            }
            return true;
        });

        Object.keys(character.autoTagSources).forEach(k => {
            if (!character.tags.includes(k)) delete character.autoTagSources[k];
        });

        const addGrantTags = (tagNames, source) => {
            tagNames.forEach(tagName => {
                const norm = isMentorTag(tagName) ? 'mentor' : tagName.trim().toLowerCase();
                const exists = character.tags.some(t => {
                    const tNorm = isMentorTag(t) ? 'mentor' : String(t || '').trim().toLowerCase();
                    return tNorm === norm;
                });
                if (exists) return;
                character.tags.push(tagName);
                character.autoTagSources[tagName] = source;
            });
        };

        addGrantTags(originGrants.tags || [], 'origin');
        addGrantTags(occGrants.tags || [], 'occupation');
    }

    textBindings.forEach(binding => {
        if (binding.el) {
            binding.el.addEventListener('input', e => {
                character[binding.prop] = e.target.value;
                if (binding.prop === 'origin' || binding.prop === 'origin2' || binding.prop === 'occupation') {
                    syncOriginOccupationGrants();
                    renderAll();
                    return;
                }
                if (binding.prop === 'size' || binding.prop === 'damageReductionHealth' || binding.prop === 'damageReductionFocus') {
                    renderAll(false);
                    return;
                }
                saveCharacterLocally();
                if (binding.prop === 'name') {
                    updateActiveRosterOptionLabel();
                }
                updatePrintSheet();
            });
        }
    });

    if (elements.btnAddOrigin) {
        elements.btnAddOrigin.addEventListener('click', () => {
            if (!Array.isArray(character.origins)) character.origins = [];
            character.origins.push('');
            renderOriginsEditor();
            const inputs = elements.originsListEditor ? elements.originsListEditor.querySelectorAll('.multi-field-input') : [];
            if (inputs.length) inputs[inputs.length - 1].focus();
        });
    }

    if (elements.btnAddOccupation) {
        elements.btnAddOccupation.addEventListener('click', () => {
            if (!Array.isArray(character.occupations)) character.occupations = [];
            character.occupations.push('');
            renderOccupationsEditor();
            const inputs = elements.occupationsListEditor ? elements.occupationsListEditor.querySelectorAll('.multi-field-input') : [];
            if (inputs.length) inputs[inputs.length - 1].focus();
        });
    }

    // Rang & Karma
    if (elements.rank) {
        elements.rank.addEventListener('change', e => {
            character.rank = parseInt(e.target.value, 10) || 1;
            if (ruleCompliance) {
                const rankLimits = MMRPG_RULES.RANK_INFO[character.rank] || MMRPG_RULES.RANK_INFO[1];
                ['melee', 'agility', 'resilience', 'vigilance', 'ego', 'logic'].forEach(k => {
                    if (character.abilities[k] > rankLimits.maxAbility) {
                        character.abilities[k] = rankLimits.maxAbility;
                    }
                    if (character.abilities[k] < -3) {
                        character.abilities[k] = -3;
                    }
                });
            }
            renderAll();
            updateActiveRosterOptionLabel();
        });
    }

    if (elements.karma) {
        elements.karma.addEventListener('input', e => {
            const raw = e.target.value.trim();
            if (raw === '' || raw === '-') return;
            const parsed = parseInt(raw, 10);
            character.karmaManualOverride = true;
            character.karma = isNaN(parsed) ? 0 : Math.max(0, parsed);
            if (elements.btnResetKarma) elements.btnResetKarma.style.display = 'inline-flex';
            saveCharacterLocally();
            updatePrintSheet();
        });
        elements.karma.addEventListener('blur', e => {
            const raw = e.target.value.trim();
            if (raw === '') {
                character.karmaManualOverride = false;
                delete character.karma;
                renderAll(false);
                return;
            }
            const parsed = parseInt(raw, 10);
            const finalVal = isNaN(parsed) ? 0 : Math.max(0, parsed);
            character.karmaManualOverride = true;
            character.karma = finalVal;
            e.target.value = finalVal;
            renderAll(false);
        });
    }

    if (elements.btnResetKarma) {
        elements.btnResetKarma.addEventListener('click', () => {
            character.karmaManualOverride = false;
            delete character.karma;
            renderAll(false);
        });
    }

    // Manuelle Überschreibung für Health, Focus & Initiative (aktiv wenn Regeln deaktiviert)
    if (elements.healthMaxInput) {
        elements.healthMaxInput.addEventListener('input', e => {
            if (ruleCompliance) return;
            const raw = e.target.value.trim();
            if (raw === '') return;
            const parsed = parseInt(raw, 10);
            if (!isNaN(parsed)) {
                character.healthManualOverride = true;
                character.manualHealth = Math.max(0, parsed);
                renderAll(false);
            }
        });
        elements.healthMaxInput.addEventListener('blur', e => {
            if (ruleCompliance) return;
            if (e.target.value.trim() === '') {
                character.healthManualOverride = false;
                character.manualHealth = null;
                renderAll(false);
            }
        });
    }
    if (elements.btnResetHealth) {
        elements.btnResetHealth.addEventListener('click', () => {
            character.healthManualOverride = false;
            character.manualHealth = null;
            renderAll(false);
        });
    }

    if (elements.focusMaxInput) {
        elements.focusMaxInput.addEventListener('input', e => {
            if (ruleCompliance) return;
            const raw = e.target.value.trim();
            if (raw === '') return;
            const parsed = parseInt(raw, 10);
            if (!isNaN(parsed)) {
                character.focusManualOverride = true;
                character.manualFocus = Math.max(0, parsed);
                renderAll(false);
            }
        });
        elements.focusMaxInput.addEventListener('blur', e => {
            if (ruleCompliance) return;
            if (e.target.value.trim() === '') {
                character.focusManualOverride = false;
                character.manualFocus = null;
                renderAll(false);
            }
        });
    }
    if (elements.btnResetFocus) {
        elements.btnResetFocus.addEventListener('click', () => {
            character.focusManualOverride = false;
            character.manualFocus = null;
            renderAll(false);
        });
    }

    if (elements.initiativeBaseInput) {
        elements.initiativeBaseInput.addEventListener('input', e => {
            if (ruleCompliance) return;
            const raw = e.target.value.trim();
            if (raw === '' || raw === '-') return;
            const parsed = parseInt(raw, 10);
            if (!isNaN(parsed)) {
                character.initiativeManualOverride = true;
                character.manualInitiative = parsed;
                renderAll(false);
            }
        });
        elements.initiativeBaseInput.addEventListener('blur', e => {
            if (ruleCompliance) return;
            const raw = e.target.value.trim();
            if (raw === '' || raw === '-') {
                character.initiativeManualOverride = false;
                character.manualInitiative = null;
                renderAll(false);
            }
        });
    }
    if (elements.btnResetInitiative) {
        elements.btnResetInitiative.addEventListener('click', () => {
            character.initiativeManualOverride = false;
            character.manualInitiative = null;
            renderAll(false);
        });
    }

    if (elements.initiativeEdge) {
        elements.initiativeEdge.addEventListener('change', e => {
            character.initiativeEdge = e.target.checked;
            renderAll();
        });
    }

    // Geschwindigkeiten (0 explizit erlaubt, z.B. Swim: 0; sonst automatisch nach MMRPG 616 berechnet)
    const bindSpeedInput = (el, prop) => {
        if (!el) return;
        el.addEventListener('input', e => {
            const raw = e.target.value.trim();
            if (raw === '' || raw === '-') return;
            const parsed = parseInt(raw, 10);
            if (!isNaN(parsed)) {
                if (!character.speed.manualOverrides || typeof character.speed.manualOverrides !== 'object') {
                    character.speed.manualOverrides = {};
                }
                character.speed.manualOverrides[prop] = true;
                character.speed[prop] = Math.max(0, parsed);
                renderAll(false);
            }
        });
        el.addEventListener('blur', e => {
            const raw = e.target.value.trim();
            if (raw === '') {
                if (character.speed && character.speed.manualOverrides) {
                    delete character.speed.manualOverrides[prop];
                }
                renderAll(false);
                return;
            }
            const parsed = parseInt(raw, 10);
            if (isNaN(parsed)) {
                if (character.speed && character.speed.manualOverrides) {
                    delete character.speed.manualOverrides[prop];
                }
            } else {
                if (!character.speed.manualOverrides || typeof character.speed.manualOverrides !== 'object') {
                    character.speed.manualOverrides = {};
                }
                character.speed.manualOverrides[prop] = true;
                character.speed[prop] = Math.max(0, parsed);
            }
            renderAll(false);
        });
    };

    bindSpeedInput(elements.speedRun, 'run');
    bindSpeedInput(elements.speedClimb, 'climb');
    bindSpeedInput(elements.speedJump, 'jump');
    bindSpeedInput(elements.speedSwim, 'swim');

    [
        { btn: elements.btnResetSpeedRun, prop: 'run' },
        { btn: elements.btnResetSpeedClimb, prop: 'climb' },
        { btn: elements.btnResetSpeedJump, prop: 'jump' },
        { btn: elements.btnResetSpeedSwim, prop: 'swim' }
    ].forEach(({ btn, prop }) => {
        if (!btn) return;
        btn.addEventListener('click', () => {
            if (character.speed && character.speed.manualOverrides) {
                delete character.speed.manualOverrides[prop];
            }
            renderAll(false);
        });
    });

    // Helper für Bonus-Eingabefelder (erlaubt Leeren und negative Eingaben während des Tippens)
    const bindBonusInput = (el, targetObj, key) => {
        if (!el) return;
        el.addEventListener('input', e => {
            const raw = e.target.value.trim();
            if (raw === '' || raw === '-') {
                targetObj[key] = 0;
                renderAll(false);
                return;
            }
            const parsed = parseInt(raw, 10);
            targetObj[key] = isNaN(parsed) ? 0 : parsed;
            renderAll(false);
        });
        el.addEventListener('blur', e => {
            const parsed = parseInt(e.target.value, 10);
            const finalVal = isNaN(parsed) ? 0 : parsed;
            targetObj[key] = finalVal;
            e.target.value = finalVal;
            renderAll(false);
        });
    };

    // M.A.R.V.E.L. Inputs (Score, Def-Bonus, Check-Bonus)
    ['melee', 'agility', 'resilience', 'vigilance', 'ego', 'logic'].forEach(key => {
        const item = elements.abilities && elements.abilities[key];
        if (item) {
            if (item.score) {
                item.score.addEventListener('input', e => {
                    const raw = e.target.value.trim();
                    if (raw === '' || raw === '-') {
                        character.abilities[key] = 0;
                        renderAll(false);
                        return;
                    }

                    let val = parseInt(raw, 10);
                    if (isNaN(val)) val = 0;

                    if (ruleCompliance) {
                        const limits = MMRPG_RULES.calculateRuleLimits(character);
                        const rank = limits.rank;
                        const maxAbility = limits.maxAbility;
                        const currentVal = parseInt(character.abilities[key], 10) || 0;

                        const otherSum = ['melee', 'agility', 'resilience', 'vigilance', 'ego', 'logic']
                            .filter(k => k !== key)
                            .reduce((sum, k) => sum + (parseInt(character.abilities[k], 10) || 0), 0);

                        const budgetCap = limits.allowedAbilityPoints - otherSum;

                        if (val > currentVal) {
                            if (val > maxAbility) {
                                val = Math.min(val, maxAbility);
                                e.target.value = val;
                                showToast(i18nText('toast_ability_max', { rank, max: maxAbility }));
                            }
                            if (val > budgetCap) {
                                val = Math.max(currentVal, budgetCap);
                                e.target.value = val;
                                showToast(i18nText('toast_ability_budget', { rank, points: limits.allowedAbilityPoints }));
                            }
                        } else if (val < currentVal) {
                            if (val < -3) {
                                val = -3;
                                e.target.value = val;
                                showToast(i18nText('toast_ability_min'));
                            }
                        }
                    }

                    character.abilities[key] = val;
                    renderAll(false);
                });

                item.score.addEventListener('blur', e => {
                    const parsed = parseInt(e.target.value, 10);
                    const finalVal = isNaN(parsed) ? 0 : parsed;
                    character.abilities[key] = finalVal;
                    e.target.value = finalVal;
                    renderAll(false);
                });
            }
            bindBonusInput(item.defBonus, character.defenseBonuses, key);
            bindBonusInput(item.checkBonus, character.nonCombatBonuses, key);
        }
    });

    // Damage Multiplier Boni & Stepper (− / +)
    ['melee', 'agility', 'ego', 'logic'].forEach(key => {
        const dmgEl = elements.damage && elements.damage[key];
        if (!dmgEl) return;
        if (dmgEl.bonus) {
            bindBonusInput(dmgEl.bonus, character.damageBonuses, key);
        }
        if (dmgEl.btnDec) {
            dmgEl.btnDec.addEventListener('click', () => {
                const cur = parseInt(character.damageBonuses[key], 10) || 0;
                character.damageBonuses[key] = cur - 1;
                renderAll(false);
            });
        }
        if (dmgEl.btnInc) {
            dmgEl.btnInc.addEventListener('click', () => {
                const cur = parseInt(character.damageBonuses[key], 10) || 0;
                character.damageBonuses[key] = cur + 1;
                renderAll(false);
            });
        }
    });

    // -------------------------------------------------------------------------
    // Theme-Verwaltung (Hell / Dunkel)
    // -------------------------------------------------------------------------
    function applyTheme(theme) {
        currentTheme = theme;
        if (theme === 'light') {
            document.documentElement.setAttribute('data-theme', 'light');
            if (elements.themeIcon) elements.themeIcon.textContent = '🌙';
            if (elements.themeLabel) elements.themeLabel.textContent = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('theme_dark') : 'Dunkel';
        } else {
            document.documentElement.removeAttribute('data-theme');
            if (elements.themeIcon) elements.themeIcon.textContent = '☀️';
            if (elements.themeLabel) elements.themeLabel.textContent = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('theme_light') : 'Hell';
        }
        try {
            localStorage.setItem('mmrpg_theme', theme);
        } catch (e) {}
    }

    if (elements.btnThemeToggle) {
        elements.btnThemeToggle.addEventListener('click', () => {
            applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
            const themeName = i18nText(currentTheme === 'light' ? 'theme_light' : 'theme_dark');
            showToast(i18nText('toast_theme_changed', { theme: themeName }));
        });
    }

    // -------------------------------------------------------------------------
    // Einstellungen: Kraft-Beschreibungen auf Druckbogen
    // -------------------------------------------------------------------------
    function setPowerDescriptions(enabled) {
        showPowerDescriptions = Boolean(enabled);
        try {
            localStorage.setItem('mmrpg_show_power_desc', showPowerDescriptions ? 'true' : 'false');
        } catch (e) {}
        if (elements.togglePowerDescEditor) elements.togglePowerDescEditor.checked = showPowerDescriptions;
        if (elements.togglePowerDescPreview) elements.togglePowerDescPreview.checked = showPowerDescriptions;
        updatePrintSheet();
        showToast(i18nText(showPowerDescriptions ? 'toast_power_desc_on' : 'toast_power_desc_off'));
    }

    if (elements.togglePowerDescEditor) {
        elements.togglePowerDescEditor.checked = showPowerDescriptions;
        elements.togglePowerDescEditor.addEventListener('change', e => setPowerDescriptions(e.target.checked));
    }
    if (elements.togglePowerDescPreview) {
        elements.togglePowerDescPreview.checked = showPowerDescriptions;
        elements.togglePowerDescPreview.addEventListener('change', e => setPowerDescriptions(e.target.checked));
    }

    // -------------------------------------------------------------------------
    // Einstellungen: Offizielle Regeln befolgen (Regelkonformität)
    // -------------------------------------------------------------------------
    function setRuleCompliance(enabled, isUserAction = false) {
        ruleCompliance = Boolean(enabled);
        try {
            localStorage.setItem('mmrpg_rule_compliance', ruleCompliance ? 'true' : 'false');
        } catch (e) {}

        if (elements.toggleRuleCompliance) elements.toggleRuleCompliance.checked = ruleCompliance;
        if (elements.toggleRuleComplianceSettings) elements.toggleRuleComplianceSettings.checked = ruleCompliance;

        document.body.classList.toggle('rules-disabled', !ruleCompliance);

        if (ruleCompliance) {
            if (isUserAction) {
                // Bei Klick auf "Regeln befolgen": Alle Attribute auf 0 zurücksetzen,
                // damit ein sauberes Punktebudget ohne vorherige Überschüsse bereitsteht.
                character.abilities = {
                    melee: 0,
                    agility: 0,
                    resilience: 0,
                    vigilance: 0,
                    ego: 0,
                    logic: 0
                };
                showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_rules_on') : "Offizielle Regeln aktiviert: Attribute auf 0 gesetzt (Punktebudget bereit zur Verteilung).");
            } else {
                const rank = character.rank || 1;
                const rankLimits = MMRPG_RULES.RANK_INFO[rank] || MMRPG_RULES.RANK_INFO[1];
                ['melee', 'agility', 'resilience', 'vigilance', 'ego', 'logic'].forEach(k => {
                    if (character.abilities[k] > rankLimits.maxAbility) {
                        character.abilities[k] = rankLimits.maxAbility;
                    }
                    if (character.abilities[k] < -3) {
                        character.abilities[k] = -3;
                    }
                });
            }
        } else {
            if (isUserAction) {
                showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_rules_off') : "Freier Modus aktiviert: Keine Begrenzung für Ability Points, Kräfte und Traits.");
            }
        }

        renderAll();
    }

    if (elements.toggleRuleCompliance) {
        elements.toggleRuleCompliance.checked = ruleCompliance;
        elements.toggleRuleCompliance.addEventListener('change', e => setRuleCompliance(e.target.checked, true));
    }
    if (elements.toggleRuleComplianceSettings) {
        elements.toggleRuleComplianceSettings.checked = ruleCompliance;
        elements.toggleRuleComplianceSettings.addEventListener('change', e => setRuleCompliance(e.target.checked, true));
    }

    // -------------------------------------------------------------------------
    // 8. Offizielles Bogen- & Druck-Layout (DIN A4) aktualisieren
    // -------------------------------------------------------------------------
    function updatePrintSheet(derived) {
        try {
            if (!derived) {
                derived = MMRPG_RULES.calculateDerivedStats(character, { ignoreVitalOverrides: ruleCompliance });
            }

        const sortLocale = getSortLocale();

        // Powers nach Kraftgruppen gruppieren & konsistent A-Z sortieren (Basic zuerst, dann alphabetisch)
        const powersBySet = {};
        (character.powers || []).forEach(p => {
            const cleanSet = getCleanPowerSetName(p && p.set);
            if (!powersBySet[cleanSet]) powersBySet[cleanSet] = [];
            powersBySet[cleanSet].push(p);
        });
        const sortedPowerSetEntries = Object.entries(powersBySet)
            .sort(([setA], [setB]) => comparePowerSets(setA, setB, sortLocale))
            .map(([setName, powersArray]) => [
                setName.toUpperCase(),
                [...powersArray].sort((a, b) =>
                    String((a && a.name) || '').trim().localeCompare(String((b && b.name) || '').trim(), sortLocale, { sensitivity: 'base' })
                )
            ]);

        const sortedTraits = [...(character.traits || [])].sort((a, b) =>
            String((a && a.name) || '').trim().localeCompare(String((b && b.name) || '').trim(), sortLocale, { sensitivity: 'base' })
        );
        const sortedTags = [...(character.tags || [])].sort((a, b) =>
            String(a || '').trim().localeCompare(String(b || '').trim(), sortLocale, { sensitivity: 'base' })
        );

        // Speed-Panel Daten (RUN, CLIMB, JUMP, SWIM + dynamische Zusatz-Modi)
        const extraSpeeds = derived.speeds.extra || [];
        const speedPanelHtml = `
            <div class="official-speed-panel">
                <div class="speed-panel-header">
                    <span>SPEED</span>
                </div>
                <div class="speed-metrics-row">
                    <div class="speed-metric-item">
                        <span class="speed-metric-label">RUN</span>
                        <span class="speed-metric-val">${derived.speeds.run}</span>
                    </div>
                    <div class="speed-metric-item">
                        <span class="speed-metric-label">CLIMB</span>
                        <span class="speed-metric-val">${derived.speeds.climb}</span>
                    </div>
                    <div class="speed-metric-item">
                        <span class="speed-metric-label">JUMP</span>
                        <span class="speed-metric-val">${derived.speeds.jump}</span>
                    </div>
                    <div class="speed-metric-item">
                        <span class="speed-metric-label">SWIM</span>
                        <span class="speed-metric-val">${derived.speeds.swim}</span>
                    </div>
                    ${extraSpeeds.map(ex => `
                        <div class="speed-metric-item speed-extra">
                            <span class="speed-metric-label">${escapeHtml(ex.name.split('(')[0].trim().toUpperCase())}</span>
                            <span class="speed-metric-val">${ex.value}</span>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;

        // Powers-Darstellung: Vollständige Metadaten (Action, Trigger, Duration, Range, Cost) in Kompakt & Detail
        const totalPowersCount = (character.powers || []).length;
        const denseModeClass = totalPowersCount > 10 ? 'dense-mode' : '';
        const emptyPowersText = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('sheet_empty_powers') : 'Keine Kräfte eingetragen.';
        const curLang = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.currentLang : 'de';
        const actionLbl = i18nText('sheet_meta_action', null, 'Aktion');
        const triggerLbl = i18nText('sheet_meta_trigger', null, 'Trigger');
        const durationLbl = i18nText('sheet_meta_duration', null, 'Dauer');
        const rangeLbl = i18nText('sheet_meta_range', null, 'Reichweite');
        const costLbl = i18nText('sheet_meta_cost', null, 'Kosten');
        const focusShort = i18nText('lbl_focus_short', null, 'Fokus');

        const cleanMetaVal = (v) => {
            const s = (v === null || v === undefined) ? '' : String(v).trim();
            if (!s || s === '-' || s === '—' || /^none$/i.test(s) || /^n\/a$/i.test(s) || /^keine?$/i.test(s)) return '';
            return s;
        };

        const renderPowerMetaTags = (p, locP) => {
            const actionVal = cleanMetaVal(locP.action || p.action);
            const triggerVal = cleanMetaVal(locP.trigger || p.trigger);
            const durationVal = cleanMetaVal(locP.duration || p.duration);
            const rangeVal = cleanMetaVal(locP.range || p.range);
            const costNum = (p.cost !== undefined && p.cost !== null && String(p.cost).trim() !== '') ? Number(p.cost) : 0;
            const costVal = (!isNaN(costNum) && costNum > 0) ? `${costNum} ${focusShort}` : '';

            return [
                actionVal ? `<span class="power-meta-tag power-action-tag"><strong>${escapeHtml(actionLbl)}:</strong> ${escapeHtml(actionVal)}</span>` : '',
                triggerVal ? `<span class="power-meta-tag power-trigger-tag"><strong>${escapeHtml(triggerLbl)}:</strong> ${escapeHtml(triggerVal)}</span>` : '',
                durationVal ? `<span class="power-meta-tag power-duration-tag"><strong>${escapeHtml(durationLbl)}:</strong> ${escapeHtml(durationVal)}</span>` : '',
                rangeVal ? `<span class="power-meta-tag power-range-tag"><strong>${escapeHtml(rangeLbl)}:</strong> ${escapeHtml(rangeVal)}</span>` : '',
                costVal ? `<span class="power-meta-tag power-cost-tag"><strong>${escapeHtml(costLbl)}:</strong> ${escapeHtml(costVal)}</span>` : ''
            ].filter(Boolean).join('');
        };

        const powersContentHtml = showPowerDescriptions
            ? `
                <div class="powers-grouped-content show-descriptions ${denseModeClass}">
                    ${sortedPowerSetEntries.length === 0 ? `<div style="color: #64748b; font-size: 7pt; padding: 10px;">${emptyPowersText}</div>` : ''}
                    ${sortedPowerSetEntries.map(([setName, powersArray]) => `
                        <div class="power-set-group" data-set-name="${escapeHtml(setName)}">
                            <div class="power-set-group-title">${escapeHtml(setName)}</div>
                            <div class="power-bullets-list">
                                ${powersArray.map(p => {
                                    const locP = (typeof MMRPG_COMPENDIUM !== 'undefined' && MMRPG_COMPENDIUM.getLocalizedPower)
                                        ? MMRPG_COMPENDIUM.getLocalizedPower(p, curLang)
                                        : p;
                                    const effectText = locP.effect || p.effect || '';
                                    const metaBadges = renderPowerMetaTags(p, locP);
                                    return `
                                    <div class="power-detail-item">
                                        <div class="power-detail-row">
                                            <span class="power-bullet-dot">◆</span>
                                            <span class="power-name-bold">${escapeHtml(p.name || i18nText('default_new_power', null, 'Kraft'))}</span>
                                            ${metaBadges}
                                        </div>
                                        ${effectText ? `<div class="power-desc-inline">${escapeHtml(effectText)}</div>` : ''}
                                    </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    `).join('')}
                </div>
            `
            : `
                <div class="powers-grouped-content ${denseModeClass}">
                    ${sortedPowerSetEntries.length === 0 ? `<div style="color: #64748b; font-size: 7pt; padding: 10px;">${emptyPowersText}</div>` : ''}
                    ${sortedPowerSetEntries.map(([setName, powersArray]) => `
                        <div class="power-set-group" data-set-name="${escapeHtml(setName)}">
                            <div class="power-set-group-title">${escapeHtml(setName)}</div>
                            <div class="power-bullets-list">
                                ${powersArray.map(p => {
                                    const locP = (typeof MMRPG_COMPENDIUM !== 'undefined' && MMRPG_COMPENDIUM.getLocalizedPower)
                                        ? MMRPG_COMPENDIUM.getLocalizedPower(p, curLang)
                                        : p;
                                    const metaBadges = renderPowerMetaTags(p, locP);
                                    return `
                                    <div class="power-compact-item">
                                        <div class="power-detail-row">
                                            <span class="power-bullet-dot">◆</span>
                                            <span class="power-name-bold">${escapeHtml(p.name || i18nText('default_new_power', null, 'Kraft'))}</span>
                                            ${metaBadges}
                                        </div>
                                    </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;

        // Team-Up Powers Box (nur anzeigen wenn mindestens 1 Team-Up Power vorhanden)
        const teamUps = Array.isArray(character.teamUpPowers)
            ? character.teamUpPowers.filter(tu => tu && ((tu.name && tu.name.trim()) || (tu.prerequisites && tu.prerequisites.trim()) || (tu.effect && tu.effect.trim())))
            : [];
        const teamUpTitle = i18nText('sheet_teamup_title', null, 'TEAM-UP POWERS');
        const prereqLbl = i18nText('sheet_prereq_short', null, 'Voraussetzung');
        const teamUpBoxHtml = teamUps.length > 0 ? `
            <div class="official-teamup-box">
                <div class="teamup-header-bar">${escapeHtml(teamUpTitle)}</div>
                <div class="teamup-sheet-list">
                    ${teamUps.map(tu => {
                        const costVal = (tu.cost !== undefined && tu.cost !== null && Number(tu.cost) > 0)
                            ? `<span class="power-meta-tag power-cost-tag"><strong>${escapeHtml(costLbl)}:</strong> ${escapeHtml(String(Number(tu.cost)))} ${escapeHtml(focusShort)}</span>`
                            : '';
                        return `
                        <div class="teamup-sheet-item">
                            <div class="teamup-sheet-row">
                                <span class="power-bullet-dot">◆</span>
                                <span class="teamup-sheet-name">${escapeHtml(tu.name || i18nText('default_new_teamup', null, 'Team-Up Power'))}</span>
                                ${costVal}
                            </div>
                            ${tu.prerequisites && tu.prerequisites.trim() ? `<div class="teamup-sheet-prereq"><strong>${escapeHtml(prereqLbl)}:</strong> ${escapeHtml(tu.prerequisites.trim())}</div>` : ''}
                            ${tu.effect && tu.effect.trim() ? `<div class="teamup-sheet-effect">${escapeHtml(tu.effect.trim())}</div>` : ''}
                        </div>
                        `;
                    }).join('')}
                </div>
            </div>
        ` : '';

        // Dynamische Schriftgrößen-Anpassung & kompakter Zeilenabstand für Biografie
        const normalizeBioText = (txt) => String(txt || '').replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
        const historyFormatted = normalizeBioText(character.history);
        const personalityFormatted = normalizeBioText(character.personality);
        const notesFormatted = normalizeBioText(character.notes);
        const totalBioLength = historyFormatted.length + personalityFormatted.length + notesFormatted.length;
        let bioFontSize = '8.5pt';
        let bioLineHeight = '1.22';
        if (totalBioLength > 1600) {
            bioFontSize = '6.8pt';
            bioLineHeight = '1.14';
        } else if (totalBioLength > 1200) {
            bioFontSize = '7.4pt';
            bioLineHeight = '1.16';
        } else if (totalBioLength > 750) {
            bioFontSize = '8.0pt';
            bioLineHeight = '1.19';
        }

        const pw = (character.portrait && character.portrait.width) ? character.portrait.width : 200;
        const ph = (character.portrait && character.portrait.height) ? character.portrait.height : 125;
        const pfit = (character.portrait && character.portrait.fit) ? character.portrait.fit : 'cover';
        const pUrl = (character.portrait && character.portrait.url) ? sanitizeImageUrl(character.portrait.url) : '';
        const layout = character.sheetLayout || { colWidths: [27, 39, 34], traitsHeight: null, overflowHeight: null, boxHeights: {} };
        const colW = (Array.isArray(layout.colWidths) && layout.colWidths.length === 3) ? layout.colWidths : [27, 39, 34];
        const bh = (layout.boxHeights && typeof layout.boxHeights === 'object') ? layout.boxHeights : {};
        const traitsHVal = bh.traits || layout.traitsHeight || null;
        const overflowHVal = bh.overflow || layout.overflowHeight || null;

        const abilitiesHStyle = (bh.abilities && Number(bh.abilities) > 0) ? `--abilities-box-height: ${Math.round(Number(bh.abilities))}px;` : '';
        const badgesHStyle = (bh.badges && Number(bh.badges) > 0) ? `--badges-box-height: ${Math.round(Number(bh.badges))}px;` : '';
        const speedHStyle = (bh.speed && Number(bh.speed) > 0) ? `--speed-box-height: ${Math.round(Number(bh.speed))}px;` : '';
        const initHStyle = (bh.initiative && Number(bh.initiative) > 0) ? `--initiative-box-height: ${Math.round(Number(bh.initiative))}px;` : '';
        const traitsHStyle = (traitsHVal && Number(traitsHVal) > 0) ? `--traits-box-height: ${Math.round(Number(traitsHVal))}px;` : '';
        const overflowHStyle = (overflowHVal && Number(overflowHVal) > 0) ? `--powers-overflow-max-h: ${Math.round(Number(overflowHVal))}px;` : '';

        const abilitiesCustomClass = (bh.abilities && Number(bh.abilities) > 0) ? 'has-custom-height' : '';
        const badgesCustomClass = (bh.badges && Number(bh.badges) > 0) ? 'has-custom-height' : '';
        const speedCustomClass = (bh.speed && Number(bh.speed) > 0) ? 'has-custom-height' : '';
        const initCustomClass = (bh.initiative && Number(bh.initiative) > 0) ? 'has-custom-height' : '';
        const traitsCustomClass = (traitsHVal && Number(traitsHVal) > 0) ? 'has-custom-height' : '';
        const rowHint = escapeHtml(i18nText('sheet_drag_row_hint', null, 'Ziehen, um Bereichshöhe anzupassen'));

        elements.printSheet.style.setProperty('--sheet-font-scale', String(sheetFontScale));

        elements.printSheet.innerHTML = `
            <div class="official-sheet" style="--col-left-width: ${pw}px; --portrait-height: ${ph}px; --portrait-fit: ${pfit}; --col-1-fr: ${colW[0]}fr; --col-2-fr: ${colW[1]}fr; --col-3-fr: ${colW[2]}fr; ${abilitiesHStyle} ${badgesHStyle} ${speedHStyle} ${initHStyle} ${traitsHStyle} ${overflowHStyle}">
                <!-- Kopfzeile -->
                <div class="official-header">
                    <div class="official-char-title">${escapeHtml(character.name || 'NEW HERO')}</div>
                    <div class="official-logo-tag">MULTIVERSE HERO SYSTEM</div>
                </div>

                <!-- 3-Spalten Hauptbereich -->
                <div class="official-grid">
                    <div class="sheet-col-resizer no-print" data-divider="1" style="left: ${colW[0]}%;" title="${escapeHtml(i18nText('sheet_drag_col_hint', null, 'Ziehen, um Spaltenbreite anzupassen'))}"></div>
                    <div class="sheet-col-resizer no-print" data-divider="2" style="left: ${colW[0] + colW[1]}%;" title="${escapeHtml(i18nText('sheet_drag_col_hint', null, 'Ziehen, um Spaltenbreite anzupassen'))}"></div>
                    
                    <!-- ==============================================
                         SPALTE 1: PORTRAIT, ABILITIES, DAMAGE
                         ============================================== -->
                    <div class="col-left">
                        <!-- Portrait Box mit interaktiven Zieh-Griffen -->
                        <div class="official-portrait-box" id="official-portrait-box" title="${escapeHtml(i18nText('ph_portrait_hover_change', null, '📷 Bild ändern'))}">
                            ${pUrl ? `
                                <img id="official-portrait-img" src="${escapeHtml(pUrl)}" alt="${escapeHtml(character.name || 'Held')}">
                                <div class="portrait-overlay-hint no-print">${escapeHtml(i18nText('ph_portrait_hover_change', null, '📷 Bild ändern'))}</div>
                            ` : `
                                <div class="portrait-placeholder" id="portrait-placeholder-btn">
                                    <span style="font-size: 18pt; line-height: 1; display: block; margin-bottom: 3px;">🖼️</span>
                                    <strong>${escapeHtml(character.name || 'HELD')}</strong><br>
                                    <span style="font-size: 6.5pt; color: #64748b;">${escapeHtml(i18nText('ph_portrait_click', null, '[ Bild einfügen ]'))}</span>
                                </div>
                                <div class="portrait-overlay-hint no-print">${escapeHtml(i18nText('ph_portrait_hover_upload', null, '📷 Klicken zum Hochladen'))}</div>
                            `}
                            <!-- Interaktive Zieh-Griffe für Bogen-Vorschau -->
                            <div class="portrait-resize-handle portrait-resize-se no-print" title="${escapeHtml(i18nText('sheet_drag_resize_hint', null, 'Ziehen zum Ändern von Breite & Höhe'))}">
                                <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M10 2v8H2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M10 6v4H6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
                            </div>
                            <div class="portrait-resize-handle portrait-resize-e no-print" title="${escapeHtml(i18nText('sheet_drag_width_hint', null, 'Ziehen zum Ändern der Spaltenbreite'))}"></div>
                            <div class="portrait-resize-handle portrait-resize-s no-print" title="${escapeHtml(i18nText('sheet_drag_height_hint', null, 'Ziehen zum Ändern der Bildhöhe'))}"></div>
                        </div>

                        <!-- ABILITIES TABELLE (3 Spalten wie im Original) -->
                        <div class="sheet-row-resizer no-print" data-row-resizer="portrait" title="${rowHint}"></div>
                        <div class="official-abilities-box ${abilitiesCustomClass}">
                            <div class="abilities-header-bar">ABILITIES</div>
                            <table class="abilities-table">
                                <thead>
                                    <tr>
                                        <th style="width: 34%;">ABILITY SCORE</th>
                                        <th style="width: 33%;">DEFENSE SCORE</th>
                                        <th style="width: 33%;">NON-COMBAT CHECKS</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td>
                                            <span class="stat-score-val">${derived.scores.melee}</span>
                                            <span class="stat-sub-label">MELEE</span>
                                        </td>
                                        <td><span class="stat-def-val">${derived.defenses.melee}</span></td>
                                        <td><span class="stat-check-val">${derived.nonCombatChecks.melee >= 0 ? '+' + derived.nonCombatChecks.melee : derived.nonCombatChecks.melee}</span></td>
                                    </tr>
                                    <tr>
                                        <td>
                                            <span class="stat-score-val">${derived.scores.agility}</span>
                                            <span class="stat-sub-label">AGILITY</span>
                                        </td>
                                        <td><span class="stat-def-val">${derived.defenses.agility}</span></td>
                                        <td><span class="stat-check-val">${derived.nonCombatChecks.agility >= 0 ? '+' + derived.nonCombatChecks.agility : derived.nonCombatChecks.agility}</span></td>
                                    </tr>
                                    <tr>
                                        <td>
                                            <span class="stat-score-val">${derived.scores.resilience}</span>
                                            <span class="stat-sub-label">RESILIENCE</span>
                                        </td>
                                        <td><span class="stat-def-val">${derived.defenses.resilience}</span></td>
                                        <td><span class="stat-check-val">${derived.nonCombatChecks.resilience >= 0 ? '+' + derived.nonCombatChecks.resilience : derived.nonCombatChecks.resilience}</span></td>
                                    </tr>
                                    <tr>
                                        <td>
                                            <span class="stat-score-val">${derived.scores.vigilance}</span>
                                            <span class="stat-sub-label">VIGILANCE</span>
                                        </td>
                                        <td><span class="stat-def-val">${derived.defenses.vigilance}</span></td>
                                        <td><span class="stat-check-val">${derived.nonCombatChecks.vigilance >= 0 ? '+' + derived.nonCombatChecks.vigilance : derived.nonCombatChecks.vigilance}</span></td>
                                    </tr>
                                    <tr>
                                        <td>
                                            <span class="stat-score-val">${derived.scores.ego}</span>
                                            <span class="stat-sub-label">EGO</span>
                                        </td>
                                        <td><span class="stat-def-val">${derived.defenses.ego}</span></td>
                                        <td><span class="stat-check-val">${derived.nonCombatChecks.ego >= 0 ? '+' + derived.nonCombatChecks.ego : derived.nonCombatChecks.ego}</span></td>
                                    </tr>
                                    <tr>
                                        <td>
                                            <span class="stat-score-val">${derived.scores.logic}</span>
                                            <span class="stat-sub-label">LOGIC</span>
                                        </td>
                                        <td><span class="stat-def-val">${derived.defenses.logic}</span></td>
                                        <td><span class="stat-check-val">${derived.nonCombatChecks.logic >= 0 ? '+' + derived.nonCombatChecks.logic : derived.nonCombatChecks.logic}</span></td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        <div class="sheet-row-resizer no-print" data-row-resizer="abilities" title="${rowHint}"></div>

                        <!-- DAMAGE BOX (Exakt wie im offiziellen Core Rulebook) -->
                        <div class="official-damage-box">
                            <div class="damage-header-bar">DAMAGE</div>
                            
                            <!-- Melee -->
                            <div class="damage-row">
                                <div class="damage-type-pill">MELEE</div>
                                <div class="damage-mult-card">
                                    <span class="marvel-die-badge">M-DICE</span>
                                    <span class="damage-mult-val">&times;&nbsp;${derived.damageMultipliers.melee}</span>
                                </div>
                                <div class="damage-plus-symbol">+</div>
                                <div class="damage-score-card">
                                    <span class="damage-score-val">${derived.scores.melee}</span>
                                </div>
                            </div>

                            <!-- Agility -->
                            <div class="damage-row">
                                <div class="damage-type-pill">AGILITY</div>
                                <div class="damage-mult-card">
                                    <span class="marvel-die-badge">M-DICE</span>
                                    <span class="damage-mult-val">&times;&nbsp;${derived.damageMultipliers.agility}</span>
                                </div>
                                <div class="damage-plus-symbol">+</div>
                                <div class="damage-score-card">
                                    <span class="damage-score-val">${derived.scores.agility}</span>
                                </div>
                            </div>

                            <!-- Ego -->
                            <div class="damage-row">
                                <div class="damage-type-pill">EGO</div>
                                <div class="damage-mult-card">
                                    <span class="marvel-die-badge">M-DICE</span>
                                    <span class="damage-mult-val">&times;&nbsp;${derived.damageMultipliers.ego}</span>
                                </div>
                                <div class="damage-plus-symbol">+</div>
                                <div class="damage-score-card">
                                    <span class="damage-score-val">${derived.scores.ego}</span>
                                </div>
                            </div>

                            <!-- Logic -->
                            <div class="damage-row">
                                <div class="damage-type-pill">LOGIC</div>
                                <div class="damage-mult-card">
                                    <span class="marvel-die-badge">M-DICE</span>
                                    <span class="damage-mult-val">&times;&nbsp;${derived.damageMultipliers.logic}</span>
                                </div>
                                <div class="damage-plus-symbol">+</div>
                                <div class="damage-score-card">
                                    <span class="damage-score-val">${derived.scores.logic}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- ==============================================
                         SPALTE 2: PROFILE BADGES, SPEED, TRAITS & TAGS, POWERS
                         ============================================== -->
                    <div class="col-middle">
                        <!-- Top Badges Raster -->
                        <div class="profile-badges-grid ${badgesCustomClass}">
                            <!-- Rank -->
                            <div class="badge-card">
                                <div class="badge-card-title">RANK</div>
                                <div class="badge-card-value">${derived.rank}</div>
                            </div>
                            <!-- Karma -->
                            <div class="badge-card">
                                <div class="badge-card-title">KARMA</div>
                                <div class="badge-card-value">${derived.karma}</div>
                            </div>
                            <!-- Health + DR -->
                            <div class="badge-card">
                                <div class="badge-card-title">HEALTH</div>
                                <div class="badge-card-value">${derived.maxHealth}</div>
                                <div class="badge-card-sub">DAMAGE REDUCTION: ${escapeHtml((derived.damageReduction && derived.damageReduction.health) || character.damageReductionHealth || '—')}</div>
                            </div>
                            <!-- Focus + DR -->
                            <div class="badge-card">
                                <div class="badge-card-title">FOCUS</div>
                                <div class="badge-card-value">${derived.maxFocus}</div>
                                <div class="badge-card-sub">DAMAGE REDUCTION: ${escapeHtml((derived.damageReduction && derived.damageReduction.focus) || character.damageReductionFocus || '—')}</div>
                            </div>
                        </div>

                        <div class="sheet-row-resizer no-print" data-row-resizer="badges" title="${rowHint}"></div>

                        <!-- Prominentes Speed Panel -->
                        ${speedPanelHtml.replace('class="official-speed-panel', `class="official-speed-panel ${speedCustomClass}`)}

                        <div class="sheet-row-resizer no-print" data-row-resizer="speed" title="${rowHint}"></div>

                        <!-- Initiative Modifier -->
                        <div class="badge-card official-initiative-box ${initCustomClass}">
                            <span class="badge-card-title" style="margin: 0; border: none; font-size: 7.2pt;">INITIATIVE MODIFIER</span>
                            <span class="badge-card-value" style="font-size: 14pt; color: #b91c1c;">${derived.initiative.text}</span>
                        </div>

                        <div class="sheet-row-resizer no-print" data-row-resizer="initiative" title="${rowHint}"></div>

                        <!-- TRAITS & TAGS (Nebeneinander wie im Buch) -->
                        <div class="official-traits-tags-box ${traitsCustomClass}">
                            <div class="traits-tags-header">TRAITS & TAGS</div>
                            <div class="traits-tags-columns">
                                <div>
                                    <div class="tt-subheading">TRAITS</div>
                                    <ul class="tt-list">
                                        ${sortedTraits.length === 0 ? `<li><em>${(typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('sheet_none') : 'Keine'}</em></li>` : ''}
                                        ${sortedTraits.map(t => {
                                            const detail = (t && t.customDetail) ? String(t.customDetail).trim() : '';
                                            const displayTrait = detail ? `${t.name}: ${detail}` : (t ? t.name : '');
                                            return `<li><strong>${escapeHtml(displayTrait)}</strong></li>`;
                                        }).join('')}
                                    </ul>
                                </div>
                                <div>
                                    <div class="tt-subheading">TAGS</div>
                                    <ul class="tt-list">
                                        ${sortedTags.length === 0 ? `<li><em>${(typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('sheet_none') : 'Keine'}</em></li>` : ''}
                                        ${sortedTags.map(tag => `<li>${escapeHtml(tag)}</li>`).join('')}
                                    </ul>
                                </div>
                            </div>
                        </div>

                        <div class="sheet-row-resizer no-print" data-row-resizer="traits" title="${escapeHtml(i18nText('sheet_drag_row_hint', null, 'Ziehen, um Bereichshöhe anzupassen'))}"></div>

                        <!-- POWERS (Gruppiert nach Kraftgruppen wie im Buch, mit optionalen Erklärungen) -->
                        <div class="official-powers-box">
                            <div class="powers-header-bar">
                                <span>POWERS</span>
                                <span class="powers-header-meta">${showPowerDescriptions ? ((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('sheet_powers_with_desc') : 'Inkl. Effekte') : ((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('sheet_powers_compact') : 'Kompakt')}</span>
                            </div>
                            ${powersContentHtml}
                        </div>
                        ${teamUpBoxHtml}
                    </div>

                    <!-- ==============================================
                         SPALTE 3: BIOGRAPHY, HISTORY, PERSONALITY
                         ============================================== -->
                    <div class="col-right">
                        <!-- BIOGRAPHY BOX -->
                        <div class="official-bio-box">
                            <div class="bio-header-bar">BIOGRAPHY</div>
                            <div class="bio-content-pad">
                                <div class="bio-prop-line"><strong>Real Name:</strong> ${escapeHtml(character.realName || '-')}</div>
                                <div class="bio-prop-line"><strong>Height:</strong> ${escapeHtml(character.height || '-')} | <strong>Weight:</strong> ${escapeHtml(character.weight || '-')}</div>
                                <div class="bio-prop-line"><strong>Gender:</strong> ${escapeHtml(character.gender || '-')} | <strong>Size:</strong> ${escapeHtml(character.size || 'Average')}</div>
                                <div class="bio-prop-line"><strong>Eyes:</strong> ${escapeHtml(character.eyes || '-')} | <strong>Hair:</strong> ${escapeHtml(character.hair || '-')}</div>
                                <div class="bio-prop-line"><strong>Distinguishing Features:</strong> ${escapeHtml(character.distinguishingFeatures || 'None')}</div>
                                <div class="bio-prop-line"><strong>Occupation:</strong> ${escapeHtml((Array.isArray(character.occupations) && character.occupations.length ? character.occupations : [character.occupation]).map(s => (s || '').trim()).filter(Boolean).join(' / ') || '-')}</div>
                                <div class="bio-prop-line"><strong>Origin:</strong> ${escapeHtml((Array.isArray(character.origins) && character.origins.length ? character.origins : [character.origin, character.origin2]).map(s => (s || '').trim()).filter(Boolean).join(' / ') || '-')}</div>
                                <div class="bio-prop-line"><strong>Teams:</strong> ${escapeHtml(character.teams || '-')}</div>
                                <div class="bio-prop-line"><strong>Base:</strong> ${escapeHtml(character.base || '-')}</div>

                                <!-- HISTORY -->
                                <div class="bio-section-subhead">HISTORY</div>
                                <div class="bio-narrative-text" style="font-size: calc(${bioFontSize} * var(--sheet-font-scale, 1) * var(--box-font-scale, 1)); line-height: ${bioLineHeight};">
                                    ${escapeHtml(historyFormatted || ((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('sheet_empty_history') : 'Keine Vorgeschichte hinterlegt.'))}
                                </div>

                                <!-- PERSONALITY -->
                                <div class="bio-section-subhead">PERSONALITY</div>
                                <div class="bio-narrative-text" style="font-size: calc(${bioFontSize} * var(--sheet-font-scale, 1) * var(--box-font-scale, 1)); line-height: ${bioLineHeight};">
                                    ${escapeHtml(personalityFormatted || ((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('sheet_empty_personality') : 'Keine Persönlichkeitsnotizen hinterlegt.'))}
                                </div>
                                ${notesFormatted ? `
                                <!-- NOTES -->
                                <div class="bio-section-subhead">${escapeHtml(i18nText('sheet_notes_heading', null, 'NOTES'))}</div>
                                <div class="bio-narrative-text" style="font-size: calc(${bioFontSize} * var(--sheet-font-scale, 1) * var(--box-font-scale, 1)); line-height: ${bioLineHeight};">
                                    ${escapeHtml(notesFormatted)}
                                </div>
                                ` : ''}
                            </div>
                        </div>
                        <div id="powers-overflow-slot"></div>
                    </div>

                </div>
            </div>
        `;

        let isPortraitDragging = false;

        function initPortraitDragResize(boxEl) {
            if (!boxEl) return;
            const handles = boxEl.querySelectorAll('.portrait-resize-handle');
            handles.forEach(handle => {
                handle.addEventListener('pointerdown', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    isPortraitDragging = true;
                    const type = handle.classList.contains('portrait-resize-se') ? 'se' :
                                 handle.classList.contains('portrait-resize-e') ? 'e' : 's';
                    const startX = e.clientX;
                    const startY = e.clientY;
                    const startW = (character.portrait && character.portrait.width) ? character.portrait.width : 200;
                    const startH = (character.portrait && character.portrait.height) ? character.portrait.height : 125;

                    try {
                        handle.setPointerCapture(e.pointerId);
                    } catch (err) {}

                    const onPointerMove = (moveEvt) => {
                        if (!isPortraitDragging) return;
                        moveEvt.preventDefault();
                        const dx = (moveEvt.clientX - startX) / (currentSheetScale || 1);
                        const dy = (moveEvt.clientY - startY) / (currentSheetScale || 1);
                        let targetW = startW;
                        let targetH = startH;

                        if (type === 'se' || type === 'e') {
                            targetW = Math.max(150, Math.min(270, Math.round(startW + dx)));
                        }
                        if (type === 'se' || type === 's') {
                            targetH = Math.max(60, Math.min(250, Math.round(startH + dy)));
                        }

                        setPortraitDimensions(targetW, targetH, true, false);
                    };

                    const onPointerUp = (upEvt) => {
                        if (!isPortraitDragging) return;
                        try {
                            handle.releasePointerCapture(upEvt.pointerId);
                        } catch (err) {}
                        handle.removeEventListener('pointermove', onPointerMove);
                        handle.removeEventListener('pointerup', onPointerUp);
                        handle.removeEventListener('pointercancel', onPointerUp);

                        const finalW = (character.portrait && character.portrait.width) ? character.portrait.width : 200;
                        const finalH = (character.portrait && character.portrait.height) ? character.portrait.height : 125;
                        setPortraitDimensions(finalW, finalH, true, true);

                        setTimeout(() => {
                            isPortraitDragging = false;
                        }, 100);
                    };

                    handle.addEventListener('pointermove', onPointerMove);
                    handle.addEventListener('pointerup', onPointerUp);
                    handle.addEventListener('pointercancel', onPointerUp);
                });
            });
        }

        const portraitBox = elements.printSheet.querySelector('#official-portrait-box');
        if (portraitBox) {
            const portraitImg = portraitBox.querySelector('#official-portrait-img');
            if (portraitImg) {
                portraitImg.addEventListener('error', () => {
                    portraitImg.style.display = 'none';
                    if (!portraitBox.querySelector('.portrait-broken-fallback')) {
                        const fallbackEl = document.createElement('div');
                        fallbackEl.className = 'portrait-placeholder portrait-broken-fallback';
                        fallbackEl.innerHTML = `<span style="font-size: 16pt; line-height: 1; display: block; margin-bottom: 3px;">⚠️</span><strong>${escapeHtml(character.name || i18nText('lbl_unnamed_char', null, 'Held'))}</strong><br><span style="font-size: 6.5pt; color: #b91c1c;">${escapeHtml(i18nText('ph_portrait_click', null, '[ Bild einfügen ]'))}</span>`;
                        portraitBox.insertBefore(fallbackEl, portraitBox.firstChild);
                    }
                });
            }
            portraitBox.addEventListener('click', (e) => {
                if (isPortraitDragging || e.target.closest('.portrait-resize-handle')) {
                    return;
                }
                if (elements.portraitFileInput) elements.portraitFileInput.click();
            });
            initPortraitDragResize(portraitBox);
        }
        updatePortraitControls();
        balancePowersOverflow(showPowerDescriptions, denseModeClass);
        autoFitSheetBoxFonts();
        initSheetLayoutResizers();
        requestAnimationFrame(() => {
            balancePowersOverflow(showPowerDescriptions, denseModeClass);
            autoFitSheetBoxFonts();
            initSheetLayoutResizers();
            checkPrintOverflow();
        });

        } catch (err) {
            console.error("Fehler beim Aktualisieren des Druckbogens:", err);
        }
    }

    function autoFitBoxElement(boxEl, innerTargets = null) {
        if (!boxEl || boxEl.clientHeight <= 0 || boxEl.clientWidth <= 0) return;
        const targets = Array.isArray(innerTargets)
            ? innerTargets.filter(Boolean)
            : [innerTargets || boxEl];
        boxEl.style.setProperty('--box-font-scale', '1');
        const fits = () => targets.every(t =>
            (t.scrollHeight <= t.clientHeight + 1) && (t.scrollWidth <= t.clientWidth + 1)
        );
        if (fits()) return;
        const steps = [0.94, 0.88, 0.82, 0.76, 0.70, 0.64, 0.56];
        for (const s of steps) {
            boxEl.style.setProperty('--box-font-scale', String(s));
            if (fits()) break;
        }
    }

    function autoFitSheetBoxFonts() {
        if (!elements.printSheet) return;
        const wrapper = elements.printSheet.closest('.sheet-preview-wrapper');
        if (wrapper && wrapper.classList.contains('fullscreen-responsive-mode')) return;
        const sheet = elements.printSheet.querySelector('.official-sheet');
        if (!sheet) return;

        autoFitBoxElement(sheet.querySelector('.official-abilities-box'));
        const dmgBox = sheet.querySelector('.official-damage-box');
        if (dmgBox) {
            autoFitBoxElement(dmgBox, [dmgBox, ...dmgBox.querySelectorAll('.damage-mult-card, .damage-score-card')]);
        }
        const badgesGrid = sheet.querySelector('.profile-badges-grid');
        if (badgesGrid) {
            autoFitBoxElement(badgesGrid, [badgesGrid, ...badgesGrid.querySelectorAll('.badge-card')]);
        }
        autoFitBoxElement(sheet.querySelector('.official-speed-panel'));
        autoFitBoxElement(sheet.querySelector('.official-initiative-box'));
        const traitsBox = sheet.querySelector('.official-traits-tags-box');
        if (traitsBox) autoFitBoxElement(traitsBox, traitsBox.querySelector('.traits-tags-columns') || traitsBox);
        sheet.querySelectorAll('.official-powers-box').forEach(pBox => {
            autoFitBoxElement(pBox, pBox.querySelector('.powers-grouped-content') || pBox);
        });
        const bioBox = sheet.querySelector('.official-bio-box');
        if (bioBox) autoFitBoxElement(bioBox, bioBox.querySelector('.bio-content-pad') || bioBox);
    }

    function balancePowersOverflow(showPowerDescriptions, denseModeClass) {
        if (!elements.printSheet) return;
        const wrapper = elements.printSheet.closest('.sheet-preview-wrapper');
        if (wrapper && wrapper.classList.contains('fullscreen-responsive-mode')) return;

        const colMiddle = elements.printSheet.querySelector('.col-middle');
        const colRight = elements.printSheet.querySelector('.col-right');
        const powersBox = colMiddle ? colMiddle.querySelector('.official-powers-box') : null;
        const powersContent = powersBox ? powersBox.querySelector('.powers-grouped-content') : null;
        const bioBox = colRight ? colRight.querySelector('.official-bio-box') : null;
        const overflowSlot = colRight ? colRight.querySelector('#powers-overflow-slot') : null;
        if (!powersContent || !powersBox || !colMiddle || !overflowSlot) return;

        const isColMiddleOverflowing = () =>
            (powersContent.scrollHeight > powersContent.clientHeight + 2) ||
            (powersBox.scrollHeight > powersBox.clientHeight + 2) ||
            (colMiddle.scrollHeight > colMiddle.clientHeight + 2);

        // Nur im A4-Layout ausgleichen, wenn der Container tatsächlich eine begrenzte Höhe hat
        if (powersContent.clientHeight <= 0 || !isColMiddleOverflowing()) {
            return;
        }

        const contTitle = i18nText('sheet_powers_cont', null, 'POWERS (FORTS.)');
        const rowHint = i18nText('sheet_drag_row_hint', null, 'Ziehen, um Bereichshöhe anzupassen');
        const descClass = showPowerDescriptions ? 'show-descriptions' : '';
        overflowSlot.outerHTML = `
            <div class="sheet-row-resizer no-print" data-row-resizer="overflow" title="${escapeHtml(rowHint)}"></div>
            <div class="official-powers-box official-powers-overflow-box">
                <div class="powers-header-bar">
                    <span>${escapeHtml(contTitle)}</span>
                </div>
                <div class="powers-grouped-content ${descClass} ${denseModeClass}"></div>
            </div>
        `;
        const overflowBox = colRight.querySelector('.official-powers-overflow-box');
        const overflowContent = overflowBox ? overflowBox.querySelector('.powers-grouped-content') : null;
        const overflowResizer = colRight.querySelector('.sheet-row-resizer[data-row-resizer="overflow"]');
        if (!overflowContent) return;

        const countTotalItems = () => powersContent.querySelectorAll('.power-detail-item, .power-compact-item').length;
        let safety = 0;

        while (isColMiddleOverflowing() && countTotalItems() > 1 && safety < 80) {
            safety++;
            const groups = powersContent.querySelectorAll('.power-set-group');
            const lastGroup = groups.length ? groups[groups.length - 1] : null;
            if (!lastGroup) break;
            const list = lastGroup.querySelector('.power-bullets-list');
            const items = list ? list.querySelectorAll('.power-detail-item, .power-compact-item') : [];
            const lastItem = items.length ? items[items.length - 1] : null;
            if (!lastItem) {
                lastGroup.remove();
                continue;
            }

            const setName = lastGroup.getAttribute('data-set-name') || '';
            let targetGroup = Array.from(overflowContent.querySelectorAll('.power-set-group'))
                .find(g => g.getAttribute('data-set-name') === setName);
            if (!targetGroup) {
                targetGroup = document.createElement('div');
                targetGroup.className = 'power-set-group';
                targetGroup.setAttribute('data-set-name', setName);
                const titleEl = document.createElement('div');
                titleEl.className = 'power-set-group-title';
                titleEl.textContent = setName;
                const ulEl = document.createElement('div');
                ulEl.className = 'power-bullets-list';
                targetGroup.appendChild(titleEl);
                targetGroup.appendChild(ulEl);
                overflowContent.insertBefore(targetGroup, overflowContent.firstChild);
            }

            const targetList = targetGroup.querySelector('.power-bullets-list');
            targetList.insertBefore(lastItem, targetList.firstChild);

            if (list.querySelectorAll('.power-detail-item, .power-compact-item').length === 0) {
                lastGroup.remove();
            }

            // Stoppen, wenn Überlauf-Box selbst voll ist oder Biografie zu klein wird
            if (overflowContent.scrollHeight > overflowContent.clientHeight + 2 || (bioBox && bioBox.clientHeight < 90)) {
                break;
            }
        }

        if (overflowContent.querySelectorAll('.power-detail-item, .power-compact-item').length === 0) {
            if (overflowBox) overflowBox.remove();
            if (overflowResizer) overflowResizer.remove();
        }
    }

    function initSheetLayoutResizers() {
        if (!elements.printSheet) return;
        const sheet = elements.printSheet.querySelector('.official-sheet');
        const grid = elements.printSheet.querySelector('.official-grid');
        if (!sheet || !grid) return;

        if (!character.sheetLayout || typeof character.sheetLayout !== 'object') {
            character.sheetLayout = { colWidths: [27, 39, 34], traitsHeight: null, overflowHeight: null, boxHeights: {} };
        }
        const layout = character.sheetLayout;
        if (!Array.isArray(layout.colWidths) || layout.colWidths.length !== 3) {
            layout.colWidths = [27, 39, 34];
        }

        // Horizontale 3-Spalten-Teiler
        grid.querySelectorAll('.sheet-col-resizer').forEach(resizer => {
            if (resizer.dataset.bound === '1') return;
            resizer.dataset.bound = '1';
            resizer.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const divider = parseInt(resizer.dataset.divider, 10);
                const startX = e.clientX;
                const gridRect = grid.getBoundingClientRect();
                const gridWidth = Math.max(200, gridRect.width / (currentSheetScale || 1));
                const startWidths = [...layout.colWidths];
                resizer.classList.add('dragging');
                try { resizer.setPointerCapture(e.pointerId); } catch (err) {}

                const onMove = (me) => {
                    me.preventDefault();
                    const dx = (me.clientX - startX) / (currentSheetScale || 1);
                    const deltaPct = (dx / gridWidth) * 100;
                    let w0 = startWidths[0], w1 = startWidths[1], w2 = startWidths[2];
                    const minW = 18;
                    if (divider === 1) {
                        const sum = startWidths[0] + startWidths[1];
                        w0 = Math.max(minW, Math.min(sum - minW, startWidths[0] + deltaPct));
                        w1 = sum - w0;
                    } else {
                        const sum = startWidths[1] + startWidths[2];
                        w1 = Math.max(minW, Math.min(sum - minW, startWidths[1] + deltaPct));
                        w2 = sum - w1;
                    }
                    layout.colWidths = [Math.round(w0 * 10) / 10, Math.round(w1 * 10) / 10, Math.round(w2 * 10) / 10];
                    sheet.style.setProperty('--col-1-fr', `${layout.colWidths[0]}fr`);
                    sheet.style.setProperty('--col-2-fr', `${layout.colWidths[1]}fr`);
                    sheet.style.setProperty('--col-3-fr', `${layout.colWidths[2]}fr`);
                    const d1 = grid.querySelector('.sheet-col-resizer[data-divider="1"]');
                    const d2 = grid.querySelector('.sheet-col-resizer[data-divider="2"]');
                    if (d1) d1.style.left = `${layout.colWidths[0]}%`;
                    if (d2) d2.style.left = `${layout.colWidths[0] + layout.colWidths[1]}%`;
                    if (divider === 1) {
                        const newPortraitW = Math.max(150, Math.min(270, Math.round((layout.colWidths[0] / 100) * gridWidth)));
                        if (!character.portrait) character.portrait = {};
                        character.portrait.width = newPortraitW;
                        sheet.style.setProperty('--col-left-width', `${newPortraitW}px`);
                        updatePortraitControls();
                    }
                    autoFitSheetBoxFonts();
                };

                const onUp = (ue) => {
                    resizer.classList.remove('dragging');
                    try { resizer.releasePointerCapture(ue.pointerId); } catch (err) {}
                    resizer.removeEventListener('pointermove', onMove);
                    resizer.removeEventListener('pointerup', onUp);
                    resizer.removeEventListener('pointercancel', onUp);
                    saveCharacterLocally();
                    updatePrintSheet();
                };

                resizer.addEventListener('pointermove', onMove);
                resizer.addEventListener('pointerup', onUp);
                resizer.addEventListener('pointercancel', onUp);
            });
        });

        // Vertikale Bereichs-Teiler in allen 3 Spalten
        if (!layout.boxHeights || typeof layout.boxHeights !== 'object') {
            layout.boxHeights = {};
        }
        grid.querySelectorAll('.sheet-row-resizer').forEach(resizer => {
            if (resizer.dataset.bound === '1') return;
            resizer.dataset.bound = '1';
            resizer.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const targetType = resizer.dataset.rowResizer;
                const startY = e.clientY;
                const portraitBox = grid.querySelector('.official-portrait-box');
                const abilitiesBox = grid.querySelector('.official-abilities-box');
                const badgesBox = grid.querySelector('.profile-badges-grid');
                const speedBox = grid.querySelector('.official-speed-panel');
                const initBox = grid.querySelector('.official-initiative-box');
                const traitsBox = grid.querySelector('.official-traits-tags-box');
                const overflowBox = grid.querySelector('.official-powers-overflow-box');

                const boxMap = {
                    portrait:   { el: portraitBox,  min: 60, max: 250 },
                    abilities:  { el: abilitiesBox, min: 150, max: 520, cssVar: '--abilities-box-height' },
                    badges:     { el: badgesBox,    min: 58, max: 220, cssVar: '--badges-box-height' },
                    speed:      { el: speedBox,     min: 34, max: 140, cssVar: '--speed-box-height' },
                    initiative: { el: initBox,      min: 20, max: 90,  cssVar: '--initiative-box-height' },
                    traits:     { el: traitsBox,    min: 52, max: 420, cssVar: '--traits-box-height' },
                    overflow:   { el: overflowBox,  min: 70, max: 620, cssVar: '--powers-overflow-max-h', invert: true }
                };
                const cfg = boxMap[targetType];
                if (!cfg || !cfg.el) return;
                const startH = cfg.el.getBoundingClientRect().height / (currentSheetScale || 1);
                resizer.classList.add('dragging');
                try { resizer.setPointerCapture(e.pointerId); } catch (err) {}

                const onMove = (me) => {
                    me.preventDefault();
                    const dy = (me.clientY - startY) / (currentSheetScale || 1);
                    const rawNext = cfg.invert ? (startH - dy) : (startH + dy);
                    const nextH = Math.max(cfg.min, Math.min(cfg.max, Math.round(rawNext)));
                    if (targetType === 'portrait') {
                        const pw = (character.portrait && character.portrait.width) ? character.portrait.width : 200;
                        setPortraitDimensions(pw, nextH, true, false);
                    } else {
                        layout.boxHeights[targetType] = nextH;
                        if (targetType === 'traits') layout.traitsHeight = nextH;
                        if (targetType === 'overflow') layout.overflowHeight = nextH;
                        if (targetType !== 'overflow') cfg.el.classList.add('has-custom-height');
                        sheet.style.setProperty(cfg.cssVar, `${nextH}px`);
                    }
                    autoFitSheetBoxFonts();
                };

                const onUp = (ue) => {
                    resizer.classList.remove('dragging');
                    try { resizer.releasePointerCapture(ue.pointerId); } catch (err) {}
                    resizer.removeEventListener('pointermove', onMove);
                    resizer.removeEventListener('pointerup', onUp);
                    resizer.removeEventListener('pointercancel', onUp);
                    saveCharacterLocally();
                    updatePrintSheet();
                };

                resizer.addEventListener('pointermove', onMove);
                resizer.addEventListener('pointerup', onUp);
                resizer.addEventListener('pointercancel', onUp);
            });
        });
    }

    // -------------------------------------------------------------------------
    // 8b. Heldenbild & Bogen-Größenanpassung
    // -------------------------------------------------------------------------
    function updatePortraitControls() {
        const pw = (character.portrait && character.portrait.width) ? character.portrait.width : 200;
        const ph = (character.portrait && character.portrait.height) ? character.portrait.height : 125;
        const hasImage = Boolean(character.portrait && character.portrait.url);

        if (elements.portraitWidthRange) elements.portraitWidthRange.value = pw;
        if (elements.portraitWidthNum) elements.portraitWidthNum.value = pw;
        if (elements.portraitHeightRange) elements.portraitHeightRange.value = ph;
        if (elements.portraitHeightNum) elements.portraitHeightNum.value = ph;
        if (elements.btnRemovePortrait) elements.btnRemovePortrait.style.display = hasImage ? 'inline-flex' : 'none';
        if (elements.btnFitOriginalSize) {
            elements.btnFitOriginalSize.disabled = !hasImage;
            elements.btnFitOriginalSize.style.opacity = hasImage ? '1' : '0.5';
            elements.btnFitOriginalSize.style.cursor = hasImage ? 'pointer' : 'not-allowed';
        }
    }

    function setPortraitDimensions(w, h, updateInputs = true, persist = true) {
        w = Math.max(150, Math.min(270, parseInt(w, 10) || 200));
        h = Math.max(60, Math.min(250, parseInt(h, 10) || 125));

        if (!character.portrait) character.portrait = {};
        character.portrait.width = w;
        character.portrait.height = h;

        if (updateInputs) {
            if (elements.portraitWidthRange) elements.portraitWidthRange.value = w;
            if (elements.portraitWidthNum) elements.portraitWidthNum.value = w;
            if (elements.portraitHeightRange) elements.portraitHeightRange.value = h;
            if (elements.portraitHeightNum) elements.portraitHeightNum.value = h;
        }

        const sheet = elements.printSheet ? elements.printSheet.querySelector('.official-sheet') : null;
        if (sheet) {
            sheet.style.setProperty('--col-left-width', `${w}px`);
            sheet.style.setProperty('--portrait-height', `${h}px`);

            const grid = sheet.querySelector('.official-grid');
            const gridWidth = (grid && grid.clientWidth > 200) ? grid.clientWidth : 720;
            if (!character.sheetLayout || typeof character.sheetLayout !== 'object') {
                character.sheetLayout = { colWidths: [27, 39, 34], traitsHeight: null, overflowHeight: null, boxHeights: {} };
            }
            const colW = Array.isArray(character.sheetLayout.colWidths) && character.sheetLayout.colWidths.length === 3
                ? [...character.sheetLayout.colWidths]
                : [27, 39, 34];
            const newW0 = Math.max(18, Math.min(48, Math.round((w / gridWidth) * 1000) / 10));
            const remaining = 100 - newW0;
            const prevRest = colW[1] + colW[2];
            const ratio1 = prevRest > 0 ? (colW[1] / prevRest) : (39 / 73);
            let newW1 = Math.max(18, Math.min(remaining - 18, Math.round(remaining * ratio1 * 10) / 10));
            let newW2 = Math.round((remaining - newW1) * 10) / 10;
            character.sheetLayout.colWidths = [newW0, newW1, newW2];

            sheet.style.setProperty('--col-1-fr', `${newW0}fr`);
            sheet.style.setProperty('--col-2-fr', `${newW1}fr`);
            sheet.style.setProperty('--col-3-fr', `${newW2}fr`);
            if (grid) {
                const d1 = grid.querySelector('.sheet-col-resizer[data-divider="1"]');
                const d2 = grid.querySelector('.sheet-col-resizer[data-divider="2"]');
                if (d1) d1.style.left = `${newW0}%`;
                if (d2) d2.style.left = `${newW0 + newW1}%`;
            }
        }

        if (persist) {
            saveCharacterLocally();
        }
    }

    // Slider- & Pixel-Events für Bildbreite
    if (elements.portraitWidthRange) {
        elements.portraitWidthRange.addEventListener('input', e => {
            setPortraitDimensions(e.target.value, character.portrait ? character.portrait.height : 125, true, false);
        });
        elements.portraitWidthRange.addEventListener('change', e => {
            setPortraitDimensions(e.target.value, character.portrait ? character.portrait.height : 125, true, true);
        });
    }

    if (elements.portraitWidthNum) {
        elements.portraitWidthNum.addEventListener('input', e => {
            setPortraitDimensions(e.target.value, character.portrait ? character.portrait.height : 125, true, false);
        });
        elements.portraitWidthNum.addEventListener('change', e => {
            setPortraitDimensions(e.target.value, character.portrait ? character.portrait.height : 125, true, true);
        });
    }

    // Slider- & Pixel-Events für Bildhöhe
    if (elements.portraitHeightRange) {
        elements.portraitHeightRange.addEventListener('input', e => {
            setPortraitDimensions(character.portrait ? character.portrait.width : 200, e.target.value, true, false);
        });
        elements.portraitHeightRange.addEventListener('change', e => {
            setPortraitDimensions(character.portrait ? character.portrait.width : 200, e.target.value, true, true);
        });
    }

    if (elements.portraitHeightNum) {
        elements.portraitHeightNum.addEventListener('input', e => {
            setPortraitDimensions(character.portrait ? character.portrait.width : 200, e.target.value, true, false);
        });
        elements.portraitHeightNum.addEventListener('change', e => {
            setPortraitDimensions(character.portrait ? character.portrait.width : 200, e.target.value, true, true);
        });
    }

    // Bilddatei vom Computer hochladen (mit automatischer Canvas-Komprimierung für LocalStorage)
    function compressImageDataUrl(rawDataUrl, maxDim = 640, callback) {
        const img = new Image();
        img.onload = () => {
            try {
                const srcW = img.naturalWidth || maxDim;
                const srcH = img.naturalHeight || maxDim;
                const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
                const dstW = Math.max(1, Math.round(srcW * scale));
                const dstH = Math.max(1, Math.round(srcH * scale));
                const canvas = document.createElement('canvas');
                canvas.width = dstW;
                canvas.height = dstH;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    callback(rawDataUrl);
                    return;
                }
                ctx.drawImage(img, 0, 0, dstW, dstH);
                const webpUrl = canvas.toDataURL('image/webp', 0.85);
                if (webpUrl && webpUrl.startsWith('data:image/webp') && webpUrl.length < rawDataUrl.length) {
                    callback(webpUrl);
                    return;
                }
                const jpegUrl = canvas.toDataURL('image/jpeg', 0.85);
                callback((jpegUrl && jpegUrl.length < rawDataUrl.length) ? jpegUrl : rawDataUrl);
            } catch (err) {
                callback(rawDataUrl);
            }
        };
        img.onerror = () => callback(rawDataUrl);
        img.src = rawDataUrl;
    }

    if (elements.btnUploadPortrait && elements.portraitFileInput) {
        elements.btnUploadPortrait.addEventListener('click', () => {
            elements.portraitFileInput.click();
        });

        elements.portraitFileInput.addEventListener('change', e => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;

            if (!file.type.startsWith('image/')) {
                showToast(i18nText('toast_invalid_image_type'));
                e.target.value = '';
                return;
            }

            const reader = new FileReader();
            reader.onload = evt => {
                const rawDataUrl = evt.target.result;
                compressImageDataUrl(rawDataUrl, 640, (finalUrl) => {
                    if (!character.portrait) character.portrait = {};
                    character.portrait.url = finalUrl;
                    saveCharacterLocally();
                    updatePrintSheet();
                    showToast(i18nText('toast_portrait_uploaded'));
                });
            };
            reader.readAsDataURL(file);
            e.target.value = '';
        });
    }

    // Bild über URL einfügen
    if (elements.btnUrlPortrait) {
        elements.btnUrlPortrait.addEventListener('click', () => {
            const currentUrl = (character.portrait && character.portrait.url && !character.portrait.url.startsWith('data:')) ? character.portrait.url : '';
            const promptMsg = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('prompt_image_url') : "Internet-Adresse (URL) des Heldenbildes eingeben:";
            const newUrl = prompt(promptMsg, currentUrl);
            if (newUrl !== null) {
                const trimmed = newUrl.trim();
                const safeUrl = sanitizeImageUrl(trimmed);
                if (trimmed && !safeUrl) {
                    showToast(i18nText('toast_image_err', null, 'Fehler: Das Bild konnte nicht geladen werden.'));
                    return;
                }
                if (!character.portrait) character.portrait = {};
                character.portrait.url = safeUrl;
                saveCharacterLocally();
                updatePrintSheet();
                showToast(safeUrl ? ((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_portrait_url') : "Bild-URL übernommen!") : ((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_portrait_removed') : "Bild entfernt."));
            }
        });
    }

    // Bild entfernen
    if (elements.btnRemovePortrait) {
        elements.btnRemovePortrait.addEventListener('click', () => {
            if (character.portrait) {
                character.portrait.url = '';
            }
            saveCharacterLocally();
            updatePrintSheet();
            showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_portrait_removed') : "Charakterbild entfernt.");
        });
    }

    // Button: "📐 An Originalgröße anpassen"
    if (elements.btnFitOriginalSize) {
        elements.btnFitOriginalSize.addEventListener('click', () => {
            if (!character.portrait || !character.portrait.url) {
                showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_need_image') : "Bitte lade zuerst ein Bild hoch oder gib eine Bild-URL ein.");
                return;
            }

            const img = new Image();
            img.onload = () => {
                const natW = img.naturalWidth || 200;
                const natH = img.naturalHeight || 125;
                const ratio = natW / natH;

                let currentW = (character.portrait && character.portrait.width) ? character.portrait.width : 200;
                let targetW = currentW;
                let targetH = Math.round(targetW / ratio);

                if (targetH > 240) {
                    targetH = 240;
                    targetW = Math.round(targetH * ratio);
                    targetW = Math.max(150, Math.min(265, targetW));
                } else if (targetH < 60) {
                    targetH = 60;
                    targetW = Math.round(targetH * ratio);
                    targetW = Math.max(150, Math.min(265, targetW));
                }

                targetW = Math.round(targetW);
                targetH = Math.round(targetH);

                character.portrait.fit = 'contain';
                setPortraitDimensions(targetW, targetH, true, true);
                updatePrintSheet();
                showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_portrait_fit', { w: targetW, h: targetH }) : `Vorschau an Originalbild angepasst: ${targetW} × ${targetH} px.`);
            };
            img.onerror = () => {
                showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_image_err') : "Fehler: Das Bild konnte nicht geladen werden.");
            };
            img.src = character.portrait.url;
        });
    }

    // Button: "↺ Standard"
    if (elements.btnResetPortraitSize) {
        elements.btnResetPortraitSize.addEventListener('click', () => {
            if (!character.portrait) character.portrait = {};
            character.portrait.fit = 'cover';
            character.sheetLayout = { colWidths: [27, 39, 34], traitsHeight: null, overflowHeight: null, boxHeights: {} };
            setPortraitDimensions(200, 125, true, true);
            updatePrintSheet();
            showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_portrait_reset') : "Standardgröße wiederhergestellt (200 × 125 px).");
        });
    }

    // Textgröße des Charakterbogens (--sheet-font-scale, 85% - 130%)
    function applySheetFontScale(scaleVal, persist = true) {
        const clamped = Math.min(1.3, Math.max(0.85, Math.round(scaleVal * 20) / 20));
        sheetFontScale = clamped;
        const pct = Math.round(clamped * 100);
        if (elements.printSheet) {
            elements.printSheet.style.setProperty('--sheet-font-scale', String(clamped));
        }
        if (elements.sheetFontScaleRange) {
            elements.sheetFontScaleRange.value = String(pct);
        }
        if (elements.btnResetFontScale) {
            elements.btnResetFontScale.textContent = `${pct}%`;
        }
        if (elements.btnFsFontReset) {
            elements.btnFsFontReset.textContent = `${pct}%`;
        }
        if (persist) {
            try {
                localStorage.setItem('mmrpg_sheet_font_scale', String(clamped));
            } catch (e) {}
            if (elements.printSheet && elements.printSheet.querySelector('.official-sheet')) {
                updatePrintSheet();
            }
        }
        checkPrintOverflow();
    }

    if (elements.sheetFontScaleRange) {
        elements.sheetFontScaleRange.addEventListener('input', e => {
            const pct = parseInt(e.target.value, 10) || 100;
            applySheetFontScale(pct / 100, true);
        });
    }
    if (elements.btnFontScaleDec) {
        elements.btnFontScaleDec.addEventListener('click', () => {
            applySheetFontScale(sheetFontScale - 0.05, true);
        });
    }
    if (elements.btnFontScaleInc) {
        elements.btnFontScaleInc.addEventListener('click', () => {
            applySheetFontScale(sheetFontScale + 0.05, true);
        });
    }
    if (elements.btnResetFontScale) {
        elements.btnResetFontScale.addEventListener('click', () => {
            applySheetFontScale(1, true);
        });
    }

    // -------------------------------------------------------------------------
    // 9. Umschalten zwischen Editor und Bogen-Vorschau + Mobil-Zoom
    // -------------------------------------------------------------------------
    function checkPrintOverflow() {
        if (!elements.sheetOverflowWarning || !elements.printSheet) return;
        const isPreview = elements.printSheet.classList.contains('preview-mode');
        if (!isPreview) {
            elements.sheetOverflowWarning.style.display = 'none';
            return;
        }
        const sheet = elements.printSheet.querySelector('.official-sheet');
        if (!sheet) {
            elements.sheetOverflowWarning.style.display = 'none';
            return;
        }
        const boxes = [
            elements.printSheet,
            sheet,
            sheet.querySelector('.col-left'),
            sheet.querySelector('.col-middle'),
            sheet.querySelector('.col-right'),
            sheet.querySelector('.official-powers-box'),
            sheet.querySelector('.official-bio-box')
        ];
        const hasOverflow = boxes.some(el => el && el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 4);
        if (hasOverflow) {
            elements.sheetOverflowWarning.textContent = i18nText('sheet_overflow_warning');
            elements.sheetOverflowWarning.style.display = 'block';
        } else {
            elements.sheetOverflowWarning.style.display = 'none';
        }
    }

    function updateFullscreenUI() {
        if (elements.fullscreenControlsBar) {
            elements.fullscreenControlsBar.style.display = (isSheetFullscreen && !fullscreenBarHidden) ? 'flex' : 'none';
        }
        if (elements.fullscreenFloatingRestore) {
            elements.fullscreenFloatingRestore.style.display = (isSheetFullscreen && fullscreenBarHidden) ? 'flex' : 'none';
        }
        if (elements.sheetPreviewWrapper) {
            elements.sheetPreviewWrapper.classList.toggle('fs-bar-hidden', isSheetFullscreen && fullscreenBarHidden);
            elements.sheetPreviewWrapper.classList.toggle('fullscreen-responsive-mode', isSheetFullscreen && fullscreenLayout === 'responsive');
            elements.sheetPreviewWrapper.classList.toggle('fullscreen-a4-mode', isSheetFullscreen && fullscreenLayout === 'a4');
        }
        if (elements.btnFsLayoutToggle) {
            elements.btnFsLayoutToggle.textContent = (fullscreenLayout === 'responsive')
                ? i18nText('fs_layout_a4', null, '📄 DIN-A4-Layout')
                : i18nText('fs_layout_responsive', null, '📱 Leseansicht');
        }
        if (elements.fsZoomControls) {
            elements.fsZoomControls.style.display = (isSheetFullscreen && fullscreenLayout === 'a4') ? 'inline-flex' : 'none';
        }
        if (elements.btnFsNativeToggle) {
            const supportsNative = Boolean(document.documentElement && typeof document.documentElement.requestFullscreen === 'function');
            elements.btnFsNativeToggle.style.display = supportsNative ? 'inline-flex' : 'none';
            if (supportsNative) {
                elements.btnFsNativeToggle.textContent = document.fullscreenElement
                    ? i18nText('fs_native_exit', null, '↙ Browser-Vollbild aus')
                    : i18nText('fs_native_enter', null, '⛶ Browser-Vollbild');
            }
        }
    }

    function updateSheetScale() {
        if (!elements.printSheet || !elements.sheetPreviewWrapper || !elements.sheetZoomStage) return;
        const isPreview = elements.printSheet.classList.contains('preview-mode');
        if (!isPreview) {
            if (elements.previewZoomBar) elements.previewZoomBar.style.display = 'none';
            elements.printSheet.style.transform = '';
            elements.printSheet.style.transformOrigin = '';
            elements.printSheet.style.margin = '';
            elements.sheetZoomStage.style.width = '';
            elements.sheetZoomStage.style.height = '';
            currentSheetScale = 1;
            checkPrintOverflow();
            return;
        }

        if (isSheetFullscreen) {
            if (elements.previewZoomBar) elements.previewZoomBar.style.display = 'none';
            if (fullscreenLayout === 'responsive') {
                elements.printSheet.style.transform = '';
                elements.printSheet.style.transformOrigin = '';
                elements.printSheet.style.margin = '';
                elements.sheetZoomStage.style.width = '';
                elements.sheetZoomStage.style.height = '';
                currentSheetScale = 1;
                checkPrintOverflow();
                return;
            }
            const sheetW = elements.printSheet.offsetWidth || 794;
            const sheetH = elements.printSheet.offsetHeight || 1123;
            const availW = Math.max(240, (window.innerWidth || 1024) - 28);
            const availH = Math.max(260, (window.innerHeight || 768) - (fullscreenBarHidden ? 36 : 88));
            const fitScale = Math.min(1.5, Math.max(0.25, Math.min(availW / sheetW, availH / sheetH)));
            const effectiveScale = fullscreenCustomZoom !== null
                ? Math.min(2.0, Math.max(0.3, fullscreenCustomZoom))
                : fitScale;

            currentSheetScale = effectiveScale;
            elements.printSheet.style.transformOrigin = 'top left';
            elements.printSheet.style.transform = `scale(${effectiveScale.toFixed(4)})`;
            elements.printSheet.style.margin = '0';
            elements.sheetZoomStage.style.width = `${Math.round(sheetW * effectiveScale)}px`;
            elements.sheetZoomStage.style.height = `${Math.round(sheetH * effectiveScale)}px`;
            if (elements.fsZoomPercent) {
                elements.fsZoomPercent.textContent = `${Math.round(effectiveScale * 100)}%`;
            }
            if (elements.btnFsZoomFit) {
                const isFit = fullscreenCustomZoom === null || Math.abs(effectiveScale - fitScale) < 0.02;
                elements.btnFsZoomFit.classList.toggle('btn-primary', isFit);
                elements.btnFsZoomFit.classList.toggle('btn-secondary', !isFit);
            }
            checkPrintOverflow();
            return;
        }

        const sheetW = elements.printSheet.offsetWidth || 794;
        const sheetH = elements.printSheet.offsetHeight || 1123;
        const wrapperW = elements.sheetPreviewWrapper.clientWidth || window.innerWidth;
        const availableW = Math.max(240, wrapperW - 12);

        if (availableW >= sheetW) {
            currentSheetScale = 1;
            customSheetScale = null;
            elements.printSheet.style.transform = '';
            elements.printSheet.style.transformOrigin = '';
            elements.printSheet.style.margin = '';
            elements.sheetZoomStage.style.width = '';
            elements.sheetZoomStage.style.height = '';
            if (elements.previewZoomBar) elements.previewZoomBar.style.display = 'none';
            checkPrintOverflow();
            return;
        }

        const fitScale = Math.max(0.25, availableW / sheetW);
        const effectiveScale = customSheetScale !== null
            ? Math.min(1.6, Math.max(fitScale, customSheetScale))
            : fitScale;

        currentSheetScale = effectiveScale;
        elements.printSheet.style.transformOrigin = 'top left';
        elements.printSheet.style.transform = `scale(${effectiveScale.toFixed(4)})`;
        elements.printSheet.style.margin = '0';

        elements.sheetZoomStage.style.width = `${Math.round(sheetW * effectiveScale)}px`;
        elements.sheetZoomStage.style.height = `${Math.round(sheetH * effectiveScale)}px`;

        if (elements.previewZoomBar) {
            elements.previewZoomBar.style.display = 'flex';
        }
        if (elements.zoomPercentDisplay) {
            elements.zoomPercentDisplay.textContent = `${Math.round(effectiveScale * 100)}%`;
        }
        if (elements.btnZoomFit) {
            const isFit = customSheetScale === null || Math.abs(effectiveScale - fitScale) < 0.02;
            elements.btnZoomFit.classList.toggle('btn-primary', isFit);
            elements.btnZoomFit.classList.toggle('btn-secondary', !isFit);
        }
        checkPrintOverflow();
    }

    function enterSheetFullscreen(tryNative = true) {
        if (isSheetFullscreen) return;
        fullscreenSavedScrollY = window.scrollY || (document.documentElement && document.documentElement.scrollTop) || 0;
        fullscreenOpenedFromEditor = Boolean(elements.mainContent && elements.mainContent.style.display !== 'none');

        fullscreenLayout = (window.innerWidth <= 850) ? 'responsive' : 'a4';
        fullscreenCustomZoom = null;
        fullscreenBarHidden = false;
        isSheetFullscreen = true;

        if (elements.mainContent) elements.mainContent.style.display = 'none';
        if (elements.printSheet) elements.printSheet.classList.add('preview-mode');
        if (document.documentElement) document.documentElement.classList.add('sheet-fullscreen-active');
        if (document.body) document.body.classList.add('sheet-fullscreen-active');
        if (elements.sheetPreviewWrapper) elements.sheetPreviewWrapper.classList.add('fullscreen-overlay');

        updatePrintSheet();
        applySheetFontScale(sheetFontScale, false);
        updateFullscreenUI();
        updateSheetScale();

        if (tryNative && window.innerWidth > 850 && document.documentElement && typeof document.documentElement.requestFullscreen === 'function') {
            try {
                const req = document.documentElement.requestFullscreen();
                if (req && typeof req.then === 'function') {
                    req.then(() => {
                        wasNativeFullscreen = true;
                        updateFullscreenUI();
                        updateSheetScale();
                    }).catch(() => {});
                }
            } catch (err) {}
        }
    }

    function exitSheetFullscreen(skipNativeExit = false) {
        if (!isSheetFullscreen) return;
        isClosingFullscreen = true;
        isSheetFullscreen = false;
        fullscreenBarHidden = false;
        fullscreenCustomZoom = null;

        if (document.documentElement) document.documentElement.classList.remove('sheet-fullscreen-active');
        if (document.body) document.body.classList.remove('sheet-fullscreen-active');
        if (elements.sheetPreviewWrapper) {
            elements.sheetPreviewWrapper.classList.remove('fullscreen-overlay', 'fullscreen-responsive-mode', 'fullscreen-a4-mode', 'fs-bar-hidden');
        }

        if (fullscreenOpenedFromEditor) {
            if (elements.mainContent) elements.mainContent.style.display = 'block';
            if (elements.printSheet) elements.printSheet.classList.remove('preview-mode');
            if (elements.previewToolbar) elements.previewToolbar.classList.remove('active');
        }

        if (!skipNativeExit && document.fullscreenElement && typeof document.exitFullscreen === 'function') {
            try {
                const ex = document.exitFullscreen();
                if (ex && typeof ex.catch === 'function') ex.catch(() => {});
            } catch (err) {}
        }
        wasNativeFullscreen = false;

        updateFullscreenUI();
        updateSheetScale();
        applySheetFontScale(sheetFontScale, false);

        const restoreScroll = () => {
            if (typeof window.scrollTo === 'function') {
                window.scrollTo(0, fullscreenSavedScrollY || 0);
            }
        };
        restoreScroll();
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => restoreScroll());
        }
        setTimeout(() => { isClosingFullscreen = false; }, 80);
    }

    if (elements.btnOpenFullscreen) {
        elements.btnOpenFullscreen.addEventListener('click', () => enterSheetFullscreen(true));
    }
    if (elements.btnMobileFullscreen) {
        elements.btnMobileFullscreen.addEventListener('click', () => enterSheetFullscreen(false));
    }
    if (elements.btnExitFullscreen) {
        elements.btnExitFullscreen.addEventListener('click', () => exitSheetFullscreen(false));
    }
    if (elements.btnFsExitFloating) {
        elements.btnFsExitFloating.addEventListener('click', () => exitSheetFullscreen(false));
    }
    if (elements.btnFsLayoutToggle) {
        elements.btnFsLayoutToggle.addEventListener('click', () => {
            fullscreenLayout = (fullscreenLayout === 'responsive') ? 'a4' : 'responsive';
            fullscreenCustomZoom = null;
            if (elements.sheetPreviewWrapper) {
                elements.sheetPreviewWrapper.scrollTop = 0;
                elements.sheetPreviewWrapper.scrollLeft = 0;
            }
            updateFullscreenUI();
            updateSheetScale();
        });
    }
    if (elements.btnFsZoomFit) {
        elements.btnFsZoomFit.addEventListener('click', () => {
            fullscreenCustomZoom = null;
            if (elements.sheetPreviewWrapper) elements.sheetPreviewWrapper.scrollLeft = 0;
            updateSheetScale();
        });
    }
    if (elements.btnFsZoomIn) {
        elements.btnFsZoomIn.addEventListener('click', () => {
            if (fullscreenLayout !== 'a4') return;
            fullscreenCustomZoom = Math.min(2.0, (currentSheetScale || 1) + 0.1);
            updateSheetScale();
        });
    }
    if (elements.btnFsZoomOut) {
        elements.btnFsZoomOut.addEventListener('click', () => {
            if (fullscreenLayout !== 'a4') return;
            const sheetW = (elements.printSheet && elements.printSheet.offsetWidth) || 794;
            const sheetH = (elements.printSheet && elements.printSheet.offsetHeight) || 1123;
            const availW = Math.max(240, (window.innerWidth || 1024) - 28);
            const availH = Math.max(260, (window.innerHeight || 768) - (fullscreenBarHidden ? 36 : 88));
            const fitScale = Math.min(1.5, Math.max(0.25, Math.min(availW / sheetW, availH / sheetH)));
            const next = (currentSheetScale || fitScale) - 0.1;
            fullscreenCustomZoom = next <= fitScale + 0.01 ? null : Math.max(0.3, next);
            updateSheetScale();
        });
    }
    if (elements.btnFsFontDec) {
        elements.btnFsFontDec.addEventListener('click', () => applySheetFontScale(sheetFontScale - 0.05, true));
    }
    if (elements.btnFsFontInc) {
        elements.btnFsFontInc.addEventListener('click', () => applySheetFontScale(sheetFontScale + 0.05, true));
    }
    if (elements.btnFsFontReset) {
        elements.btnFsFontReset.addEventListener('click', () => applySheetFontScale(1, true));
    }
    if (elements.btnFsNativeToggle) {
        elements.btnFsNativeToggle.addEventListener('click', () => {
            if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
                document.exitFullscreen().catch(() => {});
            } else if (document.documentElement && typeof document.documentElement.requestFullscreen === 'function') {
                document.documentElement.requestFullscreen().then(() => {
                    wasNativeFullscreen = true;
                    updateFullscreenUI();
                }).catch(() => {});
            }
        });
    }
    if (elements.btnFsPrint) {
        elements.btnFsPrint.addEventListener('click', () => {
            updatePrintSheet();
            showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_printed') : "Druckdialog wird geöffnet...");
            setTimeout(() => {
                window.print();
            }, 150);
        });
    }
    if (elements.btnFsHideBar) {
        elements.btnFsHideBar.addEventListener('click', () => {
            fullscreenBarHidden = true;
            updateFullscreenUI();
            updateSheetScale();
        });
    }
    if (elements.btnFsShowBar) {
        elements.btnFsShowBar.addEventListener('click', () => {
            fullscreenBarHidden = false;
            updateFullscreenUI();
            updateSheetScale();
        });
    }

    document.addEventListener('fullscreenchange', () => {
        if (document.fullscreenElement) {
            wasNativeFullscreen = true;
            updateFullscreenUI();
            updateSheetScale();
        } else {
            if (wasNativeFullscreen && isSheetFullscreen && !isClosingFullscreen) {
                exitSheetFullscreen(true);
            } else {
                wasNativeFullscreen = false;
                updateFullscreenUI();
                updateSheetScale();
            }
        }
    });

    if (elements.btnZoomFit) {
        elements.btnZoomFit.addEventListener('click', () => {
            customSheetScale = null;
            if (elements.sheetPreviewWrapper) elements.sheetPreviewWrapper.scrollLeft = 0;
            updateSheetScale();
        });
    }

    if (elements.btnZoomIn) {
        elements.btnZoomIn.addEventListener('click', () => {
            customSheetScale = Math.min(1.6, (currentSheetScale || 0.45) + 0.1);
            updateSheetScale();
        });
    }

    if (elements.btnZoomOut) {
        elements.btnZoomOut.addEventListener('click', () => {
            const sheetW = (elements.printSheet && elements.printSheet.offsetWidth) || 794;
            const wrapperW = (elements.sheetPreviewWrapper && elements.sheetPreviewWrapper.clientWidth) || window.innerWidth;
            const fitScale = Math.max(0.25, (wrapperW - 12) / sheetW);
            const next = (currentSheetScale || fitScale) - 0.1;
            customSheetScale = next <= fitScale + 0.01 ? null : next;
            updateSheetScale();
        });
    }

    window.addEventListener('resize', () => {
        if (elements.printSheet && elements.printSheet.classList.contains('preview-mode')) {
            updateSheetScale();
        }
    });

    if (elements.tabEditor) {
        elements.tabEditor.addEventListener('click', () => {
            if (isSheetFullscreen) exitSheetFullscreen(false);
            elements.tabEditor.classList.add('active');
            if (elements.tabPreview) elements.tabPreview.classList.remove('active');
            if (elements.mainContent) elements.mainContent.style.display = 'block';
            if (elements.printSheet) elements.printSheet.classList.remove('preview-mode');
            if (elements.previewToolbar) elements.previewToolbar.classList.remove('active');
            updateSheetScale();
        });
    }

    if (elements.tabPreview) {
        elements.tabPreview.addEventListener('click', () => {
            elements.tabPreview.classList.add('active');
            if (elements.tabEditor) elements.tabEditor.classList.remove('active');
            if (elements.mainContent) elements.mainContent.style.display = 'none';
            customSheetScale = null;
            updatePrintSheet();
            if (elements.printSheet) elements.printSheet.classList.add('preview-mode');
            if (elements.previewToolbar) elements.previewToolbar.classList.add('active');
            requestAnimationFrame(() => updateSheetScale());
        });
    }

    // -------------------------------------------------------------------------
    // 10. Drucken & PDF-Export
    // -------------------------------------------------------------------------
    if (elements.btnPrint) {
        elements.btnPrint.addEventListener('click', () => {
            updatePrintSheet();
            showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_printed') : "Druckdialog wird geöffnet...");
            setTimeout(() => {
                window.print();
            }, 150);
        });
    }

    // -------------------------------------------------------------------------
    // 11. Speichern, Laden, JSON-Export & Code-Share
    // -------------------------------------------------------------------------
    function safeSaveToStorage(key, serialized) {
        try {
            localStorage.setItem(key, serialized);
            return true;
        } catch (e) {
            console.error("Fehler beim lokalen Speichern:", e);
            if (!hasWarnedStorageQuota) {
                hasWarnedStorageQuota = true;
                showToast(i18nText('toast_storage_full'));
            }
            return false;
        }
    }

    function saveCharacterLocally() {
        safeSaveToStorage('mmrpg_current_character', JSON.stringify(character));
        if (character && character.id) {
            let roster = getRoster();
            const idx = roster.findIndex(item => item.id === character.id);
            if (idx >= 0) {
                roster[idx].name = (character.name && character.name.trim()) ? character.name : i18nText('lbl_unnamed_hero');
                roster[idx].rank = character.rank || 1;
                roster[idx].updatedAt = Date.now();
                roster[idx].data = JSON.parse(JSON.stringify(character));
                safeSaveToStorage('mmrpg_saved_roster', JSON.stringify(roster));
            }
        }
    }

    function loadSavedCharacter() {
        try {
            const data = localStorage.getItem('mmrpg_current_character');
            return data ? JSON.parse(data) : null;
        } catch (e) {
            return null;
        }
    }

    function saveToRoster(char) {
        if (!char) return;
        ensureCharacterStructure(char);
        if (!char.id || char.id === 'char-blank') {
            char.id = 'char-' + Date.now();
        }
        let roster = getRoster();
        const existingIdx = roster.findIndex(item => item.id === char.id);
        const heroRecord = {
            id: char.id,
            name: (char.name && char.name.trim()) ? char.name : i18nText('lbl_unnamed_hero'),
            rank: char.rank || 1,
            updatedAt: Date.now(),
            data: JSON.parse(JSON.stringify(char))
        };

        if (existingIdx >= 0) {
            roster[existingIdx] = heroRecord;
        } else {
            roster.unshift(heroRecord);
        }

        safeSaveToStorage('mmrpg_saved_roster', JSON.stringify(roster));
        populateRosterDropdown();
    }

    function updateActiveRosterOptionLabel() {
        if (!elements.presetSelect || !character || !character.id) return;
        const opt = Array.from(elements.presetSelect.options).find(o => o.value === character.id);
        if (opt) {
            const heroName = (character.name && character.name.trim()) ? character.name : i18nText('lbl_unnamed_char');
            opt.textContent = `${heroName} (Rank ${character.rank || 1})`;
        }
    }

    function populateRosterDropdown() {
        if (!elements.presetSelect) return;
        const roster = getRoster();
        const currentId = character ? character.id : '';

        const defaultLabel = i18nText('preset_default', null, '★ Helden-Verwaltung...');
        const blankLabel = i18nText('preset_blank', null, '+ Neues leeres Blatt (Rank 1)');
        const optgroupLabel = i18nText('roster_optgroup_label', { n: roster.length, count: roster.length }, `Gespeicherte Helden (${roster.length})`);
        const fallbackCharName = i18nText('lbl_unnamed_char', null, 'Held');

        let html = `<option value="">${escapeHtml(defaultLabel)}</option>`;
        html += `<option value="blank">${escapeHtml(blankLabel)}</option>`;

        if (roster.length > 0) {
            html += `<optgroup label="${escapeHtml(optgroupLabel)}">`;
            roster.forEach(item => {
                const isSelected = item.id === currentId ? 'selected' : '';
                html += `<option value="${escapeHtml(item.id)}" ${isSelected}>${escapeHtml(item.name || fallbackCharName)} (Rank ${item.rank || 1})</option>`;
            });
            html += `</optgroup>`;
        }

        elements.presetSelect.innerHTML = html;
        if (currentId && roster.some(item => item.id === currentId)) {
            elements.presetSelect.value = currentId;
        } else {
            elements.presetSelect.value = '';
        }

        updateDeleteHeroButton();
    }

    function updateDeleteHeroButton() {
        if (!elements.btnDeleteHero || !elements.presetSelect) return;
        const val = elements.presetSelect.value;
        const roster = getRoster();
        const isSavedHero = roster.some(item => item.id === val);
        elements.btnDeleteHero.style.display = isSavedHero ? 'inline-flex' : 'none';
        if (isSavedHero) {
            const delTitle = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('btn_delete_hero_title') : 'Ausgewählten Helden löschen';
            elements.btnDeleteHero.setAttribute('title', delTitle);
        }
    }

    if (elements.presetSelect) {
        elements.presetSelect.addEventListener('change', e => {
            const val = e.target.value;
            if (!val) {
                updateDeleteHeroButton();
                return;
            }

            if (val === 'blank') {
                const confirmMsg = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('confirm_reset') : "Neues leeres Blatt erstellen? Nicht gespeicherte Änderungen werden überschrieben.";
                if (confirm(confirmMsg)) {
                    character = JSON.parse(JSON.stringify(SAMPLE_CHARACTERS["blank"]));
                    character.id = 'char-' + Date.now();
                    saveCharacterLocally();
                    renderAll();
                    populateRosterDropdown();
                    showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_reset_sheet') : "Neues leeres Charakterblatt erstellt.");
                } else {
                    populateRosterDropdown();
                }
            } else {
                const roster = getRoster();
                const found = roster.find(item => item.id === val);
                if (found && found.data) {
                    character = JSON.parse(JSON.stringify(found.data));
                    saveCharacterLocally();
                    renderAll();
                    showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_loaded', { name: character.name || 'Held' }) : `"${character.name || 'Held'}" geladen!`);
                }
                updateDeleteHeroButton();
            }
        });
    }

    if (elements.btnDeleteHero) {
        elements.btnDeleteHero.addEventListener('click', () => {
            const val = elements.presetSelect ? elements.presetSelect.value : '';
            if (!val || val === 'blank') return;
            const roster = getRoster();
            const found = roster.find(item => item.id === val);
            if (!found) return;

            const name = found.name || 'Held';
            const confirmMsg = (typeof MMRPG_I18N !== 'undefined')
                ? MMRPG_I18N.t('confirm_delete_hero', { name })
                : `Möchtest du den Helden "${name}" wirklich aus deinen gespeicherten Charakteren löschen?`;

            if (confirm(confirmMsg)) {
                const updatedRoster = roster.filter(item => item.id !== val);
                try {
                    localStorage.setItem('mmrpg_saved_roster', JSON.stringify(updatedRoster));
                } catch (e) {}

                if (character.id === val) {
                    character = JSON.parse(JSON.stringify(SAMPLE_CHARACTERS["blank"]));
                    character.id = 'char-' + Date.now();
                    saveCharacterLocally();
                    renderAll();
                }

                populateRosterDropdown();
                const toastMsg = (typeof MMRPG_I18N !== 'undefined')
                    ? MMRPG_I18N.t('toast_hero_deleted', { name })
                    : `Held "${name}" wurde gelöscht.`;
                showToast(toastMsg);
            }
        });
    }

    if (elements.btnExportJson) {
        elements.btnExportJson.addEventListener('click', () => {
            saveToRoster(character);
            saveCharacterLocally();

            const fileName = (character.name ? character.name.toLowerCase().replace(/[^a-z0-9]/g, '_') : 'hero') + '_sheet.json';
            const jsonStr = JSON.stringify(character, null, 2);
            const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
            const blobUrl = URL.createObjectURL(blob);
            const downloadAnchor = document.createElement('a');
            downloadAnchor.setAttribute('href', blobUrl);
            downloadAnchor.setAttribute('download', fileName);
            document.body.appendChild(downloadAnchor);
            downloadAnchor.click();
            downloadAnchor.remove();
            setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);

            const saveToast = i18nText('toast_saved', { name: character.name || i18nText('lbl_unnamed_char') });
            showToast(saveToast);
        });
    }

    if (elements.btnImportJson && elements.fileInput) {
        elements.btnImportJson.addEventListener('click', () => {
            elements.fileInput.click();
        });
    }

    if (elements.fileInput) {
        elements.fileInput.addEventListener('change', e => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = event => {
                try {
                    const imported = JSON.parse(event.target.result);
                    if (imported && typeof imported === 'object' && !Array.isArray(imported) && (imported.abilities || imported.rank || imported.name)) {
                        character = imported;
                        ensureCharacterStructure(character);
                        sortCharacterEntries({ skipIfFocused: false });
                        saveToRoster(character);
                        saveCharacterLocally();
                        renderAll();
                        showToast(i18nText('toast_loaded', { name: character.name || i18nText('lbl_unnamed_char') }));
                    } else {
                        alert(i18nText('alert_invalid_json'));
                    }
                } catch (err) {
                    alert(i18nText('alert_read_error', { msg: err.message, error: err.message }));
                }
            };
            reader.readAsText(file);
            elements.fileInput.value = '';
        });
    }

    // -------------------------------------------------------------------------
    // Einstellungen & Spenden Modals
    // -------------------------------------------------------------------------
    if (elements.btnSettingsOpen && elements.settingsModal) {
        elements.btnSettingsOpen.addEventListener('click', () => {
            elements.settingsModal.classList.add('active');
        });
    }

    if (elements.btnCloseSettings && elements.settingsModal) {
        elements.btnCloseSettings.addEventListener('click', () => {
            elements.settingsModal.classList.remove('active');
        });
    }

    if (elements.btnCloseSettingsDone && elements.settingsModal) {
        elements.btnCloseSettingsDone.addEventListener('click', () => {
            elements.settingsModal.classList.remove('active');
        });
    }

    if (elements.settingsModal) {
        elements.settingsModal.addEventListener('click', e => {
            if (e.target === elements.settingsModal) {
                elements.settingsModal.classList.remove('active');
            }
        });
    }

    // -------------------------------------------------------------------------
    // 11.1. Kompendium / Bibliothek (Powers, Traits & Tags Picker mit Sofortsuche)
    // -------------------------------------------------------------------------
    compendiumMode = 'powers';

    function updateCompendiumSlotsPill() {
        if (!elements.compendiumSlotsPill || typeof MMRPG_RULES === 'undefined') return;
        if (compendiumMode === 'tags') {
            elements.compendiumSlotsPill.style.display = 'none';
            return;
        }
        elements.compendiumSlotsPill.style.display = 'inline-block';
        const limits = MMRPG_RULES.calculateRuleLimits(character);
        if (compendiumMode === 'powers') {
            elements.compendiumSlotsPill.textContent = `${limits.actualPowers} / ${limits.allowedPowers}`;
            elements.compendiumSlotsPill.className = `compendium-slots-pill${limits.actualPowers > limits.allowedPowers ? ' pill-over' : ''}`;
        } else {
            const freeSuffix = limits.freeTraits > 0 ? ` (+${limits.freeTraits})` : '';
            elements.compendiumSlotsPill.textContent = `${limits.actualBudgetTraits} / ${limits.allowedTraits}${freeSuffix}`;
            elements.compendiumSlotsPill.className = `compendium-slots-pill${limits.actualBudgetTraits > limits.allowedTraits ? ' pill-over' : ''}`;
        }
    }

    function openCompendium(mode) {
        compendiumMode = mode;
        elements.compendiumSearchInput.value = '';

        if (mode === 'powers') {
            const titlePowers = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('compendium_title_powers') : '📖 Kräfte-Bibliothek (Offizielles Regelwerk)';
            elements.compendiumTitle.innerHTML = escapeHtml(titlePowers);
            elements.compendiumFilterSet.style.display = 'block';
            const allSetsPrompt = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('compendium_all_sets') : 'Alle Kraftgruppen';
            elements.compendiumFilterSet.innerHTML = `<option value="">${escapeHtml(allSetsPrompt)}</option>` + 
                MMRPG_RULES.POWER_SETS.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
            const searchPowersPh = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('compendium_search_powers_ph') : '🔍 Suchen nach Kraft (z.B. Mighty, Shield, Blast, Flight)...';
            elements.compendiumSearchInput.placeholder = searchPowersPh;
        } else if (mode === 'tags') {
            const titleTags = i18nText('compendium_title_tags', null, '📖 Tags-Bibliothek (Offizielle Tags)');
            elements.compendiumTitle.innerHTML = escapeHtml(titleTags);
            elements.compendiumFilterSet.style.display = 'none';
            elements.compendiumSearchInput.placeholder = i18nText('compendium_search_tags_ph', null, '🔍 Suchen nach Tag (z.B. Mentor, Supernatural, Heroic)...');
        } else {
            const titleTraits = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('compendium_title_traits') : '📖 Traits-Bibliothek (Offizielle Charaktereigenschaften)';
            elements.compendiumTitle.innerHTML = escapeHtml(titleTraits);
            elements.compendiumFilterSet.style.display = 'none';
            const searchTraitsPh = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('compendium_search_traits_ph') : '🔍 Suchen nach Trait (z.B. Reflexes, Senses, Combat)...';
            elements.compendiumSearchInput.placeholder = searchTraitsPh;
        }
        updateCompendiumSlotsPill();
        renderCompendiumResults();
        elements.compendiumModal.classList.add('active');
        elements.compendiumSearchInput.focus();
    }

    function renderCompendiumResults() {
        if (typeof MMRPG_COMPENDIUM === 'undefined') return;
        updateCompendiumSlotsPill();
        const prevScrollTop = elements.compendiumResultsList.scrollTop;
        const query = (elements.compendiumSearchInput.value || '').trim().toLowerCase();
        const setFilter = elements.compendiumFilterSet ? elements.compendiumFilterSet.value : '';
        const curLang = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.currentLang : 'de';
        const sortLocale = getSortLocale();
        const addBtnText = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('btn_add_compendium') : '+ Hinzufügen';
        const alreadyAddedTxt = i18nText('compendium_already_added', null, '✓ Gewählt');

        if (compendiumMode === 'powers') {
            let list = [...(MMRPG_COMPENDIUM.POWERS || [])];
            if (setFilter) {
                list = list.filter(p => {
                    const clean = (typeof MMRPG_COMPENDIUM.getCleanSetName === 'function') ? MMRPG_COMPENDIUM.getCleanSetName(p.set) : p.set;
                    return clean.toLowerCase() === setFilter.toLowerCase() || p.set === setFilter;
                });
            }
            if (query) {
                list = list.filter(p => {
                    const loc = (typeof MMRPG_COMPENDIUM.getLocalizedPower === 'function') ? MMRPG_COMPENDIUM.getLocalizedPower(p, curLang) : p;
                    return p.name.toLowerCase().includes(query) || 
                        p.set.toLowerCase().includes(query) || 
                        (p.effect && p.effect.toLowerCase().includes(query)) ||
                        (loc && loc.effect && loc.effect.toLowerCase().includes(query)) ||
                        (p.trigger && p.trigger.toLowerCase().includes(query)) ||
                        (loc && loc.trigger && loc.trigger.toLowerCase().includes(query));
                });
            }
            list.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), sortLocale, { sensitivity: 'base' }));

            if (list.length === 0) {
                const noPowersTxt = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('compendium_no_powers') : 'Keine Kräfte gefunden.';
                elements.compendiumResultsList.innerHTML = `<div style="text-align: center; padding: 30px; color: var(--text-dim);">${escapeHtml(noPowersTxt)}</div>`;
                return;
            }

            const ownedPowers = new Set((character.powers || []).map(p => (p.name || '').trim().toLowerCase()));

            elements.compendiumResultsList.innerHTML = list.map((p, idx) => {
                const loc = (typeof MMRPG_COMPENDIUM.getLocalizedPower === 'function') ? MMRPG_COMPENDIUM.getLocalizedPower(p, curLang) : p;
                const costTxt = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('compendium_cost', { cost: p.cost }) : `Kosten: ${p.cost} Fokus`;
                const rangeTxt = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('compendium_range', { range: loc.range }) : `Reichweite: ${loc.range}`;
                const durVal = loc.duration || p.duration || '';
                const durTxt = durVal ? i18nText('compendium_duration', { duration: durVal }, `Dauer: ${durVal}`) : '';
                const trigVal = loc.trigger || p.trigger || '';
                const trigTxt = trigVal ? i18nText('compendium_trigger', { trigger: trigVal }, `Trigger: ${trigVal}`) : '';
                const isAdded = ownedPowers.has((p.name || '').trim().toLowerCase());

                return `
                <div class="compendium-item-card">
                    <div class="compendium-item-info">
                        <div class="compendium-item-title">
                            ${escapeHtml(p.name)}
                            ${isAdded ? `<span class="compendium-badge added-badge">${escapeHtml(alreadyAddedTxt)}</span>` : ''}
                            <span class="compendium-badge set-badge">${escapeHtml(loc.set)}</span>
                            <span class="compendium-badge action-badge">${escapeHtml(loc.action)}</span>
                            <span class="compendium-badge cost-badge">${escapeHtml(costTxt)}</span>
                            ${durTxt ? `<span class="compendium-badge">${escapeHtml(durTxt)}</span>` : ''}
                            ${loc.range ? `<span class="compendium-badge">${escapeHtml(rangeTxt)}</span>` : ''}
                            ${trigTxt ? `<span class="compendium-badge trigger-badge">${escapeHtml(trigTxt)}</span>` : ''}
                        </div>
                        <div class="compendium-item-desc">${escapeHtml(loc.effect)}</div>
                    </div>
                    <button class="btn btn-primary btn-sm btn-compendium-add" data-index="${idx}">
                        ${escapeHtml(addBtnText)}
                    </button>
                </div>
                `;
            }).join('');

            elements.compendiumResultsList.scrollTop = prevScrollTop;

            elements.compendiumResultsList.querySelectorAll('.btn-compendium-add').forEach((btn, idx) => {
                btn.addEventListener('click', () => {
                    if (ruleCompliance) {
                        const limits = MMRPG_RULES.calculateRuleLimits(character);
                        if (limits.actualPowers >= limits.allowedPowers) {
                            showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_max_powers', { actual: limits.actualPowers, allowed: limits.allowedPowers }) : `Maximale Anzahl an Kräften erreicht: ${limits.actualPowers} von ${limits.allowedPowers}.`);
                            return;
                        }
                    }
                    const powerToAdd = list[idx];
                    const loc = (typeof MMRPG_COMPENDIUM.getLocalizedPower === 'function') ? MMRPG_COMPENDIUM.getLocalizedPower(powerToAdd, curLang) : powerToAdd;
                    character.powers.push({
                        id: 'pow-' + Date.now(),
                        name: powerToAdd.name,
                        set: loc.set,
                        action: powerToAdd.action,
                        cost: powerToAdd.cost,
                        range: loc.range || powerToAdd.range,
                        duration: loc.duration || powerToAdd.duration,
                        trigger: loc.trigger || powerToAdd.trigger || '',
                        effect: loc.effect || powerToAdd.effect
                    });
                    sortCharacterEntries();
                    renderAll();
                    renderCompendiumResults();
                    showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_power_added') : `"${powerToAdd.name}" hinzugefügt!`);
                });
            });

        } else if (compendiumMode === 'traits') {
            let list = [...(MMRPG_COMPENDIUM.TRAITS || [])];
            if (query) {
                list = list.filter(t => {
                    const loc = (typeof MMRPG_COMPENDIUM.getLocalizedTrait === 'function') ? MMRPG_COMPENDIUM.getLocalizedTrait(t, curLang) : t;
                    return t.name.toLowerCase().includes(query) || 
                        (t.description && t.description.toLowerCase().includes(query)) ||
                        (loc && loc.description && loc.description.toLowerCase().includes(query));
                });
            }
            list.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), sortLocale, { sensitivity: 'base' }));

            if (list.length === 0) {
                const noTraitsTxt = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('compendium_no_traits') : 'Keine Traits gefunden.';
                elements.compendiumResultsList.innerHTML = `<div style="text-align: center; padding: 30px; color: var(--text-dim);">${escapeHtml(noTraitsTxt)}</div>`;
                return;
            }

            const officialTraitBadge = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('compendium_official_trait') : 'Offizieller Trait';
            const ownedTraits = new Set((character.traits || []).map(t => (t.name || '').trim().toLowerCase()));

            elements.compendiumResultsList.innerHTML = list.map((t, idx) => {
                const loc = (typeof MMRPG_COMPENDIUM.getLocalizedTrait === 'function') ? MMRPG_COMPENDIUM.getLocalizedTrait(t, curLang) : t;
                const isAdded = ownedTraits.has((t.name || '').trim().toLowerCase());
                return `
                <div class="compendium-item-card">
                    <div class="compendium-item-info">
                        <div class="compendium-item-title">
                            ${escapeHtml(t.name)}
                            ${isAdded ? `<span class="compendium-badge added-badge">${escapeHtml(alreadyAddedTxt)}</span>` : ''}
                            <span class="compendium-badge trait-badge">${escapeHtml(officialTraitBadge)}</span>
                        </div>
                        <div class="compendium-item-desc">${escapeHtml(loc.description)}</div>
                    </div>
                    <button class="btn btn-primary btn-sm btn-compendium-add-trait" data-index="${idx}">
                        ${escapeHtml(addBtnText)}
                    </button>
                </div>
                `;
            }).join('');

            elements.compendiumResultsList.scrollTop = prevScrollTop;

            elements.compendiumResultsList.querySelectorAll('.btn-compendium-add-trait').forEach((btn, idx) => {
                btn.addEventListener('click', () => {
                    if (ruleCompliance) {
                        const limits = MMRPG_RULES.calculateRuleLimits(character);
                        if (limits.actualBudgetTraits >= limits.allowedTraits) {
                            showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_max_traits', { actual: limits.actualBudgetTraits, allowed: limits.allowedTraits }) : `Maximale Anzahl an Traits erreicht: ${limits.actualBudgetTraits} von ${limits.allowedTraits}.`);
                            return;
                        }
                    }
                    const traitToAdd = list[idx];
                    const loc = (typeof MMRPG_COMPENDIUM.getLocalizedTrait === 'function') ? MMRPG_COMPENDIUM.getLocalizedTrait(traitToAdd, curLang) : traitToAdd;
                    if (!character.traits) character.traits = [];
                    character.traits.push({
                        id: 'tr-' + Date.now(),
                        name: traitToAdd.name,
                        description: loc.description || traitToAdd.description
                    });
                    sortCharacterEntries();
                    renderAll();
                    renderCompendiumResults();
                    showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_trait_added') : `Trait "${traitToAdd.name}" hinzugefügt!`);
                });
            });

        } else if (compendiumMode === 'tags') {
            let list = [...(MMRPG_COMPENDIUM.TAGS || [])]
                .sort((a, b) => String(a || '').localeCompare(String(b || ''), sortLocale, { sensitivity: 'base' }));
            if (query) {
                list = list.filter(tag => String(tag).toLowerCase().includes(query));
            }

            if (list.length === 0) {
                const noTagsTxt = i18nText('compendium_no_tags', null, 'Keine Tags gefunden.');
                elements.compendiumResultsList.innerHTML = `<div style="text-align: center; padding: 30px; color: var(--text-dim);">${escapeHtml(noTagsTxt)}</div>`;
                return;
            }

            const officialTagBadge = i18nText('compendium_official_tag', null, 'Offizieller Tag');
            const normTagKey = (t) => (/^mentor(?::\s*.*)?$/i.test(String(t || '').trim()) ? 'mentor' : String(t || '').trim().toLowerCase());
            const ownedTags = new Set((character.tags || []).map(normTagKey));

            elements.compendiumResultsList.innerHTML = list.map((tagName, idx) => {
                const isAdded = ownedTags.has(normTagKey(tagName));
                return `
                <div class="compendium-item-card">
                    <div class="compendium-item-info">
                        <div class="compendium-item-title">
                            ${escapeHtml(tagName)}
                            ${isAdded ? `<span class="compendium-badge added-badge">${escapeHtml(alreadyAddedTxt)}</span>` : ''}
                            <span class="compendium-badge tag-badge">${escapeHtml(officialTagBadge)}</span>
                        </div>
                    </div>
                    <button class="btn btn-primary btn-sm btn-compendium-add-tag" data-index="${idx}" ${isAdded ? 'disabled style="opacity: 0.55; cursor: default;"' : ''}>
                        ${escapeHtml(isAdded ? alreadyAddedTxt : addBtnText)}
                    </button>
                </div>
                `;
            }).join('');

            elements.compendiumResultsList.scrollTop = prevScrollTop;

            elements.compendiumResultsList.querySelectorAll('.btn-compendium-add-tag').forEach((btn, idx) => {
                btn.addEventListener('click', () => {
                    const tagToAdd = list[idx];
                    if (!character.tags) character.tags = [];
                    if (tagToAdd === 'Mentor') {
                        if (findMentorTagIndex() === -1) {
                            character.tags.push('Mentor');
                            sortCharacterEntries();
                            renderAll();
                            showToast(i18nText('toast_tag_added', null, 'Tag hinzugefügt.'));
                        }
                        if (elements.compendiumModal) elements.compendiumModal.classList.remove('active');
                        if (elements.mentorNameInput) {
                            elements.mentorNameInput.focus();
                            elements.mentorNameInput.select();
                        }
                        return;
                    }
                    const alreadyHas = character.tags.some(t => normTagKey(t) === normTagKey(tagToAdd));
                    if (!alreadyHas) {
                        character.tags.push(tagToAdd);
                        sortCharacterEntries();
                        renderAll();
                        renderCompendiumResults();
                        showToast(i18nText('toast_tag_added', null, 'Tag hinzugefügt.'));
                    }
                });
            });
        }
    }

    if (elements.btnOpenPowersCompendium) {
        elements.btnOpenPowersCompendium.addEventListener('click', () => openCompendium('powers'));
    }
    if (elements.btnOpenTraitsCompendium) {
        elements.btnOpenTraitsCompendium.addEventListener('click', () => openCompendium('traits'));
    }
    if (elements.btnOpenTagsCompendium) {
        elements.btnOpenTagsCompendium.addEventListener('click', () => openCompendium('tags'));
    }
    if (elements.compendiumSearchInput) {
        elements.compendiumSearchInput.addEventListener('input', renderCompendiumResults);
    }
    if (elements.compendiumFilterSet) {
        elements.compendiumFilterSet.addEventListener('change', renderCompendiumResults);
    }
    if (elements.btnCloseCompendium) {
        elements.btnCloseCompendium.addEventListener('click', () => elements.compendiumModal.classList.remove('active'));
    }
    if (elements.compendiumModal) {
        elements.compendiumModal.addEventListener('click', e => {
            if (e.target === elements.compendiumModal) elements.compendiumModal.classList.remove('active');
        });
    }

    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        if (elements.compendiumModal && elements.compendiumModal.classList.contains('active')) {
            elements.compendiumModal.classList.remove('active');
            return;
        }
        if (elements.settingsModal && elements.settingsModal.classList.contains('active')) {
            elements.settingsModal.classList.remove('active');
            return;
        }
        if (elements.languageWelcomeModal && elements.languageWelcomeModal.classList.contains('active')) {
            try {
                localStorage.setItem('mmrpg_lang_chosen', 'true');
            } catch (err) {}
            elements.languageWelcomeModal.classList.remove('active');
            return;
        }
        if (isSheetFullscreen) {
            exitSheetFullscreen(false);
        }
    });

    // -------------------------------------------------------------------------
    // 12. Blatt zurücksetzen
    // -------------------------------------------------------------------------

    if (elements.btnResetSheet) {
        elements.btnResetSheet.addEventListener('click', () => {
            const confirmResetMsg = (typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('confirm_reset') : "Möchtest du das gesamte Charakterblatt zurücksetzen?";
            if (confirm(confirmResetMsg)) {
                character = JSON.parse(JSON.stringify(SAMPLE_CHARACTERS["blank"]));
                character.id = 'char-' + Date.now();
                saveCharacterLocally();
                renderAll();
                populateRosterDropdown();
                showToast((typeof MMRPG_I18N !== 'undefined') ? MMRPG_I18N.t('toast_reset_sheet') : "Neues leeres Charakterblatt erstellt.");
            }
        });
    }

    // -------------------------------------------------------------------------
    // 13. Hilfsfunktionen
    // -------------------------------------------------------------------------
    function sanitizeImageUrl(url) {
        if (!url || typeof url !== 'string') return '';
        const trimmed = url.trim();
        if (!trimmed) return '';
        if (/^https?:\/\//i.test(trimmed)) return trimmed;
        if (/^data:image\/(png|jpeg|jpg|gif|webp|bmp|avif);/i.test(trimmed)) return trimmed;
        if (/^[a-zA-Z0-9._\/-]+$/.test(trimmed) && !trimmed.includes(':')) return trimmed;
        return '';
    }

    function ensureCharacterStructure(char) {
        if (!char || typeof char !== 'object') return;
        if (!char.id || char.id === 'char-spiderman') char.id = 'char-' + Date.now();
        if (char.karmaManualOverride === undefined) char.karmaManualOverride = false;
        if (char.identity === 'Secret Identity' || !char.identity) char.identity = 'Geheim';
        if (char.identity === 'Public Identity') char.identity = 'Öffentlich';
        if (!char.abilities || typeof char.abilities !== 'object') char.abilities = { melee: 1, agility: 1, resilience: 1, vigilance: 1, ego: 1, logic: 0 };
        // Kompatibilität might -> melee
        if (char.abilities.melee === undefined && char.abilities.might !== undefined) {
            char.abilities.melee = char.abilities.might;
        }
        if (!char.defenseBonuses || typeof char.defenseBonuses !== 'object') char.defenseBonuses = { melee: 0, agility: 0, resilience: 0, vigilance: 0, ego: 0, logic: 0 };
        if (!char.nonCombatBonuses || typeof char.nonCombatBonuses !== 'object') char.nonCombatBonuses = { melee: 0, agility: 0, resilience: 0, vigilance: 0, ego: 0, logic: 0 };
        if (!char.damageBonuses || typeof char.damageBonuses !== 'object') char.damageBonuses = { melee: 0, agility: 0, ego: 0, logic: 0 };

        if (!char.speed || typeof char.speed !== 'object') {
            const oldSpeed = parseInt(char.speed, 10) || 5;
            char.speed = { run: oldSpeed, climb: Math.ceil(oldSpeed / 2), jump: Math.ceil(oldSpeed / 2), swim: Math.ceil(oldSpeed / 2), manualOverrides: {}, extra: [] };
        } else if (!char.speed.manualOverrides || typeof char.speed.manualOverrides !== 'object') {
            const isOldDefault = (char.speed.run === 5 && char.speed.climb === 5 && char.speed.jump === 5 && char.speed.swim === 2);
            char.speed.manualOverrides = {};
            if (!isOldDefault) {
                if (char.speed.run !== undefined) char.speed.manualOverrides.run = true;
                if (char.speed.climb !== undefined) char.speed.manualOverrides.climb = true;
                if (char.speed.jump !== undefined) char.speed.manualOverrides.jump = true;
                if (char.speed.swim !== undefined) char.speed.manualOverrides.swim = true;
            }
        }
        char.speed.extra = Array.isArray(char.speed.extra)
            ? char.speed.extra.filter(ex => ex && typeof ex === 'object')
            : [];
        if (!char.autoTagSources || typeof char.autoTagSources !== 'object') char.autoTagSources = {};
        if (Array.isArray(char.origins) && char.origins.length > 0) {
            char.origins = char.origins.map(s => String(s || '').trim()).filter(Boolean);
            if (char.origins.length === 0) char.origins = [''];
            char.origin = char.origins[0] || '';
            char.origin2 = char.origins[1] || '';
        } else {
            if (char.origin === undefined) char.origin = '';
            if (char.origin2 === undefined) char.origin2 = '';
            char.origins = [char.origin, char.origin2].map(s => (s || '').trim()).filter(Boolean);
            if (char.origins.length === 0) char.origins = [''];
        }
        if (Array.isArray(char.occupations) && char.occupations.length > 0) {
            char.occupations = char.occupations.map(s => String(s || '').trim()).filter(Boolean);
            if (char.occupations.length === 0) char.occupations = [''];
            char.occupation = char.occupations[0] || '';
        } else {
            if (char.occupation === undefined) char.occupation = '';
            char.occupations = char.occupation ? [String(char.occupation).trim()] : [''];
        }
        if (char.notes === undefined) char.notes = '';
        if (char.healthManualOverride === undefined) char.healthManualOverride = false;
        if (char.focusManualOverride === undefined) char.focusManualOverride = false;
        if (char.initiativeManualOverride === undefined) char.initiativeManualOverride = false;
        char.powers = Array.isArray(char.powers)
            ? char.powers.filter(p => p && typeof p === 'object')
            : [];
        char.powers.forEach(p => {
            if (p.trigger === undefined) p.trigger = '';
            if (p.duration === undefined) p.duration = '';
        });
        char.teamUpPowers = Array.isArray(char.teamUpPowers)
            ? char.teamUpPowers.filter(tu => tu && typeof tu === 'object')
            : [];
        char.traits = Array.isArray(char.traits)
            ? char.traits.filter(t => t && typeof t === 'object')
            : [];
        char.tags = Array.isArray(char.tags)
            ? char.tags.map(t => (typeof t === 'string' ? t.trim() : '')).filter(Boolean)
            : [];

        if (!char.portrait || typeof char.portrait !== 'object') {
            char.portrait = {
                url: typeof char.portrait === 'string' ? sanitizeImageUrl(char.portrait) : '',
                width: 200,
                height: 125,
                fit: 'cover'
            };
        }
        if (char.portrait.width === undefined) char.portrait.width = 200;
        if (char.portrait.height === undefined) char.portrait.height = 125;
        if (!char.portrait.fit) char.portrait.fit = 'cover';
        char.portrait.url = sanitizeImageUrl(char.portrait.url);

        if (!char.sheetLayout || typeof char.sheetLayout !== 'object') {
            char.sheetLayout = { colWidths: [27, 39, 34], traitsHeight: null, overflowHeight: null };
        }
        if (!Array.isArray(char.sheetLayout.colWidths) || char.sheetLayout.colWidths.length !== 3) {
            char.sheetLayout.colWidths = [27, 39, 34];
        }
    }

    function showToast(msg) {
        if (!elements.toastContainer) return;
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.innerHTML = `<span>★</span> <span>${escapeHtml(msg)}</span>`;
        elements.toastContainer.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(100%)';
            toast.style.transition = 'all 0.3s ease';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    // -------------------------------------------------------------------------
    // 14. Einklappbare Sektionen (Collapsible Sections) zur UI-Anpassung
    // -------------------------------------------------------------------------
    function setupCollapsibleSections() {
        document.querySelectorAll('.section-card .section-header').forEach(header => {
            if (header.dataset.collapsibleInit) return;
            header.dataset.collapsibleInit = 'true';

            let toggleBtn = header.querySelector('.section-toggle-btn');
            if (!toggleBtn) {
                toggleBtn = document.createElement('button');
                toggleBtn.className = 'section-toggle-btn';
                toggleBtn.title = i18nText('section_toggle_title', null, 'Bereich ein-/ausklappen');
                toggleBtn.type = 'button';
                toggleBtn.innerHTML = '▾';
                header.appendChild(toggleBtn);
            }

            header.addEventListener('click', (e) => {
                // Klicks auf Buttons, Dropdowns, Inputs im Header nicht abfangen
                if (e.target.closest('button:not(.section-toggle-btn), select, input, label')) return;
                const card = header.closest('.section-card');
                if (card) {
                    card.classList.toggle('collapsed');
                }
            });
        });
    }

    // -------------------------------------------------------------------------
    // 15. Initiale Ausführung nach vollständiger Registrierung
    // -------------------------------------------------------------------------
    if (typeof MMRPG_I18N !== 'undefined') {
        const activeLang = MMRPG_I18N.initLanguage();
        if (elements.languageSelect) {
            elements.languageSelect.value = activeLang;
            elements.languageSelect.addEventListener('change', (e) => {
                MMRPG_I18N.setLanguage(e.target.value);
            });
        }
    }

    // Modal: Willkommen / Sprachauswahl beim Website-Start
    if (elements.languageWelcomeModal) {
        let hasChosen = false;
        try {
            hasChosen = localStorage.getItem('mmrpg_lang_chosen');
        } catch (e) {}

        if (!hasChosen) {
            elements.languageWelcomeModal.classList.add('active');
        }

        elements.languageWelcomeModal.querySelectorAll('.btn-lang-choice').forEach(btn => {
            btn.addEventListener('click', () => {
                const lang = btn.dataset.lang;
                try {
                    localStorage.setItem('mmrpg_lang_chosen', 'true');
                } catch (e) {}
                if (typeof MMRPG_I18N !== 'undefined') {
                    MMRPG_I18N.setLanguage(lang);
                }
                if (elements.languageSelect) {
                    elements.languageSelect.value = lang;
                }
                elements.languageWelcomeModal.classList.remove('active');
            });
        });

        if (elements.btnCloseLangModal) {
            elements.btnCloseLangModal.addEventListener('click', () => {
                try {
                    localStorage.setItem('mmrpg_lang_chosen', 'true');
                } catch (e) {}
                elements.languageWelcomeModal.classList.remove('active');
            });
        }

        elements.languageWelcomeModal.addEventListener('click', (e) => {
            if (e.target === elements.languageWelcomeModal) {
                try {
                    localStorage.setItem('mmrpg_lang_chosen', 'true');
                } catch (e) {}
                elements.languageWelcomeModal.classList.remove('active');
            }
        });
    }

    window.refreshI18nDynamicContent = () => {
        populateDropdowns();
        renderAll(true);
        populateRosterDropdown();
        document.querySelectorAll('.section-toggle-btn').forEach(btn => {
            btn.title = i18nText('section_toggle_title', null, 'Bereich ein-/ausklappen');
        });
        if (elements.compendiumModal && elements.compendiumModal.classList.contains('active')) {
            renderCompendiumResults();
        }
        if (isSheetFullscreen) {
            updateFullscreenUI();
        }
    };

    applyTheme(currentTheme);
    applySheetFontScale(sheetFontScale, false);
    setRuleCompliance(ruleCompliance, false);
    if (elements.togglePowerDescEditor) elements.togglePowerDescEditor.checked = showPowerDescriptions;
    if (elements.togglePowerDescPreview) elements.togglePowerDescPreview.checked = showPowerDescriptions;
    populateDropdowns();
    populateRosterDropdown();
    renderAll();
    setupCollapsibleSections();
});
