// Shared bits for the lesson pages: maths rendering and exercise check-offs.
(function () {
  function renderMath() {
    if (window.renderMathInElement) {
      renderMathInElement(document.body, {
        delimiters: [{ left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }],
        throwOnError: false,
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderMath); else renderMath();

  const KEY = 'lee-lessons-done';
  let done = {};
  try { done = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { done = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) {} };
  document.querySelectorAll('.ex[data-id]').forEach((box) => {
    const id = box.dataset.id, cb = box.querySelector('h3 input[type=checkbox]');
    if (!cb) return;
    cb.checked = !!done[id]; box.classList.toggle('done', cb.checked);
    cb.addEventListener('change', () => { done[id] = cb.checked; if (!cb.checked) delete done[id]; box.classList.toggle('done', cb.checked); save(); });
  });
  document.querySelectorAll('[data-progress]').forEach((el) => {
    const pre = el.dataset.progress, total = +el.dataset.total || 0;
    const n = Object.keys(done).filter((k) => k.startsWith(pre + '-')).length;
    if (total) el.textContent = n ? `${n} of ${total} exercises done` : '';
  });
})();
