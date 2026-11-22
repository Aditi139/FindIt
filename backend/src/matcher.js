// FindIt: Smart Rule-Based Matching Algorithm (100 Points Total)
// Rule-based, deterministic logic (No AI/ML).
// Strictly compares opposite report types (Lost <-> Found) and returns only exact 100/100 matches.

const BRAND_ALIASES = {
    apple: 'apple', iphone: 'apple', ipad: 'apple', macbook: 'apple', airpods: 'apple', imac: 'apple',
    samsung: 'samsung', galaxy: 'samsung',
    hp: 'hp', pavilion: 'hp', envy: 'hp', spectre: 'hp', victus: 'hp', omen: 'hp', elitebook: 'hp', probook: 'hp',
    dell: 'dell', xps: 'dell', inspiron: 'dell', latitude: 'dell', vostro: 'dell', alienware: 'dell',
    lenovo: 'lenovo', thinkpad: 'lenovo', ideapad: 'lenovo', legion: 'lenovo',
    asus: 'asus', zenbook: 'asus', vivobook: 'asus', rog: 'asus', tuf: 'asus',
    acer: 'acer', aspire: 'acer', predator: 'acer', nitro: 'acer',
    sony: 'sony', xperia: 'sony', walkman: 'sony',
    xiaomi: 'xiaomi', redmi: 'xiaomi', poco: 'xiaomi', mi: 'xiaomi',
    oneplus: 'oneplus', realme: 'realme', oppo: 'oppo', vivo: 'vivo', iqoo: 'iqoo',
    google: 'google', pixel: 'google',
    motorola: 'motorola', moto: 'motorola',
    nokia: 'nokia', huawei: 'huawei', honor: 'honor', msi: 'msi', lg: 'lg',
    bose: 'bose', jbl: 'jbl', boat: 'boat', skullcandy: 'skullcandy', sennheiser: 'sennheiser',
    marshall: 'marshall', anker: 'anker', casio: 'casio', canon: 'canon', nikon: 'nikon',
    gopro: 'gopro', sandisk: 'sandisk', kingston: 'kingston', logitech: 'logitech', razer: 'razer',
    corsair: 'corsair', keychron: 'keychron', toshiba: 'toshiba', philips: 'philips', panasonic: 'panasonic',
    zebronics: 'zebronics', portronics: 'portronics', ambrane: 'ambrane', belkin: 'belkin', tplink: 'tplink',
    transcend: 'transcend', wd: 'wd', seagate: 'seagate', crucial: 'crucial', hyperx: 'hyperx',
    steelseries: 'steelseries', redragon: 'redragon', fireboltt: 'fireboltt', boult: 'boult',
    milton: 'milton', cello: 'cello', tupperware: 'tupperware', hydroflask: 'hydroflask',
    stanley: 'stanley', borosil: 'borosil', signoraware: 'signoraware', thermos: 'thermos', contigo: 'contigo',
    wildcraft: 'wildcraft', skybags: 'skybags', jansport: 'jansport', herschel: 'herschel',
    samsonite: 'samsonite', safari: 'safari', americantourister: 'americantourister', vip: 'vip', aristocrat: 'aristocrat',
    fastrack: 'fastrack', titan: 'titan', timex: 'timex', fossil: 'fossil', tissot: 'tissot', seiko: 'seiko', citizen: 'citizen',
    garmin: 'garmin', fitbit: 'fitbit', amazfit: 'amazfit',
    nike: 'nike', adidas: 'adidas', puma: 'puma', reebok: 'reebok', skechers: 'skechers', woodland: 'woodland',
    bata: 'bata', crocs: 'crocs', vans: 'vans', converse: 'converse', fila: 'fila', asics: 'asics',
    decathlon: 'decathlon', quechua: 'quechua', rayban: 'rayban', oakley: 'oakley',
    lenskart: 'lenskart', parker: 'parker', reynolds: 'reynolds', classmate: 'classmate', camlin: 'camlin',
    doms: 'doms', apsara: 'apsara', nataraj: 'nataraj', kindle: 'kindle',
    honda: 'honda', bajaj: 'bajaj', tvs: 'tvs', yamaha: 'yamaha', suzuki: 'suzuki',
    royalenfield: 'royalenfield', ktm: 'ktm'
};

const ITEM_NOUN_ALIASES = {
    laptop: 'laptop', notebook_pc: 'laptop',
    phone: 'phone', smartphone: 'phone', mobile: 'phone',
    tablet: 'tablet', ipad: 'tablet',
    charger: 'charger', adapter: 'charger',
    cable: 'cable',
    earphones: 'earphones', earbuds: 'earphones', airpods: 'earphones',
    headphones: 'headphones', headset: 'headphones',
    mouse: 'mouse', keyboard: 'keyboard',
    watch: 'watch', smartwatch: 'watch',
    wallet: 'wallet', purse: 'wallet',
    bottle: 'bottle', flask: 'bottle',
    calculator: 'calculator',
    keys: 'keys', key: 'keys', keychain: 'keychain',
    book: 'book', textbook: 'book', notebook: 'notebook',
    pendrive: 'pendrive', usb: 'pendrive', ssd: 'ssd', harddisk: 'harddisk',
    umbrella: 'umbrella',
    glasses: 'glasses', spectacles: 'glasses', sunglasses: 'glasses',
    bag: 'bag', backpack: 'bag', handbag: 'bag',
    camera: 'camera', speaker: 'speaker', powerbank: 'powerbank',
    card: 'card', helmet: 'helmet', cycle: 'cycle', bicycle: 'cycle'
};

const MODEL_TIER_TOKENS = new Set([
    'pro', 'max', 'plus', 'ultra', 'mini', 'air', 'lite', 'se', 'fe', 'neo', 'edge', 'gt'
]);

const STOP_WORDS = new Set([
    'the', 'and', 'with', 'near', 'from', 'this', 'that', 'have', 'lost', 'found',
    'left', 'some', 'item', 'items', 'missing', 'stolen', 'report', 'reported',
    'audit', 'campus', 'very', 'also', 'into', 'onto', 'over', 'under', 'there',
    'here', 'been', 'were', 'was', 'are', 'for', 'but', 'not', 'you', 'your',
    'its', 'can', 'will', 'has', 'had', 'did', 'one', 'two', 'inch', 'inches',
    'new', 'old', 'my', 'our', 'set', 'pair', 'piece', 'outside', 'inside',
    'beside', 'behind', 'next', 'around', 'kept', 'dropped', 'picked'
]);

const GENERIC_TITLE_MODIFIERS = new Set([
    'wireless', 'wired', 'bluetooth', 'portable', 'insulated', 'stainless', 'steel',
    'digital', 'scientific', 'noise', 'cancelling', 'smart', 'small', 'large',
    'medium', 'big', 'heavy', 'lightweight', 'branded', 'original'
]);

const COLOR_WORDS = new Set([
    'black', 'blue', 'dark', 'light', 'navy', 'silver', 'white', 'red', 'grey',
    'gray', 'green', 'brown', 'yellow', 'pink', 'orange', 'purple', 'gold',
    'golden', 'beige', 'maroon', 'cream', 'violet', 'indigo', 'matte', 'metallic'
]);

const LOCATION_FILLER_WORDS = new Set([
    'at', 'in', 'on', 'near', 'of', 'the', 'by', 'to', 'from', 'outside', 'inside',
    'and', 'opposite', 'beside', 'behind', 'next', 'around', 'section', 'corner', 'area'
]);

const GENERIC_LOCATION_WORDS = new Set([
    'floor', 'room', 'block', 'hall', 'building', 'gate', 'wing', 'table', 'bench', 'desk'
]);

const ORDINAL_MAP = {
    first: '1st', second: '2nd', third: '3rd', fourth: '4th', fifth: '5th',
    sixth: '6th', seventh: '7th', eighth: '8th', ground: 'ground', basement: 'basement'
};

function normalizeAndTokenize(text, minLen = 2) {
    if (!text) return [];
    const normalized = String(text)
        .toLowerCase()
        .replace(/([a-z]{1,4})-([a-z]*\d+[a-z0-9]*)/g, '$1$2')
        .replace(/[^a-z0-9\s]/g, ' ')
        .trim();
    if (!normalized) return [];
    return normalized.split(/\s+/).filter((w) => w.length >= minLen);
}

function extractColorWords(colorStr) {
    return normalizeAndTokenize(colorStr, 2);
}

function extractLocationQualifiers(text) {
    const lower = String(text || '').toLowerCase();
    const floors = new Set();
    const rooms = new Set();
    const blocks = new Set();

    const floorRegex = /\b(\d+(?:st|nd|rd|th)|ground|first|second|third|fourth|fifth|sixth|seventh|eighth|basement)\s+floor\b/g;
    let m;
    while ((m = floorRegex.exec(lower)) !== null) {
        floors.add(ORDINAL_MAP[m[1]] || m[1]);
    }

    const roomRegex = /\broom\s*(?:no\.?|number|#)?\s*([a-z0-9-]+)\b/g;
    while ((m = roomRegex.exec(lower)) !== null) {
        rooms.add(m[1]);
    }

    const blockRegex = /\bblock\s*([a-z0-9-]+)\b/g;
    while ((m = blockRegex.exec(lower)) !== null) {
        blocks.add(m[1]);
    }

    return { floors, rooms, blocks };
}

function setsIntersect(setA, setB) {
    for (const item of setA) {
        if (setB.has(item)) return true;
    }
    return false;
}

function hasQualifierConflict(setA, setB) {
    return setA.size > 0 && setB.size > 0 && !setsIntersect(setA, setB);
}

function scoreColor(lostColor, foundColor) {
    const wordsA = extractColorWords(lostColor);
    const wordsB = extractColorWords(foundColor);
    if (wordsA.length === 0 || wordsB.length === 0) return 0;

    if (wordsA.join(' ') === wordsB.join(' ')) return 25;

    const setA = new Set(wordsA);
    const setB = new Set(wordsB);
    const aInB = wordsA.every((w) => setB.has(w));
    const bInA = wordsB.every((w) => setA.has(w));

    if (aInB || bInA) return 25;
    if (setsIntersect(setA, setB)) return 15;
    return 0;
}

function scoreLocation(lostItem, foundItem) {
    const tokensA = normalizeAndTokenize(lostItem.location, 1).filter((w) => !LOCATION_FILLER_WORDS.has(w));
    const tokensB = normalizeAndTokenize(foundItem.location, 1).filter((w) => !LOCATION_FILLER_WORDS.has(w));
    if (tokensA.length === 0 || tokensB.length === 0) return 0;

    const qualA = extractLocationQualifiers(`${lostItem.location || ''} ${lostItem.description || ''}`);
    const qualB = extractLocationQualifiers(`${foundItem.location || ''} ${foundItem.description || ''}`);
    const locationConflict =
        hasQualifierConflict(qualA.floors, qualB.floors) ||
        hasQualifierConflict(qualA.rooms, qualB.rooms) ||
        hasQualifierConflict(qualA.blocks, qualB.blocks);

    if (tokensA.join(' ') === tokensB.join(' ') && !locationConflict) {
        return 25;
    }

    const setA = new Set(tokensA);
    const setB = new Set(tokensB);
    const aInB = tokensA.every((w) => setB.has(w));
    const bInA = tokensB.every((w) => setA.has(w));

    const shorter = tokensA.length <= tokensB.length ? tokensA : tokensB;
    const hasNonGeneric = shorter.some((w) => !GENERIC_LOCATION_WORDS.has(w));

    if ((aInB || bInA) && hasNonGeneric && !locationConflict) {
        return 25;
    }

    const meaningfulA = new Set(tokensA.filter((w) => !GENERIC_LOCATION_WORDS.has(w)));
    const meaningfulB = new Set(tokensB.filter((w) => !GENERIC_LOCATION_WORDS.has(w)));
    if (setsIntersect(meaningfulA, meaningfulB)) {
        return 15;
    }

    return 0;
}

function extractBrands(tokens) {
    const brands = new Set();
    for (const token of tokens) {
        if (BRAND_ALIASES[token]) {
            brands.add(BRAND_ALIASES[token]);
        }
    }
    return brands;
}

function extractItemNouns(tokens) {
    const nouns = new Set();
    for (const token of tokens) {
        if (ITEM_NOUN_ALIASES[token]) {
            nouns.add(ITEM_NOUN_ALIASES[token]);
        }
    }
    return nouns;
}

function isOrdinalFloorOrSizeToken(token) {
    return /^\d+(st|nd|rd|th)$/.test(token);
}

function extractTitleModels(titleStr) {
    const rawTokens = normalizeAndTokenize(titleStr, 1);
    return rawTokens.filter((t) => {
        if (isOrdinalFloorOrSizeToken(t)) return false;
        return /\d/.test(t) || t === 'x';
    });
}

function extractCoreTitleTokens(titleStr, locationTokensSet) {
    const tokens = normalizeAndTokenize(titleStr, 2);
    return tokens.filter((t) => {
        if (STOP_WORDS.has(t)) return false;
        if (COLOR_WORDS.has(t)) return false;
        if (GENERIC_TITLE_MODIFIERS.has(t)) return false;
        if (locationTokensSet.has(t)) return false;
        return true;
    });
}

function extractIdentifyingTokens(item, excludedLocationTokens, excludedColorTokens) {
    const combinedText = `${item.title || ''} ${item.description || ''}`;
    const tokens = normalizeAndTokenize(combinedText, 2);
    const idSet = new Set();
    for (const t of tokens) {
        if (STOP_WORDS.has(t)) continue;
        if (excludedColorTokens.has(t)) continue;
        if (excludedLocationTokens.has(t)) continue;
        idSet.add(t);
        if (BRAND_ALIASES[t]) {
            idSet.add(BRAND_ALIASES[t]);
        }
    }
    return idSet;
}

/**
 * Calculates deterministic match score (0-100) between one Lost item and one Found item.
 *
 * Scoring Formula (100 Points Total):
 * 1. Category Match: 30 Points
 * 2. Colour Match: 25 Points
 * 3. Location Match: 25 Points
 * 4. Title/Model & Identifying Description Match: 20 Points (with strict brand/model conflict checks)
 */
function calculateMatchScore(itemA, itemB) {
    const emptyResult = (reason) => ({
        totalScore: 0,
        isExactMatch: false,
        breakdown: {
            categoryScore: 0,
            colorScore: 0,
            locationScore: 0,
            descriptionScore: 0,
            brandModelCompatible: false
        },
        matchedKeywordsCount: 0,
        rejectionReason: reason,
        disclaimer: 'Notice: Match score is for suggestion only and does not establish ownership.'
    });

    if (!itemA || !itemB) {
        return emptyResult('Missing item data.');
    }

    const typeA = String(itemA.type || '').trim().toLowerCase();
    const typeB = String(itemB.type || '').trim().toLowerCase();
    const validOppositeTypes =
        (typeA === 'lost' && typeB === 'found') ||
        (typeA === 'found' && typeB === 'lost');

    if (!validOppositeTypes) {
        return emptyResult('Items must have opposite report types (lost vs found).');
    }

    if (itemA.id && itemB.id && itemA.id === itemB.id) {
        return emptyResult('Cannot match an item with itself.');
    }

    const lostItem = typeA === 'lost' ? itemA : itemB;
    const foundItem = typeA === 'found' ? itemA : itemB;

    // 1. Category Match (30 pts)
    const lostCat = String(lostItem.category || '').trim().toLowerCase();
    const foundCat = String(foundItem.category || '').trim().toLowerCase();
    const categoryScore = lostCat && foundCat && lostCat === foundCat ? 30 : 0;

    // 2. Colour Match (25 pts)
    const colorScore = scoreColor(lostItem.color, foundItem.color);

    // 3. Location Match (25 pts)
    const locationScore = scoreLocation(lostItem, foundItem);

    // 4. Title/Model & Identifying Description Match (20 pts)
    const excludedColors = new Set([
        ...extractColorWords(lostItem.color),
        ...extractColorWords(foundItem.color)
    ]);
    const excludedLocations = new Set([
        ...normalizeAndTokenize(lostItem.location, 2),
        ...normalizeAndTokenize(foundItem.location, 2)
    ]);

    const rawTextTokensA = normalizeAndTokenize(`${lostItem.title || ''} ${lostItem.description || ''}`, 2);
    const rawTextTokensB = normalizeAndTokenize(`${foundItem.title || ''} ${foundItem.description || ''}`, 2);

    const brandsA = extractBrands(rawTextTokensA);
    const brandsB = extractBrands(rawTextTokensB);
    const hasBrandConflict = brandsA.size > 0 && brandsB.size > 0 && !setsIntersect(brandsA, brandsB);
    const brandMissingOnOneSide = (brandsA.size > 0) !== (brandsB.size > 0);

    const idTokensA = extractIdentifyingTokens(lostItem, excludedLocations, excludedColors);
    const idTokensB = extractIdentifyingTokens(foundItem, excludedLocations, excludedColors);

    // Check model-tier tokens in titles (pro, max, plus, ultra, mini, air, etc.)
    const titleTokensAAll = normalizeAndTokenize(lostItem.title, 1);
    const titleTokensBAll = normalizeAndTokenize(foundItem.title, 1);
    const allTokenSetA = new Set(normalizeAndTokenize(`${lostItem.title || ''} ${lostItem.description || ''}`, 1));
    const allTokenSetB = new Set(normalizeAndTokenize(`${foundItem.title || ''} ${foundItem.description || ''}`, 1));
    for (const b of brandsA) allTokenSetA.add(b);
    for (const b of brandsB) allTokenSetB.add(b);

    const tierConflictA = titleTokensAAll.some((t) => MODEL_TIER_TOKENS.has(t) && !allTokenSetB.has(t));
    const tierConflictB = titleTokensBAll.some((t) => MODEL_TIER_TOKENS.has(t) && !allTokenSetA.has(t));

    // Check numeric/alphanumeric model codes in titles (e.g. 13 vs 14, fx991ex vs fx82ms)
    const titleModelsA = extractTitleModels(lostItem.title);
    const titleModelsB = extractTitleModels(foundItem.title);
    const unmatchedModelsA = titleModelsA.filter((m) => !allTokenSetB.has(m));
    const unmatchedModelsB = titleModelsB.filter((m) => !allTokenSetA.has(m));
    const hasNumericModelConflict = unmatchedModelsA.length > 0 && unmatchedModelsB.length > 0;

    // Check alphanumeric model/spec codes across title + description (e.g. wh1000xm4 vs wh1000xm5, 128gb vs 256gb)
    const isAlnumModelCode = (t) =>
        /^(?=.*[a-z])(?=.*\d)[a-z0-9]+$/.test(t) &&
        !/^\d+(st|nd|rd|th|am|pm)$/.test(t);
    const descModelsA = rawTextTokensA.filter(isAlnumModelCode);
    const descModelsB = rawTextTokensB.filter(isAlnumModelCode);
    const unmatchedDescModelsA = descModelsA.filter((m) => !allTokenSetB.has(m));
    const unmatchedDescModelsB = descModelsB.filter((m) => !allTokenSetA.has(m));
    const hasDescModelConflict = unmatchedDescModelsA.length > 0 && unmatchedDescModelsB.length > 0;

    // Check symmetric core title conflicts (catches unknown brands & product variants)
    const coreTitleA = extractCoreTitleTokens(lostItem.title, excludedLocations);
    const coreTitleB = extractCoreTitleTokens(foundItem.title, excludedLocations);
    const unmatchedTitleA = coreTitleA.filter((t) => !allTokenSetB.has(t));
    const unmatchedTitleB = coreTitleB.filter((t) => !allTokenSetA.has(t));
    const hasTitleConflict = unmatchedTitleA.length > 0 && unmatchedTitleB.length > 0;

    // Check primary item noun mismatches (e.g. "Laptop" vs "Laptop Charger")
    const titleNounsA = extractItemNouns(titleTokensAAll);
    const titleNounsB = extractItemNouns(titleTokensBAll);
    const hasItemNounConflict =
        titleNounsA.size > 0 &&
        titleNounsB.size > 0 &&
        ([...titleNounsA].some((n) => !titleNounsB.has(n)) ||
         [...titleNounsB].some((n) => !titleNounsA.has(n)));

    const hasModelConflict = tierConflictA || tierConflictB || hasNumericModelConflict || hasDescModelConflict || hasTitleConflict;
    const brandModelCompatible = !hasBrandConflict && !hasModelConflict && !hasItemNounConflict && !brandMissingOnOneSide;

    const commonTokens = new Set();
    for (const token of idTokensA) {
        if (idTokensB.has(token)) {
            commonTokens.add(token);
        }
    }
    const commonCount = commonTokens.size;
    const sharedCoreTitleCount = coreTitleA.filter((t) => new Set(coreTitleB).has(t)).length;

    let descriptionScore = 0;
    if (hasBrandConflict || hasModelConflict || hasItemNounConflict) {
        descriptionScore = 0;
    } else if (brandMissingOnOneSide) {
        descriptionScore = Math.min(10, commonCount * 5);
    } else if (commonCount > 0 && sharedCoreTitleCount >= 1) {
        const unionSize = new Set([...idTokensA, ...idTokensB]).size;
        const jaccard = unionSize > 0 ? commonCount / unionSize : 0;

        if (commonCount >= 4 || (commonCount >= 2 && jaccard >= 0.75)) {
            descriptionScore = 20;
        } else {
            descriptionScore = Math.min(15, commonCount * 5);
        }
    }

    const totalScore = categoryScore + colorScore + locationScore + descriptionScore;
    const isExactMatch = totalScore === 100 && brandModelCompatible;

    return {
        totalScore,
        isExactMatch,
        breakdown: {
            categoryScore,
            colorScore,
            locationScore,
            descriptionScore,
            brandModelCompatible
        },
        matchedKeywordsCount: commonCount,
        rejectionReason: isExactMatch
            ? null
            : hasBrandConflict
                ? 'Conflicting brands detected.'
                : hasItemNounConflict
                    ? 'Different item types detected.'
                    : hasModelConflict
                        ? 'Conflicting model or title attributes detected.'
                        : brandMissingOnOneSide
                            ? 'Brand specified on only one item.'
                            : totalScore < 100
                                ? 'Partial match only (below 100/100).'
                                : null,
        disclaimer: 'Notice: Match score is for suggestion only and does not establish ownership.'
    };
}

/**
 * Finds exact 100/100 opposite-type matches and deduplicates candidate results.
 */
function findExactMatches(targetItem, candidateItems) {
    if (!targetItem || !Array.isArray(candidateItems)) return [];

    const targetType = String(targetItem.type || '').trim().toLowerCase();
    if (targetType !== 'lost' && targetType !== 'found') return [];

    const expectedOppositeType = targetType === 'lost' ? 'found' : 'lost';
    const seenIds = new Set();
    const seenSignatures = new Set();
    const exactMatches = [];

    for (const candidate of candidateItems) {
        if (!candidate || !candidate.id || candidate.id === targetItem.id) continue;
        if (String(candidate.type || '').trim().toLowerCase() !== expectedOppositeType) continue;
        if (String(candidate.status || '').trim().toLowerCase() === 'returned') continue;
        if (seenIds.has(candidate.id)) continue;

        const matchResult = calculateMatchScore(targetItem, candidate);
        if (!matchResult.isExactMatch || matchResult.totalScore !== 100) {
            continue;
        }

        const signature = [
            candidate.type,
            candidate.title,
            candidate.category,
            candidate.color,
            candidate.location,
            candidate.description,
            candidate.date_lost_or_found
        ]
            .map((val) => String(val || '').trim().toLowerCase().replace(/\s+/g, ' '))
            .join('|');

        if (seenSignatures.has(signature)) continue;

        seenIds.add(candidate.id);
        seenSignatures.add(signature);

        exactMatches.push({
            item: candidate,
            score: matchResult.totalScore,
            breakdown: matchResult.breakdown,
            isExactMatch: true,
            disclaimer: matchResult.disclaimer
        });
    }

    return exactMatches;
}

/**
 * Extracts a human-readable Brand / Model summary from item title and description
 * for the Admin side-by-side comparison panel.
 */
function extractBrandModel(item) {
    if (!item) return 'Not specified';
    const title = String(item.title || '');
    const desc = String(item.description || '');
    const combinedTokens = normalizeAndTokenize(`${title} ${desc}`, 1);

    const brands = [];
    const seenBrands = new Set();
    for (const token of combinedTokens) {
        const canonical = BRAND_ALIASES[token];
        if (canonical && !seenBrands.has(canonical)) {
            seenBrands.add(canonical);
            brands.push(canonical.toUpperCase().length <= 3 ? canonical.toUpperCase() : canonical.charAt(0).toUpperCase() + canonical.slice(1));
        }
    }

    const titleRawWords = title.replace(/[,()]/g, ' ').split(/\s+/).filter(Boolean);
    const modelParts = [];
    const seenParts = new Set(brands.map((b) => b.toLowerCase()));

    for (const raw of titleRawWords) {
        const norm = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (!norm || seenParts.has(norm)) continue;
        const isSubBrand = Boolean(BRAND_ALIASES[norm]);
        const isTier = MODEL_TIER_TOKENS.has(norm);
        const isModelCode = (/\d/.test(norm) && !isOrdinalFloorOrSizeToken(norm)) || /^[a-z]*\d+[a-z0-9]*$/i.test(norm);
        if (isSubBrand || isTier || isModelCode) {
            seenParts.add(norm);
            modelParts.push(raw);
        }
    }

    // Check description for explicit alphanumeric model codes not in title (e.g. WH-1000XM4, FX-991EX)
    const descWords = desc.replace(/[,()]/g, ' ').split(/\s+/).filter(Boolean);
    for (const raw of descWords) {
        const cleaned = raw.replace(/[^a-zA-Z0-9-]/g, '');
        const norm = cleaned.toLowerCase().replace(/-/g, '');
        if (!norm || seenParts.has(norm)) continue;
        if (/^(?=.*[a-z])(?=.*\d)[a-z0-9]+$/i.test(norm) && !/^\d+(st|nd|rd|th|am|pm|gb|tb|ml|kg)$/i.test(norm)) {
            seenParts.add(norm);
            modelParts.push(cleaned);
        }
    }

    const combined = [...brands, ...modelParts].join(' ');
    return combined || 'Not specified';
}

module.exports = {
    calculateMatchScore,
    findExactMatches,
    extractBrandModel
};
