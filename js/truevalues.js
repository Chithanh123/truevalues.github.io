/** The reviewed bank is independent of the scored assessment and its catalog. */
export async function loadBank() {
  const response = await fetch(new URL('../data/truevalues-v2.json', import.meta.url));
  if (!response.ok) throw new Error('Cannot load TrueValues');
  const bank = await response.json();
  if (bank.version !== 'truevalues-v2' || bank.items.length !== 236 || bank.core.length !== 55) {
    throw new Error('Unexpected bank version or size');
  }
  return bank;
}

// The original export remains reproducible and older saved responses keep
// their item IDs. Apply the editorial layer to the new forms and catalog.
export async function reviewedBank({archive = false} = {}) {
  const [bank, response] = await Promise.all([
    loadBank(), fetch(new URL('../data/wording-vi.json', import.meta.url)),
  ]);
  if (!response.ok) throw Error('Missing Vietnamese edition');
  return applyWording(bank, await response.json(), archive);
}

export function applyWording(bank, edits, archive = false) {
  const reviewed = structuredClone(bank);
  const label = 'Hiến mô, bộ phận cơ thể người';
  reviewed.topics[label] = 'Tissue and organ donation';
  delete reviewed.topics['Hiến tạng'];
  for (const q of reviewed.items) {
    if (q.id.startsWith('ORG-')) {
      q.topic = label;
      if (q.title) q.title = q.title.replace('đăng ký', 'đăng kí').replace('hiến tạng','hiến bộ phận cơ thể');
    } else if (archive) continue;
    if (!Object.hasOwn(edits, q.id)) continue;
    if (q.statement) q.statement.vi = edits[q.id];
    else {
      if (edits[q.id].length !== q.parts.length) throw Error('Incompatible wording');
      q.parts.forEach((part, i) => { part.vi = edits[q.id][i]; });
    }
  }
  reviewed.core.find(q => q.id === 'ORG-S01').title.vi = 'Đăng kí hiến bộ phận cơ thể sau khi qua đời';
  return reviewed;
}

export function coreQuestions(bank) {
  const items = new Map(bank.items.map(item => [item.id, item]));
  return bank.core.map(({id, code, title}) => {
    const {statement, parts} = items.get(id);
    return {id, code, title, statement, parts};
  });
}

// Split at the authored part boundaries. Show the role before the decision,
// then ask separately for optional context and personal preference.
export function scenarioFields(question, lang) {
  const lines = question.parts.map(part => part[lang]);
  const bullets = line => line.split('\n').filter(s => s.startsWith('- ')).map(s => s.slice(2));
  const groups = start => [0, 3, 6].map(n => lines.slice(start + n, start + n + 3).join('\n'));
  const list = line => line.slice(line.indexOf(':') + 1).trim().split('; ').slice(0, 5);
  switch (question.id) {
    case 'housing-urgent':
      return {intro: [lines[18], ...lines.slice(0, 9)], options: groups(9).map((s, i) => 'ABC'[i] + '. ' + s),
        reasons: bullets(lines[20]), preference: lines[22]};
    case 'CR-S07':
    case 'CR-S10':
    case 'CR-S09':
    case 'CR-S17':
      return {intro: lines.slice(0, 4), options: groups(4), reasons: bullets(lines[14]), preference: lines[15]};
    case 'P-AI-S02': {
      const [prompt, ...options] = lines[3].split('\n');
      return {intro: [...lines.slice(0, 3), prompt], options, reasons: list(lines[5]), preference: lines[6]};
    }
    case 'ORG-S01': {
      const [reason, preference] = lines[7].split(lang === 'vi' ? '. Sở thích cá nhân tùy chọn: ' : '. Optional personal preference: ');
      return {intro: lines.slice(0, 4), options: lines.slice(4, 7), reasons: list(reason), preference};
    }
    default: throw new Error('Unknown core scenario');
  }
}

// Adapt the new edition at the display boundary only. IDs shared with the
// earlier catalog can have different wording and must never join its scores.
export function asCatalog(bank) {
  const core = new Map(bank.core.map(q => [q.id, q.code]));
  const topics = [...new Set(bank.items.map(q => q.topic))].sort((a,b) => a.localeCompare(b, 'vi'));
  const topicLabel = topic => topic + ' / ' + bank.topics[topic];
  const clusters = topics.map(id => ({id, title: topicLabel(id)}));
  const items = bank.items.map(({id, topic, title, note, statement, parts}) => {
    const texts = {};
    for (const lang of ['vi', 'en']) {
      if (statement) {
        texts[lang] = {text: statement[lang]};
        continue;
      }
      const lines = parts.map(part => part[lang]);
      // The eight original cases have three unlettered option blocks.
      if (topic === 'Tình huống gốc') {
        const first = id.startsWith('housing-') ? 9 : 8;
        for (let n = 0; n < 3; n++) {
          const i = first + n * 3;
          lines[i] = 'ABC'[n] + '. ' + lines[i];
        }
      }
      texts[lang] = {text: lines.join('\n\n'), format: 'markdown'};
    }
    return {
      id, texts, cluster_id: topic, title: title || topicLabel(topic),
      kind: parts ? 'scenario' : id.startsWith('premise-') ? 'foundation_statement' : 'value_statement',
      status: 'author_draft', interpretation_limits: note, code: core.get(id),
      alias: id === 'TV-REC05' ? 'CR-15' : undefined,
    };
  });
  const packages = [{
    id: 'CORE', title: '50 + 5 · Short form / Phiếu thử',
    items: bank.core.map(q => q.id),
    purpose: '50 statements and 5 situations · 50 mệnh đề và 5 tình huống',
    language_note: 'English / Tiếng Việt',
    inference_limit: 'Unscored · Không tính điểm',
  }];
  return {schemaVersion: 1, items, clusters, packages};
}
