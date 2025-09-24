// --- Simple store in localStorage ---
const Store = {
  load(){
    const raw = localStorage.getItem('cop-app');
    return raw? JSON.parse(raw) : { user:null, groups:[], notifs:[], messages:[] };
  },
  save(data){ localStorage.setItem('cop-app', JSON.stringify(data)); },
  wipe(){ localStorage.removeItem('cop-app'); }
}

let state = Store.load();
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));

// --- Views ---
const viewAuth = $('#view-auth');
const viewDash = $('#view-dash');
const viewGroup = $('#view-group');
const modal = $('#modal');
const modalTitle = $('#modal-title');
const modalBody = $('#modal-body');

function show(id){
  [viewAuth, viewDash, viewGroup].forEach(v=>v.classList.add('hidden'));
  id.classList.remove('hidden');
}
function openModal(title, bodyHTML){
  modalTitle.textContent = title;
  modalBody.innerHTML = bodyHTML;
  modal.style.display = 'flex';
}
function closeModal(){ modal.style.display = 'none'; }
$('#modal-close').onclick = closeModal;

// --- Auth ---
$('#form-signup').addEventListener('submit', (e)=>{
  e.preventDefault();
  const fd = new FormData(e.target);
  const name = fd.get('name').trim();
  const email = fd.get('email').trim();
  const role = fd.get('role');
  const domain = email.split('@')[1]||'';
  if(!/@(moe\.gov\.sa|edu\.sa)$/i.test(email)){
    alert('Prototype notice: email is not @moe.gov.sa or @edu.sa. Continuing for demo.');
  }
  state.user = { id: crypto.randomUUID(), name, email, role };
  state.notifs.push({ id:crypto.randomUUID(), text:`Welcome ${name}! Create or find a group to begin.`, t:Date.now() });
  Store.save(state);
  hydrateDash(); show(viewDash);
});
$('#btn-resume').onclick = ()=>{
  if(state.user){ hydrateDash(); show(viewDash);} else alert('No saved session found.');
}
$('#btn-wipe').onclick = ()=>{ if(confirm('Reset demo data?')){ Store.wipe(); state=Store.load(); show(viewAuth);} }

// --- Dashboard ---
function hydrateDash(){
  $('#who-name').textContent = state.user.name;
  $('#who-role').textContent = state.user.role;
  $('#avatar').textContent = (state.user.name||'U').slice(0,1).toUpperCase();
  renderMyGroups();
  selectTab('create');
}

function selectTab(name){
  $$('.tab').forEach(tb=>{
    const is = tb.dataset.tab===name;
    tb.classList.toggle('active', is);
  });
  $('#tab-create').classList.toggle('hidden', name!=='create');
  $('#tab-find').classList.toggle('hidden', name!=='find');
}
$$('#view-dash .tab').forEach(tb=>tb.addEventListener('click',()=> selectTab(tb.dataset.tab)));

// Create group
$('#form-create-group').addEventListener('submit',(e)=>{
  e.preventDefault();
  const fd=new FormData(e.target);
  const g={
    id:crypto.randomUUID(),
    title:fd.get('title').trim(),
    desc:fd.get('desc').trim(),
    owner: state.user.id,
    ownerName: state.user.name,
    members:[state.user.id],
    contents:[],
    threads:[],
    tasks:[],
    projects:[],
    live:[],
    invites:[]
  };
  state.groups.push(g); Store.save(state);
  state.notifs.push({ id:crypto.randomUUID(), text:`Group created: ${g.title}`, t:Date.now() });
  Store.save(state);
  renderMyGroups();
  alert('Group published.');
});

// Search groups
$('#btn-search-groups').onclick = ()=>{
  const q = ($('#search-groups').value||'').toLowerCase();
  const list = $('#results-groups'); list.innerHTML='';
  state.groups.filter(g=> g.title.toLowerCase().includes(q) || (g.ownerName||'').toLowerCase().includes(q)).forEach(g=>{
    const el = docItemGroup(g, true);
    list.appendChild(el);
  });
}

function renderMyGroups(){
  const list = $('#my-groups'); list.innerHTML='';
  const mine = state.groups.filter(g=> g.members.includes(state.user.id));
  if(mine.length===0){ list.innerHTML = '<div class="notice">No groups yet. Create or search to join.</div>'; return; }
  mine.forEach(g=> list.appendChild(docItemGroup(g,false)));
}

function docItemGroup(g, showJoin){
  const el = document.createElement('div'); el.className='item';
  el.innerHTML = `
    <div class="avatar">${(g.title||'G').slice(0,1).toUpperCase()}</div>
    <div class="grow">
      <div class="inline"><strong>${g.title}</strong> <span class="pill">${g.members.length} members</span></div>
      <div class="muted small">Teacher: ${g.ownerName||'—'}</div>
    </div>
    <div class="right inline">
      ${ showJoin? `<button class="btn secondary small">Join</button>` : `<button class="btn secondary small">Open</button>`}
    </div>`;
  const btn = el.querySelector('button');
  btn.onclick = ()=>{
    if(showJoin){
      g.members.push(state.user.id); Store.save(state); renderMyGroups(); alert('Joined group.');
    } else {
      openGroup(g.id);
    }
  }
  return el;
}

// Open group
let currentGroup=null;
function openGroup(groupId){
  const g = state.groups.find(x=>x.id===groupId); if(!g) return;
  currentGroup = g;
  $('#group-title').textContent = g.title;
  $('#group-owner').textContent = g.ownerName||'—';
  $('#group-members').textContent = `${g.members.length} members`;
  $('#group-desc').textContent = g.desc || 'No description provided.';
  show(viewGroup); renderContent(); renderThreads(); renderTasks(); renderProjects(); renderLive();
}

// Invitations
$('#btn-invite').onclick = ()=>{
  openModal('Invite students', `
    <div class="small muted">Enter official emails separated by commas. Invites will appear as notifications for recipients in this prototype.</div>
    <label>Emails</label>
    <textarea id="invite-emails" class="input" placeholder="std1@edu.sa, std2@edu.sa"></textarea>
    <div style="height:8px"></div>
    <button id="send-inv" class="btn">Send invites</button>
  `);
  $('#send-inv').onclick = ()=>{
    const emails = ($('#invite-emails').value||'').split(',').map(s=>s.trim()).filter(Boolean);
    currentGroup.invites.push({ id:crypto.randomUUID(), emails, t:Date.now(), by: state.user.name });
    state.notifs.push({ id:crypto.randomUUID(), text:`Invitations sent for ${currentGroup.title} to ${emails.length} student(s).`, t:Date.now()});
    Store.save(state); closeModal(); alert('Invitations queued.');
  }
}
$('#btn-manage-members').onclick = ()=>{
  const names = currentGroup.members.map(uid=> uid===state.user.id? `${state.user.name} (you)` : 'Student').join(', ');
  openModal('Members', `<div class="muted">${names}</div>`);
}

// Content add / list
function renderContent(){
  const list = $('#content-list'); list.innerHTML='';
  if((currentGroup.contents||[]).length===0){ list.innerHTML = '<div class="notice">No content yet. Add videos, text, audio, images, or links.</div>'; return; }
  currentGroup.contents.forEach(c=> list.appendChild(docContent(c)));
}
function docContent(c){
  const el = document.createElement('div'); el.className='item';
  const dl = c.download? `<button class="btn small secondary" data-dl="${c.id}">${c.offline? '✓ Saved' : '↓ Download'}</button>`: '';
  el.innerHTML = `
    <div class="avatar">${c.type.slice(0,1).toUpperCase()}</div>
    <div class="grow">
      <div class="inline"><strong>${c.title||c.type}</strong> ${c.type!=='text'? `<a class="pill link nowrap" href="${c.payload}" target="_blank">Open</a>`:''}</div>
      <div class="small muted">${c.type==='text'? (c.payload.slice(0,120)+'…') : c.payload}</div>
      <div class="hr"></div>
      <form data-cid="${c.id}" class="flex">
        <input class="input" name="comment" placeholder="Add a comment (supports links)" />
        <button class="btn secondary small" type="submit">Comment</button>
      </form>
      <div class="list" id="comments-${c.id}"></div>
    </div>
    <div class="right inline">
      ${dl}
    </div>`;
  // comments
  const area = el.querySelector(`#comments-${c.id}`);
  (c.comments||[]).forEach(cm=> area.appendChild(docComment(cm)));
  el.querySelector('form').onsubmit = (e)=>{
    e.preventDefault();
    const fd = new FormData(e.target);
    const txt = fd.get('comment'); if(!txt) return;
    c.comments = c.comments||[];
    const cm = { id:crypto.randomUUID(), by: state.user.name, text: txt, t: Date.now() };
    c.comments.push(cm); Store.save(state);
    area.appendChild(docComment(cm)); e.target.reset();
  }
  const dlBtn = el.querySelector(`[data-dl="${c.id}"]`);
  if(dlBtn){ dlBtn.onclick = ()=>{ c.offline = true; Store.save(state); renderContent(); } }
  return el;
}
function docComment(cm){
  const el = document.createElement('div'); el.className='item';
  el.innerHTML = `<div class="avatar">${cm.by.slice(0,1).toUpperCase()}</div>
    <div class="grow"><strong>${cm.by}</strong><div class="small muted">${cm.text}</div></div>`;
  return el;
}

$('#form-add-content').addEventListener('submit',(e)=>{
  e.preventDefault();
  const fd = new FormData(e.target);
  const c = {
    id:crypto.randomUUID(),
    type: fd.get('ctype'),
    title: fd.get('title'),
    payload: fd.get('payload'),
    download: $('#chk-downloadable').checked,
    offline:false,
    comments:[]
  };
  currentGroup.contents.push(c); Store.save(state); e.target.reset(); renderContent();
});

// Discussions
function renderThreads(){
  const list = $('#threads'); list.innerHTML='';
  if((currentGroup.threads||[]).length===0){ list.innerHTML='<div class="notice">No discussions yet.</div>'; return; }
  currentGroup.threads.forEach(t=> list.appendChild(docThread(t)));
}
function docThread(t){
  const el = document.createElement('div'); el.className='item';
  el.innerHTML = `
    <div class="avatar">${t.by.slice(0,1).toUpperCase()}</div>
    <div class="grow">
      <strong>${t.topic}</strong>
      ${t.link? `<div><a class="link" href="${t.link}" target="_blank">Attachment</a></div>`:''}
      <div class="hr"></div>
      <form data-tid="${t.id}" class="flex">
        <input class="input" name="reply" placeholder="Reply…" />
        <button class="btn secondary small" type="submit">Send</button>
      </form>
      <div class="list" id="replies-${t.id}"></div>
    </div>`;
  const area = el.querySelector(`#replies-${t.id}`);
  (t.replies||[]).forEach(r=> area.appendChild(docReply(r)));
  el.querySelector('form').onsubmit = (e)=>{
    e.preventDefault();
    const fd = new FormData(e.target); const txt = fd.get('reply'); if(!txt) return;
    t.replies = t.replies||[]; const r = { id:crypto.randomUUID(), by: state.user.name, text: txt, t:Date.now() };
    t.replies.push(r); Store.save(state); area.appendChild(docReply(r)); e.target.reset();
  }
  return el;
}
function docReply(r){
  const el = document.createElement('div'); el.className='item';
  el.innerHTML = `<div class="avatar">${r.by.slice(0,1).toUpperCase()}</div>
    <div class="grow"><div class="small"><strong>${r.by}</strong></div><div class="small muted">${r.text}</div></div>`;
  return el;
}
$('#form-new-thread').addEventListener('submit',(e)=>{
  e.preventDefault(); const fd=new FormData(e.target);
  const t={ id:crypto.randomUUID(), topic:fd.get('topic'), link:fd.get('link'), by:state.user.name, replies:[] };
  currentGroup.threads.push(t); Store.save(state); e.target.reset(); renderThreads();
});

// Tasks (with graded challenges)
function renderTasks(){
  const list = $('#tasks'); list.innerHTML='';
  if((currentGroup.tasks||[]).length===0){ list.innerHTML='<div class="notice">No tasks yet.</div>'; return; }
  currentGroup.tasks.forEach(t=> list.appendChild(docTask(t)));
}
function docTask(t){
  const el = document.createElement('div'); el.className='item';
  const due = t.due? new Date(t.due).toLocaleString() : '—';
  el.innerHTML = `
    <div class="avatar">T</div>
    <div class="grow">
      <div class="inline"><strong>${t.title}</strong> <span class="pill">${t.by}</span> <span class="pill">Level: ${t.level}</span></div>
      <div class="small muted">Due: ${due} · ${t.link||''}</div>
      <div class="hr"></div>
      <form data-tid="${t.id}" class="flex">
        <input class="input" name="submission" placeholder="Submit link or short answer" />
        <button class="btn secondary small" type="submit">Submit</button>
      </form>
      <div id="subs-${t.id}" class="list"></div>
    </div>`;
  const area = el.querySelector('#subs-'+t.id);
  (t.subs||[]).forEach(s=> area.appendChild(docSub(s, t)));
  el.querySelector('form').onsubmit = (e)=>{
    e.preventDefault(); const fd=new FormData(e.target);
    const sub = { id:crypto.randomUUID(), by:state.user.name, link:fd.get('submission'), grade:null, feedback:null, video:null };
    t.subs = t.subs||[]; t.subs.push(sub); Store.save(state); area.appendChild(docSub(sub,t)); e.target.reset();
  }
  return el;
}
function docSub(s, task){
  const el = document.createElement('div'); el.className='item';
  el.innerHTML = `<div class="avatar">${s.by.slice(0,1).toUpperCase()}</div>
    <div class="grow">
      <div class="inline"><strong>${s.by}</strong> ${s.link? `<a class="pill link" href="${s.link}" target="_blank">Open</a>`:''}</div>
      <div class="small muted">${s.grade? `Grade: ${s.grade}`:'Ungraded' } ${ s.video? ` · Video: <a class='link' target='_blank' href='${s.video}'>link</a>`:''}</div>
    </div>
    ${ state.user.role==='Teacher' ? `<div class="right">
      <button class="btn secondary small" data-grade>Grade</button>
    </div>`:''}`;
  const gbtn = el.querySelector('[data-grade]');
  if(gbtn){ gbtn.onclick = ()=>{
    openModal('Evaluate submission', `
      <label>Score / grade</label>
      <input id="grade-val" class="input" placeholder="e.g., 18/20 or A" />
      <label>Feedback (text)</label>
      <textarea id="grade-fb" class="input" placeholder="Short feedback"></textarea>
      <label>Optional: video feedback URL</label>
      <input id="grade-v" class="input" placeholder="Upload elsewhere and paste link" />
      <div style="height:8px"></div>
      <button id="grade-save" class="btn">Save</button>
    `);
    $('#grade-save').onclick = ()=>{
      s.grade = $('#grade-val').value||null; s.feedback=$('#grade-fb').value||null; s.video=$('#grade-v').value||null;
      Store.save(state); closeModal(); renderTasks();
    }
  }}
  return el;
}
$('#form-new-task').addEventListener('submit',(e)=>{
  e.preventDefault(); const fd=new FormData(e.target);
  const t={ id:crypto.randomUUID(), title:fd.get('title'), by:fd.get('by'), due:fd.get('due'), link:fd.get('link'), level:fd.get('level'), subs:[] };
  currentGroup.tasks.push(t); Store.save(state); e.target.reset(); renderTasks();
});

// Projects
function renderProjects(){
  const list = $('#projects'); list.innerHTML='';
  if((currentGroup.projects||[]).length===0){ list.innerHTML='<div class="notice">No projects yet.</div>'; return; }
  currentGroup.projects.forEach(p=> list.appendChild(docProject(p)));
}
function docProject(p){
  const el = document.createElement('div'); el.className='item';
  el.innerHTML = `<div class="avatar">P</div>
    <div class="grow">
      <strong>${p.title}</strong>
      <div class="small muted">${p.summary}</div>
      <div class="hr"></div>
      <form data-pid="${p.id}" class="flex">
        <input class="input" name="task" placeholder="Add project task (scaffold: Easy→Hard)" />
        <select name="level" class="input" style="width:auto"><option>Easy</option><option>Medium</option><option>Hard</option></select>
        <button class="btn secondary small" type="submit">Add</button>
      </form>
      <div id="plist-${p.id}" class="list"></div>
    </div>`;
  const area = el.querySelector('#plist-'+p.id);
  (p.items||[]).forEach(it=> area.appendChild(docPItem(it)));
  el.querySelector('form').onsubmit = (e)=>{
    e.preventDefault(); const fd=new FormData(e.target);
    const it = { id:crypto.randomUUID(), text:fd.get('task'), level:fd.get('level'), done:false };
    p.items = p.items||[]; p.items.push(it); Store.save(state); area.appendChild(docPItem(it)); e.target.reset();
  }
  return el;
}
function docPItem(it){
  const el = document.createElement('div'); el.className='item';
  el.innerHTML = `<div class="avatar">${it.level.slice(0,1)}</div>
    <div class="grow"><div class="inline"><span class="pill">${it.level}</span> ${it.text}</div></div>
    <div class="right"><button class="btn secondary small">${it.done? '✓ Done' : 'Mark done'}</button></div>`;
  el.querySelector('button').onclick = ()=>{ it.done = !it.done; Store.save(state); renderProjects(); }
  return el;
}
$('#form-new-project').addEventListener('submit',(e)=>{
  e.preventDefault(); const fd=new FormData(e.target);
  const p={ id:crypto.randomUUID(), title:fd.get('title'), summary:fd.get('summary'), items:[] };
  currentGroup.projects.push(p); Store.save(state); e.target.reset(); renderProjects();
});

// Live sessions
function renderLive(){
  const list = $('#live'); list.innerHTML='';
  if((currentGroup.live||[]).length===0){ list.innerHTML='<div class="notice">No live sessions yet.</div>'; return; }
  currentGroup.live.forEach(L=> list.appendChild(docLive(L)));
}
function docLive(L){
  const el = document.createElement('div'); el.className='item';
  el.innerHTML = `<div class="avatar">🎥</div>
    <div class="grow">
      <strong>${L.title}</strong>
      <div class="small muted">${new Date(L.dt).toLocaleString()} · Guest: ${L.guest||'—'}</div>
      ${L.link? `<a class="pill link" target="_blank" href="${L.link}">Join</a>`:''}
    </div>`;
  return el;
}
$('#form-new-live').addEventListener('submit',(e)=>{
  e.preventDefault(); const fd=new FormData(e.target);
  const L={ id:crypto.randomUUID(), title:fd.get('title'), dt:fd.get('dt'), guest:fd.get('guest'), link:fd.get('link') };
  currentGroup.live.push(L); Store.save(state); e.target.reset(); renderLive();
});

// Activity tab switching
function selectActTab(name){
  $$('#view-group .tab').forEach(tb=>{
    const is = tb.dataset.acttab===name; tb.classList.toggle('active',is);
  });
  $('#act-discuss').classList.toggle('hidden', name!=='discuss');
  $('#act-tasks').classList.toggle('hidden', name!=='tasks');
  $('#act-projects').classList.toggle('hidden', name!=='projects');
  $('#act-live').classList.toggle('hidden', name!=='live');
}
$$('#view-group .tab').forEach(tb=> tb.addEventListener('click',()=> selectActTab(tb.dataset.acttab)));

// Notifications & messages
$('#btn-notifs').onclick = ()=>{
  const items = state.notifs.slice(-10).reverse().map(n=> `<div class='item'><div class='avatar'>!</div><div class='grow small'>${n.text}</div></div>`).join('');
  openModal('Notifications', items || '<div class="notice">No notifications</div>');
}
$('#btn-messages').onclick = ()=>{
  openModal('Messages', `
    <div class='notice small'>Prototype only. Use discussions or comments for communication inside groups. Private messages may be added later.</div>
    <div class='hr'></div>
    ${(state.messages||[]).map(m=>`<div class='item'><div class='avatar'>${m.from.slice(0,1)}</div><div class='grow'><strong>${m.from}</strong><div class='small muted'>${m.text}</div></div></div>`).join('')}
  `);
}

// Leave group → Feedback
$('#btn-leave').onclick = ()=>{
  openModal('Send Feedback', `
    <div class='small muted'>Help improve this educational environment. Your feedback goes to the support team.</div>
    <label>Why are you leaving?</label>
    <textarea id='fb-text' class='input' placeholder='Share your suggestions or issues'></textarea>
    <div style='height:8px'></div>
    <button id='fb-send' class='btn danger'>Send & Leave</button>
  `);
  $('#fb-send').onclick = ()=>{
    const text = $('#fb-text').value||'(no details)';
    state.notifs.push({ id:crypto.randomUUID(), text:`Feedback received: ${text.slice(0,60)}…`, t:Date.now() });
    // remove membership from group
    currentGroup.members = currentGroup.members.filter(id=> id!==state.user.id);
    Store.save(state); closeModal(); show(viewDash); renderMyGroups();
  }
}

// Back
$('#btn-back').onclick = ()=>{ show(viewDash); renderMyGroups(); }

// Seed demo if empty
if(!state.user && state.groups.length===0){
  // Keep clean; user will create membership.
}
