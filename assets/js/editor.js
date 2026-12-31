// Authoring runs only on disk. Keep user input as text, including during export.
(() => {
  if (location.protocol !== 'file:') return;

  const byId = id => document.getElementById(id);
  const editor = document.querySelector('dialog');
  const form = byId('writing');
  const drafts = byId('drafts');
  const fields = ['intro', 'bio', 'interestCopy'];

  // Capture the untouched page before routing, canvas sizing or form interaction.
  // The theme check in the head may already have run.
  const source = document.documentElement.cloneNode(true);
  source.removeAttribute('data-dark');

  function element(tag, text = '') {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  }

  function addNote(stamp, body) {
    const draft = element('div');
    draft.className = 'draft';
    const line = element('div');
    line.className = 'between';
    const time = element('input');
    time.type = 'month';
    time.value = stamp;
    time.required = true;
    time.setAttribute('aria-label', 'Month and year');
    time.placeholder = 'YYYY-MM';
    time.pattern = '[0-9]{4}-(0[1-9]|1[012])';
    const remove = element('button', 'Remove');
    remove.type = 'button';
    remove.onclick = () => draft.remove();
    const text = element('textarea');
    text.setAttribute('aria-label', 'Update');
    text.placeholder = 'What’s new?';
    text.rows = 3;
    text.required = true;
    text.value = body;
    line.append(time, remove);
    draft.append(line, text);
    drafts.prepend(draft);
    return text;
  }

  byId('edit').hidden = false;
  byId('edit').onclick = () => {
    for (const field of fields) form.elements.namedItem(field).value = byId(field).textContent;
    drafts.replaceChildren();
    for (const note of Array.from(byId('notes').children).reverse()) {
      addNote(note.querySelector('time').dateTime, note.querySelector('p').textContent);
    }
    byId('msg').textContent = '';
    editor.showModal();
    editor.scrollTop = 0;
  };
  byId('cancel').onclick = () => editor.close();
  byId('add').onclick = () => {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    addNote(now.getFullYear() + '-' + month, '').focus();
  };

  function download() {
    // Only the writing belongs in the export, regardless of the current view.
    for (const id of [...fields, 'notes']) {
      source.querySelector('#' + id).replaceWith(byId(id).cloneNode(true));
    }
    for (const id of ['updates', 'interests']) {
      source.querySelector('#' + id).hidden = byId(id).hidden;
    }
    const html = source.outerHTML.replace(/\s*<\/body><\/html>$/, '\n  </body>\n</html>\n');
    const link = element('a');
    const file = new Blob(['<!doctype html>\n', html], { type: 'text/html;charset=utf-8' });
    link.href = URL.createObjectURL(file);
    link.download = 'index.html';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }

  function renderNews(news) {
    const notes = byId('notes');
    notes.replaceChildren();
    byId('updates').hidden = !news.length;
    news.sort(([a], [b]) => b.localeCompare(a));
    for (const [stamp, text] of news) {
      const note = element('div');
      note.className = 'news';
      const date = new Date(stamp + '-01T12:00:00');
      const time = element('time', date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }));
      time.dateTime = stamp;
      // Keep each entry readable when the edited HTML goes back into Git.
      note.append('\n              ', time, '\n              ', element('p', text), '\n            ');
      notes.append('\n            ', note);
    }
    notes.append('\n          ');
  }

  form.onsubmit = event => {
    event.preventDefault();
    const changes = Object.fromEntries(fields.map(k => [k, form.elements.namedItem(k).value.trim()]));
    const news = Array.from(drafts.children, draft => [
      draft.querySelector('input').value, draft.querySelector('textarea').value.trim()
    ]);
    const invalid = news.some(([stamp, text]) => !text || !/^\d{4}-(0[1-9]|1[012])$/.test(stamp));
    if (!changes.intro || !changes.bio || invalid) {
      byId('msg').textContent = 'Fill in the introduction, About, and each dated update. Remove unused updates.';
      return;
    }
    const showAbout = ['bio', 'interestCopy'].some(key => byId(key).textContent !== changes[key]);
    for (const field of fields) byId(field).textContent = changes[field];
    byId('interests').hidden = !changes.interestCopy;
    renderNews(news);
    if (event.submitter === byId('save')) download();
    editor.close();
    const hash = showAbout ? '#about' : '#home';
    if (location.hash === hash) window.dispatchEvent(new Event('preview-writing'));
    else location.hash = hash;
  };
})();
