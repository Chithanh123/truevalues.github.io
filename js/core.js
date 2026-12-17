import {reviewedBank, coreQuestions, scenarioFields} from './truevalues.js';

const form = document.querySelector('#form');
const warning = document.querySelector('#warning');
const key = 'truevalues-core-v2';
const languageButtons = document.querySelectorAll('[data-lang]');
const requestedLanguage = new URLSearchParams(location.search).get('lang');
let lang = requestedLanguage === 'en' ? 'en' : 'vi';
const t = (vi, en) => lang === 'vi' ? vi : en;
const html = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
let questions;
let position = -1;
let answers = [];
let writable = true;

function choices(q) {
  const extra = [['?', t('Chưa chắc', 'Unsure')], ['X', t('Bỏ qua', 'Skip')]];
  if (q.statement) {
    const scale = t(['Rất không đồng ý', 'Không đồng ý', 'Trung lập', 'Đồng ý', 'Rất đồng ý'],
      ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree']);
    return [...scale.map((label, i) => [String(i + 1), label]), ...extra];
  }
  const packages = scenarioFields(q, lang).options.map((text, i) => ['ABC'[i], text]);
  return [...packages, ['K', t('Không phương án nào phù hợp', 'None of these')], ...extra];
}

function validAnswer(a, i) {
  const q = questions[i];
  if (!q || a?.id !== q.id || !choices(q).some(([code]) => code === a.choice)) return false;
  if (q.statement) return a.reason === '' && a.preference === '';
  const count = scenarioFields(q, lang).reasons.length;
  return ['', 'A', 'B', 'C', '?', 'K'].includes(a.preference) &&
    (a.reason === '' || Array.from({length: count}, (_, n) => String(n + 1)).includes(a.reason));
}

function restore() {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved.answers) || !saved.answers.every(validAnswer) ||
        !Number.isInteger(saved.position) || saved.position < 0 || saved.position > saved.answers.length) {
      throw new Error('Incompatible save');
    }
    answers = saved.answers;
    position = saved.position;
    if (!requestedLanguage && saved.lang === 'en') lang = 'en';
  } catch { writable = false; }
}

function save() {
  if (writable) {
    try { sessionStorage.setItem(key, JSON.stringify({answers, position, lang})); }
    catch { writable = false; }
  }
  warning.hidden = writable;
  if (!writable) warning.textContent = t('Không thể lưu vào thẻ này. Tải lại trang có thể làm mất tiến độ.',
    'Cannot save in this tab. Reloading may lose progress.');
}

function cover() {
  return `<span class="eyebrow orange">TrueValues · 50 + 5</span>
    <h1 class="cover">${t('50 mệnh đề.<br><em>5 tình huống.</em>', '50 statements.<br><em>5 situations.</em>')}</h1>
    <div class="sheet">
      <p>${t('Chọn mức độ đồng ý với từng mệnh đề. “Trung lập” khác với “Chưa chắc”. Bạn có thể bỏ qua bất kỳ câu nào.',
        'Choose how much you agree with each statement. Neutral and unsure are separate responses. You can skip any item.')}</p>
      <p>${t('Trong mỗi tình huống, hãy quyết định theo vai được giao. Chỉ dùng dữ kiện và thẩm quyền đã nêu. Mọi quốc gia đều là giả định.',
        'Decide in your assigned role using only the facts and powers given. All countries in these situations are fictional.')}</p>
      <p class="muted">${t('Phiếu thử chưa được kiểm định tâm trắc. Bạn có thể xem lại câu trả lời, không có điểm số hay nhãn chính trị. Tiến độ chỉ lưu trong thẻ này và không gửi đi.',
        'This experimental form has not been psychometrically validated. Review your answers without scores or political labels. Responses stay in this tab and are never submitted.')}</p>
    </div><div class="actions"><button class="button" id="start">${t('Bắt đầu', 'Start')} →</button></div>`;
}

function select(name, label, options, value) {
  return `<label for="${name}">${html(label)}</label><select id="${name}" name="${name}">
    <option value="">${t('Để trống', 'Leave blank')}</option>
    ${options.map(([code, text]) => `<option value="${code}" ${code === value ? 'selected' : ''}>${html(text)}</option>`).join('')}
    </select>`;
}

function questionPage(q) {
  const answer = answers[position];
  const fields = q.parts && scenarioFields(q, lang);
  const options = choices(q);
  const intro = fields ? `<div class="sheet">${fields.intro.map(s => `<p>${html(s)}</p>`).join('')}</div>` : '';
  const preference = options.filter(([code]) => code !== 'X').map(([code, text]) => [code, 'ABC'.includes(code) ? code : text]);
  return `<div class="track"><span class="eyebrow orange">TrueValues · ${q.code}</span><span>${position + 1} / ${questions.length}</span></div>
    <progress aria-label="${t('Tiến độ', 'Progress')}" value="${position + 1}" max="${questions.length}"></progress>
    <h1>${html((q.statement || q.title)[lang])}</h1>${intro}
    <form autocomplete="off">
      <fieldset class="options"><legend>${fields ? t('Quyết định trong vai', 'Decision in your role') : t('Mức độ đồng ý', 'Level of agreement')}</legend>
      ${options.map(([code, label]) => `<label class="choice"><input type="radio" name="choice" required value="${code}" ${answer?.choice === code ? 'checked' : ''}><span>${html(label)}</span></label>`).join('')}
      </fieldset>
      ${fields ? `<section class="options" ${answer ? '' : 'hidden'}>
        ${select('reason', t('Lý do chính (tùy chọn)', 'Main reason (optional)'), fields.reasons.map((r, i) => [String(i + 1), r]), answer?.reason)}
        ${select('preference', fields.preference, preference, answer?.preference)}
      </section>` : ''}
      <div class="actions">
        <button type="button" class="button secondary" id="back" ${position === 0 ? 'disabled' : ''}>← ${t('Trước', 'Back')}</button>
        <button class="button" id="next" ${answer ? '' : 'disabled'}>${position === questions.length - 1 ? t('Xem lại', 'Review') : t('Tiếp', 'Next')} →</button>
      </div>
    </form>`;
}

function review() {
  const rows = questions.map((q, i) => {
    const a = answers[i];
    const fields = q.parts && scenarioFields(q, lang);
    const label = choices(q).find(([code]) => code === a.choice)[1];
    return `<article><span class="eyebrow">${q.code}</span>
      <p>${html((q.statement || q.title)[lang])}</p><strong>${html(label.split('\n')[0])}</strong>
      ${a.reason ? `<p>${t('Lý do', 'Reason')} · ${html(fields.reasons[Number(a.reason) - 1])}</p>` : ''}
      ${a.preference ? `<p>${t('Cá nhân', 'Personal preference')} · ${html(a.preference)}</p>` : ''}
      <div><button class="text-button" data-edit="${i}">${t('Xem và sửa', 'Review and edit')} ${q.code}</button></div></article>`;
  });
  return `<span class="eyebrow orange">TrueValues · 55 / 55</span>
    <h1>${t('Câu trả lời của bạn', 'Your responses')}</h1>
    <p>${t('Phiếu thử không tính điểm. Bản tải về chứa câu trả lời riêng tư của bạn.', 'This form is unscored. Your download contains your private responses.')}</p>
    <button class="button" id="download">${t('Tải câu trả lời', 'Download answers')} (JSON)</button>
    ${rows.join('')}`;
}

function render() {
  document.documentElement.lang = lang;
  languageButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  const complete = position === questions.length;
  form.innerHTML = position < 0 ? cover() : complete ? review() : questionPage(questions[position]);
  if (position >= 0) {
    form.insertAdjacentHTML('beforeend', `<div class="actions">
      ${!complete && answers.length === questions.length ? `<button id="review" class="text-button">${t('Về bản tổng hợp', 'Return to summary')}</button>` : ''}
      <button id="reset" class="text-button">${t('Xóa phiếu 50 + 5', 'Erase short form')}</button></div>`);
  }
  document.querySelector('main').focus({preventScroll: true});
  window.scrollTo(0, 0);
}

function go(index) {
  position = index;
  render();
  save();
}

form.addEventListener('change', event => {
  const fields = event.target.form.elements;
  const choice = fields.choice.value;
  if (!choice) return;
  answers[position] = {id: questions[position].id, choice,
    reason: fields.reason?.value || '', preference: fields.preference?.value || ''};
  form.querySelector('#next').disabled = false;
  const optional = form.querySelector('section.options');
  if (optional) optional.hidden = false;
  save();
});
form.addEventListener('submit', event => {
  event.preventDefault();
  if (answers[position]) go(position + 1);
});
form.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-edit')) go(Number(button.dataset.edit));
  if (button.id === 'start') go(0);
  if (button.id === 'back') go(position - 1);
  if (button.id === 'review') go(questions.length);
  if (button.id === 'reset' && confirm(t('Xóa câu trả lời của phiếu 50 + 5 trong thẻ này?', 'Erase short-form responses in this tab?'))) {
    try { sessionStorage.removeItem(key); writable = true; }
    catch { warning.hidden = false; warning.textContent = t('Không thể xóa bản lưu.', 'Could not erase the saved copy.'); return; }
    answers = [];
    position = -1;
    warning.hidden = true;
    render();
  }
  if (button.id === 'download') {
    const rows = questions.map((q, i) => {
      const a = answers[i];
      return {code: q.code, ...a, prompt: (q.statement || q.title)[lang],
        response: choices(q).find(([code]) => code === a.choice)[1],
        reasonText: a.reason ? scenarioFields(q, lang).reasons[Number(a.reason) - 1] : ''};
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify({version: key, lang, rows}, null, 2)], {type:'application/json'}));
    link.download = 'truevalues-50-5.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
});

try {
  questions = coreQuestions(await reviewedBank({archive:true}));
  restore();
  render();
  if (!writable) save();
  languageButtons.forEach(button => button.addEventListener('click', () => {
    lang = button.dataset.lang;
    history.replaceState(null, '', '?lang=' + lang);
    render();
    if (position >= 0) save();
  }));
} catch {
  form.textContent = 'Không tải được phiếu thử. Vui lòng tải lại. / Short form unavailable. Please reload.';
}
