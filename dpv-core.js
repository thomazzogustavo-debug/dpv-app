/* DPV — núcleo puro (browser + Node para testes). Sem chamadas externas. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DPVCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const REV06 = {
    'Entrada de Fábrica': [['Luminosidade','lux'],['Visual da Superfície',''],['Ensaio de Cloreto','µg/cm²'],["Ensaio Quebra D'água",''],['Temperatura Ambiente','°C'],['Determinação da URA','%'],['Ponto de Orvalho','°C'],['Temperatura da Superfície','°C'],['Temperatura de Secagem do Tubo','°C']],
    'Pós Jato I': [['Luminosidade','lux'],['Visual da Superfície',''],['Temperatura Ambiente','°C'],['Determinação da URA','%'],['Ponto de Orvalho','°C'],['Temperatura da Superfície','°C'],['Espessura do Local Esmerilhado','mm']],
    'Pós Jato II': [['Luminosidade','lux'],['Condutividade da Granalha Jato I','µS/cm'],['Condutividade da Granalha Jato II','µS/cm'],['Contaminação da Granalha','%'],['Visual do Jateamento',''],['Grau de Limpeza do Jateamento',''],['Contaminação da Superfície','ISO 8502-3 — Classe/Rating'],['Temperatura Ambiente','°C'],['Determinação da URA','%'],['Ponto de Orvalho','°C'],['Temperatura da Superfície','°C'],['Ensaio de Cloreto','µg/cm²'],['Altura da Solda Externa','mm'],['Rugosidade','µm']],
    'Dimensional': [['Luminosidade','lux'],['Visual do Revestimento',''],['Espessura do Adesivo Híbrido','µm'],['Sobreposição do Adesivo','mm'],['Espessura do Primer','µm'],['Espessura Total do Revestimento','mm'],['Visual do Rough Coat',''],['Rugosidade do Rough Coat','µm'],['Temperatura Após Resfriamento','°C']],
    'Holiday': [['Visual do Revestimento',''],['Ensaio de Holiday','kV'],['Magnetismo Residual','G']],
    'Saída de Fábrica': [['Luminosidade','lux'],['Visual do Cutback',''],['FBE Tail','mm'],['FBE Tail + Aço Escovado','mm'],['Ângulo do Chanfro','°'],['Ângulo do Bisel','°'],['Limpeza Interna',''],['Chapelona Interna',''],['End Seal Tape','mm'],['Marcação Externa',''],['Tipagem',''],['Etiquetas','']],
    'Ensaios de Linha': [['Aderência a Temperatura Ambiente',''],['Aderência a Temperatura Elevada',''],['Impacto',''],['V-Cut',''],['X-Cut','']],
    'Extrusora': [['Velocidade de Avanço do Tubo','m/min'],['Visual da Aplicação',''],['Tensão do Forno de Indução I','V'],['Tensão do Forno de Indução II','V'],['Temperatura do Primer','°C'],['Temperatura do Adesivo','°C'],['Temperatura do PE/PP','°C'],['Qtd de Pistolas do Primer','un'],['Intercoat Time','s']]
  };
  const item = a => ({ nome: a[0], unidade: a[1] || '' });
  const station = (nome, itens, extra) => Object.assign({ id: slug(nome), nome, itens: (itens || []).map(item), semTubos: false, tipo: 'tubos' }, extra || {});
  function slug(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'; }
  const COFI_ITEMS = [['Corpo do tubo / danos',''],['Cutback','mm'],['Bisel',''],['Marcações internas',''],['Marcações externas',''],['Etiquetas',''],['Tampões',''],['Sujeira / limpeza','']];
  const RECEB_ITEMS = [['Certificado / documentos',''],['Identificação e lote',''],['Quantidade conferida',''],['Integridade da embalagem',''],['Validade (quando aplicável)',''],['Inspeção visual','']];
  function seedStructure() {
    return [
      { id: 'recebimento', nome: 'Recebimento', supervisor: 'Luiz Miranda', plantas: [
        { id: 'recebimento-mp', nome: 'Recebimento de Matérias-Primas e Insumos', descricao: 'Recebimento de matérias-primas e insumos', postos: [station('Recebimento', RECEB_ITEMS, { tipo: 'recebimento' })] } ] },
      { id: 'formacao', nome: 'Formação', supervisor: 'Pedro Vaquelli', plantas: [
        { id: 'fabrica-4', nome: 'Fábrica 4', descricao: 'Forma tubos através de chapas — soldagem SAWL', postos: [] },
        { id: 'fabrica-1', nome: 'Fábrica 1', descricao: 'Forma tubos através de bobinas — soldagem EWR', postos: [] },
        { id: 'mut', nome: 'MUT', descricao: 'Inspeção de soldas por ultrassom (ensaio não destrutivo)', postos: [] } ] },
      { id: 'octg', nome: 'OCTG', supervisor: 'Leonardo Vieira', plantas: [
        { id: 'fabrica-6', nome: 'Fábrica 6', descricao: 'Usinagem de blanks em conectores, banho de fosfato, rosca nos tubos e Dopless', postos: [] },
        { id: 'scon-1', nome: 'SCON 1', descricao: 'A confirmar', postos: [] },
        { id: 'scon-2', nome: 'SCON 2', descricao: 'Mesma função da SCON 1, em Moreira César (a confirmar)', postos: [] },
        { id: 'solda-conectores', nome: 'Solda de Conectores', descricao: 'Solda os conectores nas extremidades dos tubos', postos: [] } ] },
      { id: 'revestimento', nome: 'Revestimento', supervisor: 'Carlos H. Monteiro', plantas: [
        { id: 'rev-06', nome: 'Revestimento Externo (Rev. 06)', descricao: 'Revestimento anticorrosivo em tripla camada — 3LPP ou 3LPE', postos: Object.keys(REV06).map(p => station(p, REV06[p], { semTubos: p === 'Extrusora' })) },
        { id: 'pps', nome: 'Revestimento Térmico (PPS)', descricao: 'Revestimento térmico — de 3LPP para 5LPP', postos: [] },
        { id: 'rev-10', nome: 'Revestimento Interno (Rev. 10)', descricao: 'Pintura interna anticorrosiva e flowcoat', postos: [] },
        { id: 'cwc', nome: 'Revestimento Concreto (CWC)', descricao: 'Lastro e proteção mecânica', postos: [] },
        { id: 'sakarya', nome: 'Retrabalho Sakarya', descricao: 'Inspeção de tubos retrabalhados (checklist da Saída de Fábrica)', postos: [station('Inspeção', REV06['Saída de Fábrica'])] } ] },
      { id: 'cofi', nome: 'COFI', supervisor: 'Raul Wolf', plantas: [
        { id: 'cofi', nome: 'COFI — Conferência Final', descricao: 'Conferência final no pátio e inspeção de recebimento de tubos', postos: [
          station('Conferência Final', COFI_ITEMS), station('Inspeção de Recebimento de Tubos', COFI_ITEMS) ] } ] }
    ];
  }
  const SITUACOES = ['Liberado', 'Pendente', 'Reprovado', 'Sucateado', 'Não acompanhado', 'Corte de Compressão', 'Tubo retrabalhado'];
  const MP_REV06 = ['Polipropileno/Polietileno', 'Adesivo em Pó', 'Adesivo', 'FBE (Primer)', 'Rough Coat'];
  /* Seções do report: minimizáveis; as não essenciais podem ser ocultadas por área/planta/posto. */
  const SECOES = [
    { id: 'onde', nome: 'Onde você está?', essencial: true },
    { id: 'turnoProjeto', nome: 'Turno e projeto' },
    { id: 'materiaPrima', nome: 'Matéria-prima' },
    { id: 'inspetores', nome: 'Inspetores do posto' },
    { id: 'instrumentos', nome: 'Instrumentos do posto' },
    { id: 'tubos', nome: 'Tubos / recebimentos' },
    { id: 'resumo', nome: 'Resumo e descrição' },
    { id: 'fotos', nome: 'Fotos' },
    { id: 'salvar', nome: 'Salvar e enviar', essencial: true }
  ];
  function defaultSectionVisibility(areaId, tipoPosto) {
    const v = {}; SECOES.forEach(s => v[s.id] = true);
    /* COFI confere o tubo, não o inspetor nem matéria-prima do posto. */
    if (areaId === 'cofi') { v.inspetores = false; v.materiaPrima = false; }
    /* Recebimento tem modelo próprio de MP/insumos: sem inspetores e sem MP do posto. */
    if (areaId === 'recebimento' || tipoPosto === 'recebimento') { v.inspetores = false; v.materiaPrima = false; }
    return v;
  }
  /* config: { 'area:<id>': {secao:bool}, 'planta:<area>/<planta>': {...}, 'posto:<area>/<planta>/<posto>': {...} }
     Precedência: posto > planta > área > padrão da área. */
  function resolveSectionVisibility(config, areaId, plantaId, postoId, tipoPosto) {
    const v = defaultSectionVisibility(areaId, tipoPosto), c = config || {};
    ['area:' + areaId, 'planta:' + areaId + '/' + plantaId, 'posto:' + areaId + '/' + plantaId + '/' + postoId]
      .forEach(k => { const o = c[k]; if (o) SECOES.forEach(s => { if (!s.essencial && typeof o[s.id] === 'boolean') v[s.id] = o[s.id]; }); });
    SECOES.forEach(s => { if (s.essencial) v[s.id] = true; });
    return v;
  }
  const hiddenSections = vis => SECOES.filter(s => !s.essencial && vis && vis[s.id] === false).map(s => s.id);
  const sectionVisible = (r, id) => !r || !(r.secoesOcultas || []).includes(id);
  function validateReport(r) {
    const erros = [];
    if (!r || !r.area || !r.planta || !r.posto) erros.push('Selecione área, planta e posto.');
    (sectionVisible(r, 'tubos') ? (r.tubos || []) : []).forEach((t, i) => {
      if (!String(t.numero || '').trim()) erros.push('Tubo ' + (i + 1) + ': informe o número.');
      if ((t.situacao === 'Reprovado' || t.situacao === 'Sucateado') && !String(t.motivo || '').trim())
        erros.push('Tubo ' + (t.numero || i + 1) + ' (' + t.situacao + '): motivo/disposição é obrigatório.');
    });
    (sectionVisible(r, 'tubos') ? (r.recebimentos || []) : []).forEach((x, i) => {
      if (!String(x.produto || '').trim()) erros.push('Recebimento ' + (i + 1) + ': informe o produto/insumo.');
      if (x.resultado === 'Bloqueado' && !String(x.motivo || '').trim())
        erros.push('Recebimento ' + (x.produto || i + 1) + ' bloqueado: motivo é obrigatório.');
    });
    if (sectionVisible(r, 'fotos') && (r.fotos || []).length > 12) erros.push('Máximo de 12 fotos por report.');
    return erros;
  }
  function summarize(reports) {
    const s = { reports: reports.length, tubos: 0, porSituacao: {}, porArea: {}, porPlanta: {}, pendencias: 0, recebimentos: 0 };
    reports.forEach(r => {
      s.porArea[r.area] = (s.porArea[r.area] || 0) + 1;
      s.porPlanta[r.planta] = (s.porPlanta[r.planta] || 0) + 1;
      (r.tubos || []).forEach(t => { s.tubos++; s.porSituacao[t.situacao || 'Sem situação'] = (s.porSituacao[t.situacao || 'Sem situação'] || 0) + 1; if (t.situacao === 'Pendente') s.pendencias++; });
      s.recebimentos += (r.recebimentos || []).length;
    });
    return s;
  }
  function tubeLine(t) {
    const nok = (t.checklist || []).filter(c => c.status && c.status !== 'conforme' && c.status !== 'nao_aplicavel')
      .map(c => c.nome + ': ' + labelStatus(c.status) + (c.valor ? ' (' + c.valor + (c.unidade ? ' ' + c.unidade : '') + ')' : ''));
    return t.numero + ' — ' + (t.situacao || '') + (t.motivo ? ' — Motivo/disposição: ' + t.motivo : '') + (nok.length ? ' — ' + nok.join('; ') : '');
  }
  function labelStatus(s) { return { conforme: 'Conforme', nao_conforme: 'Não conforme', pendente: 'Pendente', nao_aplicavel: 'Não aplicável' }[s] || s; }
  /* Turno novo é só horário; letra só aparece em reports antigos que a têm. */
  function turnoLabel(r) {
    const horarios = [r && r.turnoInicio, r && r.turnoFim].filter(Boolean).join('–');
    if (r && String(r.turno || '').trim()) return 'Turno ' + String(r.turno).trim() + (horarios ? ' (' + horarios + ')' : '');
    return horarios ? 'Turno ' + horarios : 'Turno —';
  }
  const chaveTexto = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase();
  /* Cadastro automático de projeto/cliente/dimensões, sem duplicar (ignora caixa/acentos/espaços). */
  function registerProject(lista, entrada) {
    const projetos = Array.isArray(lista) ? lista : [];
    const projeto = String((entrada && entrada.projeto) || '').trim();
    const cliente = String((entrada && entrada.cliente) || '').trim();
    const dimensoes = String((entrada && entrada.dimensoes) || '').trim();
    if (!projeto && !cliente && !dimensoes) return projetos;
    let atual = projetos.find(p => projeto && chaveTexto(p.projeto) === chaveTexto(projeto));
    if (!atual && !projeto) atual = projetos.find(p => chaveTexto(p.cliente) === chaveTexto(cliente) && chaveTexto(p.dimensoes) === chaveTexto(dimensoes));
    if (atual) {
      if (projeto) atual.projeto = projeto;
      if (cliente) atual.cliente = cliente;
      if (dimensoes) atual.dimensoes = dimensoes;
    } else projetos.push({ projeto, cliente, dimensoes });
    return projetos;
  }
  function projectSuggestions(projetos, reports) {
    const lista = [];
    (projetos || []).forEach(p => registerProject(lista, p));
    (reports || []).forEach(r => registerProject(lista, r));
    const unicos = campo => [...new Map(lista.map(p => String(p[campo] || '').trim()).filter(Boolean)
      .map(v => [chaveTexto(v), v])).values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    return { projetos: lista, projeto: unicos('projeto'), cliente: unicos('cliente'), dimensoes: unicos('dimensoes') };
  }
  function reportText(r, whatsapp) {
    const b = whatsapp ? '*' : '', L = [];
    L.push(b + 'DPV — Digitalização do Processo de Verificação' + b);
    L.push(b + 'Área:' + b + ' ' + r.area + ' | ' + b + 'Planta:' + b + ' ' + r.planta + ' | ' + b + 'Posto:' + b + ' ' + r.posto);
    L.push(b + 'Data/Turno:' + b + ' ' + (r.data || '') + ' — ' + turnoLabel(r) + ' | ' + b + 'Verificador:' + b + ' ' + (r.verificador || ''));
    if (r.supervisor) L.push(b + 'Supervisor da área:' + b + ' ' + r.supervisor);
    if (sectionVisible(r, 'turnoProjeto') && r.shiftLeader) L.push(b + 'Shift Leader / responsável:' + b + ' ' + r.shiftLeader);
    if (sectionVisible(r, 'turnoProjeto') && (r.projeto || r.cliente || r.dimensoes)) L.push(b + 'Projeto:' + b + ' ' + (r.projeto || '') + ' | ' + b + 'Cliente:' + b + ' ' + (r.cliente || '') + ' | ' + b + 'Dimensões:' + b + ' ' + (r.dimensoes || ''));
    const mp = sectionVisible(r, 'materiaPrima') ? (r.materiasPrimas || []) : [];
    if (mp.length) { L.push('', b + 'Matérias-primas' + b); mp.forEach(m => L.push('- ' + m.tipo + (m.lote ? ' | Lote ' + m.lote : '') + (m.fabricante ? ' | ' + m.fabricante : '') + ' (' + (m.escopo === 'posto' ? 'do posto' : 'geral da planta') + ')' + (m.obs ? ' — ' + m.obs : ''))); }
    if (sectionVisible(r, 'inspetores') && (r.inspetores || []).length) L.push(b + 'Inspetores:' + b + ' ' + r.inspetores.map(i => i.nome + (i.matricula ? ' (' + i.matricula + ')' : '')).join(', '));
    if (sectionVisible(r, 'instrumentos') && (r.instrumentos || []).length) L.push(b + 'Instrumentos:' + b + ' ' + r.instrumentos.map(i => i.nome + (i.codigo ? ' ' + i.codigo : '') + (i.calibracao ? ' cal. ' + i.calibracao : '') + ' — ' + (i.situacao || '')).join('; '));
    const sec = (titulo, texto) => { if (String(texto || '').trim()) L.push('', b + titulo + b, String(texto).trim()); };
    if (sectionVisible(r, 'resumo')) sec('Resumo', r.resumo);
    if (sectionVisible(r, 'tubos') && (r.tubos || []).length) { L.push('', b + 'Tubos (' + r.tubos.length + ')' + b); r.tubos.forEach(t => L.push('- ' + tubeLine(t))); }
    if (sectionVisible(r, 'tubos') && (r.recebimentos || []).length) { L.push('', b + 'Recebimentos' + b); r.recebimentos.forEach(x => L.push('- ' + x.produto + (x.fornecedor ? ' | ' + x.fornecedor : '') + (x.lote ? ' | Lote ' + x.lote : '') + (x.quantidade ? ' | Qtd. ' + x.quantidade : '') + ' — ' + (x.resultado || '') + (x.motivo ? ' — Motivo: ' + x.motivo : ''))); }
    if (sectionVisible(r, 'resumo')) { sec('Descrição do posto', r.descricao); sec('Impactos', r.impactos); sec('Ocorrências', r.ocorrencias);
    sec('Paradas', r.paradas); sec('Segurança', r.seguranca); sec('Pendências (passagem de turno)', r.pendencias); }
    return L.join('\n');
  }
  function csv(reports) {
    const esc = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['data','turno','turno_inicio','turno_fim','area','planta','posto','verificador','projeto','cliente','dimensoes','tubo','situacao','motivo']];
    reports.forEach(r => (r.tubos || []).forEach(t => rows.push([r.data, turnoLabel(r), r.turnoInicio || '', r.turnoFim || '', r.area, r.planta, r.posto, r.verificador, r.projeto, r.cliente, r.dimensoes || '', t.numero, t.situacao, t.motivo])));
    return rows.map(r => r.map(esc).join(';')).join('\n');
  }
  return { seedStructure, slug, SITUACOES, MP_REV06, SECOES, defaultSectionVisibility, resolveSectionVisibility, hiddenSections, sectionVisible, validateReport, summarize, reportText, csv, labelStatus, turnoLabel, registerProject, projectSuggestions, REV06 };
});
