import {scenarioFields} from './truevalues.js';

// Stable IDs, not screen positions. The first 40 are the original statements.
// The extension adds 30 statements selected across all 12 former modules.
const standard = `
economic-ownership civil-dissent societal-tradition diplomatic-obligation
economic-market civil-discretion societal-revision diplomatic-domestic
economic-services civil-review societal-continuity diplomatic-coordination
economic-user-charges civil-management societal-emerging diplomatic-discretion
economic-access civil-records societal-inherited diplomatic-shared-rules
economic-choice civil-withholding societal-new-voices diplomatic-responsibility
premise-personal-agency premise-social-relations premise-economic-power premise-ecological-dependence
premise-own-good premise-nondomination premise-care-obligations premise-inherited-obligations
premise-dispersed-knowledge premise-inherited-knowledge premise-situated-knowledge premise-testable-explanations
premise-property-independence premise-workplace-control premise-contestable-power premise-gradual-reform
CR-13A CR-13B CR-13C CR-13D CR-14A CR-14B CR-15A CR-15C CR-15D
CR-16A CR-16B CR-16C CR-17A CR-17B CR-17D CR-18A CR-18B CR-18D
CR-19B CR-19C CR-20A CR-20B CR-21A CR-21B CR-22B CR-22D CR-23A CR-23D CR-24A CR-24B
housing-urgent CR-S07 CR-S09 CR-S10 CR-S17`.trim().split(/\s+/);

const cases = {
  'housing-urgent': ['Đất ở và kinh phí sửa trường', 'Housing and school repairs'],
  'CR-S07': ['Dịch vụ hỗ trợ người khuyết tật', 'Disability support services'],
  'CR-S09': ['Thẩm quyền đóng đường khi có nguy cơ lũ', 'Road closures during a flood risk'],
  'CR-S10': ['Quyền quản lí dữ liệu đi lại', 'Governance of travel data'],
  'CR-S17': ['Đánh giá dịch vụ xe buýt ở nông thôn', 'Evaluating rural bus services'],
};

export const VERSION = 'truevalues-3.0';
export const sizes = [50, 75, 200];
export const storageKey = size => VERSION + '-' + size;

export function buildForm(bank, size) {
  if (!sizes.includes(size)) throw Error('Unknown form');
  const map = new Map(bank.items.map(q => [q.id, q]));
  const ids = size === 75 ? standard : size === 50 ? bank.core.slice(0, 50).map(q => q.id)
    : bank.items.filter(q => q.statement).map(q => q.id);
  if (ids.length !== size || new Set(ids).size !== size) throw Error('Unexpected item count');
  return ids.map((id, index) => {
    const {statement, parts, topic} = map.get(id);
    const code = String(index + 1).padStart(3, '0');
    if (statement) return {id, statement, code, topic: {vi: topic, en: bank.topics[topic]}};
    const [vi, en] = cases[id];
    return {id, code, parts, title: {vi, en}};
  });
}

// Each key measures support for the named set of proposals. The minus sign
// reverses the direction of agreement. Unkeyed items retain individual meaning.
function axis(id, vi, en, scopeVi, scopeEn, keys) {
  return {id, title: {vi, en}, scope: {vi: scopeVi, en: scopeEn},
    keys: Object.fromEntries(keys.split(' ').map(k => [k.replace(/^-/, ''), k.startsWith('-') ? -1 : 1]))};
}

export const axes = [
  axis('provision', 'Vai trò của khu vực công', 'Public provision',
    'Ưu tiên sở hữu công, cấp kinh phí từ thuế và trực tiếp cung cấp dịch vụ.',
    'Favour public ownership, tax funding and direct public provision.',
    'economic-ownership -economic-market economic-services -economic-user-charges -economic-choice FAM-02 MED-01 -MED-05'),
  axis('checks', 'Giới hạn quyền lực công', 'Limits on public power',
    'Bảo vệ quyền bày tỏ ý kiến và yêu cầu chính quyền giải trình khi hạn chế quyền dân sự.',
    'Protect dissent and require justification for restrictions on civil liberties.',
    'civil-dissent -civil-discretion civil-review -civil-management -CR-15A CR-15C premise-contestable-power CR-12A TV-N04'),
  axis('voice', 'Quyền tham gia quyết định', 'Shared decision-making',
    'Trao quyền quyết định thực chất cho người lao động, người sử dụng dịch vụ và các nhóm chịu ảnh hưởng.',
    'Give workers, service users and affected groups a binding say in decisions.',
    'premise-workplace-control CR-16B CR-17B CR-17D CR-19C CR-23D P-AI-04 -CR-05A CR-05B CR-05C CR-10C'),
  axis('culture', 'Khả năng thay đổi tập quán chung', 'Openness to cultural change',
    'Điều chỉnh sinh hoạt chung để đón nhận những nhóm và tập quán mới.',
    'Adapt shared practices to include new groups and customs.',
    '-societal-tradition societal-revision -societal-continuity societal-emerging -societal-inherited societal-new-voices CR-08B TV-N08'),
  axis('access', 'Ưu tiên người cần hỗ trợ', 'Priority for unmet needs',
    'Ưu tiên khả năng tiếp cận thực tế và nhu cầu của người thiếu nguồn lực.',
    'Prioritise effective access and the needs of people with fewer resources.',
    'economic-access CR-13C -CR-13D P-LIFE-01 P-ART-05 FAM-08 MED-06 MED-12 CR-04B TV-N01'),
  axis('international', 'Hợp tác vượt biên giới', 'Cross-border cooperation',
    'Dành nguồn lực cho cộng đồng ở nước khác và chấp nhận quy tắc quốc tế chung.',
    'Commit resources beyond national borders and accept common international rules.',
    'diplomatic-obligation -diplomatic-domestic diplomatic-coordination -diplomatic-discretion diplomatic-shared-rules -diplomatic-responsibility -CR-08A'),
  axis('labour', 'Chia sẻ rủi ro trong lao động', 'Sharing risks at work',
    'Chia sẻ chi phí khi thiếu việc hoặc khi người lao động thương lượng tập thể.',
    'Share the costs of lost work or collective bargaining.',
    '-CR-18A CR-18B CR-18D TV-N09'),
  axis('knowledge', 'Quyền tiếp cận tri thức', 'Access to knowledge',
    'Mở rộng quyền sử dụng tác phẩm, kết quả nghiên cứu và sáng chế.',
    'Expand permission to use creative works, research and inventions.',
    'P-IP-02 P-IP-03 P-IP-04 P-IP-05 -P-IP-06 P-SCI-04'),
  axis('consent', 'Quyền quyết định của người hiến', 'Donor choice',
    'Coi trọng sự đồng ý rõ ràng và quyền từ chối hiến bộ phận cơ thể trong các chính sách giả định.',
    'Prioritise explicit consent and the right to refuse organ donation in hypothetical policies.',
    'ORG-02 -ORG-03 ORG-05 ORG-08'),
  axis('ecology', 'Nghĩa vụ bảo vệ hệ sinh thái', 'Ecological duties',
    'Chấp nhận giới hạn đối với lợi ích trước mắt để bảo vệ hệ sinh thái và thế hệ sau.',
    'Accept limits on immediate gains to protect ecosystems and future generations.',
    'CR-11A CR-11B CR-11C'),
  axis('care', 'Ghi nhận công việc chăm sóc', 'Recognition of care work',
    'Ghi nhận nghĩa vụ chăm sóc qua thu nhập, trợ cấp và quyền hưởng lương hưu.',
    'Recognise care obligations through income, benefits and pension rights.',
    'premise-care-obligations CR-14B FAM-07 FAM-09 FAM-10'),
];

export function validChoice(q, answer) {
  if (!answer || answer.id !== q.id || Object.keys(answer).length !== 4) return false;
  const {choice, reason, preference} = answer;
  if (q.statement) return ['1','2','3','4','5','?','X'].includes(choice) && reason === '' && preference === '';
  const allowed = ['A','B','C','?','K','X'];
  return allowed.includes(choice) && (preference === '' || allowed.slice(0,5).includes(preference))
    && (reason === '' || (['A','B','C'].includes(choice) &&
      scenarioFields(q, 'en').reasons.some((_, i) => String(i + 1) === reason)));
}

export function validateState(form, state) {
  return state?.version === VERSION && state.size === form.length &&
    Number.isInteger(state.position) && state.position >= 0 && Array.isArray(state.answers) &&
    state.position <= state.answers.length && state.answers.length <= form.length &&
    state.answers.every((answer, i) => validChoice(form[i], answer));
}

export function evaluate(form, answers) {
  if (answers.length !== form.length || form.some((q,i) => !validChoice(q, answers[i]))) {
    throw Error('Incomplete or incompatible form');
  }
  const totals = {agree:0, disagree:0, neutral:0, unsure:0, skipped:0};
  const situations = [];
  const scores = [];
  const keyed = new Set();
  form.forEach((q,i) => {
    const {choice, preference} = answers[i];
    if (q.statement) {
      totals[choice === '?' ? 'unsure' : choice === 'X' ? 'skipped' :
        choice === '3' ? 'neutral' : Number(choice) > 3 ? 'agree' : 'disagree']++;
    } else {
      const concrete = value => ['A','B','C'].includes(value);
      const match = concrete(choice) && concrete(preference) ? choice === preference : null;
      situations.push({index:i, id:q.id, match});
    }
  });
  for (const {id, keys} of axes) {
    const evidence = [];
    form.forEach((q, i) => {
      if (!Object.hasOwn(keys, q.id)) return;
      const {choice} = answers[i];
      const direction = keys[q.id];
      const value = ['X','?'].includes(choice) ? null : 50 + (Number(choice) - 3) * 25 * direction;
      evidence.push({index:i, id:q.id, direction, value});
    });
    if (evidence.length < 3) continue;
    evidence.forEach(e => keyed.add(e.id));
    const values = evidence.map(e => e.value).filter(v => v !== null);
    const required = Math.max(3, Math.ceil(evidence.length * 2 / 3));
    const score = values.length < required ? null : Math.round(values.reduce((a,b) => a + b, 0) / values.length);
    scores.push({id, required, answered:values.length, score, evidence,
      support:values.filter(v => v > 50).length, oppose:values.filter(v => v < 50).length});
  }
  return {totals, scores, situations, individual:form.flatMap((q,i) => q.statement && !keyed.has(q.id) ? [i] : [])};
}

// Juxtapose distinct claims. The same respondent may reasonably support
// both. These observations neither alter scores nor estimate consistency.
const contrasts = [
  ['premise-personal-agency','premise-social-relations',
    'Một người có thể tự chọn lập trường trong khi các quan hệ xã hội vẫn góp phần hình thành lợi ích của họ. Theo bạn, hai quá trình này liên hệ với nhau ra sao?',
    'How might independent political choices coexist with interests shaped by social relationships?'],
  ['premise-situated-knowledge','CR-23A',
    'Trải nghiệm của người trong cuộc có thể cho biết điều gì mà phép so sánh giữa các địa phương khó ghi nhận?',
    'What might personal accounts reveal that comparisons across places miss?'],
  ['premise-economic-power','CR-02C',
    'Trong điều kiện nào quyền lực của người kiểm soát nguồn lực sản xuất có thể giới hạn quyền tự quyết của quan chức?',
    'When might control over production constrain the discretion of public officials?'],
  ['TV-REC02','TV-REC03',
    'Quyền tự quyết khi chi tiêu và nghĩa vụ với người khác có thể cùng tồn tại. Bạn sẽ xử lí thế nào nếu hai yêu cầu này xung đột?',
    'How would you resolve a conflict between freedom to spend and duties to others?'],
  ['civil-records','civil-withholding',
    'Khối lượng công việc tăng đến mức nào thì cơ quan công quyền có lí do chính đáng để trì hoãn công bố thông tin?',
    'How much administrative burden would justify delaying disclosure?'],
  ['CR-17A','CR-17C',
    'Khi các địa phương đều đáp ứng mức bảo vệ tối thiểu, ai nên quyết định quy tắc phân bổ nước?',
    'Who should decide how water is allocated if every locality meets minimum safeguards?'],
  ['P-SCI-01','P-SCI-02',
    'Khi nào lợi ích trước mắt nên được ưu tiên hơn triển vọng mở rộng tri thức?',
    'When should immediate benefits outweigh the prospect of expanding knowledge?'],
  ['ORG-09','ORG-10',
    'Theo bạn, bù đắp chi phí và trả thêm tiền thưởng cho người hiến bộ phận cơ thể khác nhau ở điểm nào?',
    'What distinction would you draw between reimbursing donors and paying an additional reward?'],
];

export function reflections(form, answers, lang) {
  const indices = new Map(form.map((q,i) => [q.id,i]));
  return contrasts.flatMap(([a,b,vi,en]) => {
    const pair = [indices.get(a),indices.get(b)];
    if (pair.some(i => i === undefined || !['1','2','4','5'].includes(answers[i]?.choice))) return [];
    return [{pair, question:lang === 'vi' ? vi : en}];
  });
}
