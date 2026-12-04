// Pack validation — Requirement 6: the engine refuses an invalid pack and
// reports every error by item id. Used by the apps at load time, by the
// pack-validation agent hook (.kiro/hooks/pack-validation.kiro.hook), and by
// the test suite. Usage as a CLI: node skel/engine/validate-pack.js <pack.json>

export function validatePack(pack) {
  const errors = [];
  if (!pack || typeof pack !== 'object') return ['pack: not an object'];
  for (const field of ['schemaVersion', 'packId', 'packVersion', 'appId', 'title']) {
    if (pack[field] === undefined || pack[field] === '') errors.push(`pack: missing ${field}`);
  }
  if (!Array.isArray(pack.items) || pack.items.length === 0) {
    errors.push('pack: items must be a non-empty array');
    return errors;
  }
  const ids = new Set();
  let bossCount = 0;
  for (const item of pack.items) {
    const at = `item ${item.id || '(no id)'}`;
    if (!item.id) errors.push(`${at}: missing id`);
    if (ids.has(item.id)) errors.push(`${at}: duplicate id`);
    ids.add(item.id);
    if (!['core', 'boss'].includes(item.role)) errors.push(`${at}: role must be core|boss`);
    if (item.role === 'boss') bossCount += 1;
    if (!item.type) errors.push(`${at}: missing type`);
    if (!item.track) errors.push(`${at}: missing track`);
    if (!item.prompt) errors.push(`${at}: missing prompt`);
    if (!Array.isArray(item.choices) || item.choices.length < 2) {
      errors.push(`${at}: needs at least 2 choices`);
    } else {
      const cids = new Set();
      for (const c of item.choices) {
        if (!c.id || !c.text) errors.push(`${at}: every choice needs id and text`);
        if (cids.has(c.id)) errors.push(`${at}: duplicate choice id ${c.id}`);
        cids.add(c.id);
      }
      if (!cids.has(item.answerId)) errors.push(`${at}: answerId ${item.answerId} is not one of the choices`);
    }
    if (!item.hint) errors.push(`${at}: missing hint (every challenge carries at least one)`);
    if (!item.explanation) errors.push(`${at}: missing explanation`);
    if (!item.sourceId) errors.push(`${at}: missing sourceId (provenance is required)`);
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
