/* ============================================================
   Talk — rede social simples (100% front-end, persistência em
   localStorage). Roteamento por hash:
     #/home            linha do tempo (abas: tl, mentions, retalks, favs, all)
     #/u/<handle>      perfil (abas: talks, following, followers, favs)
     #/tag/<tag>       hashtag
     #/search/<q>      busca
   ============================================================ */
(() => {
  'use strict';

  const KEY = 'talk.v1';
  const MAX = 140;
  const $ = (s, el = document) => el.querySelector(s);

  // ---------- Utilidades ----------
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const PALETTE = ['#e0733a', '#2fa36b', '#3c7fd1', '#9b59b6', '#d14b6a', '#c99a1e', '#16a2a2', '#6b7d8f', '#7a5cc7', '#d0602c'];
  const colorFor = (h) => PALETTE[[...h].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length];
  const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('');

  function timeAgo(ts) {
    const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (s < 10) return 'agora mesmo';
    if (s < 60) return `${s} segundos atrás`;
    const m = Math.floor(s / 60);
    if (m < 60) return m === 1 ? '1 minuto atrás' : `${m} minutos atrás`;
    const h = Math.floor(m / 60);
    if (h < 24) return h === 1 ? 'cerca de 1 hora atrás' : `cerca de ${h} horas atrás`;
    const d = Math.floor(h / 24);
    if (d < 7) return d === 1 ? 'ontem' : `${d} dias atrás`;
    return new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  // Escapa o texto e depois transforma URLs, @menções e #hashtags em links
  function linkify(text) {
    return esc(text).replace(
      /(https?:\/\/[^\s<]+)|(^|[^\w])@(\w{1,15})|(^|[^\w&])#([\wÀ-ÿ]+)/g,
      (m, url, p1, user, p2, tag) => {
        if (url) {
          const shown = url.replace(/^https?:\/\//, '');
          return `<a href="${url}" target="_blank" rel="noopener noreferrer">${shown.length > 32 ? shown.slice(0, 32) + '…' : shown}</a>`;
        }
        if (user) return `${p1}@<a href="#/u/${user.toLowerCase()}">${user}</a>`;
        return `${p2}<a href="#/tag/${encodeURIComponent(tag.toLowerCase())}">#${tag}</a>`;
      }
    );
  }

  let toastTimer;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  // ---------- Dados de exemplo ----------
  function seed() {
    const now = Date.now();
    const min = 60e3, hr = 36e5;
    const users = {};
    const add = (handle, name, bio, location, following) =>
      (users[handle] = { handle, name, bio, location, following, color: colorFor(handle), createdAt: now - 400 * 864e5 });

    add('marinacosta', 'Marina Costa', 'Designer de interfaces. Café, tipografia e bicicleta.', 'Rio de Janeiro', ['rafaeltech', 'cafedocanto', 'trilhasrj', 'leopires']);
    add('rafaeltech', 'Rafael Souza', 'Dev front-end. Escrevo sobre JavaScript e web aberta.', 'Niterói', ['marinacosta', 'leopires', 'noticiasja']);
    add('cafedocanto', 'Café do Canto', 'Torrefação artesanal desde 2011. ☕', 'Botafogo, RJ', ['marinacosta']);
    add('trilhasrj', 'Trilhas RJ', 'Roteiros, dicas e segurança em trilhas no estado do Rio.', 'Rio de Janeiro', ['marinacosta', 'anabeatriz']);
    add('leopires', 'Leo Pires', 'Músico. Toco cavaquinho em roda de samba às sextas.', 'Lapa, RJ', ['marinacosta', 'rafaeltech', 'anabeatriz']);
    add('anabeatriz', 'Ana Beatriz', 'Engenheira, corredora e leitora compulsiva.', 'São Paulo', ['trilhasrj', 'noticiasja', 'leopires']);
    add('noticiasja', 'Notícias Já', 'O que está acontecendo, agora.', 'Brasil', []);

    const T = (author, text, ago, extra = {}) => ({ id: uid(), author, text, ts: now - ago, likes: [], replyTo: null, retalkOf: null, ...extra });
    const talks = [
      T('noticiasja', 'Previsão: céu limpo no Rio durante todo o fim de semana. Boa hora para uma #trilha.', 9 * hr),
      T('trilhasrj', 'Pedra Bonita ao nascer do sol: saída às 5h, 40 min de subida leve. Leve água e lanterna! #trilha', 8 * hr),
      T('cafedocanto', 'Lote novo chegando: Mantiqueira, torra média, notas de chocolate e caramelo. ☕ #café', 7 * hr),
      T('rafaeltech', 'Lembrete do dia: valide entrada no cliente E no servidor. Sempre. #javascript', 6 * hr),
      T('leopires', 'Roda de samba hoje na Lapa a partir das 20h. Quem vem? 🎶 #samba', 5 * hr),
      T('anabeatriz', '10 km no Aterro hoje cedo. O vento contra na volta não perdoa. #corrida', 4 * hr),
      T('marinacosta', 'Testando o talk pela primeira vez. Gostei da simplicidade! @rafaeltech viu isso?', 3 * hr),
      T('rafaeltech', 'Tudo em HTML, CSS e JS puro, sem framework. Às vezes menos é mais. #javascript', 2.5 * hr),
      T('cafedocanto', 'Dica: moa o café na hora de passar. A diferença no aroma é enorme. #café', 2 * hr),
      T('noticiasja', 'Maracanã com ingressos esgotados para o clássico de domingo. #futebol', 90 * min),
      T('trilhasrj', 'Segurança primeiro: avise alguém do seu roteiro antes de sair. https://exemplo.com/seguranca-trilhas', 60 * min),
      T('leopires', 'Aprender cavaquinho: comece pelos acordes de Ré maior e Sol maior. O resto vem com a roda. #samba', 40 * min),
      T('anabeatriz', 'Alguém recomenda um livro bom para as férias? Aceito sugestões. 📚', 20 * min),
    ];
    // respostas, curtidas e retalks iniciais
    const byText = (s) => talks.find((t) => t.text.includes(s));
    const q = byText('Testando o talk');
    talks.push(T('rafaeltech', '@marinacosta vi sim! Rápido e direto ao ponto. 👏', 2.8 * hr, { replyTo: { id: q.id, handle: 'marinacosta' } }));
    const livro = byText('livro bom');
    talks.push(T('leopires', '@anabeatriz "Torto Arado". Não tem erro.', 10 * min, { replyTo: { id: livro.id, handle: 'anabeatriz' } }));
    talks.push(T('marinacosta', '', 50 * min, { retalkOf: byText('avise alguém').id }));
    talks.push(T('anabeatriz', '', 70 * min, { retalkOf: byText('Pedra Bonita').id }));
    byText('Pedra Bonita').likes.push('marinacosta', 'anabeatriz', 'leopires');
    byText('moa o café').likes.push('marinacosta');
    byText('menos é mais').likes.push('marinacosta', 'leopires');
    byText('Roda de samba').likes.push('anabeatriz');

    return { users, talks, session: null, seenAt: now };
  }

  // Frases que os perfis de exemplo "publicam" sozinhos, para dar vida à timeline
  const CHATTER = {
    noticiasja: ['Trânsito lento na Linha Vermelha sentido Centro.', 'Calor de 38 °C previsto para amanhã no Rio. Hidrate-se!', 'Começa hoje a feira de livros no Centro. #livros'],
    cafedocanto: ['Espresso duplo saindo agora. Quem passa aqui hoje? ☕ #café', 'Coado na V60: 15 g de café para 250 ml de água a 92 °C. #café'],
    trilhasrj: ['Vista incrível hoje no Morro da Urca. 🌄 #trilha', 'Pico da Tijuca: comece cedo, a fila no topo cresce rápido. #trilha'],
    leopires: ['Afinando o cavaquinho em Ré-Sol-Si-Ré. #samba', 'Partido-alto bom é aquele que todo mundo canta junto. #samba'],
    rafaeltech: ['CSS Grid resolveu em 5 linhas o layout que eu brigava há uma hora. #css', 'localStorage é ótimo para protótipos. Para produção, backend. #javascript'],
    anabeatriz: ['Terminei "Torto Arado". Que livro! Obrigada @leopires. #livros', 'Treino de tiro hoje: 8 × 400 m. Pernas em greve. #corrida'],
    marinacosta: ['Paleta nova para o projeto: azul céu e grafite. Gostaram? #design', 'Nada como um bom café para destravar o criativo. @cafedocanto'],
  };

  // ---------- Estado ----------
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = null; }
  if (!db || !db.users || !db.talks) db = seed();
  const save = () => localStorage.setItem(KEY, JSON.stringify(db));

  const me = () => db.users[db.session] || null;
  const user = (h) => db.users[(h || '').toLowerCase()];
  const talkById = (id) => db.talks.find((t) => t.id === id);
  const followers = (h) => Object.values(db.users).filter((u) => u.following.includes(h));
  const ownTalks = (h) => db.talks.filter((t) => t.author === h);
  const sorted = (arr) => [...arr].sort((a, b) => b.ts - a.ts);
  const retalksOf = (id) => db.talks.filter((t) => t.retalkOf === id);

  let route = { view: 'home', arg: '', tab: 'tl' };
  let replyTo = null; // { id, handle }

  // ---------- Renderização de componentes ----------
  const avatar = (u, size = '') =>
    `<a class="avatar ${size}" href="#/u/${u.handle}" style="background:${u.color}" title="${esc(u.name)} (@${u.handle})">${esc(initials(u.name))}</a>`;

  function talkItem(t, fresh) {
    // Retalk: exibe o original com o rodapé "retalk por"
    let rtBy = null;
    if (t.retalkOf) {
      rtBy = t.author;
      t = talkById(t.retalkOf);
      if (!t) return '';
    }
    const u = user(t.author);
    if (!u) return '';
    const m = me();
    const liked = m && t.likes.includes(m.handle);
    const rted = m && retalksOf(t.id).some((r) => r.author === m.handle);
    const rtCount = retalksOf(t.id).length;
    const reply = t.replyTo ? ` <a href="#/u/${t.replyTo.handle}">em resposta a ${esc(t.replyTo.handle)}</a>` : '';
    const nReplies = db.talks.filter((x) => x.replyTo && x.replyTo.id === t.id).length;
    const mine = m && t.author === m.handle;
    return `
      <li class="talk${fresh ? ' fresh' : ''}" data-id="${t.id}">
        ${avatar(u)}
        <div class="talk-body">
          <div class="talk-head">
            <a class="handle" href="#/u/${u.handle}">${u.handle}</a> <span class="name">${esc(u.name)}</span>
            ${rtBy ? `<span class="rt">↻ retalk por <a href="#/u/${rtBy}">${rtBy}</a></span>` : ''}
          </div>
          <div class="talk-text">${linkify(t.text)}</div>
          <div class="talk-meta">
            ${timeAgo(t.ts)} via web${reply}
            ${t.likes.length ? `<span class="liked-by">★ ${t.likes.length}</span>` : ''}
            ${rtCount ? `<span class="liked-by">↻ ${rtCount}</span>` : ''}
            ${nReplies ? `<span class="liked-by">💬 ${nReplies}</span>` : ''}
          </div>
        </div>
        ${m ? `<div class="actions">
          <button data-act="reply">↩ Responder</button>
          ${!mine ? `<button data-act="retalk" class="${rted ? 'on rt-on' : ''}">↻ ${rted ? 'Retalkado' : 'Retalk'}</button>` : ''}
          <button data-act="like" class="${liked ? 'on' : ''}">${liked ? '★ Favorito' : '☆ Favoritar'}</button>
          ${mine ? '<button data-act="delete" class="del">✕ Apagar</button>' : ''}
        </div>` : ''}
      </li>`;
  }

  const stream = (list, emptyMsg, freshIds = new Set()) =>
    list.length
      ? `<ul class="stream">${list.map((t) => talkItem(t, freshIds.has(t.id))).join('')}</ul>`
      : `<div class="empty">${emptyMsg}</div>`;

  function composer(placeholder = 'O que está rolando?') {
    return `
      <form class="composer" id="composer">
        <div class="composer-head"><h2>${placeholder}</h2><span class="counter" id="counter">${MAX}</span></div>
        <textarea id="talk-input" maxlength="280" aria-label="${placeholder}"></textarea>
        <div class="composer-foot">
          <span id="reply-info">${lastTalkLine()}</span>
          <button class="btn primary" id="talk-btn" type="submit" disabled>Falar</button>
        </div>
      </form>`;
  }

  function lastTalkLine() {
    const m = me();
    const last = sorted(ownTalks(m.handle).filter((t) => !t.retalkOf))[0];
    return last ? `<b>Último:</b> ${esc(last.text.slice(0, 50))}${last.text.length > 50 ? '…' : ''} <span>${timeAgo(last.ts)}</span>` : 'Diga olá para o mundo!';
  }

  // ---------- Views ----------
  function homeTalks(tab) {
    const m = me();
    const circle = new Set([m.handle, ...m.following]);
    const visible = db.talks.filter((t) => t.ts <= db.seenAt || t.author === m.handle);
    switch (tab) {
      case 'mentions': return sorted(visible.filter((t) => !t.retalkOf && new RegExp(`@${m.handle}\\b`, 'i').test(t.text)));
      case 'retalks': return sorted(db.talks.filter((t) => t.retalkOf && (t.author === m.handle || talkById(t.retalkOf)?.author === m.handle)));
      case 'favs': return sorted(db.talks.filter((t) => t.likes.includes(m.handle)));
      case 'all': return sorted(visible);
      default: return sorted(visible.filter((t) => circle.has(t.author)));
    }
  }

  function pendingCount() {
    const m = me();
    const circle = new Set(m.following);
    return db.talks.filter((t) => t.ts > db.seenAt && t.author !== m.handle && (route.tab === 'all' || circle.has(t.author))).length;
  }

  let freshIds = new Set();

  function viewHome() {
    const tab = route.tab || 'tl';
    const tabs = [['tl', 'Linha do tempo'], ['mentions', '@Menções'], ['retalks', 'Retalks'], ['favs', 'Favoritos'], ['all', 'Todos']];
    const pend = pendingCount();
    const empty = {
      tl: 'Sua linha do tempo está vazia. Siga alguém em <b>Quem seguir</b> →',
      mentions: 'Ninguém mencionou você ainda.',
      retalks: 'Nenhum retalk por aqui.',
      favs: 'Você ainda não favoritou nada. Use ☆ Favoritar nos talks.',
      all: 'Nada por aqui.',
    }[tab];
    return `
      ${composer()}
      <nav class="tabs">${tabs.map(([k, l]) => `<a href="#/home/${k}" class="${k === tab ? 'active' : ''}">${l}</a>`).join('')}</nav>
      ${pend && (tab === 'tl' || tab === 'all') ? `<div class="newbar" id="newbar">${pend} ${pend === 1 ? 'novo talk' : 'novos talks'}</div>` : ''}
      ${stream(homeTalks(tab), empty, freshIds)}`;
  }

  function viewProfile(handle) {
    const u = user(handle);
    if (!u) return `<div class="page-head"><h2>Usuário não encontrado</h2><p>@${esc(handle)} não existe no talk.</p></div>`;
    const m = me();
    const tab = route.tab || 'talks';
    const isMe = m.handle === u.handle;
    const isFollowing = m.following.includes(u.handle);
    const fw = followers(u.handle);
    const followsMe = u.following.includes(m.handle);
    let body;
    if (tab === 'following' || tab === 'followers') {
      const list = tab === 'following' ? u.following.map(user).filter(Boolean) : fw;
      body = list.length
        ? list.map((x) => `<div class="user-row">${avatar(x, 'sm')}<div class="u"><a href="#/u/${x.handle}"><b>${x.handle}</b></a> ${esc(x.name)}<br><small>${esc(x.bio || '')}</small></div>${followBtn(x)}</div>`).join('')
        : '<div class="empty">Ninguém por aqui ainda.</div>';
    } else if (tab === 'favs') {
      body = stream(sorted(db.talks.filter((t) => t.likes.includes(u.handle))), 'Sem favoritos.');
    } else {
      body = stream(sorted(ownTalks(u.handle)), isMe ? 'Você ainda não falou nada.' : `@${u.handle} ainda não falou nada.`);
    }
    return `
      ${isMe ? composer() : ''}
      <div class="profile">
        ${avatar(u, 'lg')}
        <div class="info">
          <h2>${esc(u.name)}</h2>
          <div class="handle">@${u.handle}${followsMe && !isMe ? ' · <small>segue você</small>' : ''}</div>
          ${u.bio ? `<div class="bio">${linkify(u.bio)}</div>` : ''}
          ${u.location ? `<div class="loc">📍 ${esc(u.location)}</div>` : ''}
          ${isMe ? '<p style="margin-top:8px"><button class="btn" id="edit-profile">Editar perfil</button></p>' : ''}
        </div>
        ${!isMe ? `<div>${followBtn(u, true)}</div>` : ''}
      </div>
      <div class="profile-stats">
        <a href="#/u/${u.handle}/talks"><b>${ownTalks(u.handle).length}</b>talks</a>
        <a href="#/u/${u.handle}/following"><b>${u.following.length}</b>seguindo</a>
        <a href="#/u/${u.handle}/followers"><b>${fw.length}</b>seguidores</a>
        <a href="#/u/${u.handle}/favs"><b>${db.talks.filter((t) => t.likes.includes(u.handle)).length}</b>favoritos</a>
      </div>
      ${body}`;
  }

  function followBtn(u, big) {
    const m = me();
    if (u.handle === m.handle) return '';
    const f = m.following.includes(u.handle);
    return `<button class="btn ${f ? 'following' : 'primary'}" data-follow="${u.handle}" ${big ? '' : 'style="padding:3px 10px;font-size:12px"'}
      onmouseenter="if(this.classList.contains('following'))this.textContent='Deixar de seguir'"
      onmouseleave="if(this.classList.contains('following'))this.textContent='✓ Seguindo'">${f ? '✓ Seguindo' : '+ Seguir'}</button>`;
  }

  function viewTag(tag) {
    const re = new RegExp(`#${tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\wÀ-ÿ])`, 'i');
    const list = sorted(db.talks.filter((t) => !t.retalkOf && re.test(t.text)));
    return `<div class="page-head"><h2>#${esc(tag)}</h2><p>${list.length} ${list.length === 1 ? 'talk' : 'talks'} com esta hashtag</p></div>${stream(list, 'Nenhum talk com essa hashtag.')}`;
  }

  function viewSearch(q) {
    const term = q.trim().toLowerCase();
    const people = Object.values(db.users).filter((u) => u.handle.includes(term.replace(/^@/, '')) || u.name.toLowerCase().includes(term));
    const list = term ? sorted(db.talks.filter((t) => !t.retalkOf && t.text.toLowerCase().includes(term))) : [];
    return `
      <div class="page-head"><h2>Resultados para “${esc(q)}”</h2><p>${people.length} pessoas · ${list.length} talks</p></div>
      ${people.map((x) => `<div class="user-row">${avatar(x, 'sm')}<div class="u"><a href="#/u/${x.handle}"><b>${x.handle}</b></a> ${esc(x.name)}<br><small>${esc(x.bio || '')}</small></div>${followBtn(x)}</div>`).join('')}
      ${stream(list, 'Nenhum talk encontrado.')}`;
  }

  // ---------- Barra lateral ----------
  function trends() {
    const since = Date.now() - 7 * 864e5;
    const count = {};
    db.talks.forEach((t) => {
      if (t.ts < since || t.retalkOf) return;
      new Set((t.text.match(/#[\wÀ-ÿ]+/g) || []).map((x) => x.slice(1).toLowerCase())).forEach((x) => (count[x] = (count[x] || 0) + 1));
    });
    return Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }

  function renderSide() {
    const m = me();
    const last = sorted(ownTalks(m.handle).filter((t) => !t.retalkOf))[0];
    const following = m.following.map(user).filter(Boolean);
    const suggestions = Object.values(db.users)
      .filter((u) => u.handle !== m.handle && !m.following.includes(u.handle))
      .map((u) => ({ u, score: followers(u.handle).filter((f) => m.following.includes(f.handle)).length + ownTalks(u.handle).length / 100 }))
      .sort((a, b) => b.score - a.score).slice(0, 4);

    $('#side').innerHTML = `
      <section>
        <div class="me">${avatar(m, 'sm')}<div><b>${esc(m.name)}</b><br><a href="#/u/${m.handle}">@${m.handle}</a></div></div>
        <div class="stats">
          <a href="#/u/${m.handle}/following"><b>${m.following.length}</b>seguindo</a>
          <a href="#/u/${m.handle}/followers"><b>${followers(m.handle).length}</b>seguidores</a>
          <a href="#/u/${m.handle}"><b>${ownTalks(m.handle).length}</b>talks</a>
        </div>
        ${last ? `<div class="last">${linkify(last.text)} <span>${timeAgo(last.ts)}</span></div>` : ''}
      </section>
      <section>
        <h3>Seguindo <small>${following.length}</small></h3>
        <div class="grid">${following.map((u) => avatar(u, 'xs')).join('') || '<span class="tiny">Você ainda não segue ninguém.</span>'}</div>
      </section>
      <section class="trends">
        <h3>Assuntos do momento <small>· últimos 7 dias</small></h3>
        ${trends().map(([t, n]) => `<a href="#/tag/${encodeURIComponent(t)}">#${esc(t)}</a>`).join('') || '<span class="tiny">Use #hashtags para criar assuntos.</span>'}
      </section>
      <section>
        <h3>Quem seguir <a href="#/search/">ver todos</a></h3>
        ${suggestions.map(({ u }) => {
          const mutual = followers(u.handle).find((f) => m.following.includes(f.handle));
          return `<div class="wtf">${avatar(u, 'sm')}<div class="u"><a href="#/u/${u.handle}"><b>${u.handle}</b></a> · <button class="follow-link" data-follow="${u.handle}">Seguir</button><small>${mutual ? `Seguido por ${mutual.handle}` : esc(u.name)}</small></div></div>`;
        }).join('') || '<span class="tiny">Você já segue todo mundo! 🎉</span>'}
      </section>
      <section class="tiny">Talk — uma rede social simples. Seus dados ficam salvos neste navegador.</section>`;
  }

  // ---------- Topo ----------
  function renderTop() {
    const m = me();
    if (!m) { $('#nav').innerHTML = ''; $('#account').innerHTML = ''; return; }
    const unread = db.talks.filter((t) => !t.retalkOf && t.author !== m.handle && new RegExp(`@${m.handle}\\b`, 'i').test(t.text) && t.ts > (m.mentionsSeen || 0)).length;
    const items = [
      ['#/home', 'Início', route.view === 'home' && route.tab !== 'mentions'],
      [`#/u/${m.handle}`, 'Perfil', route.view === 'u' && route.arg === m.handle],
      ['#/home/mentions', `Menções${unread ? `<span class="badge">${unread}</span>` : ''}`, route.view === 'home' && route.tab === 'mentions'],
      ['#/search/', 'Quem seguir', route.view === 'search'],
    ];
    $('#nav').innerHTML = items.map(([h, l, a]) => `<a href="${h}" class="${a ? 'active' : ''}">${l}</a>`).join('');
    $('#account').innerHTML = `${avatar(m, 'xs')}<span class="name-label">${m.handle}</span> · <a href="#" id="logout">Sair</a>`;
  }

  // ---------- Render principal ----------
  function parseRoute() {
    const parts = location.hash.replace(/^#\/?/, '').split('/');
    const view = parts[0] || 'home';
    if (view === 'home') return { view, arg: '', tab: parts[1] || 'tl' };
    if (view === 'u') return { view, arg: (parts[1] || '').toLowerCase(), tab: parts[2] || 'talks' };
    return { view, arg: decodeURIComponent(parts.slice(1).join('/') || '') };
  }

  function render(keepComposer) {
    const m = me();
    $('#auth').classList.toggle('hidden', !!m);
    $('#app').classList.toggle('hidden', !m);
    $('#foot').classList.toggle('hidden', !m);
    if (!m) { renderTop(); renderAuth(); return; }

    route = parseRoute();
    if (route.view === 'home' && route.tab === 'mentions') { m.mentionsSeen = Date.now(); save(); }

    // preserva o texto digitado entre re-renderizações
    const draft = keepComposer ? $('#talk-input')?.value : '';
    let html;
    if (route.view === 'u') html = viewProfile(route.arg);
    else if (route.view === 'tag') html = viewTag(route.arg);
    else if (route.view === 'search') html = viewSearch(route.arg);
    else html = viewHome();
    $('#main').innerHTML = html;
    freshIds = new Set();

    if (draft && $('#talk-input')) { $('#talk-input').value = draft; updateCounter(); }
    if (replyTo && $('#talk-input')) {
      if (!$('#talk-input').value) $('#talk-input').value = `@${replyTo.handle} `;
      showReplyInfo(); updateCounter();
    }
    renderTop();
    renderSide();
    document.title = route.view === 'u' && user(route.arg) ? `${user(route.arg).name} (@${route.arg}) no Talk` : 'Talk';
  }

  // ---------- Composer ----------
  function updateCounter() {
    const input = $('#talk-input'); if (!input) return;
    const left = MAX - input.value.length;
    const c = $('#counter');
    c.textContent = left;
    c.className = 'counter' + (left < 0 ? ' over' : left <= 20 ? ' warn' : '');
    $('#talk-btn').disabled = !input.value.trim() || left < 0;
  }

  function showReplyInfo() {
    const info = $('#reply-info'); if (!info) return;
    info.innerHTML = `<span class="reply-to">↩ Respondendo a @${replyTo.handle} <button type="button" id="cancel-reply" title="Cancelar">✕</button></span>`;
  }

  function postTalk(text) {
    const m = me();
    const t = { id: uid(), author: m.handle, text: text.trim(), ts: Date.now(), likes: [], replyTo: null, retalkOf: null };
    if (replyTo && t.text.toLowerCase().includes('@' + replyTo.handle)) t.replyTo = replyTo;
    replyTo = null;
    db.talks.push(t);
    db.seenAt = Date.now(); // ao falar, a timeline fica em dia
    freshIds = new Set([t.id]);
    save();
    toast('Seu talk foi publicado!');
    if (route.view !== 'home' && !(route.view === 'u' && route.arg === m.handle)) location.hash = '#/home';
    else render();
  }

  // ---------- Ações ----------
  function toggleFollow(handle) {
    const m = me();
    const i = m.following.indexOf(handle);
    if (i >= 0) { m.following.splice(i, 1); toast(`Você deixou de seguir @${handle}.`); }
    else { m.following.push(handle); toast(`Agora você segue @${handle}.`); }
    save(); render(true);
  }

  function onTalkAction(act, id) {
    const m = me();
    const t = talkById(id);
    if (!t) return;
    if (act === 'like') {
      const i = t.likes.indexOf(m.handle);
      i >= 0 ? t.likes.splice(i, 1) : t.likes.push(m.handle);
    } else if (act === 'retalk') {
      const mine = retalksOf(id).find((r) => r.author === m.handle);
      if (mine) { db.talks.splice(db.talks.indexOf(mine), 1); toast('Retalk desfeito.'); }
      else { db.talks.push({ id: uid(), author: m.handle, text: '', ts: Date.now(), likes: [], replyTo: null, retalkOf: id }); toast('Retalkado para seus seguidores!'); }
    } else if (act === 'delete') {
      if (!confirm('Apagar este talk? Isso não pode ser desfeito.')) return;
      db.talks = db.talks.filter((x) => x.id !== id && x.retalkOf !== id);
      toast('Talk apagado.');
    } else if (act === 'reply') {
      replyTo = { id: t.id, handle: t.author };
      if (!$('#talk-input')) { location.hash = '#/home'; return; }
      const input = $('#talk-input');
      const prefix = `@${t.author} `;
      if (!input.value.startsWith(prefix)) input.value = prefix + input.value;
      showReplyInfo(); updateCounter();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      input.focus(); input.setSelectionRange(input.value.length, input.value.length);
      return;
    }
    save(); render(true);
  }

  function editProfile() {
    const m = me();
    const name = prompt('Nome:', m.name); if (name === null) return;
    const bio = prompt('Bio (até 160 caracteres):', m.bio || ''); if (bio === null) return;
    const loc = prompt('Local:', m.location || ''); if (loc === null) return;
    m.name = name.trim().slice(0, 30) || m.name;
    m.bio = bio.trim().slice(0, 160);
    m.location = loc.trim().slice(0, 30);
    save(); render(); toast('Perfil atualizado.');
  }

  // ---------- Autenticação ----------
  function renderAuth() {
    $('#login-user').innerHTML = Object.values(db.users)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((u) => `<option value="${u.handle}">${esc(u.name)} (@${u.handle})</option>`).join('');
  }

  $('#login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    db.session = $('#login-user').value; db.seenAt = Date.now(); save();
    location.hash = '#/home'; render();
  });

  $('#signup-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const handle = $('#su-handle').value.trim().toLowerCase();
    const name = $('#su-name').value.trim();
    const err = $('#su-error');
    if (!/^[a-z0-9_]{2,15}$/.test(handle)) return (err.textContent = 'Usuário: 2 a 15 caracteres (letras, números ou _).');
    if (db.users[handle]) return (err.textContent = 'Esse usuário já existe.');
    if (!name) return (err.textContent = 'Informe seu nome.');
    db.users[handle] = {
      handle, name, bio: $('#su-bio').value.trim(), location: $('#su-loc').value.trim(),
      following: [], color: colorFor(handle), createdAt: Date.now(),
    };
    db.session = handle; db.seenAt = Date.now(); save();
    e.target.reset(); err.textContent = '';
    location.hash = '#/home'; render();
    toast(`Bem-vindo ao talk, ${name.split(' ')[0]}! Comece seguindo alguém →`);
  });

  // ---------- Eventos globais (delegação) ----------
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act], [data-follow], #newbar, #logout, #cancel-reply, #edit-profile, #reset-link');
    if (!el) return;
    if (el.dataset.act) return onTalkAction(el.dataset.act, el.closest('.talk').dataset.id);
    if (el.dataset.follow) return toggleFollow(el.dataset.follow);
    if (el.id === 'newbar') {
      freshIds = new Set(db.talks.filter((t) => t.ts > db.seenAt).map((t) => t.id));
      db.seenAt = Date.now(); save(); render(true);
    } else if (el.id === 'logout') {
      e.preventDefault(); db.session = null; save(); location.hash = ''; render();
    } else if (el.id === 'cancel-reply') {
      replyTo = null; $('#reply-info').innerHTML = lastTalkLine();
    } else if (el.id === 'edit-profile') {
      editProfile();
    } else if (el.id === 'reset-link') {
      e.preventDefault();
      if (confirm('Apagar todos os dados e restaurar o conteúdo de exemplo?')) { localStorage.removeItem(KEY); location.hash = ''; location.reload(); }
    }
  });

  document.addEventListener('input', (e) => { if (e.target.id === 'talk-input') updateCounter(); });
  document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + Enter publica
    if (e.target.id === 'talk-input' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('#composer').requestSubmit(); }
  });
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'composer') return;
    e.preventDefault();
    const v = $('#talk-input').value;
    if (v.trim() && v.length <= MAX) postTalk(v);
  });

  $('#search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = $('#search-input').value.trim();
    if (!q) return;
    if (q.startsWith('#')) location.hash = `#/tag/${encodeURIComponent(q.slice(1).toLowerCase())}`;
    else location.hash = `#/search/${encodeURIComponent(q)}`;
  });

  window.addEventListener('hashchange', () => {
    if (!location.hash.startsWith('#/home')) replyTo = null; // resposta só vale no composer da home
    render(); window.scrollTo(0, 0);
  });

  // Sincroniza entre abas do navegador
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue) return;
    const session = db.session;
    db = JSON.parse(e.newValue); db.session = session;
    render(true);
  });

  // ---------- Simulação de atividade ----------
  // A cada ~25 s um perfil de exemplo publica algo; o talk fica "pendente"
  // e aparece na barra "N novos talks" até o usuário clicar.
  setInterval(() => {
    if (!me() || document.hidden) return;
    const authors = Object.keys(CHATTER).filter((h) => db.users[h] && h !== db.session);
    if (!authors.length) return;
    const a = authors[Math.floor(Math.random() * authors.length)];
    const pool = CHATTER[a];
    const text = pool[Math.floor(Math.random() * pool.length)];
    db.talks.push({ id: uid(), author: a, text, ts: Date.now(), likes: [], replyTo: null, retalkOf: null });
    save();
    // só re-renderiza a barra/topo para não atrapalhar quem está digitando
    if (route.view === 'home') {
      const pend = pendingCount();
      let bar = $('#newbar');
      if (pend && (route.tab === 'tl' || route.tab === 'all')) {
        if (!bar) { bar = document.createElement('div'); bar.className = 'newbar'; bar.id = 'newbar'; $('.tabs').after(bar); }
        bar.textContent = `${pend} ${pend === 1 ? 'novo talk' : 'novos talks'}`;
      }
    }
    renderTop();
  }, 25000);

  // Atualiza os "x minutos atrás" periodicamente
  setInterval(() => { if (me() && !document.activeElement?.matches('textarea, input')) render(true); }, 60000);

  if (!location.hash && me()) location.hash = '#/home';
  render();
})();
