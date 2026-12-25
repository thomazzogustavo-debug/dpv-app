/* DPV — autenticação local (login e cadastro direto como Verificador nesta fase).
   Sem senha padrão: o administrador inicial define a senha no primeiro acesso.
   Senhas nunca são guardadas em texto puro: guarda-se salt + hash SHA-256.
   Limitação honesta: isto é uma trava de acesso no aparelho; a proteção real
   é acesso controlado + autoria registrada (ver README). */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DPVAuth = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const ROLES = ['Verificador', 'Gestor', 'Administrador'];
  const ADMIN_INICIAL = 'Gustavo Thomazzo Garcia';
  const norm = s => String(s == null ? '' : s).trim().toLowerCase();
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  const salt = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

  function emptyStore() { return { users: [] }; }
  function hasAdmin(store) { return store.users.some(u => u.role === 'Administrador' && u.status === 'aprovado'); }
  function findByLogin(store, login) {
    return store.users.find(u => norm(u.login) === norm(login)) || null;
  }
  function publicUser(u) {
    if (!u) return null;
    const { senhaHash, salt: _s, recuperacaoHash, recuperacaoSalt, ...pub } = u;
    return pub;
  }
  function validateSenha(senha, confirmacao) {
    if (!senha || senha.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
    if (confirmacao !== undefined && senha !== confirmacao) return 'A confirmação não confere com a senha.';
    return null;
  }
  /* hashFn(senha, salt) -> string (SHA-256 hex no app e nos testes) */
  function createAdmin(store, dados, hashFn) {
    if (hasAdmin(store)) return { ok: false, erro: 'O administrador inicial já foi criado neste aparelho.' };
    const erro = validateSenha(dados.senha, dados.confirmacao);
    if (erro) return { ok: false, erro };
    const login = String(dados.login || '').trim();
    if (!login) return { ok: false, erro: 'Informe um usuário (login).' };
    if (findByLogin(store, login)) return { ok: false, erro: 'Este usuário já existe.' };
    const s = salt();
    const user = { id: uid(), nome: ADMIN_INICIAL, login, matricula: String(dados.matricula || '').trim(),
      area: '', role: 'Administrador', status: 'aprovado', inicial: true,
      salt: s, senhaHash: hashFn(dados.senha, s),
      criadoEm: new Date().toISOString(), aprovadoPor: 'primeiro acesso', aprovadoEm: new Date().toISOString() };
    store.users.push(user);
    return { ok: true, user: publicUser(user) };
  }
  function register(store, dados, hashFn) {
    const nome = String(dados.nome || '').trim(), login = String(dados.login || '').trim();
    if (!nome) return { ok: false, erro: 'Informe seu nome completo.' };
    if (!login) return { ok: false, erro: 'Informe um usuário (login).' };
    if (findByLogin(store, login)) return { ok: false, erro: 'Este usuário já está cadastrado. Faça login.' };
    const erro = validateSenha(dados.senha, dados.confirmacao);
    if (erro) return { ok: false, erro };
    const s = salt();
    /* Fase atual (v36): todo cadastro novo entra direto como Verificador,
       sem aprovação pendente. Gestor/Administrador só por promoção do
       administrador na gestão de usuários; quando o DPV entrar no sistema
       da fábrica, o acesso poderá ser revisto. */
    const agora = new Date().toISOString();
    const user = { id: uid(), nome, login, matricula: String(dados.matricula || '').trim(),
      area: String(dados.area || '').trim(), role: 'Verificador', status: 'aprovado', inicial: false,
      salt: s, senhaHash: hashFn(dados.senha, s), criadoEm: agora,
      aprovadoPor: 'cadastro direto (fase atual)', aprovadoEm: agora };
    store.users.push(user);
    return { ok: true, user: publicUser(user) };
  }
  /* Migração v36: cadastros antigos ainda pendentes são liberados como
     Verificador. Administradores/gestores existentes, rejeitados e
     desativados não são tocados. Retorna quantos foram liberados. */
  function liberarPendentes(store) {
    let n = 0;
    (store.users || []).forEach(u => {
      if (u.status !== 'pendente') return;
      u.role = 'Verificador'; u.status = 'aprovado';
      u.aprovadoPor = 'cadastro direto (fase atual)';
      u.aprovadoEm = new Date().toISOString(); n++;
    });
    return n;
  }
  function login(store, loginNome, senha, hashFn) {
    const u = findByLogin(store, loginNome);
    if (!u || hashFn(String(senha || ''), u.salt) !== u.senhaHash)
      return { ok: false, erro: 'Usuário ou senha incorretos.' };
    if (u.status === 'pendente')
      return { ok: false, erro: 'Cadastro aguardando aprovação de Gustavo ou do supervisor da área. Você ainda não tem acesso às telas de trabalho.' };
    if (u.status === 'rejeitado')
      return { ok: false, erro: 'Cadastro não aprovado. Procure Gustavo ou o supervisor da sua área.' };
    if (u.status === 'desativado')
      return { ok: false, erro: 'Acesso desativado. Procure o administrador.' };
    return { ok: true, user: publicUser(u) };
  }
  function canApprove(actor) {
    return !!actor && actor.status === 'aprovado' && ['Administrador', 'Gestor'].includes(actor.role);
  }
  function approve(store, actor, userId, role) {
    if (!canApprove(actor)) return { ok: false, erro: 'Só Gustavo (administrador) ou supervisores (gestores) aprovam cadastros.' };
    const u = store.users.find(x => x.id === userId);
    if (!u) return { ok: false, erro: 'Usuário não encontrado.' };
    if (role !== undefined && !ROLES.includes(role)) return { ok: false, erro: 'Classificação inválida.' };
    /* Só Administrador concede Administrador: gestor aprova como
       Verificador/Gestor, nunca eleva ninguém a administrador. */
    const papelFinal = role || u.role;
    if (papelFinal === 'Administrador' && actor.role !== 'Administrador')
      return { ok: false, erro: 'Só o administrador concede a classificação Administrador. Aprove como Verificador ou Gestor, ou peça ao administrador.' };
    if (role) u.role = role;
    u.status = 'aprovado'; u.aprovadoPor = actor.nome; u.aprovadoEm = new Date().toISOString();
    return { ok: true, user: publicUser(u) };
  }
  function reject(store, actor, userId) {
    if (!canApprove(actor)) return { ok: false, erro: 'Só Gustavo (administrador) ou supervisores (gestores) aprovam cadastros.' };
    const u = store.users.find(x => x.id === userId);
    if (!u || u.inicial) return { ok: false, erro: 'Usuário não encontrado ou protegido.' };
    u.status = 'rejeitado'; u.aprovadoPor = actor.nome; u.aprovadoEm = new Date().toISOString();
    return { ok: true, user: publicUser(u) };
  }
  function setRole(store, actor, userId, role) {
    if (!actor || actor.role !== 'Administrador' || actor.status !== 'aprovado')
      return { ok: false, erro: 'Só o administrador muda classificações.' };
    if (!ROLES.includes(role)) return { ok: false, erro: 'Classificação inválida.' };
    const u = store.users.find(x => x.id === userId);
    if (!u || u.inicial) return { ok: false, erro: 'Usuário não encontrado ou protegido.' };
    u.role = role;
    return { ok: true, user: publicUser(u) };
  }
  function setStatus(store, actor, userId, status) {
    if (!actor || actor.role !== 'Administrador' || actor.status !== 'aprovado')
      return { ok: false, erro: 'Só o administrador ativa/desativa acessos.' };
    if (!['aprovado', 'desativado'].includes(status)) return { ok: false, erro: 'Situação inválida.' };
    const u = store.users.find(x => x.id === userId);
    if (!u || u.inicial || u.id === actor.id) return { ok: false, erro: 'Usuário não encontrado ou protegido.' };
    u.status = status;
    return { ok: true, user: publicUser(u) };
  }

  const ehAdmin = actor => !!actor && actor.role === 'Administrador' && actor.status === 'aprovado';
  /* Nova senha: salt novo, hash novo; a senha em si nunca é guardada/exibida.
     hashFn(senha, saltNovo) é resolvido pelo app (SHA-256) como no cadastro. */
  function aplicarNovaSenha(u, senha, hashFn) {
    u.salt = salt();
    u.senhaHash = hashFn(senha, u.salt);
  }
  /* Reset pelo administrador: define senha temporária; no próximo login a
     pessoa é obrigada a trocar por uma senha só dela. */
  function resetSenhaAdmin(store, actor, userId, senha, confirmacao, hashFn) {
    if (!ehAdmin(actor)) return { ok: false, erro: 'Só o administrador redefine senhas.' };
    const u = store.users.find(x => x.id === userId);
    if (!u) return { ok: false, erro: 'Usuário não encontrado.' };
    if (u.id === actor.id) return { ok: false, erro: 'Para a sua própria senha, use “Minha senha”.' };
    const erro = validateSenha(senha, confirmacao);
    if (erro) return { ok: false, erro };
    aplicarNovaSenha(u, senha, hashFn);
    u.trocaObrigatoria = true;
    u.senhaResetadaPor = actor.nome; u.senhaResetadaEm = new Date().toISOString();
    return { ok: true, user: publicUser(u) };
  }
  /* Troca da própria senha, conferindo a atual. */
  function trocarSenha(store, userId, atual, nova, confirmacao, hashFn) {
    const u = store.users.find(x => x.id === userId);
    if (!u) return { ok: false, erro: 'Usuário não encontrado.' };
    if (hashFn(String(atual || ''), u.salt) !== u.senhaHash)
      return { ok: false, erro: 'Senha atual incorreta.' };
    const erro = validateSenha(nova, confirmacao);
    if (erro) return { ok: false, erro };
    if (nova === atual) return { ok: false, erro: 'A nova senha precisa ser diferente da atual.' };
    aplicarNovaSenha(u, nova, hashFn);
    u.trocaObrigatoria = false;
    return { ok: true, user: publicUser(u) };
  }
  /* Código de recuperação pessoal: mostrado uma única vez ao gerar, guardado
     só como salt + hash, vale uma vez. Recuperação local sem expor senha. */
  function definirCodigoRecuperacao(store, userId, codigo, hashFn) {
    const u = store.users.find(x => x.id === userId);
    if (!u) return { ok: false, erro: 'Usuário não encontrado.' };
    const limpo = String(codigo || '').trim().toUpperCase();
    if (limpo.length < 10) return { ok: false, erro: 'Código de recuperação inválido.' };
    u.recuperacaoSalt = salt();
    u.recuperacaoHash = hashFn(limpo, u.recuperacaoSalt);
    u.recuperacaoGeradoEm = new Date().toISOString();
    return { ok: true, user: publicUser(u) };
  }
  function recuperarComCodigo(store, loginNome, codigo, nova, confirmacao, hashFn) {
    const u = findByLogin(store, loginNome);
    const limpo = String(codigo || '').trim().toUpperCase();
    if (!u || !u.recuperacaoHash ||
        hashFn(limpo, u.recuperacaoSalt) !== u.recuperacaoHash)
      return { ok: false, erro: 'Usuário ou código de recuperação incorretos.' };
    if (u.status !== 'aprovado')
      return { ok: false, erro: 'Cadastro sem acesso aprovado. Procure Gustavo ou o supervisor da sua área.' };
    const erro = validateSenha(nova, confirmacao);
    if (erro) return { ok: false, erro };
    aplicarNovaSenha(u, nova, hashFn);
    u.trocaObrigatoria = false;
    delete u.recuperacaoHash; delete u.recuperacaoSalt; /* uso único */
    u.senhaRecuperadaEm = new Date().toISOString();
    return { ok: true, user: publicUser(u) };
  }
  return { ROLES, ADMIN_INICIAL, emptyStore, hasAdmin, findByLogin, publicUser,
           createAdmin, register, liberarPendentes, login, canApprove, approve, reject, setRole, setStatus, resetSenhaAdmin, trocarSenha, definirCodigoRecuperacao, recuperarComCodigo };
});
