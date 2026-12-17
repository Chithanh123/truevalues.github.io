import {reviewedBank, scenarioFields} from './truevalues.js';
import {axes, buildForm, evaluate, reflections, sizes, storageKey, validateState, VERSION} from './editions.js';

const $ = selector => document.querySelector(selector);
const view = $('#view');
const params = new URLSearchParams(location.search);
const requested = Number(params.get('form'));
const size = sizes.includes(requested) ? requested : null;
let lang = params.get('lang') === 'en' ? 'en' : 'vi';
const t = (vi, en) => lang === 'vi' ? vi : en;
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const url = n => '?lang=' + lang + (n ? '&form=' + n : '');
const forms = new Map();
const fresh = () => ({version:VERSION, size, position:0, answers:[]});
let state = fresh(), form, unavailable = false, blocked = false;
const name = n => ({50:t('Rút gọn','Short'),75:t('Tiêu chuẩn','Standard'),200:t('Mở rộng','Extended')})[n];
const action = (id, label, style='link') => `<button type="button" class="${style}" data-action="${id}">${label}</button>`;
const edit = i => action('edit-' + i, t('Xem lại câu ', 'Review item ') + (i+1));
const radio = ([code, text]) => `<label><input type="radio" name="choice" value="${code}" ${state.answers[state.position]?.choice === code ? 'checked' : ''} required><span>${esc(text)}</span></label>`;

function read(n) {
  let raw;
  try { raw = sessionStorage.getItem(storageKey(n)); } catch { unavailable = true; return null; }
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw);
    if (validateState(forms.get(n), value)) return value;
  } catch { /* Preserve an unrecognised save until explicitly erased. */ }
  return false;
}
function persist() {
  if (!unavailable && !blocked) {
    try { sessionStorage.setItem(storageKey(size), JSON.stringify(state)); }
    catch { unavailable = true; }
  }
  warning();
}
function warning() {
  $('#warn').hidden = !unavailable;
  $('#warn').textContent = t('Trình duyệt không lưu được tiến độ. Nếu rời trang, bạn có thể mất câu trả lời.',
    'Tab storage is unavailable. Leaving the page may lose your responses.');
}

function method() {
  return `<h2 id="dialog-heading">${t('Cách đọc kết quả','How to read the results')}</h2>
    <p>${t('Mỗi nhóm có một nhận định chung. Mức đồng ý từ thấp đến cao tương ứng với 0, 25, 50, 75 và 100 điểm. Với câu diễn đạt theo chiều ngược lại, hệ thống lấy 100 trừ đi số điểm đó.',
      'Each group has a stated direction. From strong disagreement to strong agreement, responses count as 0, 25, 50, 75 and 100. A reverse-keyed item contributes 100 minus that value.')}</p>
    <p>${t('Điểm nhóm là trung bình cộng của các câu hợp lệ, làm tròn đến số nguyên gần nhất. Ví dụ, ba câu đạt 100, 75 và 50 điểm cho kết quả 75. Trung lập được tính 50 điểm. Hệ thống loại “Chưa chắc” và “Bỏ qua” khỏi phép tính.',
      'The score is the equally weighted mean, rounded to a whole number. For example, 100, 75 and 50 average to 75. Neutral counts as 50. Unsure and skipped responses are excluded.')}</p>
    <p>${t('Mỗi nhóm cần ít nhất ba câu trả lời hợp lệ và ít nhất hai phần ba số câu trong nhóm. Nhóm có năm câu cần bốn câu hợp lệ. Các nhận định riêng và quyết định trong tình huống được trình bày riêng.',
      'Each group needs at least three valid responses and at least two thirds of its items. A five-item group needs four. Individual views and scenario decisions are reported separately.')}</p>
    <p>${t('Điểm cao cho thấy bạn ủng hộ nhiều hơn các đề xuất ghi trong nhóm. Mỗi bộ dùng những câu khác nhau nên chỉ diễn giải điểm trong phạm vi bộ đã chọn. Các thang điểm đang thử nghiệm, chưa qua kiểm định tâm trắc.',
      'Higher values indicate stronger support for the stated proposals. Interpret each form on its own because item sets differ. These experimental scores have not been psychometrically validated.')}</p>`;
}

function compass() {
  const rays = Array.from({length:48}, (_, i) =>
    `<path transform="rotate(${i*7.5})" d="M0 -115v${i%6 ? 5 : 13}"/>`).join('');
  return `<svg class="compass" aria-hidden="true" viewBox="-145 -130 290 260">
    <g fill="none" stroke="currentColor" stroke-width="1" opacity=".45"><circle r="121"/><circle r="96"/><circle r="59"/>${rays}
    <path d="M-132 0H132M0 -128V128M-86 -86L86 86M-86 86L86 -86"/></g>
    <g transform="rotate(31)"><path fill="#c05636" d="M0 -109L17 0H-17Z"/><path d="M0 109L17 0H-17Z" fill="#1d6658"/>
    <path d="M0 -109L17 0L0 109Z" fill="#183c39" opacity=".2"/></g>
    <circle r="11" fill="#fff" stroke="#194642" stroke-width="3"/><circle r="4" fill="#194642"/>
    <circle cx="-96" cy="0" r="5" fill="#1d6658"/><circle cx="86" cy="86" r="5" fill="#c05636"/></svg>`;
}

function home() {
  const descriptions = {
    50:t('50 mệnh đề xoay quanh những lựa chọn cơ bản về quyền, nghĩa vụ và dịch vụ công.',
      '50 statements about rights, obligations and public services.'),
    75:t('70 mệnh đề và 5 tình huống. Đối chiếu quyết định trong vai được giao với lựa chọn cá nhân.',
      '70 statements and 5 situations. Compare decisions in an assigned role with personal preferences.'),
    200:t('200 mệnh đề mở rộng sang y tế, công nghệ, gia đình, môi trường và hợp tác quốc tế.',
      '200 statements extending to health, technology, family, ecology and international cooperation.'),
  };
  return `<section class="intro"><div><span class="kicker">${t('Giá trị và chính sách','Values and policy')}</span>
    <h1 id="hero-title">${t('Bạn đặt điều gì<br><em>lên hàng đầu?</em>','What matters<br><em>most to you?</em>')}</h1>
    <p>${t('Chọn một bộ câu hỏi để tìm hiểu quan điểm của bạn qua những quyết định cụ thể. Kết quả cho biết mỗi nhóm dựa trên những câu nào và cách tính điểm từng câu.',
      'Choose a questionnaire to explore your views through specific decisions. See exactly how each scored response contributes.')}</p></div>${compass()}</section>
    <section class="grid">${sizes.map(n => {
      const save = read(n);
      const status = save === false ? t('Kiểm tra bản lưu','Check saved copy') : save?.position === n ? t('Xem kết quả','View results') :
        save?.answers.length ? t('Làm tiếp','Continue') + ' · ' + save.answers.length + '/' + n : t('Bắt đầu','Start');
      return `<article class="card ${n === 75 ? 'feature' : ''}">
        <div class="row"><h2>${name(n)}</h2>${n === 75 ? '<span class="tag">' + t('Đề xuất','Recommended') + '</span>' : ''}</div>
        <div><span class="big">${n}</span> ${t('câu','items')}</div>
        <p class="desc">${descriptions[n]}</p>
        <p>${({50:5,75:7,200:11})[n]} ${t('nhóm tính điểm','scored groups')}</p>
        <a class="primary" data-form="${n}" href="${url(n)}">${status}<span aria-hidden="true">→</span></a></article>`;
    }).join('')}</section>
    <p class="footnote">${t('Các bộ câu hỏi đang trong giai đoạn thử nghiệm. Kết quả mô tả lựa chọn của bạn trong từng bộ.','These experimental results describe your choices within each form.')}
    ${action('method',t('Tìm hiểu cách đánh giá','How results work'))}</p>
    <p class="footnote">${t('Bạn đã làm bài trước đây?','Returning to an earlier form?')} <a href="legacy.html">${t('Mở bài 109 câu và kết quả đã lưu','Open the 109-item assessment and saved results')}</a> · <a href="core.html">${t('Phiếu 50 + 5','50 + 5 form')}</a></p>`;
}

function choices(q) {
  const extra = [['?',t('Chưa chắc','Unsure')],['X',t('Bỏ qua','Skip')]];
  if (q.statement) {
    const labels = t(['Rất không đồng ý','Không đồng ý','Trung lập','Đồng ý','Rất đồng ý'],
      ['Strongly disagree','Disagree','Neutral','Agree','Strongly agree']);
    return [...labels.map((s,i) => [String(i+1),s]), ...extra];
  }
  return [...scenarioFields(q,lang).options.map((text,i) => ['ABC'[i],text]),['K',t('Không chọn phương án nào','None of these')],...extra];
}
function choiceText(q, code) {
  return choices(q).find(([k]) => k === code)?.[1].split('\n')[0] || t('Để trống','Unanswered');
}
function select(key, label, options, value) {
  return `<label>${esc(label)}<select name="${key}"><option value="">${t('Để trống','Leave blank')}</option>
    ${options.map(([k,s]) => `<option value="${k}" ${k === value ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>`;
}

function question() {
  const {position:i, answers} = state;
  const q = form[i], saved = answers[i];
  const fields = q.parts && scenarioFields(q,lang);
  const options = choices(q);
  const count = fields ? 3 : 5;
  const policy = q.id.startsWith('ORG-');
  return `<div class="track"><a href="${url()}">← ${t('Chọn bộ câu hỏi','Choose form')}</a>
    <span>${name(size)} · ${i+1} / ${size}</span></div>
    <progress value="${i+1}" max="${size}" aria-label="${t('Tiến độ','Progress')}"></progress>
    <form autocomplete="off" class="panel" id="item">
      <span class="kicker">${fields ? t('Tình huống giả định','Fictional situation') : t('Mệnh đề','Statement')} · ${q.code}</span>
      ${policy ? `<p class="policy">${t('Hiến mô, bộ phận cơ thể người. Hãy đánh giá đề xuất chính sách giả định dưới đây. Câu hỏi không mô tả pháp luật hiện hành.','Tissue and organ donation. Assess the hypothetical policy below. It does not describe current law.')}</p>` : ''}
      <h1 class="prompt">${esc((q.statement || q.title)[lang])}</h1>
      ${fields ? fields.intro.map(text=>`<p>${esc(text)}</p>`).join('') : ''}
      <fieldset><legend>${fields ? t('Quyết định trong vai được giao','Decision in your role') : t('Bạn đồng ý đến mức nào?','How much do you agree?')}</legend>
        <div class="options ${fields ? 'cases' : ''}">${options.slice(0,count).map(radio).join('')}</div>
        <div class="extra">${options.slice(count).map(radio).join('')}</div>
      </fieldset>
      ${fields ? `<section class="optional" ${saved ? '' : 'hidden'}>
        <div id="reason" ${['A','B','C'].includes(saved?.choice) ? '' : 'hidden'}>${select('reason',t('Lí do chính (tùy chọn)','Main reason (optional)'),fields.reasons.map((s,j)=>[String(j+1),s]),saved?.reason)}</div>
        ${select('preference',fields.preference,options.slice(0,-1).map(([k,s])=>[k,s.split('\n')[0]]),saved?.preference)}
      </section>` : ''}
      <div class="row actions">
        ${i ? action('back',t('← Câu trước','← Back'),'secondary') : '<span></span>'}
        <button class="primary" id="next" ${saved ? '' : 'disabled'}>${i+1 === size ? t('Xem kết quả','View results') : t('Câu tiếp','Next')} →</button>
      </div>
      ${answers.length === size ? action('report',t('Trở về kết quả','Return to results')) : ''}
    </form>
    <details id="questions"><summary>${t('Chuyển đến câu đã làm','Go to a previous answer')} · ${answers.length}/${size}</summary>
      <div class="jump">${answers.map((a,j) => `<button data-action="edit-${j}" ${i===j?'aria-current="step"':''}>${j+1}${['?','X'].includes(a.choice)?' '+a.choice:''}</button>`).join('')}</div>
    </details><p class="dim">${t('Bạn có thể đổi ngôn ngữ khi làm bài. Tiến độ của từng bộ được lưu riêng trong thẻ này.','You can switch languages at any point. Each form has its own progress in this tab.')}</p>`;
}

function evidence(i, detail = '') {
  const q = form[i], a = state.answers[i];
  const text = q.statement[lang];
  return `<div class="evidence"><small>${q.code} · ${esc(q.id)}</small><p>${esc(text)}</p>
    <strong>${esc(choiceText(q,a.choice))}</strong> ${detail}<div>${edit(i)}</div></div>`;
}

function metric(result) {
  const {id, score, support, oppose, answered, required} = result;
  const group = axes.find(axis => axis.id === id);
  const n = result.evidence.length;
  const label = score === null ? t('Chưa đủ dữ liệu','Insufficient data') : score + ' / 100';
  let reading;
  if (score === null) reading = t(`Cần thêm ${required-answered} câu trả lời có mức đồng ý xác định để tính điểm.`,
    `Choose a scale response on ${required-answered} more items to calculate this score.`);
  else if (support && oppose) reading = t(`Bạn nghiêng về hướng này ở ${support} câu và nghiêng theo hướng ngược lại ở ${oppose} câu. Hãy đối chiếu các điều kiện trong từng câu.`,
    `You leaned towards this position on ${support} items and away on ${oppose}. Compare the conditions in each item.`);
  else if (!support && !oppose) reading = t('Bạn chọn trung lập ở mọi câu được tính điểm trong nhóm này.','All your scored responses here were neutral.');
  else reading = support ? t('Các câu có ý kiến rõ ràng của bạn đều nghiêng về hướng này.','All directional answers favour this position.')
    : t('Các câu có ý kiến rõ ràng của bạn đều nghiêng theo hướng ngược lại.','All directional answers lean away from this position.');
  return `<article class="panel" data-axis="${id}">
    <div class="metric"><span>${group.title[lang]}</span><output>${label}</output></div>
    <p class="dim">${group.scope[lang]}</p>
    ${score === null ? '' : `<div class="bar" aria-hidden="true"><i style="width:${score}%"></i></div>`}
    <p>${reading}</p>
    <details><summary>${t('Xem cách tính','Show calculation')} · ${answered}/${n} ${t('câu hợp lệ','valid items')}</summary>
      <p class="dim">${t('Số câu hợp lệ tối thiểu','Minimum valid responses')} · ${required}</p>
      ${result.evidence.map(({index,direction,value}) => evidence(index, value === null ?
        t('· Không tính điểm','· Excluded') : `· ${direction < 0 ? t('Đảo chiều','Reversed') : t('Cùng chiều','Direct')} · ${value}/100`)).join('')}
    </details></article>`;
}
function caseReport({index,match}) {
  const q = form[index], a = state.answers[index];
  const reason = a.reason && scenarioFields(q,lang).reasons[Number(a.reason)-1];
  const comparison = match === null ? t('Cần chọn phương án cụ thể ở cả hai lượt để đối chiếu.','Two concrete choices are needed for comparison.') :
    match ? t('Hai lựa chọn trùng nhau.','Both choices match.') : t('Hai lựa chọn khác nhau. Trách nhiệm nào của người ra quyết định có thể giải thích khác biệt này?','The choices differ. Which duties of this role might explain the difference?');
  return `<article class="panel"><h3>${esc(q.title[lang])}</h3><p>${t('Trong vai được giao','In role')} · ${esc(choiceText(q, a.choice))}</p>
    ${reason ? `<p>${t('Lí do','Reason')} · ${esc(reason)}</p>` : ''}
    <p>${t('Lựa chọn cá nhân','Personal choice')} · ${esc(choiceText(q,a.preference))}</p><p class="dim">${comparison}</p>${edit(index)}</article>`;
}
function reflectionSection() {
  const notes = reflections(form, state.answers, lang);
  if (!notes.length) return '';
  return `<h2>${t('Đối chiếu hai nhận định', 'Compare your responses')}</h2>
    <p>${t('Mỗi cặp dưới đây đặt hai lựa chọn của bạn cạnh nhau để gợi ý một câu hỏi. Phần này không tính điểm.',
      'Each pair suggests a question about two of your responses. These comparisons are unscored.')}</p>
    ${notes.map(({pair,question}) => `<details class="panel"><summary>${question}</summary>
      ${pair.map(i=>evidence(i)).join('')}</details>`).join('')}`;
}

function report() {
  const {totals,scores,situations,individual} = evaluate(form,state.answers);
  const labels = t(['Đồng ý','Không đồng ý','Trung lập','Chưa chắc','Bỏ qua'],['Agree','Disagree','Neutral','Unsure','Skipped']);
  const groups = new Map();
  for (const i of individual) {
    const topic = form[i].topic[lang];
    if (!groups.has(topic)) groups.set(topic,[]);
    groups.get(topic).push(i);
  }
  return `<div class="report"><span class="kicker">${name(size)} · ${size} ${t('câu','items')}</span>
    <h1>${t('Quan điểm của bạn','Your views')}</h1>
    <p>${t('Bảng tổng hợp gộp hai mức đồng ý và hai mức không đồng ý. Khi tính điểm, hệ thống vẫn phân biệt cả năm mức.',
      'The counts combine the two levels of agreement and the two levels of disagreement. Scores retain all five levels.')}</p>
    <div class="counts">${Object.values(totals).map((n,i)=>`<span>${labels[i]} <strong>${n}</strong></span>`).join('')}</div>
    <p class="footnote">${t('Điểm cao thể hiện mức ủng hộ cao hơn đối với hướng nêu trong từng nhóm. Các nhóm dùng những câu khác nhau tùy bộ. Kết quả mang tính thử nghiệm và chưa qua kiểm định tâm trắc.',
      'Higher scores reflect stronger support for the stated position. Items vary by form. These experimental results have not been psychometrically validated.')} ${action('method',t('Cách tính điểm','Scoring method'))}</p>
    <p class="dim">${t(`Trong ${size - situations.length} mệnh đề, ${size - situations.length - individual.length} câu dùng để tính điểm nhóm. Bạn có thể xem riêng ${individual.length} câu còn lại theo chủ đề.`,
      `Of ${size - situations.length} statements, ${size - situations.length - individual.length} contribute to group scores. Review the other ${individual.length} individually by topic.`)}</p>
    <h2>${t('Kết quả theo nhóm','Results by group')}</h2>
    ${scores.map(metric).join('')}
    ${situations.length ? `<h2>${t('Quyết định theo tình huống','Decisions in context')}</h2>
      <p>${t('Năm tình huống giúp bạn đối chiếu quyết định trong vai được giao với lựa chọn cá nhân. Các quyết định này được phân tích riêng và không làm thay đổi điểm nhóm.',
      'Compare role decisions and personal preferences across five situations. These choices do not affect group scores.')}</p>${situations.map(caseReport).join('')}` : ''}
    ${reflectionSection()}
    <h2>${t('Nhận định riêng','Individual views')} · ${individual.length}</h2>
    <p>${t('Các câu này đề cập đến những nhận định có thể cùng đúng hoặc những điều kiện khác nhau. Bạn có thể xem chúng theo chủ đề. Mỗi câu được giữ riêng, không cộng vào điểm nhóm.',
      'These items concern distinct conditions or ideas that can coexist. Browse them by topic. They are reported individually without adding to group scores.')}</p>
    ${[...groups].map(([label,rows]) => `<details class="panel"><summary>${esc(label)} · ${rows.length}</summary>${rows.map(i=>evidence(i)).join('')}</details>`).join('')}
    <p class="dim">${t('Tệp tải về chứa câu trả lời riêng tư và kết quả của bộ này.','The download contains your private responses and results for this form.')}</p>
    <div class="tools">${action('download',t('Tải kết quả JSON','Download JSON'),'primary')}${action('print',t('In kết quả','Print results'),'secondary')}
      <a href="${url()}">${t('Chọn bộ khác','Choose another form')}</a></div></div>`;
}

function render() {
  document.documentElement.lang = lang;
  $('#brand').href = url();
  $('#bank').textContent = t('Ngân hàng câu hỏi','Question bank');
  $('#method').textContent = t('Cách tính điểm','Scoring method');
  $('#close').textContent = t('Đóng','Close');
  $('#privacy').textContent = t('Câu trả lời chỉ lưu trong thẻ này. Trang web không gửi câu trả lời lên máy chủ.',
    'Responses stay in this tab. They are never submitted to a server.');
  $('#earlier summary').textContent = t('Phiên bản trước','Earlier versions');
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang===lang)));
  if (!size) view.innerHTML = home();
  else {
    const body = blocked ? `<h1>${t('Bản lưu chưa tương thích','Incompatible save')}</h1><p>${t('Bản lưu vẫn còn trong thẻ này. Hãy tải bản sao trước khi xóa để bắt đầu lại.','Your saved data is intact. Download a copy before erasing it to start again.')}</p>${action('recover',t('Tải bản sao','Download copy'))}` :
      state.position === size ? report() : question();
    view.innerHTML = `<div class="wrap">${body}<p class="footnote">${action('reset',t('Xóa dữ liệu của bộ này','Erase this form'))}</p></div>`;
  }
  warning();
  view.setAttribute('aria-busy','false');
  $('#main').focus({preventScroll:true});
  window.scrollTo(0,0);
}
function go(index) {
  if (index < 0 || index > state.answers.length) return;
  state.position = index;
  persist();
  render();
}
function download(payload) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([payload],{type:'application/json'}));
  a.download = storageKey(size) + '.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

view.addEventListener('change', e => {
  const {position, answers} = state;
  const q = form[position];
  const fields = e.target.form.elements;
  const choice = fields.choice.value;
  if (!choice) return;
  if (q.parts) {
    $('.optional').hidden = false;
    $('#reason').hidden = !['A','B','C'].includes(choice);
    if ($('#reason').hidden) fields.reason.value = '';
  }
  answers[position] = {id:q.id, choice, reason:fields.reason?.value || '', preference:fields.preference?.value || ''};
  $('#next').disabled = false;
  persist();
});
view.addEventListener('submit', e => {
  e.preventDefault();
  go(state.position+1);
});
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.lang) {
    lang = b.dataset.lang;
    history.replaceState(null,'',url(size));
    render();
  }
  const cmd = b.dataset.action || b.id;
  if (cmd === 'method') {
    $('#info').innerHTML = method();
    $('dialog').showModal();
  }
  if (cmd === 'back') go(state.position-1);
  if (cmd === 'report') go(size);
  if (cmd.startsWith('edit-')) go(Number(cmd.slice(5)));
  if (cmd === 'download') {
    const result = evaluate(form,state.answers);
    result.reflections = reflections(form,state.answers,lang);
    result.scores = result.scores.map(group => {
      const axis = axes.find(a=>a.id === group.id);
      return {...group, title:axis.title[lang], scope:axis.scope[lang]};
    });
    const rows = state.answers.map((a,i) => {
      const q = form[i];
      return {...a, prompt:(q.statement || q.title)[lang], response:choiceText(q,a.choice),
        reasonText:a.reason ? scenarioFields(q,lang).reasons[Number(a.reason)-1] : '',
        preferenceText:a.preference ? choiceText(q,a.preference) : ''};
    });
    download(JSON.stringify({version:VERSION,size,lang,rows,...result},null,2));
  }
  if (cmd === 'recover') download(sessionStorage.getItem(storageKey(size)));
  if (cmd === 'print') window.print();
  if (cmd === 'reset' && confirm(t('Xóa toàn bộ câu trả lời của bộ này trong thẻ hiện tại?', 'Erase this form’s answers in this tab?'))) {
    try { sessionStorage.removeItem(storageKey(size)); }
    catch { if (blocked) return; }
    state = fresh();
    blocked = false;
    render();
  }
});
// Browser back/forward cache may contain a stale form after a reset or edit.
window.addEventListener('pageshow', e => {
  if (!e.persisted || unavailable || !forms.size) return;
  if (size) {
    const stored = read(size);
    blocked = stored === false;
    state = stored || fresh();
  }
  render();
});

try {
  const bank = await reviewedBank();
  for (const n of sizes) forms.set(n,buildForm(bank,n));
  if (size) {
    form = forms.get(size);
    const stored = read(size);
    blocked = stored === false;
    if (stored) state = stored;
  }
  render();
} catch (error) {
  console.error(error);
  view.setAttribute('aria-busy','false');
  view.textContent = t('Không thể tải bộ câu hỏi. Vui lòng tải lại trang.','Unable to load the questionnaire. Please reload.');
}
