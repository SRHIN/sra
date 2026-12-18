import config from './firebase-config.js';

const DEMO = !config.apiKey;
const FB = '10.14.1';
const PATHWAYS = { undergraduate: 'Undergraduate', masters: "Master's", professional: 'Professional / PhD', diaspora: 'Diaspora' };
const STATUSES = ['New', 'Under review', 'More info requested', 'Verified', 'Fee communicated', 'Payment received', 'Approved', 'Rejected'];
const PAYMENT = ['Not paid', 'Part paid', 'Paid'];
const sClass = (s) => 's-' + s.split(' ')[0];

/* ---------------------------------------------------------------- tiny DOM helper (never uses innerHTML with data) */
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach((c) => { if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c))); });
  return el;
}
const app = document.getElementById('app');
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2600); }
const fmtDate = (d) => d ? d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
const fmtSize = (n) => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';

/* ---------------------------------------------------------------- data layer */
async function createStore() {
  if (DEMO) return demoStore();
  const base = `https://www.gstatic.com/firebasejs/${FB}/`;
  const [{ initializeApp }, A, F] = await Promise.all([
    import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js'),
  ]);
  const fapp = initializeApp(config);
  const auth = A.getAuth(fapp), db = F.getFirestore(fapp);
  const toApp = (d) => { const x = d.data(); return { ...x, id: d.id, submittedAt: x.submittedAt?.toDate?.() || new Date(), history: x.history || [], files: x.files || [], driveFiles: x.driveFiles || [] }; };
  return {
    demo: false,
    onUser: (cb) => A.onAuthStateChanged(auth, cb),
    signIn: (e, p) => A.signInWithEmailAndPassword(auth, e, p),
    signOut: () => A.signOut(auth),
    reset: (e) => A.sendPasswordResetEmail(auth, e),
    isAdmin: async (u) => (await F.getDoc(F.doc(db, 'admins', u.uid))).exists(),
    subscribe: (cb, onErr) => F.onSnapshot(F.query(F.collection(db, 'applications'), F.orderBy('submittedAt', 'desc'), F.limit(1000)),
      (snap) => cb(snap.docs.map(toApp)), onErr),
    subscribePayments: (cb, onErr) => F.onSnapshot(F.query(F.collection(db, 'payments'), F.orderBy('submittedAt', 'desc'), F.limit(1000)),
      (snap) => cb(snap.docs.map((d) => { const x = d.data(); return { ...x, id: d.id, submittedAt: x.submittedAt?.toDate?.() || new Date(), driveFiles: x.driveFiles || [] }; })), onErr),
    update: (id, patch, entry, user) => F.updateDoc(F.doc(db, 'applications', id), {
      ...patch, updatedAt: F.serverTimestamp(), updatedBy: user.email,
      history: F.arrayUnion({ at: new Date().toISOString(), by: user.email, ...entry }),
    }),
    // Only used if files were copied into Firebase Storage (Blaze option). Loaded on demand.
    fileUrl: async (path) => { const S = await import(base + 'firebase-storage.js'); return S.getDownloadURL(S.ref(S.getStorage(fapp), path)); },
  };
}

function demoStore() {
  const d = (days) => new Date(Date.now() - days * 864e5);
  const mk = (i, pathway, name, status, extra = {}) => ({
    id: `${pathway}-demo${i}`, pathway, fullName: name, email: `demo${i}@example.com`, phone: '+234 000 000 0000',
    submittedAt: d(i), status, verified: ['Verified', 'Fee communicated', 'Payment received', 'Approved'].includes(status),
    paymentStatus: status === 'Payment received' || status === 'Approved' ? 'Paid' : 'Not paid', feeAmount: '', notes: '', history: [],
    answers: [
      { question: 'Full name', answer: name }, { question: 'Email address', answer: `demo${i}@example.com` },
      { question: 'Institution', answer: 'Demo University' }, { question: 'Why do you want to join SRA?', answer: 'Sample answer for the demo dashboard.\nSecond line of the answer.' },
      { question: 'Upload evidence of enrolment', answer: '1 file(s) uploaded' },
    ],
    files: [{ name: 'student-id-demo.pdf', path: 'demo', size: 184000, contentType: 'application/pdf' }], driveFiles: [], ...extra,
  });
  let apps = [
    mk(0, 'undergraduate', 'Demo Applicant One', 'New'), mk(1, 'masters', 'Demo Applicant Two', 'Under review'),
    mk(2, 'professional', 'Demo Applicant Three', 'Verified'), mk(3, 'diaspora', 'Demo Applicant Four', 'Fee communicated'),
    mk(4, 'undergraduate', 'Demo Applicant Five', 'Approved'), mk(6, 'masters', 'Demo Applicant Six', 'More info requested'),
  ];
  let listener = null;
  const user = { email: 'demo-admin@example.com', uid: 'demo' };
  return {
    demo: true,
    onUser: (cb) => setTimeout(() => cb(null), 0),
    signIn: async () => {},
    signOut: async () => {}, reset: async () => {}, isAdmin: async () => true,
    subscribe: (cb) => { listener = cb; cb(apps); return () => {}; },
    subscribePayments: (cb) => { cb([{ id: 'payment-demo1', fullName: 'Demo Applicant Five', email: 'demo4@example.com', pathway: 'undergraduate', amount: '20,000', currency: 'NGN',
      datePaid: '2027-01-10', method: 'Bank transfer', reference: 'DEMO-REF-001', payerName: 'Demo Applicant Five', submittedAt: d(0), driveFiles: [] }]); return () => {}; },
    update: async (id, patch, entry) => { apps = apps.map((a) => a.id === id ? { ...a, ...patch, history: [...a.history, { at: new Date().toISOString(), by: user.email, ...entry }] } : a); listener && listener(apps); },
    fileUrl: async () => { throw new Error('Demo file: nothing to open'); },
    _user: user,
  };
}

/* ---------------------------------------------------------------- views */
let store, currentUser, apps = [], payments = [], unsub, unsubPay, pendingMsg = '', filters = { q: '', pathway: '', status: '' };

function showLogin(message) {
  message = message || pendingMsg; pendingMsg = '';
  const email = h('input', { type: 'email', required: !store.demo, autocomplete: 'username', placeholder: 'admin email' });
  const pass = h('input', { type: 'password', required: !store.demo, autocomplete: 'current-password', placeholder: 'password' });
  const err = h('div', { class: 'err', hidden: !message }, message || '');
  err.hidden = !message;
  const form = h('form', { onsubmit: async (e) => {
    e.preventDefault(); err.hidden = true;
    try {
      if (store.demo) return enter(store._user);
      await store.signIn(email.value.trim(), pass.value);
    } catch (ex) { err.textContent = 'Could not sign in. Check your email and password.'; err.hidden = false; }
  } },
    h('div', null, h('label', null, 'Email'), email), h('div', null, h('label', null, 'Password'), pass), err,
    h('button', { class: 'btn', type: 'submit' }, store.demo ? 'Enter demo' : 'Sign in'),
    h('button', { class: 'link', type: 'button', onclick: async () => {
      if (!email.value) { err.textContent = 'Type your email first, then click reset.'; err.hidden = false; return; }
      try { await store.reset(email.value.trim()); toast('If that account exists, a reset email was sent.'); } catch { toast('Could not send reset email.'); }
    } }, 'Forgot password?'));
  app.replaceChildren(h('div', { class: 'login' }, h('div', { class: 'login-card' },
    h('img', { src: '/assets/logo.png', alt: 'SRHIN', onerror: "this.style.display='none'" }),
    h('h2', null, 'SRA Admin'), h('p', { style: 'color:var(--muted);font-size:.9rem' }, 'Authorised SRHIN staff only.'), form)));
}

async function enter(user) {
  if (!(await store.isAdmin(user))) {
    pendingMsg = 'This account does not have admin access. Ask the site owner to add you.';
    await store.signOut();
    return showLogin();
  }
  currentUser = user;
  renderShell();
  unsub = store.subscribe((list) => { apps = list; renderList(); },
    () => toast('Could not load applications. Check your permissions.'));
  // Payment submissions are optional: if the rules are not published yet this just stays empty.
  unsubPay = store.subscribePayments((list) => { payments = list; renderList(); }, () => {});
}
// A payment belongs to an application when the email matches AND the pathway matches
// (if the payment form's pathway could not be read, it falls back to matching on email only).
const paymentsFor = (a) => payments.filter((p) => p.email && a.email && p.email.trim().toLowerCase() === a.email.trim().toLowerCase()
  && (!p.pathway || p.pathway === a.pathway));

let listBox, statsBox;
function renderShell() {
  listBox = h('div'); statsBox = h('div');
  const q = h('input', { type: 'search', placeholder: 'Search name, email or any answer…', oninput: (e) => { filters.q = e.target.value; renderList(); } });
  const p = h('select', { onchange: (e) => { filters.pathway = e.target.value; renderList(); } }, h('option', { value: '' }, 'All pathways'),
    ...Object.entries(PATHWAYS).map(([k, v]) => h('option', { value: k }, v)));
  const s = h('select', { onchange: (e) => { filters.status = e.target.value; renderList(); } }, h('option', { value: '' }, 'All statuses'),
    ...STATUSES.map((x) => h('option', { value: x }, x)));
  app.replaceChildren(
    store.demo ? h('div', { class: 'demo' }, 'DEMO MODE: sample data only. Add your Firebase config in admin/firebase-config.js to go live.') : '',
    h('div', { class: 'top' }, h('div', { class: 'top-in' },
      h('div', { class: 'brand' }, h('img', { src: '/assets/logo.png', alt: 'SRHIN', onerror: "this.style.display='none'" }), h('b', null, 'SRA Admin')),
      h('div', { class: 'who' }, h('span', null, currentUser.email),
        h('button', { class: 'btn ghost small', onclick: async () => { unsub && unsub(); await store.signOut(); if (store.demo) showLogin(); } }, 'Sign out')))),
    h('main', null, statsBox,
      h('div', { class: 'bar' }, q, p, s, h('button', { class: 'btn ghost', onclick: exportCsv }, 'Export CSV')),
      listBox));
}

function filtered() {
  const q = filters.q.trim().toLowerCase();
  return apps.filter((a) => (!filters.pathway || a.pathway === filters.pathway) && (!filters.status || a.status === filters.status) &&
    (!q || [a.fullName, a.email, a.phone, ...a.answers.map((x) => x.answer)].join(' ').toLowerCase().includes(q)));
}

function renderList() {
  const count = (fn) => apps.filter(fn).length;
  statsBox.replaceChildren(h('div', { class: 'stats' },
    ...[['Total', apps.length], ['New', count((a) => a.status === 'New')], ['Under review', count((a) => a.status === 'Under review')],
      ['Approved', count((a) => a.status === 'Approved')], ...Object.entries(PATHWAYS).map(([k, v]) => [v, count((a) => a.pathway === k)])]
      .map(([l, n]) => h('div', { class: 'stat' }, h('b', null, n), h('span', null, l)))));
  const rows = filtered();
  if (!rows.length) { listBox.replaceChildren(h('div', { class: 'tablewrap' }, h('div', { class: 'empty' }, apps.length ? 'No applications match your filters.' : 'No applications yet. They appear here as soon as someone submits a form.'))); return; }
  listBox.replaceChildren(h('div', { class: 'tablewrap' }, h('table', null,
    h('thead', null, h('tr', null, ...['Applicant', 'Pathway', 'Submitted', 'Files', 'Status'].map((t) => h('th', null, t)))),
    h('tbody', null, ...rows.map((a) => h('tr', { tabindex: 0, onclick: () => openDrawer(a.id), onkeydown: (e) => { if (e.key === 'Enter') openDrawer(a.id); } },
      h('td', null, a.fullName || '(no name)', h('small', null, a.email)),
      h('td', null, h('span', { class: 'pill p-' + a.pathway }, PATHWAYS[a.pathway] || a.pathway)),
      h('td', null, fmtDate(a.submittedAt)),
      h('td', null, String(a.files.length + a.driveFiles.filter((d) => !a.files.some((f) => f.driveId === d.driveId)).length)),
      h('td', null, h('span', { class: 'pill ' + sClass(a.status) }, a.status),
        paymentsFor(a).length && a.paymentStatus !== 'Paid' ? h('span', { class: 'pill p-pay', title: 'A payment confirmation was submitted. Check it and mark as Paid.' }, 'Payment submitted') : null)))))));
}

function openDrawer(id) {
  const a = apps.find((x) => x.id === id); if (!a) return;
  const close = () => { scrim.remove(); drawer.remove(); };
  const status = h('select', null, ...STATUSES.map((s) => h('option', { value: s, selected: s === a.status }, s)));
  const pay = h('select', null, ...PAYMENT.map((s) => h('option', { value: s, selected: s === a.paymentStatus }, s)));
  const verified = h('input', { type: 'checkbox' }); verified.checked = !!a.verified;
  const fee = h('input', { type: 'text', value: a.feeAmount || '', placeholder: 'e.g. amount communicated privately' });
  const notes = h('textarea', { rows: 4, placeholder: 'Internal notes (never shown to the applicant)' }); notes.value = a.notes || '';
  const save = h('button', { class: 'btn', onclick: async () => {
    if (status.value === 'Approved' && a.status !== 'Approved' &&
        !confirm('Approving sends this applicant their approval email with payment instructions automatically, about 10 minutes after you save. Continue?')) return;
    if (pay.value === 'Paid' && a.paymentStatus !== 'Paid' && !confirm('Marking this applicant as Paid sends them the enrolment welcome email with their WhatsApp group link, about 10 minutes after you save. Continue?')) return;
    save.disabled = true;
    try {
      const patch = { status: status.value, paymentStatus: pay.value, verified: verified.checked, feeAmount: fee.value.trim(), notes: notes.value };
      const changes = [];
      if (patch.status !== a.status) changes.push(`status: ${a.status} → ${patch.status}`);
      if (patch.paymentStatus !== a.paymentStatus) changes.push(`payment: ${patch.paymentStatus}`);
      if (patch.verified !== !!a.verified) changes.push(patch.verified ? 'marked verified' : 'verification removed');
      if (patch.notes !== (a.notes || '')) changes.push('notes updated');
      if (patch.feeAmount !== (a.feeAmount || '')) changes.push('fee info updated');
      await store.update(a.id, patch, { status: patch.status, note: changes.join('; ') || 'saved' }, currentUser);
      toast('Saved'); close();
    } catch (e) { save.disabled = false; toast('Could not save. Check your permissions.'); }
  } }, 'Save changes');

  const openFile = async (f, btn) => {
    btn.disabled = true;
    try { window.open(await store.fileUrl(f.path), '_blank', 'noopener'); } catch (e) { toast(e.message.startsWith('Demo') ? e.message : 'Could not open the file.'); }
    btn.disabled = false;
  };
  const fileRows = [
    ...a.files.map((f) => { const b = h('button', { class: 'btn small', onclick: () => openFile(f, b) }, 'Open'); return h('div', { class: 'file' }, h('div', null, f.name, h('br'), h('small', null, `${fmtSize(f.size)} · stored copy`)), b); }),
    ...a.driveFiles.filter((d) => !a.files.some((f) => f.driveId === d.driveId)).map((d) => h('div', { class: 'file' }, h('div', null, d.name, h('br'), h('small', null, `${fmtSize(d.size)} · Google Drive`)),
      h('a', { class: 'btn ghost small', href: /^https:\/\/(drive|docs)\.google\.com\//.test(d.driveUrl) ? d.driveUrl : '#', target: '_blank', rel: 'noopener' }, 'Open file in Drive'))),
  ];
  const scrim = h('div', { class: 'scrim', onclick: close });
  const drawer = h('aside', { class: 'drawer', role: 'dialog', 'aria-label': 'Application details' },
    h('div', { class: 'd-head' }, h('div', null, h('h2', null, a.fullName || '(no name)'),
      h('span', { class: 'pill p-' + a.pathway }, PATHWAYS[a.pathway] || a.pathway), ' ', h('small', { style: 'color:var(--muted)' }, fmtDate(a.submittedAt))),
      h('button', { class: 'btn ghost small', onclick: close }, 'Close')),
    h('div', { class: 'd-body' },
      h('section', null, h('h3', null, 'Review'),
        (() => {
          const lines = [];
          const sent = a.approvalEmailSentAt?.toDate?.() || null;
          lines.push(sent ? `Approval email sent ${fmtDate(sent)} to ${a.approvalEmailSentTo || a.email}.`
            : a.approvalEmailError ? `Approval email could not be sent: ${a.approvalEmailError}`
            : a.status === 'Approved' ? 'Approved. The approval email will be sent automatically within about 10 minutes.' : '');
          const wsent = a.welcomeEmailSentAt?.toDate?.() || null;
          lines.push(wsent ? `Welcome email with WhatsApp link sent ${fmtDate(wsent)} to ${a.welcomeEmailSentTo || a.email}.`
            : a.welcomeEmailError ? `Welcome email could not be sent: ${a.welcomeEmailError}`
            : a.paymentStatus === 'Paid' && ['Approved', 'Payment received'].includes(a.status) ? 'Marked as paid. The welcome email will be sent automatically within about 10 minutes.'
            : a.paymentStatus === 'Paid' ? 'Marked as paid, but the welcome email is only sent when the status is Approved or Payment received.' : '');
          const shown = lines.filter(Boolean);
          return shown.length ? h('div', { class: 'mailstate', style: 'margin:.2rem 0 .8rem;font-size:.9rem;color:var(--teal-700)' }, ...shown.map((t) => h('p', { style: 'margin:.15rem 0' }, t))) : null;
        })(),
        h('div', { class: 'review' },
        h('div', null, h('label', null, 'Status'), status), h('div', null, h('label', null, 'Payment'), pay),
        h('label', { class: 'check full' }, verified, 'Category and eligibility verified'),
        h('div', { class: 'full' }, h('label', null, 'Fee (private note)'), fee),
        h('div', { class: 'full' }, h('label', null, 'Notes'), notes), h('div', { class: 'full' }, save))),
      h('section', null, h('h3', null, `Payment submissions (${paymentsFor(a).length})`), paymentsFor(a).length
        ? h('div', { class: 'files' }, ...paymentsFor(a).map((p) => h('div', { class: 'file', style: 'align-items:flex-start' },
            h('div', null, h('strong', null, `${p.currency || ''} ${p.amount || ''}`.trim() || 'Amount not stated'), ` · ${p.method || 'method not stated'}`, h('br'),
              h('small', null, `Paid ${p.datePaid || '—'} · Ref ${p.reference || '—'} · Paying account: ${p.payerName || '—'}`), h('br'),
              h('small', null, `Submitted ${fmtDate(p.submittedAt)}`)),
            h('div', null, ...p.driveFiles.map((d) => h('a', { class: 'btn ghost small', href: /^https:\/\/(drive|docs)\.google\.com\//.test(d.driveUrl) ? d.driveUrl : '#', target: '_blank', rel: 'noopener' }, 'Open proof'))))))
        : h('p', { style: 'color:var(--muted)' }, 'No payment confirmation submitted yet.')),
      h('section', null, h('h3', null, 'Contact'), h('div', { class: 'answers' },
        h('div', null, h('dt', null, 'Email'), h('dd', null, a.email || '—')), h('div', null, h('dt', null, 'Phone'), h('dd', null, a.phone || '—')))),
      h('section', null, h('h3', null, `Files (${fileRows.length})`), fileRows.length ? h('div', { class: 'files' }, ...fileRows) : h('p', { style: 'color:var(--muted)' }, 'No files uploaded.')),
      h('section', null, h('h3', null, 'Application answers'), h('dl', { class: 'answers' }, ...a.answers.map((x) => h('div', null, h('dt', null, x.question), h('dd', null, x.answer || '—'))))),
      h('section', null, h('h3', null, 'History'), a.history.length ? h('ul', { class: 'hist' }, ...[...a.history].reverse().map((e) => h('li', null, `${fmtDate(new Date(e.at))} · ${e.by} · ${e.note || e.status}`))) : h('p', { style: 'color:var(--muted)' }, 'No changes yet.'))));
  document.body.append(scrim, drawer);
}

/* CSV export (guards against spreadsheet formula injection) */
function csvCell(v) {
  let s = String(v == null ? '' : v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
function exportCsv() {
  const rows = filtered();
  const head = ['ID', 'Pathway', 'Name', 'Email', 'Phone', 'Submitted', 'Status', 'Verified', 'Payment', 'Fee note', 'Files', 'Notes', 'Answers'];
  const lines = [head.map(csvCell).join(',')].concat(rows.map((a) => [a.id, PATHWAYS[a.pathway], a.fullName, a.email, a.phone, a.submittedAt.toISOString(), a.status,
    a.verified ? 'Yes' : 'No', a.paymentStatus, a.feeAmount, a.files.length + a.driveFiles.length, a.notes, a.answers.map((x) => `${x.question}: ${x.answer}`).join(' | ')].map(csvCell).join(',')));
  const url = URL.createObjectURL(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  h('a', { href: url, download: `sra-applications-${new Date().toISOString().slice(0, 10)}.csv` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast(`Exported ${rows.length} application(s)`);
}

/* ---------------------------------------------------------------- start */
(async () => {
  try { store = await createStore(); } catch (e) { app.replaceChildren(h('p', { class: 'loading' }, 'Could not load the admin tools. Check your connection and Firebase config.')); return; }
  store.onUser(async (u) => { if (u) { try { await enter(u); } catch { showLogin('Could not verify access.'); } } else { unsub && unsub(); unsubPay && unsubPay(); showLogin(); } });
})();
