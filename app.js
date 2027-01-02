'use strict';
const APP_VERSION = 'v88 · 02/01/2027';
/* v45: classe do selo sem acento/espaço — toda situação tem cor própria legível. */
const CLASSE_SITUACAO_TUBO = { 'Liberado': 's-liberado', 'Pendente': 's-pendente',
  'Reprovado': 's-reprovado', 'Sucateado': 's-sucateado',
  'Não acompanhado': 's-nao-acompanhado', 'Corte de Compressão': 's-corte-compressao',
  'Retrabalhado': 's-retrabalhado' };
const classeSituacaoTubo = situacao =>
  CLASSE_SITUACAO_TUBO[C.nomeSituacaoAtual(situacao)] || 's-outra';
const sugestoesSituacaoOutro = () => C.situacoesPersonalizadasSugestoes(
  (db && db.situacoesPersonalizadas) || [],
  [].concat((db && db.reports) || [], turnoDraft ? [turnoDraft] : []));
function lembrarSituacaoOutro(situacao) {
  if (!db || !C.ehSituacaoPersonalizada(situacao)) return;
  db.situacoesPersonalizadas = C.registrarSituacaoPersonalizada(db.situacoesPersonalizadas || [], situacao);
  save();
}
const C = window.DPVCore, A = window.DPVAuth, KEY = 'dpv-app-v1',
      AUTH_KEY = 'dpv-auth-v1', SESSION_KEY = 'dpv-session-v1';
const $ = (s, el) => (el || document).querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
/* ---------- autenticação / sessão ---------- */
function loadAuth() {
  try { const d = JSON.parse(localStorage.getItem(AUTH_KEY)); if (d && Array.isArray(d.users)) return d; } catch (e) {}
  return A.emptyStore();
}
let authStore = loadAuth(), sessionUser = null;
function saveAuth() { try { localStorage.setItem(AUTH_KEY, JSON.stringify(authStore)); } catch (e) {} }
/* v36: pendentes antigos entram como Verificador; admin inicial preservado. */
if (A.liberarPendentes(authStore)) saveAuth();
async function sha256(texto) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
/* hashFn síncrono para o núcleo: pré-calcula o hash com o salt do usuário */
const hashCache = {};
function hashFn(senha, salt) { return hashCache[salt + '|' + senha] || ''; }
async function prepararHash(senha, salt) { hashCache[salt + '|' + senha] = await sha256(salt + '|' + senha); }
const dbKey = () => KEY + ':' + (sessionUser ? sessionUser.id : 'sem-login');
function normalizarDb(d) {
  if (!d) return d;
  d.reports = d.reports || []; d.inspetores = d.inspetores || []; d.instrumentos = d.instrumentos || [];
  /* v34: Registro no UIM sem número/código — normaliza reports/rascunho
     antigos preservando situação, observação e descrição. */
  /* v38: report antigo (1 posto) migra como report do turno com 1 posto */
  d.reports = d.reports.map(r => C.normalizarReportTurno(r));
  if (d.rascunho) d.rascunho = C.normalizarReportTurno(d.rascunho);
  d.lixeira = Array.isArray(d.lixeira) ? d.lixeira.filter(x => x && x.item && (x.tipo === 'report' || x.tipo === 'nc')) : [];
  d.lixeira.forEach(x => { if (x.tipo === 'nc') x.item = C.normalizeNC(x.item);
    else x.item = C.normalizarReportTurno(x.item); });
  d.ultimoContexto = d.ultimoContexto || null;
  d.ultimoBackupEm = d.ultimoBackupEm || null;
  d.shiftLeaders = d.shiftLeaders || []; d.materiasPrimas = d.materiasPrimas || [];
  d.ncs = (d.ncs || []).map(nc => C.normalizeNC(nc));
  /* NC antiga sem número ganha NC-AAAA-NNN na ordem da data, sem apagar nada */
  d.ncs.slice().sort((a, b) => String(a.data).localeCompare(String(b.data)))
    .forEach(nc => { if (!nc.numero) nc.numero =
      C.proximoNumeroNC(d.ncs, +(String(nc.data).slice(0, 4)) || new Date().getFullYear()); });
  d.ncRascunho = d.ncRascunho ? C.normalizeNC(d.ncRascunho) : null;
  d.secoesConfig = d.secoesConfig || {}; d.secoesMinimizadas = d.secoesMinimizadas || {}; d.prefixoTubo = d.prefixoTubo || '';
  d.situacoesPersonalizadas = C.situacoesPersonalizadasSugestoes(d.situacoesPersonalizadas || [], d.reports);
  (d.estrutura || []).forEach(ar => (ar.plantas || []).forEach(pl => delete pl.descricao));
  /* Recebimento/COFI: sem presets; local/pátio cadastrados pela equipe */
  if (d.estrutura) C.migrarEstrutura(d.estrutura);
  /* projetos já usados em reports antigos entram nas sugestões sem cadastro prévio */
  d.projetos = C.projectSuggestions(d.projetos || [], d.reports).projetos;
  /* v65: tudo que já foi salvo (cadastros + reports antigos, inclusive o
     de ontem) entra nas listas de escolha — Shift Leader, projeto/cliente/
     dimensões, matérias-primas, inspetores e instrumentos. */
  /* v86: excluídos/editados em Cadastros sobrevivem ao reabrir — o item
     não renasce do report antigo nas listas de escolha. */
  d.cadastrosExcluidos = C.normalizarCadastrosExcluidos(d.cadastrosExcluidos);
  d.cadastrosEditados = C.normalizarCadastrosEditados(d.cadastrosEditados);
  const salvos = C.opcoesDadosSalvos(d);
  d.projetos = salvos.projetos.map(({projeto, cliente, dimensoes}) =>
    ({ projeto, cliente, dimensoes }));
  d.shiftLeaders = salvos.shiftLeaders;
  d.materiasPrimas = salvos.materiasPrimas;
  d.inspetores = salvos.inspetores.map(({nome, matricula}) => ({ nome, matricula }));
  d.instrumentos = salvos.instrumentos.map(({nome, codigo, calibracao, situacao}) =>
    ({ nome, codigo, calibracao, situacao }));
  return d;
}
function load() {
  try { const d = JSON.parse(localStorage.getItem(dbKey())); if (d && d.estrutura) return normalizarDb(d); } catch (e) {}
  /* migração: dados locais anteriores ao login passam para o administrador inicial */
  if (sessionUser && sessionUser.inicial) {
    try { const d = JSON.parse(localStorage.getItem(KEY));
      if (d && d.estrutura) { normalizarDb(d); localStorage.setItem(dbKey(), JSON.stringify(d)); localStorage.removeItem(KEY); return d; } } catch (e) {}
  }
  return { estrutura: C.seedStructure(), reports: [], verificador: sessionUser ? sessionUser.nome : '',
           inspetores: [], instrumentos: [], shiftLeaders: [], materiasPrimas: [], projetos: [], ncs: [], lixeira: [], ultimoContexto: null, ultimoBackupEm: null, secoesConfig: {}, secoesMinimizadas: {}, prefixoTubo: '', situacoesPersonalizadas: [], cadastrosExcluidos: {}, cadastrosEditados: {}, rascunho: null };
}
let db = null, draft = null, turnoDraft = null, ncDraft = null, checklistAberto = false, checklistPreview = null,
    checklistDestino = null, checklistTexto = '', pacoteEstruturaPendente = null, faixaDestino = null,
    faixasSalvasMsg = '', tubosAbertos = new Set(), ultimoRascunhoSalvoEm = null,
    mpSalvaSelecionada = null, cadastroEditando = null,
    selecionadoEditando = new Set();

/* ---------- Fotos no IndexedDB (migração automática, sem perder dados) ----------
   Em memória tudo continua igual (src em data URL). Ao salvar, foto já
   confirmada no IndexedDB sai do JSON do localStorage e fica só a
   referência; foto ainda não confirmada continua inline — evidência nunca
   some. Sem IndexedDB (navegador antigo/erro), fallback: tudo no
   localStorage, como antes. */
let fotosConfirmadas = new Set(), fotosBytesPorId = new Map(), modoFotos = 'local',
    filaFotos = Promise.resolve(), espacoAtual = null, avisoEspacoNivel = '', ultimoMedidor = 0;
const gerarFotoId = () => (sessionUser ? sessionUser.id : 'sem-login') + ':' + uid() +
  Math.random().toString(36).slice(2, 8);
function idbAbrir() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error('sem IndexedDB'));
    const req = indexedDB.open('dpv-fotos-v1', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('fotos', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbOperacao(modo, fn) {
  const idb = await idbAbrir();
  try {
    return await new Promise((resolve, reject) => {
      const tx = idb.transaction('fotos', modo);
      const store = tx.objectStore('fotos');
      let resultado;
      try { resultado = fn(store); } catch (e) { return reject(e); }
      tx.oncomplete = () => resolve(resultado && resultado._valor !== undefined ? resultado._valor : resultado);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('transação abortada'));
    });
  } finally { idb.close(); }
}
const idbGravar = lista => idbOperacao('readwrite', store => {
  lista.forEach(f => store.put({ id: f.id, src: f.src }));
});
function idbLer(ids) {
  if (!ids.length) return Promise.resolve({});
  return idbOperacao('readonly', store => {
    const caixa = { _valor: {} };
    ids.forEach(id => {
      const req = store.get(id);
      req.onsuccess = () => { if (req.result && req.result.src) caixa._valor[id] = req.result.src; };
    });
    return caixa;
  });
}
const idbChaves = () => idbOperacao('readonly', store => {
  const caixa = { _valor: [] };
  const req = store.getAllKeys();
  req.onsuccess = () => { caixa._valor = req.result || []; };
  return caixa;
});
const idbApagar = ids => idbOperacao('readwrite', store => ids.forEach(id => store.delete(id)));
/* Grava e relê: só marca confirmada a foto que voltou idêntica do IndexedDB. */
async function gravarEConfirmarFotos(lista) {
  const pendentes = lista.filter(f => !fotosConfirmadas.has(f.id));
  if (!pendentes.length) return true;
  try {
    await idbGravar(pendentes);
    const mapa = await idbLer(pendentes.map(f => f.id));
    let todas = true;
    pendentes.forEach(f => {
      if (mapa[f.id] === f.src) {
        fotosConfirmadas.add(f.id);
        fotosBytesPorId.set(f.id, C.bytesDataUrl(f.src));
      } else todas = false;
    });
    if (fotosConfirmadas.size) modoFotos = 'indexeddb';
    return todas;
  } catch (e) { modoFotos = 'local'; return false; }
}
function persistirJson() {
  if (!db) return false;
  try {
    const json = JSON.stringify(C.extrairFotosParaPersistir(db, fotosConfirmadas));
    localStorage.setItem(dbKey(), json);
    atualizarEspaco(json.length);
    return true;
  } catch (e) {
    toast('Aparelho cheio: exporte o backup e apague reports antigos com fotos.');
    atualizarEspaco();
    return false;
  }
}
function save() {
  if (!db) return false;
  const novas = C.registrarFotos(db, gerarFotoId)
    .filter(f => !fotosConfirmadas.has(f.id));
  const ok = persistirJson();
  if (novas.length && window.indexedDB) {
    filaFotos = filaFotos.then(async () => {
      if (await gravarEConfirmarFotos(novas)) persistirJson();
    }).catch(() => {});
  }
  return ok;
}
/* Abertura: hidrata fotos referenciadas, migra as inline antigas p/ o
   IndexedDB, confirma relendo, e só então enxuga o JSON. Limpa órfãs do
   próprio usuário. Qualquer falha mantém o comportamento anterior. */
async function prepararFotosDoDb() {
  fotosConfirmadas = new Set(); fotosBytesPorId = new Map(); modoFotos = 'local';
  if (!db || !window.indexedDB) return;
  try {
    const ids = C.coletarIdsFotos(db);
    const mapa = await idbLer(ids);
    const { faltando } = C.hidratarFotos(db, mapa);
    Object.entries(mapa).forEach(([id, src]) => {
      fotosConfirmadas.add(id); fotosBytesPorId.set(id, C.bytesDataUrl(src));
    });
    if (fotosConfirmadas.size) modoFotos = 'indexeddb';
    if (faltando.length) toast(faltando.length + ' foto(s) não encontradas neste aparelho.');
    const inline = C.registrarFotos(db, gerarFotoId);
    if (await gravarEConfirmarFotos(inline)) persistirJson();
    /* órfãs: fotos deste usuário que nenhum report/NC/rascunho referencia */
    const referenciadas = new Set(C.coletarIdsFotos(db));
    const prefixo = (sessionUser ? sessionUser.id : 'sem-login') + ':';
    const orfas = (await idbChaves()).filter(id =>
      String(id).startsWith(prefixo) && !referenciadas.has(id));
    if (orfas.length) { await idbApagar(orfas); orfas.forEach(id => fotosBytesPorId.delete(id)); }
  } catch (e) { modoFotos = 'local'; }
  atualizarEspaco();
}
const fmtMB = bytes => (bytes / 1048576).toFixed(bytes >= 10485760 ? 0 : 1).replace('.', ',') + ' MB';
async function atualizarEspaco(jsonBytesConhecido) {
  /* medidor no máximo a cada 2 s: salvar rascunho a cada tecla não pode pesar */
  const agora = Date.now();
  if (jsonBytesConhecido !== undefined && agora - ultimoMedidor < 2000 && espacoAtual) return espacoAtual;
  ultimoMedidor = agora;
  let jsonBytes = jsonBytesConhecido;
  if (jsonBytes === undefined) {
    try { jsonBytes = (localStorage.getItem(dbKey()) || '').length; } catch (e) { jsonBytes = 0; }
  }
  const referenciadas = db ? C.coletarIdsFotos(db) : [];
  const fotosBytes = referenciadas.reduce((soma, id) => soma + (fotosBytesPorId.get(id) || 0), 0);
  let quota = 0, uso = 0;
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      quota = est.quota || 0; uso = est.usage || 0;
    }
  } catch (e) {}
  espacoAtual = C.estimarEspaco({ jsonBytes, fotosBytes, quota, uso, modoFotos });
  espacoAtual.qtdFotos = referenciadas.length;
  const el = document.querySelector('#medidor-espaco');
  if (el) el.innerHTML = medidorEspacoHtml();
  if (espacoAtual.nivel !== 'ok' && espacoAtual.nivel !== avisoEspacoNivel) {
    avisoEspacoNivel = espacoAtual.nivel;
    toast(espacoAtual.aviso);
  } else if (espacoAtual.nivel === 'ok') avisoEspacoNivel = '';
  return espacoAtual;
}
function medidorEspacoHtml() {
  const e = espacoAtual;
  if (!e) return '<p class="hint">Medindo espaço…</p>';
  const pct = e.percentual !== null ? e.percentual
    : Math.min(100, Math.round(100 * e.jsonBytes / (5 * 1048576)));
  const cor = e.nivel === 'critico' ? '#c1270b' : e.nivel === 'atencao' ? '#b26a00' : '#006633';
  return '<div class="medidor" role="img" aria-label="Espaço usado: ' + pct + '%">' +
    '<span style="width:' + Math.max(2, pct) + '%;background:' + cor + '"></span></div>' +
    '<p class="hint"><b>' + fmtMB(e.total) + '</b> neste aparelho — dados ' + fmtMB(e.jsonBytes) +
    ' · fotos ' + fmtMB(e.fotosBytes) + ' (' + (e.qtdFotos || 0) + ' foto(s) referenciada(s))' +
    (e.quota ? ' · limite estimado do navegador ' + fmtMB(e.quota) + ' (' + pct + '%)' : '') +
    '.<br>' + (modoFotos === 'indexeddb'
      ? 'Fotos guardadas no IndexedDB, fora do limite pequeno do cadastro local.'
      : 'IndexedDB indisponível aqui: fotos continuam no armazenamento local (limite pequeno).') +
    (e.aviso ? '<br><b>' + esc(e.aviso) + '</b>' : '') + '</p>';
}
let toastTimer = null;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.title = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200); }
const area = () => db.estrutura.find(a => a.id === draft.areaId) || db.estrutura[0];
const planta = () => area().plantas.find(p => p.id === draft.plantaId) || area().plantas[0] || null;
const posto = () => { const p = planta(); return p ? (p.postos.find(x => x.id === draft.postoId) || p.postos[0] || null) : null; };
const rotuloPlantaAtual = () => C.rotuloPlanta(area());
/* v72: editar a unidade de uma inspeção salva no checklist deste posto
   (estrutura local), p/ próximo tubo/parâmetros e próximos reports.
   Sem rerender: não perde foco/teclado enquanto digita. */
function salvarUnidadeInspecao(nome, unidade, indice) {
  if (!db || !draft) return false;
  const mudou = C.salvarUnidadeChecklistPosto(db.estrutura, draft.areaId,
    draft.plantaId, draft.postoId, nome, unidade, indice);
  (draft.parametros || []).forEach(c => {
    if (C.nomeItemAtual(c.nome) === C.nomeItemAtual(nome)) c.unidade = String(unidade || '').trim();
  });
  if (mudou) save();
  return mudou;
}
function novoDraft() {
  /* v35: data local America/Sao_Paulo (UTC virava o dia às 21h) e último
     área/planta-local/posto deste usuário, validado contra a estrutura. */
  const iso = C.dataLocalISO();
  const ctx = db && db.estrutura
    ? C.resolverUltimoContexto(db.estrutura, db.ultimoContexto)
    : { areaId: 'revestimento', plantaId: 'rev-06', postoId: 'saida-de-fabrica' };
  const uidPosto = uid();
  /* v65: novo report nasce em branco nestes temas — nada automático
     forçado. O verificador escolhe um cadastrado na lista ou cadastra
     um novo: Shift Leader, projeto/cliente/dimensões, matéria-prima,
     inspetores e instrumentos. */
  return { id: uidPosto, uidPosto, areaId: ctx.areaId, plantaId: ctx.plantaId, postoId: ctx.postoId,
    data: iso, turno: '', turnoInicio: '07:00', turnoFim: '19:00', verificador: (db && db.verificador) || (sessionUser ? sessionUser.nome : ''),
    projeto: '', cliente: '', dimensoes: '',
    shiftLeader: '', resumo: '',
    ocorrencias: '', paradas: '', seguranca: '', pendencias: '',
    registroUIM: { status: '', observacao: '' },
    tubos: [], recebimentos: [], parametros: [],
    materiasPrimas: [], inspetores: [], instrumentos: [], fotos: [], secoesConcluidas: {}, salvoEm: null, sync: 'pendente' };
}
/* v38: o rascunho é o report do TURNO; `draft` é o posto ativo dele.
   Comuns (data/horário/verificador/projeto) vivem no turno e são espelhados
   em cada posto p/ as telas existentes; o resto é de cada posto. */
function prepararPostoDraft(postoR, comum) {
  const p = postoR || {};
  C.CAMPOS_TURNO.forEach(k => { if (comum && comum[k] !== undefined) p[k] = comum[k]; });
  p.uidPosto = p.uidPosto || uid(); p.id = p.uidPosto;
  ['tubos','recebimentos','parametros','materiasPrimas','inspetores','instrumentos','fotos']
    .forEach(k => { p[k] = Array.isArray(p[k]) ? p[k] : []; });
  ['resumo','ocorrencias','paradas','seguranca','pendencias','shiftLeader']
    .forEach(k => { p[k] = p[k] || ''; });
  p.secoesConcluidas = p.secoesConcluidas || {};
  delete p.descricao; delete p.dadosBrutos; delete p.descricaoUIM; delete p.impactos;
  p.registroUIM = C.normalizarRegistroUIM(p);
  return p;
}
function novoTurnoDraft() {
  const postoR = novoDraft();
  turnoDraft = { id: uid(), tipoRegistro: 'turno', ativo: 0, postos: [postoR], geralTurno: null };
  C.CAMPOS_TURNO.forEach(k => { turnoDraft[k] = postoR[k]; });
  draft = postoR;
  return turnoDraft;
}
function adotarRascunho(rascunho) {
  if (!rascunho || !rascunho.id) return novoTurnoDraft();
  turnoDraft = C.normalizarReportTurno(JSON.parse(JSON.stringify(rascunho)));
  const comum = C.comumDoTurno(turnoDraft);
  turnoDraft.postos = turnoDraft.postos.map(p => prepararPostoDraft(p, comum));
  if (!turnoDraft.postos.length) turnoDraft.postos = [prepararPostoDraft(novoDraft(), comum)];
  turnoDraft.ativo = Math.min(Math.max(0, turnoDraft.ativo || 0), turnoDraft.postos.length - 1);
  turnoDraft.geralTurno = C.normalizarGeralTurno(turnoDraft.geralTurno);
  draft = turnoDraft.postos[turnoDraft.ativo];
  ultimoRascunhoSalvoEm = turnoDraft.rascunhoSalvoEm || null;
  return turnoDraft;
}
function sincronizarComuns() {
  if (!turnoDraft || !draft) return;
  if (!turnoDraft.postos.includes(draft)) turnoDraft.postos[turnoDraft.ativo || 0] = draft;
  C.CAMPOS_TURNO.forEach(k => { turnoDraft[k] = draft[k]; });
  turnoDraft.postos.forEach(p => C.CAMPOS_TURNO.forEach(k => { p[k] = draft[k]; }));
  turnoDraft.ativo = turnoDraft.postos.indexOf(draft);
}
function horaRascunho(iso) {
  if (!iso) return '';
  try { return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit',
    hour12: false, timeZone: 'America/Sao_Paulo' }).format(new Date(iso)); }
  catch (e) { return String(iso).slice(11, 16); }
}
function textoStatusRascunho() {
  const iso = ultimoRascunhoSalvoEm || (turnoDraft && turnoDraft.rascunhoSalvoEm);
  return iso ? '✓ Rascunho salvo às ' + horaRascunho(iso) + ' · autosave ativo neste aparelho'
    : 'Autosave ativo: o rascunho salva sozinho neste aparelho';
}
function pintarStatusRascunho() {
  document.querySelectorAll('[data-rascunho-status]').forEach(el => {
    el.textContent = textoStatusRascunho();
  });
}
function persistDraft() { sincronizarComuns();
  turnoDraft.rascunhoSalvoEm = new Date().toISOString();
  db.rascunho = turnoDraft; db.verificador = draft.verificador;
  if (draft.areaId) db.ultimoContexto = { areaId: draft.areaId,
    plantaId: draft.plantaId || '', postoId: draft.postoId || '' };
  const ok = save();
  if (ok) { ultimoRascunhoSalvoEm = turnoDraft.rascunhoSalvoEm; pintarStatusRascunho(); }
  return ok; }
function salvarRascunhoVisivel() {
  const ok = persistDraft();
  toast(ok ? 'Rascunho salvo às ' + horaRascunho(ultimoRascunhoSalvoEm) +
    ' — turno, postos e tubos preservados neste aparelho.'
    : 'Não consegui salvar o rascunho neste aparelho.');
}
function nomePostoDraft(p) {
  const ar = db.estrutura.find(a => a.id === p.areaId);
  const pl = ar && (ar.plantas || []).find(x => x.id === p.plantaId);
  const st = pl && (pl.postos || []).find(x => x.id === p.postoId);
  return [pl ? pl.nome : p.planta, st ? st.nome : p.posto].filter(Boolean).join(' / ') || 'Posto sem nome';
}
function trocarPostoTurno(i) {
  if (!turnoDraft || !turnoDraft.postos[i] || turnoDraft.postos[i] === draft) return;
  sincronizarComuns(); checklistAberto = false; selecionadoEditando.clear();
  draft = turnoDraft.postos[i]; turnoDraft.ativo = i;
  refresh(); window.scrollTo(0, 0);
  toast('Posto ' + (i + 1) + ' de ' + turnoDraft.postos.length + ': ' + nomePostoDraft(draft) + '.');
}
function adicionarPostoTurno(duplicar) {
  sincronizarComuns(); checklistAberto = false; selecionadoEditando.clear();
  let novo;
  if (duplicar) {
    novo = prepararPostoDraft(C.duplicarPostoReport(draft, uid()), C.comumDoTurno(turnoDraft));
  } else {
    novo = novoDraft();
    novo.areaId = draft.areaId; novo.plantaId = draft.plantaId;
    novo.shiftLeader = ''; /* v65: escolher cadastrado ou cadastrar novo neste posto */
    novo.materiasPrimas = [];
    const pl = planta();
    const usados = new Set(turnoDraft.postos.map(p => p.postoId));
    const livre = pl && (pl.postos || []).find(x => !usados.has(x.id));
    novo.postoId = livre ? livre.id : draft.postoId;
    prepararPostoDraft(novo, C.comumDoTurno(turnoDraft));
  }
  turnoDraft.postos.push(novo); draft = novo;
  turnoDraft.ativo = turnoDraft.postos.length - 1;
  refresh(); window.scrollTo(0, 0);
  toast(duplicar ? 'Posto duplicado neste turno — ajuste o que muda e lance as verificações.'
    : 'Outro posto adicionado ao turno. Escolha área/planta/posto e lance as verificações.');
}
function removerPostoTurno() {
  if (!turnoDraft || turnoDraft.postos.length <= 1)
    return toast('O turno precisa de pelo menos um posto.');
  const nome = nomePostoDraft(draft);
  const preenchido = (draft.tubos || []).length || (draft.recebimentos || []).length ||
    (draft.fotos || []).length || String(draft.resumo || '').trim();
  if (!confirm('Remover o posto “' + nome + '” deste turno?' +
      (preenchido ? '\n\nEle já tem lançamentos neste rascunho — eles saem junto.' : '') +
      '\n\nOs outros postos do turno ficam.')) return;
  const i = turnoDraft.postos.indexOf(draft);
  turnoDraft.postos.splice(i, 1);
  draft = turnoDraft.postos[Math.min(i, turnoDraft.postos.length - 1)];
  refresh(); window.scrollTo(0, 0);
  toast('Posto removido do turno: ' + nome + '.');
}
function postosTurnoCard() {
  if (!turnoDraft) return '';
  const chips = turnoDraft.postos.map((p, i) =>
    '<button type="button" class="chip' + (p === draft ? ' chip-on' : '') +
    '" data-trocar-posto="' + i + '" aria-pressed="' + (p === draft) + '">' +
    (i + 1) + '. ' + esc(nomePostoDraft(p)) + (p === draft ? ' · editando' : '') + '</button>').join('');
  return '<div class="card postos-turno"><h2>Postos verificados neste turno (' +
    turnoDraft.postos.length + ')</h2>' +
    '<p class="hint">O report é do <b>turno</b>: data, horário, verificador e projeto valem para todos os postos. ' +
    'Verificou outro posto no mesmo turno? Toque em <b>+ Adicionar outro posto</b> — cada posto guarda seu checklist, tubos/parâmetros, inspetores, instrumentos, matéria-prima, descrição, ocorrências e fotos. Toque num posto para trocar e editar.</p>' +
    '<div class="rascunho-bar"><span class="rascunho-status" data-rascunho-status role="status">' +
    esc(textoStatusRascunho()) + '</span>' +
    '<button type="button" class="ghost" id="btn-salvar-rascunho">Salvar rascunho</button></div>' +
    '<p class="hint">Pode sair e voltar: turno, postos e tubos do rascunho ficam preservados neste aparelho.</p>' +
    '<div class="row postos-chips">' + chips + '</div>' +
    '<div class="row"><button type="button" class="act" id="add-posto-turno">+ Adicionar outro posto neste turno</button>' +
    '<button type="button" class="ghost" id="dup-posto-turno">Duplicar este posto</button>' +
    (turnoDraft.postos.length > 1
      ? '<button type="button" class="danger" id="remove-posto-turno">Remover este posto do turno</button>' : '') +
    '</div></div>';
}
/* Posto de parâmetros (ex.: Extrusora): medições do turno direto no checklist,
   sem prefixo/número/situação de tubo. Sincroniza com o checklist do posto
   preservando valores já digitados; tubos antigos do rascunho ficam guardados. */
function sincronizarParametros() {
  const st = posto();
  draft.parametros = draft.parametros || [];
  if (!st || C.tipoPosto(st) !== 'parametros') return;
  const antigos = {};
  draft.parametros.forEach(c => { antigos[String(c.nome || '').toLowerCase()] = c; });
  let unidadeMigrada = false;
  draft.parametros = C.aplicarCalculosChecklist((st.itens || []).map((it, i) => {
    const a = antigos[String(C.nomeItemAtual(it.nome) || '').toLowerCase()] ||
      antigos[String(it.nome || '').toLowerCase()] || {};
    /* v72: unidade que só estava no rascunho de parâmetros (antes da
       correção) sobe p/ o checklist do posto; depois o cadastro prevalece. */
    if (String(a.unidade || '').trim() && !String(it.unidade || '').trim())
      unidadeMigrada = C.salvarUnidadeChecklistPosto(db.estrutura, draft.areaId,
        draft.plantaId, draft.postoId, it.nome, a.unidade, i) || unidadeMigrada;
    return { nome: C.nomeItemAtual(it.nome),
      unidade: it.unidade || '',
      status: a.status || '', valor: a.valor || '',
      calculado: !!a.calculado || C.ehPontoOrvalho(it.nome) || C.ehDeltaT(it.nome),
      ...C.faixaFields(it),
      ...(C.qtdMedicoesItem(it) ? { qtdMedicoes: C.qtdMedicoesItem(it),
        medicoes: Array.isArray(a.medicoes) ? a.medicoes : [] } : {}) };
  }));
  if (unidadeMigrada) save();
}
function visAtual() { const s = posto();
  return C.resolveSectionVisibility(db.secoesConfig || {}, draft.areaId, draft.plantaId, draft.postoId, s ? C.tipoPosto(s) : 'tubos'); }
function cfgKey(escopo) {
  if (escopo === 'posto') return 'posto:' + draft.areaId + '/' + draft.plantaId + '/' + draft.postoId;
  if (escopo === 'planta') return 'planta:' + draft.areaId + '/' + draft.plantaId;
  return 'area:' + draft.areaId;
}
/* Mostrar/ocultar pelo Montar report vale para a área inteira (limpa ajustes de planta/posto daquela seção). */
function setSecaoArea(id, mostrar) {
  db.secoesConfig = db.secoesConfig || {};
  const k = cfgKey('area'); db.secoesConfig[k] = db.secoesConfig[k] || {}; db.secoesConfig[k][id] = mostrar;
  ['planta','posto'].forEach(e => { const kk = cfgKey(e); if (db.secoesConfig[kk]) delete db.secoesConfig[kk][id]; });
  save(); renderMontar();
  const nome = (C.SECOES.find(x => x.id === id) || {}).nome || id;
  toast(mostrar ? nome + ' visível.' : nome + ' oculta.');
}
function enriquecerPosto(postoR) {
  const ar = db.estrutura.find(a => a.id === postoR.areaId) || db.estrutura[0];
  const pl = ar ? ((ar.plantas || []).find(x => x.id === postoR.plantaId) || (ar.plantas || [])[0] || null) : null;
  const st = pl ? ((pl.postos || []).find(x => x.id === postoR.postoId) || null) : null;
  const vis = C.resolveSectionVisibility(db.secoesConfig || {}, ar ? ar.id : postoR.areaId,
    pl ? pl.id : postoR.plantaId, st ? st.id : postoR.postoId, st ? C.tipoPosto(st) : 'tubos');
  return Object.assign({}, postoR, {
    id: postoR.uidPosto, turnoId: turnoDraft ? turnoDraft.id : '',
    postoReportId: postoR.uidPosto,
    area: ar ? ar.nome : (postoR.area || ''), supervisor: ar ? ar.supervisor : (postoR.supervisor || ''),
    planta: pl ? pl.nome : (postoR.planta || ''),
    plantaLabel: ar ? C.rotuloPlanta(ar) : (postoR.plantaLabel || 'Planta'),
    posto: st ? st.nome : (postoR.posto || ''),
    tipo: st ? C.tipoPosto(st) : (postoR.tipo || 'tubos'),
    secoesOcultas: C.hiddenSections(vis) });
}
function reportDoDraft() {
  sincronizarParametros(); sincronizarComuns();
  return enriquecerPosto(draft);
}
function turnoDoDraft() {
  sincronizarParametros(); sincronizarComuns();
  return C.montarReportTurno(Object.assign({}, turnoDraft),
    turnoDraft.postos.map(p => enriquecerPosto(p)));
}
/* ---------- Montar ---------- */
function opts(list, sel, label) { return list.map(x => '<option value="' + esc(x.id || x) + '"' +
  ((x.id || x) === sel ? ' selected' : '') + '>' + esc(label ? label(x) : (x.nome || x)) + '</option>').join(''); }
function ctxSecoes() { const a = area(), p = planta(), st = posto();
  return { area: a.nome, planta: p ? p.nome : '', rotuloPlanta: C.rotuloPlanta(a),
    posto: st ? st.nome : '', tipo: st ? C.tipoPosto(st) : 'tubos' }; }
const estadoSecao = id => C.sectionState(draft, id, ctxSecoes());
const secaoConcluida = id => !!(draft.secoesConcluidas && draft.secoesConcluidas[id]);
/* Editar uma seção concluída reabre o estado: exige concluir de novo (sem apagar nada). */
function tocarSecao(id) {
  if (secaoConcluida(id)) { delete draft.secoesConcluidas[id]; persistDraft(); }
}
function rodapeSecao(id) {
  if (id === 'salvar') return '';
  return '<div class="sec-foot"><span class="sec-status" data-sec-status></span>' +
    '<span class="row" style="margin:0"><button type="button" class="ghost sec-desfazer" data-desfazer-secao="' + id + '" hidden>Desfazer conclusão</button>' +
    '<button type="button" class="act sec-concluir" data-concluir-secao="' + id + '">✓ Concluir seção</button></span></div>';
}
function secaoCard(id, numero, titulo, corpo) {
  const def = C.SECOES.find(x => x.id === id) || {};
  const st = estadoSecao(id), concl = secaoConcluida(id);
  const chaveMin = (draft.uidPosto || draft.id) + ':' + id;
  const minSalvo = db.secoesMinimizadas && (db.secoesMinimizadas[chaveMin] !== undefined ? db.secoesMinimizadas[chaveMin] : db.secoesMinimizadas[id]);
  const min = minSalvo === undefined ? concl : !!minSalvo;
  return '<div class="card' + (concl ? ' sec-concluida' : '') + '" data-secao="' + id + '"><div class="sec-head">' +
    '<h2 data-sec-titulo title="' + (min ? 'Toque para expandir e conferir/editar' : '') + '">' + numero + ' · ' + titulo +
    ' <span class="sec-selo" data-sec-selo' + (concl ? '' : ' hidden') + '>✓ Concluída</span></h2>' +
    '<span class="sec-actions">' +
    (def.essencial ? '' : '<button type="button" class="sec-btn" data-hide-secao="' + id + '" title="Ocultar esta seção nesta área">Ocultar</button>') +
    '<button type="button" class="sec-btn" data-min-secao="' + id + '" aria-expanded="' + (!min) + '" title="' + (min ? 'Expandir' : 'Minimizar') + '">' + (min ? '▸' : '▾') + '</button>' +
    '</span></div>' +
    '<p class="sec-resumo" data-sec-resumo' + (min && st.resumo ? '' : ' hidden') + '>' + esc(st.resumo) + '</p>' +
    '<div class="sec-body"' + (min ? ' hidden' : '') + '>' + corpo + rodapeSecao(id) + '</div></div>';
}
/* Atualiza selo/resumo/rodapé de uma seção no DOM, sem re-renderizar (preserva digitação). */
function pintarSecao(card) {
  if (!card) return;
  const id = card.dataset.secao, st = estadoSecao(id), concl = secaoConcluida(id);
  const body = card.querySelector('.sec-body'), min = body && body.hidden;
  card.classList.toggle('sec-concluida', concl);
  const selo = card.querySelector('[data-sec-selo]'); if (selo) selo.hidden = !concl;
  const resumo = card.querySelector('[data-sec-resumo]');
  if (resumo) { resumo.textContent = st.resumo; resumo.hidden = !(min && st.resumo); }
  const status = card.querySelector('[data-sec-status]');
  if (status) status.innerHTML = concl
    ? (id === 'tubos' ? '<b>✓ Seção concluída — edição bloqueada.</b> Toque no tubo para conferir; para corrigir, toque em “Desfazer conclusão”.' : '<b>✓ Seção concluída.</b> Toque para expandir e conferir; editar qualquer campo reabre a seção.')
    : st.valida ? '<b>Preenchida e válida</b> — pode concluir para minimizar com resumo.'
    : 'Para concluir falta: ' + st.faltando.map(esc).join('; ') + '. <span class="hint">O rascunho salva sozinho, sem travar.</span>';
  const btn = card.querySelector('[data-concluir-secao]');
  if (btn) { btn.hidden = concl; btn.disabled = !st.valida;
    btn.title = st.valida ? 'Concluir e minimizar esta seção' : 'Falta: ' + st.faltando.join('; '); }
  const desf = card.querySelector('[data-desfazer-secao]'); if (desf) desf.hidden = !concl;
}
function pintarProgresso() {
  const el = $('#sec-progresso'); if (!el) return;
  const pr = C.sectionProgress(draft, visAtual(), ctxSecoes());
  el.innerHTML = '<b>Seções concluídas: ' + pr.concluidas + ' de ' + pr.total + '</b>' +
    (pr.pendentes.length ? ' <span class="hint">Ainda abertas: ' +
      pr.pendentes.map(id => esc((C.SECOES.find(x => x.id === id) || {}).nome || id)).join(', ') +
      '. Concluir é organização do preenchimento — salvar o report não exige concluir todas.</span>'
      : ' <span class="hint">Todas as seções visíveis concluídas.</span>');
}
function atualizarEstadosSecoes() {
  document.querySelectorAll('#tab-montar [data-secao]').forEach(pintarSecao);
  pintarProgresso();
}
function concluirSecao(id) {
  const st = estadoSecao(id);
  if (!st.valida) return toast('Para concluir falta: ' + st.faltando.join('; '));
  draft.secoesConcluidas = draft.secoesConcluidas || {};
  draft.parametros = draft.parametros || []; draft.tubos = draft.tubos || []; draft.recebimentos = draft.recebimentos || [];
  draft.secoesConcluidas[id] = true;
  db.secoesMinimizadas = db.secoesMinimizadas || {}; db.secoesMinimizadas[(draft.uidPosto || draft.id) + ':' + id] = true;
  persistDraft();
  const card = document.querySelector('[data-secao="' + id + '"]');
  if (card) { const body = card.querySelector('.sec-body'); if (body) body.hidden = true;
    const b = card.querySelector('[data-min-secao]');
    if (b) { b.textContent = '▸'; b.setAttribute('aria-expanded', 'false'); b.title = 'Expandir'; } }
  if (id === 'tubos') { refresh(); toast('Seção concluída — edição dos tubos bloqueada.'); return; }
  atualizarEstadosSecoes();
  toast('Seção concluída.');
}

/* ---------- Relatório final / e-mail padrão flash report ---------- */
function reportsConsolidados(selecao) {
  /* v39: duas saídas — turno (todos os postos) ou individual (um posto),
     sem alterar os dados do turno. */
  return C.selecionarPostosSaida(turnoDoDraft(), selecao);
}
function postoIndividualSelecionado() {
  const sel = document.querySelector('#saida-posto-individual');
  return sel ? sel.value : String(finalPostoIndice || 0);
}
function ncsDoReport(r) {
  return (db && db.ncs || []).filter(nc => nc.data === r.data &&
    nc.planta === r.planta && nc.posto === r.posto);
}
/* NCs de todos os postos do turno (vínculo direto ou data+planta+posto). */
function ncsDoTurno(turno) {
  const postos = C.expandirPostos([turno]);
  const vistos = new Set(), out = [];
  (db && db.ncs || []).forEach(nc => {
    const doTurno = (nc.turnoId && turno && nc.turnoId === turno.id) ||
      postos.some(p => nc.data === p.data && nc.planta === p.planta && nc.posto === p.posto);
    const chave = nc.id || nc.numero || JSON.stringify(nc);
    if (doTurno && !vistos.has(chave)) { vistos.add(chave); out.push(nc); }
  });
  return out;
}
/* Geral vigente do rascunho: editado prevalece; senão compila dos postos. */
function geralDoDraft() {
  const turno = turnoDoDraft();
  return C.geralTurnoDe(turno, ncsDoTurno(turno));
}
function campoGeral(k, label) {
  const geral = geralDoDraft();
  const preset = C.SEM_NO_TURNO[k], rotuloPreset = (C.BOTOES_SEM_NO_TURNO || {})[k];
  const descricao = C.DESCRICOES_CAMPOS[k];
  return '<label>' + label + (descricao ? '<span class="campo-desc">' + esc(descricao) + '</span>' : '') +
    '<textarea id="g-' + k + '" data-geral-campo="' + k + '">' + esc(geral[k]) + '</textarea>' +
    (preset ? '<button type="button" class="preset-sem" data-preset-geral="' + k +
      '" title="' + esc(preset) + '">' + esc(rotuloPreset) + '</button>' : '') + '</label>';
}
/* v40 híbrido: seção Geral do turno, compilada dos postos e editável. */
function geralTurnoCard(numero) {
  const geral = geralDoDraft();
  const reg = geral.registroUIM;
  const baixadas = C.pendenciasResolvidasTubos(tubosDoTurnoDraft());
  return '<div class="card geral-turno"><h2>' + numero + ' · Geral do turno</h2>' +
  '<p class="hint"><b>Preenchido automaticamente</b> com o que foi lançado nos postos — <b>só confira</b>. ' +
  'Você não precisa preencher nada aqui; edite apenas se quiser corrigir alguma frase.</p>' +
  (baixadas.length
    ? '<div class="pendencia-baixada">✓ Pendência baixada: ' +
      baixadas.map(b => 'tubo <b>' + esc(b.numero) + '</b> foi ' +
        esc(b.situacaoFinal.toLowerCase())).join('; ') +
      ' — saiu das pendências do Geral; o histórico fica preservado nos postos.</div>'
    : '') +
  '<div class="grid">' +
  campoGeral('resumo', 'Resumo do turno') + campoGeral('ocorrencias', 'Ocorrências do turno') +
  campoGeral('ncs', 'Não conformidades do turno') +
  campoGeral('paradas', 'Paradas') + campoGeral('seguranca', 'Segurança') +
  campoGeral('pendencias', 'Pendências (passagem de turno)') + '</div>' +
  '<div class="grid"><label>Situação do Registro no UIM (turno)<select id="g-uim-status" data-geral-uim="status">' +
  '<option value="">Selecionar…</option>' +
  C.REGISTRO_UIM_OPCOES.map(o => '<option value="' + o.id + '"' +
    (reg.status === o.id ? ' selected' : '') + '>' + o.nome + '</option>').join('') + '</select></label>' +
  '<label>Observação do UIM (turno)<input id="g-uim-observacao" data-geral-uim="observacao" value="' +
  esc(reg.observacao) + '" placeholder="' + (reg.status === 'nao_registrado'
    ? 'Por que não foi registrado no UIM?' : 'Algo relevante sobre o registro') + '"></label></div>' +
  '<div class="row"><button type="button" class="act" id="btn-compilar-geral">Gerar/atualizar compilação do turno</button></div></div>';
}
/* Captura o Geral exibido como edição manual (preserva o resto compilado). */
function capturarGeralEditado() {
  const geral = geralDoDraft();
  document.querySelectorAll('[data-geral-campo]').forEach(ta => { geral[ta.dataset.geralCampo] = ta.value; });
  document.querySelectorAll('[data-geral-uim]').forEach(el => { geral.registroUIM[el.dataset.geralUim] = el.value; });
  geral.editado = true;
  turnoDraft.geralTurno = geral;
  persistDraft();
  return geral;
}
const TOM_CSS = { verde:'#006633', vermelho:'#c1270b', marrom:'#8a5a00',
  cinza:'#52677a', preto:'#333', roxo:'#660066', teal:'#006b6b', outra:'#7b341e' };
function iconeHtml(status) {
  if (!status || status === 'nao_aplicavel') return '';
  const simbolo = { conforme:'✓', nao_conforme:'✕', pendente:'!' }[status] || '';
  return '<span class="flash-icone i-' + status + '" title="' +
    esc(C.labelStatus(status)) + '">' + simbolo + '</span>';
}
function secaoFlash(numero, titulo, cor, corpo) {
  return '<div class="flash-secao"><span class="flash-num" style="background:' + cor + '">' +
    numero + '</span><h4>' + esc(titulo) + '</h4></div>' + corpo;
}
function bulletsHtml(lista, cor) {
  return '<ul class="flash-bullets" style="--bullet:' + cor + '">' +
    (lista && lista.length ? lista : ['Não preenchido.'])
      .map(b => '<li>' + esc(b) + '</li>').join('') + '</ul>';
}
/* Prévia em folha A4, mesmo padrão visual do PDF de referência do flash report. */
function relatorioHtml(r, completo, modeloPronto, contadorSecoes) {
  const m = modeloPronto || C.flashModel(r, { completo, ncs: ncsDoReport(r) });
  /* v54: numeração sequencial sem pular (sem 1B/2B), contínua entre o
     Geral do turno e o bloco detalhado de cada posto. */
  const contador = contadorSecoes || { n: 1 };
  const proxSecao = () => String(contador.n++);
  const continuaTurno = !!(m.detalhePostoTurno || m.continuaTurno) && contador.n > 1;
  let h = '<article class="flash-sheet' + (continuaTurno ? ' flash-detalhe-turno' : '') + '">' +
    (continuaTurno ? '' : '<div class="flash-stripe"><i></i><i></i><i></i><i></i><i></i></div>' +
    '<div class="flash-head"><div><div class="flash-titulo">FLASH REPORT</div>' +
    '<div class="flash-sub">Verificação e Controle</div></div>' +
    '<div class="flash-head-dir"><div class="flash-turno">' + esc(m.turno) + '</div>' +
    '<div class="flash-data">' + esc(m.data) + '</div></div></div>' +
    '<table class="flash-quadro"><tbody>' +
    m.campos.map(([rotulo, valor]) => '<tr><th>' + esc(rotulo) + '</th><td>' + esc(valor) + '</td></tr>').join('') +
    '</tbody></table>') ;
  if (!continuaTurno && m.status.length) h += '<div class="flash-status">' + m.status.map(s =>
    '<div style="border-top-color:' + TOM_CSS[s.tom] + '"><span>' + esc(s.rotulo) + '</span>' +
    '<b style="color:' + TOM_CSS[s.tom] + '">' + esc(s.valor) + '</b></div>').join('') + '</div>';
  if (m.detalhePostoTurno) h += secaoFlash(proxSecao(),
    'DETALHE DO POSTO ' + ((m.postoIndice || 0) + 1) + ' DE ' +
    (m.totalPostosTurno || 1) + ' — ' + String(m.postoNome || 'POSTO').toUpperCase(),
    '#006b6b', '<p class="flash-justificado">' +
    esc((m.postoTitulo || m.postoNome || 'Posto') +
      (m.shiftLeader ? ' · Shift Leader: ' + m.shiftLeader : '') +
      ' — verificações realizadas (matriz e detalhe), matéria-prima, ' +
      'inspetores e instrumentos deste posto.') + '</p>');
  if (!m.somenteFechamento && m.resumo) h += secaoFlash(proxSecao(), m.resumoTitulo || 'RESUMO', '#0b3d66',
    '<p class="flash-justificado">' + esc(m.resumo).replace(/\n/g, '<br>') + '</p>');
  if (!m.somenteFechamento && m.materiaPrima.length) { const comPosto = m.materiaPrima.some(mp => mp.especificaPosto);
    h += secaoFlash(proxSecao(), 'MATÉRIA-PRIMA', '#006b6b',
    '<table class="flash-tabela"><thead><tr><th>Produto</th><th>Lote</th><th>Fabricante</th><th>Data e hora</th>' +
    (comPosto ? '<th>Posto</th>' : '') + '</tr></thead><tbody>' +
    m.materiaPrima.map(mp => '<tr><td>' + esc(mp.produto + (mp.obs ? ' — ' + mp.obs : '')) + '</td><td>' +
      esc(mp.lote) + '</td><td>' + esc(mp.fabricante) + '</td><td>' + esc(mp.dataHora) + '</td>' +
      (comPosto ? '<td>' + esc(mp.posto) + '</td>' : '') + '</tr>' +
      (mp.trocas || []).map(t => '<tr class="flash-mp-troca"><td colspan="' +
        (comPosto ? 5 : 4) + '">' + esc(t) + '</td></tr>').join('')).join('') +
    '</tbody></table>'); }
  if (!m.somenteFechamento && m.verificacoes) {
    const v = m.verificacoes;
    let corpo = '<p class="flash-contagem">' + esc(v.linha) + '</p>';
    if (v.itens.length) {
      corpo += '<div class="flash-legenda"><div class="flash-legenda-icones">' +
        iconeHtml('conforme') + '<b>Conforme</b>' + iconeHtml('nao_conforme') + '<b>Não conforme</b>' +
        iconeHtml('pendente') + '<b>Pendente</b>' +
        '<span class="flash-traco-na" title="Não aplicável">—</span><b>Não aplicável</b></div>' +
        '<p>' + v.itens.map(i => esc(i.abrev) + ' = ' + esc(i.nome) +
          (i.unidade ? ' (' + esc(i.unidade) + ')' : '')).join(' · ') + '</p>' +
        '<p class="flash-nota-teal">Valor lançado aparece ao lado do ícone; a unidade vai no cabeçalho da coluna.</p>' +
        '<p class="flash-nota-marrom">PENDENTE = aguardando retorno ou definição; descrição completa no detalhe.</p>' +
        '<p class="flash-nota-cinza">NÃO ACOMPANHADO = liberação não acompanhada, sem inspeção.</p></div>' +
        '<table class="flash-tabela flash-matriz"><thead><tr><th>TUBO</th>' +
        v.itens.map(i => '<th title="' + esc(i.nome + (i.unidade ? ' (' + i.unidade + ')' : '')) + '">' +
          esc(i.abrev) + (i.unidade
            ? '<span class="flash-matriz-unidade">(' + esc(i.unidade) + ')</span>' : '') + '</th>').join('') +
        '</tr></thead><tbody>' +
        v.grupos.map(g => '<tr class="flash-grupo"><td colspan="' + (v.itens.length + 1) +
          '" style="border-left-color:' + TOM_CSS[g.cor] + ';color:' + TOM_CSS[g.cor] + '">' +
          esc(g.rotulo) + ' (' + g.tubos.length + ')</td></tr>' +
          g.tubos.map(t => '<tr><td class="flash-tubo">' +
            (t.selo ? '<span class="flash-selo-situacao" style="background:' +
              (TOM_CSS[t.seloCor] || TOM_CSS.outra) + '">' + esc(t.selo) + '</span> ' : '') +
            esc(t.numero) + '</td>' +
            (t.mesclado
              ? '<td colspan="' + v.itens.length + '" class="flash-mesclado" style="color:' +
                TOM_CSS[g.cor] + '">' + esc(t.mesclado) + '</td>'
              : t.celulas.map(c => '<td class="flash-cel-icone">' +
                  (c.naoAplicavel
                    ? '<span class="flash-traco-na" title="' +
                      (c.semRegistro ? 'Sem registro neste tubo' : 'Não aplicável') + '">—</span>'
                    : (c.valorMatriz
                        ? '<span class="flash-cel-status-valor">' + iconeHtml(c.status) +
                          '<span class="flash-cel-valor" title="' +
                          esc(c.valorCompleto || c.valorMatriz) + '">' + esc(c.valorMatriz) + '</span></span>'
                        : iconeHtml(c.status))) +
                  '</td>').join('')) +
            '</tr>').join('')).join('') +
        '</tbody></table>';
    }
    /* v82: sem inspeções cadastradas não há matriz, mas os tubos
       verificados aparecem em lista por situação (liberados inclusive). */
    else if (v.grupos && v.grupos.length) {
      corpo += '<div class="flash-detalhe-titulo">TUBOS VERIFICADOS</div>' +
        '<table class="flash-tabela flash-tubos-lista"><thead><tr><th>Tubo</th>' +
        '<th>Situação</th><th>Motivo / disposição</th></tr></thead><tbody>' +
        v.grupos.map(g => '<tr class="flash-grupo"><td colspan="3" ' +
          'style="border-left-color:' + TOM_CSS[g.cor] + ';color:' + TOM_CSS[g.cor] + '">' +
          esc(g.rotulo) + ' (' + g.tubos.length + ')</td></tr>' +
          g.tubos.map(t => '<tr><td class="flash-tubo">' +
            (t.selo ? '<span class="flash-selo-situacao" style="background:' +
              (TOM_CSS[t.seloCor] || TOM_CSS.outra) + '">' + esc(t.selo) + '</span> ' : '') +
            esc(t.numero) + '</td>' +
            '<td><b style="color:' + TOM_CSS[g.cor] + '">' + esc(t.situacao) + '</b></td>' +
            '<td>' + esc(t.motivo || '—') + '</td></tr>').join('')).join('') +
        '</tbody></table>';
    }
    if (v.tipo === 'parametros') {
      corpo += '<table class="flash-tabela"><thead><tr><th>Parâmetro</th><th>Valor</th>' +
        '<th>Status</th></tr></thead><tbody>' +
        (v.parametros.length ? v.parametros.map(c => '<tr><td>' + esc(c.nomeComUnidade || c.nome) +
          (c.faixa ? '<br><small>' + esc(c.faixa) + '</small>' : '') + '</td><td>' +
          (c.alertaFaixa ? '<b>' + esc(c.alertaFaixa) + '</b>' : esc(c.valorSemUnidade !== undefined ? c.valorSemUnidade : c.valor)) +
          '</td><td>' +
          (c.status ? iconeHtml(c.status) + ' <b>' + esc(c.statusLabel) + '</b>' : '') +
          '</td></tr>').join('')
          : '<tr><td colspan="3">Nenhum parâmetro no checklist do posto.</td></tr>') +
        '</tbody></table>';
    }
    if (v.recebimentos.length) corpo += '<table class="flash-tabela"><thead><tr><th>Produto / insumo</th>' +
      '<th>Fornecedor</th><th>Lote</th><th>Qtd.</th><th>Resultado</th><th>Motivo</th></tr></thead><tbody>' +
      v.recebimentos.map(x => '<tr><td>' + esc(x.produto + (x.certificado ? ' — cert. ' + x.certificado : '')) +
        '</td><td>' + esc(x.fornecedor) + '</td><td>' + esc(x.lote) + '</td><td>' + esc(x.quantidade) +
        '</td><td><b>' + esc(x.resultado) + '</b></td><td>' + esc(x.motivo) + '</td></tr>').join('') +
      '</tbody></table>';
    if ((v.medicoesCalculadas || []).length) corpo +=
      '<div class="flash-detalhe-titulo">MEDIÇÕES CALCULADAS</div>' +
      '<table class="flash-tabela"><thead><tr><th>Origem</th><th>Item</th><th>Resultado</th><th>Status</th></tr></thead><tbody>' +
      v.medicoesCalculadas.map(l => '<tr><td>' + esc(l.origem) + '</td><td>' + esc(l.nomeComUnidade || l.nome) +
        (l.faixa ? '<br><small>' + esc(l.faixa) + '</small>' : '') +
        '</td><td>' + (l.alertaFaixa ? '<b>' + esc(l.alertaFaixa) + '</b>'
          : esc(l.valorSemUnidade !== undefined ? l.valorSemUnidade : l.valor)) +
        '</td><td>' + esc(l.statusLabel || '') + '</td></tr>').join('') + '</tbody></table>';
    if (v.detalhe.length) corpo += '<div class="flash-detalhe-titulo">DETALHE — PENDENTES, NÃO CONFORMES, NÃO ACOMPANHADOS, CP E OUTRAS SITUAÇÕES</div>' +
      '<table class="flash-tabela flash-detalhe"><thead><tr><th>' + (v.tipo === 'parametros' ? 'Posto' : 'Tubo') + '</th><th>Item</th><th>Status</th>' +
      '<th>Disposição / motivo / observação</th></tr></thead><tbody>' +
      v.detalhe.map(d => {
        const cor = d.status === 'Corte de Compressão' ? TOM_CSS.roxo
          : d.status === 'Retrabalhado' ? TOM_CSS.teal
          : C.ehSituacaoPersonalizada(d.status) ? TOM_CSS.outra
          : /pendente/i.test(d.status) ? TOM_CSS.marrom
          : /não acompanhado/i.test(d.status) ? TOM_CSS.cinza : TOM_CSS.vermelho;
        return '<tr><td>' + esc(d.tubo) + '</td><td>' + esc(d.item) + '</td>' +
          '<td><b style="color:' + cor + '">' + esc(d.status) + '</b></td>' +
          '<td style="color:' + cor + '">' + esc(d.disposicao) + '</td></tr>';
      }).join('') + '</tbody></table>';
    h += secaoFlash(proxSecao(), 'VERIFICAÇÕES REALIZADAS' + (v.posto ? ' — ' + v.posto.toUpperCase() : ''),
      '#006b6b', corpo);
  }
  if (!m.somenteFechamento && ((m.inspetores || []).length || (m.instrumentos || []).length)) h += secaoFlash(proxSecao(),
    'INSPETORES E INSTRUMENTOS DO POSTO', '#006b6b',
    ((m.inspetores || []).length ? '<div class="flash-detalhe-titulo">INSPETORES</div>' +
      '<table class="flash-tabela"><thead><tr><th>Nome</th><th>Matrícula</th></tr></thead><tbody>' +
      m.inspetores.map(i => '<tr><td>' + esc(typeof i === 'string' ? i : i.nome) + '</td><td>' +
        esc(typeof i === 'string' ? '' : i.matricula) + '</td></tr>').join('') + '</tbody></table>' : '') +
    ((m.instrumentos || []).length ? '<div class="flash-detalhe-titulo" style="margin-top:18px">INSTRUMENTOS</div>' +
      '<table class="flash-tabela"><thead><tr><th>Nome</th><th>Código</th><th>Validade da calibração</th><th>Status</th></tr></thead><tbody>' +
      m.instrumentos.map(i => '<tr><td>' + esc(typeof i === 'string' ? i : i.nome) + '</td><td>' +
        esc(typeof i === 'string' ? '' : i.codigo) + '</td><td>' +
        esc(typeof i === 'string' ? '' : i.validadeCalibracao) + '</td><td><b>' +
        esc(typeof i === 'string' ? '' : i.status) + '</b></td></tr>').join('') + '</tbody></table>' : ''));
  if (!m.somenteFechamento && m.descricao.length) h += secaoFlash(proxSecao(), m.descricaoTitulo || 'POSTOS VERIFICADOS NESTE TURNO', '#0b3d66',
    m.descricao.map(l => '<p class="flash-justificado">' + esc(l) + '</p>').join(''));
  /* v55: fechamento uma única vez no fim do PDF/prévia do turno. */
  if (!m.semFechamento) {
    h += secaoFlash(proxSecao(), 'OCORRÊNCIAS / NÃO CONFORMIDADES', '#c1270b', bulletsHtml(m.ocorrencias, '#c1270b'));
    h += secaoFlash(proxSecao(), 'PARADAS', '#f59a00', bulletsHtml(m.paradas, '#f59a00'));
    h += secaoFlash(proxSecao(), 'SEGURANÇA', '#006633', bulletsHtml(m.seguranca, '#006633'));
    h += secaoFlash(proxSecao(), 'PENDÊNCIAS / PASSAGEM DE TURNO', '#660066',
      bulletsHtml(m.pendencias.length ? m.pendencias : ['Sem pendências.'], '#660066'));
  }
  if (!m.semFechamento && m.uimDetalhe) h += secaoFlash(proxSecao(), 'REGISTRO NO UIM', '#000099',
    '<p class="flash-uim" style="color:' + TOM_CSS[m.uimTom] + '"><span class="flash-icone ' +
    (m.uimStatus === 'registrado' ? 'i-conforme' : m.uimStatus === 'nao_aplicavel' ? 'i-nao_aplicavel' : 'i-pendente') + '">' +
    (m.uimStatus === 'registrado' ? '✓' : m.uimStatus === 'nao_aplicavel' ? '—' : '!') + '</span> ' +
    esc(m.uimDetalhe) + '</p>');
  if (m.fotos.length) {
    const grupoFotos = (titulo, lista) => lista && lista.length
      ? '<div class="flash-detalhe-titulo">' + titulo + '</div>' +
        '<div class="flash-fotos">' + lista.map(f =>
          '<figure><img src="' + f.src + '" alt="' + esc(f.legenda) + '"><figcaption>' +
          esc(f.legenda) + '</figcaption></figure>').join('') + '</div>' : '';
    const vinculadas = m.fotosVinculadas || C.agruparFotos(m.fotos).vinculadas;
    const gerais = m.fotosGerais || C.agruparFotos(m.fotos).gerais;
    h += secaoFlash(proxSecao(), 'FOTOS DE EVIDÊNCIA', '#cc0066',
      grupoFotos('VINCULADAS — RASTREABILIDADE (INSPEÇÃO / TUBO / SITUAÇÃO)', vinculadas) +
      grupoFotos('GERAIS DO POSTO', gerais));
  }
  else if (!completo && m.fotosTotal) h += '<p class="hint">' + m.fotosTotal +
    ' foto(s) entram no PDF.</p>';
  if (m.assinatura) h += '<div class="flash-assinatura"><b>' + esc(m.assinatura) +
    '</b><span>Verificação e Controle</span></div>';
  if (!continuaTurno) h += '<div class="flash-rodape"><div class="flash-stripe"><i></i><i></i><i></i><i></i><i></i></div>' +
    '<span>Flash Report — Verificação e Controle · DPV criado e desenvolvido por Gustavo Thomazzo Garcia</span></div>';
  h += '</article>';
  return '<div class="flash-scroll">' + h + '</div>';
}
/* v51: Finalizar report — 3 escolhas grandes, prévia simples do que vai
   sair e só então PDF/copiar dentro da escolha. Sem parede de botões. */
let finalEscolha = null, finalPostoIndice = null, finalPreviaCanal = 'whatsapp';
function previaSaidaHtml(escopo, indice) {
  const turno = turnoDoDraft();
  const previa = C.previaSaida(turno, escopo, indice);
  /* Prévia = texto exato copiado, do rascunho atual (antes de salvar):
     o mesmo consolidatedText dos botões Copiar WhatsApp/e-mail. */
  const textoExato = C.previaTextoExato(turno, escopo, indice, finalPreviaCanal,
    { ncs: ncsDoTurno(turno) });
  const canalBtn = (id, label) => '<button type="button" class="ghost' +
    (finalPreviaCanal === id ? ' chip-on' : '') + '" data-previa-canal="' + id +
    '" aria-pressed="' + (finalPreviaCanal === id) + '">' + label + '</button>';
  return '<div class="previa-saida" data-previa-saida="' + escopo + '">' +
    '<h4>' + esc(previa.titulo) + '</h4><ul>' +
    previa.linhas.map(l => '<li>' + esc(l) + '</li>').join('') + '</ul>' +
    '<p class="hint"><b>Texto exato que será copiado</b> (do rascunho atual, antes de salvar). ' +
    'Confira aqui: copiar WhatsApp/e-mail copia exatamente este texto' +
    (finalPreviaCanal === 'email'
      ? ' — no e-mail, colando com tabelas o conteúdo é o mesmo, só formatado.' : '.') + '</p>' +
    '<div class="row">' + canalBtn('whatsapp', 'Prévia WhatsApp') +
    canalBtn('email', 'Prévia e-mail') + '</div>' +
    '<pre class="email previa-texto-exato" id="previa-texto-exato">' +
    esc(textoExato) + '</pre></div>';
}
function secaoFinalHtml() {
  const lista = turnoDraft ? turnoDraft.postos : [draft];
  const ativo = Math.max(0, lista.indexOf(draft));
  if (finalPostoIndice === null || !lista[finalPostoIndice]) finalPostoIndice = ativo;
  const opcoesPosto = lista.map((p, i) =>
    '<option value="' + i + '"' + (i === finalPostoIndice ? ' selected' : '') + '>' +
    (i + 1) + '. ' + esc(nomePostoDraft(p)) + '</option>').join('');
  const escolha = (id, titulo, sub) =>
    '<button type="button" class="final-escolha' + (finalEscolha === id ? ' on' : '') +
    '" data-final-escolha="' + id + '" aria-pressed="' + (finalEscolha === id) + '">' +
    '<b>' + titulo + '</b><span>' + sub + '</span></button>';
  let painel = '';
  if (finalEscolha === 'turno') {
    painel = '<div class="saida-bloco"><h3>Enviar report do turno</h3>' +
      '<p class="hint">Report do turno — todos os postos (' + lista.length +
      '), abrindo com o <b>Geral do turno</b> compilado e depois o detalhe de cada posto.</p>' +
      previaSaidaHtml('turno') +
      '<div class="final-acoes">' +
      '<button class="alt" id="btn-pdf">PDF do turno</button>' +
      '<button class="ghost" id="btn-pdf-abrir">Abrir PDF em outra aba</button>' +
      '<button class="ghost" id="btn-email">Copiar e-mail do turno</button>' +
      '<button class="ghost" id="btn-whats">Copiar WhatsApp do turno</button></div></div>';
  } else if (finalEscolha === 'posto') {
    painel = '<div class="saida-bloco"><h3>Enviar só este posto</h3>' +
      '<p class="hint">Report individual por posto: sai só o posto escolhido, como um flash report individual deste turno. Os dados do turno não mudam.</p>' +
      '<label>Posto do report individual<select id="saida-posto-individual">' + opcoesPosto + '</select></label>' +
      '<div id="previa-posto">' + previaSaidaHtml('posto', finalPostoIndice) + '</div>' +
      '<div class="final-acoes">' +
      '<button class="alt" id="btn-pdf-individual">PDF individual</button>' +
      '<button class="ghost" id="btn-pdf-individual-abrir">Abrir PDF em outra aba</button>' +
      '<button class="ghost" id="btn-email-individual">Copiar e-mail individual</button>' +
      '<button class="ghost" id="btn-whats-individual">Copiar WhatsApp individual</button></div></div>';
  } else if (finalEscolha === 'salvar') {
    painel = '<div class="saida-bloco"><h3>Salvar e fechar</h3>' +
      '<p class="hint">Salvar report guarda o turno inteiro (todos os postos) no Histórico e alimenta a Consulta e Análise. ' +
      'Salvar rascunho guarda o preenchimento para continuar depois, sem fechar o turno.</p>' +
      '<div class="rascunho-bar"><span class="rascunho-status" data-rascunho-status role="status">' +
      esc(textoStatusRascunho()) + '</span></div>' +
      '<div class="final-acoes">' +
      '<button class="act" id="btn-salvar">Salvar report do turno e fechar</button>' +
      '<button type="button" class="ghost" id="btn-salvar-rascunho-final">Salvar rascunho e continuar depois</button>' +
      '<button type="button" class="ghost" id="add-posto-turno-final">+ Adicionar outro posto neste turno</button>' +
      '<button class="ghost btn-discreto" id="btn-novo">Novo report de turno</button></div></div>';
  }
  return '<p id="sec-progresso" style="margin:0 0 6px"></p><div id="erros"></div>' +
  '<p class="hint"><b>Finalizar report</b> — turno com ' + lista.length + ' posto(s): ' +
  lista.map((p, i) => (i + 1) + '. ' + esc(nomePostoDraft(p))).join(' · ') +
  '. Escolha uma das três opções:</p>' +
  '<div class="final-escolhas">' +
  escolha('turno', '1 · Enviar report do turno', 'Todos os postos, com o Geral compilado') +
  escolha('posto', '2 · Enviar só este posto', 'Um posto só, individual') +
  escolha('salvar', '3 · Salvar e fechar', 'Guardar o turno ou o rascunho') +
  '</div>' + painel;
}

/* Checklist do posto: escrever itens ou importar Excel/CSV localmente.
   Prévia editável antes de salvar; nada sai do aparelho. */
function checklistDestinoPadrao() {
  const a = area(), p = planta(), s = posto();
  return a && p && s ? { areaId: a.id, plantaId: p.id, postoId: s.id } : null;
}
function postoChecklistSelecionado() {
  const d = checklistDestino || checklistDestinoPadrao();
  if (!d) return null;
  const a = db.estrutura.find(x => x.id === d.areaId);
  const p = a && a.plantas.find(x => x.id === d.plantaId);
  const s = p && p.postos.find(x => x.id === d.postoId);
  return a && p && s ? { area: a, planta: p, posto: s } : null;
}
function checklistCard() {
  if (!checklistAberto) return '';
  const prev = checklistPreview;
  const destino = postoChecklistSelecionado();
  const opcoes = db.estrutura.map(a => {
    const itens = a.plantas.flatMap(p => p.postos.map(s => {
      const valor = [a.id, p.id, s.id].map(encodeURIComponent).join('|');
      const selecionado = destino && destino.area.id === a.id &&
        destino.planta.id === p.id && destino.posto.id === s.id;
      return '<option value="' + valor + '"' + (selecionado ? ' selected' : '') + '>' +
        esc(p.nome + ' — ' + s.nome) + '</option>';
    })).join('');
    return itens ? '<optgroup label="' + esc(a.nome) + '">' + itens + '</optgroup>' : '';
  }).join('');
  return '<div class="checklist-editor"><h3>Adicionar Inspeções / Check List</h3>' +
    '<label>1. Escolha o posto / atividade<select id="check-posto">' +
    (opcoes || '<option value="">— cadastre um posto primeiro —</option>') + '</select></label>' +
    '<label>Checklist de outro posto' +
    campoRecentesHtml('id="check-salvo" placeholder="Ou escreva abaixo"', dadosSalvos().checklists.map(c => c.rotulo)) + '</label>' +
    '<p class="hint">O posto atual já vem selecionado; troque se as inspeções forem para outro posto. ' +
    'Depois escreva uma inspeção por linha, no modelo <b>Item;Unidade;Mínimo;Máximo</b> ' +
    '(unidade e faixa opcionais), ou importe um arquivo Excel (.xlsx) ou CSV com essas colunas. ' +
    'A <b>faixa</b> vale para todas as inspeções: valor fora dela acende alerta e sugere Não conforme, ' +
    'sem decidir nem travar. Confira e edite a prévia antes de salvar — itens repetidos não duplicam ' +
    '(a faixa é atualizada) e entram só no posto escolhido.</p>' +
    '<label>2. Itens do checklist<textarea id="check-texto" placeholder="Item;Unidade;Mínimo;Máximo&#10;Luminosidade;lux&#10;Visual da superfície&#10;Espessura;mm;10;12">' +
    esc(checklistTexto || (prev && prev.texto ? prev.texto : '')) + '</textarea></label>' +
    '<div class="row"><button type="button" class="ghost" id="check-previa">Ver prévia</button>' +
    '<label class="ghost" style="padding:11px 14px;border-radius:10px;cursor:pointer">Importar Excel / CSV' +
    '<input type="file" id="check-arquivo" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></label>' +
    '<button type="button" class="ghost" id="check-modelo">Baixar modelo CSV</button></div>' +
    (prev ? '<h3>3. Prévia editável (' + prev.itens.length + ' item(ns))' +
      (destino ? ' para ' + esc(destino.posto.nome) : '') + '</h3>' +
      (prev.itens.length ? prev.itens.map((it, i) =>
        '<div class="check-linha check-previa-linha"><span class="check-titulo"><input data-check-nome="' + i +
        '" value="' + esc(it.nome) + '" aria-label="Item"></span>' +
        '<span class="uni"><input data-check-unidade="' + i + '" value="' + esc(it.unidade || '') +
        '" placeholder="unid." aria-label="Unidade"></span>' +
        '<span class="faixa-campo"><input data-check-faixa-min="' + i + '" value="' + esc(it.faixaMin || '') +
        '" placeholder="mín." inputmode="decimal" aria-label="Faixa mínima de ' + esc(it.nome) + '"></span>' +
        '<span class="faixa-campo"><input data-check-faixa-max="' + i + '" value="' + esc(it.faixaMax || '') +
        '" placeholder="máx." inputmode="decimal" aria-label="Faixa máxima de ' + esc(it.nome) + '"></span>' +
        '<button type="button" class="danger" data-check-del="' + i + '">remover</button></div>').join('')
        : '<p class="hint">Nenhum item reconhecido. Confira o modelo Item;Unidade;Mínimo;Máximo.</p>') +
      '<div class="row"><button type="button" class="act" id="check-salvar">Salvar inspeções' +
      (destino ? ' em ' + esc(destino.posto.nome) : ' no posto') + '</button>' +
      '<button type="button" class="ghost" id="check-cancelar">Cancelar</button></div>'
      : '') + '</div>';
}
/* XLSX = ZIP de XMLs: leitura local com DecompressionStream, sem rede/biblioteca. */
async function lerXlsxLocal(arquivo) {
  const buf = new Uint8Array(await arquivo.arrayBuffer());
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--)
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('arquivo inválido');
  const total = dv.getUint16(eocd + 10, true), inicio = dv.getUint32(eocd + 16, true);
  const entradas = {}; let pos = inicio;
  for (let n = 0; n < total; n++) {
    if (dv.getUint32(pos, true) !== 0x02014b50) break;
    const metodo = dv.getUint16(pos + 10, true), tam = dv.getUint32(pos + 20, true);
    const nomeTam = dv.getUint16(pos + 28, true), extraTam = dv.getUint16(pos + 30, true),
          comentTam = dv.getUint16(pos + 32, true), local = dv.getUint32(pos + 42, true);
    const nome = new TextDecoder().decode(buf.slice(pos + 46, pos + 46 + nomeTam));
    entradas[nome] = { metodo, tam, local };
    pos += 46 + nomeTam + extraTam + comentTam;
  }
  async function extrair(nome) {
    const e = entradas[nome]; if (!e) return '';
    const nomeTam = dv.getUint16(e.local + 26, true), extraTam = dv.getUint16(e.local + 28, true);
    const dados = buf.slice(e.local + 30 + nomeTam + extraTam, e.local + 30 + nomeTam + extraTam + e.tam);
    if (e.metodo === 0) return new TextDecoder().decode(dados);
    if (e.metodo !== 8 || typeof DecompressionStream === 'undefined')
      throw new Error('Excel não suportado neste navegador; salve como CSV e importe.');
    const stream = new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return await new Response(stream).text();
  }
  const shared = C.extrairSharedStrings(await extrair('xl/sharedStrings.xml'));
  const folhas = Object.keys(entradas).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort();
  if (!folhas.length) throw new Error('planilha sem folha de dados');
  return C.itensDeLinhasPlanilha(C.extrairLinhasPlanilha(await extrair(folhas[0]), shared));
}
async function importarChecklistArquivo(arquivo) {
  const nome = (arquivo.name || '').toLowerCase();
  if (nome.endsWith('.csv')) return C.parseChecklistText(await arquivo.text());
  if (nome.endsWith('.xlsx')) return lerXlsxLocal(arquivo);
  throw new Error('Use arquivo .xlsx ou .csv.');
}
/* v37: plantas/locais editáveis em todas as áreas (adicionar/renomear/remover),
   igual posto/checklist. Reports antigos preservados: remover só tira da
   estrutura atual; planta com postos exige confirmação nomeando os postos. */
function rotuloPlantaArea(ar) { return C.rotuloPlanta(ar); }
function ajustarContextoAposEstrutura(areaId) {
  const ar = db.estrutura.find(x => x.id === draft.areaId) || db.estrutura[0];
  if (!ar) return;
  draft.areaId = ar.id;
  const pl = (ar.plantas || []).find(x => x.id === draft.plantaId) || (ar.plantas || [])[0] || null;
  draft.plantaId = pl ? pl.id : '';
  const st = pl && (pl.postos || []).find(x => x.id === draft.postoId);
  draft.postoId = st ? st.id : ((pl && pl.postos && pl.postos[0]) ? pl.postos[0].id : '');
  if (checklistDestino && !db.estrutura.some(a => a.id === checklistDestino.areaId &&
      (a.plantas || []).some(p => p.id === checklistDestino.plantaId &&
        (p.postos || []).some(s => s.id === checklistDestino.postoId)))) {
    checklistDestino = null; checklistPreview = null; checklistTexto = ''; checklistAberto = false;
  }
  void areaId;
}
function cadastrarPlantaUI(areaId) {
  const ar = db.estrutura.find(x => x.id === areaId) || area();
  const rotulo = rotuloPlantaArea(ar);
  const exemplo = ar.id === 'cofi' ? 'Pátio 1, Berço 3, PQL'
    : ar.id === 'recebimento' ? 'Almoxarifado, Doca de recebimento'
    : ar.id === 'octg' ? 'Fábrica 06, SCON 1, SCON 2'
    : 'nome da planta';
  const nome = prompt('Nome — ' + rotulo + ' em ' + ar.nome + ' (ex.: ' + exemplo + '):');
  if (!nome || !nome.trim()) return;
  const r = C.adicionarPlanta(db.estrutura, ar.id, nome, uid);
  if (!r.ok) return toast(r.erro);
  tocarSecao('onde'); tocarSecao('tubos');
  draft.areaId = ar.id; draft.plantaId = r.planta.id;
  draft.postoId = ((r.planta.postos || [])[0] || {}).id || '';
  save(); renderAll();
  toast(r.existente ? rotulo + ' já existia: ' + r.planta.nome + '.' : rotulo + ' salvo: ' + r.planta.nome + '.');
}
function renomearPlantaUI(areaId, plantaId) {
  const ar = db.estrutura.find(x => x.id === areaId);
  const pl = ar && (ar.plantas || []).find(x => x.id === plantaId);
  if (!pl) return toast('Planta/local não encontrado.');
  const nome = prompt('Renomear ' + rotuloPlantaArea(ar).toLowerCase() + ':', pl.nome);
  if (nome == null) return;
  const r = C.renomearPlanta(db.estrutura, areaId, plantaId, nome);
  if (!r.ok) return toast(r.erro);
  tocarSecao('onde'); save(); renderAll();
  toast('Renomeado: ' + r.anterior + ' → ' + r.planta.nome + '. Reports antigos mantêm o nome gravado.');
}
function removerPlantaUI(areaId, plantaId) {
  const info = C.infoRemocaoPlanta(db.estrutura, areaId, plantaId);
  if (!info) return toast('Planta/local não encontrado.');
  const nomePlanta = info.planta.nome;
  const reportsAntigos = C.expandirPostos(db.reports || []).filter(r => r.area === info.area.nome && r.planta === nomePlanta).length;
  const ncsAntigas = (db.ncs || []).filter(n => n && n.area === info.area.nome && n.planta === nomePlanta).length;
  let msg = 'Remover ' + info.rotulo.toLowerCase() + ' “' + nomePlanta + '” de ' + info.area.nome + '?';
  if (info.totalPostos)
    msg += '\n\nAtenção: serão removidos da estrutura ' + info.totalPostos + ' posto(s)/atividade(s)' +
      (info.nomesPostos.length ? ' (' + info.nomesPostos.join(', ') + ')' : '') +
      ' e seus checklists (' + info.totalItens + ' item(ns)).';
  else msg += '\n\nEla não tem postos cadastrados.';
  msg += '\n\nReports' + (reportsAntigos ? ' (' + reportsAntigos + ')' : '') +
    ' e NCs' + (ncsAntigas ? ' (' + ncsAntigas + ')' : '') +
    ' antigos NÃO são apagados: continuam no Histórico/Consulta com o nome gravado.';
  if (!confirm(msg)) return;
  const r = C.removerPlanta(db.estrutura, areaId, plantaId, { confirmarPostos: true });
  if (!r.ok) return toast(r.erro);
  if (db.secoesConfig) Object.keys(db.secoesConfig).forEach(k => {
    if (k === 'planta:' + areaId + '/' + plantaId ||
        k.startsWith('posto:' + areaId + '/' + plantaId + '/')) delete db.secoesConfig[k];
  });
  tocarSecao('onde'); tocarSecao('tubos');
  ajustarContextoAposEstrutura(areaId);
  save(); renderAll();
  toast(info.rotulo + ' removido: ' + nomePlanta + '. Reports antigos preservados.');
}

/* v71: chips dos recentes quebram dentro da tela, sem overflow lateral.
   v70: chips dos recentes acima do campo — um toque preenche o item e os
   campos ligados, sem abrir teclado nem lista. Se não for nenhum dos
   recentes, digita um novo no campo e cadastra ao adicionar/salvar.
   Vale para todos os temas, plantas e postos, sem blocos separados. */
function dadosSalvos() { return C.opcoesDadosSalvos(db || {}); }
function campoRecentesHtml(attrs, valores, opts) {
  const recentes = [...new Set((valores || []).filter(Boolean).map(v => String(v)))].slice(0, 6);
  const dis = /(^|\s)disabled(\s|$)/.test(attrs) ? ' disabled' : '';
  const chips = recentes.length
    ? '<span class="recentes-chips" role="group" aria-label="Recentes já cadastrados">' +
      recentes.map(v => '<button type="button" class="recente-chip" data-recente-valor="' +
        esc(v) + '" title="' + esc(v) + '" aria-pressed="false"' + dis + '>' + esc(v) + '</button>').join('') +
      '</span>'
    : '';
  return '<span class="campo-recentes">' + chips + '<input ' + attrs +
    ' data-campo-recentes' + (opts && opts.direto ? ' data-selecionar-direto' : '') +
    ' autocomplete="off"></span>';
}

/* v77: preset pronto do motivo do tubo Não acompanhado — chip tocável
   acima do campo, um toque preenche e o texto continua editável. */
const PRESET_MOTIVO_NAO_ACOMPANHADO = 'Ausência momentânea do posto';
function presetMotivoHtml(attr, visivel, dis) {
  return '<span class="recentes-chips" ' + attr + (visivel ? '' : ' hidden') +
    ' role="group" aria-label="Motivo pronto">' +
    '<button type="button" class="recente-chip" data-preset-motivo="' +
    esc(PRESET_MOTIVO_NAO_ACOMPANHADO) + '" aria-pressed="false"' + (dis || '') + '>' +
    esc(PRESET_MOTIVO_NAO_ACOMPANHADO) + '</button></span>';
}
function bindPresetMotivo() {
  document.querySelectorAll('[data-preset-motivo]').forEach(chip => {
    chip.addEventListener('pointerdown', e => e.preventDefault());
    chip.addEventListener('click', e => {
      e.preventDefault();
      if (chip.disabled) return;
      const wrap = chip.closest('label');
      const inp = wrap && wrap.querySelector('input');
      if (!inp || inp.disabled) return;
      inp.value = chip.dataset.presetMotivo || '';
      chip.classList.add('on'); chip.setAttribute('aria-pressed', 'true');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      if (document.activeElement === inp) inp.blur();
    });
  });
}
function marcarChipRecente(wrap) {
  if (!wrap) return;
  const inp = wrap.querySelector('[data-campo-recentes]');
  if (!inp) return;
  wrap.querySelectorAll('.recente-chip').forEach(chip => {
    const on = chip.dataset.recenteValor === inp.value;
    chip.classList.toggle('on', on);
    chip.setAttribute('aria-pressed', String(on));
  });
}
function bindChipsRecentes(raiz) {
  (raiz || document).querySelectorAll('[data-campo-recentes]').forEach(inp => {
    const wrap = inp.closest('.campo-recentes');
    if (!wrap) return;
    marcarChipRecente(wrap);
    inp.addEventListener('input', () => marcarChipRecente(wrap));
    wrap.querySelectorAll('.recente-chip').forEach(chip => {
      /* dentro do <label>, sem preventDefault o toque focaria o campo e
         abriria o teclado — o chip existe justamente para não abrir */
      chip.addEventListener('pointerdown', e => e.preventDefault());
      chip.addEventListener('click', e => {
        e.preventDefault();
        if (inp.disabled) return;
        inp.value = chip.dataset.recenteValor || '';
        marcarChipRecente(wrap);
        /* v87: card de matéria-prima/inspetor/instrumento seleciona direto */
        if (inp.hasAttribute('data-selecionar-direto')) inp.dataset.recenteDireto = '1';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        inp.dispatchEvent(new Event('change', { bubbles: true }));
        delete inp.dataset.recenteDireto;
        marcarChipRecente(wrap);
        if (document.activeElement === inp) inp.blur();
      });
    });
  });
}
/* Opções da caixa com valor único (rótulo completo do item salvo);
   rótulo repetido ganha sufixo só para não confundir a escolha. */
function opcoesCaixa(itens) {
  const vistos = new Map();
  return (itens || []).map(item => {
    let valor = item.rotulo || '';
    const n = (vistos.get(valor) || 0) + 1; vistos.set(valor, n);
    if (n > 1) valor += ' (' + n + ')';
    return { valor, item };
  });
}
const normCaixa = v => String(v || '').trim().toLowerCase();
/* v87: item já selecionado some dos cards de escolha (volta se tirar da
   linha compacta) — conferência limpa, sem card repetido na tela. */
function mpJaSelecionada(item) {
  const m = C.normalizarMateriaPrima(item || {});
  return ((draft && draft.materiasPrimas) || []).some(m0 => {
    const d = C.normalizarMateriaPrima(m0);
    return normCaixa(d.tipo) === normCaixa(m.tipo) && normCaixa(d.lote) === normCaixa(m.lote) &&
      normCaixa(d.fabricante) === normCaixa(m.fabricante) && d.escopo === m.escopo;
  });
}
function inspJaSelecionado(item) {
  return ((draft && draft.inspetores) || []).some(i =>
    normCaixa(i.nome) === normCaixa(item && item.nome) &&
    normCaixa(i.matricula) === normCaixa(item && item.matricula));
}
function instJaSelecionado(item) {
  return ((draft && draft.instrumentos) || []).some(i =>
    normCaixa(i.nome) === normCaixa(item && item.nome) &&
    normCaixa(i.codigo) === normCaixa(item && item.codigo));
}
function semValoresSelecionados(valores, selecionados) {
  const fora = new Set((selecionados || []).filter(Boolean).map(normCaixa));
  return (valores || []).filter(v => v && !fora.has(normCaixa(v)));
}
function renderMontar() {
  sincronizarParametros();
  const a = area(), p = planta(), s = posto(), vis = visAtual();
  const el = $('#tab-montar');
  const salvos = dadosSalvos();
  mpSalvaSelecionada = null;
  let n = 0; const num = () => ++n;
  const ocultas = C.SECOES.filter(x => !x.essencial && vis[x.id] === false);
  const barraOcultas = ocultas.length
    ? '<div class="card sec-ocultas"><span class="hint" style="margin:0">Seções ocultas nesta área (dados preenchidos ficam guardados e fora do report):</span> ' +
      ocultas.map(x => '<button type="button" class="chip" data-show-secao="' + x.id + '" title="Mostrar nesta área">+ ' + esc(x.nome) + '</button>').join('') + '</div>'
    : '';
  el.innerHTML =
  postosTurnoCard() +
  secaoCard('onde', num(), 'Posto verificado — onde você está?',
  '<p class="hint">Área → ' + esc(rotuloPlantaAtual().toLowerCase()) + ' → posto. Não achou a planta/local ou o posto? Use os botões abaixo para cadastrar na hora — fica salvo para os próximos turnos. Para corrigir o nome, toque em Renomear; para tirar da lista, toque em Remover (pede confirmação e não apaga reports antigos). Seção usada e preenchida: toque em “Concluir seção” para minimizar com resumo e selo; toque de novo para conferir/editar. Seções que não servem para a área podem ser minimizadas (▾) ou ocultadas; o ajuste fica salvo por área e pode ser refinado em Cadastros.</p>' +
  '<div class="grid">' +
  '<label>Área<select id="f-area">' + opts(db.estrutura, a.id, x => x.nome + ' — ' + x.supervisor) + '</select></label>' +
  '<label>' + esc(rotuloPlantaAtual()) + '<select id="f-planta">' +
    (a.plantas.length ? opts(a.plantas, p && p.id)
      : '<option value="">— nenhum cadastrado ainda —</option>') + '</select></label>' +
  '<label>Posto / atividade<select id="f-posto">' + (p && p.postos.length ? opts(p.postos, s && s.id) : '<option value="">— nenhum posto ainda —</option>') + '</select></label>' +
  '</div><p class="hint">Supervisor: <b>' + esc(a.supervisor) + '</b></p>' +
  '<div class="row">' +
  '<button class="ghost" id="add-planta">+ Cadastrar Planta/Local</button>' +
  (p ? '<button class="ghost" id="rename-planta">Renomear planta/local</button>' +
       '<button class="danger" id="remove-planta">Remover planta/local</button>' : '') +
  '<button class="ghost" id="add-posto">+ Cadastrar Posto / Atividade</button>' +
  '<button class="ghost" id="add-item">+ Adicionar Inspeções / Check List</button></div>' +
  checklistCard()) +
  barraOcultas +

  (vis.turnoProjeto ? secaoCard('turnoProjeto', num(), 'Turno e projeto (vale p/ todos os postos)',
  '<div class="grid">' +
  '<label>Verificador<input id="f-verificador" value="' + esc(draft.verificador) + '" placeholder="Seu nome"></label>' +
  '<label>Data<input type="date" id="f-data" value="' + esc(draft.data) + '"></label>' +
  '<label>Início do turno<input type="time" id="f-ti" value="' + esc(draft.turnoInicio) + '"></label>' +
  '<label>Fim do turno<input type="time" id="f-tf" value="' + esc(draft.turnoFim) + '"></label></div>' +
  '<div class="grid">' +
  '<label>Shift Leader / responsável da planta' +
    campoRecentesHtml('id="f-sl" value="' + esc(draft.shiftLeader) + '" placeholder="Ou digite um novo"', salvos.shiftLeaders) + '</label>' +
  '<label>Projeto' +
    campoRecentesHtml('id="f-projeto" value="' + esc(draft.projeto) + '" placeholder="Ou digite um novo"', salvos.projetos.map(x => x.projeto)) + '</label>' +
  '<label>Cliente' +
    campoRecentesHtml('id="f-cliente" value="' + esc(draft.cliente) + '" placeholder="Ou digite um novo"', salvos.clientes) + '</label>' +
  '<label>Dimensões nominais' +
    campoRecentesHtml('id="f-dimensoes" value="' + esc(draft.dimensoes) + '" placeholder="Ou digite — ex.: 24&quot; x 12,7 mm"', salvos.dimensoes) + '</label>' +
  '</div><p class="hint">Toque num recente acima do campo ou digite um novo. Data, horário, verificador e projeto valem para todos os postos do turno.</p>') : '') +

  (vis.materiaPrima ? secaoCard('materiaPrima', num(), 'Matéria-prima',
  '<div id="mp-list">' + chipsMP() + '</div>' +
  '<div class="grid">' +
  '<label>Produto' +
    campoRecentesHtml('id="mp-tipo" placeholder="Ou digite um novo"',
      opcoesCaixa(salvos.materiasPrimas).filter(o => !mpJaSelecionada(o.item)).map(o => o.valor)
        .concat(C.MP_REV06.filter(t => !draft.materiasPrimas.some(m0 =>
          normCaixa(C.normalizarMateriaPrima(m0).tipo) === normCaixa(t)))),
      { direto: true }) + '</label>' +
  '<label>Lote' + campoRecentesHtml('id="mp-lote" placeholder="Ou digite um novo"',
    semValoresSelecionados(salvos.materiasPrimas.map(m => m.lote),
      draft.materiasPrimas.map(m0 => C.normalizarMateriaPrima(m0).lote))) + '</label>' +
  '<label>Fabricante' + campoRecentesHtml('id="mp-fab" placeholder="Ou digite um novo"',
    semValoresSelecionados(salvos.materiasPrimas.map(m => m.fabricante),
      draft.materiasPrimas.map(m0 => C.normalizarMateriaPrima(m0).fabricante))) + '</label>' +
  '<label>Data e hora<input type="datetime-local" id="mp-datahora"></label>' +
  '<label>Onde usa<select id="mp-escopo"><option value="geral">Geral</option><option value="posto">Só neste posto</option></select></label>' +
  '<label>Observação<input id="mp-obs"></label></div>' +
  '<div class="row"><button class="ghost" id="mp-add">+ Adicionar matéria-prima</button></div>' +
  '<p class="hint">Tocar num cadastrado já adiciona como linha compacta e o card some da lista; “editar” abre o bloco só se precisar corrigir ou trocar o lote. Lote substituído/trocado sai das sugestões de preenchimento e continua no histórico da Consulta e Análise.</p>') : '') +

  (vis.inspetores ? secaoCard('inspetores', num(), 'Inspetores do posto',
  '<div id="insp-list">' + chipsInsp() + '</div>' +
  '<div class="grid">' +
  '<label>Nome' +
    campoRecentesHtml('id="insp-nome" placeholder="Ou digite um novo"',
      opcoesCaixa(salvos.inspetores).filter(o => !inspJaSelecionado(o.item)).map(o => o.valor),
      { direto: true }) + '</label>' +
  '<label>Matrícula' + campoRecentesHtml('id="insp-mat" placeholder="Ou digite um novo"',
    semValoresSelecionados(salvos.inspetores.map(i => i.matricula),
      draft.inspetores.map(i => i.matricula))) + '</label></div>' +
  '<div class="row"><button class="ghost" id="insp-add">+ Adicionar inspetor</button></div>' +
  '<p class="hint">Tocar num cadastrado já adiciona como linha compacta e o card some da lista.</p>') : '') +

  (vis.instrumentos ? secaoCard('instrumentos', num(), 'Instrumentos do posto',
  '<div id="inst-list">' + chipsInst() + '</div>' +
  '<div class="grid">' +
  '<label>Nome' +
    campoRecentesHtml('id="inst-nome" placeholder="Ou digite um novo"',
      opcoesCaixa(salvos.instrumentos).filter(o => !instJaSelecionado(o.item)).map(o => o.valor),
      { direto: true }) + '</label>' +
  '<label>Código' + campoRecentesHtml('id="inst-cod" placeholder="Ou digite um novo"',
    semValoresSelecionados(salvos.instrumentos.map(i => i.codigo),
      draft.instrumentos.map(i => i.codigo))) + '</label>' +
  '<label>Validade da calibração<input type="date" id="inst-cal"></label>' +
  '<label>Situação<select id="inst-sit"><option>Conforme</option><option>Não Conforme</option></select></label></div>' +
  '<div class="row"><button class="ghost" id="inst-add">+ Adicionar instrumento</button></div>' +
  '<p class="hint">Tocar num cadastrado já adiciona como linha compacta e o card some da lista.</p>') : '') +

  (vis.tubos ? secaoCard('tubos', num(),
    (s && C.tipoPosto(s) === 'recebimento') ? 'Recebimentos de matéria-prima / insumos'
    : (s && C.tipoPosto(s) === 'parametros') ? 'Parâmetros do posto — medições do turno'
    : 'Tubos — um de cada vez',
    (s && C.tipoPosto(s) === 'recebimento') ? recebimentoCard()
    : (s && C.tipoPosto(s) === 'parametros') ? parametrosCard(s) : tubosCard(s)) : '') +

  (vis.resumo ? secaoCard('resumo', num(), 'Resumo do posto', '<div class="grid">' +
  campo('resumo', 'Resumo do posto') +
  campo('ocorrencias', 'Ocorrências') + campo('paradas', 'Paradas') + campo('seguranca', 'Segurança') +
  campo('pendencias', 'Pendências (passagem de turno)') + '</div>') : '') +

  (vis.uim ? secaoCard('uim', num(), 'Registro no UIM', registroUIMCard()) : '') +

  (vis.fotos ? secaoCard('fotos', num(), 'Evidências — Fotos (até 12)', fotosCard()) : '') +

  geralTurnoCard(num()) +
  secaoCard('salvar', num(), 'Finalizar report', secaoFinalHtml());
  bindMontar();
}

/* Registro no UIM: seção própria e discreta, antes das evidências. */
function registroUIMCard() {
  draft.registroUIM = C.normalizarRegistroUIM(draft);
  const reg = draft.registroUIM;
  return '<p class="hint">Informe se este report já foi lançado no UIM. Isso alimenta o cartão e a seção 8 do relatório.</p>' +
  '<div class="grid">' +
  '<label>Situação<select id="f-uim-status"><option value="">Selecionar…</option>' +
    C.REGISTRO_UIM_OPCOES.map(o => '<option value="' + o.id + '"' +
      (reg.status === o.id ? ' selected' : '') + '>' + o.nome + '</option>').join('') + '</select></label>' +
  '<label>Observação (opcional)<input id="f-uim-observacao" value="' + esc(reg.observacao) +
    '" placeholder="' + (reg.status === 'nao_registrado'
      ? 'Por que não foi registrado no UIM?'
      : 'Algo relevante sobre o registro') + '"></label></div>';
}

/* Evidências: um botão só abre o seletor nativo do iPhone (Fototeca/Tirar Foto/Escolher Arquivos),
   sem capture; miniaturas com legenda.
   Foto salva como {src, legenda}; fotos antigas (só texto) continuam valendo. */
function fotoSrc(f) { return typeof f === 'string' ? f : ((f && (f.src || f.dataUrl)) || ''); }
function fotoLegenda(f) { return (f && typeof f === 'object' && f.legenda) || ''; }
/* v78: vínculo da evidência — inspeção, tubo e/ou situação, incluindo o
   par Pendência (antes) × Correção da pendência (depois). */
function fotoVinculo(f) { return C.fotoVinculo(f); }
function opcoesVinculoFotoHtml(atual, extra) {
  const st = posto();
  const opcoes = C.vinculosFotoDisponiveis(draft, st ? st.itens : []);
  (extra || []).forEach(v => { if (v && !opcoes.includes(v)) opcoes.unshift(v); });
  if (atual && !opcoes.includes(atual)) opcoes.unshift(atual);
  return opcoes.map(v => '<option value="' + esc(v) + '"' +
    (v === atual ? ' selected' : '') + '>' + esc(v) + '</option>').join('');
}
function fotoVinculoSelectHtml(attr, atual, extra) {
  return '<label class="foto-vinculo-label">Vincular a<select class="foto-vinculo" ' +
    attr + '>' + opcoesVinculoFotoHtml(atual, extra) + '</select></label>';
}
const ICONE_CAMERA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>';
function fotosCard() {
  const total = draft.fotos.length, cheio = total >= 12;
  return '<p class="hint">' + total + ' de 12 foto(s). Vincule cada foto à inspeção, ' +
    'ao tubo ou à situação (pendência antes × correção depois, retrabalhado…); ' +
    'o vínculo e a legenda saem no relatório/PDF.</p>' +
    '<div class="foto-acoes">' +
    '<label class="foto-btn foto-coletar' + (cheio ? ' foto-desativado' : '') + '">' + ICONE_CAMERA +
    '<span>Coletar Evidências</span><input type="file" id="f-foto-evidencias" accept="image/*" multiple' +
    (cheio ? ' disabled' : '') + ' hidden></label></div>' +
    (cheio ? '<p class="hint">Limite de 12 fotos atingido. Remova uma para adicionar outra.</p>' : '') +
    '<div class="photos">' + draft.fotos.map((f, i) =>
      '<figure class="foto-item"><img src="' + fotoSrc(f) + '" alt="Foto ' + (i + 1) + '">' +
      '<figcaption>Foto ' + (i + 1) + '</figcaption>' +
      fotoVinculoSelectHtml('data-foto-vinculo="' + i + '"', fotoVinculo(f)) +
      '<input class="foto-legenda" data-foto-legenda="' + i + '" placeholder="Legenda (opcional)" value="' +
      esc(fotoLegenda(f)) + '">' +
      '<button type="button" class="danger foto-remover" data-delfoto="' + i + '">remover</button></figure>').join('') +
    '</div>';
}
/* Otimização das evidências (como no flash report): redimensiona e comprime
   em JPEG mirando ~170 KB por foto, p/ o PDF não ficar pesado
   (12 fotos ≈ até ~2 MB) e caber no aparelho. */
function comprimirFoto(img) {
  const ALVO = 170 * 1024;
  for (const lado of [1280, 1024, 800, 640]) {
    const sc = Math.min(1, lado / Math.max(img.width, img.height));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(img.width * sc));
    cv.height = Math.max(1, Math.round(img.height * sc));
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    for (const q of [0.78, 0.7, 0.62, 0.54]) {
      const dados = cv.toDataURL('image/jpeg', q);
      if (dados.length * 0.75 <= ALVO || (lado === 640 && q === 0.54)) return dados;
    }
  }
}
function adicionarFotos(arquivos) {
  const lista = [...arquivos];
  if (!lista.length) return;
  const vagas = 12 - draft.fotos.length;
  if (vagas <= 0) return toast('Limite de 12 fotos por report.');
  const usar = lista.slice(0, vagas);
  if (lista.length > vagas) toast('Limite de 12 fotos: entraram as ' + vagas + ' primeiras.');
  let restantes = usar.length, adicionadas = 0;
  const fim = () => {
    if (--restantes > 0) return;
    tocarSecao('fotos'); refresh();
    toast(adicionadas + ' foto(s) adicionada(s).');
  };
  usar.forEach(f => {
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => {
      draft.fotos.push({ src: comprimirFoto(img), legenda: '', vinculo: 'Geral do posto' });
      adicionadas++; URL.revokeObjectURL(url); fim();
    };
    img.onerror = () => { URL.revokeObjectURL(url); fim(); };
    img.src = url;
  });
}
function campo(k, label) {
  const preset = C.SEM_NO_TURNO[k], rotuloPreset = (C.BOTOES_SEM_NO_TURNO || {})[k] || preset, descricao = C.DESCRICOES_CAMPOS[k];
  return '<label>' + label + (descricao ? '<span class="campo-desc">' + esc(descricao) + '</span>' : '') +
    '<textarea id="f-' + k + '">' + esc(draft[k]) + '</textarea>' +
    (preset ? '<button type="button" class="preset-sem" data-preset-sem="' + k + '" title="' + esc(preset) + '">' + esc(rotuloPreset) + '</button>' : '') + '</label>';
}
/* v87: selecionado vira linha compacta no topo (conferência clean);
   o bloco completo de cadastro só abre no "editar" pequeno da linha. */
function linhaSelecionadaHtml(rotulo, editarAttr, delAttr, i, aberto, blocoEdicao) {
  return '<div class="selecionado-item"><div class="selecionado-linha">' +
    '<span class="selecionado-rotulo">✓ ' + esc(rotulo) + '</span>' +
    '<button type="button" class="selecionado-editar" ' + editarAttr + '="' + i +
    '" aria-expanded="' + (aberto ? 'true' : 'false') + '">' + (aberto ? 'fechar' : 'editar') + '</button>' +
    '<button type="button" class="selecionado-del" ' + delAttr + '="' + i +
    '" aria-label="Tirar da seleção">×</button></div>' +
    (aberto ? blocoEdicao : '') + '</div>';
}
function chipsMP() { return draft.materiasPrimas.map((m0, i) => { const m = C.materiaPrimaSaida(m0, (posto() || {}).nome);
  const n = C.normalizarMateriaPrima(m0);
  const aberto = selecionadoEditando.has('mp:' + i);
  const rotulo = [m.produto || 'Matéria-prima',
    n.lote ? 'lote ' + n.lote : '', n.fabricante || '',
    m.especificaPosto ? (m.posto || 'Só neste posto') : ''].filter(Boolean).join(' · ');
  const campoMp = (campo, rotuloCampo, valor, tipo) =>
    '<label>' + rotuloCampo + '<input data-mp-edit="' + campo + '" data-mp-idx="' + i + '"' +
    (tipo ? ' type="' + tipo + '"' : '') + ' value="' + esc(valor || '') + '"></label>';
  const bloco = '<div class="mp-item"><div class="grid">' +
    campoMp('tipo', 'Produto', n.tipo) +
    campoMp('lote', 'Lote atual', n.lote) +
    campoMp('fabricante', 'Fabricante', n.fabricante) +
    campoMp('dataHoraInicio', 'Data e hora de início', n.dataHoraInicio, 'datetime-local') +
    '<label>Onde usa<select data-mp-edit="escopo" data-mp-idx="' + i + '">' +
    '<option value="geral"' + (n.escopo === 'posto' ? '' : ' selected') + '>Geral</option>' +
    '<option value="posto"' + (n.escopo === 'posto' ? ' selected' : '') + '>Só neste posto</option></select></label>' +
    campoMp('obs', 'Observação', n.obs) +
    '</div>' +
    ((m.trocas || []).length
      ? '<p class="mp-tempo">' + m.trocas.map(t => esc(t)).join('<br>') + '</p>' : '') +
    '<div class="grid mp-troca"><label>Novo lote<input data-mp-novo-lote="' + i + '" placeholder="Lote que entra"></label>' +
    '<label>Data e hora da troca<input type="datetime-local" data-mp-troca-datahora="' + i + '"></label></div>' +
    '<div class="row"><button type="button" class="ghost" data-trocar-lote="' + i + '">Trocar lote</button></div></div>';
  return linhaSelecionadaHtml(rotulo, 'data-editmp', 'data-delmp', i, aberto, bloco); }).join('') ||
  '<span class="hint">Nenhuma ainda.</span>'; }
function chipsInsp() { return draft.inspetores.map((m, i) => {
  const aberto = selecionadoEditando.has('insp:' + i);
  const rotulo = m.nome + (m.matricula ? ' · matrícula ' + m.matricula : '');
  const bloco = '<div class="mp-item"><div class="grid">' +
    '<label>Nome<input data-insp-edit="nome" data-insp-idx="' + i + '" value="' + esc(m.nome || '') + '"></label>' +
    '<label>Matrícula<input data-insp-edit="matricula" data-insp-idx="' + i + '" value="' + esc(m.matricula || '') + '"></label>' +
    '</div></div>';
  return linhaSelecionadaHtml(rotulo, 'data-editinsp', 'data-delinsp', i, aberto, bloco);
}).join('') || '<span class="hint">Nenhum ainda.</span>'; }
function avisoCalibracaoHtml(instrumentos) {
  const avisos = C.avisosCalibracao(instrumentos || [], C.dataLocalISO());
  return avisos.length ? '<div class="err" role="alert"><b>Calibração:</b><br>' +
    avisos.map(a => esc(a.texto)).join('<br>') + '</div>' : '';
}
function chipsInst() { return (draft.instrumentos.map((m, i) => {
    const st = C.statusCalibracao(m, C.dataLocalISO());
    const selo = st.nivel === 'vencida' ? ' · ⚠ calibração vencida'
      : st.nivel === 'a_vencer' ? ' · ⚠ calibração vencendo' : '';
    const aberto = selecionadoEditando.has('inst:' + i);
    const rotulo = [m.nome, m.codigo || '',
      m.calibracao ? 'calibração ' + C.dataBR(m.calibracao) : '',
      m.situacao || ''].filter(Boolean).join(' · ') + selo;
    const bloco = '<div class="mp-item"><div class="grid">' +
      '<label>Nome<input data-inst-edit="nome" data-inst-idx="' + i + '" value="' + esc(m.nome || '') + '"></label>' +
      '<label>Código<input data-inst-edit="codigo" data-inst-idx="' + i + '" value="' + esc(m.codigo || '') + '"></label>' +
      '<label>Validade da calibração<input type="date" data-inst-edit="calibracao" data-inst-idx="' + i +
      '" value="' + esc(m.calibracao || '') + '"></label>' +
      '<label>Situação<select data-inst-edit="situacao" data-inst-idx="' + i + '">' +
      '<option' + (m.situacao === 'Não Conforme' ? '' : ' selected') + '>Conforme</option>' +
      '<option' + (m.situacao === 'Não Conforme' ? ' selected' : '') + '>Não Conforme</option></select></label>' +
      '</div></div>';
    return linhaSelecionadaHtml(rotulo, 'data-editinst', 'data-delinst', i, aberto, bloco);
  }).join('') || '<span class="hint">Nenhum ainda.</span>') +
  avisoCalibracaoHtml(draft.instrumentos); }
/* Renderizador único de item de checklist (tubos e parâmetros, atuais e futuros):
   título + valor + unidade na mesma linha, opções embaixo em uma linha só. */
function itemChecklistHtml(it, i, o) {
  o = o || {};
  const nome = C.nomeItemAtual(it.nome);
  const qtd = C.qtdMedicoesItem(it);
  const dis = o.disabled ? ' disabled' : '';
  const seg = '<span class="seg" ' + (o.segAttr || 'data-seg') + '="' + i + '">' +
    ['conforme','nao_conforme','pendente','nao_aplicavel'].map(st =>
      '<button type="button" data-st="' + st + '"' + dis + (o.status === st ? ' class="on-' + st + '"' : '') + '>' +
      C.labelStatus(st) + '</button>').join('') + '</span>' + (o.extra || '');
  const unidade = '<span class="uni"><input ' + (o.unidadeAttr || 'data-unidade') + '="' + i + '"' + dis +
    ' placeholder="unid." value="' + esc(it.unidade || '') +
    '" aria-label="Unidade de ' + esc(nome) + '"></span>';
  const faixaTxt = C.textoFaixa(it);
  const faixaHtml = faixaTxt ? ' <span class="faixa-selo">' + esc(faixaTxt) + '</span>' : '';
  const entradaAtual = { nome, unidade: it.unidade, valor: o.valor, medicoes: o.medicoes,
    status: o.status, ...C.faixaFields(it) };
  const alertaAtual = C.alertaFaixaTexto(entradaAtual);
  const alertaHtml = '<p class="alerta-faixa" ' + (o.alertaAttr || 'data-alerta-faixa') + '="' + i + '" role="alert"' +
    (alertaAtual ? '' : ' hidden') + '>' + esc(alertaAtual) + '</p>';
  if (qtd) {
    const valores = Array.isArray(o.medicoes) ? o.medicoes : [];
    const resumo = C.resumoMedicoes({ nome, unidade: it.unidade, qtdMedicoes: qtd, medicoes: valores });
    const attr = o.medicaoAttr || 'data-medicao';
    return '<div class="check check-medicoes"><div class="check-linha">' +
      '<div class="check-titulo">' + esc(nome) + ' <span class="hint">(' + qtd + ' medições)</span>' +
      faixaHtml + '</div>' + unidade + '</div>' +
      '<div class="medicoes-grid">' + Array.from({ length: qtd }, (_, j) =>
        '<label><span>' + (j + 1) + '</span><input ' + attr + '="' + i + ':' + j +
        '" placeholder="' + (j + 1) + '" inputmode="decimal"' + dis + ' value="' + esc(valores[j] || '') +
        '" aria-label="' + esc(nome) + ', medição ' + (j + 1) + ' de ' + qtd + '"></label>').join('') +
      '</div><p class="hint medicoes-resumo" ' + (o.resumoAttr || 'data-resumo-medicoes') + '="' + i + '">' +
      (resumo ? '<b>' + esc(resumo.texto) + '</b>' : 'Preencha os ' + qtd +
        ' pontos: menor, maior e média calculam sozinhos.') + '</p>' + alertaHtml + seg + '</div>';
  }
  const orvalho = C.ehPontoOrvalho(nome), delta = C.ehDeltaT(nome);
  const calculado = orvalho || delta;
  return '<div class="check"><div class="check-linha"><div class="check-titulo">' + esc(nome) +
    (calculado ? ' <span class="hint">(automático)</span>' : '') + faixaHtml + '</div>' +
    '<span class="val"><input ' + (o.valAttr || 'data-val') + '="' + i + '" placeholder="' +
    (calculado ? 'calculado' : 'valor') + '" inputmode="decimal"' +
    (calculado ? ' readonly' : '') + dis +
    (o.valor !== undefined ? ' value="' + esc(o.valor || '') + '"' : '') +
    ' aria-label="Valor de ' + esc(nome) + '"></span>' + unidade + '</div>' +
    (orvalho ? '<p class="hint">Calculado da Temperatura Ambiente e da URA (fórmula de Magnus). ' +
      'Confira o valor e marque a situação.</p>' : '') +
    (delta ? '<p class="hint">Temperatura do tubo/superfície menos o Ponto de Orvalho. ' +
      'Tem que ficar no mínimo 3 °C acima: abaixo disso o alerta acende e sugere Não conforme — ' +
      'quem decide é o verificador.</p>' : '') + alertaHtml + seg + '</div>';
}
function atualizarCalculosTela(prefixoParam) {
  const s = posto(); if (!s) return;
  const itens = prefixoParam ? (draft.parametros || []) : s.itens;
  const entradas = itens.map((it, i) => {
    if (prefixoParam) return it;
    const qtd = C.qtdMedicoesItem(it);
    return { nome: it.nome,
      unidade: (document.querySelector('[data-unidade="' + i + '"]') ? document.querySelector('[data-unidade="' + i + '"]').value : (it.unidade || '')).trim(),
      valor: (document.querySelector('[data-val="' + i + '"]') || {}).value || '',
      calculado: C.ehPontoOrvalho(it.nome) || C.ehDeltaT(it.nome),
      ...C.faixaFields(it),
      ...(qtd ? { qtdMedicoes: qtd, medicoes: Array.from({ length: qtd }, (_, j) =>
        (document.querySelector('[data-medicao="' + i + ':' + j + '"]') || {}).value || '') } : {}) };
  });
  const calculadas = C.aplicarCalculosChecklist(entradas);
  calculadas.forEach((c, i) => {
    if (prefixoParam) Object.assign(draft.parametros[i], c);
    const resumoEl = document.querySelector('[data-resumo-medicoes="' + i + '"]');
    if (resumoEl) {
      const resumo = C.resumoMedicoes(c);
      resumoEl.innerHTML = resumo ? '<b>' + esc(resumo.texto) + '</b>'
        : 'Preencha os ' + C.qtdMedicoesItem(c) + ' pontos: menor, maior e média calculam sozinhos.';
    }
    if (C.ehPontoOrvalho(c.nome) || C.ehDeltaT(c.nome)) {
      const inp = document.querySelector((prefixoParam ? '[data-param-val="' : '[data-val="') + i + '"]');
      if (inp) inp.value = c.valor || '';
    }
    const alertaEl = document.querySelector('[data-alerta-faixa="' + i + '"]');
    if (alertaEl) {
      const alerta = C.alertaFaixaTexto(c);
      alertaEl.textContent = alerta;
      alertaEl.hidden = !alerta;
    }
  });
  if (prefixoParam) persistDraft();
}

const chaveTuboAberto = i => (draft.uidPosto || draft.id || '') + ':' + i;
const tubosBloqueados = () => secaoConcluida('tubos');
function botoesNCTuboHtml(t, i, bloqueado) {
  return (t.checklist || []).filter(c => c.status === 'nao_conforme')
    .map(c => '<button type="button" class="alt" data-nc-tubo="' + i + '" data-nc-item="' + esc(c.nome) +
      '"' + (bloqueado ? ' disabled' : '') + '>Registrar não conformidade — ' + esc(c.nome) + '</button>').join('');
}
function atualizarCalculosTuboEdit(ti) {
  const t = draft.tubos[ti]; if (!t) return;
  t.checklist = C.aplicarCalculosChecklist(t.checklist || []);
  const box = document.querySelector('[data-tubo-edit="' + ti + '"]'); if (!box) return;
  t.checklist.forEach((c, i) => {
    if (C.ehPontoOrvalho(c.nome) || C.ehDeltaT(c.nome)) {
      const inp = box.querySelector('[data-edit-val="' + ti + ':' + i + '"]');
      if (inp) inp.value = c.valor || '';
    }
    const resumoEl = box.querySelector('[data-edit-resumo="' + ti + ':' + i + '"]');
    if (resumoEl) {
      const resumo = C.resumoMedicoes(c);
      resumoEl.innerHTML = resumo ? '<b>' + esc(resumo.texto) + '</b>'
        : 'Preencha os ' + C.qtdMedicoesItem(c) + ' pontos: menor, maior e média calculam sozinhos.';
    }
    const alertaEl = box.querySelector('[data-edit-alerta="' + ti + ':' + i + '"]');
    if (alertaEl) {
      const alerta = C.alertaFaixaTexto(c);
      alertaEl.textContent = alerta;
      alertaEl.hidden = !alerta;
    }
  });
  persistDraft(); atualizarEstadosSecoes();
}
/* v81: todos os tubos lançados no turno (todos os postos), p/ identificar
   número repetido e a pendência que baixa com Retrabalhado/Liberado. */
function tubosDoTurnoDraft() {
  const postos = (turnoDraft && turnoDraft.postos) || [draft];
  return postos.flatMap(p => (p && p.tubos) || []);
}
function atualizarAvisoTuboRepetido() {
  const box = $('#t-repetido-aviso'); if (!box) return;
  const numero = C.numeroCompleto(($('#t-prefixo') || {}).value || '',
    ($('#t-numero') || {}).value || '');
  const aviso = ($('#t-numero') || {}).value && $('#t-numero').value.trim()
    ? C.avisoTuboRepetido(numero, tubosDoTurnoDraft(),
        ($('#t-situacao') || {}).value || '') : '';
  box.textContent = aviso;
  box.hidden = !aviso;
}
function tubosCard(s) {
  if (!s) return '<p class="hint">Cadastre um posto acima para começar a lançar tubos.</p>';
  const itens = s.itens, bloqueado = tubosBloqueados(), dis = bloqueado ? ' disabled' : '';
  const repetidosTurno = new Set(C.tubosRepetidos(tubosDoTurnoDraft())
    .map(h => C.chaveNumeroTubo(h.numero)));
  return '' +
  (bloqueado
    ? '<div class="err tubo-bloqueio" role="alert"><b>Seção concluída — edição bloqueada.</b> ' +
      'Toque em um tubo para conferir. Para corrigir algum valor, toque em <b>Desfazer conclusão</b> no fim desta seção.</div>'
    : '<p class="hint tubo-editar-hint"><b>Errou algum valor?</b> Toque no tubo já lançado para abrir e corrigir número, situação e checklist. ' +
      'Depois de concluir esta seção, a edição fica bloqueada até desfazer a conclusão.</p>') +
  '<p class="hint">Checklist do posto: ' + (itens.length ? itens.map(i => esc(i.nome)).join(' · ') : 'vazio — adicione inspeções no botão do passo 1') + '</p>' +
  '<div class="tubo-numero"><label>Prefixo<input id="t-prefixo" placeholder="Ex.: 26 4" value="' + esc(db.prefixoTubo || '') + '"' + dis + '></label>' +
  '<label>Número do tubo<input id="t-numero" placeholder="Ex.: 18276"' + dis + '></label></div>' +
  '<div class="tubo-repetido-aviso" id="t-repetido-aviso" role="alert" hidden></div>' +
  '<div class="grid">' +
  '<label>Situação<select id="t-situacao"' + dis + '>' + C.SITUACOES_OPCOES.map(x => '<option>' + x + '</option>').join('') + '</select></label>' +
  '<label id="t-situacao-outro-wrap" hidden>Outra situação (obrigatório)' +
  campoRecentesHtml('id="t-situacao-outro" placeholder="Ou escreva a situação do tubo"' + dis, sugestoesSituacaoOutro()) + '</label>' +
  '<label id="t-motivo-wrap" hidden>Motivo / disposição (obrigatório)' +
  presetMotivoHtml('id="t-motivo-presets"', false, dis) +
  '<input id="t-motivo" placeholder="Por que está pendente/não acompanhado/reprovado/sucateado e qual a disposição"' + dis + '></label></div>' +
  '<div id="t-check">' + itens.map((it, i) => itemChecklistHtml(it, i, { disabled: bloqueado })).join('') + '</div>' +
  '<div class="row"><button class="ghost" id="t-todos"' + dis + '>Marcar todos conforme</button>' +
  '<button class="ghost" id="nc-nova"' + dis + '>+ Nova não conformidade</button>' +
  '<button class="act" id="t-add"' + dis + '>Adicionar tubo</button></div>' +
  '<div id="t-list">' + draft.tubos.map((t, i) => {
    const aberto = tubosAbertos.has(chaveTuboAberto(i));
    const checklist = C.aplicarCalculosChecklist(t.checklist || []);
    return '<details class="tube tube-edit" data-tubo-edit="' + i + '"' + (aberto ? ' open' : '') + '>' +
    '<summary><span data-tubo-resumo-numero="' + i + '">' + esc(t.numero) + '</span> ' +
    '<span class="sit ' + classeSituacaoTubo(t.situacao) +
    '" data-tubo-resumo-situacao="' + i + '">' + esc(t.situacao) + '</span>' +
    (repetidosTurno.has(C.chaveNumeroTubo(t.numero))
      ? ' <span class="sit sit-repetido" title="Mesmo número lançado mais de uma vez neste turno — histórico preservado">repetido</span>' : '') +
    '<span class="tube-edit-acao">' + (bloqueado ? 'toque para conferir' : 'toque para editar') + '</span></summary>' +
    '<div class="tube-edit-body">' +
    '<div class="grid">' +
    '<label>Número do tubo<input data-edit-numero="' + i + '" value="' + esc(t.numero) + '"' + dis + '></label>' +
    '<label>Situação<select data-edit-situacao="' + i + '"' + dis + '>' +
      C.SITUACOES_OPCOES.map(x => '<option' + ((x === t.situacao ||
        (x === 'Outro' && (C.ehSituacaoPersonalizada(t.situacao) || t.situacao === 'Outro'))) ? ' selected' : '') +
        '>' + x + '</option>').join('') + '</select></label>' +
    '<label data-edit-situacao-outro-wrap="' + i + '"' +
      ((C.ehSituacaoPersonalizada(t.situacao) || t.situacao === 'Outro') ? '' : ' hidden') +
      '>Outra situação (obrigatório)' +
      campoRecentesHtml('data-edit-situacao-outro="' + i +
        '" placeholder="Ou escreva a situação do tubo" value="' +
        esc(C.ehSituacaoPersonalizada(t.situacao) ? t.situacao : '') + '"' + dis,
        sugestoesSituacaoOutro()) + '</label>' +
    '<label data-edit-motivo-wrap="' + i + '"' + (C.situacaoExigeMotivo(t.situacao) ? '' : ' hidden') +
      '>Motivo / disposição (obrigatório)' +
      presetMotivoHtml('data-edit-motivo-presets="' + i + '"', t.situacao === 'Não acompanhado', dis) +
      '<input data-edit-motivo="' + i + '" placeholder="Por que está pendente/não acompanhado/reprovado/sucateado e qual a disposição" value="' + esc(t.motivo || '') + '"' + dis + '></label></div>' +
    '<div class="tube-edit-check">' + checklist.map((c, ci) => itemChecklistHtml(c, i + ':' + ci, {
      disabled: bloqueado, valor: c.valor, status: c.status, medicoes: c.medicoes,
      valAttr: 'data-edit-val', unidadeAttr: 'data-edit-unidade', segAttr: 'data-edit-seg',
      medicaoAttr: 'data-edit-medicao', alertaAttr: 'data-edit-alerta', resumoAttr: 'data-edit-resumo'
    })).join('') + '</div>' +
    '<span class="row" style="margin:0"><span data-nc-area="' + i + '">' + botoesNCTuboHtml(t, i, bloqueado) + '</span>' +
    '<button type="button" class="danger" data-deltubo="' + i + '"' + dis + '>remover tubo</button></span>' +
    '</div></details>';
  }).join('') + '</div>';
}
function parametrosCard(s) {
  if (!s) return '<p class="hint">Cadastre um posto acima para lançar os parâmetros.</p>';
  const itens = draft.parametros || [], bloqueado = tubosBloqueados(), dis = bloqueado ? ' disabled' : '';
  return '<p class="hint">Neste posto não se inspecionam tubos, e sim os <b>parâmetros</b>: ' +
    'preencha valor, unidade e situação de cada item. As medições salvam sozinhas no rascunho ' +
    'e vão no report ao salvar — sem prefixo, número ou situação de tubo.</p>' +
    (itens.length ? '' : '<p class="hint">Checklist vazio — adicione inspeções/parâmetros no botão do passo 1.</p>') +
    (bloqueado ? '<div class="err tubo-bloqueio" role="alert"><b>Seção concluída — edição bloqueada.</b> Para corrigir, toque em <b>Desfazer conclusão</b> no fim desta seção.</div>' : '') +
    '<div id="p-check">' + itens.map((it, i) => itemChecklistHtml(it, i, { disabled: bloqueado,
      valAttr: 'data-param-val', unidadeAttr: 'data-param-unidade', segAttr: 'data-param-seg',
      medicaoAttr: 'data-param-medicao', medicoes: it.medicoes,
      valor: it.valor, status: it.status,
      extra: it.status === 'nao_conforme'
        ? '<div class="row" style="margin:6px 0 0"><button type="button" class="alt" data-nc-param="' + i + '"' + dis + '>Registrar não conformidade</button></div>' : ''
    })).join('') + '</div>' +
    '<div class="row"><button class="ghost" id="p-todos"' + dis + '>Marcar todos conforme</button>' +
    '<button class="ghost" id="nc-nova"' + dis + '>+ Nova não conformidade</button></div>';
}
function recebimentoCard() {
  const salvos = dadosSalvos();
  return '' +
  '<div class="grid"><label>Produto / insumo' +
  campoRecentesHtml('id="r-produto" placeholder="Ou digite um novo"', salvos.recebimentoProdutos) + '</label>' +
  '<label>Fornecedor' +
  campoRecentesHtml('id="r-forn" placeholder="Ou digite um novo"', salvos.recebimentoFornecedores) + '</label>' +
  '<label>Lote<input id="r-lote"></label><label>Quantidade<input id="r-qtd"></label>' +
  '<label>Certificado / documentos<input id="r-cert" placeholder="Nº do certificado"></label>' +
  '<label>Resultado<select id="r-resultado"><option>Liberado</option><option>Pendente</option><option>Bloqueado</option></select></label>' +
  '<label id="r-motivo-wrap" hidden>Motivo do bloqueio (obrigatório)<input id="r-motivo"></label></div>' +
  '<div class="row"><button class="act" id="r-add">Adicionar recebimento</button></div>' +
  draft.recebimentos.map((x, i) => '<details class="tube"><summary>' + esc(x.produto) + ' — ' + esc(x.resultado) + '</summary>' +
    '<p class="hint">' + [x.fornecedor, x.lote && 'Lote ' + x.lote, x.quantidade && 'Qtd. ' + x.quantidade, x.certificado].filter(Boolean).map(esc).join(' · ') +
    (x.motivo ? '<br><b>Motivo:</b> ' + esc(x.motivo) : '') + '</p>' +
    '<button class="danger" data-delrec="' + i + '">remover</button></details>').join('');
}
function bindBotoesNCTubo(raiz) {
  (raiz || document).querySelectorAll('[data-nc-tubo]').forEach(b => b.addEventListener('click', () => {
    if (tubosBloqueados()) return toast('Seção concluída — desfaça a conclusão para editar.');
    const tubo = draft.tubos[+b.dataset.ncTubo]; if (!tubo) return;
    abrirNC(tubo, (tubo.checklist || []).find(c => c.nome === b.dataset.ncItem) || null);
  }));
}
function bindMontar() {
  bindChipsRecentes(document);
  bindPresetMotivo();
  const on = (id, ev, fn) => { const e = $(id); if (e) e.addEventListener(ev, fn); };
  /* minimizar/expandir sem re-renderizar: preserva o que está sendo digitado */
  document.querySelectorAll('[data-min-secao]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.minSecao, card = b.closest('[data-secao]'), body = card && card.querySelector('.sec-body');
    if (!body) return;
    body.hidden = !body.hidden;
    b.textContent = body.hidden ? '▸' : '▾';
    b.setAttribute('aria-expanded', String(!body.hidden));
    b.title = body.hidden ? 'Expandir' : 'Minimizar';
    db.secoesMinimizadas = db.secoesMinimizadas || {}; db.secoesMinimizadas[(draft.uidPosto || draft.id) + ':' + id] = body.hidden; save();
    pintarSecao(card);
  }));
  document.querySelectorAll('[data-concluir-secao]').forEach(b => b.addEventListener('click', () => concluirSecao(b.dataset.concluirSecao)));
  document.querySelectorAll('[data-desfazer-secao]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.desfazerSecao;
    tocarSecao(id);
    if (id === 'tubos') {
      db.secoesMinimizadas = db.secoesMinimizadas || {};
      db.secoesMinimizadas[(draft.uidPosto || draft.id) + ':tubos'] = false;
      refresh(); toast('Seção reaberta — já pode editar os tubos.'); return;
    }
    atualizarEstadosSecoes(); toast('Seção reaberta para editar.');
  }));
  /* tocar no título/resumo de seção minimizada expande para conferir/editar */
  document.querySelectorAll('#tab-montar [data-secao]').forEach(card => {
    const expandir = () => { const body = card.querySelector('.sec-body'); if (!body || !body.hidden) return;
      body.hidden = false; const b = card.querySelector('[data-min-secao]');
      if (b) { b.textContent = '▾'; b.setAttribute('aria-expanded', 'true'); b.title = 'Minimizar'; }
      db.secoesMinimizadas = db.secoesMinimizadas || {}; db.secoesMinimizadas[(draft.uidPosto || draft.id) + ':' + card.dataset.secao] = false; save();
      pintarSecao(card); };
    const tit = card.querySelector('[data-sec-titulo]'); if (tit) tit.addEventListener('click', expandir);
    const res = card.querySelector('[data-sec-resumo]'); if (res) res.addEventListener('click', expandir);
    /* qualquer edição dentro da seção concluída reabre o estado (exige concluir de novo) */
    card.addEventListener('input', () => { if (card.dataset.secao === 'tubos' && tubosBloqueados()) return; tocarSecao(card.dataset.secao); atualizarEstadosSecoes(); });
    card.addEventListener('change', e => { if (e.target.closest && e.target.closest('input,select,textarea')) {
      if (card.dataset.secao === 'tubos' && tubosBloqueados()) return;
      tocarSecao(card.dataset.secao); atualizarEstadosSecoes(); } });
  });
  document.querySelectorAll('[data-hide-secao]').forEach(b => b.addEventListener('click', () => setSecaoArea(b.dataset.hideSecao, false)));
  document.querySelectorAll('[data-show-secao]').forEach(b => b.addEventListener('click', () => setSecaoArea(b.dataset.showSecao, true)));
  on('#f-area', 'change', e => { tocarSecao('onde'); tocarSecao('tubos'); draft.areaId = e.target.value;
    draft.plantaId = (area().plantas[0] || {}).id || '';
    draft.postoId = ((planta() || {}).postos || [])[0] ? planta().postos[0].id : ''; refresh(); });
  on('#f-planta', 'change', e => { tocarSecao('onde'); tocarSecao('tubos'); draft.plantaId = e.target.value;
    draft.postoId = ((planta() || {}).postos || [])[0] ? planta().postos[0].id : ''; refresh(); });
  on('#add-planta', 'click', () => cadastrarPlantaUI(draft.areaId));
  on('#rename-planta', 'click', () => planta() && renomearPlantaUI(draft.areaId, planta().id));
  on('#remove-planta', 'click', () => planta() && removerPlantaUI(draft.areaId, planta().id));
  on('#f-posto', 'change', e => { tocarSecao('onde'); tocarSecao('tubos'); draft.postoId = e.target.value; refresh(); });
  on('#add-posto', 'click', () => {
    if (!planta()) return toast('Cadastre primeiro: ' + rotuloPlantaAtual() + '.');
    const nome = prompt('Nome do posto/atividade (ex.: Pós Jato I):'); if (!nome) return;
    const escolha = prompt('Tipo do posto:\n1 = Tubos (inspeciona tubos)\n2 = Parâmetros (medições do turno, sem tubo — ex.: Extrusora)\n3 = Recebimento de matéria-prima/insumos\n\nDigite 1, 2 ou 3:', '1');
    const tipo = String(escolha || '1').trim() === '2' ? 'parametros'
      : String(escolha || '1').trim() === '3' ? 'recebimento' : 'tubos';
    const novo = { id: C.slug(nome) + '-' + uid().slice(0, 4), nome: nome.trim(), itens: [],
      semTubos: tipo === 'parametros', tipo, tipoEditado: true };
    tocarSecao('onde'); tocarSecao('tubos'); planta().postos.push(novo); draft.postoId = novo.id; refresh(); toast('Posto salvo.');
  });
  on('#add-item', 'click', () => {
    if (!checklistAberto && !posto()) return toast('Cadastre/selecione um posto primeiro.');
    checklistAberto = !checklistAberto;
    if (checklistAberto) checklistDestino = checklistDestinoPadrao();
    else { checklistDestino = null; checklistPreview = null; checklistTexto = ''; }
    refresh();
  });
  on('#check-posto', 'change', e => {
    checklistTexto = ($('#check-texto') || {}).value || checklistTexto;
    const [areaId, plantaId, postoId] = e.target.value.split('|').map(decodeURIComponent);
    checklistDestino = { areaId, plantaId, postoId };
    refresh();
  });
  on('#check-salvo', 'change', e => {
    const item = dadosSalvos().checklists.find(c => c.rotulo === e.target.value);
    if (!item) return;
    checklistPreview = { texto: '', itens: item.itens.map(it =>
      Object.assign({}, it)) };
    checklistTexto = item.itens.map(it => [it.nome, it.unidade || '',
      it.faixaMin || '', it.faixaMax || ''].join(';').replace(/;+$/, '')).join('\n');
    refresh(); toast('Checklist de ' + item.posto + ' carregado. Confira a prévia e salve no posto destino.');
  });
  on('#check-previa', 'click', () => {
    const texto = ($('#check-texto') || {}).value || '';
    checklistTexto = texto;
    checklistPreview = { texto, itens: C.parseChecklistText(texto) }; refresh();
  });
  on('#check-modelo', 'click', () =>
    baixar('modelo-checklist-dpv.csv', 'Item;Unidade;Mínimo;Máximo\nLuminosidade;lux;;\nVisual da superfície;;;\nEspessura;mm;10;12\n', 'text/csv'));
  on('#check-arquivo', 'change', async e => {
    const arquivo = e.target.files && e.target.files[0]; if (!arquivo) return;
    try {
      const itens = await importarChecklistArquivo(arquivo);
      checklistTexto = itens.map(i => [i.nome, i.unidade || '', i.faixaMin || '', i.faixaMax || '']
        .join(';').replace(/;+$/, '')).join('\n');
      checklistPreview = { texto: checklistTexto, itens };
      refresh(); toast(itens.length + ' item(ns) na prévia. Confira e salve.');
    } catch (err) { toast(err.message || 'Não consegui ler o arquivo.'); }
  });
  document.querySelectorAll('[data-check-nome]').forEach(inp => inp.addEventListener('input', () => {
    if (checklistPreview) checklistPreview.itens[+inp.dataset.checkNome].nome = inp.value;
  }));
  document.querySelectorAll('[data-check-unidade]').forEach(inp => inp.addEventListener('input', () => {
    if (checklistPreview) checklistPreview.itens[+inp.dataset.checkUnidade].unidade = inp.value;
  }));
  document.querySelectorAll('[data-check-faixa-min]').forEach(inp => inp.addEventListener('input', () => {
    if (checklistPreview) checklistPreview.itens[+inp.dataset.checkFaixaMin].faixaMin = inp.value;
  }));
  document.querySelectorAll('[data-check-faixa-max]').forEach(inp => inp.addEventListener('input', () => {
    if (checklistPreview) checklistPreview.itens[+inp.dataset.checkFaixaMax].faixaMax = inp.value;
  }));
  document.querySelectorAll('[data-check-del]').forEach(b => b.addEventListener('click', () => {
    if (checklistPreview) checklistPreview.itens.splice(+b.dataset.checkDel, 1); refresh();
  }));
  on('#check-cancelar', 'click', () => { checklistPreview = null; checklistDestino = null; checklistTexto = ''; checklistAberto = false; refresh(); });
  on('#check-salvar', 'click', () => {
    const destino = postoChecklistSelecionado();
    if (!destino || !checklistPreview) return toast('Escolha o posto / atividade primeiro.');
    const st = destino.posto;
    const r = C.mergeChecklist(st.itens || [], checklistPreview.itens);
    st.itens = r.itens; checklistPreview = null; checklistDestino = null; checklistTexto = '';
    checklistAberto = false; save();
    tocarSecao('tubos'); refresh();
    toast(r.adicionados + ' inspeção(ões) salva(s) em ' + st.nome +
      (r.faixasAtualizadas ? '; ' + r.faixasAtualizadas + ' faixa(s) atualizada(s)' : '') +
      (r.duplicados ? '; ' + r.duplicados + ' repetida(s) sem duplicar.' : '.'));
  });
  [['#f-verificador','verificador'],['#f-data','data'],['#f-ti','turnoInicio'],['#f-tf','turnoFim'],
   ['#f-sl','shiftLeader'],['#f-projeto','projeto'],['#f-cliente','cliente'],['#f-dimensoes','dimensoes'],
   ['#f-resumo','resumo'],['#f-ocorrencias','ocorrencias'],
   ['#f-paradas','paradas'],['#f-seguranca','seguranca'],['#f-pendencias','pendencias']]
   .forEach(([id, k]) => on(id, 'input', e => { draft[k] = e.target.value; persistDraft(); }));
  /* ao escolher um projeto já cadastrado, completa cliente/dimensões conhecidos */
  on('#f-projeto', 'change', e => {
    const achado = dadosSalvos().projetos.find(p => p.projeto && p.projeto.trim().toLowerCase() === e.target.value.trim().toLowerCase());
    if (!achado) return;
    if (achado.cliente) { draft.cliente = achado.cliente; const c = $('#f-cliente'); if (c) c.value = achado.cliente; }
    if (achado.dimensoes) { draft.dimensoes = achado.dimensoes; const d = $('#f-dimensoes'); if (d) d.value = achado.dimensoes; }
    persistDraft();
  });
  /* v87: adicionar (pelo card direto ou pelo botão) entra como linha
     compacta; o card do cadastrado some da lista de escolha. */
  const adicionarMateriaPrima = nova => {
    if (draft.materiasPrimas.some(m0 => { const m = C.normalizarMateriaPrima(m0);
      return normCaixa(m.tipo) === normCaixa(nova.tipo) && m.lote === nova.lote &&
        m.fabricante === nova.fabricante && m.escopo === nova.escopo; })) {
      toast('Essa matéria-prima já está neste posto.'); return false; }
    tocarSecao('materiaPrima'); draft.materiasPrimas.push(nova); mpSalvaSelecionada = null;
    C.reativarCadastro(db, 'materiasPrimas', nova);
    db.materiasPrimas = C.opcoesDadosSalvos(Object.assign({}, db,
      { materiasPrimas: [nova].concat(db.materiasPrimas || []) })).materiasPrimas;
    refresh(); toast('Matéria-prima adicionada.'); return true;
  };
  const adicionarInspetor = insp => {
    if (draft.inspetores.some(i => normCaixa(i.nome) === normCaixa(insp.nome) &&
        normCaixa(i.matricula) === normCaixa(insp.matricula))) {
      toast('Esse inspetor já está neste posto.'); return false; }
    tocarSecao('inspetores'); draft.inspetores.push(insp);
    C.reativarCadastro(db, 'inspetores', insp);
    db.inspetores = C.opcoesDadosSalvos(Object.assign({}, db,
      { inspetores: [insp].concat(db.inspetores || []) })).inspetores
      .map(({nome, matricula}) => ({ nome, matricula }));
    refresh(); toast('Inspetor adicionado.'); return true;
  };
  const adicionarInstrumento = inst => {
    if (draft.instrumentos.some(i => normCaixa(i.nome) === normCaixa(inst.nome) &&
        normCaixa(i.codigo) === normCaixa(inst.codigo))) {
      toast('Esse instrumento já está neste posto.'); return false; }
    tocarSecao('instrumentos'); draft.instrumentos.push(inst);
    C.reativarCadastro(db, 'instrumentos', inst);
    db.instrumentos = C.opcoesDadosSalvos(Object.assign({}, db,
      { instrumentos: [inst].concat(db.instrumentos || []) })).instrumentos
      .map(({nome, codigo, calibracao, situacao}) => ({ nome, codigo, calibracao, situacao }));
    const avisoInst = C.statusCalibracao(inst, C.dataLocalISO());
    refresh(); if (avisoInst.texto) toast(avisoInst.texto); return true;
  };
  /* v70: tocar num chip recente preenche os campos ligados.
     v87: nos três temas, tocar no card do cadastrado adiciona direto. */
  on('#mp-tipo', 'change', e => {
    const salvos = dadosSalvos();
    const achada = opcoesCaixa(salvos.materiasPrimas)
      .find(o => o.valor === e.target.value) ||
      opcoesCaixa(salvos.materiasPrimas)
        .find(o => normCaixa(o.item.tipo) === normCaixa(e.target.value));
    mpSalvaSelecionada = achada ? JSON.parse(JSON.stringify(achada.item)) : null;
    if (!achada) return;
    if (e.target.dataset.recenteDireto &&
        opcoesCaixa(salvos.materiasPrimas).some(o => o.valor === e.target.value)) {
      const nova = C.normalizarMateriaPrima(JSON.parse(JSON.stringify(achada.item)));
      delete nova.rotulo;
      adicionarMateriaPrima(nova);
      return;
    }
    const m = achada.item;
    e.target.value = m.tipo;
    const lote = $('#mp-lote'), fab = $('#mp-fab'), dh = $('#mp-datahora'),
          escopo = $('#mp-escopo'), obs = $('#mp-obs');
    if (lote) lote.value = m.lote || '';
    if (fab) fab.value = m.fabricante || '';
    if (dh) dh.value = m.dataHoraInicio || '';
    if (escopo) escopo.value = m.escopo === 'posto' ? 'posto' : 'geral';
    if (obs) obs.value = m.obs || '';
  });
  on('#insp-nome', 'change', e => {
    const achado = opcoesCaixa(dadosSalvos().inspetores)
      .find(o => o.valor === e.target.value) ||
      opcoesCaixa(dadosSalvos().inspetores)
        .find(o => normCaixa(o.item.nome) === normCaixa(e.target.value));
    if (!achado) return;
    if (e.target.dataset.recenteDireto &&
        opcoesCaixa(dadosSalvos().inspetores).some(o => o.valor === e.target.value)) {
      adicionarInspetor({ nome: achado.item.nome, matricula: achado.item.matricula || '' });
      return;
    }
    e.target.value = achado.item.nome;
    const mat = $('#insp-mat'); if (mat) mat.value = achado.item.matricula || '';
  });
  on('#inst-nome', 'change', e => {
    const achado = opcoesCaixa(dadosSalvos().instrumentos)
      .find(o => o.valor === e.target.value) ||
      opcoesCaixa(dadosSalvos().instrumentos)
        .find(o => normCaixa(o.item.nome) === normCaixa(e.target.value));
    if (!achado) return;
    if (e.target.dataset.recenteDireto &&
        opcoesCaixa(dadosSalvos().instrumentos).some(o => o.valor === e.target.value)) {
      adicionarInstrumento({ nome: achado.item.nome, codigo: achado.item.codigo || '',
        calibracao: achado.item.calibracao || '',
        situacao: achado.item.situacao || 'Conforme' });
      return;
    }
    e.target.value = achado.item.nome;
    const cod = $('#inst-cod'), cal = $('#inst-cal'), sit = $('#inst-sit');
    if (cod) cod.value = achado.item.codigo || '';
    if (cal) cal.value = achado.item.calibracao || '';
    if (sit) sit.value = achado.item.situacao || 'Conforme';
  });
  [['#f-uim-status','status'],
   ['#f-uim-observacao','observacao']]
   .forEach(([id, k]) => on(id, k === 'status' ? 'change' : 'input', e => {
     draft.registroUIM = C.normalizarRegistroUIM(draft);
     draft.registroUIM[k] = e.target.value; persistDraft();
     if (k === 'status') {
       const obs = $('#f-uim-observacao');
       if (obs) obs.placeholder = e.target.value === 'nao_registrado'
         ? 'Por que não foi registrado no UIM?'
         : 'Algo relevante sobre o registro';
     }
   }));
  /* v87: "editar" pequeno da linha compacta abre/fecha o bloco completo */
  document.querySelectorAll('[data-editmp],[data-editinsp],[data-editinst]')
    .forEach(b => b.addEventListener('click', () => {
      const chave = b.dataset.editmp !== undefined ? 'mp:' + b.dataset.editmp
        : b.dataset.editinsp !== undefined ? 'insp:' + b.dataset.editinsp
        : 'inst:' + b.dataset.editinst;
      if (selecionadoEditando.has(chave)) selecionadoEditando.delete(chave);
      else selecionadoEditando.add(chave);
      refresh();
    }));
  document.querySelectorAll('[data-insp-edit]').forEach(inp =>
    inp.addEventListener('input', () => {
      const i = +inp.dataset.inspIdx;
      if (!draft.inspetores[i]) return;
      tocarSecao('inspetores');
      draft.inspetores[i][inp.dataset.inspEdit] = inp.value;
      persistDraft();
    }));
  document.querySelectorAll('[data-inst-edit]').forEach(inp =>
    inp.addEventListener(inp.tagName === 'SELECT' ? 'change' : 'input', () => {
      const i = +inp.dataset.instIdx;
      if (!draft.instrumentos[i]) return;
      tocarSecao('instrumentos');
      draft.instrumentos[i][inp.dataset.instEdit] = inp.value;
      if (inp.tagName === 'SELECT') refresh(); else persistDraft();
    }));
  document.querySelectorAll('[data-mp-edit]').forEach(inp => inp.addEventListener(
    inp.tagName === 'SELECT' ? 'change' : 'input', () => {
      const i = +inp.dataset.mpIdx;
      if (!draft.materiasPrimas[i]) return;
      tocarSecao('materiaPrima');
      draft.materiasPrimas[i] =
        C.atualizarMateriaPrimaEditada(draft.materiasPrimas[i], inp.dataset.mpEdit, inp.value);
      if (inp.dataset.mpEdit === 'escopo') refresh(); else persistDraft();
    }));
  on('#mp-add', 'click', () => { const tipo = $('#mp-tipo').value.trim(); if (!tipo) return toast('Informe o produto.');
    let nova;
    if (mpSalvaSelecionada && normCaixa(mpSalvaSelecionada.tipo) === normCaixa(tipo)) {
      /* veio do chip recente: mantém a linha do tempo/troca de lote já salva */
      nova = C.normalizarMateriaPrima(JSON.parse(JSON.stringify(mpSalvaSelecionada)));
      delete nova.rotulo;
      nova = C.atualizarMateriaPrimaEditada(nova, 'lote', $('#mp-lote').value.trim());
      nova = C.atualizarMateriaPrimaEditada(nova, 'fabricante', $('#mp-fab').value.trim());
      if ($('#mp-datahora').value)
        nova = C.atualizarMateriaPrimaEditada(nova, 'dataHoraInicio', $('#mp-datahora').value);
      nova = C.atualizarMateriaPrimaEditada(nova, 'escopo', $('#mp-escopo').value);
      nova = C.atualizarMateriaPrimaEditada(nova, 'obs', $('#mp-obs').value.trim());
      nova.tipo = tipo;
    } else nova = C.normalizarMateriaPrima({ tipo, lote: $('#mp-lote').value.trim(),
      dataHoraInicio: $('#mp-datahora').value, fabricante: $('#mp-fab').value.trim(),
      escopo: $('#mp-escopo').value, obs: $('#mp-obs').value.trim() });
    adicionarMateriaPrima(nova); });
  document.querySelectorAll('[data-trocar-lote]').forEach(b => b.addEventListener('click', () => {
    const i = +b.dataset.trocarLote, atual = draft.materiasPrimas[i]; if (!atual) return;
    const loteNovo = (document.querySelector('[data-mp-novo-lote="' + i + '"]') || {}).value || '';
    const dataHora = (document.querySelector('[data-mp-troca-datahora="' + i + '"]') || {}).value || '';
    const r = C.trocarLoteMateriaPrima(atual, { loteNovo, dataHora });
    if (!r.ok) return toast(r.erro);
    tocarSecao('materiaPrima'); draft.materiasPrimas[i] = r.materia; refresh();
    toast('Troca de lote registrada em ' + C.fmtDataHora(dataHora) + ' — rastreabilidade guardada.');
  }));
  on('#insp-add', 'click', () => { const nome = $('#insp-nome').value.trim(); if (!nome) return toast('Informe o nome do inspetor.');
    adicionarInspetor({ nome, matricula: $('#insp-mat').value.trim() }); });
  on('#inst-add', 'click', () => { const nome = $('#inst-nome').value.trim(); if (!nome) return toast('Informe o instrumento.');
    adicionarInstrumento({ nome, codigo: $('#inst-cod').value.trim(),
      calibracao: $('#inst-cal').value, situacao: $('#inst-sit').value }); });
  document.querySelectorAll('[data-param-val]').forEach(inp => inp.addEventListener('input', () => {
    const c = (draft.parametros || [])[+inp.dataset.paramVal]; if (!c) return;
    c.valor = inp.value; tocarSecao('tubos'); atualizarCalculosTela(true); atualizarEstadosSecoes();
  }));
  document.querySelectorAll('[data-param-unidade]').forEach(inp => inp.addEventListener('input', () => {
    const c = (draft.parametros || [])[+inp.dataset.paramUnidade]; if (!c) return;
    c.unidade = inp.value; salvarUnidadeInspecao(c.nome, inp.value, +inp.dataset.paramUnidade);
    tocarSecao('tubos'); atualizarCalculosTela(true);
  }));
  document.querySelectorAll('[data-param-medicao]').forEach(inp => inp.addEventListener('input', () => {
    const [i, j] = inp.dataset.paramMedicao.split(':').map(Number);
    const c = (draft.parametros || [])[i]; if (!c) return;
    c.medicoes = Array.isArray(c.medicoes) ? c.medicoes : [];
    c.medicoes[j] = inp.value; tocarSecao('tubos');
    atualizarCalculosTela(true); atualizarEstadosSecoes();
  }));
  document.querySelectorAll('[data-param-seg]').forEach(seg => seg.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const c = (draft.parametros || [])[+seg.dataset.paramSeg]; if (!c) return;
    c.status = c.status === b.dataset.st ? '' : b.dataset.st;
    tocarSecao('tubos'); persistDraft(); refresh();
  }));
  on('#p-todos', 'click', () => {
    (draft.parametros || []).forEach(c => { c.status = 'conforme'; });
    tocarSecao('tubos'); persistDraft(); refresh();
  });
  document.querySelectorAll('[data-nc-param]').forEach(b => b.addEventListener('click', () =>
    abrirNC(null, (draft.parametros || [])[+b.dataset.ncParam])));
  document.querySelectorAll('[data-unidade]').forEach(inp => inp.addEventListener('input', () => {
    const i = +inp.dataset.unidade, s = posto(), it = s && s.itens[i];
    if (it) salvarUnidadeInspecao(it.nome, inp.value, i);
  }));
  document.querySelectorAll('[data-val],[data-unidade],[data-medicao]').forEach(inp =>
    inp.addEventListener('input', () => atualizarCalculosTela(false)));
  // checklist segmentado
  const estado = {};
  document.querySelectorAll('[data-seg]').forEach(seg => seg.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    estado[seg.dataset.seg] = b.dataset.st;
    seg.querySelectorAll('button').forEach(x => x.className = x === b ? 'on-' + b.dataset.st : '');
  }));
  on('#t-todos', 'click', () => { if (tubosBloqueados()) return toast('Seção concluída — desfaça a conclusão para editar.'); document.querySelectorAll('[data-seg]').forEach(seg => {
    estado[seg.dataset.seg] = 'conforme';
    seg.querySelectorAll('button').forEach(x => x.className = x.dataset.st === 'conforme' ? 'on-conforme' : '');
  }); });
  document.querySelectorAll('[data-tubo-edit]').forEach(det => det.addEventListener('toggle', () => {
    const chave = chaveTuboAberto(+det.dataset.tuboEdit);
    if (det.open) tubosAbertos.add(chave); else tubosAbertos.delete(chave);
  }));
  document.querySelectorAll('[data-edit-numero]').forEach(inp => {
    inp.addEventListener('input', () => {
      if (tubosBloqueados()) return;
      const i = +inp.dataset.editNumero, t = draft.tubos[i]; if (!t) return;
      t.numero = inp.value;
      const resumo = document.querySelector('[data-tubo-resumo-numero="' + i + '"]');
      if (resumo) resumo.textContent = inp.value || '(sem número)';
      persistDraft(); atualizarEstadosSecoes();
    });
    /* v81: editar p/ um número que já existe no turno avisa o repetido. */
    inp.addEventListener('change', () => {
      const i = +inp.dataset.editNumero, t = draft.tubos[i]; if (!t) return;
      const outros = tubosDoTurnoDraft().filter(x => x !== t);
      const aviso = C.avisoTuboRepetido(t.numero, outros, t.situacao);
      if (aviso) toast(aviso);
    });
  });
  document.querySelectorAll('[data-edit-situacao]').forEach(sel => sel.addEventListener('change', () => {
    if (tubosBloqueados()) return;
    const i = +sel.dataset.editSituacao, t = draft.tubos[i]; if (!t) return;
    const outroWrap = document.querySelector('[data-edit-situacao-outro-wrap="' + i + '"]');
    const outroInp = document.querySelector('[data-edit-situacao-outro="' + i + '"]');
    if (sel.value === 'Outro') {
      if (outroWrap) outroWrap.hidden = false;
      const resolvida = C.resolverSituacaoTubo('Outro', outroInp ? outroInp.value : '');
      t.situacao = resolvida.ok ? resolvida.situacao : 'Outro';
      if (resolvida.ok) lembrarSituacaoOutro(t.situacao);
      if (outroInp) outroInp.focus();
    } else {
      if (outroWrap) outroWrap.hidden = true;
      t.situacao = sel.value;
    }
    const chip = document.querySelector('[data-tubo-resumo-situacao="' + i + '"]');
    if (chip) { chip.textContent = t.situacao;
      chip.className = 'sit ' + classeSituacaoTubo(t.situacao); }
    const wrap = document.querySelector('[data-edit-motivo-wrap="' + i + '"]');
    if (wrap) wrap.hidden = !C.situacaoExigeMotivo(t.situacao);
    const presets = document.querySelector('[data-edit-motivo-presets="' + i + '"]');
    if (presets) presets.hidden = t.situacao !== 'Não acompanhado';
    if (!C.situacaoExigeMotivo(t.situacao)) {
      t.motivo = '';
      const motivoInp = document.querySelector('[data-edit-motivo="' + i + '"]');
      if (motivoInp) motivoInp.value = '';
    }
    persistDraft(); atualizarEstadosSecoes();
    /* v81: virou Retrabalhado/Liberado e havia pendência do mesmo tubo
       no turno — ela baixa da compilação do Geral. */
    if (C.SITUACOES_RESOLVEM_PENDENCIA.includes(t.situacao) &&
        C.pendenciasResolvidasTubos(tubosDoTurnoDraft())
          .some(b => C.chaveNumeroTubo(b.numero) === C.chaveNumeroTubo(t.numero)))
      toast('Tubo ' + t.numero + ' ' + t.situacao.toLowerCase() +
        ' — pendência baixada do Geral, histórico preservado.');
  }));
  document.querySelectorAll('[data-edit-situacao-outro]').forEach(inp => {
    const aplicar = () => {
      if (tubosBloqueados()) return;
      const i = +inp.dataset.editSituacaoOutro, t = draft.tubos[i]; if (!t) return;
      const resolvida = C.resolverSituacaoTubo('Outro', inp.value);
      t.situacao = resolvida.ok ? resolvida.situacao : 'Outro';
      const chip = document.querySelector('[data-tubo-resumo-situacao="' + i + '"]');
      if (chip) { chip.textContent = resolvida.ok ? t.situacao : 'Outro';
        chip.className = 'sit ' + classeSituacaoTubo(t.situacao); }
      persistDraft(); atualizarEstadosSecoes();
    };
    inp.addEventListener('input', aplicar);
    inp.addEventListener('change', () => { aplicar();
      const t = draft.tubos[+inp.dataset.editSituacaoOutro];
      if (t) lembrarSituacaoOutro(t.situacao); });
  });
  document.querySelectorAll('[data-edit-motivo]').forEach(inp => inp.addEventListener('input', () => {
    if (tubosBloqueados()) return;
    const t = draft.tubos[+inp.dataset.editMotivo]; if (!t) return;
    t.motivo = inp.value; persistDraft(); atualizarEstadosSecoes();
  }));
  document.querySelectorAll('[data-edit-val]').forEach(inp => inp.addEventListener('input', () => {
    if (tubosBloqueados()) return;
    const [ti, ci] = inp.dataset.editVal.split(':').map(Number);
    const c = draft.tubos[ti] && draft.tubos[ti].checklist[ci]; if (!c) return;
    c.valor = inp.value; atualizarCalculosTuboEdit(ti);
  }));
  document.querySelectorAll('[data-edit-unidade]').forEach(inp => inp.addEventListener('input', () => {
    if (tubosBloqueados()) return;
    const [ti, ci] = inp.dataset.editUnidade.split(':').map(Number);
    const c = draft.tubos[ti] && draft.tubos[ti].checklist[ci]; if (!c) return;
    c.unidade = inp.value; salvarUnidadeInspecao(c.nome, inp.value, ci);
    atualizarCalculosTuboEdit(ti);
  }));
  document.querySelectorAll('[data-edit-medicao]').forEach(inp => inp.addEventListener('input', () => {
    if (tubosBloqueados()) return;
    const [ti, ci, j] = inp.dataset.editMedicao.split(':').map(Number);
    const c = draft.tubos[ti] && draft.tubos[ti].checklist[ci]; if (!c) return;
    c.medicoes = Array.isArray(c.medicoes) ? c.medicoes : [];
    c.medicoes[j] = inp.value; atualizarCalculosTuboEdit(ti);
  }));
  document.querySelectorAll('[data-edit-seg]').forEach(seg => seg.addEventListener('click', e => {
    if (tubosBloqueados()) return;
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const [ti, ci] = seg.dataset.editSeg.split(':').map(Number);
    const t = draft.tubos[ti], c = t && t.checklist[ci]; if (!c) return;
    c.status = c.status === b.dataset.st ? '' : b.dataset.st;
    seg.querySelectorAll('button').forEach(x => x.className = x.dataset.st === c.status ? 'on-' + c.status : '');
    const areaNC = document.querySelector('[data-nc-area="' + ti + '"]');
    if (areaNC) { areaNC.innerHTML = botoesNCTuboHtml(t, ti, false); bindBotoesNCTubo(areaNC); }
    atualizarCalculosTuboEdit(ti);
  }));
  on('#t-prefixo', 'input', e => { if (tubosBloqueados()) return; db.prefixoTubo = e.target.value; save(); atualizarAvisoTuboRepetido(); });
  on('#t-numero', 'input', () => atualizarAvisoTuboRepetido());
  on('#t-situacao', 'change', e => {
    atualizarAvisoTuboRepetido();
    $('#t-motivo-wrap').hidden = !C.situacaoExigeMotivo(e.target.value);
    const presets = $('#t-motivo-presets');
    if (presets) presets.hidden = e.target.value !== 'Não acompanhado';
    const outroWrap = $('#t-situacao-outro-wrap');
    if (outroWrap) outroWrap.hidden = e.target.value !== 'Outro';
    if (e.target.value === 'Outro' && $('#t-situacao-outro')) $('#t-situacao-outro').focus();
  });
  on('#t-add', 'click', () => {
    if (tubosBloqueados()) return toast('Seção concluída — desfaça a conclusão para editar.');
    const prefixo = ($('#t-prefixo') || {}).value || '';
    db.prefixoTubo = prefixo.trim(); save();
    const numero = C.numeroCompleto(prefixo, $('#t-numero').value), motivo = ($('#t-motivo') || {}).value || '';
    const situacaoResolvida = C.resolverSituacaoTubo($('#t-situacao').value,
      ($('#t-situacao-outro') || {}).value || '');
    if (!$('#t-numero').value.trim()) return toast('Informe o número do tubo.');
    if (!situacaoResolvida.ok) return toast(situacaoResolvida.erro);
    const situacao = situacaoResolvida.situacao;
    if (C.situacaoExigeMotivo(situacao) && !motivo.trim()) return toast('Motivo/disposição é obrigatório para ' + situacao + '.');
    /* v81: tubo repetido é identificado; mesma situação pede confirmação
       (pode ser duplicado), situação nova entra como histórico. */
    const avisoRepetido = C.avisoTuboRepetido(numero, tubosDoTurnoDraft(), situacao);
    const anteriores = tubosDoTurnoDraft().filter(t =>
      C.chaveNumeroTubo(t.numero) === C.chaveNumeroTubo(numero));
    const ultimaSituacao = anteriores.length
      ? C.nomeSituacaoAtual(anteriores[anteriores.length - 1].situacao) : '';
    if (avisoRepetido && ultimaSituacao === situacao &&
        !confirm(avisoRepetido + '\n\nAdicionar mesmo assim como novo lançamento?'))
      return;
    lembrarSituacaoOutro(situacao);
    const s = posto();
    /* v72: garante a unidade digitada no checklist do posto mesmo se o
       evento de digitação não tiver disparado; vazio limpa a unidade. */
    s.itens.forEach((it, i) => {
      const inp = document.querySelector('[data-unidade="' + i + '"]');
      if (inp) salvarUnidadeInspecao(it.nome, inp.value, i);
    });
    tocarSecao('tubos'); draft.tubos.push({ numero, situacao,
      motivo: C.situacaoExigeMotivo(situacao) ? motivo.trim() : '',
      checklist: C.aplicarCalculosChecklist(s.itens.map((it, i) => {
        const qtd = C.qtdMedicoesItem(it);
        return { nome: C.nomeItemAtual(it.nome),
          unidade: (document.querySelector('[data-unidade="' + i + '"]') ? document.querySelector('[data-unidade="' + i + '"]').value : (it.unidade || '')).trim(),
          status: estado[i] || '',
          valor: (document.querySelector('[data-val="' + i + '"]') || {}).value || '',
          calculado: C.ehPontoOrvalho(it.nome) || C.ehDeltaT(it.nome),
          ...C.faixaFields(it),
          ...(qtd ? { qtdMedicoes: qtd, medicoes: Array.from({ length: qtd }, (_, j) =>
            (document.querySelector('[data-medicao="' + i + ':' + j + '"]') || {}).value || '') } : {}) };
      })) });
    refresh();
    toast(avisoRepetido && ultimaSituacao === 'Pendente' &&
      C.SITUACOES_RESOLVEM_PENDENCIA.includes(situacao)
      ? 'Tubo ' + numero + ' ' + situacao.toLowerCase() +
        ' — pendência baixada do Geral, histórico preservado.'
      : avisoRepetido
        ? 'Tubo ' + numero + ' adicionado de novo (' + situacao +
          ') — repetido identificado, histórico preservado.'
        : 'Tubo ' + numero + ' adicionado (' + draft.tubos.length + ' no report).');
  });
  on('#r-resultado', 'change', e => { $('#r-motivo-wrap').hidden = e.target.value !== 'Bloqueado'; });
  on('#r-add', 'click', () => {
    const produto = $('#r-produto').value.trim(), resultado = $('#r-resultado').value, motivo = ($('#r-motivo') || {}).value || '';
    if (!produto) return toast('Informe o produto/insumo.');
    if (resultado === 'Bloqueado' && !motivo.trim()) return toast('Motivo é obrigatório para bloqueio.');
    tocarSecao('tubos'); draft.recebimentos.push({ produto, fornecedor: $('#r-forn').value.trim(), lote: $('#r-lote').value.trim(),
      quantidade: $('#r-qtd').value.trim(), certificado: $('#r-cert').value.trim(), resultado, motivo: motivo.trim() });
    refresh(); toast('Recebimento adicionado.');
  });
  on('#f-foto-evidencias', 'change', e => { adicionarFotos(e.target.files); e.target.value = ''; });
  document.querySelectorAll('[data-foto-legenda]').forEach(inp =>
    inp.addEventListener('input', () => {
      const i = +inp.dataset.fotoLegenda, atual = draft.fotos[i];
      draft.fotos[i] = { ...C.normalizarFoto(atual), legenda: inp.value };
      tocarSecao('fotos'); persistDraft();
    }));
  document.querySelectorAll('[data-foto-vinculo]').forEach(sel =>
    sel.addEventListener('change', () => {
      const i = +sel.dataset.fotoVinculo, atual = draft.fotos[i];
      draft.fotos[i] = { ...C.normalizarFoto(atual), vinculo: sel.value };
      tocarSecao('fotos'); persistDraft();
      toast('Foto ' + (i + 1) + ' vinculada a: ' + sel.value);
    }));
  document.querySelectorAll('[data-delmp],[data-delinsp],[data-delinst],[data-deltubo],[data-delrec],[data-delfoto]')
    .forEach(b => b.addEventListener('click', () => {
      const map = { delmp: 'materiasPrimas', delinsp: 'inspetores', delinst: 'instrumentos', deltubo: 'tubos', delrec: 'recebimentos', delfoto: 'fotos' };
      const secMap = { delmp: 'materiaPrima', delinsp: 'inspetores', delinst: 'instrumentos', deltubo: 'tubos', delrec: 'tubos', delfoto: 'fotos' };
      for (const k in map) if (b.dataset[k] !== undefined) {
        if (secMap[k] === 'tubos' && tubosBloqueados()) return toast('Seção concluída — desfaça a conclusão para editar.');
        tocarSecao(secMap[k]);
        const prefixo = { delmp: 'mp', delinsp: 'insp', delinst: 'inst' }[k];
        if (prefixo) {
          const idx = +b.dataset[k], novas = new Set();
          selecionadoEditando.forEach(chave => {
            const [pre, num] = chave.split(':');
            if (pre !== prefixo) novas.add(chave);
            else if (+num < idx) novas.add(chave);
            else if (+num > idx) novas.add(pre + ':' + (+num - 1));
          });
          selecionadoEditando = novas;
        }
        draft[map[k]].splice(+b.dataset[k], 1); }
      refresh();
    }));
  document.querySelectorAll('[data-geral-campo],[data-geral-uim]').forEach(el =>
    el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => capturarGeralEditado()));
  document.querySelectorAll('[data-preset-geral]').forEach(b => b.addEventListener('click', e => {
    e.preventDefault();
    const k = b.dataset.presetGeral, ta = $('#g-' + k); if (!ta) return;
    const r = C.aplicarSemNoTurno(ta.value, k); if (!r) return;
    if (r.acao === 'ja-tem') return toast('Já está preenchido assim.');
    if (r.acao === 'acrescentar' && !confirm('Já há texto neste campo do Geral. Acrescentar “' + C.SEM_NO_TURNO[k] + '” sem apagar o que foi escrito?')) return;
    ta.value = r.texto; capturarGeralEditado(); ta.focus();
    toast('Preset aplicado no Geral do turno.');
  }));
  on('#btn-compilar-geral', 'click', () => {
    const turno = turnoDoDraft();
    const compilado = C.compilarGeralTurno(turno, ncsDoTurno(turno));
    if (C.precisaConfirmarCompilacao(turnoDraft.geralTurno, compilado) &&
        !confirm('Você editou o Geral do turno. Gerar a compilação de novo substitui suas edições do Geral (o detalhe dos postos não muda). Continuar?')) return;
    turnoDraft.geralTurno = compilado;
    persistDraft(); renderMontar();
    toast('Geral do turno compilado de todos os postos.');
  });
  on('#btn-salvar-rascunho', 'click', salvarRascunhoVisivel);
  on('#btn-salvar-rascunho-final', 'click', salvarRascunhoVisivel);
  on('#btn-salvar', 'click', salvarReport);
  on('#btn-email', 'click', () => { const t = turnoDoDraft(); copiarEmail(t, { ncs: ncsDoTurno(t), geral: true }); });
  on('#btn-whats', 'click', () => { const t = turnoDoDraft();
    copiar(C.consolidatedText(t, true, { ncs: ncsDoTurno(t), geral: true }),
      'WhatsApp do turno (Geral + todos os postos) copiado.'); });
  on('#btn-pdf', 'click', () => imprimir(turnoDoDraft(), 'turno'));
  on('#btn-pdf-abrir', 'click', () => imprimir(turnoDoDraft(), 'turno', 'abrir'));
  on('#btn-email-individual', 'click', () => copiarEmail(reportsConsolidados(postoIndividualSelecionado())));
  on('#btn-whats-individual', 'click', () => copiar(C.consolidatedText(reportsConsolidados(postoIndividualSelecionado()), true), 'WhatsApp individual do posto copiado.'));
  on('#btn-pdf-individual', 'click', () => imprimir(reportsConsolidados(postoIndividualSelecionado()), 'individual'));
  on('#btn-pdf-individual-abrir', 'click', () => imprimir(reportsConsolidados(postoIndividualSelecionado()), 'individual', 'abrir'));
  document.querySelectorAll('[data-trocar-posto]').forEach(b =>
    b.addEventListener('click', () => trocarPostoTurno(+b.dataset.trocarPosto)));
  on('#add-posto-turno', 'click', () => adicionarPostoTurno(false));
  on('#add-posto-turno-final', 'click', () => adicionarPostoTurno(false));
  on('#dup-posto-turno', 'click', () => adicionarPostoTurno(true));
  on('#remove-posto-turno', 'click', removerPostoTurno);
  document.querySelectorAll('[data-final-escolha]').forEach(b =>
    b.addEventListener('click', () => {
      finalEscolha = finalEscolha === b.dataset.finalEscolha ? null : b.dataset.finalEscolha;
      renderMontar();
      const sec = document.querySelector('[data-secao="salvar"]');
      if (sec && sec.scrollIntoView) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
  const selPostoFinal = document.querySelector('#saida-posto-individual');
  if (selPostoFinal) selPostoFinal.addEventListener('change', () => {
    finalPostoIndice = +selPostoFinal.value;
    renderMontar();
    const sec = document.querySelector('[data-secao="salvar"]');
    if (sec && sec.scrollIntoView) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.querySelectorAll('[data-previa-canal]').forEach(b =>
    b.addEventListener('click', () => {
      finalPreviaCanal = b.dataset.previaCanal;
      renderMontar();
      const prev = $('#previa-texto-exato');
      if (prev && prev.scrollIntoView) prev.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }));
  document.querySelectorAll('[data-preset-sem]').forEach(b => b.addEventListener('click', e => {
    e.preventDefault();
    const k = b.dataset.presetSem, ta = $('#f-' + k); if (!ta) return;
    const r = C.aplicarSemNoTurno(ta.value, k); if (!r) return;
    if (r.acao === 'ja-tem') return toast('Já está preenchido assim.');
    if (r.acao === 'acrescentar' && !confirm('Já há texto neste campo. Acrescentar “' + C.SEM_NO_TURNO[k] + '” sem apagar o que foi escrito?')) return;
    ta.value = r.texto; draft[k] = r.texto; persistDraft();
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.focus();
  }));
  on('#nc-nova', 'click', () => abrirNC(null));
  bindBotoesNCTubo(document);
  atualizarEstadosSecoes();
  on('#btn-novo', 'click', () => { if (confirm('Começar um report de turno novo? O rascunho atual (todos os postos) é descartado (reports salvos ficam no Histórico).')) { novoTurnoDraft(); refresh(); window.scrollTo(0, 0); } });
}
function refresh() { persistDraft(); renderMontar(); }
function salvarReport() {
  const turno = turnoDoDraft(), erros = C.validateReport(turno);
  const box = $('#erros');
  if (erros.length) { box.innerHTML = '<div class="err"><b>Confira:</b><br>' + erros.map(esc).join('<br>') + '</div>';
    box.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  turno.turno = ''; /* reports novos registram só o horário do turno */
  /* v65: ao salvar, tudo que foi usado fica cadastrado nas listas de
     escolha dos próximos reports (sem preencher o próximo sozinho). */
  C.reativarCadastrosDoTurno(db, turno);
  const salvos = C.opcoesDadosSalvos(Object.assign({}, db,
    { reports: [turno].concat(db.reports || []) }));
  db.projetos = salvos.projetos.map(({projeto, cliente, dimensoes}) =>
    ({ projeto, cliente, dimensoes }));
  db.shiftLeaders = salvos.shiftLeaders;
  db.materiasPrimas = salvos.materiasPrimas;
  db.inspetores = salvos.inspetores.map(({nome, matricula}) => ({ nome, matricula }));
  db.instrumentos = salvos.instrumentos.map(({nome, codigo, calibracao, situacao}) =>
    ({ nome, codigo, calibracao, situacao }));
  turno.salvoEm = new Date().toISOString(); turno.sync = 'pendente';
  const i = db.reports.findIndex(x => x.id === turno.id);
  if (i >= 0) db.reports[i] = turno; else db.reports.unshift(turno);
  const ctx = { areaId: draft.areaId, plantaId: draft.plantaId, postoId: draft.postoId };
  novoTurnoDraft();
  draft.areaId = ctx.areaId; draft.plantaId = ctx.plantaId; draft.postoId = ctx.postoId;
  persistDraft(); renderMontar(); renderHistorico(); renderConsulta(); renderCadastros(); renderSync();
  toast('Report do turno salvo (' + turno.postos.length + ' posto(s)).');
}
function copiar(texto, msg) {
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(() => toast(msg), () => fallbackCopy(texto, msg));
  else fallbackCopy(texto, msg);
}
function fallbackCopy(texto, msg) { const ta = document.createElement('textarea'); ta.value = texto; document.body.appendChild(ta);
  ta.select(); try { document.execCommand('copy'); toast(msg); } catch (e) { toast('Não consegui copiar automaticamente.'); } ta.remove(); }
function copiarEmail(lista, opts) {
  const html = C.emailHtml(lista, opts), texto = C.consolidatedText(lista, false, opts);
  if (navigator.clipboard && window.ClipboardItem && navigator.clipboard.write) {
    navigator.clipboard.write([new ClipboardItem({
      'text/html': new Blob([html], { type: 'text/html' }),
      'text/plain': new Blob([texto], { type: 'text/plain' }) })])
      .then(() => toast('E-mail copiado com tabelas. Cole no Outlook/Gmail.'),
            () => copiar(texto, 'E-mail copiado. Cole no Outlook/Gmail.'));
  } else copiar(texto, 'E-mail copiado. Cole no Outlook/Gmail.');
}
/* PDF gerado no aparelho (vetorial, padrão flash report, com paginação):
   sem a URL/data que a impressão do navegador coloca no arquivo. */
function fotoParaJpeg(src) {
  if (/^data:image\/jpe?g;base64,/.test(src || '')) return Promise.resolve(src);
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = img.naturalWidth || 800; cv.height = img.naturalHeight || 600;
      cv.getContext('2d').drawImage(img, 0, 0);
      resolve(cv.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}
/* v83/v84: no desktop, o botão PDF baixa direto e "Abrir PDF em outra
   aba" abre no navegador (conferir, baixar e anexar no e-mail) — nunca
   navigator.share, cuja tela do Windows pode cair num Outlook sem
   permissão p/ a conta. A aba é aberta já no clique (antes de gerar)
   p/ o navegador não bloquear popup. Só no celular/tablet o botão PDF
   normal continua compartilhando. */
function ehDispositivoMovel() {
  const ua = navigator.userAgent || '';
  if (navigator.userAgentData &&
      typeof navigator.userAgentData.mobile === 'boolean')
    return navigator.userAgentData.mobile;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  /* iPad moderno se apresenta como Mac, mas tem toque */
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}
function abrirAbaPdf() {
  const janela = window.open('', '_blank');
  if (janela) {
    try {
      janela.document.title = 'Gerando PDF do DPV…';
      janela.document.body.innerHTML =
        '<p style="font-family:sans-serif;padding:24px">Gerando o PDF do DPV…</p>';
    } catch (e) { /* aba segue p/ o PDF mesmo sem a mensagem */ }
  }
  return janela;
}
function entregarPdf(blob, nome, titulo, janela) {
  const arquivo = new File([blob], nome, { type: 'application/pdf' });
  if (janela !== undefined) { /* modo abrir em outra aba */
    const url = URL.createObjectURL(arquivo);
    if (janela && !janela.closed) {
      janela.location.href = url;
      try { janela.focus(); } catch (e) {}
      setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000);
      toast('PDF aberto em outra aba — baixe por lá e anexe no e-mail.');
      return Promise.resolve(true);
    }
    /* popup bloqueado: baixa direto, que também resolve p/ anexar */
    const a = document.createElement('a');
    a.href = url; a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Aba bloqueada pelo navegador — PDF baixado: ' + nome);
    return Promise.resolve(true);
  }
  const baixar = () => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('PDF baixado: ' + nome + ' — anexe no e-mail corporativo.');
    return true;
  };
  if (ehDispositivoMovel() && navigator.canShare &&
      navigator.canShare({ files: [arquivo] })) {
    return navigator.share({ files: [arquivo], title: titulo })
      .then(() => { toast('PDF pronto para compartilhar.'); return true; })
      .catch(e => (e && e.name === 'AbortError') ? true : baixar());
  }
  return Promise.resolve(baixar());
}
async function imprimir(rs, escopo, modo) {
  const completo = true; /* v58: sem PDF leve — PDF sempre completo, com fotos */
  const turnoObj = (rs && !Array.isArray(rs) && C.ehReportTurno(rs)) ? rs : null;
  const lista = C.expandirPostos((Array.isArray(rs) ? rs : [rs]).filter(Boolean));
  if (!lista.length) return;
  const janela = modo === 'abrir' ? abrirAbaPdf() : undefined;
  try {
    if (!window.DPVPdf) throw new Error('gerador de PDF indisponível');
    const preparados = [];
    for (const r of lista) {
      const copia = Object.assign({}, r);
      if (completo && (r.fotos || []).length)
        copia.fotos = await Promise.all(r.fotos.map(async f => ({
          src: await fotoParaJpeg(fotoSrc(f)), legenda: fotoLegenda(f),
          vinculo: fotoVinculo(f) })));
      preparados.push(copia);
    }
    const modelos = (escopo === 'turno' && turnoObj)
      ? C.modelosFlashTurno(C.montarReportTurno(turnoObj, preparados),
          { completo, selecao: 'todos', geral: true,
            ncs: ncsDoTurno(turnoObj), ncsDoPosto: r => ncsDoReport(r) })
      : preparados.map(r => C.flashModel(r, { completo, ncs: ncsDoReport(r) }));
    const bytes = window.DPVPdf.buildPdf(modelos);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const nome = 'flash-report-' + (lista[0].data || 'sem-data') + '-' +
      (escopo === 'individual' ? 'individual-' + C.slug(lista[0].posto || 'posto')
        : 'turno-todos-os-postos') +
      '.pdf';
    await entregarPdf(blob, nome,
      escopo === 'individual' ? 'Flash Report individual — ' + (lista[0].posto || 'posto')
        : 'Flash Report do turno — todos os postos', janela);
  } catch (e) {
    if (janela && !janela.closed) janela.close();
    /* reserva: impressão do navegador com a mesma folha do relatório */
    const contadorSecoes = { n: 1 };
    $('#printArea').innerHTML = (escopo === 'turno' && turnoObj)
      ? C.modelosFlashTurno(C.montarReportTurno(turnoObj, preparados),
          { completo, selecao: 'todos', geral: true,
            ncs: ncsDoTurno(turnoObj), ncsDoPosto: r => ncsDoReport(r) })
          .map(m => relatorioHtml(null, completo, m, contadorSecoes)).join('')
      : lista.map(r => relatorioHtml(r, completo, null, contadorSecoes)).join('');
    window.print();
  }
}

/* ---------- Não conformidades (estrutura do DPV HTML, sem Nº UIM) ---------- */
let ncNovoTubo = { numero: '', localizacao_pql: '' };
function persistNcDraft() {
  if (!db) return;
  db.ncRascunho = ncDraft ? C.normalizeNC(ncDraft) : null;
  save();
}
function mostrarAbaNC() {
  document.querySelectorAll('#tabs button[data-tab]').forEach(x =>
    x.classList.toggle('on', x.dataset.tab === 'nc'));
  ['montar','historico','nc','consulta','cadastros','sync','usuarios','sobre']
    .forEach(t => $('#tab-' + t).hidden = t !== 'nc');
}
function abrirNC(tubo, item) {
  const r = reportDoDraft();
  /* rascunho ainda não salvo do mesmo item: reabre como estava */
  if (item && ncDraft && ncDraft.origemReportId === r.id && ncDraft.item === item.nome &&
      !(db.ncs || []).some(nc => nc.id === ncDraft.id)) {
    mostrarAbaNC(); renderNC(); window.scrollTo(0, 0); return;
  }
  ncDraft = C.ncFromReport(r, tubo || {}, item || null, db.ncs || []);
  if (!ncDraft.id) ncDraft.id = uid();
  ncNovoTubo = { numero: '', localizacao_pql: '' };
  persistNcDraft();
  mostrarAbaNC(); renderNC(); window.scrollTo(0, 0);
  toast(item ? 'Não conformidade pré-preenchida a partir do item ' + item.nome + '.'
    : tubo ? 'Não conformidade pré-preenchida a partir do tubo ' + tubo.numero + '.'
    : 'Nova não conformidade: preencha o título e os dados.');
}
function campoNC(k, label, tipo, extra) {
  const v = ncDraft ? ncDraft[k] || '' : '';
  if (tipo === 'textarea')
    return '<label>' + label + '<textarea data-nc-field="' + k + '"' + (extra || '') +
      '>' + esc(v) + '</textarea></label>';
  return '<label>' + label + '<input data-nc-field="' + k + '" value="' + esc(v) + '"' +
    (extra || '') + '></label>';
}
function dimensaoNCHtml(dim) {
  return '<div class="nc-dim"><span class="nc-label">' + esc(dim.rotulo) + '</span>' +
    '<div class="nc-chips" role="group" aria-label="' + esc(dim.rotulo) + '">' +
    C.NC_NIVEIS.map(nivel => '<button type="button" class="chip nc-chip' +
      (ncDraft[dim.chave] === nivel ? ' nc-chip-on' : '') + '" aria-pressed="' +
      (ncDraft[dim.chave] === nivel) + '" title="' +
      esc(dim.rotulo + ' ' + nivel + ': ' + dim.definicoes[nivel]) +
      '" data-nc-nivel="' + dim.chave + '" data-valor="' + esc(nivel) + '">' +
      esc(nivel) + '</button>').join('') + '</div>' +
    '<details class="nc-ajuda"><summary>O que significa cada nível de ' +
    esc(dim.rotulo.toLowerCase()) + '?</summary><ul>' +
    C.NC_NIVEIS.map(nivel => '<li><b>' + esc(nivel) + ':</b> ' +
      esc(dim.definicoes[nivel]) + '.</li>').join('') + '</ul></details></div>';
}
function renderNC() {
  const el = $('#tab-nc'); if (!el || !db) return;
  let form = '';
  if (ncDraft) {
    const minor = ncDraft.classificacao === 'resolvida_minor';
    form = '<div class="card"><h2>Não conformidade' +
      (ncDraft.numero ? ' ' + esc(ncDraft.numero) : '') + '</h2>' +
      '<p class="hint">Documento para anexar no sistema oficial da fábrica: confira, salve, ' +
      'baixe o PDF ou copie o resumo. O report em montagem continua intacto e o rascunho fica preservado neste aparelho.</p>' +
      '<span class="nc-label">Classificação</span><div class="nc-opcoes" role="group" aria-label="Classificação">' +
      Object.entries(C.NC_CLASSIFICACOES).map(([valor, rotulo]) =>
        '<button type="button" class="nc-opcao' + (ncDraft.classificacao === valor
          ? (valor === 'nao_resolvida_nc' ? ' nc-on-vermelho' : ' nc-on-verde') : '') +
        '" aria-pressed="' + (ncDraft.classificacao === valor) +
        '" data-nc-classificacao="' + valor + '">' + esc(rotulo) + '</button>').join('') + '</div>' +
      '<div class="grid" style="margin-top:10px">' +
      campoNC('titulo', 'Título (obrigatório)', '', ' placeholder="Ex.: Etiquetas não conforme — Saída de Fábrica"') +
      campoNC('area', 'Área') + campoNC('planta', C.rotuloPlanta(ncDraft)) +
      campoNC('posto', 'Posto') + campoNC('projeto', 'Projeto') +
      campoNC('cliente', 'Cliente') + campoNC('dimensoes', 'Dimensões nominais') +
      campoNC('data', 'Data', '', ' type="date"') +
      campoNC('turno', 'Turno (letra, se houver)', '', ' placeholder="Ex.: A"') +
      campoNC('verificador', 'Verificador') +
      campoNC('inicio', 'Início do turno', '', ' type="time"') +
      campoNC('fim', 'Fim do turno', '', ' type="time"') +
      campoNC('item', 'Item não conforme') +
      campoNC('valor_medido', 'Valor medido (opcional)') +
      campoNC('unidade', 'Unidade') + '</div>' +
      C.NC_DIMENSOES.map(dimensaoNCHtml).join('') +
      '<div class="grid" style="margin-top:10px">' +
      campoNC('descricao_evento', 'Descrição do evento', 'textarea',
        ' rows="3" placeholder="O que foi identificado, onde e em quais tubos…"') +
      campoNC('requisito_referencia',
        'Requisito violado e referência PIE/QCP/Norma/PRD (opcional)', 'textarea',
        ' rows="2" placeholder="Ex.: requisito e documento de referência, se souber"') +
      '</div></div>' +
      /* tubos afetados */
      '<div class="card"><h2>Tubo(s) afetado(s)</h2>' +
      '<p class="hint">Quantidade: <b id="nc-quantidade">' + C.ncQuantidade(ncDraft) +
      '</b> tubo(s) incluído(s). Desmarque quem não entra nesta não conformidade.</p>' +
      ((ncDraft.tubos || []).length ? '' :
        '<p class="hint">Nenhum tubo agrupado (parâmetro de posto sem tubos ou lista vazia). Adicione abaixo se houver tubo afetado.</p>') +
      (ncDraft.tubos || []).map((t, i) =>
        '<div class="nc-tubo-row"><label class="nc-check"><input type="checkbox" data-nc-tubo-incluir="' + i + '"' +
        (t.incluir !== false ? ' checked' : '') + '> Incluir</label>' +
        '<label>Número do tubo<input data-nc-tubo-numero="' + i + '" value="' + esc(t.numero) + '"></label>' +
        '<label>Localização / PQL<input data-nc-tubo-localizacao="' + i +
        '" placeholder="Ex.: PQL, posição do defeito" value="' + esc(t.localizacao_pql) + '"></label>' +
        '<button type="button" class="danger" data-nc-tubo-remover="' + i + '">remover</button></div>').join('') +
      '<div class="nc-tubo-row nc-tubo-novo">' +
      '<label>Adicionar tubo (número)<input id="nc-novo-numero" placeholder="Ex.: 26 4 1005" value="' +
      esc(ncNovoTubo.numero) + '"></label>' +
      '<label>Localização / PQL<input id="nc-novo-localizacao" value="' +
      esc(ncNovoTubo.localizacao_pql) + '"></label>' +
      '<button type="button" class="ghost" id="nc-tubo-adicionar">+ Adicionar tubo</button></div></div>' +
      /* fotos próprias */
      '<div class="card"><h2>Fotos de evidência</h2>' +
      '<p class="hint">' + (ncDraft.fotos || []).length + ' de 12 foto(s) próprias desta NC. ' +
      'Vincule cada foto (pendência antes × correção depois, tubo, inspeção) e escreva a legenda.</p>' +
      '<div class="foto-acoes"><label class="foto-btn foto-coletar' +
      ((ncDraft.fotos || []).length >= 12 ? ' foto-desativado' : '') + '">' + ICONE_CAMERA +
      '<span>Coletar Evidências</span><input type="file" id="nc-foto-evidencias" accept="image/*" multiple' +
      ((ncDraft.fotos || []).length >= 12 ? ' disabled' : '') + ' hidden></label></div>' +
      '<div class="photos">' + (ncDraft.fotos || []).map((f, i) =>
        '<figure class="foto-item"><img src="' + fotoSrc(f) + '" alt="Foto ' + (i + 1) + '">' +
        '<figcaption>Foto ' + (i + 1) + '</figcaption>' +
        fotoVinculoSelectHtml('data-nc-foto-vinculo="' + i + '"', fotoVinculo(f),
          [ncDraft.item ? 'Inspeção: ' + ncDraft.item : '']) +
        '<input class="foto-legenda" data-nc-foto-legenda="' + i +
        '" placeholder="Legenda (opcional)" value="' + esc(fotoLegenda(f)) + '">' +
        '<button type="button" class="danger foto-remover" data-nc-foto-remover="' + i +
        '">remover</button></figure>').join('') + '</div></div>' +
      /* disposição e fechamento */
      '<div class="card"><h2>Disposição e fechamento</h2>' +
      '<span class="nc-label">Disposição</span><div class="nc-chips">' +
      C.NC_DISPOSICOES.map(valor => '<button type="button" class="chip nc-chip' +
        (ncDraft.disposicao === valor ? ' nc-chip-on-vermelho' : '') +
        '" data-nc-disposicao="' + esc(valor) + '">' + esc(valor) + '</button>').join('') +
      '</div><div class="grid" style="margin-top:10px">' +
      campoNC('disposicao', 'Disposição aplicada ou definida', '',
        ' placeholder="Escolha acima ou escreva"') +
      campoNC('acao_imediata', 'Ação imediata', 'textarea',
        ' rows="2" placeholder="O que foi feito na hora para conter o problema"') +
      (minor ? '' : campoNC('responsavel', 'Responsável', '',
        ' placeholder="Quem responde pela tratativa"')) + '</div>' +
      '<span class="nc-label" style="margin-top:10px">Status</span>' +
      '<div class="nc-opcoes" role="group" aria-label="Status">' +
      [['aberta', 'Aberta'], ['fechada', 'Fechada']].map(([valor, rotulo]) =>
        '<button type="button" class="nc-opcao' + (ncDraft.status === valor
          ? (valor === 'aberta' ? ' nc-on-vermelho' : ' nc-on-verde') : '') +
        '" aria-pressed="' + (ncDraft.status === valor) +
        '" data-nc-status="' + valor + '">' + rotulo + '</button>').join('') + '</div>' +
      '<div id="nc-erros"></div><div class="row">' +
      '<button class="act" id="nc-salvar">Salvar NC</button>' +
      '<button class="alt" id="nc-pdf">Baixar PDF</button>' +
      '<button class="ghost" id="nc-pdf-abrir">Abrir PDF em outra aba</button>' +
      '<button class="ghost" id="nc-copiar">Copiar resumo</button>' +
      '<button class="ghost" id="nc-whats">Copiar p/ WhatsApp</button></div>' +
      '<h3>Prévia do resumo</h3><pre class="email" id="nc-previa">' +
      esc(C.ncText(ncDraft, false)) + '</pre></div>';
  } else {
    form = '<div class="card"><h2>Não conformidades</h2>' +
      '<p class="hint">Num item não conforme do report, toque em “Registrar não conformidade” — ' +
      'os tubos com o mesmo item já vêm agrupados. Ou comece uma nova aqui.</p>' +
      '<div class="row"><button class="act" id="nc-nova2">+ Nova não conformidade</button></div></div>';
  }
  const rascunhoNaoSalvo = ncDraft && !(db.ncs || []).some(nc => nc.id === ncDraft.id);
  const lista = '<div class="card"><h2>NCs salvas neste aparelho (' + (db.ncs || []).length + ')</h2>' +
    '<p class="hint">' + (db.ncs || []).filter(nc => nc.status !== 'fechada').length +
    ' aberta(s) · ' + (db.ncs || []).filter(nc => nc.classificacao === 'resolvida_minor').length +
    ' resolvida(s) (Minor). Documento para anexar no sistema oficial da fábrica.</p>' +
    (rascunhoNaoSalvo
      ? '<p><b>Rascunho de NC preservado</b> · ' + esc(ncDraft.numero || 'sem número') +
        ' · ' + esc(ncDraft.titulo || 'Sem título') + '</p>' : '') +
    ((db.ncs || []).map(nc0 => { const nc = C.normalizeNC(nc0);
      return '<details class="tube"><summary>' + esc(nc.numero || 'Sem número') + ' · ' +
        esc(nc.titulo || 'Sem título') + ' <span class="hint">(' +
        esc(C.ncClassificacaoRotulo(nc)) + ' · ' + esc(C.ncStatusRotulo(nc)) + ' · ' +
        esc([nc.planta, nc.posto, nc.item].filter(Boolean).join(' / ')) + ')</span></summary>' +
        '<pre class="email">' + esc(C.ncText(nc, false)) + '</pre><div class="row">' +
        '<button class="ghost" data-nc-editar="' + nc.id + '">abrir</button>' +
        '<button class="ghost" data-nc-copiar="' + nc.id + '">Copiar resumo</button>' +
        '<button class="ghost" data-nc-whats="' + nc.id + '">Copiar p/ WhatsApp</button>' +
        '<button class="ghost" data-nc-pdf="' + nc.id + '">Baixar PDF</button>' +
        '<button class="ghost" data-nc-pdf-abrir="' + nc.id + '">Abrir PDF em outra aba</button>' +
        '<button class="danger" data-nc-del="' + nc.id + '">excluir</button></div></details>';
    }).join('') || '<p class="hint">Nenhuma NC salva ainda.</p>') + '</div>';
  el.innerHTML = form + lista;
  const nova = $('#nc-nova2'); if (nova) nova.onclick = () => abrirNC(null);
  if (ncDraft) bindNC();
  const achar = id => (db.ncs || []).find(x => x.id === id);
  el.querySelectorAll('[data-nc-editar]').forEach(b => b.onclick = () => {
    ncDraft = C.normalizeNC(JSON.parse(JSON.stringify(achar(b.dataset.ncEditar))));
    persistNcDraft(); renderNC(); window.scrollTo(0, 0); });
  el.querySelectorAll('[data-nc-copiar]').forEach(b => b.onclick = () =>
    copiar(C.ncText(achar(b.dataset.ncCopiar), false), 'Resumo da NC copiado.'));
  el.querySelectorAll('[data-nc-whats]').forEach(b => b.onclick = () =>
    copiar(C.ncText(achar(b.dataset.ncWhats), true), 'NC copiada para o WhatsApp.'));
  el.querySelectorAll('[data-nc-pdf]').forEach(b => b.onclick = () =>
    imprimirNC(achar(b.dataset.ncPdf)));
  el.querySelectorAll('[data-nc-pdf-abrir]').forEach(b => b.onclick = () =>
    imprimirNC(achar(b.dataset.ncPdfAbrir), 'abrir'));
  el.querySelectorAll('[data-nc-del]').forEach(b => b.onclick = () => {
    if (confirm('Mover esta NC para a lixeira? Dá para restaurar depois no Histórico.')) {
      C.moverParaLixeira(db, 'nc', b.dataset.ncDel);
      if (ncDraft && ncDraft.id === b.dataset.ncDel) ncDraft = null;
      persistNcDraft(); renderNC(); renderConsulta(); renderHistorico();
      toast('NC movida para a lixeira.'); } });
}
function atualizarPreviaNC() {
  const pv = $('#nc-previa'); if (pv) pv.textContent = C.ncText(ncDraft, false);
  const q = $('#nc-quantidade'); if (q) q.textContent = C.ncQuantidade(ncDraft);
}
function garantirNumeroNC() {
  ncDraft = C.ensureNumeroNC(ncDraft, db.ncs || []);
  if (!ncDraft.id) ncDraft.id = uid();
  persistNcDraft();
  return ncDraft;
}
function bindNC() {
  document.querySelectorAll('[data-nc-field]').forEach(i =>
    i.addEventListener('input', e => {
      ncDraft[e.target.dataset.ncField] = e.target.value;
      persistNcDraft(); atualizarPreviaNC();
    }));
  document.querySelectorAll('[data-nc-classificacao]').forEach(b => b.onclick = () => {
    ncDraft.classificacao = b.dataset.ncClassificacao;
    ncDraft.status = ncDraft.classificacao === 'resolvida_minor' ? 'fechada' : 'aberta';
    if (ncDraft.classificacao === 'resolvida_minor') ncDraft.responsavel = '';
    persistNcDraft(); renderNC();
  });
  document.querySelectorAll('[data-nc-nivel]').forEach(b => b.onclick = () => {
    const dim = b.dataset.ncNivel;
    ncDraft[dim] = ncDraft[dim] === b.dataset.valor ? '' : b.dataset.valor;
    persistNcDraft(); renderNC();
  });
  document.querySelectorAll('[data-nc-status]').forEach(b => b.onclick = () => {
    ncDraft.status = b.dataset.ncStatus; persistNcDraft(); renderNC();
  });
  document.querySelectorAll('[data-nc-disposicao]').forEach(b => b.onclick = () => {
    ncDraft.disposicao = b.dataset.ncDisposicao; persistNcDraft(); renderNC();
  });
  document.querySelectorAll('[data-nc-tubo-incluir]').forEach(ch =>
    ch.addEventListener('change', () => {
      ncDraft.tubos[+ch.dataset.ncTuboIncluir].incluir = ch.checked;
      persistNcDraft(); atualizarPreviaNC();
    }));
  document.querySelectorAll('[data-nc-tubo-numero]').forEach(i =>
    i.addEventListener('input', () => {
      ncDraft.tubos[+i.dataset.ncTuboNumero].numero = i.value;
      persistNcDraft(); atualizarPreviaNC();
    }));
  document.querySelectorAll('[data-nc-tubo-localizacao]').forEach(i =>
    i.addEventListener('input', () => {
      ncDraft.tubos[+i.dataset.ncTuboLocalizacao].localizacao_pql = i.value;
      persistNcDraft(); atualizarPreviaNC();
    }));
  document.querySelectorAll('[data-nc-tubo-remover]').forEach(b => b.onclick = () => {
    ncDraft.tubos.splice(+b.dataset.ncTuboRemover, 1);
    persistNcDraft(); renderNC();
  });
  const novoNum = $('#nc-novo-numero'), novoLoc = $('#nc-novo-localizacao');
  if (novoNum) novoNum.addEventListener('input', () => ncNovoTubo.numero = novoNum.value);
  if (novoLoc) novoLoc.addEventListener('input', () => ncNovoTubo.localizacao_pql = novoLoc.value);
  const addTubo = $('#nc-tubo-adicionar');
  if (addTubo) addTubo.onclick = () => {
    if (!ncNovoTubo.numero.trim()) return toast('Informe o número do tubo para adicionar.');
    ncDraft.tubos.push({ numero: ncNovoTubo.numero.trim(),
      localizacao_pql: ncNovoTubo.localizacao_pql.trim(), incluir: true });
    ncNovoTubo = { numero: '', localizacao_pql: '' };
    persistNcDraft(); renderNC();
  };
  const fotoInput = $('#nc-foto-evidencias');
  if (fotoInput) fotoInput.addEventListener('change', () => {
    adicionarFotosNC(fotoInput.files); fotoInput.value = '';
  });
  document.querySelectorAll('[data-nc-foto-legenda]').forEach(i =>
    i.addEventListener('input', () => {
      const f = ncDraft.fotos[+i.dataset.ncFotoLegenda];
      ncDraft.fotos[+i.dataset.ncFotoLegenda] =
        { ...C.normalizarFoto(f), legenda: i.value,
          associacao: (f && f.associacao) || fotoVinculo(f) || ncDraft.item || '' };
      persistNcDraft();
    }));
  document.querySelectorAll('[data-nc-foto-vinculo]').forEach(sel =>
    sel.addEventListener('change', () => {
      const i = +sel.dataset.ncFotoVinculo, f = ncDraft.fotos[i];
      ncDraft.fotos[i] = { ...C.normalizarFoto(f), vinculo: sel.value,
        associacao: sel.value };
      persistNcDraft();
      toast('Foto ' + (i + 1) + ' vinculada a: ' + sel.value);
    }));
  document.querySelectorAll('[data-nc-foto-remover]').forEach(b => b.onclick = () => {
    ncDraft.fotos.splice(+b.dataset.ncFotoRemover, 1);
    persistNcDraft(); renderNC();
  });
  $('#nc-salvar').onclick = () => {
    const erros = C.validateNC(ncDraft), box = $('#nc-erros');
    if (erros.length) {
      box.innerHTML = '<div class="err"><b>Confira:</b><br>' + erros.map(esc).join('<br>') + '</div>';
      return;
    }
    garantirNumeroNC();
    ncDraft = C.normalizeNC(ncDraft);
    db.ncs = db.ncs || [];
    const i = db.ncs.findIndex(x => x.id === ncDraft.id);
    if (i >= 0) db.ncs[i] = ncDraft; else db.ncs.unshift(ncDraft);
    persistNcDraft(); renderNC(); renderConsulta();
    toast('NC ' + ncDraft.numero + ' salva.');
  };
  $('#nc-copiar').onclick = () => {
    garantirNumeroNC(); renderNC();
    copiar(C.ncText(ncDraft, false), 'Resumo da ' + ncDraft.numero + ' copiado.');
  };
  $('#nc-whats').onclick = () => {
    garantirNumeroNC(); renderNC();
    copiar(C.ncText(ncDraft, true), 'NC copiada para o WhatsApp.');
  };
  $('#nc-pdf').onclick = () => { garantirNumeroNC(); imprimirNC(ncDraft); renderNC(); };
  const ncPdfAbrir = $('#nc-pdf-abrir');
  if (ncPdfAbrir) ncPdfAbrir.onclick = () => { garantirNumeroNC(); imprimirNC(ncDraft, 'abrir'); renderNC(); };
}
function adicionarFotosNC(arquivos) {
  const lista = [...arquivos];
  if (!lista.length || !ncDraft) return;
  const vagas = 12 - (ncDraft.fotos || []).length;
  if (vagas <= 0) return toast('Limite de 12 fotos de evidência nesta NC.');
  const usar = lista.slice(0, vagas);
  if (lista.length > vagas) toast('Limite de 12 fotos: entraram as ' + vagas + ' primeiras.');
  let restantes = usar.length, adicionadas = 0;
  const fim = () => {
    if (--restantes > 0) return;
    persistNcDraft(); renderNC();
    toast(adicionadas + ' foto(s) de evidência anexada(s).');
  };
  usar.forEach(f => {
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => {
      ncDraft.fotos.push({ src: comprimirFoto(img), legenda: '',
        vinculo: ncDraft.item ? 'Inspeção: ' + ncDraft.item : 'Não conformidade',
        associacao: ncDraft.item || '' });
      adicionadas++; URL.revokeObjectURL(url); fim();
    };
    img.onerror = () => { URL.revokeObjectURL(url); fim(); };
    img.src = url;
  });
}
/* PDF da NC no padrão flash report, gerado no aparelho (sem URL/data do navegador). */
async function imprimirNC(nc0, modo) {
  let nc = C.ensureNumeroNC(nc0, db.ncs || []);
  if (!nc.id) nc.id = uid();
  if (ncDraft && ncDraft.id === nc.id) { ncDraft = nc; persistNcDraft(); }
  const janela = modo === 'abrir' ? abrirAbaPdf() : undefined;
  try {
    if (!window.DPVPdf) throw new Error('gerador de PDF indisponível');
    const copia = Object.assign({}, nc);
    copia.fotos = await Promise.all((nc.fotos || []).map(async f => ({
      src: await fotoParaJpeg(fotoSrc(f)), legenda: fotoLegenda(f),
      vinculo: fotoVinculo(f), associacao: (f && f.associacao) || '' })));
    const bytes = window.DPVPdf.buildPdf([C.ncModel(copia)]);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const nome = 'nao-conformidade-' + nc.numero + '.pdf';
    await entregarPdf(blob, nome, 'Não conformidade ' + nc.numero, janela);
  } catch (e) {
    if (janela && !janela.closed) janela.close();
    $('#printArea').innerHTML = '<h1>Não conformidade ' + esc(nc.numero) + '</h1><pre>' +
      esc(C.ncText(nc, false)) + '</pre>' + (nc.fotos || []).map((f, i) =>
        '<figure><img src="' + fotoSrc(f) + '"><figcaption>' +
        esc(C.legendaFoto(f, i)) + '</figcaption></figure>').join('') +
      '<p>DPV — criado e desenvolvido por Gustavo Thomazzo Garcia · © Todos os direitos reservados.</p>';
    window.print();
  }
}

/* ---------- Histórico / Consulta ---------- */
function reportCard(r0) {
  const r = C.normalizarReportTurno(r0);
  const postos = C.expandirPostos([r]);
  const tubos = postos.reduce((n, p) => n + (C.ehParametros(p) ? 0 : (p.tubos || []).length), 0);
  const params = postos.reduce((n, p) => n + (C.ehParametros(p)
    ? (p.parametros || []).filter(c => c.status || c.valor).length : 0), 0);
  const uimReg = postos.filter(p => C.registroUIMInfo(p, ncsDoReport(p)).categoria === 'Registrado').length;
  const nomes = postos.map(p => [p.planta, p.posto].filter(Boolean).join(' / ')).join(' · ');
  const opcoesPosto = postos.map((p, i) =>
    '<option value="' + i + '">' + (i + 1) + '. ' +
    esc([p.planta, p.posto].filter(Boolean).join(' / ') || 'Posto sem nome') + '</option>').join('');
  const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
  const uimTxt = uimReg === postos.length ? 'UIM registrado'
    : uimReg === 0 ? 'UIM não registrado'
    : 'UIM registrado em ' + uimReg + ' de ' + plural(postos.length, 'posto', 'postos');
  const meta = [postos.length > 1 ? plural(postos.length, 'posto', 'postos') + ': ' + nomes : nomes,
    tubos ? plural(tubos, 'tubo', 'tubos') : '',
    params ? plural(params, 'parâmetro', 'parâmetros') : '',
    r.verificador || '', uimTxt].filter(Boolean).join(' · ');
  return '<details class="tube hist-card"><summary><span class="hist-data">' +
    esc(C.dataBR(r.data) || r.data || '') + ' · ' + esc(C.turnoLabel(r)) + '</span>' +
    '<span class="hist-meta">' + esc(meta) + '</span></summary>' +
    '<pre class="email">' + esc(C.reportText(r, false)) + '</pre>' +
    '<div class="row"><button class="ghost" data-editar-report="' + r.id + '">Editar turno</button>' +
    '<button class="danger" data-delreport="' + r.id + '">excluir</button></div>' +
    '<div class="saida-bloco" data-saidas-report="' + esc(r.id) + '">' +
    '<h3>Report do turno — todos os postos</h3>' +
    '<div class="row">' +
    '<button class="ghost" data-saida="pdf-turno">PDF do turno</button>' +
    '<button class="ghost" data-saida="abrir-pdf-turno">Abrir PDF em outra aba</button>' +
    '<button class="ghost" data-saida="email-turno">Copiar e-mail do turno</button>' +
    '<button class="ghost" data-saida="whats-turno">Copiar WhatsApp do turno</button></div>' +
    '<h3>Report individual por posto</h3>' +
    '<label>Posto do report individual<select class="saida-posto-individual">' + opcoesPosto + '</select></label>' +
    '<div class="row">' +
    '<button class="ghost" data-saida="pdf-individual">PDF individual</button>' +
    '<button class="ghost" data-saida="abrir-pdf-individual">Abrir PDF em outra aba</button>' +
    '<button class="ghost" data-saida="email-individual">Copiar e-mail individual</button>' +
    '<button class="ghost" data-saida="whats-individual">Copiar WhatsApp individual</button></div></div></details>';
}
function bindReportCards(el) {
  el.querySelectorAll('[data-saidas-report]').forEach(bloco => {
    const salvo = () => db.reports.find(r => r.id === bloco.dataset.saidasReport);
    bloco.querySelectorAll('[data-saida]').forEach(b => b.onclick = () => {
      const r = salvo(); if (!r) return;
      const sel = bloco.querySelector('.saida-posto-individual');
      const individual = b.dataset.saida.endsWith('-individual');
      const lista = C.selecionarPostosSaida(r, individual ? (sel ? sel.value : '0') : 'todos');
      const escopo = individual ? 'individual' : 'turno';
      if (b.dataset.saida.includes('pdf')) imprimir(individual ? lista : r, escopo,
        b.dataset.saida.startsWith('abrir-') ? 'abrir' : undefined);
      else if (b.dataset.saida.startsWith('email'))
        copiarEmail(individual ? lista : r, individual ? undefined : { ncs: ncsDoTurno(r), geral: true });
      else copiar(individual ? C.consolidatedText(lista, true)
          : C.consolidatedText(r, true, { ncs: ncsDoTurno(r), geral: true }),
        individual ? 'WhatsApp individual do posto copiado.' : 'WhatsApp do turno (Geral + todos os postos) copiado.');
    });
  });
  el.querySelectorAll('[data-editar-report]').forEach(b => b.onclick = () => {
    const salvo = db.reports.find(r => r.id === b.dataset.editarReport);
    if (!salvo) return;
    if (!confirm('Editar este report de turno? O rascunho atual em montagem é substituído por ele (salvar atualiza o mesmo report).')) return;
    adotarRascunho(salvo); persistDraft(); renderAll();
    document.querySelectorAll('#tabs button[data-tab]').forEach(x =>
      x.classList.toggle('on', x.dataset.tab === 'montar'));
    ['montar','historico','nc','consulta','cadastros','sync','usuarios','sobre']
      .forEach(t => $('#tab-' + t).hidden = t !== 'montar');
    window.scrollTo(0, 0);
    toast('Turno aberto para edição (' + turnoDraft.postos.length + ' posto(s)).');
  });
  el.querySelectorAll('[data-delreport]').forEach(b => b.onclick = () => {
    if (confirm('Mover este report para a lixeira? Dá para restaurar depois no Histórico.')) {
      C.moverParaLixeira(db, 'report', b.dataset.delreport);
      save(); renderHistorico(); renderConsulta(); renderSync();
      toast('Report movido para a lixeira.'); } });
}

function lixeiraHtml() {
  const itens = db.lixeira || [];
  if (!itens.length) return '';
  return '<div class="card"><h2>Lixeira (' + itens.length + ')</h2>' +
    '<p class="hint">Reports e NCs excluídos ficam aqui até você restaurar ou ' +
    'excluir definitivamente. Nada some de vez sem esse segundo passo.</p>' +
    itens.map(x => { const it = x.item || {};
      const titulo = x.tipo === 'nc'
        ? 'NC ' + esc(it.numero || '') + ' · ' + esc(it.titulo || 'Sem título')
        : 'Report do turno ' + esc(C.dataBR(it.data) || it.data || '') + ' · ' +
          C.expandirPostos([it]).length + (C.expandirPostos([it]).length === 1 ? ' posto: ' : ' postos: ') +
          esc(C.expandirPostos([it]).map(p => [p.planta, p.posto].filter(Boolean).join(' / ')).join(' · '));
      return '<div class="tube"><b>' + titulo + '</b> <span class="hint">excluído em ' +
        esc(String(x.excluidoEm || '').slice(0, 10).split('-').reverse().join('/')) + '</span>' +
        '<div class="row"><button class="ghost" data-lixeira-restaurar="' + esc(x.id) + '">Restaurar</button>' +
        '<button class="danger" data-lixeira-excluir="' + esc(x.id) + '">Excluir definitivamente</button></div></div>';
    }).join('') + '</div>';
}
function bindLixeira(el) {
  el.querySelectorAll('[data-lixeira-restaurar]').forEach(b => b.onclick = () => {
    const r = C.restaurarDaLixeira(db, b.dataset.lixeiraRestaurar);
    if (!r) return;
    save(); renderHistorico(); renderConsulta(); renderNC(); renderSync();
    toast(r.tipo === 'nc' ? 'NC restaurada.' : 'Report restaurado.');
  });
  el.querySelectorAll('[data-lixeira-excluir]').forEach(b => b.onclick = () => {
    if (!confirm('Excluir definitivamente? Isso não tem volta.')) return;
    C.excluirDefinitivoDaLixeira(db, b.dataset.lixeiraExcluir);
    save(); renderHistorico(); renderConsulta(); renderNC(); renderSync();
    toast('Excluído definitivamente.');
  });
}
function renderHistorico() {
  const el = $('#tab-historico');
  const nPostosHist = C.expandirPostos(db.reports).length;
  el.innerHTML = '<div class="card"><h2>Histórico</h2><p class="hint">' + db.reports.length +
    (db.reports.length === 1 ? ' report de turno' : ' reports de turno') + ' · ' + nPostosHist +
    (nPostosHist === 1 ? ' posto verificado' : ' postos verificados') + '.</p>' +
    (db.reports.map(reportCard).join('') || '<p class="hint">Nenhum report ainda. Monte o primeiro na aba Montar report.</p>') + '</div>' +
    lixeiraHtml();
  bindReportCards(el); bindLixeira(el);
}
/* v60: Consulta e Análise nas cores do report/PDF (dpv-pdf.js CORES):
   Liberado verde, Pendente âmbar, Reprovado vermelho, Sucateado preto,
   Não acompanhado cinza-azulado, CP roxo, retrabalhado teal, Outro marrom. */
const CORES_CONSULTA = {
  Liberado: '#006633', Pendente: '#8a5a00', Reprovado: '#c1270b', Sucateado: '#333333',
  'Não acompanhado': '#52677a', 'Corte de Compressão': '#660066', CP: '#660066',
  'Retrabalhado': '#006b6b', Conforme: '#006633', 'Não conforme': '#c1270b',
  'Não aplicável': '#52677a', Registrado: '#000099', 'Não registrado': '#8a5a00',
  'Não aplicável ': '#52677a'
};
const PALETA_CONSULTA = ['#0b3d66', '#006b6b', '#cc0066', '#009900', '#660066', '#003366', '#3399cc'];
function corConsulta(rotulo, tipo, indice) {
  const k = C.nomeSituacaoAtual(rotulo);
  if (tipo === 'situacao') return CORES_CONSULTA[k] || '#7b341e'; /* Outro/personalizada */
  if (tipo === 'parametro') {
    const l = k.toLowerCase();
    if (l.includes('não conforme') || l.includes('nao_conforme')) return '#c1270b';
    if (l.includes('pendente')) return '#8a5a00';
    if (l.includes('não aplic') || l.includes('nao_aplic')) return '#52677a';
    if (l.includes('conforme')) return '#006633';
    return '#52677a';
  }
  if (tipo === 'uim') return CORES_CONSULTA[k] || '#52677a';
  if (tipo === 'nc') return '#c1270b';
  return PALETA_CONSULTA[(indice || 0) % PALETA_CONSULTA.length];
}
function kpiConsulta(rotulo, valor, cor) {
  return '<div class="kpi" style="border-top-color:' + cor + '"><b style="color:' + cor + '">' +
    valor + '</b><span>' + esc(rotulo) + '</span></div>';
}
function barras(obj, tipo) {
  const max = Math.max(1, ...Object.values(obj));
  return Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([k, v], i) => {
    const cor = corConsulta(k, tipo, i);
    return '<div class="bar"><span><i class="bar-dot" style="background:' + cor + '"></i>' + esc(k) +
      '</span><i class="bar-fill" style="width:' + Math.round(v / max * 100) + '%;background:' + cor +
      '"></i><b style="color:' + cor + '">' + v + '</b></div>';
  }).join('') || '<p class="hint">Sem dados.</p>';
}
function renderConsulta() {
  const el = $('#tab-consulta');
  const areaF = el.dataset.area || '', busca = (el.dataset.busca || '').toLowerCase();
  const filtros = { area: areaF, de: el.dataset.de || '', ate: el.dataset.ate || '',
    posto: el.dataset.posto || '', verificador: el.dataset.verificador || '' };
  const rs = C.filtrarReports(db.reports, filtros)
    .filter(r => !busca || JSON.stringify(r).toLowerCase().includes(busca));
  const s = C.summarize(rs);
  const ncsFiltradas = C.filtrarNCs(db.ncs || [], filtros)
    .filter(nc => !busca || JSON.stringify(nc).toLowerCase().includes(busca));
  const postosFiltro = [...new Set(C.expandirPostos(db.reports).map(r => r.posto).filter(Boolean))].sort();
  const verificadoresFiltro = [...new Set(db.reports.map(r => r.verificador).filter(Boolean))].sort();
  const snc = C.summarizeNCs(ncsFiltradas);
  const barrasNC = Object.entries(snc.porItem).sort((a, b) => b[1].total - a[1].total);
  const maxNC = Math.max(1, ...barrasNC.map(([, v]) => v.total));
  const niveisNC = C.NC_DIMENSOES.map(d => {
    const obj = d.chave === 'severidade' ? snc.porSeveridade
      : d.chave === 'ocorrencia' ? snc.porOcorrencia : snc.porDeteccao;
    const partes = C.NC_NIVEIS.filter(n => obj[n]).map(n => n + ' ' + obj[n]);
    return partes.length ? '<p class="hint">' + esc(d.rotulo) + ': ' + esc(partes.join(' · ')) + '</p>' : '';
  }).join('');
  const blocoNC = '<div class="card"><h2>Não conformidades</h2>' +
    '<div class="kpis">' +
    [['Não conformidades', snc.total, '#c1270b'], ['Abertas', snc.abertas, '#8a5a00'],
     ['Fechadas', snc.fechadas, '#006633'], ['Resolvidas (Minor)', snc.resolvidasMinor, '#006b6b'],
     ['Não resolvidas (NC)', snc.naoResolvidas, '#cc0066']]
     .map(([k, v, cor]) => kpiConsulta(k, v, cor)).join('') + '</div>' +
    (barrasNC.length ? '<h3>Itens que mais geram não conformidade</h3>' +
      barrasNC.map(([k, v]) => '<div class="bar"><span><i class="bar-dot" style="background:#c1270b"></i>' + esc(k) +
        (v.abertas ? ' (' + v.abertas + ' aberta(s))' : '') + '</span><i class="bar-fill" style="width:' +
        Math.round(v.total / maxNC * 100) + '%;background:#c1270b"></i><b style="color:#c1270b">' + v.total + '</b></div>').join('') : '') +
    niveisNC + '</div>';
  el.innerHTML = '<div class="card"><h2>Consulta e Análise</h2>' +
    '<div class="grid"><label>Área<select id="c-area"><option value="">Todas</option>' +
    db.estrutura.map(a => '<option' + (a.nome === areaF ? ' selected' : '') + '>' + esc(a.nome) + '</option>').join('') + '</select></label>' +
    '<label>De<input type="date" id="c-de" value="' + esc(filtros.de) + '"></label>' +
    '<label>Até<input type="date" id="c-ate" value="' + esc(filtros.ate) + '"></label>' +
    '<label>Posto / atividade<select id="c-posto"><option value="">Todos</option>' +
    postosFiltro.map(nm => '<option' + (nm === filtros.posto ? ' selected' : '') + '>' + esc(nm) + '</option>').join('') + '</select></label>' +
    '<label>Verificador<select id="c-verificador"><option value="">Todos</option>' +
    verificadoresFiltro.map(nm => '<option' + (nm === filtros.verificador ? ' selected' : '') + '>' + esc(nm) + '</option>').join('') + '</select></label>' +
    '<label>Buscar (tubo, parâmetro, projeto, verificador, UIM…)<input id="c-busca" value="' + esc(el.dataset.busca || '') + '"></label></div>' +
    '<div class="row"><button class="ghost" id="c-limpar">Limpar filtros</button>' +
    '<span class="hint" style="margin:0">' + rs.length + ' report(s) e ' + ncsFiltradas.length + ' NC(s) com os filtros atuais.</span></div>' +
    '<div class="kpis" style="margin-top:14px">' +
    [['Turnos', s.reports, '#0b3d66'], ['Postos', s.postos || 0, '#006b6b'], ['Tubos', s.tubos, '#003366'],
     ['Liberados', s.porSituacao['Liberado'] || 0, '#006633'],
     ['Pendentes', s.porSituacao['Pendente'] || 0, '#8a5a00'],
     ['Reprovados', s.porSituacao['Reprovado'] || 0, '#c1270b'],
     ['Sucateados', s.porSituacao['Sucateado'] || 0, '#333333'],
     ['Recebimentos', s.recebimentos, '#3399cc'],
     ['Parâmetros', s.parametros || 0, '#006b6b'],
     ['Parâm. não conformes', s.parametrosNaoConformes || 0, '#c1270b'],
     ['UIM registrados', s.uimRegistrados || 0, '#000099'],
     ['Trocas de lote', s.trocasLote || 0, '#cc0066']]
     .map(([k, v, cor]) => kpiConsulta(k, v, cor)).join('') + '</div>' +
    '<h3>Tubos por situação</h3>' + barras(s.porSituacao, 'situacao') +
    '<h3>Parâmetros por situação</h3>' + barras(s.porParametro || {}, 'parametro') +
    '<h3>Postos por área</h3>' + barras(s.porArea, 'paleta') +
    '<h3>Postos por planta / local</h3>' + barras(s.porPlanta, 'paleta') +
    '<h3>Postos por Registro no UIM</h3>' + barras(s.porUIM, 'uim') +
    '<h3>Matérias-primas — lotes usados (rastreabilidade)</h3>' + barras(s.lotesMateriaPrima || {}, 'paleta') +
    '<div class="row"><button class="ghost" id="c-csv">Baixar CSV (tubos e parâmetros)</button></div></div>' + blocoNC +
    '<div class="card"><h2>Reports de turno</h2>' + (rs.map(reportCard).join('') || '<p class="hint">Nada com esse filtro.</p>') + '</div>';
  $('#c-area').onchange = e => { el.dataset.area = e.target.value; renderConsulta(); };
  $('#c-de').onchange = e => { el.dataset.de = e.target.value; renderConsulta(); };
  $('#c-ate').onchange = e => { el.dataset.ate = e.target.value; renderConsulta(); };
  $('#c-posto').onchange = e => { el.dataset.posto = e.target.value; renderConsulta(); };
  $('#c-verificador').onchange = e => { el.dataset.verificador = e.target.value; renderConsulta(); };
  $('#c-limpar').onclick = () => { ['area','busca','de','ate','posto','verificador']
    .forEach(k => { el.dataset[k] = ''; }); renderConsulta(); };
  $('#c-busca').oninput = e => { el.dataset.busca = e.target.value; const v = e.target.value; renderConsulta();
    const inp = $('#c-busca'); inp.focus(); inp.setSelectionRange(v.length, v.length); };
  $('#c-csv').onclick = () => baixar('dpv-consulta-' + C.dataLocalISO() + '.csv', C.csv(rs), 'text/csv');
  bindReportCards(el);
}
function baixar(nome, conteudo, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo })); a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* v42: faixas de aceitação por item/posto — cadastro fácil em Cadastros.
   Vale p/ TODAS as inspeções de TODOS os postos; em branco = sem validação.
   Fora da faixa só alerta e sugere Não conforme (não decide nem trava). */
function postoFaixaSelecionado() {
  const d = faixaDestino || checklistDestinoPadrao();
  if (!d) return null;
  const a = db.estrutura.find(x => x.id === d.areaId);
  const pl = a && a.plantas.find(x => x.id === d.plantaId);
  const st = pl && pl.postos.find(x => x.id === d.postoId);
  return a && pl && st ? { area: a, planta: pl, posto: st } : null;
}
function faixasCardHtml() {
  const destino = postoFaixaSelecionado();
  const opcoes = db.estrutura.map(a => {
    const itens = a.plantas.flatMap(pl => pl.postos.map(st => {
      const valor = [a.id, pl.id, st.id].map(encodeURIComponent).join('|');
      const selecionado = destino && destino.area.id === a.id &&
        destino.planta.id === pl.id && destino.posto.id === st.id;
      return '<option value="' + valor + '"' + (selecionado ? ' selected' : '') + '>' +
        esc(pl.nome + ' — ' + st.nome) + '</option>';
    })).join('');
    return itens ? '<optgroup label="' + esc(a.nome) + '">' + itens + '</optgroup>' : '';
  }).join('');
  const linhas = destino && destino.posto.itens.length
    ? destino.posto.itens.map((it, i) => {
        const nome = C.nomeItemAtual(it.nome);
        const f = C.faixaItem(it);
        return '<div class="check-linha faixa-linha"><span class="check-titulo">' + esc(nome) +
          (it.unidade ? ' <span class="hint">(' + esc(it.unidade) + ')</span>' : '') +
          (C.ehDeltaT(nome) ? ' <span class="hint">automático · mínimo 3 °C</span>' : '') + '</span>' +
          '<span class="faixa-campo"><input data-faixa-min="' + i + '" value="' +
          esc(it.faixaMin !== undefined && it.faixaMin !== '' ? it.faixaMin
            : (C.ehDeltaT(nome) ? '3' : '')) +
          '" placeholder="mín." inputmode="decimal" aria-label="Faixa mínima de ' + esc(nome) + '"></span>' +
          '<span class="faixa-campo"><input data-faixa-max="' + i + '" value="' + esc(it.faixaMax || '') +
          '" placeholder="máx." inputmode="decimal" aria-label="Faixa máxima de ' + esc(nome) + '"></span>' +
          (f.min !== null || f.max !== null
            ? '<span class="faixa-selo">' + esc(C.textoFaixa(it)) + '</span>' : '') +
          '</div>';
      }).join('')
    : '<p class="hint">Este posto ainda não tem inspeções — adicione em Montar report → ' +
      '+ Adicionar Inspeções / Check List (dá para já informar mínimo/máximo lá).</p>';
  return '<div class="card"><h2>Faixas de aceitação — mínimo / máximo</h2>' +
    '<p class="hint">Cadastre uma vez por <b>item de cada posto</b> (vale para <b>todas as inspeções</b>). ' +
    'Ao digitar o valor, fora da faixa acende <b>alerta</b> e sugere Não conforme — ' +
    'quem decide continua sendo o verificador, e nada trava. Em branco = sem validação naquele lado. ' +
    'Nas 12 medições, qualquer ponto fora alerta mostrando menor/maior/média. ' +
    'O <b>Delta T</b> já nasce com mínimo de 3 °C. Salva automaticamente ao sair do campo — ou toque em <b>Salvar faixas</b> abaixo para confirmar tudo de uma vez.</p>' +
    '<label>Posto / atividade<select id="faixa-posto">' +
    (opcoes || '<option value="">— cadastre um posto primeiro —</option>') + '</select></label>' +
    linhas +
    '<div class="faixas-salvar"><button type="button" class="act faixas-salvar-btn" id="faixas-salvar"' +
    (destino && destino.posto.itens.length ? '' : ' disabled') + '>✓ Salvar faixas</button>' +
    (faixasSalvasMsg ? '<p class="faixas-confirmacao" role="status">' + esc(faixasSalvasMsg) + '</p>' : '') +
    '</div></div>';
}

/* v43: botão Salvar faixas — confirmação clara, sem tirar o autosave.
   Lê todos os campos da tela (inclusive o que ainda não saiu do foco),
   valida tudo e só então grava; erro não grava nada. */
function salvarFaixasDaTela(el) {
  const destino = postoFaixaSelecionado();
  if (!destino) { toast('Escolha um posto para salvar as faixas.'); return; }
  const novos = destino.posto.itens.map((it, i) => {
    const inpMin = el.querySelector('[data-faixa-min="' + i + '"]');
    const inpMax = el.querySelector('[data-faixa-max="' + i + '"]');
    return { min: inpMin ? inpMin.value.trim() : (it.faixaMin || ''),
             max: inpMax ? inpMax.value.trim() : (it.faixaMax || '') };
  });
  for (let i = 0; i < novos.length; i++) {
    const nome = C.nomeItemAtual(destino.posto.itens[i].nome);
    for (const v of [novos[i].min, novos[i].max])
      if (v && C.parseNumero(v) === null) {
        toast('Faixa de ' + nome + ' precisa ser número (ex.: 10 ou 10,5). Nada foi salvo.');
        return;
      }
    const mn = novos[i].min ? C.parseNumero(novos[i].min) : null;
    const mx = novos[i].max ? C.parseNumero(novos[i].max) : null;
    if (mn !== null && mx !== null && mn > mx) {
      toast('Em ' + nome + ', o mínimo não pode ser maior que o máximo. Nada foi salvo.');
      return;
    }
  }
  destino.posto.itens.forEach((it, i) => {
    if (novos[i].min) it.faixaMin = novos[i].min; else delete it.faixaMin;
    if (novos[i].max) it.faixaMax = novos[i].max; else delete it.faixaMax;
  });
  save(); sincronizarParametros(); renderMontar();
  const hora = new Date().toLocaleTimeString('pt-BR',
    { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
  faixasSalvasMsg = '✓ Faixas salvas neste aparelho — ' + destino.planta.nome +
    ' · ' + destino.posto.nome + ', às ' + hora + '.';
  renderCadastros();
  toast('Faixas salvas em ' + destino.posto.nome + '.');
}

/* v86: editar/excluir itens cadastrados em Cadastros — instrumentos,
   inspetores, matérias-primas, projetos, Shift Leaders e itens do
   checklist de cada posto. Excluir pede confirmação e tira o item das
   listas/chips (o registro em cadastrosExcluidos impede ele renascer do
   report antigo); editar grava a versão corrigida (cadastrosEditados
   prevalece). Reports/NCs salvos nunca são alterados. */
const ROTULOS_CADASTRO = { instrumentos: 'Instrumentos',
  inspetores: 'Inspetores', materiasPrimas: 'Matérias-primas',
  projetos: 'Projetos', shiftLeaders: 'Shift Leaders' };
function rotuloCadastro(tipo, item) {
  if (tipo === 'shiftLeaders') return String(item || '');
  if (item && item.rotulo) return item.rotulo;
  if (tipo === 'projetos')
    return [item.projeto, item.cliente, item.dimensoes].filter(Boolean).join(' · ');
  if (tipo === 'inspetores')
    return item.nome + (item.matricula ? ' · matrícula ' + item.matricula : '');
  if (tipo === 'instrumentos') {
    const st = C.statusCalibracao(item, C.dataLocalISO());
    return [item.nome, item.codigo,
      item.calibracao ? 'calibração ' + C.dataBR(item.calibracao) : '',
      item.situacao || 'Conforme'].filter(Boolean).join(' · ') +
      (st.nivel === 'vencida' ? ' ⚠ vencida' : st.nivel === 'a_vencer' ? ' ⚠ vencendo' : '');
  }
  return String((item && (item.tipo || item.nome)) || '');
}
function campoCadastroHtml(campo, rotulo, valor, attrs) {
  return '<label>' + esc(rotulo) + '<input id="cad-f-' + campo + '" value="' +
    esc(valor || '') + '"' + (attrs || '') + '></label>';
}
function cadastroEditFormHtml() {
  if (!cadastroEditando || cadastroEditando.tipo === 'checklist') return '';
  const { tipo, antigo } = cadastroEditando;
  let campos = '';
  if (tipo === 'instrumentos') campos =
    campoCadastroHtml('nome', 'Nome', antigo.nome) +
    campoCadastroHtml('codigo', 'Código', antigo.codigo) +
    campoCadastroHtml('calibracao', 'Validade da calibração', antigo.calibracao,
      ' type="date"') +
    '<label>Situação<select id="cad-f-situacao">' +
    ['Conforme', 'Não Conforme'].map(o => '<option' +
      ((antigo.situacao || 'Conforme') === o ? ' selected' : '') + '>' + o +
      '</option>').join('') + '</select></label>';
  else if (tipo === 'inspetores') campos =
    campoCadastroHtml('nome', 'Nome', antigo.nome) +
    campoCadastroHtml('matricula', 'Matrícula', antigo.matricula);
  else if (tipo === 'materiasPrimas') campos =
    campoCadastroHtml('tipo', 'Produto', antigo.tipo) +
    campoCadastroHtml('lote', 'Lote', antigo.lote) +
    campoCadastroHtml('fabricante', 'Fabricante', antigo.fabricante) +
    campoCadastroHtml('dataHoraInicio', 'Data e hora de início do lote',
      antigo.dataHoraInicio, ' type="datetime-local"') +
    '<label>Onde usa<select id="cad-f-escopo">' +
    '<option value="geral"' + (antigo.escopo !== 'posto' ? ' selected' : '') +
    '>Geral</option><option value="posto"' +
    (antigo.escopo === 'posto' ? ' selected' : '') +
    '>Só neste posto</option></select></label>' +
    campoCadastroHtml('obs', 'Observação', antigo.obs);
  else if (tipo === 'projetos') campos =
    campoCadastroHtml('projeto', 'Projeto', antigo.projeto) +
    campoCadastroHtml('cliente', 'Cliente', antigo.cliente) +
    campoCadastroHtml('dimensoes', 'Dimensões nominais', antigo.dimensoes);
  else if (tipo === 'shiftLeaders') campos =
    campoCadastroHtml('nome', 'Nome', antigo);
  return '<div class="cad-edit" id="cad-edit-form"><h3>Editar — ' +
    esc(rotuloCadastro(tipo, antigo)) + '</h3><div class="grid">' + campos +
    '</div><div class="row"><button type="button" class="act" id="cad-edit-salvar">' +
    'Salvar alteração</button>' +
    '<button type="button" class="ghost" id="cad-edit-cancelar">Cancelar</button></div>' +
    '<p class="hint">Vale para as listas de escolha dos próximos reports. ' +
    'Reports já salvos continuam como foram lançados.</p></div>';
}
function bibliotecasCardHtml() {
  const salvos = dadosSalvos();
  const secao = tipo => {
    const itens = salvos[tipo] || [];
    return '<h3>' + ROTULOS_CADASTRO[tipo] + '</h3>' +
      (cadastroEditando && cadastroEditando.tipo === tipo
        ? cadastroEditFormHtml() : '') +
      (itens.length ? '<div class="cad-lista">' + itens.map((item, i) =>
        '<div class="cad-linha"><span class="cad-rotulo">' +
        esc(rotuloCadastro(tipo, item)) + '</span>' +
        '<button type="button" class="ghost cad-btn" data-cad-edit="' +
        tipo + '|' + i + '">Editar</button>' +
        '<button type="button" class="danger cad-btn" data-cad-del="' +
        tipo + '|' + i + '">Excluir</button></div>').join('') + '</div>'
        : '<p class="hint">Nenhum item cadastrado ainda.</p>') +
      (tipo === 'instrumentos' ? avisoCalibracaoHtml(salvos.instrumentos) : '');
  };
  return '<div class="card"><h2>Itens cadastrados — editar / excluir</h2>' +
    '<p class="hint">Corrija ou tire das listas o que foi cadastrado errado ' +
    '(ex.: instrumento com código repetido). <b>Excluir</b> pede confirmação, ' +
    'tira o item dos chips de escolha dos próximos reports e <b>não apaga nem ' +
    'altera reports antigos</b>. Se usar o item de novo num report novo, ele ' +
    'volta a ficar cadastrado.</p>' +
    ['instrumentos', 'inspetores', 'materiasPrimas', 'projetos', 'shiftLeaders']
      .map(secao).join('') + '</div>';
}
function checklistCadastrosCardHtml() {
  const destino = postoFaixaSelecionado();
  const opcoes = db.estrutura.map(a => {
    const itens = a.plantas.flatMap(pl => pl.postos.map(st => {
      const valor = [a.id, pl.id, st.id].map(encodeURIComponent).join('|');
      const selecionado = destino && destino.area.id === a.id &&
        destino.planta.id === pl.id && destino.posto.id === st.id;
      return '<option value="' + valor + '"' + (selecionado ? ' selected' : '') +
        '>' + esc(pl.nome + ' — ' + st.nome) + '</option>';
    })).join('');
    return itens ? '<optgroup label="' + esc(a.nome) + '">' + itens + '</optgroup>' : '';
  }).join('');
  const editando = cadastroEditando && cadastroEditando.tipo === 'checklist' &&
    destino && cadastroEditando.areaId === destino.area.id &&
    cadastroEditando.plantaId === destino.planta.id &&
    cadastroEditando.postoId === destino.posto.id
    ? cadastroEditando : null;
  const itemEditando = editando ? destino.posto.itens[editando.indice] : null;
  const linhas = destino && destino.posto.itens.length
    ? '<div class="cad-lista">' + destino.posto.itens.map((it, i) =>
        '<div class="cad-linha"><span class="cad-rotulo">' +
        esc(C.nomeItemAtual(it.nome)) +
        (it.unidade ? ' <span class="hint">(' + esc(it.unidade) + ')</span>' : '') +
        (C.textoFaixa(it) ? ' <span class="hint">' + esc(C.textoFaixa(it)) + '</span>' : '') +
        '</span>' +
        '<button type="button" class="ghost cad-btn" data-check-cad-edit="' + i +
        '">Editar</button>' +
        '<button type="button" class="danger cad-btn" data-check-cad-del="' + i +
        '">Excluir</button></div>').join('') + '</div>'
    : '<p class="hint">Este posto ainda não tem inspeções cadastradas.</p>';
  return '<div class="card"><h2>Inspeções / Check List — editar / excluir</h2>' +
    '<p class="hint">Escolha o posto e corrija nome/unidade ou exclua a ' +
    'inspeção cadastrada errada. Vale para os próximos lançamentos deste ' +
    'posto; <b>reports antigos guardam a própria cópia e não mudam</b>. ' +
    'Faixas de aceitação do item são preservadas ao editar.</p>' +
    '<label>Posto / atividade<select id="check-cad-posto">' +
    (opcoes || '<option value="">— cadastre um posto primeiro —</option>') +
    '</select></label>' +
    (itemEditando
      ? '<div class="cad-edit" id="cad-edit-form"><h3>Editar inspeção — ' +
        esc(C.nomeItemAtual(itemEditando.nome)) + '</h3><div class="grid">' +
        campoCadastroHtml('nome', 'Nome da inspeção', C.nomeItemAtual(itemEditando.nome)) +
        campoCadastroHtml('unidade', 'Unidade', itemEditando.unidade) +
        '</div><div class="row"><button type="button" class="act" id="cad-edit-salvar">' +
        'Salvar alteração</button>' +
        '<button type="button" class="ghost" id="cad-edit-cancelar">Cancelar</button></div></div>'
      : '') + linhas + '</div>';
}
function lerCadastroEditado() {
  const { tipo, antigo } = cadastroEditando;
  const v = campo => { const e = $('#cad-f-' + campo); return e ? e.value.trim() : ''; };
  if (tipo === 'instrumentos') return { nome: v('nome'), codigo: v('codigo'),
    calibracao: v('calibracao'), situacao: v('situacao') || 'Conforme' };
  if (tipo === 'inspetores') return { nome: v('nome'), matricula: v('matricula') };
  if (tipo === 'projetos') return { projeto: v('projeto'),
    cliente: v('cliente'), dimensoes: v('dimensoes') };
  if (tipo === 'shiftLeaders') return v('nome');
  if (tipo === 'materiasPrimas') {
    let m = JSON.parse(JSON.stringify(antigo || {}));
    delete m.rotulo;
    m = C.atualizarMateriaPrimaEditada(m, 'tipo', v('tipo'));
    m = C.atualizarMateriaPrimaEditada(m, 'lote', v('lote'));
    m = C.atualizarMateriaPrimaEditada(m, 'fabricante', v('fabricante'));
    m = C.atualizarMateriaPrimaEditada(m, 'dataHoraInicio', v('dataHoraInicio'));
    m = C.atualizarMateriaPrimaEditada(m, 'escopo', v('escopo'));
    m = C.atualizarMateriaPrimaEditada(m, 'obs', v('obs'));
    return m;
  }
  return null;
}
function bindCadastrosItens(el) {
  const rolarForm = () => { const f = $('#cad-edit-form');
    if (f && f.scrollIntoView) f.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  el.querySelectorAll('[data-cad-edit]').forEach(b => b.addEventListener('click', () => {
    const [tipo, idx] = b.dataset.cadEdit.split('|');
    const item = (dadosSalvos()[tipo] || [])[+idx];
    if (item === undefined) return;
    cadastroEditando = { tipo, antigo: JSON.parse(JSON.stringify(item)) };
    renderCadastros(); rolarForm();
  }));
  el.querySelectorAll('[data-cad-del]').forEach(b => b.addEventListener('click', () => {
    const [tipo, idx] = b.dataset.cadDel.split('|');
    const item = (dadosSalvos()[tipo] || [])[+idx];
    if (item === undefined) return;
    const rotulo = rotuloCadastro(tipo, item);
    if (!confirm('Excluir “' + rotulo + '” dos itens cadastrados?\n\n' +
        'Ele sai das listas de escolha dos próximos reports. ' +
        'Reports já salvos não são apagados nem alterados.')) return;
    const r = C.excluirCadastro(db, tipo, item);
    if (!r.ok) return toast(r.erro);
    if (cadastroEditando && cadastroEditando.tipo === tipo) cadastroEditando = null;
    save(); renderMontar(); renderCadastros();
    toast('“' + rotulo + '” excluído dos cadastros. Reports antigos preservados.');
  }));
  const selCheck = $('#check-cad-posto');
  if (selCheck) selCheck.onchange = e => {
    const [areaId, plantaId, postoId] = e.target.value.split('|').map(decodeURIComponent);
    faixaDestino = { areaId, plantaId, postoId };
    if (cadastroEditando && cadastroEditando.tipo === 'checklist')
      cadastroEditando = null;
    renderCadastros();
  };
  el.querySelectorAll('[data-check-cad-edit]').forEach(b =>
    b.addEventListener('click', () => {
      const destino = postoFaixaSelecionado(); if (!destino) return;
      cadastroEditando = { tipo: 'checklist', areaId: destino.area.id,
        plantaId: destino.planta.id, postoId: destino.posto.id,
        indice: +b.dataset.checkCadEdit };
      renderCadastros(); rolarForm();
    }));
  el.querySelectorAll('[data-check-cad-del]').forEach(b =>
    b.addEventListener('click', () => {
      const destino = postoFaixaSelecionado(); if (!destino) return;
      const indice = +b.dataset.checkCadDel;
      const item = destino.posto.itens[indice]; if (!item) return;
      const nome = C.nomeItemAtual(item.nome);
      if (!confirm('Excluir a inspeção “' + nome + '” do checklist de ' +
          destino.posto.nome + '?\n\nEla sai dos próximos lançamentos deste ' +
          'posto. Reports já salvos não são apagados nem alterados.')) return;
      const r = C.excluirItemChecklist(db.estrutura, destino.area.id,
        destino.planta.id, destino.posto.id, indice);
      if (!r.ok) return toast(r.erro);
      if (cadastroEditando && cadastroEditando.tipo === 'checklist')
        cadastroEditando = null;
      tocarSecao('tubos'); save(); sincronizarParametros();
      renderMontar(); renderCadastros();
      toast('Inspeção “' + nome + '” excluída de ' + destino.posto.nome +
        '. Reports antigos preservados.');
    }));
  const btnSalvar = $('#cad-edit-salvar');
  if (btnSalvar) btnSalvar.onclick = () => {
    if (!cadastroEditando) return;
    if (cadastroEditando.tipo === 'checklist') {
      const nome = ($('#cad-f-nome') || {}).value || '';
      const unidade = ($('#cad-f-unidade') || {}).value || '';
      const r = C.editarItemChecklist(db.estrutura, cadastroEditando.areaId,
        cadastroEditando.plantaId, cadastroEditando.postoId,
        cadastroEditando.indice, { nome: nome.trim(), unidade: unidade.trim() });
      if (!r.ok) return toast(r.erro);
      cadastroEditando = null;
      tocarSecao('tubos'); save(); sincronizarParametros();
      renderMontar(); renderCadastros();
      toast('Inspeção atualizada em ' + r.posto.nome + '.');
      return;
    }
    const tipo = cadastroEditando.tipo;
    const r = C.editarCadastro(db, tipo, cadastroEditando.antigo,
      lerCadastroEditado());
    if (!r.ok) return toast(r.erro);
    cadastroEditando = null;
    save(); renderMontar(); renderCadastros();
    toast(ROTULOS_CADASTRO[tipo].replace(/s$/, '') + ' atualizado: ' +
      rotuloCadastro(tipo, r.item) + '.');
  };
  const btnCancelar = $('#cad-edit-cancelar');
  if (btnCancelar) btnCancelar.onclick = () => {
    cadastroEditando = null; renderCadastros();
  };
}
/* ---------- Cadastros ---------- */
function renderCadastros() {
  const el = $('#tab-cadastros');
  const a = area(), p = planta(), s = posto(), vis = visAtual();
  const escopo = el.dataset.escopo || 'area';
  const escopoLabel = { area: 'Área: ' + a.nome,
    planta: rotuloPlantaAtual() + ': ' + (p ? p.nome : '—'), posto: 'Posto: ' + (s ? s.nome : '—') };
  el.innerHTML =
    '<div class="card"><h2>Seções do report por área</h2>' +
    '<p class="hint">Mostre só o que cada área usa. Padrão: <b>COFI</b> sem inspetores e sem matéria-prima; ' +
    '<b>Recebimento</b> sem inspetores e sem matéria-prima do posto (o modelo próprio de recebimentos continua); ' +
    'demais áreas completas. Ajuste vale para a área e pode ser refinado por planta/posto (posto prevalece sobre planta, que prevalece sobre área). ' +
    'Ocultar não apaga nada: o que já foi preenchido fica guardado e fora do report/PDF/e-mail até mostrar de novo. ' +
    'Contexto atual: ' + esc(a.nome) + ' → ' + esc(p ? p.nome : 'sem ' + rotuloPlantaAtual().toLowerCase() + ' cadastrado') + (s ? ' → ' + esc(s.nome) : '') + '.</p>' +
    '<div class="grid"><label>Ajustar para<select id="cfg-escopo">' +
    ['area','planta','posto'].map(e => '<option value="' + e + '"' + (e === escopo ? ' selected' : '') + '>' + esc(escopoLabel[e]) + '</option>').join('') +
    '</select></label></div>' +
    '<div class="cfg-secoes">' + C.SECOES.filter(x => !x.essencial).map(x =>
      '<label class="cfg-item"><input type="checkbox" data-cfg-secao="' + x.id + '"' + (vis[x.id] ? ' checked' : '') + '> ' + esc(x.nome) + '</label>').join('') + '</div>' +
    '<div class="row"><button class="ghost" id="cfg-reset">Limpar ajuste deste nível (voltar ao padrão/nível acima)</button></div></div>' +
    '<div class="card"><h2>Estrutura cadastrada</h2><p class="hint">Postos e inspeções que os verificadores cadastram ficam salvos neste aparelho e entram no backup/sincronização.</p>' +
    '<p class="hint">Plantas/locais são editáveis em <b>todas as áreas</b> (inclusive OCTG — Fábrica 06, SCON 1 e SCON 2). É simples: <b>+ Cadastrar Planta/Local</b> adiciona uma nova; <b>Renomear planta/local</b> corrige o nome; <b>Remover planta/local</b> tira da lista. Remover pede confirmação, avisa os postos/checklists afetados e <b>não apaga reports/NCs antigos</b>.</p>' +
    '<p class="hint">Tipo de cada posto é editável aqui: <b>Tubos</b> inspeciona tubos; ' +
    '<b>Parâmetros</b> lança só as medições do turno, sem tubo (ex.: Extrusora); ' +
    '<b>Recebimento</b> usa o modelo de matéria-prima/insumos. Trocar o tipo não apaga dados já lançados.</p>' +
    db.estrutura.map(ar => '<h3>' + esc(ar.nome) + ' — ' + esc(ar.supervisor) + '</h3>' +
      '<div class="row"><button class="ghost" data-add-planta-area="' + esc(ar.id) + '">+ Cadastrar Planta/Local</button></div>' +
      (ar.plantas.length ? ar.plantas.map(pl =>
        '<p><b>' + esc(C.rotuloPlanta(ar)) + ': ' + esc(pl.nome) + '</b> ' +
        '<button class="ghost" data-rename-planta="' + esc([ar.id, pl.id].map(encodeURIComponent).join('|')) + '">Renomear</button> ' +
        '<button class="danger" data-remove-planta="' + esc([ar.id, pl.id].map(encodeURIComponent).join('|')) + '">Remover</button><br>' +
        (pl.postos.length ? pl.postos.map(st =>
          '<span class="chip posto-tipo">' + esc(st.nome) + ' (' + st.itens.length + ' itens) ' +
          '<select data-tipo-posto="' + esc([ar.id, pl.id, st.id].map(encodeURIComponent).join('|')) +
          '" aria-label="Tipo do posto ' + esc(st.nome) + '" title="Tipo do posto: Tubos, Parâmetros (sem tubo) ou Recebimento">' +
          C.TIPOS_POSTO.map(t => '<option value="' + t.id + '"' +
            (C.tipoPosto(st) === t.id ? ' selected' : '') + '>' + t.nome + '</option>').join('') +
          '</select></span>').join('')
          : '<span class="hint">sem postos ainda — cadastre ao montar o primeiro report</span>') + '</p>').join('')
        : '<p class="hint">sem ' + esc(C.rotuloPlanta(ar).toLowerCase()) +
          ' cadastrado ainda — use “+ Cadastrar Planta/Local” acima ou ao montar o report</p>')).join('') + '</div>' +
    faixasCardHtml() +
    checklistCadastrosCardHtml() +
    '<div class="card"><h2>Estrutura oficial (compartilhar entre aparelhos)</h2>' +
    '<p class="hint">Exporte áreas, plantas/locais, postos, checklists, tipos e seções ' +
    'num arquivo JSON e importe nos outros aparelhos: todo mundo trabalha com a mesma ' +
    'estrutura. O pacote <b>não leva reports, NCs nem usuários</b>. Importar mostra uma ' +
    'prévia e mescla sem duplicar e sem apagar nada deste aparelho.</p>' +
    '<div class="row"><button class="ghost" id="est-export">Exportar estrutura oficial (JSON)</button>' +
    '<label class="ghost" style="padding:11px 14px;border-radius:10px;cursor:pointer">Importar estrutura' +
    '<input type="file" id="est-import" accept=".json,application/json" hidden></label></div>' +
    '<div id="est-preview">' + estruturaPreviewHtml() + '</div></div>' +
    bibliotecasCardHtml();
  el.querySelectorAll('[data-add-planta-area]').forEach(b => b.addEventListener('click', () =>
    cadastrarPlantaUI(b.dataset.addPlantaArea)));
  el.querySelectorAll('[data-rename-planta]').forEach(b => b.addEventListener('click', () => {
    const [areaId, plantaId] = b.dataset.renamePlanta.split('|').map(decodeURIComponent);
    renomearPlantaUI(areaId, plantaId);
  }));
  el.querySelectorAll('[data-remove-planta]').forEach(b => b.addEventListener('click', () => {
    const [areaId, plantaId] = b.dataset.removePlanta.split('|').map(decodeURIComponent);
    removerPlantaUI(areaId, plantaId);
  }));
  el.querySelectorAll('[data-tipo-posto]').forEach(selTipo => selTipo.addEventListener('change', () => {
    const [areaId, plantaId, postoId] = selTipo.dataset.tipoPosto.split('|').map(decodeURIComponent);
    const ar = db.estrutura.find(x => x.id === areaId);
    const pl = ar && ar.plantas.find(x => x.id === plantaId);
    const st = pl && pl.postos.find(x => x.id === postoId);
    if (!st) return;
    st.tipo = selTipo.value; st.semTubos = st.tipo === 'parametros'; st.tipoEditado = true;
    tocarSecao('tubos'); save(); sincronizarParametros(); renderMontar(); renderCadastros();
    toast(st.nome + ': tipo ' + (C.TIPOS_POSTO.find(t => t.id === st.tipo) || {}).nome + '.');
  }));
  const sel = $('#cfg-escopo');
  if (sel) sel.onchange = e => { el.dataset.escopo = e.target.value; renderCadastros(); };
  el.querySelectorAll('[data-cfg-secao]').forEach(ch => ch.addEventListener('change', () => {
    db.secoesConfig = db.secoesConfig || {};
    const k = cfgKey(el.dataset.escopo || 'area');
    db.secoesConfig[k] = db.secoesConfig[k] || {};
    db.secoesConfig[k][ch.dataset.cfgSecao] = ch.checked;
    save(); renderMontar(); renderCadastros();
    toast('Seções atualizadas para ' + escopoLabel[el.dataset.escopo || 'area'] + '.');
  }));
  const reset = $('#cfg-reset');
  if (reset) reset.onclick = () => {
    if (db.secoesConfig) delete db.secoesConfig[cfgKey(el.dataset.escopo || 'area')];
    save(); renderMontar(); renderCadastros(); toast('Ajuste limpo neste nível.');
  };
  const faixaSel = $('#faixa-posto');
  if (faixaSel) faixaSel.onchange = e => {
    const [areaId, plantaId, postoId] = e.target.value.split('|').map(decodeURIComponent);
    faixaDestino = { areaId, plantaId, postoId };
    faixasSalvasMsg = '';
    renderCadastros();
  };
  const btnSalvarFaixas = $('#faixas-salvar');
  if (btnSalvarFaixas) {
    /* pointerdown sem tirar o foco: senão o autosave (change) redesenha a
       tela antes do clique e o botão some debaixo do dedo */
    btnSalvarFaixas.addEventListener('pointerdown', e => e.preventDefault());
    btnSalvarFaixas.onclick = () => salvarFaixasDaTela(el);
  }
  el.querySelectorAll('[data-faixa-min],[data-faixa-max]').forEach(inp =>
    inp.addEventListener('change', () => {
      const destino = postoFaixaSelecionado(); if (!destino) return;
      const isMin = inp.dataset.faixaMin !== undefined;
      const idx = +(isMin ? inp.dataset.faixaMin : inp.dataset.faixaMax);
      const it = destino.posto.itens[idx]; if (!it) return;
      const campo = isMin ? 'faixaMin' : 'faixaMax';
      const anterior = it[campo];
      const valor = inp.value.trim();
      if (valor && C.parseNumero(valor) === null) {
        toast('Faixa precisa ser número (ex.: 10 ou 10,5).');
        inp.value = anterior || ''; return;
      }
      if (valor) it[campo] = valor; else delete it[campo];
      const f = C.faixaItem(it);
      if (f.min !== null && f.max !== null && f.min > f.max) {
        if (anterior === undefined) delete it[campo]; else it[campo] = anterior;
        toast('Mínimo não pode ser maior que o máximo.');
        renderCadastros(); return;
      }
      save(); sincronizarParametros(); renderMontar();
      faixasSalvasMsg = '✓ Faixas salvas neste aparelho — ' + destino.planta.nome +
        ' · ' + destino.posto.nome + '.';
      renderCadastros();
      toast('Faixa de ' + C.nomeItemAtual(it.nome) + ' salva em ' + destino.posto.nome +
        (C.textoFaixa(it) ? ' (' + C.textoFaixa(it) + ').' : ' (sem validação).'));
    }));
  const estExport = $('#est-export');
  if (estExport) estExport.onclick = () => {
    const pacote = C.pacoteEstrutura(db, { exportadoPor: sessionUser ? sessionUser.nome : '',
      appVersao: APP_VERSION });
    baixar(C.nomeArquivoBackup(new Date(), 'dpv-estrutura-oficial'), JSON.stringify(pacote, null, 2), 'application/json');
    toast('Estrutura oficial exportada.');
  };
  const estImport = $('#est-import');
  if (estImport) estImport.onchange = e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    f.text().then(t => {
      let pacote;
      try { pacote = JSON.parse(t); } catch (err) { return toast('Arquivo inválido.'); }
      const v = C.validarPacoteEstrutura(pacote);
      if (!v.ok) return toast(v.erro);
      pacoteEstruturaPendente = pacote;
      renderCadastros();
      const prev = $('#est-preview');
      if (prev) prev.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }).catch(() => toast('Não consegui ler o arquivo.'));
  };
  const estConfirmar = $('#est-confirmar');
  if (estConfirmar) estConfirmar.onclick = () => {
    const r = C.mesclarPacoteEstrutura(db.estrutura, pacoteEstruturaPendente, db.secoesConfig);
    if (!r.ok) return toast(r.erro);
    db.estrutura = r.estrutura; db.secoesConfig = r.secoesConfig;
    pacoteEstruturaPendente = null;
    /* contexto do rascunho continua válido? senão volta p/ a primeira área */
    if (!db.estrutura.some(a => a.id === draft.areaId)) {
      draft.areaId = db.estrutura[0].id;
      draft.plantaId = db.estrutura[0].plantas[0] ? db.estrutura[0].plantas[0].id : '';
      draft.postoId = '';
    }
    save(); renderAll();
    toast('Estrutura mesclada: ' + r.analise.novosPostos + ' posto(s) e ' +
      r.analise.novosItens + ' item(ns) novos.');
  };
  const estCancelar = $('#est-cancelar');
  if (estCancelar) estCancelar.onclick = () => {
    pacoteEstruturaPendente = null; renderCadastros(); toast('Importação cancelada.');
  };
  bindCadastrosItens(el);
}
function estruturaPreviewHtml() {
  if (!pacoteEstruturaPendente) return '';
  const a = C.analisarPacoteEstrutura(db.estrutura, pacoteEstruturaPendente, db.secoesConfig);
  if (!a.ok) return '<div class="err">' + esc(a.erro) + '</div>';
  const p = pacoteEstruturaPendente;
  return '<div class="estrutura-previa"><h3>Prévia da importação</h3>' +
    '<p class="hint">Pacote de ' + esc(p.exportadoPor || '—') +
    (p.exportadoEm ? ' · ' + esc(String(p.exportadoEm).slice(0, 10).split('-').reverse().join('/')) : '') +
    (p.appVersao ? ' · ' + esc(p.appVersao) : '') + '. ' +
    'Total no pacote: ' + a.totalAreas + ' área(s), ' + a.totalPlantas + ' planta(s)/local(is), ' +
    a.totalPostos + ' posto(s), ' + a.totalItens + ' item(ns) de checklist.</p>' +
    '<p><b>Entra de novo:</b> ' + a.novasAreas + ' área(s), ' + a.novasPlantas +
    ' planta(s)/local(is), ' + a.novosPostos + ' posto(s), ' + a.novosItens +
    ' item(ns) e ' + a.secoesNovas + ' ajuste(s) de seção. ' +
    'Já existem aqui: ' + a.postosExistentes + ' posto(s) (itens novos são acrescentados, sem duplicar).</p>' +
    (a.conflitos.length ? '<p class="hint"><b>Conflitos (mantido o deste aparelho):</b><br>' +
      a.conflitos.map(esc).join('<br>') + '</p>' : '') +
    '<p class="hint">Nada é apagado e reports/usuários não são tocados.</p>' +
    '<div class="row"><button class="act" id="est-confirmar">Confirmar mescla</button>' +
    '<button class="ghost" id="est-cancelar">Cancelar</button></div></div>';
}
/* ---------- Sincronização / backup ---------- */
function renderSync() {
  const st = window.DPVSync.adapter.status();
  const pend = db.reports.filter(r => r.sync !== 'sincronizado').length;
  const lembrete = C.lembreteBackup({ ultimoBackupEm: db.ultimoBackupEm,
    reports: db.reports.length, ncs: (db.ncs || []).length });
  const ultimoBackupTxt = db.ultimoBackupEm
    ? 'Último backup exportado em ' +
      String(db.ultimoBackupEm).slice(0, 10).split('-').reverse().join('/') + '.'
    : 'Nenhum backup exportado ainda deste aparelho.';
  $('#tab-sync').innerHTML = '<div class="card"><h2>Sincronização central</h2>' +
    '<p>' + esc(st.descricao) + '</p><p><b>' + pend + '</b> report(s) na fila deste aparelho.</p>' +
    '<p class="hint">O aplicativo já nasceu pronto para sincronizar: cada report salvo entra na fila com identificação única. ' +
    'A base central (servidor da qualidade ou nuvem aprovada) só é ligada depois do alinhamento com gestão/TI — nenhum dado da empresa sai daqui antes disso.</p>' +
    '<div class="row"><button class="alt" id="s-sync">Sincronizar agora</button></div><div id="s-msg"></div></div>' +
    '<div class="card"><h2>Backup deste aparelho</h2><p class="hint">Exporte para guardar ou levar para outro aparelho; importe para restaurar (substitui os dados locais). ' +
    'O arquivo sai com data e hora no nome; antes de importar, um backup automático dos dados atuais é baixado.</p>' +
    '<p class="hint">' + esc(ultimoBackupTxt) + '</p>' +
    (lembrete.mostrar ? '<div class="err" role="alert">' + esc(lembrete.texto) + '</div>' : '') +
    '<div class="row"><button class="ghost" id="s-export">Exportar backup (JSON)</button>' +
    '<label class="ghost" style="padding:11px 14px;border-radius:10px;cursor:pointer">Importar backup<input type="file" id="s-import" accept=".json" hidden></label></div></div>' +
    '<div class="card"><h2>Espaço neste aparelho</h2><div id="medidor-espaco">' +
    medidorEspacoHtml() + '</div></div>' +
    '<div class="card"><h2>Minha senha</h2>' +
    '<p class="hint">Troque sua senha e gere um código de recuperação pessoal ' +
    '(mostrado uma única vez, vale uma vez). Esqueceu a senha sem código? ' +
    'O administrador redefine neste aparelho e você troca no próximo acesso. ' +
    'Nenhuma senha é exibida ou guardada em texto puro.</p>' +
    '<div class="grid"><label>Senha atual<input type="password" id="ms-atual" autocomplete="current-password"></label>' +
    '<label>Nova senha (mín. 8)<input type="password" id="ms-nova" autocomplete="new-password"></label>' +
    '<label>Confirmar nova senha<input type="password" id="ms-conf" autocomplete="new-password"></label></div>' +
    '<div class="row"><button class="act" id="ms-trocar">Trocar minha senha</button>' +
    '<button class="ghost" id="ms-codigo">Gerar código de recuperação</button></div>' +
    '<div id="ms-msg"></div></div>' +
    '<div class="card"><h2>Instalar no celular/tablet</h2><p class="hint">Android/Chrome: menu ⋮ → “Instalar aplicativo” ou “Adicionar à tela inicial”. ' +
    'iPhone/iPad (Safari): Compartilhar → “Adicionar à Tela de Início”. Depois de instalado, funciona offline nos postos e no pátio.</p></div>';
  $('#s-sync').onclick = () => window.DPVSync.adapter.push(db.reports.filter(r => r.sync !== 'sincronizado'))
    .then(r => { $('#s-msg').innerHTML = '<div class="' + (r.ok ? 'ok' : 'err') + '">' +
      esc(r.ok ? r.enviados + ' report(s) enviados.' : r.erro) + '</div>'; });
  $('#s-export').onclick = () => {
    baixar(C.nomeArquivoBackup(), JSON.stringify(db, null, 2), 'application/json');
    db.ultimoBackupEm = new Date().toISOString(); save(); renderSync();
    toast('Backup exportado.');
  };
  $('#s-import').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    f.text().then(t => { try { const d = JSON.parse(t); if (!d.estrutura) throw 0;
      if (confirm('Importar substitui os dados locais. Um backup automático dos dados atuais será baixado antes. Continuar?')) {
        baixar(C.nomeArquivoBackup(new Date(), 'dpv-backup-antes-importar'),
          JSON.stringify(db, null, 2), 'application/json');
        db = normalizarDb(d); adotarRascunho(db.rascunho); draft.turno = ''; sincronizarComuns();
        ncDraft = db.ncRascunho || null; fotosConfirmadas = new Set();
        db.ultimoBackupEm = new Date().toISOString();
        save(); prepararFotosDoDb().then(() => renderAll()); renderAll();
        toast('Backup importado (backup anterior baixado).'); } }
      catch (err) { toast('Arquivo de backup inválido.'); } }); };
  atualizarEspaco();
  const msVal = id => { const e = $(id); return e ? e.value : ''; };
  const msMsg = (ok, texto) => { const e = $('#ms-msg');
    if (e) e.innerHTML = '<div class="' + (ok ? 'ok' : 'err') + '">' + texto + '</div>'; };
  $('#ms-trocar').onclick = async () => {
    const u = authStore.users.find(x => x.id === sessionUser.id);
    if (u) await prepararHash(msVal('#ms-atual'), u.salt);
    const r = A.trocarSenha(authStore, sessionUser.id, msVal('#ms-atual'),
      msVal('#ms-nova'), msVal('#ms-conf'), hashFn);
    if (!r.ok) return msMsg(false, esc(r.erro));
    u.senhaHash = await sha256(u.salt + '|' + msVal('#ms-nova'));
    saveAuth(); msMsg(true, 'Senha trocada.'); toast('Senha trocada.');
  };
  $('#ms-codigo').onclick = async () => {
    const codigo = gerarCodigoRecuperacao();
    const r = A.definirCodigoRecuperacao(authStore, sessionUser.id, codigo, () => '');
    if (!r.ok) return msMsg(false, esc(r.erro));
    const u = authStore.users.find(x => x.id === sessionUser.id);
    u.recuperacaoHash = await sha256(u.recuperacaoSalt + '|' + codigo);
    saveAuth();
    msMsg(true, 'Seu código de recuperação (anote agora, ele não aparece de novo): ' +
      '<b style="font-size:1.15em;letter-spacing:.06em">' + esc(codigo) + '</b>');
  };
}
function gerarCodigoRecuperacao() {
  const alfabeto = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const chars = [...bytes].map(b => alfabeto[b % alfabeto.length]).join('');
  return chars.replace(/(.{4})(?=.)/g, '$1-');
}
/* ---------- Sobre o DPV ---------- */
function renderSobre() {
  $('#tab-sobre').innerHTML = '<div class="card sobre">' +
    '<h2>DPV — Digitalização do Processo de Verificação</h2>' +
    '<p class="credito">Desenvolvido por <b>Gustavo Thomazzo Garcia</b></p>' +
    '<p class="hint">Versão do aplicativo: <b>' + APP_VERSION + '</b></p>' +
    '<p>Aplicativo desenvolvido por <b>Gustavo Thomazzo Garcia</b>, Inspetor de Verificação e Controle, para digitalizar o processo de verificação da área de Verificação e Controle.</p>' +
    '<p>O DPV transforma o flash report de fim de turno em um registro digital padronizado, feito direto no celular ou tablet pelo verificador, no posto ou no pátio, mesmo sem internet. Nele, o verificador registra a planta e o posto, as matérias-primas em uso, inspetores, instrumentos e responsável da planta, as verificações tubo a tubo com checklist, valores e evidências fotográficas, além de ocorrências, paradas, segurança e pendências do turno.</p>' +
    '<p>Ao final, o aplicativo gera o report no padrão da área — resumo e ocorrências — pronto para envio por e-mail, WhatsApp ou PDF, e acumula os registros para consulta e análise da gestão, com histórico por área, planta, posto, turno e verificador.</p>' +
    '<p>O DPV atende todas as áreas da Verificação e Controle — Recebimento, Formação, OCTG, Revestimento e COFI (Conferência Final) — com cadastro simples e indutivo de postos e inspeções pelos próprios verificadores, respeitando os critérios de aceitação da documentação de cada obra.</p>' +
    '<p><b>Objetivo:</b> padronizar o report, dar rastreabilidade às verificações, preservar evidências e transformar o registro de cada turno em informação para a gestão.</p>' +
    '<h3>Marcos do DPV</h3>' +
    '<ul class="marcos">' +
    '<li><b>22–23/12/2026</b> — DPV nasce para a fábrica/equipe (versões HTML e Streamlit), separado do assistente pessoal de Flash Report.</li>' +
    '<li><b>24/12/2026</b> — Aplicativo instalável multi-planta (PWA) criado e publicado; login com cadastro pendente e aprovação; crédito e direitos do autor na tela de acesso, no rodapé e nos relatórios.</li>' +
    '<li><b>25/12/2026 · v21–v25</b> — Relatório e PDF no padrão Flash Report, evidências com “Coletar Evidências” (até 12 fotos otimizadas) e campo de Registro no UIM.</li>' +
    '<li><b>25/12/2026 · v26–v30</b> — Recebimento e COFI para cadastro manual (Local de recebimento; Pátio/Berço/PQL), checklist por escrita ou Excel/CSV, Extrusora só parâmetros, ensaios de linha próprios e item Verniz; item Não aplicável fora do relatório.</li>' +
    '<li><b>25/12/2026 · v31</b> — Não conformidade na estrutura completa: classificação Minor/NC, Severidade/Ocorrência/Detecção, tubos afetados com PQL, fotos próprias e PDF padrão.</li>' +
    '<li><b>25/12/2026 · v32</b> — Fotos em armazenamento maior com medidor de espaço, pacote de estrutura oficial compartilhável e senhas com reset/recuperação.</li>' +
    '<li><b>25/12/2026 · v33</b> — Botões e alvos de toque maiores para uso com luva e sol forte, navegação mais visível no celular e este registro de marcos.</li>' +
    '<li><b>25/12/2026 · v34</b> — Registro no UIM sem número/código: situação e observação.</li>' +
    '<li><b>25/12/2026 · v35</b> — Rápidos da auditoria: data local do turno, último posto lembrado, aviso de calibração, filtros na Consulta, lixeira recuperável e backup datado com lembrete.</li>' +
    '<li><b>25/12/2026 · v36</b> — Acesso direto nesta fase: cadastro novo entra como Verificador, sem aprovação pendente; administradores existentes e gestão de usuários preservados.</li>' +
    '<li><b>25/12/2026 · v37</b> — Plantas/locais editáveis em todas as áreas: adicionar, renomear e remover (com confirmação e aviso dos postos), sem apagar reports antigos; estrutura oficial acompanha.</li>' +
    '<li><b>26/12/2026 · v38</b> — Report do turno com vários postos: o verificador adiciona, duplica, remove e troca de posto no mesmo turno; PDF/e-mail/WhatsApp consolidados por posto e reports antigos migrados como turno de um posto.</li>' +
    '<li><b>26/12/2026 · v39</b> — Duas opções de saída em PDF/e-mail/WhatsApp: report do turno com todos os postos ou report individual do posto escolhido, no Montar report e no Histórico.</li>' +
    '<li><b>28/12/2026 · v41</b> — OCTG definida (Fábrica 06, SCON 1 e SCON 2); no Rev. 06, Espessura do Adesivo, do Primer e do Revestimento Total com 12 medições e menor/maior/média automáticos; Ponto de Orvalho calculado da Temperatura Ambiente e da URA.</li>' +
    '<li><b>28/12/2026 · v42</b> — Delta T automático (temperatura do tubo/superfície menos o Ponto de Orvalho, mínimo 3 °C) e validação de faixa mínimo/máximo em todas as inspeções de todos os postos: fora da faixa acende alerta e sugere Não conforme, sem decidir nem travar.</li>' +
    '<li><b>28/12/2026 · v43</b> — Botão “Salvar faixas” em Cadastros → Faixas de aceitação, com confirmação clara do que foi salvo; o salvamento automático ao sair do campo continua.</li>' +
    '<li><b>28/12/2026 · v44</b> — Tubo já lançado abre ao toque para corrigir número, situação e checklist; depois de concluir a seção, a edição fica bloqueada até desfazer a conclusão. Rascunho visível com botão Salvar rascunho e status salvo/autosave.</li>' +
    '<li><b>28/12/2026 · v45</b> — Selos de situação do tubo legíveis em todas as situações: Liberado, Pendente, Reprovado, Sucateado, Não acompanhado, Corte de Compressão e Retrabalhado, cada um com cor própria e contraste alto.</li>' +
    '<li><b>28/12/2026 · v48</b> — Matéria-prima com hora de início do lote e troca de lote com hora durante o turno: linha do tempo do lote inicial ao atual, com rastreabilidade no relatório/PDF, e-mail, WhatsApp, CSV e Consulta.</li>' +
    '<li><b>28/12/2026 · v49</b> — Matéria-prima com data e hora (dd/mm/aaaa HH:MM) no início do lote e na troca de lote, em todas as saídas; dados antigos só com hora continuam legíveis.</li>' +
    '<li><b>28/12/2026 · v50</b> — Situação do tubo com opção Outro: texto livre obrigatório, selo próprio legível, sugestões reutilizáveis e exibição no relatório/PDF, e-mail, WhatsApp, Consulta e CSV.</li>' +
    '<li><b>28/12/2026 · v52</b> — Removidas as anotações/dados brutos e a descrição do posto p/ UIM de todas as telas e saídas; reports antigos continuam legíveis. Geral do turno com texto curto: preenchido automaticamente, só conferir.</li>' +
    '<li><b>28/12/2026 · v59</b> — Cartão do Histórico claro e curto: data brasileira e turno em destaque; posto, tubos, verificador e situação do UIM embaixo, sem texto de sincronização nem “(s)”.</li>' +
    '<li><b>28/12/2026 · v60</b> — Consulta e Análise nas cores do report/PDF: barras e cards por situação (Liberado verde, Pendente âmbar, Não acompanhado cinza-azulado, CP roxo e demais), parâmetros, UIM e não conformidades.</li>' +
    '<li><b>02/01/2027 · v88</b> — Lote substituído/trocado sai das sugestões de preenchimento: nos cards/chips de matéria-prima só aparece o lote atual de cada produto. O lote antigo continua no histórico geral (reports salvos e Consulta e Análise, com a rastreabilidade completa).</li>' +
    '<li><b>02/01/2027 · v87</b> — Matéria-prima, inspetores e instrumentos mais fluidos: tocar no card do cadastrado já adiciona como linha compacta no topo e o card some da lista de escolha; o bloco completo de cadastro só abre no “editar” pequeno da linha (inclusive para trocar o lote), e o × tira da seleção e o card volta.</li>' +
    '<li><b>02/01/2027 · v86</b> — Cadastros com editar/excluir por item: instrumentos, inspetores, matérias-primas, projetos, Shift Leaders e itens do checklist de cada posto. Excluir pede confirmação, tira o item das listas/chips de escolha e não apaga nem altera reports antigos; editar corrige o cadastro sem o item antigo voltar como duplicado.</li>' +
    '<li><b>30/12/2026 · v85</b> — Cabeçalho azul escuro das tabelas do e-mail com letra branca reforçada para o Outlook (fundo azul, texto branco com contraste), em todas as tabelas do corpo do e-mail.</li>' +
    '<li><b>30/12/2026 · v84</b> — No desktop, o botão PDF baixa o arquivo direto, sem abrir a tela de compartilhar do Windows (que caía no Outlook sem permissão); o botão “Abrir PDF em outra aba” continua visível ao lado para conferir no navegador. No celular, o PDF continua compartilhando como antes.</li>' +
    '<li><b>29/12/2026 · v83</b> — No desktop, botão “Abrir PDF em outra aba” no Finalizar report, no Histórico e na não conformidade: o relatório abre no navegador para conferir, baixar e anexar no e-mail corporativo, sem depender da tela de compartilhar do Windows/Outlook. No celular, o botão PDF continua compartilhando como antes.</li>' +
    '<li><b>29/12/2026 · v82</b> — Em todos os setores e plantas, posto sem inspeções cadastradas (ex.: COFI) não tem matriz, mas os tubos verificados aparecem no relatório/PDF em lista por situação — liberados inclusive — com motivo/disposição quando houver.</li>' +
    '<li><b>29/12/2026 · v81</b> — Tubo repetido identificado e avisado ao lançar, com a situação anterior; a lista marca “repetido” e a mesma situação pede confirmação. Pendente que depois foi Retrabalhado ou Liberado baixa das pendências do Geral, do relatório/PDF, do e-mail/WhatsApp e da Consulta, com aviso no Geral — histórico dos lançamentos preservado; se voltar a Pendente, a pendência reabre.</li>' +
    '<li><b>29/12/2026 · v80</b> — Cor do Retrabalhado unificada no teal do selo: grupo e detalhe da tabela do relatório, prévia, PDF e Consulta e Análise na mesma cor, sem cair no vermelho.</li>' +
    '<li><b>29/12/2026 · v79</b> — Nomenclatura da situação do tubo: “Retrabalhado” em todas as telas e saídas (antes “Tubo retrabalhado”). Reports, rascunho, lixeira, vínculos de foto e demais itens salvos com o nome antigo migram automaticamente ao abrir, sem apagar nem duplicar nada.</li>' +
    '<li><b>29/12/2026 · v78</b> — Evidências vinculadas: cada foto escolhe a que se refere — inspeção do checklist, tubo com a situação (inclusive tubo + inspeção pendente/não conforme) ou situação geral, com o par Pendência (antes) × Correção da pendência (depois) e Retrabalhado. Vínculo e legenda saem juntos na legenda da foto; o relatório/PDF separa evidências vinculadas (rastreabilidade) das gerais do posto, e o vínculo também vai no e-mail/WhatsApp e no CSV; fotos antigas continuam valendo.</li>' +
    '<li><b>29/12/2026 · v77</b> — Tubo Não acompanhado também pede motivo/disposição no lançamento e no editor do tubo já lançado, igual a Pendente/Reprovado/Sucateado: sem o porquê, não adiciona, não conclui a seção e não salva o report. O motivo sai no detalhe do relatório/PDF, no e-mail/WhatsApp e no CSV. Chip pronto “Ausência momentânea do posto” preenche o motivo com um toque, editável.</li>' +
    '<li><b>29/12/2026 · v76</b> — Corpo do e-mail/WhatsApp enxuto: cada tubo sai só com número, situação e motivo/disposição (Pendente e demais situações), sem os valores das inspeções dos tubos liberados. Os valores completos continuam no relatório/PDF, na matriz e no detalhe.</li>' +
    '<li><b>29/12/2026 · v75</b> — Impactos removido das telas e saídas: ocorrências e paradas já abrangem o efeito na produção. Reports antigos continuam legíveis, sem o campo sair no Geral, PDF, e-mail, WhatsApp ou CSV.</li>' +
    '<li><b>29/12/2026 · v74</b> — Tubo Pendente pede motivo/disposição no lançamento e no editor do tubo já lançado, igual a Reprovado/Sucateado: sem o porquê, não adiciona, não conclui a seção e não salva o report. O motivo sai no detalhe, nas pendências, no e-mail/WhatsApp e no CSV.</li>' +
    '<li><b>29/12/2026 · v73</b> — Unidade de medida no cabeçalho da matriz de verificações, entre parênteses e em duas linhas (item / unidade): FBE (mm), FBE+AE (mm), LUM (lux), na prévia e no PDF. A célula continua só com o número, sem unidade na frente dele.</li>' +
    '<li><b>29/12/2026 · v72</b> — Unidade de medida editada numa inspeção fica salva no checklist daquele posto: vale para o próximo tubo, parâmetros e próximos reports, sem mexer em outro posto nem em reports antigos. Nas tabelas de verificações/valores, a unidade vai entre parênteses após o nome da inspeção.</li>' +
    '<li><b>29/12/2026 · v71</b> — Chips dos recentes otimizados para a tela do celular: quebram para a linha de baixo, um embaixo do outro quando necessário, sem rolagem lateral da página.</li>' +
    '<li><b>29/12/2026 · v70</b> — Chips dos recentes acima do campo em todos os temas: um toque preenche o item e os campos ligados, sem abrir teclado nem lista; se não for nenhum dos recentes, digita um novo no campo.</li>' +
    '<li><b>29/12/2026 · v69</b> — Correção no iPhone: a lista de já cadastrados não fica mais atrás do teclado — ela abre acima do campo quando embaixo não cabe, com altura limitada à área visível, e a página rola para trazer o campo para a área útil.</li>' +
    '<li><b>29/12/2026 · v68</b> — Correção no iPhone: a lista de já cadastrados agora é um dropdown próprio tocável na caixa de texto (o datalist nativo não abria); ao focar/digitar aparecem as opções, escolher preenche os campos ligados e digitar algo novo cadastra.</li>' +
    '<li><b>29/12/2026 · v67</b> — Simples e funcional: a escolha do já cadastrado fica na própria caixa de texto de cada item (Shift Leader, projeto, matéria-prima, inspetor, instrumento, checklist e recebimento); escolher preenche os campos ligados e digitar algo novo cadastra. Sem blocos separados diferenciando cadastrado de novo.</li>' +
    '<li><b>29/12/2026 · v66</b> — Correção urgente: a tela Montar report voltou a abrir (a v65 ficava em branco); dados salvos preservados e erro numa aba não apaga as outras.</li>' +
    '<li><b>29/12/2026 · v65</b> — Em todos os temas, escolher cadastrado ou cadastrar novo: listas visíveis de Shift Leader, projeto/cliente/dimensões, matérias-primas, inspetores e instrumentos já salvos; novo report sem preenchimento automático forçado.</li>' +
    '<li><b>29/12/2026 · v64</b> — Novo report pré-preenchido com o último report salvo: projeto, cliente, dimensões, Shift Leader e matérias-primas (gerais e as do posto, com troca de lote preservada), tudo editável e com sugestões do que já foi usado.</li>' +
    '<li><b>29/12/2026 · v63</b> — Matriz opção B: ícone de status pequeno ao lado do valor, na mesma linha, sem empilhar; item Não aplicável continua com traço cinza (—).</li>' +
    '<li><b>29/12/2026 · v62</b> — Matriz mais legível: item Não aplicável com traço cinza (—) em vez de espaço vazio, cabeçalhos como FBE+AE e CHANF cabendo na coluna sem sobrepor e valores das inspeções maiores embaixo do ícone.</li>' +
    '<li><b>29/12/2026 · v61</b> — Valores das inspeções no relatório, sem mudar o padrão: valor lançado embaixo do ícone na matriz (unidade na legenda; nas 12 medições, média na célula e menor/maior/média na tabela de medições calculadas), valores no detalhe dos tubos de linha mesclada e todos os valores com unidade na linha de cada tubo no e-mail/WhatsApp.</li>' +
    '<li><b>28/12/2026 · v58</b> — PDF leve removido de todas as telas (Finalizar report, Histórico e Consulta, turno e individual): fica só o PDF, sempre completo com fotos.</li>' +
    '<li><b>28/12/2026 · v57</b> — Corte de Compressão (CP) e situação Outro iguais às outras na matriz: selo maiúsculo colorido na frente do tubo, linha mesclada no padrão Pendente/Não acompanhado e presença no detalhe.</li>' +
    '<li><b>28/12/2026 · v56</b> — Matéria-prima sem coluna Troca: tabela Produto, Lote, Fabricante e Data e hora; se o lote trocar, entra uma linha nova logo abaixo do produto com a data/hora e o novo lote, só quando houver troca.</li>' +
    '<li><b>28/12/2026 · v55</b> — PDF do turno sem duplicar: abertura com resumo e postos verificados, detalhe de cada posto com verificações realizadas, matéria-prima, inspetores e instrumentos, e ocorrências, paradas/impactos, segurança, pendências e Registro no UIM uma única vez no final.</li>' +
    '<li><b>28/12/2026 · v54</b> — PDF do turno completo: abre com o Geral do turno e depois traz o bloco detalhado de cada posto verificado — verificações realizadas com matriz e detalhe, matéria-prima, inspetores e instrumentos — inclusive com um posto só. Numeração das seções sequencial, sem pular nem repetir.</li>' +
    '<li><b>28/12/2026 · v53</b> — Matéria-prima simples nas saídas: Produto, Lote, Fabricante, Data e hora e Troca; posto só aparece quando a matéria-prima é específica dele. No Histórico, “salvo neste aparelho” no lugar de sync pendente.</li>' +
    '<li><b>28/12/2026 · v51</b> — Saída final redesenhada em “Finalizar report”, com três escolhas grandes — enviar report do turno, enviar só este posto ou salvar e fechar — e prévia simples do que vai sair antes do PDF/copiar.</li>' +
    '<li><b>28/12/2026 · v47</b> — Inspetores e instrumentos do posto em tabelas claras no relatório: inspetor com nome e matrícula; instrumento com nome, código, validade da calibração e status.</li>' +
    '<li><b>28/12/2026 · v46</b> — Botões do checklist padronizados no celular: Conforme, Não conforme, Pendente e Não aplicável com texto inteiro, sem quebrar palavra, no mesmo tamanho e alinhamento — inclusive no editor do tubo já lançado, igual ao preenchimento.</li>' +
    '<li><b>26/12/2026 · v40</b> — Modo híbrido: cada posto detalhado e seção Geral do turno compilando resumo, ocorrências, pendências, paradas, segurança, impactos, UIM e NCs de todos os postos, editável e com recompilação confirmada.</li>' +
    '</ul>' +
    '<p class="hint">Criado e desenvolvido por <b>Gustavo Thomazzo Garcia</b> — Verificação e Controle.</p>' +
    '<p class="direitos"><b>Direitos autorais:</b> © Gustavo Thomazzo Garcia — todos os direitos reservados. ' +
    'É proibida a cópia, distribuição, modificação ou uso deste aplicativo, no todo ou em parte, sem autorização prévia e expressa do autor. ' +
    'Nesta fase, verificadores entram com cadastro direto como Verificador; quando o DPV estiver no sistema da fábrica, o acesso poderá ser revisto.</p></div>';
}
/* ---------- boot ---------- */
function renderAll() {
  /* v66: erro numa aba não apaga as outras nem os dados salvos. */
  [['montar', renderMontar], ['historico', renderHistorico], ['nc', renderNC],
   ['consulta', renderConsulta], ['cadastros', renderCadastros], ['sync', renderSync],
   ['usuarios', renderUsuarios], ['sobre', renderSobre]].forEach(([tab, fn]) => {
    try { fn(); } catch (e) {
      const el = $('#tab-' + tab);
      if (el && !el.innerHTML) el.innerHTML = '<div class="card"><h2>Algo não carregou nesta tela</h2>' +
        '<p class="hint">Seus dados salvos neste aparelho foram preservados. Feche e reabra o aplicativo; ' +
        'se continuar, avise com um print desta tela.</p></div>';
      if (window.console) console.error('DPV render ' + tab, e);
    }
  });
}
document.querySelectorAll('#tabs button[data-tab]').forEach(b => b.onclick = () => {
  if (!sessionUser) return;
  document.querySelectorAll('#tabs button[data-tab]').forEach(x => x.classList.toggle('on', x === b));
  ['montar','historico','nc','consulta','cadastros','sync','usuarios','sobre'].forEach(t => $('#tab-' + t).hidden = t !== b.dataset.tab);
  if (b.dataset.tab === 'cadastros') renderCadastros();
  if (b.dataset.tab === 'usuarios') renderUsuarios();
  window.scrollTo(0, 0);
});
/* ---------- telas de acesso ---------- */
function mostrarApp(logado) {
  $('#tabs').hidden = !logado;
  $('#auth').hidden = logado;
  ['montar','historico','nc','consulta','cadastros','sync','usuarios','sobre'].forEach(t => {
    if (!logado) $('#tab-' + t).hidden = true; });
  if (logado) { $('#tab-montar').hidden = false;
    document.querySelectorAll('#tabs button[data-tab]').forEach(x => x.classList.toggle('on', x.dataset.tab === 'montar')); }
  const badge = $('#userBadge');
  badge.hidden = !logado;
  if (logado) { badge.textContent = sessionUser.nome + ' · ' + sessionUser.role; badge.title = badge.textContent; }
  $('#tabbtn-usuarios').hidden = !(logado && A.canApprove(sessionUser));
}
async function entrar(user) {
  sessionUser = user;
  if (user.trocaObrigatoria) { mostrarApp(false); renderAuth('troca-obrigatoria'); return; }
  try { localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: user.id })); } catch (e) {}
  db = load();
  await prepararFotosDoDb();
  adotarRascunho(db.rascunho);
  ncDraft = db.ncRascunho || null; /* rascunho de NC preservado, sem abrir sozinho */
  draft.turno = ''; /* rascunho novo/antigo em andamento passa a usar só horário */
  if (!draft.verificador) draft.verificador = user.nome;
  sincronizarComuns();
  mostrarApp(true); renderAll();
  toast('Bem-vindo, ' + user.nome + '.');
}
function sair() {
  if (db && draft) persistDraft();
  if (db) persistNcDraft();
  sessionUser = null; db = null; draft = null; turnoDraft = null; ncDraft = null;
  fotosConfirmadas = new Set(); fotosBytesPorId = new Map(); pacoteEstruturaPendente = null;
  try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
  mostrarApp(false); renderAuth('login');
}
function renderAuth(modo, msg) {
  const el = $('#auth'), primeiro = !A.hasAdmin(authStore);
  if (primeiro && modo !== 'troca-obrigatoria') modo = 'admin';
  const areas = C.seedStructure().map(a => a.nome);
  let html = '<div class="card auth"><h2>DPV — acesso</h2>' +
    '<p class="hint">Aplicativo desenvolvido por <b>Gustavo Thomazzo Garcia</b>.</p>' +
    '<p><b>Fase atual:</b> todos os verificadores podem se cadastrar e entrar ' +
    'direto, com perfil <b>Verificador</b> e sem aprovação pendente. Quando o ' +
    'aplicativo estiver no sistema da fábrica, o acesso poderá ser revisto.</p>';
  if (msg) html += '<div class="' + (msg.ok ? 'ok' : 'err') + '">' + esc(msg.texto) + '</div>';
  if (modo === 'admin') {
    html += '<p>Primeiro acesso neste aparelho: <b>' + esc(A.ADMIN_INICIAL) + '</b>, administrador inicial, ' +
      'defina seu usuário e sua senha. Não existe senha padrão.</p><div class="grid">' +
      '<label>Usuário (login)<input id="a-login" autocomplete="username" placeholder="Ex.: gustavo.garcia"></label>' +
      '<label>Matrícula (opcional)<input id="a-matricula"></label>' +
      '<label>Senha (mín. 8 caracteres)<input type="password" id="a-senha" autocomplete="new-password"></label>' +
      '<label>Confirmar senha<input type="password" id="a-conf" autocomplete="new-password"></label></div>' +
      '<div class="row"><button class="act" id="a-criar-admin">Criar administrador e entrar</button></div>';
  } else if (modo === 'cadastro') {
    html += '<p>Crie seu cadastro e entre direto como <b>Verificador</b>, ' +
      'sem aprovação pendente nesta fase.</p><div class="grid">' +
      '<label>Nome completo<input id="a-nome" autocomplete="name"></label>' +
      '<label>Usuário (login)<input id="a-login" autocomplete="username"></label>' +
      '<label>Matrícula<input id="a-matricula"></label>' +
      '<label>Área<select id="a-area">' + areas.map(n => '<option>' + esc(n) + '</option>').join('') + '</select></label>' +
      '<label>Senha (mín. 8 caracteres)<input type="password" id="a-senha" autocomplete="new-password"></label>' +
      '<label>Confirmar senha<input type="password" id="a-conf" autocomplete="new-password"></label></div>' +
      '<div class="row"><button class="act" id="a-cadastrar">Criar cadastro e entrar</button>' +
      '<button class="ghost" id="a-ir-login">Já tenho acesso</button></div>';
  } else if (modo === 'recuperar') {
    html += '<p>Recupere o acesso com seu <b>código de recuperação pessoal</b> ' +
      '(gerado em “Minha senha”, vale uma vez). Sem código, peça ao administrador ' +
      'para redefinir sua senha neste aparelho — nenhuma senha é exibida.</p><div class="grid">' +
      '<label>Usuário<input id="a-login" autocomplete="username"></label>' +
      '<label>Código de recuperação<input id="a-codigo" autocomplete="off" placeholder="XXXX-XXXX-XXXX-XXXX"></label>' +
      '<label>Nova senha (mín. 8 caracteres)<input type="password" id="a-senha" autocomplete="new-password"></label>' +
      '<label>Confirmar nova senha<input type="password" id="a-conf" autocomplete="new-password"></label></div>' +
      '<div class="row"><button class="act" id="a-recuperar">Recuperar acesso</button>' +
      '<button class="ghost" id="a-ir-login">Voltar ao login</button></div>';
  } else if (modo === 'troca-obrigatoria') {
    html += '<p>Sua senha foi redefinida pelo administrador. ' +
      '<b>Defina agora uma senha só sua</b> para continuar.</p><div class="grid">' +
      '<label>Senha temporária<input type="password" id="a-atual" autocomplete="current-password"></label>' +
      '<label>Nova senha (mín. 8 caracteres)<input type="password" id="a-senha" autocomplete="new-password"></label>' +
      '<label>Confirmar nova senha<input type="password" id="a-conf" autocomplete="new-password"></label></div>' +
      '<div class="row"><button class="act" id="a-trocar-obrigatoria">Definir minha senha e entrar</button></div>';
  } else {
    html += '<div class="grid"><label>Usuário<input id="a-login" autocomplete="username"></label>' +
      '<label>Senha<input type="password" id="a-senha" autocomplete="current-password"></label></div>' +
      '<div class="row"><button class="act" id="a-entrar">Entrar</button>' +
      '<button class="ghost" id="a-ir-cadastro">Criar cadastro</button>' +
      '<button class="ghost" id="a-ir-recuperar">Esqueci minha senha</button></div>' +
      '<p class="hint">Depois de entrar uma vez, o aplicativo funciona offline neste aparelho.</p>';
  }
  html += '<p class="direitos">© Gustavo Thomazzo Garcia — todos os direitos reservados. ' +
    'Cópia, distribuição ou uso sem autorização do autor são proibidos.</p></div>';
  el.innerHTML = html;
  const val = id => { const e = $(id); return e ? e.value : ''; };
  const on = (id, fn) => { const e = $(id); if (e) e.onclick = fn; };
  on('#a-ir-cadastro', () => renderAuth('cadastro'));
  on('#a-ir-login', () => renderAuth('login'));
  on('#a-ir-recuperar', () => renderAuth('recuperar'));
  on('#a-recuperar', async () => {
    const u = A.findByLogin(authStore, val('#a-login'));
    if (u && u.recuperacaoSalt)
      await prepararHash(val('#a-codigo').trim().toUpperCase(), u.recuperacaoSalt);
    const r = A.recuperarComCodigo(authStore, val('#a-login'), val('#a-codigo'),
      val('#a-senha'), val('#a-conf'), hashFn);
    if (!r.ok) return renderAuth('recuperar', { ok: false, texto: r.erro });
    u.senhaHash = await sha256(u.salt + '|' + val('#a-senha'));
    saveAuth();
    renderAuth('login', { ok: true, texto: 'Acesso recuperado. Faça login com a nova senha e gere um novo código em “Minha senha”.' });
  });
  on('#a-trocar-obrigatoria', async () => {
    if (!sessionUser) return renderAuth('login');
    const u = authStore.users.find(x => x.id === sessionUser.id);
    if (u) await prepararHash(val('#a-atual'), u.salt);
    const r = A.trocarSenha(authStore, sessionUser.id, val('#a-atual'),
      val('#a-senha'), val('#a-conf'), hashFn);
    if (!r.ok) return renderAuth('troca-obrigatoria', { ok: false, texto: r.erro });
    u.senhaHash = await sha256(u.salt + '|' + val('#a-senha'));
    saveAuth(); entrar(r.user);
  });
  on('#a-criar-admin', async () => {
    const senha = val('#a-senha');
    /* o núcleo gera o salt; pré-calculamos hashes possíveis via novo salt conhecido */
    const r0 = A.createAdmin(authStore, { login: val('#a-login'), matricula: val('#a-matricula'),
      senha, confirmacao: val('#a-conf') }, () => '');
    if (!r0.ok) return renderAuth('admin', { ok: false, texto: r0.erro });
    const u = A.findByLogin(authStore, val('#a-login'));
    u.senhaHash = await sha256(u.salt + '|' + senha); saveAuth(); entrar(r0.user);
  });
  on('#a-cadastrar', async () => {
    const senha = val('#a-senha');
    const r = A.register(authStore, { nome: val('#a-nome'), login: val('#a-login'),
      matricula: val('#a-matricula'), area: val('#a-area'),
      senha, confirmacao: val('#a-conf') }, () => '');
    if (!r.ok) return renderAuth('cadastro', { ok: false, texto: r.erro });
    const u = A.findByLogin(authStore, val('#a-login'));
    u.senhaHash = await sha256(u.salt + '|' + senha); saveAuth();
    entrar(r.user);
  });
  on('#a-entrar', async () => {
    const u = A.findByLogin(authStore, val('#a-login'));
    if (u) await prepararHash(val('#a-senha'), u.salt);
    const r = A.login(authStore, val('#a-login'), val('#a-senha'), hashFn);
    if (!r.ok) return renderAuth('login', { ok: false, texto: r.erro });
    entrar(r.user);
  });
}
/* ---------- usuários e aprovações ---------- */
function renderUsuarios() {
  const el = $('#tab-usuarios');
  if (!sessionUser || !A.canApprove(sessionUser)) { el.innerHTML = ''; return; }
  const pend = authStore.users.filter(u => u.status === 'pendente');
  const outros = authStore.users.filter(u => u.status !== 'pendente');
  const souAdmin = sessionUser.role === 'Administrador';
  const papeisAprovacao = souAdmin ? A.ROLES : A.ROLES.filter(r => r !== 'Administrador');
  const linha = u => '<div class="tube"><b>' + esc(u.nome) + '</b> <span class="hint">@' + esc(u.login) +
    (u.matricula ? ' · matrícula ' + esc(u.matricula) : '') + (u.area ? ' · ' + esc(u.area) : '') +
    ' · ' + esc(u.role) + ' · ' + esc(u.status) +
    (u.aprovadoPor ? ' · por ' + esc(u.aprovadoPor) : '') + '</span>' +
    (u.status === 'pendente'
      ? '<div class="row"><label>Classificação ao aprovar<select id="role-' + u.id + '">' +
        papeisAprovacao.map(r => '<option' + (r === u.role ? ' selected' : '') + '>' + r + '</option>').join('') + '</select></label>' +
        '<button class="act" data-aprovar="' + u.id + '">Aprovar</button>' +
        '<button class="danger" data-rejeitar="' + u.id + '">Não aprovar</button></div>' +
        (u.role === 'Administrador' && !souAdmin
          ? '<p class="hint">Pediu Administrador: só o administrador concede essa classificação.</p>' : '')
      : (!u.inicial && sessionUser.role === 'Administrador'
        ? '<div class="row"><label>Classificação<select id="role-' + u.id + '">' +
          A.ROLES.map(r => '<option' + (r === u.role ? ' selected' : '') + '>' + r + '</option>').join('') + '</select></label>' +
          '<button class="ghost" data-role="' + u.id + '">Salvar classificação</button>' +
          (u.status === 'aprovado'
            ? '<button class="danger" data-desativar="' + u.id + '">Desativar acesso</button>'
            : '<button class="ghost" data-ativar="' + u.id + '">Reativar acesso</button>') + '</div>' +
          '<div class="row"><label>Senha temporária<input type="password" id="reset-senha-' + u.id +
          '" autocomplete="new-password" placeholder="mín. 8 caracteres"></label>' +
          '<label>Confirmar<input type="password" id="reset-conf-' + u.id +
          '" autocomplete="new-password"></label>' +
          '<button class="ghost" data-reset-senha="' + u.id + '">Redefinir senha</button></div>' +
          '<p class="hint">Informe a senha temporária à pessoa pessoalmente; ' +
          'no próximo acesso ela define uma senha só dela.</p>'
        : '')) + '</div>';
  el.innerHTML = '<div class="card"><h2>Usuários</h2>' +
    '<p class="hint">Nesta fase, cadastro novo entra direto como Verificador, sem aprovação pendente. ' +
    'O administrador pode promover, desativar/reativar e redefinir senhas aqui. ' +
    'Classificações: Verificador, Gestor e Administrador — só o administrador concede Administrador.</p>' +
    (pend.length ? '<h3>Aguardando aprovação (' + pend.length + ')</h3>' + pend.map(linha).join('') : '') +
    '<h3>Usuários</h3>' + outros.map(linha).join('') + '</div>';
  const agir = r => { if (!r.ok) return toast(r.erro); saveAuth(); renderUsuarios(); toast('Atualizado.'); };
  el.querySelectorAll('[data-aprovar]').forEach(b => b.onclick = () =>
    agir(A.approve(authStore, sessionUser, b.dataset.aprovar, $('#role-' + b.dataset.aprovar).value)));
  el.querySelectorAll('[data-rejeitar]').forEach(b => b.onclick = () =>
    agir(A.reject(authStore, sessionUser, b.dataset.rejeitar)));
  el.querySelectorAll('[data-role]').forEach(b => b.onclick = () =>
    agir(A.setRole(authStore, sessionUser, b.dataset.role, $('#role-' + b.dataset.role).value)));
  el.querySelectorAll('[data-desativar]').forEach(b => b.onclick = () =>
    agir(A.setStatus(authStore, sessionUser, b.dataset.desativar, 'desativado')));
  el.querySelectorAll('[data-ativar]').forEach(b => b.onclick = () =>
    agir(A.setStatus(authStore, sessionUser, b.dataset.ativar, 'aprovado')));
  el.querySelectorAll('[data-reset-senha]').forEach(b => b.onclick = async () => {
    const senha = ($('#reset-senha-' + b.dataset.resetSenha) || {}).value || '';
    const conf = ($('#reset-conf-' + b.dataset.resetSenha) || {}).value || '';
    const r = A.resetSenhaAdmin(authStore, sessionUser, b.dataset.resetSenha, senha, conf, () => '');
    if (!r.ok) return toast(r.erro);
    const u = authStore.users.find(x => x.id === b.dataset.resetSenha);
    u.senhaHash = await sha256(u.salt + '|' + senha);
    saveAuth(); renderUsuarios();
    toast('Senha temporária definida para ' + u.nome + '.');
  });
}
function net() { const b = $('#netBadge'); b.textContent = navigator.onLine ? '● online' : '● offline'; b.title = (navigator.onLine ? 'Online' : 'Offline') + ' · salva no aparelho'; }
addEventListener('online', net); addEventListener('offline', net); net();
/* sair/fechar/minimizar preserva o rascunho (turno, postos e tubos) */
addEventListener('pagehide', () => { if (db && draft) persistDraft(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && db && draft) persistDraft();
});
/* Atualização forçada: busca SW novo sem cache, avisa discreto e recarrega só no toque
   (ou automaticamente se a página acabou de abrir e ainda não houve digitação). */
(function registrarSW() {
  if (!('serviceWorker' in navigator)) return;
  let recarregando = false, tinhaControlador = !!navigator.serviceWorker.controller;
  const mostrarAviso = reg => {
    const bar = $('#updateBar'); if (!bar) return;
    bar.hidden = false;
    const btn = $('#btn-atualizar');
    if (btn) btn.onclick = () => {
      if (db && draft) persistDraft();
      if (reg && reg.waiting) reg.waiting.postMessage({ type: 'DPV_SKIP_WAITING' });
      setTimeout(() => location.reload(), 350);
    };
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!tinhaControlador || recarregando) { tinhaControlador = true; return; }
    /* novo SW assumiu: não recarrega sozinho no meio do preenchimento; avisa */
    mostrarAviso(null);
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    const verificar = () => { if (navigator.onLine) reg.update().catch(() => {}); };
    verificar();
    addEventListener('online', verificar);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) verificar(); });
    if (reg.waiting && navigator.serviceWorker.controller) mostrarAviso(reg);
    reg.addEventListener('updatefound', () => {
      const novo = reg.installing; if (!novo) return;
      novo.addEventListener('statechange', () => {
        if (novo.state === 'installed' && navigator.serviceWorker.controller) mostrarAviso(reg);
      });
    });
  }).catch(() => {});
})();
$('#btn-sair').onclick = sair;
/* sessão salva: reabre logado e offline; sem sessão, login é a primeira tela */
(function boot() {
  try {
    const sess = JSON.parse(localStorage.getItem(SESSION_KEY));
    const u = sess && authStore.users.find(x => x.id === sess.userId);
    if (u && u.status === 'aprovado') return entrar(A.publicUser(u));
  } catch (e) {}
  mostrarApp(false); renderAuth('login');
})();
