// Pack validation — Requirement 6: the engine refuses an invalid pack and
// reports every error by item id. Used by the apps at load time, by the
// pack-validation agent hook (.kiro/hooks/pack-validation.kiro.hook), and by
// the test suite. Usage as a CLI: node skel/engine/validate-pack.js <pack.json>

const isNonEmptyString = (v) => typeof v === 'string' && v.length > 0;

export function validatePack(pack) {
  const errors = [];
  if (!pack || typeof pack !== 'object') return ['pack: not an object'];
  // The pack contract is skel/pack-schema.json; enforce its core types here
  // so a schema-invalid pack is refused, not merely an incomplete one.
  if (pack.schemaVersion !== 1) errors.push(`pack: schemaVersion must be exactly 1, got ${JSON.stringify(pack.schemaVersion)}`);
  for (const field of ['packId', 'packVersion', 'appId', 'title']) {
    if (!isNonEmptyString(pack[field])) errors.push(`pack: ${field} must be a non-empty string`);
  }
  if (!Array.isArray(pack.items) || pack.items.length === 0) {
    errors.push('pack: items must be a non-empty array');
    return errors;
  }
  const ids = new Set();
  let bossCount = 0;
  const ITEM_TYPES = ['quiz', 'predict', 'parsons', 'order', 'make', 'boss', 'completion']; // pack-schema.json enum
  for (const item of pack.items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) { errors.push('pack: every item must be an object'); continue; }
    const at = `item ${item.id || '(no id)'}`;
    if (!isNonEmptyString(item.id)) errors.push(`${at}: id must be a non-empty string`);
    if (ids.has(item.id)) errors.push(`${at}: duplicate id`);
    ids.add(item.id);
    if (!['core', 'boss'].includes(item.role)) errors.push(`${at}: role must be core|boss`);
    if (item.role === 'boss') bossCount += 1;
    if (!ITEM_TYPES.includes(item.type)) errors.push(`${at}: type must be one of ${ITEM_TYPES.join(', ')}`);
    if (item.timeSeconds !== undefined && !(typeof item.timeSeconds === 'number' && Number.isFinite(item.timeSeconds) && item.timeSeconds > 0)) {
      errors.push(`${at}: timeSeconds must be a positive number`);
    }
    if (item.difficulty !== undefined && !(Number.isInteger(item.difficulty) && item.difficulty >= 1 && item.difficulty <= 3)) {
      errors.push(`${at}: difficulty must be an integer 1-3`);
    }
    if (!isNonEmptyString(item.track)) errors.push(`${at}: track must be a non-empty string`);
    if (!isNonEmptyString(item.prompt)) errors.push(`${at}: prompt must be a non-empty string`);
    if (item.code !== undefined && item.code !== null && typeof item.code !== 'string') errors.push(`${at}: code must be a string or null`);
    if (!Array.isArray(item.choices) || item.choices.length < 2) {
      errors.push(`${at}: needs at least 2 choices`);
    } else {
      const cids = new Set();
      for (const c of item.choices) {
        if (!isNonEmptyString(c.id) || !isNonEmptyString(c.text)) errors.push(`${at}: every choice needs a non-empty string id and text`);
        if (cids.has(c.id)) errors.push(`${at}: duplicate choice id ${c.id}`);
        cids.add(c.id);
      }
      if (!cids.has(item.answerId)) errors.push(`${at}: answerId ${item.answerId} is not one of the choices`);
    }
    if (!isNonEmptyString(item.hint)) errors.push(`${at}: hint must be a non-empty string (every challenge carries at least one)`);
    if (!isNonEmptyString(item.explanation)) errors.push(`${at}: explanation must be a non-empty string`);
    if (!isNonEmptyString(item.sourceId)) errors.push(`${at}: sourceId must be a non-empty string (provenance is required)`);
  }
  if (bossCount !== 1) errors.push(`pack: exactly one boss item required, found ${bossCount}`);
  return errors;
}

if (typeof process !== 'undefined' && import.meta.url === `file://${process.argv[1]}`) {
  const { readFileSync } = await import('node:fs');
  const pack = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const errors = validatePack(pack);
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log(`pack OK: ${pack.packId} (${pack.items.length} items)`);
}
