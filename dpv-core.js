/* DPV — núcleo puro (browser + Node para testes). Sem chamadas externas. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DPVCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const REV06 = {
    'Entrada de Fábrica': [['Luminosidade','lux'],['Visual da Superfície',''],['Ensaio de Cloreto','µg/cm²'],["Ensaio Quebra D'água",''],['Temperatura Ambiente','°C'],['Determinação da URA','%'],['Ponto de Orvalho','°C'],['Temperatura da Superfície','°C'],['Delta T','°C'],['Temperatura de Secagem do Tubo','°C']],
    'Pós Jato I': [['Luminosidade','lux'],['Visual da Superfície',''],['Temperatura Ambiente','°C'],['Determinação da URA','%'],['Ponto de Orvalho','°C'],['Temperatura da Superfície','°C'],['Delta T','°C'],['Espessura do Local Esmerilhado','mm']],
    'Pós Jato II': [['Luminosidade','lux'],['Condutividade da Granalha Jato I','µS/cm'],['Condutividade da Granalha Jato II','µS/cm'],['Contaminação da Granalha','%'],['Visual do Jateamento',''],['Grau de Limpeza do Jateamento',''],['Contaminação da Superfície','ISO 8502-3 — Classe/Rating'],['Temperatura Ambiente','°C'],['Determinação da URA','%'],['Ponto de Orvalho','°C'],['Temperatura da Superfície','°C'],['Delta T','°C'],['Ensaio de Cloreto','µg/cm²'],['Altura da Solda Externa','mm'],['Rugosidade','µm']],
    'Dimensional': [['Luminosidade','lux'],['Visual do Revestimento',''],['Espessura do Adesivo','µm',12],['Sobreposição do Adesivo','mm'],['Espessura do Primer','µm',12],['Espessura do Revestimento Total','mm',12],['Visual do Rough Coat',''],['Rugosidade do Rough Coat','µm'],['Temperatura Após Resfriamento','°C']],
    'Holiday': [['Visual do Revestimento',''],['Ensaio de Holiday','kV'],['Magnetismo Residual','G']],
    'Saída de Fábrica': [['Luminosidade','lux'],['Visual do Cutback',''],['FBE Tail','mm'],['FBE Tail + Aço Escovado','mm'],['Ângulo do Chanfro','°'],['Ângulo do Bisel','°'],['Limpeza Interna',''],['Chapelona Interna',''],['End Seal Tape','mm'],['Verniz',''],['Marcação Externa',''],['Tipagem',''],['Etiquetas','']],
    /* Ensaios do Rev. 06: postos próprios, checklist vazio p/ cadastrar depois */
    'Aderência': [],
    'Aderência Metro a Metro': [],
    'Aderência Pulloff': [],
    'Impacto': [],
    'V-Cut': [],
    'X-Cut': [],
    'Extrusora': [['Velocidade de Avanço do Tubo','m/min'],['Visual da Aplicação',''],['Tensão do Forno de Indução I','V'],['Tensão do Forno de Indução II','V'],['Temperatura do Primer','°C'],['Temperatura do Adesivo','°C'],['Temperatura do PE/PP','°C'],['Qtd de Pistolas do Primer','un'],['Intercoat Time','s']]
  };
  const item = a => ({ nome: a[0], unidade: a[1] || '', ...(a[2] ? { medicoes: a[2] } : {}) });
  const station = (nome, itens, extra) => Object.assign({ id: slug(nome), nome, itens: (itens || []).map(item), semTubos: false, tipo: 'tubos' }, extra || {});
  /* Textos pré-programados personalizados por campo, quando nada a mencionar no turno. */
  const SEM_NO_TURNO = {
    impactos: 'Sem impactos à produção, qualidade ou liberação dos tubos neste turno.',
    ocorrencias: 'Sem ocorrências relevantes a registrar neste turno.',
    paradas: 'Sem paradas de planta/posto neste turno.',
    seguranca: 'Sem acidentes, quase acidentes ou riscos de segurança a registrar neste turno.'
  };
  /* Rótulos curtos dos botões (o texto inserido é o personalizado acima). */
  const BOTOES_SEM_NO_TURNO = {
    impactos: 'Sem impactos',
    ocorrencias: 'Sem ocorrências',
    paradas: 'Sem paradas',
    seguranca: 'Sem ocorrências de segurança'
  };
  /* Frases genéricas da versão anterior: reconhecidas p/ não duplicar / atualizar. */
  const SEM_NO_TURNO_ANTIGO = {
    impactos: 'Sem impactos no turno.',
    ocorrencias: 'Sem ocorrências no turno.',
    paradas: 'Sem paradas no turno.',
    seguranca: 'Sem ocorrências de segurança no turno.'
  };
  const DESCRICOES_CAMPOS = {
    impactos: 'O que afetou a produção, a qualidade ou a liberação dos tubos neste turno.',
    ocorrencias: 'Fatos relevantes do turno que não são paradas nem segurança.',
    paradas: 'Paradas da planta/posto: motivo e tempo parado.',
    seguranca: 'Acidentes, quase acidentes, riscos e ações de segurança do turno.'
  };
  function aplicarSemNoTurno(atual, campo) {
    const frase = SEM_NO_TURNO[campo]; if (!frase) return null;
    const txtAtual = String(atual || '').trim();
    if (!txtAtual) return { texto: frase, acao: 'preencher' };
    if (txtAtual.toLowerCase() === SEM_NO_TURNO_ANTIGO[campo].toLowerCase())
      return { texto: frase, acao: 'preencher' };
    if (txtAtual.toLowerCase().includes(frase.toLowerCase()) ||
        txtAtual.toLowerCase().includes(SEM_NO_TURNO_ANTIGO[campo].toLowerCase()))
      return { texto: txtAtual, acao: 'ja-tem' };
    return { texto: txtAtual + '\n' + frase, acao: 'acrescentar' };
  }
  function slug(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'; }
  /* v41: nomes atuais, espessuras com 12 pontos e ponto de orvalho. */
  const chaveNomeItem = nome => String(nome || '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase();
  const NOMES_ITEM_ATUAIS = {
    'espessura do adesivo hibrido': 'Espessura do Adesivo',
    'espessura total do revestimento': 'Espessura do Revestimento Total'
  };
  const ITENS_ESPESSURA_12 = new Set([
    'espessura do adesivo', 'espessura do primer',
    'espessura do revestimento total', 'espessura total do revestimento']);
  const nomeItemAtual = nome => NOMES_ITEM_ATUAIS[chaveNomeItem(nome)] || String(nome || '').trim();
  const ehEspessura12 = nome => ITENS_ESPESSURA_12.has(chaveNomeItem(nome));
  const qtdMedicoesItem = it => {
    const q = +(it && (it.qtdMedicoes || (typeof it.medicoes === 'number' ? it.medicoes : 0))) || 0;
    return q > 0 ? Math.min(60, Math.round(q)) : (ehEspessura12(it && it.nome) ? 12 : 0);
  };
  function parseNumero(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    let t = String(v == null ? '' : v).trim().replace(/\s+/g, '');
    if (!t) return null;
    if (t.includes(',') && t.includes('.')) t = t.replace(/\./g, '').replace(',', '.');
    else t = t.replace(',', '.');
    const n = Number(t);
    return isFinite(n) ? n : null;
  }
  function fmtNumero(n, casas) {
    if (!isFinite(n)) return '';
    let t = Number(n).toFixed(casas == null ? 2 : casas);
    if (t.includes('.')) t = t.replace(/0+$/, '').replace(/\.$/, '');
    return t.replace('.', ',');
  }
  function resumoMedicoes(c) {
    const valores = ((c && c.medicoes) || []).map(parseNumero).filter(v => v !== null);
    if (!valores.length) return null;
    const menor = Math.min(...valores), maior = Math.max(...valores);
    const media = valores.reduce((a, b) => a + b, 0) / valores.length;
    const total = qtdMedicoesItem(c) || valores.length;
    const unidade = String((c && c.unidade) || '').trim();
    const sufixo = unidade ? ' ' + unidade : '';
    return { quantidade: valores.length, total, menor, maior, media,
      menorFmt: fmtNumero(menor), maiorFmt: fmtNumero(maior), mediaFmt: fmtNumero(media),
      texto: 'menor ' + fmtNumero(menor) + sufixo + ' · maior ' + fmtNumero(maior) +
        sufixo + ' · média ' + fmtNumero(media) + sufixo +
        ' (' + valores.length + '/' + total + ' medições)' };
  }
  /* Magnus (Alduchov & Eskridge): a=17,625 e b=243,04 °C. */
  function pontoOrvalhoC(temperaturaAmbiente, ura) {
    const t = parseNumero(temperaturaAmbiente), rh = parseNumero(ura);
    if (t === null || rh === null || rh <= 0 || rh > 100 || t < -40 || t > 50) return null;
    const a = 17.625, b = 243.04;
    const alfa = Math.log(rh / 100) + (a * t) / (b + t);
    const orvalho = (b * alfa) / (a - alfa);
    return isFinite(orvalho) ? Math.round(orvalho * 10) / 10 : null;
  }
  const ehPontoOrvalho = nome => chaveNomeItem(nome) === 'ponto de orvalho';
  /* v42: Delta T (temperatura do tubo/superfície − ponto de orvalho, mínimo
     3 °C) e validação de faixa em TODAS as inspeções de TODOS os postos:
     mínimo/máximo cadastrados por item/posto; fora da faixa acende alerta e
     sugere Não conforme, sem decidir nem travar — quem decide é o verificador. */
  const ehDeltaT = nome => ['delta t', 'delta-t', 'deltat'].includes(chaveNomeItem(nome));
  const DELTA_T_MINIMO = 3;
  function deltaTC(temperaturaTubo, pontoOrvalho) {
    const t = parseNumero(temperaturaTubo), o = parseNumero(pontoOrvalho);
    if (t === null || o === null) return null;
    return Math.round((t - o) * 10) / 10;
  }
  /* Temperatura do tubo: superfície primeiro; depois tubo/secagem/resfriamento.
     Nunca ambiente, primer, adesivo ou PE/PP. */
  function itemTemperaturaTubo(lista) {
    const itens = Array.isArray(lista) ? lista : [];
    const preferencias = [
      n => n === 'temperatura da superficie' || n === 'temperatura da superficie do tubo',
      n => n === 'temperatura do tubo',
      n => n.includes('temperatura') && n.includes('tubo') && !n.includes('ambiente'),
      n => n === 'temperatura apos resfriamento'];
    for (const pred of preferencias) {
      const achado = itens.find(c => pred(chaveNomeItem(c && c.nome)));
      if (achado) return achado;
    }
    return null;
  }
  const temDeltaTAplicavel = lista => (Array.isArray(lista) ? lista : [])
    .some(c => ehPontoOrvalho(c && c.nome)) && !!itemTemperaturaTubo(lista);
  /* Faixa do item: faixaMin/faixaMax cadastrados (texto ou número, vírgula ok).
     Delta T nasce com mínimo 3 °C quando nada foi cadastrado. */
  function faixaItem(it) {
    if (!it) return { min: null, max: null };
    let min = parseNumero(it.faixaMin), max = parseNumero(it.faixaMax);
    if (min === null && ehDeltaT(it.nome)) min = DELTA_T_MINIMO;
    return { min, max };
  }
  const temFaixa = it => { const f = faixaItem(it); return f.min !== null || f.max !== null; };
  function textoFaixa(it) {
    const f = faixaItem(it);
    if (f.min === null && f.max === null) return '';
    const unidade = String((it && it.unidade) || '').trim();
    const sufixo = unidade ? ' ' + unidade : '';
    if (f.min !== null && f.max !== null)
      return 'faixa: ' + fmtNumero(f.min) + ' a ' + fmtNumero(f.max) + sufixo;
    if (f.min !== null) return 'faixa: mínimo ' + fmtNumero(f.min) + sufixo;
    return 'faixa: máximo ' + fmtNumero(f.max) + sufixo;
  }
  /* Valida o valor (ou cada uma das medições) contra a faixa. Item Não
     aplicável ou sem valor não alerta. Nas 12 medições, qualquer ponto fora
     alerta, mostrando menor/maior/média p/ o verificador decidir. */
  function validarFaixa(c) {
    if (!c || ehNaoAplicavel(c)) return null;
    const f = faixaItem(c);
    if (f.min === null && f.max === null) return null;
    if (f.min !== null && f.max !== null && f.min > f.max)
      return { temFaixa: true, min: f.min, max: f.max, invalida: true, fora: false,
        dentro: false, textoFaixa: textoFaixa(c),
        alerta: '⚠ Faixa cadastrada inválida (mínimo maior que o máximo) — confira em Cadastros.' };
    const medicoes = ((c.medicoes) || []).map(parseNumero).filter(v => v !== null);
    const valores = medicoes.length ? medicoes
      : (parseNumero(c.valor) !== null ? [parseNumero(c.valor)] : []);
    if (!valores.length) return { temFaixa: true, min: f.min, max: f.max,
      fora: false, dentro: false, semValor: true, textoFaixa: textoFaixa(c), alerta: '' };
    const foraValores = valores.filter(v =>
      (f.min !== null && v < f.min) || (f.max !== null && v > f.max));
    const fora = foraValores.length > 0;
    const unidade = String(c.unidade || '').trim();
    const sufixo = unidade ? ' ' + unidade : '';
    let detalhe = '';
    if (medicoes.length) {
      const resumo = resumoMedicoes(c);
      detalhe = (resumo ? resumo.texto + ' · ' : '') +
        foraValores.length + ' de ' + valores.length + ' medição(ões) fora';
    } else {
      detalhe = 'valor ' + fmtNumero(valores[0]) + sufixo;
    }
    const alerta = fora
      ? '⚠ Fora da faixa (' + textoFaixa(c).replace(/^faixa: /, '') + '): ' + detalhe +
        ' — sugere Não conforme; quem decide é o verificador.'
      : '';
    return { temFaixa: true, min: f.min, max: f.max, fora, dentro: !fora,
      valores, foraValores, quantidadeFora: foraValores.length,
      textoFaixa: textoFaixa(c), detalhe, alerta };
  }
  const alertaFaixaTexto = c => { const v = validarFaixa(c); return v && v.fora ? v.alerta : ''; };
  /* Campos de faixa p/ espalhar em item/checklist sem perder o cadastro. */
  function faixaFields(it) {
    if (!it) return {};
    const out = {};
    if (parseNumero(it.faixaMin) !== null) out.faixaMin = String(it.faixaMin).trim();
    else if (ehDeltaT(it.nome)) out.faixaMin = String(DELTA_T_MINIMO);
    if (parseNumero(it.faixaMax) !== null) out.faixaMax = String(it.faixaMax).trim();
    return out;
  }
  /* Garante o item Delta T num checklist de posto onde ele se aplica. */
  function garantirDeltaT(itens) {
    const lista = Array.isArray(itens) ? itens : [];
    if (!temDeltaTAplicavel(lista) || lista.some(it => ehDeltaT(it && it.nome)))
      return { itens: lista, adicionado: false };
    const tempTubo = itemTemperaturaTubo(lista);
    const out = lista.slice();
    out.splice(out.indexOf(tempTubo) + 1, 0,
      { nome: 'Delta T', unidade: '°C', faixaMin: String(DELTA_T_MINIMO) });
    return { itens: out, adicionado: true };
  }

  function aplicarCalculosChecklist(lista) {
    const out = (Array.isArray(lista) ? lista : []).map(c0 => {
      const c = Object.assign({}, c0 || {});
      c.nome = nomeItemAtual(c.nome);
      const qtd = qtdMedicoesItem(c);
      if (qtd) {
        c.medicoes = (Array.isArray(c.medicoes) ? c.medicoes : [])
          .slice(0, qtd).map(v => v == null ? '' : String(v));
        while (c.medicoes.length < qtd) c.medicoes.push('');
        const resumo = resumoMedicoes(c);
        c.qtdMedicoes = qtd;
        c.valor = resumo ? resumo.texto : '';
        c.calculado = !!resumo;
      }
      return c;
    });
    const temp = out.find(c => chaveNomeItem(c.nome) === 'temperatura ambiente');
    const ura = out.find(c => ['determinacao da ura', 'ura', 'umidade relativa do ar']
      .includes(chaveNomeItem(c.nome)));
    out.filter(c => ehPontoOrvalho(c.nome)).forEach(c => {
      const calculado = temp && ura ? pontoOrvalhoC(temp.valor, ura.valor) : null;
      if (calculado !== null) {
        c.valor = fmtNumero(calculado, 1); c.unidade = c.unidade || '°C'; c.calculado = true;
      } else if (c.calculado) { c.valor = ''; c.calculado = false; }
    });
    /* v42 Delta T: onde há ponto de orvalho + temperatura do tubo/superfície.
       Se o item não existir (report antigo/posto manual), entra calculado;
       a situação continua marcada pelo verificador e < 3 °C alerta. */
    const orvalhoItem = out.find(c => ehPontoOrvalho(c.nome));
    const tempTubo = itemTemperaturaTubo(out);
    if (orvalhoItem && tempTubo) {
      let delta = out.find(c => ehDeltaT(c.nome));
      if (!delta) {
        delta = { nome: 'Delta T', unidade: '°C', status: '', valor: '',
          faixaMin: String(DELTA_T_MINIMO), calculado: true, deltaT: true };
        out.splice(out.indexOf(tempTubo) + 1, 0, delta);
      }
      const calculado = deltaTC(tempTubo.valor, orvalhoItem.valor);
      delta.unidade = delta.unidade || '°C';
      if (parseNumero(delta.faixaMin) === null) delta.faixaMin = String(DELTA_T_MINIMO);
      if (calculado !== null) {
        delta.valor = fmtNumero(calculado, 1); delta.calculado = true; delta.deltaT = true;
      } else if (delta.calculado) { delta.valor = ''; delta.calculado = false; }
    } else {
      out.filter(c => ehDeltaT(c.nome) && c.calculado)
        .forEach(c => { c.valor = ''; c.calculado = false; });
    }
    return out;
  }
  function valorExibicao(c) {
    if (!c) return '';
    const resumo = resumoMedicoes(c);
    return resumo ? resumo.texto : String(c.valor || '').trim();
  }
  function linhasMedicoesCalculadas(r) {
    const linhas = [];
    const coletar = (origem, lista) => aplicarCalculosChecklist(lista || []).forEach(c => {
      if (ehNaoAplicavel(c)) return;
      const validacao = validarFaixa(c);
      if (resumoMedicoes(c) || ((ehPontoOrvalho(c.nome) || ehDeltaT(c.nome)) &&
          String(c.valor || '').trim()) || (validacao && validacao.fora))
        linhas.push({ origem, nome: c.nome, valor: valorExibicao(c),
          unidade: c.unidade || '', status: c.status || '',
          statusLabel: c.status ? labelStatus(c.status) : '',
          faixa: textoFaixa(c), foraFaixa: !!(validacao && validacao.fora),
          alertaFaixa: validacao && validacao.fora ? validacao.alerta : '' });
    });
    if (ehParametros(r)) coletar('Parâmetros do posto', parametrosDe(r));
    else (r && r.tubos || []).forEach(t => coletar('Tubo ' + String(t.numero || ''), t.checklist));
    return linhas;
  }
  /* Presets antigos (v25-) só p/ migração: Recebimento e COFI não nascem
     com posto/inspeções — cada equipe cadastra do seu jeito. */
  const COFI_ITEMS_PRESET = [['Corpo do tubo / danos',''],['Cutback','mm'],['Bisel',''],['Marcações internas',''],['Marcações externas',''],['Etiquetas',''],['Tampões',''],['Sujeira / limpeza','']];
  const RECEB_ITEMS_PRESET = [['Certificado / documentos',''],['Identificação e lote',''],['Quantidade conferida',''],['Integridade da embalagem',''],['Validade (quando aplicável)',''],['Inspeção visual','']];
  const ENSAIOS_LINHA_PRESET = [['Aderência a Temperatura Ambiente',''],['Aderência a Temperatura Elevada',''],['Impacto',''],['V-Cut',''],['X-Cut','']];
  const ENSAIOS_REV06 = ['Aderência','Aderência Metro a Metro','Aderência Pulloff','Impacto','V-Cut','X-Cut'];
  const ROTULOS_PLANTA = { recebimento: 'Local de recebimento', cofi: 'Pátio / Berço / PQL' };
  /* Rótulo do nível "planta" por área/report: COFI trabalha em pátio/berço/PQL,
     Recebimento em local cadastrado pela equipe, demais em planta. */
  function rotuloPlanta(x) {
    if (x && typeof x === 'object' && x.plantaLabel) return x.plantaLabel;
    const id = typeof x === 'string' ? x : (x && (x.areaId || x.id)) || '';
    const nome = typeof x === 'string' ? x : (x && (x.area || x.nome)) || '';
    if (id === 'cofi' || /^cofi$/i.test(String(nome).trim())) return ROTULOS_PLANTA.cofi;
    if (id === 'recebimento' || /^recebimento$/i.test(String(nome).trim())) return ROTULOS_PLANTA.recebimento;
    if (x && typeof x === 'object' && x.rotuloPlanta) return x.rotuloPlanta;
    return 'Planta';
  }
  const itensIguais = (itens, preset) => Array.isArray(itens) && itens.length === preset.length &&
    itens.every((it, i) => it && it.nome === preset[i][0] && (it.unidade || '') === preset[i][1]);
  const postoPreset = (st, nomes, preset, tipo) => !!st && nomes.includes(st.nome) &&
    (st.tipo || 'tubos') === tipo && itensIguais(st.itens, preset);
  /* Migração dos dados já salvos: tira postos/inspeções pré-cadastrados de
     Recebimento/COFI somente se estiverem intactos (não editados).
     Cadastros manuais, postos editados e reports são preservados. */
  /* Tipo do posto: 'tubos' (padrão), 'parametros' (medições do turno, sem tubo,
     ex.: Extrusora) ou 'recebimento'. semTubos antigo e a Extrusora do Rev. 06
     migram p/ parâmetros; tipo salvo manualmente é respeitado. */
  const TIPOS_POSTO = [
    { id: 'tubos', nome: 'Tubos' },
    { id: 'parametros', nome: 'Parâmetros' },
    { id: 'recebimento', nome: 'Recebimento' }
  ];
  function tipoPosto(x) {
    if (!x) return 'tubos';
    if (x.tipo === 'parametros' || x.tipo === 'recebimento' || x.tipo === 'tubos') return x.tipo;
    if (x.semTubos) return 'parametros';
    return 'tubos';
  }
  const ehParametros = x => tipoPosto(x) === 'parametros';
  const parametrosDe = r => (r && r.parametros) || [];
  const paramPreenchido = c => !!(txt(c && c.status) || txt(c && c.valor) || resumoMedicoes(c));
  /* Item Não aplicável não entra em relatório/PDF/e-mail/WhatsApp. */
  const ehNaoAplicavel = c => !!c && c.status === 'nao_aplicavel';
  const parametrosVisiveis = r => parametrosDe(r).filter(c => paramPreenchido(c) && !ehNaoAplicavel(c));
  function migrarEstrutura(estrutura) {
    (estrutura || []).forEach(ar => {
      if (!ar) return;
      ar.plantas = ar.plantas || [];
      /* v41: OCTG é Fábrica 06, SCON 1 e SCON 2. Solda de Conectores só
         sai se for o preset intacto (sem postos); cadastro manual fica.
         Uma vez só, p/ poder recadastrar depois se um dia precisar. */
      if (ar.id === 'octg' && !ar.octgV41) {
        ar.plantas.forEach(pl => {
          if (pl && pl.id === 'fabrica-6' && pl.nome === 'Fábrica 6') pl.nome = 'Fábrica 06';
        });
        ar.plantas = ar.plantas.filter(pl => !(pl && pl.id === 'solda-conectores' &&
          pl.nome === 'Solda de Conectores' && !(pl.postos || []).length));
        ar.octgV41 = true;
      }
      /* v41: Adesivo (sem Híbrido) em qualquer checklist; no Dimensional
         do Rev. 06 as três espessuras ganham 12 medições. */
      ar.plantas.forEach(pl => (pl.postos || []).forEach(st => {
        (st.itens || []).forEach(it => {
          if (!it) return;
          it.nome = nomeItemAtual(it.nome);
          if (ar.id === 'revestimento' && (pl.id === 'rev-06' || /rev\.?\s*06/i.test(pl.nome || '')) &&
              st.nome === 'Dimensional' && ehEspessura12(it.nome)) it.medicoes = 12;
        });
      }));
      /* v42: Delta T entra onde já há ponto de orvalho + temperatura do
         tubo/superfície (uma vez por posto; faixas cadastradas ficam). */
      ar.plantas.forEach(pl => (pl.postos || []).forEach(st => {
        if (!st || st.deltaTV42) return;
        st.itens = garantirDeltaT(st.itens || []).itens;
        st.deltaTV42 = true;
      }));
      ar.plantas.forEach(pl => (pl.postos || []).forEach(st => {
        if (st.semTubos || (ar.id === 'revestimento' && pl.id === 'rev-06' &&
            st.nome === 'Extrusora' && !st.tipoEditado)) st.tipo = 'parametros';
        else st.tipo = tipoPosto(st);
        st.semTubos = st.tipo === 'parametros';
      }));
      /* v30: Verniz logo abaixo de End Seal Tape na Saída do Rev. 06 e na
         Inspeção do Sakarya (mesmo checklist). Uma vez só por planta
         (vernizV30): não duplica cadastro manual e excluir depois não volta. */
      if (ar.id === 'revestimento') ar.plantas.forEach(pl => {
        if (!pl || pl.vernizV30) return;
        const alvo = (pl.id === 'rev-06' || /rev\.?\s*06/i.test(pl.nome || ''))
          ? ['Saída de Fábrica']
          : (pl.id === 'sakarya' || /sakarya/i.test(pl.nome || '')) ? ['Inspeção'] : null;
        if (!alvo) return;
        (pl.postos || []).filter(st => st && alvo.includes(st.nome)).forEach(st => {
          st.itens = st.itens || [];
          const idxVerniz = st.itens.findIndex(it => chaveTexto(it && it.nome) === 'verniz');
          const verniz = idxVerniz >= 0 ? st.itens.splice(idxVerniz, 1)[0] : { nome: 'Verniz', unidade: '' };
          const idxEst = st.itens.findIndex(it => chaveTexto(it && it.nome) === 'end seal tape');
          st.itens.splice(idxEst >= 0 ? idxEst + 1 : st.itens.length, 0, verniz);
        });
        pl.vernizV30 = true;
      });
      /* v29: Rev. 06 sem 'Ensaios de Linha' preset — entram os ensaios como
         postos próprios de checklist vazio. Uma vez só (ensaiosV29): posto
         editado/manual fica, e excluir um ensaio depois não o traz de volta. */
      if (ar.id === 'revestimento') ar.plantas.forEach(pl => {
        if (!pl || pl.ensaiosV29) return;
        if (!(pl.id === 'rev-06' || /rev\.?\s*06/i.test(pl.nome || ''))) return;
        pl.postos = pl.postos || [];
        const idx = pl.postos.findIndex(st => postoPreset(st, ['Ensaios de Linha'], ENSAIOS_LINHA_PRESET, 'tubos') && !st.tipoEditado);
        let pos = idx >= 0 ? idx : pl.postos.findIndex(st => st && st.nome === 'Extrusora');
        if (idx >= 0) pl.postos.splice(idx, 1);
        if (pos < 0) pos = pl.postos.length;
        const existentes = new Set(pl.postos.map(st => chaveTexto(st && st.nome)));
        const novos = ENSAIOS_REV06.filter(nome => !existentes.has(chaveTexto(nome)))
          .map(nome => station(nome, []));
        pl.postos.splice(pos, 0, ...novos);
        pl.ensaiosV29 = true;
      });
      if (ar.id !== 'recebimento' && ar.id !== 'cofi') return;
      ar.rotuloPlanta = ROTULOS_PLANTA[ar.id]; ar.plantaManual = true;
      ar.plantas = ar.plantas.filter(pl => {
        if (!pl) return false;
        pl.postos = pl.postos || [];
        if (ar.id === 'recebimento' && (pl.id === 'recebimento-mp' ||
            pl.nome === 'Recebimento de Matérias-Primas e Insumos'))
          pl.postos = pl.postos.filter(st => !postoPreset(st, ['Recebimento'], RECEB_ITEMS_PRESET, 'recebimento'));
        if (ar.id === 'cofi' && (pl.id === 'cofi' || pl.nome === 'COFI — Conferência Final'))
          pl.postos = pl.postos.filter(st => !postoPreset(st,
            ['Conferência Final', 'Inspeção de Recebimento de Tubos'], COFI_ITEMS_PRESET, 'tubos'));
        /* planta/local preset que ficou vazia sai; com cadastro manual, fica */
        const presetVazia = !pl.postos.length &&
          ((ar.id === 'recebimento' && (pl.id === 'recebimento-mp' || pl.nome === 'Recebimento de Matérias-Primas e Insumos')) ||
           (ar.id === 'cofi' && (pl.id === 'cofi' || pl.nome === 'COFI — Conferência Final')));
        return !presetVazia;
      });
    });
    return estrutura;
  }
  function seedStructure() {
    return [
      { id: 'recebimento', nome: 'Recebimento', supervisor: 'Luiz Miranda',
        rotuloPlanta: ROTULOS_PLANTA.recebimento, plantaManual: true, plantas: [] },
      { id: 'formacao', nome: 'Formação', supervisor: 'Pedro Vaquelli', plantas: [
        { id: 'fabrica-4', nome: 'Fábrica 4', postos: [] },
        { id: 'fabrica-1', nome: 'Fábrica 1', postos: [] },
        { id: 'mut', nome: 'MUT', postos: [] } ] },
      { id: 'octg', nome: 'OCTG', supervisor: 'Leonardo Vieira', octgV41: true, plantas: [
        { id: 'fabrica-6', nome: 'Fábrica 06', postos: [] },
        { id: 'scon-1', nome: 'SCON 1', postos: [] },
        { id: 'scon-2', nome: 'SCON 2', postos: [] } ] },
      { id: 'revestimento', nome: 'Revestimento', supervisor: 'Carlos H. Monteiro', plantas: [
        { id: 'rev-06', nome: 'Revestimento Externo (Rev. 06)', ensaiosV29: true, vernizV30: true, postos: Object.keys(REV06).map(p => station(p, REV06[p], p === 'Extrusora' ? { semTubos: true, tipo: 'parametros' } : {})) },
        { id: 'pps', nome: 'Revestimento Térmico (PPS)', postos: [] },
        { id: 'rev-10', nome: 'Revestimento Interno (Rev. 10)', postos: [] },
        { id: 'cwc', nome: 'Revestimento Concreto (CWC)', postos: [] },
        { id: 'sakarya', nome: 'Retrabalho Sakarya', vernizV30: true, postos: [station('Inspeção', REV06['Saída de Fábrica'])] } ] },
      { id: 'cofi', nome: 'COFI', supervisor: 'Raul Wolf',
        rotuloPlanta: ROTULOS_PLANTA.cofi, plantaManual: true, plantas: [] }
    ];
  }
  const SITUACOES = ['Liberado', 'Pendente', 'Reprovado', 'Sucateado', 'Não acompanhado', 'Corte de Compressão', 'Tubo retrabalhado'];
  /* v50: opção Outro na tela; o texto livre é a situação gravada/exibida. */
  const SITUACOES_OPCOES = SITUACOES.concat(['Outro']);
  const ehSituacaoPersonalizada = situacao => !!String(situacao || '').trim() &&
    !SITUACOES.includes(String(situacao).trim()) && String(situacao).trim() !== 'Outro';
  function resolverSituacaoTubo(selecionada, textoLivre) {
    const sel = String(selecionada || '').trim(), livre = String(textoLivre || '').trim().replace(/\s+/g, ' ');
    if (sel !== 'Outro') return { ok: !!sel, situacao: sel, personalizada: ehSituacaoPersonalizada(sel),
      erro: sel ? '' : 'Selecione a situação do tubo.' };
    if (!livre) return { ok: false, situacao: 'Outro', personalizada: true,
      erro: 'Escreva a outra situação do tubo.' };
    const padrao = SITUACOES.find(x => x.toLocaleLowerCase('pt-BR') === livre.toLocaleLowerCase('pt-BR'));
    return { ok: true, situacao: padrao || livre, personalizada: !padrao, erro: '' };
  }
  function registrarSituacaoPersonalizada(lista, situacao) {
    const out = [], vistos = new Set();
    (Array.isArray(lista) ? lista : []).concat([situacao]).forEach(x => {
      const v = String(x || '').trim().replace(/\s+/g, ' '), k = v.toLocaleLowerCase('pt-BR');
      if (ehSituacaoPersonalizada(v) && !vistos.has(k)) { vistos.add(k); out.push(v); }
    });
    return out.sort((a,b)=>a.localeCompare(b,'pt-BR'));
  }
  function situacoesPersonalizadasSugestoes(lista, reports) {
    let out = registrarSituacaoPersonalizada(lista, '');
    expandirPostos(reports || []).forEach(r => (r.tubos || []).forEach(t => {
      out = registrarSituacaoPersonalizada(out, t.situacao);
    }));
    return out;
  }
  const MP_REV06 = ['Polipropileno/Polietileno', 'Adesivo em Pó', 'Adesivo', 'FBE (Primer)', 'Rough Coat'];
  /* Seções do report: minimizáveis; as não essenciais podem ser ocultadas por área/planta/posto. */
  const SECOES = [
    { id: 'onde', nome: 'Onde você está?', essencial: true },
    { id: 'turnoProjeto', nome: 'Turno e projeto' },
    { id: 'materiaPrima', nome: 'Matéria-prima' },
    { id: 'inspetores', nome: 'Inspetores do posto' },
    { id: 'instrumentos', nome: 'Instrumentos do posto' },
    { id: 'tubos', nome: 'Tubos / parâmetros / recebimentos' },
    { id: 'resumo', nome: 'Resumo e descrição' },
    { id: 'uim', nome: 'Registro no UIM' },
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

  /* Estado de preenchimento de cada seção do Montar report.
     ctx: {area, planta, posto, tipo} com os nomes selecionados (para a seção "onde").
     Não trava rascunho: só indica o que falta para concluir a seção. */
  const txt = v => String(v == null ? '' : v).trim();
  const trunc = (v, n) => { const t = txt(v).replace(/\s+/g, ' '); return t.length > (n || 90) ? t.slice(0, (n || 90) - 1) + '…' : t; };
  const plural = (n, um, muitos) => n + ' ' + (n === 1 ? um : muitos);

  /* v49: matéria-prima com data+hora de início e troca de lote (rastreabilidade).
     historicoLotes = linha do tempo [{lote, fabricante, dataHora, hora}];
     dataHora = 'AAAA-MM-DDTHH:MM' (input datetime-local); hora fica como
     compatibilidade (dados v48 só com hora continuam legíveis: 'às HH:MM').
     O lote atual continua em m.lote; início em m.dataHoraInicio/m.horaInicio. */
  const horaValida = h => /^([01]\d|2[0-3]):[0-5]\d$/.test(txt(h));
  function dataHoraValida(v) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):[0-5]\d$/.exec(txt(v));
    if (!m) return false;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
  }
  const fmtDataHora = v => dataHoraValida(v)
    ? v.slice(8, 10) + '/' + v.slice(5, 7) + '/' + v.slice(0, 4) + ' ' + v.slice(11, 16) : '';
  const quandoLote = x => x.dataHora
    ? ' em ' + fmtDataHora(x.dataHora).replace(' ', ' às ')
    : (x.hora ? ' às ' + x.hora : '');
  function entradaLote(x) {
    x = x || {};
    const dataHora = dataHoraValida(x.dataHora) ? txt(x.dataHora).slice(0, 16) : '';
    return { lote: txt(x.lote), fabricante: txt(x.fabricante), dataHora,
      hora: dataHora ? dataHora.slice(11, 16) : (horaValida(x.hora) ? txt(x.hora) : '') };
  }
  function normalizarMateriaPrima(m) {
    m = Object.assign({}, m || {});
    let hist = Array.isArray(m.historicoLotes) ? m.historicoLotes.map(entradaLote)
      .filter(x => x.lote || x.dataHora || x.hora) : [];
    if (!hist.length && (txt(m.lote) || dataHoraValida(m.dataHoraInicio) || horaValida(m.horaInicio)))
      hist = [entradaLote({ lote: m.lote, fabricante: m.fabricante,
        dataHora: m.dataHoraInicio, hora: m.horaInicio })];
    if (hist.length) {
      if (!txt(m.lote)) m.lote = hist[hist.length - 1].lote;
      if (!txt(m.fabricante)) m.fabricante = hist[hist.length - 1].fabricante;
      if (!dataHoraValida(m.dataHoraInicio) && hist[0].dataHora) m.dataHoraInicio = hist[0].dataHora;
      if (!horaValida(m.horaInicio) && hist[0].hora) m.horaInicio = hist[0].hora;
    }
    m.dataHoraInicio = dataHoraValida(m.dataHoraInicio) ? txt(m.dataHoraInicio).slice(0, 16) : '';
    m.horaInicio = m.dataHoraInicio ? m.dataHoraInicio.slice(11, 16)
      : (horaValida(m.horaInicio) ? txt(m.horaInicio) : '');
    m.historicoLotes = hist;
    m.trocasLote = Math.max(0, hist.length - 1);
    return m;
  }
  function linhaTempoMateriaPrima(m) {
    const n = normalizarMateriaPrima(m), hist = n.historicoLotes;
    if (!hist.length) return txt(n.lote) ? 'lote ' + txt(n.lote) : '';
    return hist.map((x, i) => (i === 0
      ? 'iniciou' + quandoLote(x) + ' com lote ' + (x.lote || '—')
      : 'trocou' + quandoLote(x) + ' para lote ' + (x.lote || '—')) +
      (x.fabricante ? ' (' + x.fabricante + ')' : '')).join(' → ');
  }
  function trocarLoteMateriaPrima(m, troca) {
    const n = normalizarMateriaPrima(m), t = troca || {};
    const loteNovo = txt(t.loteNovo || t.lote);
    const dataHora = txt(t.dataHora), hora = txt(t.hora);
    if (!loteNovo) return { ok: false, erro: 'Informe o novo lote.' };
    if (dataHora ? !dataHoraValida(dataHora) : !horaValida(hora))
      return { ok: false, erro: 'Informe a data e hora da troca.' };
    if (loteNovo === txt(n.lote)) return { ok: false, erro: 'O novo lote é igual ao lote atual.' };
    const fabricanteNovo = txt(t.fabricanteNovo || t.fabricante) || txt(n.fabricante);
    n.historicoLotes = n.historicoLotes.concat([entradaLote(
      { lote: loteNovo, fabricante: fabricanteNovo, dataHora, hora })]);
    n.lote = loteNovo; n.fabricante = fabricanteNovo;
    n.trocasLote = n.historicoLotes.length - 1;
    return { ok: true, materia: n };
  }
  /* Registro no UIM do report: situação, observação e descrição p/ UIM.
     Sem número/código (decisão do Gustavo); dados antigos com número são
     normalizados sem exibir esse número, preservando observação/descrição. */
  const REGISTRO_UIM_OPCOES = [
    { id: 'registrado', nome: 'Registrado' },
    { id: 'nao_registrado', nome: 'Não registrado' },
    { id: 'nao_aplicavel', nome: 'Não aplicável' }
  ];
  const chaveUIM = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .trim().toLowerCase().replace(/[\s-]+/g, '_');
  function normalizarRegistroUIM(r) {
    r = r || {};
    const bruto = r.registroUIM;
    const o = bruto && typeof bruto === 'object' ? bruto : {};
    let status = chaveUIM(o.status || o.situacao || (typeof bruto === 'string' ? bruto : '') ||
      r.registroUIMStatus || r.uimStatus || '');
    if (['registrado','realizado','lancado','sim'].includes(status)) status = 'registrado';
    else if (['nao_registrado','nao_realizado','nao_lancado','pendente','nao'].includes(status)) status = 'nao_registrado';
    else if (['nao_aplicavel','na','n_a'].includes(status)) status = 'nao_aplicavel';
    else status = '';
    return {
      status,
      observacao: txt(o.observacao || o.obs || r.uimObservacao),
      descricao: txt(o.descricao || o.descricaoUIM || r.descricaoUIM)
    };
  }
  function registroUIMInfo(r, ncs) {
    const reg = normalizarRegistroUIM(r);
    const obs = reg.observacao ? ' Observação: ' + reg.observacao.replace(/[.\s]+$/, '') + '.' : '';
    let info;
    if (reg.status === 'registrado') info = {
      texto: 'Registrado', tom: 'verde', categoria: 'Registrado',
      detalhe: 'Registro no UIM: realizado.' + obs };
    else if (reg.status === 'nao_registrado') info = {
      texto: 'Não registrado', tom: 'marrom', categoria: 'Não registrado',
      detalhe: 'Registro no UIM: não registrado neste report.' + obs };
    else if (reg.status === 'nao_aplicavel') info = {
      texto: 'Não aplicável', tom: 'cinza', categoria: 'Não aplicável',
      detalhe: 'Registro no UIM: não aplicável a este report.' + obs };
    else info = {
      texto: 'Não informado', tom: 'marrom', categoria: 'Não informado',
      detalhe: 'Registro no UIM: não informado neste report.' + obs };
    return Object.assign({}, reg, info);
  }
  function sectionState(r, id, ctx) {
    r = r || {}; ctx = ctx || {};
    const faltando = []; let resumo = '';
    if (id === 'onde') {
      const nomeCtx = (k, alt) => txt(Object.prototype.hasOwnProperty.call(ctx, k) ? ctx[k] : alt);
      const areaN = nomeCtx('area', r.area), plantaN = nomeCtx('planta', r.planta), postoN = nomeCtx('posto', r.posto);
      if (!areaN) faltando.push('selecionar a área');
      if (!plantaN) faltando.push('selecionar ou cadastrar: ' + (ctx.rotuloPlanta || rotuloPlanta(r)));
      if (!postoN) faltando.push('selecionar ou cadastrar o posto');
      resumo = [areaN, plantaN, postoN].filter(Boolean).join(' → ');
    } else if (id === 'turnoProjeto') {
      if (!txt(r.verificador)) faltando.push('informar o verificador');
      if (!txt(r.data)) faltando.push('informar a data');
      if (!txt(r.turnoInicio)) faltando.push('informar o início do turno');
      if (!txt(r.turnoFim)) faltando.push('informar o fim do turno');
      resumo = [r.data, turnoLabel(r), txt(r.projeto), txt(r.cliente), txt(r.dimensoes)].filter(Boolean).join(' · ');
    } else if (id === 'materiaPrima') {
      const mp = r.materiasPrimas || [];
      if (!mp.length) faltando.push('adicionar ao menos uma matéria-prima (ou oculte a seção se a área não usa)');
      mp.forEach((m, i) => { if (!txt(m.tipo)) faltando.push('matéria-prima ' + (i + 1) + ': informar o tipo/produto'); });
      resumo = mp.length ? plural(mp.length, 'matéria-prima', 'matérias-primas') + ': ' +
        mp.map(m => txt(m.tipo) + (linhaTempoMateriaPrima(m) ? ' (' + linhaTempoMateriaPrima(m) + ')' : '')).filter(Boolean).join(', ') : '';
    } else if (id === 'inspetores') {
      const lista = r.inspetores || [];
      if (!lista.length) faltando.push('adicionar ao menos um inspetor (ou oculte a seção se a área não usa)');
      lista.forEach((m, i) => { if (!txt(m.nome)) faltando.push('inspetor ' + (i + 1) + ': informar o nome'); });
      resumo = lista.map(m => txt(m.nome) + (m.matricula ? ' (' + txt(m.matricula) + ')' : '')).filter(Boolean).join(', ');
    } else if (id === 'instrumentos') {
      const lista = r.instrumentos || [];
      if (!lista.length) faltando.push('adicionar ao menos um instrumento (ou oculte a seção se a área não usa)');
      lista.forEach((m, i) => { if (!txt(m.nome)) faltando.push('instrumento ' + (i + 1) + ': informar o nome');
        if (!txt(m.situacao)) faltando.push('instrumento ' + (txt(m.nome) || i + 1) + ': informar Conforme/Não Conforme'); });
      const nc = lista.filter(m => txt(m.situacao) === 'Não Conforme').length;
      resumo = lista.length ? plural(lista.length, 'instrumento', 'instrumentos') +
        (nc ? ' · ' + plural(nc, 'não conforme', 'não conformes') : ' · todos conformes') + ': ' +
        lista.map(m => txt(m.nome) + (m.codigo ? ' ' + txt(m.codigo) : '')).filter(Boolean).join(', ') : '';
    } else if (id === 'tubos') {
      const tubos = r.tubos || [], recs = r.recebimentos || [], params = parametrosDe(r);
      const recebimento = ctx.tipo === 'recebimento' || r.tipo === 'recebimento';
      const parametros = ctx.tipo === 'parametros' || ehParametros(r);
      if (parametros) {
        if (!params.length) faltando.push('adicionar inspeções/parâmetros ao checklist do posto');
        else if (!params.some(paramPreenchido))
          faltando.push('preencher ao menos um parâmetro (valor e/ou Conforme/Não conforme/Pendente/Não aplicável)');
        const feitos = params.filter(paramPreenchido);
        const nokP = feitos.filter(c => c.status === 'nao_conforme').length;
        const pendP = feitos.filter(c => c.status === 'pendente').length;
        resumo = params.length ? plural(feitos.length, 'parâmetro preenchido', 'parâmetros preenchidos') +
          ' de ' + params.length + (nokP ? ' · ' + plural(nokP, 'não conforme', 'não conformes') : '') +
          (pendP ? ' · ' + plural(pendP, 'pendente', 'pendentes') : '') : '';
      } else
      if (recebimento) {
        if (!recs.length) faltando.push('adicionar ao menos um recebimento');
        recs.forEach((x, i) => { if (!txt(x.produto)) faltando.push('recebimento ' + (i + 1) + ': informar o produto/insumo');
          if (x.resultado === 'Bloqueado' && !txt(x.motivo)) faltando.push('recebimento ' + (txt(x.produto) || i + 1) + ' bloqueado: motivo é obrigatório'); });
        const por = {}; recs.forEach(x => por[x.resultado || 'Sem resultado'] = (por[x.resultado || 'Sem resultado'] || 0) + 1);
        resumo = recs.length ? plural(recs.length, 'recebimento', 'recebimentos') + ' · ' +
          Object.entries(por).map(([k, v]) => v + ' ' + k.toLowerCase()).join(', ') : '';
      } else {
        if (!tubos.length) faltando.push('adicionar ao menos um tubo');
        tubos.forEach((t, i) => { if (!txt(t.numero)) faltando.push('tubo ' + (i + 1) + ': informar o número');
          if ((t.situacao === 'Reprovado' || t.situacao === 'Sucateado') && !txt(t.motivo))
            faltando.push('tubo ' + (txt(t.numero) || i + 1) + ' (' + t.situacao + '): motivo/disposição é obrigatório');
          if (!txt(t.situacao) || txt(t.situacao) === 'Outro')
            faltando.push('tubo ' + (txt(t.numero) || i + 1) + ': escrever a outra situação'); });
        const por = {}; tubos.forEach(t => por[t.situacao || 'Sem situação'] = (por[t.situacao || 'Sem situação'] || 0) + 1);
        resumo = tubos.length ? plural(tubos.length, 'tubo', 'tubos') + ' · ' +
          Object.entries(por).map(([k, v]) => v + ' ' + k.toLowerCase()).join(', ') : '';
      }
    } else if (id === 'resumo') {
      if (!txt(r.resumo) && !txt(r.descricao)) faltando.push('preencher o resumo ou a descrição do posto');
      const partes = [['resumo', r.resumo], ['descrição', r.descricao], ['impactos', r.impactos],
        ['ocorrências', r.ocorrencias], ['paradas', r.paradas], ['segurança', r.seguranca], ['pendências', r.pendencias]]
        .filter(([, v]) => txt(v)).map(([k]) => k);
      resumo = partes.length ? partes.join(', ') + (txt(r.resumo) ? ' — ' + trunc(r.resumo, 80) : '') : '';
    } else if (id === 'uim') {
      const reg = normalizarRegistroUIM(r);
      if (!reg.status) faltando.push('selecionar Registrado, Não registrado ou Não aplicável');
      resumo = reg.status ? registroUIMInfo(r).texto +
        (reg.observacao ? ' — ' + trunc(reg.observacao, 60) : '') : '';
    } else if (id === 'fotos') {
      const fotos = r.fotos || [];
      if (!fotos.length) faltando.push('adicionar ao menos uma foto (ou oculte a seção se não for usar)');
      if (fotos.length > 12) faltando.push('máximo de 12 fotos por report');
      resumo = fotos.length ? plural(fotos.length, 'foto', 'fotos') : '';
    } else if (id === 'salvar') {
      resumo = '';
    }
    return { id, valida: faltando.length === 0, preenchida: !!resumo, faltando, resumo: trunc(resumo, 160) };
  }
  /* Progresso das seções visíveis (sem a de salvar): concluídas x total. */
  function sectionProgress(r, vis, ctx) {
    const ids = SECOES.filter(s => s.id !== 'salvar' && (!vis || vis[s.id] !== false)).map(s => s.id);
    const concluidas = (r && r.secoesConcluidas) || {};
    return { total: ids.length, concluidas: ids.filter(id => concluidas[id]).length,
      pendentes: ids.filter(id => !concluidas[id]) };
  }
  function validateReport(r) {
    if (ehReportTurno(r)) {
      const erros = [];
      expandirPostos([r]).forEach((postoR, i) => {
        validateReport(postoR).forEach(e => erros.push(
          'Posto ' + (i + 1) + (postoR.posto ? ' (' + postoR.posto + ')' : '') + ': ' + e));
      });
      if (!r.postos.length) erros.push('Adicione pelo menos um posto ao turno.');
      return erros;
    }
    const erros = [];
    if (!r || !r.area || !r.planta || !r.posto) erros.push('Selecione área, ' + rotuloPlanta(r).toLowerCase() + ' e posto.');
    (sectionVisible(r, 'tubos') && !ehParametros(r) ? (r.tubos || []) : []).forEach((t, i) => {
      if (!String(t.numero || '').trim()) erros.push('Tubo ' + (i + 1) + ': informe o número.');
      if ((t.situacao === 'Reprovado' || t.situacao === 'Sucateado') && !String(t.motivo || '').trim())
        erros.push('Tubo ' + (t.numero || i + 1) + ' (' + t.situacao + '): motivo/disposição é obrigatório.');
      if (!String(t.situacao || '').trim() || String(t.situacao).trim() === 'Outro')
        erros.push('Tubo ' + (t.numero || i + 1) + ': escreva a outra situação.');
    });
    (sectionVisible(r, 'tubos') ? (r.recebimentos || []) : []).forEach((x, i) => {
      if (!String(x.produto || '').trim()) erros.push('Recebimento ' + (i + 1) + ': informe o produto/insumo.');
      if (x.resultado === 'Bloqueado' && !String(x.motivo || '').trim())
        erros.push('Recebimento ' + (x.produto || i + 1) + ' bloqueado: motivo é obrigatório.');
    });
    if (sectionVisible(r, 'fotos') && (r.fotos || []).length > 12) erros.push('Máximo de 12 fotos por posto.');
    return erros;
  }
  function summarize(reports) {
    const lista = Array.isArray(reports) ? reports : [];
    const s = { reports: lista.length, turnos: lista.length, postos: 0, tubos: 0, porSituacao: {}, porArea: {}, porPlanta: {}, porUIM: {}, uimRegistrados: 0, pendencias: 0, recebimentos: 0, parametros: 0, porParametro: {}, parametrosNaoConformes: 0, materiasPrimas: 0, trocasLote: 0, lotesMateriaPrima: {} };
    expandirPostos(lista).forEach(r => { s.postos++;
      s.porArea[r.area] = (s.porArea[r.area] || 0) + 1;
      s.porPlanta[r.planta] = (s.porPlanta[r.planta] || 0) + 1;
      const uim = registroUIMInfo(r);
      s.porUIM[uim.categoria] = (s.porUIM[uim.categoria] || 0) + 1;
      if (uim.categoria === 'Registrado') s.uimRegistrados++;
      if (ehParametros(r)) parametrosDe(r).filter(paramPreenchido).forEach(c => { s.parametros++;
        const k = c.status ? labelStatus(c.status) : 'Com valor';
        s.porParametro[k] = (s.porParametro[k] || 0) + 1;
        if (c.status === 'nao_conforme') s.parametrosNaoConformes++;
        if (c.status === 'pendente') s.pendencias++; });
      else (r.tubos || []).forEach(t => { s.tubos++; s.porSituacao[t.situacao || 'Sem situação'] = (s.porSituacao[t.situacao || 'Sem situação'] || 0) + 1; if (t.situacao === 'Pendente') s.pendencias++; });
      s.recebimentos += (r.recebimentos || []).length;
      (sectionVisible(r, 'materiaPrima') ? (r.materiasPrimas || []) : []).forEach(m0 => {
        const m = normalizarMateriaPrima(m0); s.materiasPrimas++;
        s.trocasLote += m.trocasLote;
        m.historicoLotes.forEach(x => { if (x.lote) { const k = txt(m.tipo) + ' · lote ' + x.lote;
          s.lotesMateriaPrima[k] = (s.lotesMateriaPrima[k] || 0) + 1; } });
      });
    });
    return s;
  }
  function tubeLine(t) {
    const nok = aplicarCalculosChecklist(t.checklist || [])
      .filter(c => (c.status && c.status !== 'conforme' && c.status !== 'nao_aplicavel') || alertaFaixaTexto(c))
      .map(c => nomeItemAtual(c.nome) + ': ' +
        (c.status && c.status !== 'conforme' ? labelStatus(c.status) : 'fora da faixa (sugere Não conforme)') +
        (valorExibicao(c) ? ' (' + valorExibicao(c) + (!resumoMedicoes(c) && c.unidade ? ' ' + c.unidade : '') + ')' : '') +
        (alertaFaixaTexto(c) ? ' — ' + alertaFaixaTexto(c) : ''));
    return t.numero + ' — ' + (t.situacao || '') + (t.motivo ? ' — Motivo/disposição: ' + t.motivo : '') + (nok.length ? ' — ' + nok.join('; ') : '');
  }
  /* Prefixo do tubo (ex.: "26 4"): número completo sem duplicar se já vier completo. */
  function numeroCompleto(prefixo, numero) {
    const pre = txt(prefixo).replace(/\s+/g, ' '), num = txt(numero).replace(/\s+/g, ' ');
    if (!num) return pre;
    if (!pre) return num;
    if (num === pre || num.startsWith(pre + ' ')) return num;
    return pre + ' ' + num;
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
    expandirPostos(reports || []).forEach(r => registerProject(lista, r));
    const unicos = campo => [...new Map(lista.map(p => String(p[campo] || '').trim()).filter(Boolean)
      .map(v => [chaveTexto(v), v])).values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    return { projetos: lista, projeto: unicos('projeto'), cliente: unicos('cliente'), dimensoes: unicos('dimensoes') };
  }

  /* Descrição do posto enxuta p/ UIM, a partir do que foi imputado no report.
     Sem repetir planta/posto/matérias-primas/projeto. Editável depois de gerar. */
  function gerarDescricaoPosto(r, ncs) {
    r = r || {}; const L = [], tubos = ehParametros(r) ? [] : (r.tubos || []), recs = r.recebimentos || [], params = ehParametros(r) ? parametrosVisiveis(r) : [];
    const ordem = ['Liberado','Pendente','Não acompanhado','Reprovado','Sucateado','Corte de Compressão','Tubo retrabalhado'];
    const porSit = {};
    tubos.forEach(t => { const k = txt(t.situacao) || 'Sem situação'; (porSit[k] = porSit[k] || []).push(t); });
    const sits = ordem.filter(k => porSit[k]).concat(Object.keys(porSit).filter(k => !ordem.includes(k)));
    if (tubos.length) L.push('Tubos: ' + sits.map(k => {
      const lista = porSit[k];
      return lista.length + ' ' + k.toLowerCase() + (lista.length === 1 ? '' : 's') +
        ' (' + lista.map(t => txt(t.numero)).filter(Boolean).join(', ') + ')';
    }).join('; ') + '.');
    tubos.filter(t => txt(t.motivo)).forEach(t =>
      L.push('Tubo ' + txt(t.numero) + ' (' + txt(t.situacao).toLowerCase() + '): ' + txt(t.motivo) + '.'));
    const nok = [];
    tubos.forEach(t => aplicarCalculosChecklist(t.checklist || []).forEach(c => {
      if (c.status === 'nao_conforme' || c.status === 'pendente' || alertaFaixaTexto(c))
        nok.push(txt(t.numero) + ' — ' + nomeItemAtual(c.nome) + ': ' +
          (c.status ? labelStatus(c.status).toLowerCase() : 'fora da faixa (sugere não conforme)') +
          (valorExibicao(c) ? ' (' + valorExibicao(c) + (!resumoMedicoes(c) && txt(c.unidade) ? ' ' + txt(c.unidade) : '') + ')' : '') +
          (alertaFaixaTexto(c) ? ' — ' + alertaFaixaTexto(c) : ''));
    }));
    const listaNC = (ncs && ncs.length ? ncs : (r.ncs || []));
    if (listaNC.length) L.push('Não conformidades: ' + listaNC.map(nc0 => { const nc = normalizeNC(nc0);
      return [txt(nc.numero), txt(nc.titulo) || txt(nc.item) || txt(nc.descricao_evento),
        ncClassificacaoRotulo(nc) + ', ' + ncStatusRotulo(nc).toLowerCase()].filter(Boolean).join(' — '); }).join('; ') + '.');
    else if (nok.length) L.push('Não conformidades: ' + nok.join('; ') + '.');
    if (params.length) L.push('Parâmetros do posto: ' + params.map(c => nomeItemAtual(c.nome) +
      (valorExibicao(c) ? ' ' + valorExibicao(c) + (!resumoMedicoes(c) && txt(c.unidade) ? ' ' + txt(c.unidade) : '') : '') +
      (c.status ? ' (' + labelStatus(c.status).toLowerCase() + ')' : '')).join('; ') + '.');
    linhasMedicoesCalculadas(r).forEach(l => L.push(l.origem + ' — ' + l.nome + ': ' + l.valor +
      (!l.valor.includes(l.unidade) && l.unidade ? ' ' + l.unidade : '') +
      (l.faixa ? ' (' + l.faixa + ')' : '') +
      (l.status ? ' (' + l.statusLabel.toLowerCase() + ')' : '') +
      (l.alertaFaixa ? ' — ' + l.alertaFaixa : '') + '.'));
    (sectionVisible(r, 'materiaPrima') ? (r.materiasPrimas || []) : [])
      .map(normalizarMateriaPrima).filter(m => m.trocasLote > 0)
      .forEach(m => L.push('Matéria-prima ' + txt(m.tipo) + ': ' + linhaTempoMateriaPrima(m) + '.'));
    if (recs.length) {
      const por = {}; recs.forEach(x => por[txt(x.resultado) || 'Sem resultado'] = (por[txt(x.resultado) || 'Sem resultado'] || 0) + 1);
      L.push('Recebimentos: ' + Object.entries(por).map(([k, v]) => v + ' ' + k.toLowerCase()).join(', ') + '.');
      recs.filter(x => txt(x.motivo)).forEach(x => L.push(txt(x.produto) + ' (' + txt(x.resultado).toLowerCase() + '): ' + txt(x.motivo) + '.'));
    }
    [['Ocorrências', r.ocorrencias], ['Paradas', r.paradas], ['Segurança', r.seguranca],
     ['Pendências', r.pendencias]].forEach(([titulo, valor]) => {
      if (txt(valor)) L.push(titulo + ': ' + txt(valor).replace(/\s*\n\s*/g, ' '));
    });
    return L.join('\n');
  }
  function reportText(r, whatsapp) {
    if (ehReportTurno(r) && r.postos.length > 1)
      return consolidatedText(r, whatsapp);
    if (ehReportTurno(r)) r = expandirPostos([r])[0] || r;
    const b = whatsapp ? '*' : '', L = [];
    L.push(b + 'DPV — Digitalização do Processo de Verificação' + b);
    L.push(b + 'Área:' + b + ' ' + r.area + ' | ' + b + rotuloPlanta(r) + ':' + b + ' ' + r.planta + ' | ' + b + 'Posto:' + b + ' ' + r.posto);
    L.push(b + 'Data/Turno:' + b + ' ' + (r.data || '') + ' — ' + turnoLabel(r) + ' | ' + b + 'Verificador:' + b + ' ' + (r.verificador || ''));
    if (r.supervisor) L.push(b + 'Supervisor da área:' + b + ' ' + r.supervisor);
    if (sectionVisible(r, 'turnoProjeto') && r.shiftLeader) L.push(b + 'Shift Leader / responsável:' + b + ' ' + r.shiftLeader);
    if (sectionVisible(r, 'turnoProjeto') && (r.projeto || r.cliente || r.dimensoes)) L.push(b + 'Projeto:' + b + ' ' + (r.projeto || '') + ' | ' + b + 'Cliente:' + b + ' ' + (r.cliente || '') + ' | ' + b + 'Dimensões:' + b + ' ' + (r.dimensoes || ''));
    const mp = sectionVisible(r, 'materiaPrima') ? (r.materiasPrimas || []) : [];
    if (mp.length) { L.push('', b + 'Matérias-primas' + b); mp.forEach(m0 => { const m = normalizarMateriaPrima(m0); L.push('- ' + m.tipo + (linhaTempoMateriaPrima(m) ? ' | ' + linhaTempoMateriaPrima(m) : '') + ' (' + (m.escopo === 'posto' ? 'do posto' : 'geral da planta') + ')' + (m.obs ? ' — ' + m.obs : '')); }); }
    if (sectionVisible(r, 'inspetores') && (r.inspetores || []).length) {
      L.push('', b + 'Inspetores do posto' + b, b + 'Nome | Matrícula' + b);
      r.inspetores.forEach(i => L.push('- ' + txt(i.nome) + ' | ' + txt(i.matricula)));
    }
    if (sectionVisible(r, 'instrumentos') && (r.instrumentos || []).length) {
      L.push('', b + 'Instrumentos do posto' + b, b + 'Nome | Código | Validade da calibração | Status' + b);
      r.instrumentos.forEach(i => L.push('- ' + txt(i.nome) + ' | ' + txt(i.codigo) + ' | ' + dataBR(i.calibracao) + ' | ' + txt(i.situacao)));
    }
    const sec = (titulo, texto) => { if (String(texto || '').trim()) L.push('', b + titulo + b, String(texto).trim()); };
    if (sectionVisible(r, 'resumo')) sec('Resumo', r.resumo);
    if (sectionVisible(r, 'tubos') && ehParametros(r) && parametrosVisiveis(r).length) {
      L.push('', b + 'Parâmetros do posto' + b);
      aplicarCalculosChecklist(parametrosDe(r)).filter(c => paramPreenchido(c) && !ehNaoAplicavel(c)).forEach(c => L.push('- ' + nomeItemAtual(c.nome) +
        (valorExibicao(c) ? ': ' + valorExibicao(c) + (!resumoMedicoes(c) && txt(c.unidade) ? ' ' + txt(c.unidade) : '') : '') +
        (textoFaixa(c) ? ' (' + textoFaixa(c) + ')' : '') +
        (c.status ? ' — ' + labelStatus(c.status) : '') +
        (alertaFaixaTexto(c) ? ' — ' + alertaFaixaTexto(c) : ''))); }
    if (sectionVisible(r, 'tubos') && !ehParametros(r) && (r.tubos || []).length) { L.push('', b + 'Tubos (' + r.tubos.length + ')' + b);
      SITUACOES.concat([...new Set(r.tubos.map(t => t.situacao || 'Sem situação'))].filter(x => !SITUACOES.includes(x)))
        .forEach(sit => { const lista = r.tubos.filter(t => (t.situacao || 'Sem situação') === sit);
          if (lista.length) { L.push(b + sit + ' (' + lista.length + '):' + b); lista.forEach(t => L.push('- ' + tubeLine(t))); } }); }
    if (sectionVisible(r, 'tubos') && (r.recebimentos || []).length) { L.push('', b + 'Recebimentos' + b); r.recebimentos.forEach(x => L.push('- ' + x.produto + (x.fornecedor ? ' | ' + x.fornecedor : '') + (x.lote ? ' | Lote ' + x.lote : '') + (x.quantidade ? ' | Qtd. ' + x.quantidade : '') + ' — ' + (x.resultado || '') + (x.motivo ? ' — Motivo: ' + x.motivo : ''))); }
    if (sectionVisible(r, 'tubos') && linhasMedicoesCalculadas(r).length) {
      L.push('', b + 'Medições calculadas' + b);
      linhasMedicoesCalculadas(r).forEach(l => L.push('- ' + l.origem + ' — ' + l.nome + ': ' +
        l.valor + (!l.valor.includes(l.unidade) && l.unidade ? ' ' + l.unidade : '') +
        (l.faixa ? ' (' + l.faixa + ')' : '') +
        (l.status ? ' — ' + l.statusLabel : '') +
        (l.alertaFaixa ? ' — ' + l.alertaFaixa : '')));
    }
    if (sectionVisible(r, 'resumo')) { sec('Descrição do posto', r.descricao); sec('Impactos', r.impactos); sec('Ocorrências', r.ocorrencias);
    sec('Paradas', r.paradas); sec('Segurança', r.seguranca); sec('Pendências (passagem de turno)', r.pendencias); }
    if (sectionVisible(r, 'uim')) {
      const uim = registroUIMInfo(r);
      sec('Registro no UIM', uim.detalhe.replace(/^Registro no UIM:\s*/i, ''));
      if (uim.descricao) sec('Descrição p/ UIM', uim.descricao);
    }
    if (sectionVisible(r, 'fotos') && (r.fotos || []).length) L.push('', b + 'Fotos:' + b + ' ' + r.fotos.length + ' foto(s) no PDF completo.');
    L.push('', 'DPV — Digitalização do Processo de Verificação, desenvolvido por Gustavo Thomazzo Garcia.');
    return L.join('\n');
  }
  function csv(reports) {
    const esc = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['data','turno','turno_inicio','turno_fim','area','planta','rotulo_planta','posto','tipo_posto','verificador','projeto','cliente','dimensoes','registro_uim','observacao_uim','tubo','situacao','motivo','parametro','valor','unidade','status_parametro','turno_id','posto_indice','medicoes_espessura','ponto_orvalho','delta_t','alertas_faixa','materias_primas_rastreabilidade','trocas_de_lote']];
    expandirPostos(reports || []).forEach(r => { const uim = registroUIMInfo(r);
      const base = [r.data, turnoLabel(r), r.turnoInicio || '', r.turnoFim || '', r.area, r.planta, rotuloPlanta(r), r.posto, tipoPosto(r), r.verificador, r.projeto, r.cliente, r.dimensoes || '', uim.categoria, uim.observacao];
      const calculadas = linhasMedicoesCalculadas(r);
      const espessuras = calculadas.filter(l => ehEspessura12(l.nome))
        .map(l => l.origem + ' — ' + l.nome + ': ' + l.valor).join(' | ');
      const orvalhos = calculadas.filter(l => ehPontoOrvalho(l.nome))
        .map(l => l.origem + ': ' + l.valor + (l.unidade ? ' ' + l.unidade : '')).join(' | ');
      const deltas = calculadas.filter(l => ehDeltaT(l.nome))
        .map(l => l.origem + ': ' + l.valor + (l.unidade ? ' ' + l.unidade : '') +
          (l.faixa ? ' (' + l.faixa + ')' : '')).join(' | ');
      const alertas = calculadas.filter(l => l.foraFaixa)
        .map(l => l.origem + ' — ' + l.nome + ': ' + l.alertaFaixa).join(' | ');
      const mpsCsv = (sectionVisible(r, 'materiaPrima') ? (r.materiasPrimas || []) : [])
        .map(normalizarMateriaPrima);
      const rastreabilidade = mpsCsv.map(m => txt(m.tipo) + ': ' + linhaTempoMateriaPrima(m)).join(' | ');
      const trocasCsv = mpsCsv.reduce((a, m) => a + m.trocasLote, 0);
      if (ehParametros(r)) parametrosDe(r).filter(paramPreenchido).forEach(c =>
        rows.push(base.concat(['', '', '', nomeItemAtual(c.nome), valorExibicao(c), c.unidade || '', c.status ? labelStatus(c.status) : '', r.turnoId || r.id || '', (r.postoIndice || 0) + 1, espessuras, orvalhos, deltas, alertas, rastreabilidade, trocasCsv])));
      else (r.tubos || []).forEach(t => rows.push(base.concat([t.numero, t.situacao, t.motivo, '', '', '', '', r.turnoId || r.id || '', (r.postoIndice || 0) + 1,
        calculadas.filter(l => l.origem === 'Tubo ' + txt(t.numero) && ehEspessura12(l.nome)).map(l => l.nome + ': ' + l.valor).join(' | '),
        calculadas.filter(l => l.origem === 'Tubo ' + txt(t.numero) && ehPontoOrvalho(l.nome)).map(l => l.valor + (l.unidade ? ' ' + l.unidade : '')).join(' | '),
        calculadas.filter(l => l.origem === 'Tubo ' + txt(t.numero) && ehDeltaT(l.nome)).map(l => l.valor + (l.unidade ? ' ' + l.unidade : '') + (l.faixa ? ' (' + l.faixa + ')' : '')).join(' | '),
        calculadas.filter(l => l.origem === 'Tubo ' + txt(t.numero) && l.foraFaixa).map(l => l.nome + ': ' + l.alertaFaixa).join(' | '), rastreabilidade, trocasCsv]))); });
    return rows.map(r => r.map(esc).join(';')).join('\n');
  }

  /* ---------- Dados brutos: separação local, sem IA externa ----------
     Definições (Gustavo): Resumo = síntese de tudo (não cópia nem fragmento);
     Descrição do posto = objetivamente tudo que foi visto/feito no posto;
     Ocorrências = tudo de relevante/não normal do turno; Pendências = o que
     não teve fechamento (tubo que retorna, análise fora da planta, discussão
     com a supervisão). Rótulos têm prioridade; nada é aplicado sem revisão. */
  const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const ROTULOS_BRUTOS = [
    ['resumo', /^(resumo|resumo do turno)\s*[:\-]\s*/i],
    ['descricao', /^(descricao|descricao do posto|uim|descricao uim)\s*[:\-]\s*/i],
    ['impactos', /^(impactos?)\s*[:\-]\s*/i],
    ['ocorrencias', /^(ocorrencias?|ocorrencia|nc|nao conformidade)\s*[:\-]\s*/i],
    ['paradas', /^(paradas?|parada de linha)\s*[:\-]\s*/i],
    ['seguranca', /^(seguranca|seguranca do trabalho)\s*[:\-]\s*/i],
    ['pendencias', /^(pendencias?|passagem de turno|passagem)\s*[:\-]\s*/i]
  ];
  const SITUACAO_BRUTA = [
    ['Corte de Compressão', /(corte de compressao)/],
    ['Tubo retrabalhado', /(retrabalhad)/],
    ['Não acompanhado', /(nao acompanhad|sem acompanhamento)/],
    ['Sucateado', /(sucatead|sucata)/],
    ['Reprovado', /(reprovad|nao conforme|nok|fora do criterio|fora de especificacao)/],
    ['Pendente', /(pendente|aguardando|on hold|retido|segurado|em analise)/],
    ['Liberado', /(liberad|aprovad|\bok\b|conforme)/]
  ];
  const RE_PENDENCIA = /(pendencia|pendente|em analise|aguardando|nao resolv|sem fechamento|retornar|retorno|proximo turno|passagem|discutir|discussao|supervisao|aprovacao|decisao|definir|definicao|on hold|retido|segurado|falta |faltando)/;
  const RE_OCORRENCIA = /(ocorrencia|problema|falha|defeito|dano|avaria|nao conformidade|\bnc\b|vazamento|alarme|desvio|anormal|fora do criterio|fora de especificacao|puxando|soltando|descolando|trinca|amassad|risco no tubo|contaminacao|reprovad|sucatead)/;
  /* Quebra em frases sem partir abreviações (Rev. 06, nº, S.P.A.), decimais
     nem horários (11:20h às 12:20h); fragmentos e continuações são reunidos. */
  function frasesBrutas(texto) {
    const PH = '\u0001';
    const proteger = s => s
      .replace(/(?:\b[A-ZÀ-Ú]\.){2,}/g, m => m.replace(/\./g, PH))
      .replace(/\b(Rev|Fáb|Fab|Sr|Sra|Dr|Dra|Prof|Eng|nº|n|p|ex|etc|aprox|obs|pág|pag|fl|vol|un|kg|mm|cm)\./gi, '$1' + PH)
      .replace(/\b([A-ZÀ-Ú])\./g, '$1' + PH)
      .replace(/(\d)\.(\d)/g, '$1' + PH + '$2');
    const brutas = [];
    String(texto || '').split(/\r?\n/).forEach(linha => {
      proteger(linha).split(/(?<=[.;])\s+(?=[A-ZÀ-Ú0-9(])/)
        .forEach(p => { const f = p.split(PH).join('.').replace(/^[-•*\s]+/, '').trim(); if (f) brutas.push(f); });
    });
    const frases = [];
    brutas.forEach(f => {
      const ant = frases[frases.length - 1];
      const fragmento = ant && (/^(rev|fab|fáb|nº|sr|dr)\.?$/i.test(ant) || ant.length <= 3);
      const continuacao = ant && !/[.!?:;]$/.test(ant) && /^[a-zà-ú(]/.test(f) &&
        !ROTULOS_BRUTOS.some(([, re]) => re.test(semAcento(f)));
      if (fragmento || continuacao) frases[frases.length - 1] = ant.replace(/[.\s]+$/, '') + '. ' + f;
      else frases.push(f);
    });
    return frases;
  }
  function parseRawNotes(texto, opts) {
    opts = opts || {};
    const itensPosto = opts.itens || [];
    const out = { resumo: '', descricao: '', impactos: '', ocorrencias: '', paradas: '',
      seguranca: '', pendencias: '', tubos: [], itensPosto: [], naoClassificado: [] };
    let resumoRotulado = '';
    const juntar = (campo, frase) => {
      const f = String(frase || '').trim(); if (!f) return;
      const ja = out[campo].split('\n').some(x => semAcento(x) === semAcento(f));
      if (!ja) out[campo] = out[campo] ? out[campo] + '\n' + f : f;
    };
    frasesBrutas(texto).forEach(frase => {
      const limpa = semAcento(frase);
      for (const [campo, re] of ROTULOS_BRUTOS) {
        const m = limpa.match(re);
        if (m) {
          const resto = frase.slice(m[0].length).trim() || frase;
          if (campo === 'resumo') resumoRotulado = resumoRotulado ? resumoRotulado + ' ' + resto : resto;
          else juntar(campo, resto);
          return;
        }
      }
      const numeros = opts.tipo === 'parametros' ? [] : [...frase.matchAll(/\b\d{2}\s\d\s\d{4,6}\b|\b\d{2}\s\d{5,7}\b|\btubo\s+([A-Za-z0-9][A-Za-z0-9\-\/]{2,})/gi)]
        .map(m => (m[1] || m[0]).replace(/^tubo\s+/i, '').trim());
      if (numeros.length) {
        let situacao = 'Liberado';
        for (const [sit, re] of SITUACAO_BRUTA) if (re.test(limpa)) { situacao = sit; break; }
        const itensNok = itensPosto.filter(it => {
          const nome = semAcento(it.nome || it);
          return nome.length > 3 && limpa.includes(nome) &&
            /(nao conforme|nok|fora|reprovad|pendente|dano|avaria|problema|falta|sem )/.test(limpa);
        }).map(it => it.nome || it);
        if (itensNok.length && situacao === 'Liberado') situacao = 'Pendente';
        let motivo = (situacao === 'Reprovado' || situacao === 'Sucateado' || itensNok.length)
          ? frase.replace(/\b\d{2}\s\d\s\d{4,6}\b/g, '').replace(/^[\s\-:;,.]+|[\s\-:;,.]+$/g, '').trim() : '';
        /* só a palavra da situação não é motivo: bloqueia até escrever na revisão */
        if (/^(reprovado|sucateado|liberado|pendente|nao conforme|nok)$/i.test(semAcento(motivo))) motivo = '';
        numeros.forEach(numero => {
          if (!out.tubos.some(t => t.numero === numero))
            out.tubos.push({ numero, situacao, motivo, itensNok, itens: [] });
        });
        /* fato relevante junto ao tubo não se perde: vai p/ ocorrência/pendência */
        if (frase.length > 45 && RE_PENDENCIA.test(limpa)) juntar('pendencias', frase);
        else if (frase.length > 45 && RE_OCORRENCIA.test(limpa)) juntar('ocorrencias', frase);
        return;
      }
      const ehSeg = /(seguranca|acidente|quase acidente|\bepi\b|risco de|trabalho em altura|area isolada)/.test(limpa);
      const ehParada = /(parada|parou|linha parada|manutencao|quebra|quebrou|downtime|sem producao)/.test(limpa) &&
        !/(almoco|intervalo|refeicao)/.test(limpa);
      const ehPend = RE_PENDENCIA.test(limpa);
      const ehOcor = RE_OCORRENCIA.test(limpa);
      const ehImpacto = /(impacto|atraso|perda de producao|afetou|comprometeu)/.test(limpa);
      if (ehSeg) return juntar('seguranca', frase);
      if (ehParada) { juntar('paradas', frase); if (ehPend) juntar('pendencias', frase); return; }
      if (ehImpacto && !ehOcor) return juntar('impactos', frase);
      if (ehPend || ehOcor) {
        if (ehOcor) juntar('ocorrencias', frase);
        if (ehPend) juntar('pendencias', frase);
        if (ehImpacto) juntar('impactos', frase);
        return;
      }
      juntar('descricao', frase);
    });
    /* ---- Descrição do posto: tudo que foi visto/feito, objetivo ---- */
    const linhasDesc = out.descricao ? out.descricao.split('\n') : [];
    if (out.tubos.length) {
      const por = {}; out.tubos.forEach(t => (por[t.situacao] = por[t.situacao] || []).push(t.numero));
      linhasDesc.push('Verificação de ' + plural(out.tubos.length, 'tubo', 'tubos') + ': ' +
        Object.entries(por).map(([sit, nums]) => nums.length + ' ' + (nums.length > 1 ? sit.toLowerCase().replace(/o$/, 'os').replace(/ão$/, 'ões') : sit.toLowerCase()) +
          ' (' + nums.join(', ') + ')').join('; ') + '.');
    }
    ['ocorrencias', 'pendencias', 'paradas', 'seguranca', 'impactos'].forEach(campo => {
      (out[campo] ? out[campo].split('\n') : []).forEach(f => {
        if (!linhasDesc.some(x => semAcento(x) === semAcento(f))) linhasDesc.push(f);
      });
    });
    out.descricao = linhasDesc.join('\n');
    /* ---- Resumo: síntese de tudo, frase objetiva, sem cópia/fragmento ---- */
    const encurtar = (s, max) => {
      let t = String(s || '').replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim();
      if (t.length > max) t = t.slice(0, max).replace(/\s+\S*$/, '') + '…';
      return t;
    };
    const partes = [];
    const contexto = [opts.planta, opts.posto].filter(Boolean).join(' — ');
    const linhasAtiv = out.descricao.split('\n').filter(l => !/^verifica/i.test(l));
    let atividade = linhasAtiv[0] || '';
    if (atividade.length < 40 && linhasAtiv[1]) atividade = atividade.replace(/[.]$/, '') + ' — ' + linhasAtiv[1].replace(/[.]$/, '');
    if (resumoRotulado && resumoRotulado.length > 12) partes.push(encurtar(resumoRotulado, 140));
    else if (atividade && !/^verifica/i.test(atividade)) partes.push(encurtar(atividade, 110));
    else if (contexto) partes.push('Verificação em ' + contexto);
    if (opts.tipo === 'parametros' && !partes.some(p => semAcento(p).includes('parametro')))
      partes.push('Parâmetros do posto verificados no turno');
    if (out.tubos.length) {
      const por = {}; out.tubos.forEach(t => por[t.situacao] = (por[t.situacao] || 0) + 1);
      const contagem = plural(out.tubos.length, 'tubo verificado', 'tubos verificados') + ': ' +
        Object.entries(por).map(([k, v]) => v + ' ' + (v > 1 ? k.toLowerCase().replace(/o$/, 'os').replace(/ão$/, 'ões') : k.toLowerCase())).join(', ');
      if (!partes.some(p => semAcento(p).includes('tubo'))) partes.push(contagem);
    }
    const fato = ['pendencias', 'ocorrencias', 'paradas', 'seguranca', 'impactos']
      .map(c => (out[c] || '').split('\n')[0]).find(Boolean);
    if (fato && !partes.some(p => semAcento(p).includes(semAcento(fato).slice(0, 30)))) {
      const mPpt = fato.match(/(PPT\s*\d+).*?em an[áa]lise.*?devido\s+(?:tema\s+d[aoe]\s+)?(.+?)\)?\.?$/i);
      const mAg = fato.match(/aguardando\s+(.+)/i);
      partes.push(mPpt ? mPpt[1] + ' em análise: ' + encurtar(mPpt[2], 80)
        : mAg ? 'Aguardando ' + encurtar(mAg[1], 90) : encurtar(fato, 130));
    }
    extrairItensBrutos(texto, itensPosto, out);
    out.resumo = partes.filter(Boolean).join('; ');
    if (out.resumo) out.resumo = out.resumo.charAt(0).toUpperCase() + out.resumo.slice(1) +
      (/[.!?…]$/.test(out.resumo) ? '' : '.');
    return out;
  }
  /* ---------- v51: dados brutos guiados ----------
     O texto colado pode trazer vários postos do turno. Cada bloco é
     separado pelo título do posto, analisado campo a campo e devolvido
     com o que foi entendido, o que faltou e o que bloqueia a aplicação.
     Nada é aplicado sem confirmação do verificador (tela de revisão). */
  const CAMPOS_BRUTOS_GUIADOS = [['resumo', 'Resumo do posto'],
    ['descricao', 'Descrição do posto (UIM)'], ['impactos', 'Impactos'],
    ['ocorrencias', 'Ocorrências'], ['paradas', 'Paradas'],
    ['seguranca', 'Segurança'], ['pendencias', 'Pendências (passagem de turno)']];
  /* Valores/status de itens do checklist citados nas anotações:
     "luminosidade 800 lux conforme", "etiquetas não conforme",
     "espessura do adesivo 2,1 2,2 …" (12 medições). Liga ao tubo da
     frase; sem tubo, fica como item do posto (parâmetros). */
  function extrairItensBrutos(texto, itensPosto, out) {
    out.itensPosto = out.itensPosto || [];
    (out.tubos || []).forEach(t => { t.itens = t.itens || []; });
    const itens = (itensPosto || []).map(it => {
      const nome = nomeItemAtual(it.nome || it);
      const sig = semAcento(nome).replace(/\([^)]*\)/g, ' ')
        .split(/[^a-z0-9]+/).filter(w => w.length > 2 &&
          !['de', 'do', 'da', 'dos', 'das', 'e'].includes(w));
      return { nome, unidade: txt(it.unidade), sig, cheio: semAcento(nome) };
    }).filter(it => it.nome && it.sig.length);
    if (!itens.length) return out;
    const UNIDADES = ['lux', 'mm', 'cm', 'm', '%', '°c', 'c', 'bar', 'psi', 'µm', 'um', 'microns', 'kg', 'g', 'v', 'a', 'hz', 'rpm'];
    frasesBrutas(texto).forEach(frase => {
      const limpa = semAcento(frase);
      const numerosTubo = [...frase.matchAll(/\b\d{2}\s\d\s\d{4,6}\b|\b\d{2}\s\d{5,7}\b|\btubo\s+([A-Za-z0-9][A-Za-z0-9\-\/]{2,})/gi)]
        .map(m => (m[1] || m[0]).replace(/^tubo\s+/i, '').trim());
      itens.forEach(it => {
        const citado = limpa.includes(it.cheio) ||
          (it.sig.length > 1 && it.sig.every(w => new RegExp('\\b' + w).test(limpa))) ||
          (it.sig.length === 1 && new RegExp('\\b' + it.sig[0] + '\\b').test(limpa));
        if (!citado) return;
        const semTubo = frase.replace(/\b\d{2}\s\d\s\d{4,6}\b/g, ' ')
          .replace(/\b\d{1,2}:\d{2}\b/g, ' ').replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, ' ');
        const achados = [...semTubo.matchAll(/-?\d+(?:[.,]\d+)?\s*(%|°c|lux|mm|cm|bar|psi|µm|um|microns|kg|rpm|hz)?/gi)]
          .map(m => ({ valor: m[0].trim().replace(/\s*(%|°c|lux|mm|cm|bar|psi|µm|um|microns|kg|rpm|hz)$/i, '').trim(),
            unidade: (m[1] || '').toLowerCase() }))
          .filter(x => x.valor && !/^(19|20)\d{2}$/.test(x.valor));
        const status = /(nao conforme|nok|reprovad|fora do criterio|fora de especificacao)/.test(limpa) ? 'nao_conforme'
          : /(nao aplicavel|\bn\/a\b)/.test(limpa) ? 'nao_aplicavel'
          : /\bpendente\b/.test(limpa) ? 'pendente'
          : /(conforme|\bok\b|aprovad)/.test(limpa) ? 'conforme' : '';
        if (!achados.length && !status) return;
        const registro = { nome: it.nome,
          valor: achados.length ? achados[0].valor : '',
          unidade: it.unidade || (achados[0] && UNIDADES.includes(achados[0].unidade) ? achados[0].unidade : ''),
          status };
        if (achados.length > 1) registro.medicoes = achados.map(x => x.valor);
        const destinos = numerosTubo.length
          ? (out.tubos || []).filter(t => numerosTubo.includes(t.numero))
          : [];
        if (destinos.length) destinos.forEach(t => {
          const i = t.itens.findIndex(x => x.nome === registro.nome);
          if (i >= 0) t.itens[i] = Object.assign({}, t.itens[i], registro,
            { valor: registro.valor || t.itens[i].valor, status: registro.status || t.itens[i].status });
          else t.itens.push(registro);
          if (registro.status === 'nao_conforme' && !t.itensNok.includes(registro.nome))
            t.itensNok.push(registro.nome);
        });
        else {
          const i = out.itensPosto.findIndex(x => x.nome === registro.nome);
          if (i >= 0) out.itensPosto[i] = Object.assign({}, out.itensPosto[i], registro,
            { valor: registro.valor || out.itensPosto[i].valor,
              status: registro.status || out.itensPosto[i].status });
          else out.itensPosto.push(registro);
        }
      });
    });
    return out;
  }
  const ROTULOS_CONHECIDOS_BRUTOS = /^(resumo|resumo do turno|descricao|descricao do posto|uim|descricao uim|impactos?|ocorrencias?|nc|nao conformidade|paradas?|parada de linha|seguranca|seguranca do trabalho|pendencias?|passagem de turno|passagem|posto|atividade|local)\s*[:\-]/i;
  function tituloPostoBruto(linha, postos) {
    const limpa = semAcento(String(linha || '').replace(/^[#\-•*\s]+/, '').trim());
    if (!limpa || limpa.length > 90) return null;
    const semRotulo = limpa.replace(/^(posto|atividade|local)\s*[:\-]\s*/, '');
    for (const p of postos || []) {
      const nome = semAcento(p.nome || p.posto || '');
      if (nome.length < 3) continue;
      const combos = [nome,
        semAcento([p.planta, p.nome || p.posto].filter(Boolean).join(' / ')),
        semAcento([p.planta, p.nome || p.posto].filter(Boolean).join(' - ')),
        semAcento([p.area, p.planta, p.nome || p.posto].filter(Boolean).join(' / '))];
      const casa = combos.some(c => c && (semRotulo === c || semRotulo === c + ':' ||
        semRotulo.startsWith(c + ':') || semRotulo.startsWith(c + ' -') ||
        semRotulo.startsWith(c + ' (')));
      /* título solto (linha curta terminando em :) ou rótulo Posto: */
      if (casa && (/^(posto|atividade|local)\s*[:\-]/.test(limpa) ||
          /[:#]\s*$/.test(String(linha).trim()) || semRotulo === nome ||
          combos.includes(semRotulo)))
        return p;
    }
    return null;
  }
  function analisarBlocoBruto(bloco) {
    const p = bloco.posto, dados = bloco.dados;
    const entendido = [], faltando = [];
    CAMPOS_BRUTOS_GUIADOS.forEach(([k, label]) => {
      if (txt(dados[k])) entendido.push({ campo: k, label, detalhe: txt(dados[k]).split('\n')[0] });
      else faltando.push({ campo: k, label, bloqueia: false,
        motivo: 'não identificado nas anotações — preencha na revisão ou deixe desmarcado' });
    });
    const tipo = p ? (p.tipo || 'tubos') : 'tubos';
    if (tipo === 'parametros') {
      if ((dados.itensPosto || []).length)
        entendido.push({ campo: 'itens', label: 'Parâmetros citados',
          detalhe: dados.itensPosto.map(i => i.nome +
            (i.valor ? ': ' + i.valor + (i.unidade ? ' ' + i.unidade : '') : '') +
            (i.status ? ' (' + labelStatus(i.status) + ')' : '')).join('; ') });
      else faltando.push({ campo: 'itens', label: 'Parâmetros', bloqueia: false,
        motivo: 'nenhum parâmetro com valor/status reconhecido' });
    } else if ((dados.tubos || []).length) {
      entendido.push({ campo: 'tubos', label: 'Tubos',
        detalhe: dados.tubos.map(t => t.numero + ' — ' + t.situacao +
          ((t.itens || []).length ? ' (' + t.itens.map(i => i.nome +
            (i.valor ? ' ' + i.valor + (i.unidade ? ' ' + i.unidade : '') : '') +
            (i.status ? ' ' + labelStatus(i.status) : '')).join(', ') + ')' : '')).join('; ') });
      dados.tubos.forEach(t => {
        if ((t.situacao === 'Reprovado' || t.situacao === 'Sucateado') && !txt(t.motivo))
          faltando.push({ campo: 'tubos', label: 'Tubo ' + t.numero, bloqueia: true,
            motivo: t.situacao + ' sem motivo/disposição — escreva o motivo na revisão para poder aplicar os tubos' });
      });
    } else faltando.push({ campo: 'tubos', label: 'Tubos', bloqueia: false,
      motivo: 'nenhum número de tubo reconhecido neste bloco' });
    if (tipo !== 'parametros' && (dados.itensPosto || []).length)
      entendido.push({ campo: 'itens', label: 'Itens citados sem tubo',
        detalhe: dados.itensPosto.map(i => i.nome +
          (i.valor ? ': ' + i.valor + (i.unidade ? ' ' + i.unidade : '') : '') +
          (i.status ? ' (' + labelStatus(i.status) + ')' : '')).join('; ') +
          ' — confira: sem número de tubo, não entram em tubo nenhum' });
    const citados = new Set([].concat((dados.itensPosto || []).map(i => i.nome),
      ...(dados.tubos || []).map(t => (t.itens || []).map(i => i.nome))));
    const semCitacao = ((p && p.itens) || []).map(it => nomeItemAtual(it.nome || it))
      .filter(nome => nome && !citados.has(nome));
    if (semCitacao.length) faltando.push({ campo: 'checklist', label: 'Checklist', bloqueia: false,
      motivo: semCitacao.length + ' item(ns) sem valor/status nas anotações: ' +
        semCitacao.slice(0, 6).join(', ') + (semCitacao.length > 6 ? '…' : '') });
    if (!p) faltando.unshift({ campo: 'posto', label: 'Posto de destino', bloqueia: true,
      motivo: 'não identifiquei de qual posto é este bloco — escolha o destino na revisão' });
    (bloco.naoClassificado || []).forEach(linha =>
      faltando.push({ campo: 'naoClassificado', label: 'Não classificado', bloqueia: false,
        motivo: '“' + linha + '” não entrou em campo nenhum — confira e lance manualmente se precisar' }));
    bloco.entendido = entendido; bloco.faltando = faltando;
    bloco.completo = !faltando.some(f => f.bloqueia);
    return bloco;
  }
  /* postos: descritores {areaId, plantaId, postoId, area, planta, nome,
     tipo, itens, noTurno}. opts.atual = descritor do posto em edição. */
  function parseRawNotesGuided(texto, postos, opts) {
    opts = opts || {}; postos = postos || [];
    const blocos = [];
    let atual = null;
    const abrir = (posto, titulo) => {
      atual = { posto: posto || null, tituloDetectado: titulo || '',
        linhas: [], naoClassificado: [] };
      blocos.push(atual);
    };
    String(texto || '').split(/\r?\n/).forEach(linhaBruta => {
      const linha = linhaBruta.trim();
      if (!linha) return;
      const destino = tituloPostoBruto(linha, postos);
      if (destino) {
        const resto = linha.replace(/^[^:]*:\s*/, '');
        const soTitulo = semAcento(resto) === semAcento(destino.nome || destino.posto || '') ||
          !resto || resto === linha;
        abrir(destino, linha.replace(/[:#\s]+$/, ''));
        if (!soTitulo && resto && semAcento(resto) !== semAcento(linha)) atual.linhas.push(resto);
        return;
      }
      if (!atual) abrir(opts.atual || null, '');
      const rotulo = linha.match(/^([A-Za-zÀ-ú][A-Za-zÀ-ú ]{2,28})\s*:\s*(.*)$/);
      if (rotulo && !ROTULOS_CONHECIDOS_BRUTOS.test(semAcento(linha))) {
        atual.naoClassificado.push(linha);
        return;
      }
      atual.linhas.push(linha);
    });
    const fundidos = [];
    blocos.filter(b => b.linhas.length || b.naoClassificado.length || b.posto)
      .forEach(b => {
        const ant = fundidos[fundidos.length - 1];
        const mesmaChave = x => x ? [x.areaId, x.plantaId, x.postoId].join('/') : '';
        if (ant && b.posto && mesmaChave(ant.posto) === mesmaChave(b.posto)) {
          ant.linhas.push(...b.linhas); ant.naoClassificado.push(...b.naoClassificado);
        } else fundidos.push(b);
      });
    if (!fundidos.length) fundidos.push({ posto: opts.atual || null,
      tituloDetectado: '', linhas: [], naoClassificado: [] });
    return fundidos.map(b => {
      const textoBloco = b.linhas.join('\n');
      const dados = parseRawNotes(textoBloco, { itens: b.posto ? (b.posto.itens || []) : [],
        tipo: b.posto ? (b.posto.tipo || 'tubos') : 'tubos',
        area: b.posto ? b.posto.area : '', planta: b.posto ? b.posto.planta : '',
        posto: b.posto ? (b.posto.nome || b.posto.posto) : '' });
      return analisarBlocoBruto({ posto: b.posto, tituloDetectado: b.tituloDetectado,
        texto: textoBloco, naoClassificado: b.naoClassificado, dados });
    });
  }
  /* Só aplica o confirmado e completo: destino escolhido e, se os tubos
     foram confirmados, nenhum tubo bloqueado sem motivo. */
  function validarBlocoBruto(bloco, selecao) {
    selecao = selecao || {};
    const erros = [];
    if (!bloco || !bloco.posto) erros.push('Escolha o posto de destino deste bloco.');
    const campos = selecao.campos || [];
    if (!campos.length && !selecao.tubos && !selecao.itens)
      erros.push('Nada confirmado para aplicar neste bloco.');
    if (selecao.tubos && bloco && bloco.dados)
      (bloco.dados.tubos || []).forEach(t => {
        if ((t.situacao === 'Reprovado' || t.situacao === 'Sucateado') && !txt(t.motivo))
          erros.push('Tubo ' + t.numero + ' (' + t.situacao + ') sem motivo/disposição.');
      });
    return erros;
  }
  /* Prévia simples da saída escolhida (Finalizar report): o que vai sair,
     em linhas curtas, antes de gerar PDF ou copiar a mensagem. */
  function previaSaida(rs, escopo, indice) {
    const turno = (rs && !Array.isArray(rs) && ehReportTurno(rs))
      ? normalizarReportTurno(rs) : null;
    const lista = escopo === 'posto'
      ? selecionarPostosSaida(turno || rs, indice == null ? '0' : String(indice))
      : expandirPostos([turno || rs].filter(Boolean));
    const base = lista[0] || {};
    const linhas = [];
    linhas.push('Data/turno: ' + [base.data ? dataBR(base.data) : '', turnoLabel(base),
      base.verificador].filter(Boolean).join(' · '));
    if (base.projeto || base.cliente)
      linhas.push('Projeto: ' + [base.projeto, base.cliente, base.dimensoes]
        .filter(Boolean).join(' · '));
    let totalTubos = 0, totalFotos = 0;
    lista.forEach((r, i) => {
      const nome = [r.planta, r.posto].filter(Boolean).join(' / ') || 'Posto sem nome';
      let detalhe;
      if (ehParametros(r)) {
        const preenchidos = parametrosDe(r).filter(paramPreenchido);
        detalhe = preenchidos.length + ' parâmetro(s) preenchido(s)' +
          (preenchidos.some(c => c.status === 'nao_conforme')
            ? ', com não conforme' : '');
      } else {
        const tubos = r.tubos || []; totalTubos += tubos.length;
        const por = {}; tubos.forEach(t => por[t.situacao || 'Sem situação'] =
          (por[t.situacao || 'Sem situação'] || 0) + 1);
        detalhe = tubos.length ? tubos.length + ' tubo(s): ' +
          Object.entries(por).map(([k, v]) => v + ' ' + k.toLowerCase()).join(', ')
          : 'nenhum tubo lançado';
      }
      totalFotos += (r.fotos || []).length;
      linhas.push((lista.length > 1 ? 'Posto ' + (i + 1) + ' — ' : '') + nome +
        ': ' + detalhe + '.');
      if (txt(r.resumo)) linhas.push('Resumo: ' + txt(r.resumo));
      linhas.push('Pendências: ' + (txt(r.pendencias) ? txt(r.pendencias).split('\n')[0] : 'sem pendências registradas') +
        ' · UIM: ' + registroUIMInfo(r).categoria.toLowerCase() +
        ' · Fotos: ' + (r.fotos || []).length + '.');
    });
    if (escopo !== 'posto' && lista.length > 1)
      linhas.push('Abre com o Geral do turno compilado e depois o detalhe de cada posto.');
    return { titulo: escopo === 'posto'
        ? 'Prévia — só este posto (' + ([base.planta, base.posto].filter(Boolean).join(' / ')) + ')'
        : 'Prévia — report do turno (' + lista.length + ' posto(s)' +
          (totalTubos ? ', ' + totalTubos + ' tubo(s)' : '') +
          (totalFotos ? ', ' + totalFotos + ' foto(s)' : '') + ')',
      linhas, texto: linhas.join('\n'), postos: lista.length, tubos: totalTubos, fotos: totalFotos };
  }
  /* Texto exato da prévia = texto exato copiado (WhatsApp/e-mail),
     gerado do rascunho atual, antes de salvar o report. */
  function previaTextoExato(rs, escopo, indice, canal, opts) {
    opts = opts || {};
    const whatsapp = canal !== 'email';
    if (escopo === 'posto') {
      const lista = selecionarPostosSaida(rs, indice == null ? '0' : String(indice));
      return consolidatedText(lista, whatsapp);
    }
    return consolidatedText(rs, whatsapp, { ncs: opts.ncs, geral: true });
  }
  /* ---------- Não conformidade (estrutura do DPV HTML) ----------
     Documento NC-AAAA-NNN para anexar no sistema oficial da fábrica:
     nasce do item não conforme agrupando os tubos com o mesmo item,
     com título/descrição sugeridos. Sem Nº UIM (decisão do Gustavo):
     o registro no UIM do report é campo próprio, separado da NC. */
  const NC_CLASSIFICACOES = { resolvida_minor: 'Resolvida (Minor)', nao_resolvida_nc: 'Não resolvida (NC)' };
  const NC_DISPOSICOES = ['Retrabalhado/regularizado', 'Segregado para avaliação',
    'Aguardando decisão do cliente/inspetor', 'Liberado sob concessão', 'Sucata', 'Retrabalhar', 'Reprovar'];
  const NC_NIVEIS = ['Muito Baixa', 'Baixa', 'Moderada', 'Alta', 'Muito Alta'];
  const NC_DIMENSOES = [
    { chave: 'severidade', rotulo: 'Severidade', definicoes: {
      'Muito Baixa': 'cliente/TPI não identificará, sem reclamação, sem descoberta em auditoria externa',
      'Baixa': 'desconforto/insignificante, pode gerar reclamação, Observação em auditoria',
      'Moderada': 'insatisfação, reclamação Normal com poucas/sem consequências, NC menor em auditoria',
      'Alta': 'insatisfação, produtividade reduzida ou custos/retrabalhos de reparo, reclamação Normal, NC em auditoria',
      'Muito Alta': 'cliente não poderá usar, alta probabilidade de danos às instalações/uso e/ou problemas legais/financeiros, reclamação Crítica, NC importante em auditoria' } },
    { chave: 'ocorrencia', rotulo: 'Ocorrência', definicoes: {
      'Muito Baixa': 'primeira vez', 'Baixa': 'remota, no máximo 1x/ano',
      'Moderada': 'ocasionalmente, no máximo 1x/mês', 'Alta': 'frequente, no máximo 3x/mês',
      'Muito Alta': 'frequência muito alta' } },
    { chave: 'deteccao', rotulo: 'Detecção', definicoes: {
      'Muito Alta': 'certamente detectado no mesmo processo', 'Alta': 'provável no processo seguinte',
      'Moderada': 'muito provável internamente antes da entrega ao cliente',
      'Baixa': 'grande probabilidade de chegar ao cliente',
      'Muito Baixa': 'absolutamente certo de chegar ao cliente' } }
  ];
  const ncNivelValido = v => NC_NIVEIS.includes(v) ? v : '';
  const ncClassificacaoRotulo = nc => NC_CLASSIFICACOES[nc && nc.classificacao] || 'Não resolvida (NC)';
  const ncStatusRotulo = nc => nc && nc.status === 'fechada' ? 'Fechada' : 'Aberta';
  const ncTubosIncluidos = nc => ((nc && nc.tubos) || []).filter(t => t && t.incluir !== false);
  const ncQuantidade = nc => ncTubosIncluidos(nc).length;
  /* Migração sem apagar: NC antiga do PWA (tubo único, critério obrigatório,
     Nº UIM) vira a estrutura nova; o Nº UIM sai, o resto é preservado. */
  function normalizeNC(raw) {
    raw = raw || {};
    const nc = Object.assign({}, raw);
    delete nc.numeroUIM; delete nc.criterioDocumento;
    const tubos = Array.isArray(raw.tubos) ? raw.tubos.map(t => ({
      numero: txt(t && t.numero),
      localizacao_pql: txt(t && (t.localizacao_pql || t.localizacao || t.pql)),
      incluir: !t || t.incluir !== false }))
      : (txt(raw.tubo) ? [{ numero: txt(raw.tubo), localizacao_pql: '', incluir: true }] : []);
    const fotos = (Array.isArray(raw.fotos) ? raw.fotos : []).slice(0, 12).map(f =>
      typeof f === 'string' ? { src: f, legenda: '', associacao: '' }
        : { src: (f && (f.src || f.dataUrl)) || '', legenda: txt(f && f.legenda),
            associacao: txt(f && f.associacao),
            ...(f && f.fotoId ? { fotoId: String(f.fotoId) } : {}) })
      .filter(f => f.src || f.fotoId);
    Object.assign(nc, {
      id: raw.id || '', numero: /^NC-\d{4}-\d+$/.test(txt(raw.numero)) ? txt(raw.numero) : '',
      classificacao: NC_CLASSIFICACOES[raw.classificacao] ? raw.classificacao : 'nao_resolvida_nc',
      severidade: ncNivelValido(raw.severidade), ocorrencia: ncNivelValido(raw.ocorrencia),
      deteccao: ncNivelValido(raw.deteccao),
      titulo: txt(raw.titulo), data: txt(raw.data), turno: txt(raw.turno),
      inicio: txt(raw.inicio || raw.turnoInicio), fim: txt(raw.fim || raw.turnoFim),
      area: txt(raw.area), areaId: raw.areaId || '', planta: txt(raw.planta), plantaId: raw.plantaId || '',
      plantaLabel: raw.plantaLabel || rotuloPlanta(raw), posto: txt(raw.posto), postoId: raw.postoId || '',
      tipoPosto: raw.tipoPosto || tipoPosto(raw), supervisor: txt(raw.supervisor),
      verificador: txt(raw.verificador), projeto: txt(raw.projeto), cliente: txt(raw.cliente),
      dimensoes: txt(raw.dimensoes), item: txt(raw.item),
      valor_medido: txt(raw.valor_medido || raw.valor), unidade: txt(raw.unidade),
      descricao_evento: txt(raw.descricao_evento || raw.descricao),
      requisito_referencia: txt(raw.requisito_referencia || raw.criterioDocumento),
      evidencias: txt(raw.evidencias), tubos, fotos,
      disposicao: txt(raw.disposicao), acao_imediata: txt(raw.acao_imediata || raw.acaoImediata),
      responsavel: txt(raw.responsavel), shiftLeader: txt(raw.shiftLeader),
      status: raw.status === 'fechada' ? 'fechada' : 'aberta',
      origemReportId: raw.origemReportId || raw.origem_client_id || '',
      turnoId: raw.turnoId || '', postoReportId: raw.postoReportId || '',
      situacaoTubo: txt(raw.situacaoTubo), resultadoItem: txt(raw.resultadoItem)
    });
    if (nc.classificacao !== 'nao_resolvida_nc') nc.responsavel = '';
    nc.quantidade = ncQuantidade(nc);
    return nc;
  }
  function proximoNumeroNC(ncs, ano) {
    let maior = 0;
    (ncs || []).forEach(nc => { const m = /^NC-(\d{4})-(\d+)$/.exec(txt(nc && nc.numero));
      if (m && +m[1] === ano) maior = Math.max(maior, +m[2]); });
    return 'NC-' + ano + '-' + String(maior + 1).padStart(3, '0');
  }
  function ensureNumeroNC(nc, ncs) {
    nc = normalizeNC(nc);
    if (!nc.numero) nc.numero = proximoNumeroNC(ncs,
      +(txt(nc.data).slice(0, 4)) || new Date().getFullYear());
    return nc;
  }
  /* Nasce do item Não conforme: agrupa todos os tubos com o mesmo item,
     sugere título/descrição e reabre a NC já vinculada (sem duplicar). */
  function ncFromReport(r, tubo, item, existentes) {
    r = r || {}; tubo = tubo || {};
    const parametros = ehParametros(r);
    const doTubo = (tubo.checklist || []).filter(c => c.status === 'nao_conforme');
    const escolhido = item && txt(item.nome) ? item
      : (doTubo[0] || (parametros ? parametrosDe(r).find(c => c.status === 'nao_conforme') : null) || {});
    const nomeItem = txt(escolhido.nome);
    if (nomeItem && r.id) {
      const vinculada = (existentes || []).map(normalizeNC).find(nc =>
        nc.origemReportId === r.id && nc.item === nomeItem &&
        (parametros || !txt(tubo.numero) ||
          ncTubosIncluidos(nc).some(t => txt(t.numero) === txt(tubo.numero))));
      if (vinculada) return vinculada;
    }
    let tubos = [];
    if (!parametros && nomeItem)
      tubos = (r.tubos || []).filter(t => (t.checklist || []).some(c =>
        txt(c.nome) === nomeItem && c.status === 'nao_conforme'))
        .map(t => ({ numero: txt(t.numero), localizacao_pql: '', incluir: true }));
    if (!tubos.length && !parametros && txt(tubo.numero))
      tubos = [{ numero: txt(tubo.numero), localizacao_pql: '', incluir: true }];
    const numeros = tubos.map(t => t.numero).filter(Boolean);
    const escolhidoCalc = aplicarCalculosChecklist([escolhido])[0] || escolhido;
    const valorTxt = txt(escolhidoCalc.valor)
      ? valorExibicao(escolhidoCalc) + (!resumoMedicoes(escolhidoCalc) && txt(escolhidoCalc.unidade) ? ' ' + txt(escolhidoCalc.unidade) : '') +
        (textoFaixa(escolhidoCalc) ? ' (' + textoFaixa(escolhidoCalc) + ')' : '') +
        (alertaFaixaTexto(escolhidoCalc) ? ' — ' + alertaFaixaTexto(escolhidoCalc) : '') : '';
    const descricao = nomeItem
      ? 'Durante a verificação em ' + [txt(r.planta), txt(r.area)].filter(Boolean).join(' — ') +
        ', no posto ' + txt(r.posto) + ', foi identificado o item ' + nomeItem + ' não conforme' +
        (valorTxt ? ' (valor medido: ' + valorTxt + ')' : '') +
        (numeros.length ? (numeros.length === 1 ? ' no tubo ' : ' nos tubos ') + numeros.join(', ') : '') + '.'
      : txt(tubo.motivo);
    const fotos = (r.fotos || []).filter(f => {
      const assoc = txt(f && f.associacao) + ' ' + txt(f && f.legenda);
      return assoc.trim() && ((nomeItem && assoc.includes(nomeItem)) ||
        numeros.some(n => assoc.includes(n)));
    }).slice(0, 12);
    return normalizeNC({
      id: '', numero: '', classificacao: 'nao_resolvida_nc', status: 'aberta',
      data: r.data || '', turno: txt(r.turno), inicio: r.turnoInicio || '', fim: r.turnoFim || '',
      area: r.area || '', areaId: r.areaId || '', planta: r.planta || '', plantaId: r.plantaId || '',
      plantaLabel: rotuloPlanta(r), posto: r.posto || '', postoId: r.postoId || '',
      tipoPosto: tipoPosto(r), supervisor: r.supervisor || '', verificador: r.verificador || '',
      projeto: r.projeto || '', cliente: r.cliente || '', dimensoes: r.dimensoes || '',
      titulo: nomeItem ? nomeItem + ' não conforme — ' + txt(r.posto) +
        (txt(r.area) ? ' (' + txt(r.area) + ')' : '') : '',
      item: nomeItemAtual(nomeItem), valor_medido: valorExibicao(escolhidoCalc) +
        (textoFaixa(escolhidoCalc) ? ' (' + textoFaixa(escolhidoCalc) + ')' : ''), unidade: txt(escolhidoCalc.unidade),
      resultadoItem: escolhido.status ? labelStatus(escolhido.status) : '',
      descricao_evento: descricao, requisito_referencia: '', tubos, fotos,
      disposicao: txt(tubo.motivo), acao_imediata: '', responsavel: '',
      shiftLeader: r.shiftLeader || '', origemReportId: r.id || '',
      turnoId: r.turnoId || '', postoReportId: r.postoReportId || r.id || '',
      situacaoTubo: txt(tubo.situacao)
    });
  }
  function validateNC(nc0) {
    const nc = normalizeNC(nc0), erros = [];
    if (!txt(nc.titulo)) erros.push('Informe o título da não conformidade (obrigatório).');
    return erros;
  }
  /* Resumo p/ copiar (sistema oficial) e WhatsApp — sem Nº UIM. */
  function ncText(nc0, whatsapp) {
    const nc = normalizeNC(nc0), b = whatsapp ? '*' : '', L = [];
    L.push(b + (nc.numero || 'Não conformidade') + ' — ' + ncClassificacaoRotulo(nc) +
      ' — ' + ncStatusRotulo(nc) + b);
    L.push(b + 'Título:' + b + ' ' + nc.titulo);
    L.push(b + 'Área / ' + rotuloPlanta(nc) + ' / Posto:' + b + ' ' +
      [nc.area, nc.planta, nc.posto].filter(Boolean).join(' / '));
    if (nc.projeto || nc.cliente || nc.dimensoes)
      L.push(b + 'Projeto:' + b + ' ' + nc.projeto + ' | ' + b + 'Cliente:' + b + ' ' +
        nc.cliente + ' | ' + b + 'Dimensões:' + b + ' ' + nc.dimensoes);
    L.push(b + 'Data:' + b + ' ' + dataBR(nc.data) +
      (nc.turno ? ' · Turno ' + nc.turno : '') +
      (nc.inicio || nc.fim ? ' · ' + nc.inicio + '–' + nc.fim : '') +
      (nc.verificador ? ' · ' + b + 'Verificador:' + b + ' ' + nc.verificador : ''));
    if (nc.item) L.push(b + 'Item:' + b + ' ' + nc.item +
      (nc.valor_medido ? ' · Valor medido: ' + nc.valor_medido +
        (nc.unidade ? ' ' + nc.unidade : '') : ''));
    const niveis = NC_DIMENSOES.filter(d => nc[d.chave])
      .map(d => d.rotulo + ': ' + nc[d.chave]);
    if (niveis.length) L.push(niveis.join(' · '));
    if (nc.descricao_evento) L.push(b + 'Descrição do evento:' + b + ' ' + nc.descricao_evento);
    if (nc.requisito_referencia)
      L.push(b + 'Requisito violado / referência:' + b + ' ' + nc.requisito_referencia);
    const incluidos = ncTubosIncluidos(nc);
    L.push(b + 'Tubo(s) afetado(s) (' + incluidos.length + '):' + b + ' ' +
      (incluidos.length ? incluidos.map(t => (t.numero || '[sem número]') +
        (t.localizacao_pql ? ' (' + t.localizacao_pql + ')' : '')).join(', ')
        : 'nenhum (quantidade 0).'));
    if (nc.disposicao) L.push(b + 'Disposição:' + b + ' ' + nc.disposicao);
    if (nc.acao_imediata) L.push(b + 'Ação imediata:' + b + ' ' + nc.acao_imediata);
    if (nc.classificacao === 'nao_resolvida_nc' && nc.responsavel)
      L.push(b + 'Responsável:' + b + ' ' + nc.responsavel);
    if (nc.fotos.length) L.push(b + 'Fotos de evidência:' + b + ' ' + nc.fotos.length);
    L.push(b + 'Status:' + b + ' ' + ncStatusRotulo(nc));
    L.push('', 'Documento gerado pelo DPV — Digitalização do Processo de Verificação, desenvolvido por Gustavo Thomazzo Garcia.');
    return L.join('\n');
  }
  /* Modelo do PDF da NC no padrão flash report (cabeçalho, quadro, cartões,
     seções numeradas, tabela de tubos com PQL, assinatura, fotos). */
  function ncModel(nc0) {
    const nc = normalizeNC(nc0), minor = nc.classificacao === 'resolvida_minor';
    const turno = [nc.turno ? 'Turno ' + nc.turno : '',
      (nc.inicio || nc.fim) ? nc.inicio + '–' + nc.fim : ''].filter(Boolean).join(' · ');
    const campos = [['Número:', nc.numero || '—'],
      ['Classificação:', ncClassificacaoRotulo(nc)], ['Título:', nc.titulo || '[sem título]'],
      ['Área:', nc.area], [rotuloPlanta(nc) + ':', nc.planta], ['Posto:', nc.posto]];
    [['Projeto:', nc.projeto], ['Cliente:', nc.cliente],
     ['Dimensões Nominais:', nc.dimensoes]].forEach(([k, v]) => { if (txt(v)) campos.push([k, v]); });
    campos.push(['Data / turno:', [dataBR(nc.data), turno].filter(Boolean).join(' · ')]);
    if (nc.verificador) campos.push(['Verificador:', nc.verificador]);
    if (nc.item) campos.push(['Item:', nc.item + (nc.valor_medido
      ? ' · Valor medido: ' + nc.valor_medido + (nc.unidade ? ' ' + nc.unidade : '') : '')]);
    const niveis = NC_DIMENSOES.filter(d => nc[d.chave])
      .map(d => d.rotulo + ': ' + nc[d.chave]);
    if (niveis.length) campos.push(['Avaliação:', niveis.join(' · ')]);
    return { tipo: 'nc', titulo: 'NÃO CONFORMIDADE', numero: nc.numero,
      subtitulo: 'DPV — Digitalização do Processo de Verificação',
      data: dataBR(nc.data), turno, campos,
      status: [
        { rotulo: 'CLASSIFICAÇÃO', valor: ncClassificacaoRotulo(nc), tom: minor ? 'verde' : 'vermelho' },
        { rotulo: 'STATUS', valor: ncStatusRotulo(nc), tom: nc.status === 'fechada' ? 'verde' : 'vermelho' },
        { rotulo: 'TUBOS AFETADOS', valor: String(nc.quantidade), tom: nc.quantidade ? 'vermelho' : 'verde' }],
      descricao: nc.descricao_evento, requisito: nc.requisito_referencia,
      tubos: ncTubosIncluidos(nc).map(t => ({ numero: t.numero || '[sem número]',
        localizacao: t.localizacao_pql || '—' })),
      quantidade: nc.quantidade, disposicao: nc.disposicao, acaoImediata: nc.acao_imediata,
      responsavel: minor ? '' : nc.responsavel, statusRotulo: ncStatusRotulo(nc),
      assinatura: nc.verificador,
      fotos: nc.fotos.map((f, i) => ({ src: f.src,
        legenda: 'Foto ' + (i + 1) + (f.legenda ? ' — ' + f.legenda : '') })) };
  }
  /* Bloco de NC da Consulta e Análise. */
  function summarizeNCs(ncs) {
    const lista = (ncs || []).map(normalizeNC);
    const s = { total: lista.length, abertas: 0, fechadas: 0, resolvidasMinor: 0,
      naoResolvidas: 0, porItem: {}, porSeveridade: {}, porOcorrencia: {}, porDeteccao: {} };
    lista.forEach(nc => {
      if (nc.status === 'fechada') s.fechadas++; else s.abertas++;
      if (nc.classificacao === 'resolvida_minor') s.resolvidasMinor++; else s.naoResolvidas++;
      if (nc.item) { const k = (nc.posto ? nc.posto + ' · ' : '') + nc.item;
        s.porItem[k] = s.porItem[k] || { total: 0, abertas: 0 };
        s.porItem[k].total++; if (nc.status !== 'fechada') s.porItem[k].abertas++; }
      NC_DIMENSOES.forEach(d => { if (nc[d.chave]) {
        const alvo = d.chave === 'severidade' ? s.porSeveridade
          : d.chave === 'ocorrencia' ? s.porOcorrencia : s.porDeteccao;
        alvo[nc[d.chave]] = (alvo[nc[d.chave]] || 0) + 1; } });
    });
    return s;
  }

  /* ---------- Relatório / e-mail padrão flash report ---------- */
  const escHtml = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  /* Resumo em frase única: usa o resumo escrito (1ª frase) ou gera das contagens. */
  function resumoFrase(r) {
    r = r || {};
    const escrito = txt(r.resumo).replace(/\s+/g, ' ');
    if (escrito) { const protegido = escrito.replace(/\b(Rev|Fáb|Fab|Sr|Dr|nº|etc)\./gi, '$1\u0001'); const m = protegido.match(/^.*?[.!?](?=\s|$)/); return m ? m[0].split('\u0001').join('.') : escrito; }
    const tubos = ehParametros(r) ? [] : (r.tubos || []), recs = r.recebimentos || [], partes = [];
    const params = ehParametros(r) ? parametrosVisiveis(r) : [];
    if (params.length) { const porP = {}; params.forEach(c => { const k = c.status ? labelStatus(c.status).toLowerCase() : 'com valor'; porP[k] = (porP[k] || 0) + 1; });
      partes.push(plural(params.length, 'parâmetro verificado', 'parâmetros verificados') + ': ' + Object.entries(porP).map(([k, v]) => v + ' ' + k).join(', ')); }
    if (tubos.length) { const por = {}; tubos.forEach(t => por[t.situacao || 'Sem situação'] = (por[t.situacao || 'Sem situação'] || 0) + 1);
      partes.push(plural(tubos.length, 'tubo verificado', 'tubos verificados') + ': ' +
        Object.entries(por).map(([k, v]) => v + ' ' + k.toLowerCase()).join(', ')); }
    if (recs.length) { const por = {}; recs.forEach(x => por[x.resultado || 'Sem resultado'] = (por[x.resultado || 'Sem resultado'] || 0) + 1);
      partes.push(plural(recs.length, 'recebimento', 'recebimentos') + ': ' +
        Object.entries(por).map(([k, v]) => v + ' ' + k.toLowerCase()).join(', ')); }
    return partes.length ? partes.join('; ') + '.' : (ehParametros(r) ? 'Sem parâmetros lançados neste report.' : 'Sem tubos ou recebimentos lançados neste report.');
  }
  function tubosPorSituacao(r) {
    const tubos = (r && r.tubos) || [], grupos = [];
    SITUACOES.concat([...new Set(tubos.map(t => t.situacao || 'Sem situação'))].filter(x => !SITUACOES.includes(x)))
      .forEach(sit => { const lista = tubos.filter(t => (t.situacao || 'Sem situação') === sit);
        if (lista.length) grupos.push({ situacao: sit, tubos: lista }); });
    return grupos;
  }
  const asReports = rs => expandirPostos((Array.isArray(rs) ? rs : [rs]).filter(Boolean));
  function emailSubject(rs) {
    const lista = asReports(rs); if (!lista.length) return 'DPV — Flash Report';
    const r = lista[0];
    const postos = [...new Set(lista.map(x => [x.planta, x.posto].filter(Boolean).join(' / ')).filter(Boolean))].join(', ');
    return 'DPV — Flash Report — ' + (postos || r.planta || '') +
      ' — ' + (r.data || '') + ' — ' + turnoLabel(r);
  }
  /* E-mail consolidado: vários postos do turno numa prévia única, agrupado por posto. */
  function consolidatedText(rs, whatsapp, opts) {
    opts = opts || {};
    /* v40 híbrido: report do turno abre com o Geral compilado/editado e
       depois traz o bloco detalhado de cada posto. */
    if (rs && !Array.isArray(rs) && ehReportTurno(rs)) {
      const turno = normalizarReportTurno(rs);
      const listaT = expandirPostos([turno]), bT = whatsapp ? '*' : '';
      if (listaT.length <= 1 && !opts.geral)
        return listaT.length ? reportText(listaT[0], whatsapp) : '';
      const LT = [bT + 'DPV — Digitalização do Processo de Verificação' + bT, '',
        textoGeralTurno(turno, whatsapp, opts.ncs)];
      listaT.forEach((r, i) => { LT.push('', '—'.repeat(24), '',
        bT + 'Posto ' + (i + 1) + ' de ' + listaT.length + bT, '',
        reportText(r, whatsapp).split('\n').slice(1).join('\n')); });
      return LT.join('\n');
    }
    const lista = asReports(rs), b = whatsapp ? '*' : '';
    if (lista.length <= 1) return lista.length ? reportText(lista[0], whatsapp) : '';
    const L = [b + 'DPV — Digitalização do Processo de Verificação' + b,
      b + 'Flash report consolidado do turno' + b + ' — ' + (lista[0].data || '') + ' — ' + turnoLabel(lista[0]),
      b + 'Postos verificados neste turno (' + lista.length + '):' + b + ' ' + lista.map(r => [r.planta, r.posto].filter(Boolean).join(' / ')).filter(Boolean).join(', '), ''];
    lista.forEach((r, i) => { if (i) L.push('', '—'.repeat(24), '');
      L.push(reportText(r, whatsapp).split('\n').slice(1).join('\n')); });
    return L.join('\n');
  }
  /* E-mail p/ colar no Outlook/Gmail: tabelas discretas só no início e na matéria-prima;
     o restante em linhas de texto. Célula vazia fica vazia, sem tracinhos. */
  function emailHtml(rs, opts) {
    opts = opts || {};
    const lista = asReports(rs);
    const td = (v, style) => '<td style="border:1px solid #d7dee5;padding:6px 8px;' + (style || '') + '">' + escHtml(v || '') + '</td>';
    const th = v => '<th style="border:1px solid #003366;background:#003366;color:#fff;padding:6px 8px;text-align:left">' + escHtml(v) + '</th>';
    const bloco = r => {
      const H = ['<div style="font-family:Arial,Helvetica,sans-serif;color:#16202a;font-size:14px;line-height:1.5">'];
      H.push('<p style="margin:0 0 8px"><b>DPV — Digitalização do Processo de Verificação</b></p>');
      H.push('<table style="border-collapse:collapse;width:100%;max-width:760px"><tr>' +
        th('Área / ' + rotuloPlanta(r) + ' / Posto') + th('Data / Turno / Verificador') + th('Projeto') + th('Cliente / Dimensões') + '</tr><tr>' +
        td([r.area, r.planta, r.posto].filter(Boolean).join(' / ')) +
        td([r.data, turnoLabel(r), r.verificador].filter(Boolean).join(' · ')) +
        td(sectionVisible(r, 'turnoProjeto') ? r.projeto : '') +
        td(sectionVisible(r, 'turnoProjeto') ? [r.cliente, r.dimensoes].filter(Boolean).join(' · ') : '') + '</tr></table>');
      const linha = (titulo, valor) => { if (txt(valor)) H.push('<p style="margin:10px 0 0"><b>' + escHtml(titulo) + '</b><br>' +
        escHtml(valor).replace(/\n/g, '<br>') + '</p>'); };
      H.push('<p style="margin:10px 0 0"><b>Resumo</b><br>' + escHtml(resumoFrase(r)) + '</p>');
      if (sectionVisible(r, 'resumo')) linha('Descrição do posto', r.descricao);
      const mp = sectionVisible(r, 'materiaPrima') ? (r.materiasPrimas || []) : [];
      if (mp.length) H.push('<p style="margin:10px 0 4px"><b>Matérias-primas</b></p>' +
        '<table style="border-collapse:collapse;width:100%;max-width:760px"><tr>' + th('Tipo / produto') + th('Lote atual') + th('Data/hora de início') + th('Rastreabilidade (trocas de lote)') + th('Fabricante') + th('Escopo') + '</tr>' +
        mp.map(m0 => { const m = normalizarMateriaPrima(m0); return '<tr>' + td(m.tipo) + td(m.lote) + td(fmtDataHora(m.dataHoraInicio) || m.horaInicio) + td(linhaTempoMateriaPrima(m)) + td(m.fabricante) + td(m.escopo === 'posto' ? 'Do posto' : 'Geral da planta') + '</tr>'; }).join('') + '</table>');
      if (sectionVisible(r, 'inspetores') && (r.inspetores || []).length)
        H.push('<p style="margin:10px 0 4px"><b>Inspetores do posto</b></p>' +
          '<table style="border-collapse:collapse;width:100%;max-width:760px"><tr>' + th('Nome') + th('Matrícula') + '</tr>' +
          r.inspetores.map(i => '<tr>' + td(i.nome) + td(i.matricula) + '</tr>').join('') + '</table>');
      if (sectionVisible(r, 'instrumentos') && (r.instrumentos || []).length)
        H.push('<p style="margin:18px 0 4px"><b>Instrumentos do posto</b></p>' +
          '<table style="border-collapse:collapse;width:100%;max-width:760px"><tr>' + th('Nome') + th('Código') + th('Validade da calibração') + th('Status') + '</tr>' +
          r.instrumentos.map(i => '<tr>' + td(i.nome) + td(i.codigo) + td(dataBR(i.calibracao)) + td(i.situacao) + '</tr>').join('') + '</table>');
      if (sectionVisible(r, 'tubos') && ehParametros(r) && parametrosVisiveis(r).length)
        linha('Parâmetros do posto', aplicarCalculosChecklist(parametrosDe(r))
          .filter(c => paramPreenchido(c) && !ehNaoAplicavel(c)).map(c => nomeItemAtual(c.nome) +
          (valorExibicao(c) ? ': ' + valorExibicao(c) + (!resumoMedicoes(c) && txt(c.unidade) ? ' ' + txt(c.unidade) : '') : '') +
          (textoFaixa(c) ? ' (' + textoFaixa(c) + ')' : '') +
          (c.status ? ' — ' + labelStatus(c.status) : '') +
          (alertaFaixaTexto(c) ? ' — ' + alertaFaixaTexto(c) : '')).join('\n'));
      if (sectionVisible(r, 'tubos') && !ehParametros(r) && (r.tubos || []).length) {
        H.push('<p style="margin:10px 0 0"><b>Tubos (' + r.tubos.length + ')</b></p>');
        tubosPorSituacao(r).forEach(g => H.push('<p style="margin:6px 0 0"><b>' + escHtml(g.situacao) +
          ' (' + g.tubos.length + '):</b><br>' + g.tubos.map(t => escHtml(tubeLine(t))).join('<br>') + '</p>'));
      }
      if (sectionVisible(r, 'tubos') && (r.recebimentos || []).length)
        linha('Recebimentos', r.recebimentos.map(x => x.produto + (x.fornecedor ? ' | ' + x.fornecedor : '') +
          (x.lote ? ' | Lote ' + x.lote : '') + ' — ' + (x.resultado || '') + (x.motivo ? ' — Motivo: ' + x.motivo : '')).join('\n'));
      if (sectionVisible(r, 'tubos') && linhasMedicoesCalculadas(r).length)
        linha('Medições calculadas', linhasMedicoesCalculadas(r).map(l =>
          l.origem + ' — ' + l.nome + ': ' + l.valor +
          (!l.valor.includes(l.unidade) && l.unidade ? ' ' + l.unidade : '') +
          (l.faixa ? ' (' + l.faixa + ')' : '') +
          (l.status ? ' — ' + l.statusLabel : '') +
          (l.alertaFaixa ? ' — ' + l.alertaFaixa : '')).join('\n'));
      if (sectionVisible(r, 'resumo')) { linha('Impactos', r.impactos); linha('Ocorrências', r.ocorrencias);
        linha('Paradas', r.paradas); linha('Segurança', r.seguranca); linha('Pendências (passagem de turno)', r.pendencias); }
      if (sectionVisible(r, 'uim')) {
        const uim = registroUIMInfo(r);
        linha('Registro no UIM', uim.detalhe.replace(/^Registro no UIM:\s*/i, ''));
        if (uim.descricao) linha('Descrição p/ UIM', uim.descricao);
      }
      if (sectionVisible(r, 'fotos') && (r.fotos || []).length)
        H.push('<p style="margin:10px 0 0"><b>Fotos:</b> ' + r.fotos.length + ' foto(s) no PDF completo.</p>');
      H.push('<p style="margin:14px 0 0;color:#666;font-size:12px">DPV — desenvolvido por Gustavo Thomazzo Garcia.</p></div>');
      return H.join('');
    };
    if (rs && !Array.isArray(rs) && ehReportTurno(rs) && (lista.length > 1 || opts.geral)) {
      const turno = normalizarReportTurno(rs);
      const geral = geralTurnoDe(turno, opts.ncs);
      const linhaG = (titulo, valor) => txt(valor)
        ? '<p style="margin:10px 0 0"><b>' + escHtml(titulo) + '</b><br>' +
          escHtml(valor).replace(/\n/g, '<br>') + '</p>' : '';
      const uimG = registroUIMInfo({ registroUIM: geral.registroUIM });
      const blocoGeral = '<div style="font-family:Arial,Helvetica,sans-serif;color:#16202a;font-size:14px;line-height:1.5">' +
        '<p style="margin:0 0 8px"><b>DPV — Digitalização do Processo de Verificação</b></p>' +
        '<p style="margin:0"><b>Geral do turno</b> — ' + escHtml(turno.data || '') + ' — ' +
        escHtml(turnoLabel(turno)) + '<br><b>Postos verificados neste turno (' + lista.length + '):</b> ' +
        escHtml(lista.map(r => [r.planta, r.posto].filter(Boolean).join(' / ')).join(', ')) + '</p>' +
        linhaG('Resumo do turno', geral.resumo) + linhaG('Ocorrências', geral.ocorrencias) +
        linhaG('Não conformidades', geral.ncs) + linhaG('Impactos', geral.impactos) +
        linhaG('Paradas', geral.paradas) + linhaG('Segurança', geral.seguranca) +
        linhaG('Pendências (passagem de turno)', geral.pendencias) +
        linhaG('Registro no UIM', uimG.detalhe.replace(/^Registro no UIM:\s*/i, '')) +
        linhaG('Descrição p/ UIM', uimG.descricao) + '</div>';
      return blocoGeral + lista.map(bloco)
        .join('<hr style="border:0;border-top:1px solid #d7dee5;margin:18px 0">')
        .replace(/^/, '<hr style="border:0;border-top:1px solid #d7dee5;margin:18px 0">');
    }
    if (lista.length <= 1) return lista.length ? bloco(lista[0]) : '';
    return '<div style="font-family:Arial,Helvetica,sans-serif;color:#16202a"><p><b>Flash report do turno — ' + lista.length + ' posto(s) verificado(s)</b> — ' +
      escHtml(lista[0].data || '') + ' — ' + escHtml(turnoLabel(lista[0])) + '<br><b>Postos neste e-mail:</b> ' +
      escHtml(lista.map(r => [r.planta, r.posto].filter(Boolean).join(' / ')).filter(Boolean).join(', ')) + '</p></div>' +
      lista.map(bloco).join('<hr style="border:0;border-top:1px solid #d7dee5;margin:18px 0">');
  }
  /* ---------- Modelo do relatório padrão Flash Report ----------
     Mesma estrutura do PDF de referência do assistente de Flash Report:
     cabeçalho, quadro inicial, cartões de status, seções numeradas com
     quadrado colorido, tabela de matéria-prima, matriz de verificações com
     legenda/ícones, detalhe, inspetores/instrumentos, ocorrências, paradas
     e impactos, segurança, pendências, registro no UIM, fotos e assinatura ao final.
     Dados multi-planta entram nos mesmos campos; seção oculta fica fora. */
  const dataBR = iso => {
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[3] + '/' + m[2] + '/' + m[1] : txt(iso);
  };
  const bullets = texto => String(texto || '').split(/\r?\n|•/)
    .map(s => s.replace(/^[-–—\s]+/, '').trim()).filter(Boolean);
  const ehSemRegistro = texto => {
    const t = semAcento(texto).trim();
    if (!t) return true;
    return Object.values(SEM_NO_TURNO).concat(Object.values(SEM_NO_TURNO_ANTIGO),
      ['sem pendencias', 'sem pendencias.', 'sem incidentes', 'sem incidentes.'])
      .some(f => t === semAcento(f).trim());
  };
  const ABREV_CONHECIDAS = {
    'luminosidade': 'LUM', 'visual do cutback': 'CUT', 'fbe tail': 'FBE',
    'fbe tail + aco escovado': 'FBE+AE', 'angulo do chanfro': 'CHANF',
    'angulo do bisel': 'BISEL', 'limpeza interna': 'LIMP',
    'chapelona interna': 'CHAP', 'end seal tape': 'EST', 'verniz': 'VERN',
    'marcacao externa': 'MARC', 'tipagem': 'TIP', 'etiquetas': 'ETIQ',
    'visual da superficie': 'VSUP', 'visual do revestimento': 'VREV',
    'visual do jateamento': 'VJAT', 'visual da aplicacao': 'VAPL',
    'temperatura ambiente': 'TAMB', 'determinacao da ura': 'URA',
    'ponto de orvalho': 'ORV', 'delta t': 'DT', 'temperatura da superficie': 'TSUP',
    'espessura do adesivo': 'EAD', 'espessura do primer': 'EPR',
    'espessura do revestimento total': 'ERT',
    'ensaio de cloreto': 'CLOR', 'ensaio de holiday': 'HOL',
    'magnetismo residual': 'MAG', 'corpo do tubo / danos': 'CORPO',
    'cutback': 'CUT', 'bisel': 'BISEL', 'marcacoes internas': 'MINT',
    'marcacoes externas': 'MEXT', 'tampoes': 'TAMP', 'sujeira / limpeza': 'SUJ',
    'certificado / documentos': 'CERT', 'identificacao e lote': 'ID',
    'quantidade conferida': 'QTD', 'integridade da embalagem': 'EMB',
    'validade (quando aplicavel)': 'VAL', 'inspecao visual': 'VIS'
  };
  function abrevItem(nome, usadas) {
    const chave = semAcento(nome).trim();
    let base = ABREV_CONHECIDAS[chave];
    if (!base) {
      const palavras = chave.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)
        .filter(p => p && !['de','da','do','das','dos','e','a','o','em','para','com'].includes(p));
      base = (palavras.length > 1
        ? palavras.map(p => p.slice(0, 2)).join('')
        : (palavras[0] || 'item').slice(0, 5)).toUpperCase().slice(0, 6) || 'ITEM';
    }
    let abrev = base, n = 2;
    while (usadas.has(abrev)) abrev = base.slice(0, 5) + (n++);
    usadas.add(abrev);
    return abrev;
  }
  const GRUPO_TUBOS = {
    'Liberado': ['LIBERADOS', 'verde'], 'Pendente': ['PENDENTES', 'marrom'],
    'Reprovado': ['REPROVADOS', 'vermelho'], 'Sucateado': ['SUCATEADOS', 'preto'],
    'Corte de Compressão': ['CORTE DE COMPRESSÃO', 'roxo'],
    'Não acompanhado': ['NÃO ACOMPANHADOS', 'cinza'],
    'Tubo retrabalhado': ['TUBOS RETRABALHADOS', 'teal']
  };
  const ORDEM_GRUPOS = ['Liberado','Pendente','Reprovado','Sucateado','Corte de Compressão','Não acompanhado','Tubo retrabalhado'];
  const sitPlural = (sit, n) => {
    const mapa = { 'Liberado': 'liberado', 'Pendente': 'pendente', 'Reprovado': 'reprovado',
      'Sucateado': 'sucateado', 'Não acompanhado': 'não acompanhado',
      'Corte de Compressão': 'em corte de compressão', 'Tubo retrabalhado': 'retrabalhado' };
    let s = mapa[sit] || String(sit || 'sem situação').toLowerCase();
    if (n > 1 && !s.startsWith('em ')) s = s.replace(/o$/, 'os').replace(/e$/, 'es');
    return s;
  };
  function flashModel(r, opts) {
    r = r || {}; opts = opts || {};
    const completo = opts.completo !== false;
    const ncs = (opts.ncs || r.ncs || []).filter(Boolean);
    const vis = id => sectionVisible(r, id);
    const data = dataBR(r.data), turno = turnoLabel(r);
    const campos = [];
    const campo = (rotulo, valor) => { if (txt(valor)) campos.push([rotulo, txt(valor)]); };
    campo('De:', (txt(r.verificador) || 'Verificador') + ' — Verificação e Controle');
    campo(rotuloPlanta(r) === 'Planta' ? 'Planta/Área:' : rotuloPlanta(r) + ':', r.planta);
    campo('Posto:', r.posto);
    if (vis('turnoProjeto')) {
      campo('Projeto:', r.projeto); campo('Cliente:', r.cliente);
      campo('Dimensões Nominais:', r.dimensoes);
      campo('Shift Leader:', r.shiftLeader);
    }
    campo('Horário da verificação:', r.horarioVerificacao ||
      ([r.verificacaoInicio, r.verificacaoFim].filter(Boolean).join('–')));
    const parametros = vis('tubos') && ehParametros(r) ? parametrosDe(r) : [];
    const tubos = vis('tubos') && !ehParametros(r) ? (r.tubos || []) : [];
    const recs = vis('tubos') ? (r.recebimentos || []) : [];
    const pendentesTubos = tubos.filter(t => t.situacao === 'Pendente');
    const comOcorrencia = vis('resumo') && !ehSemRegistro(r.ocorrencias);
    const comPendencia = pendentesTubos.length > 0 || parametros.some(c => c.status === 'pendente') ||
      (vis('resumo') && !ehSemRegistro(r.pendencias));
    const uim = registroUIMInfo(r, ncs);
    /* verificações: matriz tubo x item, como no flash report */
    const tubosCalc = tubos.map(t => Object.assign({}, t,
      { checklist: aplicarCalculosChecklist(t.checklist || []) }));
    const itensNomes = [];
    tubosCalc.forEach(t => (t.checklist || []).forEach(c => {
      if (txt(c.nome) && !itensNomes.includes(txt(c.nome))) itensNomes.push(txt(c.nome));
    }));
    /* Coluna some quando o item é Não aplicável em todos os tubos. */
    const itensVisiveis = itensNomes.filter(nome => !tubosCalc.length || !tubosCalc.every(t => {
      const c = (t.checklist || []).find(x => txt(x.nome) === nome);
      return ehNaoAplicavel(c);
    }));
    const usadas = new Set();
    const itens = itensVisiveis.map(nome => ({ nome, abrev: abrevItem(nome, usadas) }));
    const grupos = ORDEM_GRUPOS.concat([...new Set(tubos.map(t => t.situacao || 'Sem situação'))]
      .filter(x => !ORDEM_GRUPOS.includes(x)))
      .map(sit => {
        const lista = tubosCalc.filter(t => (t.situacao || 'Sem situação') === sit);
        if (!lista.length) return null;
        const [rotulo, cor] = GRUPO_TUBOS[sit] || [String(sit).toUpperCase(), 'cinza'];
        return { situacao: sit, rotulo, cor, tubos: lista.map(t => ({
          numero: txt(t.numero), situacao: sit, motivo: txt(t.motivo),
          mesclado: (sit === 'Pendente' || sit === 'Não acompanhado') ? sit.toUpperCase() : '',
          celulas: itens.map(it => {
            const c = (t.checklist || []).find(x => txt(x.nome) === it.nome) || {};
            return ehNaoAplicavel(c) ? { status: '', valor: '', unidade: '' }
              : { status: c.status || '', valor: valorExibicao(c), unidade: txt(c.unidade),
                  faixa: textoFaixa(c), foraFaixa: !!alertaFaixaTexto(c),
                  alertaFaixa: alertaFaixaTexto(c) };
          })
        })) };
      }).filter(Boolean);
    const detalhe = [];
    tubosCalc.forEach(t => {
      const excecoes = (t.checklist || []).filter(c =>
        c.status === 'nao_conforme' || c.status === 'pendente' || alertaFaixaTexto(c));
      if (excecoes.length) excecoes.forEach(c => detalhe.push({
        tubo: txt(t.numero), item: txt(c.nome),
        status: c.status && c.status !== 'conforme' ? labelStatus(c.status)
          : 'Fora da faixa (sugere Não conforme)',
        disposicao: [alertaFaixaTexto(c) || (valorExibicao(c) ? 'Valor encontrado: ' + valorExibicao(c) +
          (!resumoMedicoes(c) && txt(c.unidade) ? ' ' + txt(c.unidade) : '') +
          (textoFaixa(c) ? ' (' + textoFaixa(c) + ')' : '') : ''),
          txt(t.motivo)]
          .filter(Boolean).join(' — ') || '—'
      }));
      else if (t.situacao && t.situacao !== 'Liberado') detalhe.push({
        tubo: txt(t.numero), item: '—', status: t.situacao,
        disposicao: txt(t.motivo) ||
          (t.situacao === 'Não acompanhado' ? 'Liberação não acompanhada, sem inspeção.'
          : t.situacao === 'Pendente' ? 'Aguardando retorno ou definição.' : '—')
      });
    });
    aplicarCalculosChecklist(parametros)
      .filter(c => c.status === 'nao_conforme' || c.status === 'pendente' || alertaFaixaTexto(c))
      .forEach(c => detalhe.push({ tubo: '—', item: txt(c.nome),
        status: c.status && c.status !== 'conforme' ? labelStatus(c.status)
          : 'Fora da faixa (sugere Não conforme)',
        disposicao: [alertaFaixaTexto(c) || (valorExibicao(c) ? 'Valor encontrado: ' + valorExibicao(c) +
          (!resumoMedicoes(c) && txt(c.unidade) ? ' ' + txt(c.unidade) : '') +
          (textoFaixa(c) ? ' (' + textoFaixa(c) + ')' : '') : '')]
          .filter(Boolean).join(' — ') || '—' }));
    const contagem = lista => {
      const por = {};
      lista.forEach(x => por[x] = (por[x] || 0) + 1);
      const partes = Object.entries(por).map(([k, v]) => v + ' ' + sitPlural(k, v));
      return partes.length > 1
        ? partes.slice(0, -1).join(', ') + ' e ' + partes[partes.length - 1]
        : (partes[0] || '');
    };
    const ocorrencias = vis('resumo') ? bullets(r.ocorrencias) : [];
    ncs.forEach(nc0 => { const nc = normalizeNC(nc0);
      const numeros = ncTubosIncluidos(nc).map(t => txt(t.numero)).filter(Boolean);
      const jaMencionada = ocorrencias.some(o => (txt(nc.numero) && o.includes(txt(nc.numero))) ||
        (numeros.length && numeros.every(n => o.includes(n)) && txt(nc.item) && o.includes(txt(nc.item))));
      if (jaMencionada) return;
      ocorrencias.push('Não conformidade' + (txt(nc.numero) ? ' ' + txt(nc.numero) : '') +
      ' (' + ncClassificacaoRotulo(nc) + ', ' + ncStatusRotulo(nc).toLowerCase() + ')' +
      (txt(nc.titulo) ? ' — ' + txt(nc.titulo) : txt(nc.item) ? ' — ' + txt(nc.item) : '') +
      (numeros.length ? ' — tubo(s) ' + numeros.join(', ') : nc.tipoPosto === 'parametros' ? ' — parâmetro do posto' : '') +
      (txt(nc.disposicao) ? ': ' + txt(nc.disposicao) : '') + '.');
    });
    const paradasImpactos = [];
    if (vis('resumo')) {
      if (!ehSemRegistro(r.paradas)) paradasImpactos.push(...bullets(r.paradas));
      if (!ehSemRegistro(r.impactos)) paradasImpactos.push(...bullets(r.impactos));
      if (!paradasImpactos.length) {
        const presets = [r.paradas, r.impactos].filter(v => txt(v) && ehSemRegistro(v));
        paradasImpactos.push(presets.length ? presets.map(v => txt(v)).join(' ')
          : 'Não preenchido.');
      }
    }
    const pendencias = vis('resumo') ? bullets(r.pendencias) : [];
    if (pendentesTubos.length && !pendencias.some(p =>
        pendentesTubos.some(t => p.includes(txt(t.numero)))))
      pendencias.push('Tubos pendentes aguardando retorno: ' +
        pendentesTubos.map(t => txt(t.numero)).join(', ') + '.');
    const fotos = (completo && vis('fotos') ? (r.fotos || []) : []).map((f, i) => ({
      src: typeof f === 'string' ? f : (f.src || f.dataUrl || ''),
      legenda: 'Foto ' + (i + 1) + ((f && f.legenda) ? ' — ' + f.legenda : '')
    })).filter(f => f.src);
    return {
      titulo: 'FLASH REPORT', subtitulo: 'Verificação e Controle',
      data, turno, campos,
      status: [
        ...(vis('resumo') ? [
          { rotulo: 'OCORRÊNCIAS', valor: comOcorrencia ? 'Com ocorrência' : 'Sem ocorrências',
            tom: comOcorrencia ? 'vermelho' : 'verde' },
          { rotulo: 'PENDÊNCIAS', valor: comPendencia ? 'Com pendências' : 'Sem pendências',
            tom: comPendencia ? 'marrom' : 'verde' }
        ] : []),
        ...(vis('uim') ? [{ rotulo: 'REGISTRO NO UIM', valor: uim.texto, tom: uim.tom }] : [])
      ],
      resumo: vis('resumo') ? (txt(r.resumo) || resumoFrase(r)) : '',
      materiaPrima: vis('materiaPrima') ? (r.materiasPrimas || []).map(m0 => { const m = normalizarMateriaPrima(m0); return {
        tipo: txt(m.tipo), lote: txt(m.lote), fabricante: txt(m.fabricante),
        horaInicio: fmtDataHora(m.dataHoraInicio) || m.horaInicio,
        dataHoraInicio: m.dataHoraInicio, historicoLotes: m.historicoLotes, trocasLote: m.trocasLote,
        rastreabilidade: linhaTempoMateriaPrima(m),
        escopo: m.escopo === 'posto' ? 'Do posto' : 'Geral da planta', obs: txt(m.obs),
        dataSistema: txt(m.dataSistema || m.data)
      }; }) : [],
      verificacoes: vis('tubos') ? {
        posto: txt(r.posto), tipo: tipoPosto(r), itens, grupos, detalhe,
        parametros: aplicarCalculosChecklist(parametros).filter(c => !ehNaoAplicavel(c))
          .map(c => ({ nome: nomeItemAtual(c.nome), valor: valorExibicao(c),
          unidade: txt(c.unidade), status: c.status || '',
          statusLabel: c.status ? labelStatus(c.status) : '',
          faixa: textoFaixa(c), foraFaixa: !!alertaFaixaTexto(c),
          alertaFaixa: alertaFaixaTexto(c) })),
        linha: ehParametros(r)
          ? (parametrosVisiveis(r).length
            ? plural(parametrosVisiveis(r).length, 'parâmetro verificado', 'parâmetros verificados') +
              ' de ' + parametros.filter(c => !ehNaoAplicavel(c)).length + ': ' +
              contagem(parametrosVisiveis(r).map(c => c.status ? labelStatus(c.status) : 'Com valor')) + '.'
            : 'Nenhum parâmetro lançado neste report.')
          : tubos.length
          ? plural(tubos.length, 'tubo registrado', 'tubos registrados') + ': ' +
            contagem(tubos.map(t => t.situacao || 'Sem situação')) + '.'
          : recs.length
            ? plural(recs.length, 'recebimento registrado', 'recebimentos registrados') + ': ' +
              contagem(recs.map(x => x.resultado || 'Sem resultado')) + '.'
            : 'Nenhum tubo ou recebimento registrado neste report.',
        medicoesCalculadas: linhasMedicoesCalculadas(r),
        recebimentos: recs.map(x => ({
          produto: txt(x.produto), fornecedor: txt(x.fornecedor), lote: txt(x.lote),
          quantidade: txt(x.quantidade), certificado: txt(x.certificado),
          resultado: txt(x.resultado), motivo: txt(x.motivo)
        }))
      } : null,
      inspetores: vis('inspetores') ? (r.inspetores || []).map(i => ({
        nome: txt(i.nome), matricula: txt(i.matricula)
      })).filter(i => i.nome || i.matricula) : [],
      instrumentos: vis('instrumentos') ? (r.instrumentos || []).map(i => ({
        nome: txt(i.nome), codigo: txt(i.codigo),
        validadeCalibracao: dataBR(i.calibracao), status: txt(i.situacao)
      })).filter(i => i.nome || i.codigo) : [],
      descricao: vis('resumo') ? bullets(r.descricao) : [],
      ocorrencias, paradasImpactos,
      seguranca: vis('resumo') ? bullets(r.seguranca) : [],
      pendencias, registroUIM: uim, uimDetalhe: vis('uim') ? uim.detalhe : '',
      uimDescricao: vis('uim') ? uim.descricao : '', uimTom: uim.tom, uimStatus: uim.status,
      assinatura: txt(r.verificador), fotos,
      fotosTotal: vis('fotos') ? (r.fotos || []).length : 0, completo
    };
  }

  /* ---------- Checklist do posto: escrever ou importar (local, sem rede) ----------
     Modelo simples de colunas: Item;Unidade (unidade opcional).
     Aceita uma inspeção por linha, separada por ; | ou tabulação. */
  const chaveItem = nome => semAcento(nome).trim().replace(/\s+/g, ' ');
  function limparItemChecklist(nome, unidade, faixaMin, faixaMax) {
    nome = txt(nome).replace(/^[-•*\d.)\s]+/, '').trim();
    unidade = txt(unidade);
    if (!nome || /^(item|inspe[cç][aã]o|checklist|nome)$/i.test(nome)) return null;
    if (/^(unidade|unid\.?)$/i.test(unidade)) unidade = '';
    nome = nomeItemAtual(nome);
    const itemLimpo = { nome, unidade, ...(ehEspessura12(nome) ? { medicoes: 12 } : {}) };
    if (parseNumero(faixaMin) !== null) itemLimpo.faixaMin = String(faixaMin).trim();
    else if (ehDeltaT(nome)) itemLimpo.faixaMin = String(DELTA_T_MINIMO);
    if (parseNumero(faixaMax) !== null) itemLimpo.faixaMax = String(faixaMax).trim();
    return itemLimpo;
  }
  function parseChecklistText(texto) {
    const itens = [], vistos = new Set();
    String(texto || '').replace(/^\uFEFF/, '').split(/\r?\n/).forEach(linha => {
      linha = linha.trim(); if (!linha) return;
      const partes = linha.split(/\t|;|\|/).map(x => x.trim());
      /* CSV com vírgula só quando há exatamente 2 partes e a 2ª parece unidade curta */
      let nome = partes[0], unidade = partes[1] || '';
      if (partes.length === 1 && linha.includes(',')) {
        const c = linha.split(',').map(x => x.trim());
        if (c.length === 2 && c[1].length <= 20) { nome = c[0]; unidade = c[1]; }
      }
      const it = limparItemChecklist(nome, unidade, partes[2], partes[3]);
      if (it && !vistos.has(chaveItem(it.nome))) { vistos.add(chaveItem(it.nome)); itens.push(it); }
    });
    return garantirDeltaT(itens).itens;
  }
  function itensDeLinhasPlanilha(linhas) {
    const itens = [], vistos = new Set();
    (linhas || []).forEach(cols => {
      if (!cols || !cols.length) return;
      const it = limparItemChecklist(cols[0], cols[1] || '', cols[2], cols[3]);
      if (it && !vistos.has(chaveItem(it.nome))) { vistos.add(chaveItem(it.nome)); itens.push(it); }
    });
    return garantirDeltaT(itens).itens;
  }
  /* Mescla sem duplicar (ignora maiúsculas/acentos/espaços); existente prevalece. */
  /* opcoes.atualizarFaixa=false (pacote oficial): faixa do aparelho prevalece,
     pacote só preenche faixa vazia. Importação direta atualiza a faixa. */
  function mergeChecklist(existentes, novos, opcoes) {
    const out = (existentes || []).map(i => ({ nome: nomeItemAtual(i.nome), unidade: txt(i.unidade),
      ...(qtdMedicoesItem(i) ? { medicoes: qtdMedicoesItem(i) } : {}),
      ...faixaFields(i) })).filter(i => i.nome);
    let adicionados = 0, duplicados = 0, faixasAtualizadas = 0;
    (novos || []).forEach(i => {
      const it = limparItemChecklist(i && i.nome, i && i.unidade, i && i.faixaMin, i && i.faixaMax);
      if (!it) return;
      const existente = out.find(x => chaveItem(x.nome) === chaveItem(it.nome));
      if (existente) {
        duplicados++;
        ['faixaMin', 'faixaMax'].forEach(k => {
          if (it[k] === undefined) return;
          if (!opcoes || opcoes.atualizarFaixa !== false || existente[k] === undefined) {
            if (existente[k] !== it[k]) { existente[k] = it[k]; faixasAtualizadas++; }
          }
        });
        return;
      }
      out.push(it); adicionados++;
    });
    const comDelta = garantirDeltaT(out);
    if (comDelta.adicionado) adicionados++;
    return { itens: comDelta.itens, adicionados, duplicados, faixasAtualizadas };
  }
  /* XLSX local: extrai textos/linhas do XML da planilha (sem biblioteca externa). */
  const desescaparXml = t => String(t || '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');
  function extrairSharedStrings(xml) {
    const out = [];
    String(xml || '').replace(/<si\b[^>]*>([\s\S]*?)<\/si>/g, (m, dentro) => {
      const partes = [];
      dentro.replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g, (mm, t) => { partes.push(desescaparXml(t)); return mm; });
      out.push(partes.join('')); return m;
    });
    return out;
  }
  function extrairLinhasPlanilha(xml, shared) {
    const linhas = [];
    String(xml || '').replace(/<row\b[^>]*>([\s\S]*?)<\/row>/g, (m, dentro) => {
      const cols = [];
      dentro.replace(/<c\b([^>]*)>([\s\S]*?)<\/c>|<c\b([^>]*)\/>/g, (mm, attrs, conteudo) => {
        attrs = attrs || '';
        const ref = (attrs.match(/\br="([A-Z]+)\d+"/) || [])[1] || '';
        let idx = 0; for (const ch of ref) idx = idx * 26 + (ch.charCodeAt(0) - 64);
        idx = Math.max(0, idx - 1);
        const tipo = (attrs.match(/\bt="([^"]+)"/) || [])[1] || '';
        let valor = '';
        if (conteudo) {
          if (tipo === 'inlineStr') {
            const partes = [];
            conteudo.replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g, (x, t) => { partes.push(desescaparXml(t)); return x; });
            valor = partes.join('');
          } else {
            const v = (conteudo.match(/<v>([\s\S]*?)<\/v>/) || [])[1] || '';
            valor = tipo === 's' ? ((shared || [])[+v] || '') : desescaparXml(v);
          }
        }
        cols[idx] = txt(valor); return mm;
      });
      if (cols.some(c => txt(c))) linhas.push(cols.map(c => c || ''));
      return m;
    });
    return linhas;
  }
  /* ---------- Fotos fora do JSON (IndexedDB) ----------
     Em memória a foto continua {fotoId, src(data URL), legenda}: relatório,
     PDF e backup não mudam. Ao persistir, o src das fotos já confirmadas no
     IndexedDB sai do JSON do localStorage (fica só a referência fotoId);
     na abertura, hidratarFotos devolve o src. Sem IndexedDB, nada é
     extraído e tudo continua como antes (fallback localStorage). */
  const cloneJson = x => JSON.parse(JSON.stringify(x == null ? null : x));
  function recipientesFotos(db) {
    if (!db || typeof db !== 'object') return [];
    const bases = [db.rascunho].concat(db.reports || [], db.ncs || [], [db.ncRascunho],
        (db.lixeira || []).map(x => x && x.item));
    const out = [];
    bases.forEach(r => {
      if (!r) return;
      if (Array.isArray(r.fotos)) out.push(r);
      (r.postos || []).forEach(postoR => {
        if (postoR && Array.isArray(postoR.fotos)) out.push(postoR);
      });
    });
    return out;
  }
  function fotoComoObjeto(f) {
    if (typeof f === 'string') return { src: f, legenda: '' };
    const o = { src: (f && (f.src || f.dataUrl)) || '', legenda: txt(f && f.legenda) };
    if (f && f.fotoId) o.fotoId = String(f.fotoId);
    if (f && f.associacao) o.associacao = txt(f.associacao);
    return o;
  }
  /* Garante fotoId em toda foto com src e devolve as únicas {id, src} p/ gravar. */
  function registrarFotos(db, gerarId) {
    const unicas = new Map();
    recipientesFotos(db).forEach(r => {
      r.fotos = r.fotos.map(f0 => {
        const f = fotoComoObjeto(f0);
        if (f.src && !f.fotoId && gerarId) f.fotoId = String(gerarId());
        if (f.fotoId && f.src && !unicas.has(f.fotoId)) unicas.set(f.fotoId, f.src);
        return f;
      }).filter(f => f.src || f.fotoId);
    });
    return [...unicas.entries()].map(([id, src]) => ({ id, src }));
  }
  function coletarIdsFotos(db) {
    const ids = new Set();
    recipientesFotos(db).forEach(r => r.fotos.forEach(f0 => {
      const f = fotoComoObjeto(f0); if (f.fotoId) ids.add(f.fotoId);
    }));
    return [...ids];
  }
  /* Cópia p/ persistir: src removido só das fotos confirmadas fora do JSON.
     Foto ainda não confirmada continua inline — nunca se perde evidência. */
  function extrairFotosParaPersistir(db, idsConfirmados) {
    const copia = cloneJson(db) || {};
    const ok = idsConfirmados instanceof Set ? idsConfirmados : new Set(idsConfirmados || []);
    recipientesFotos(copia).forEach(r => {
      r.fotos = r.fotos.map(f0 => {
        const f = fotoComoObjeto(f0);
        if (f.fotoId && ok.has(f.fotoId)) f.src = '';
        return f;
      });
    });
    return copia;
  }
  function hidratarFotos(db, mapa) {
    let hidratadas = 0; const faltando = [];
    recipientesFotos(db).forEach(r => {
      r.fotos = r.fotos.map(f0 => {
        const f = fotoComoObjeto(f0);
        if (!f.src && f.fotoId) {
          if (mapa && mapa[f.fotoId]) { f.src = mapa[f.fotoId]; hidratadas++; }
          else if (!faltando.includes(f.fotoId)) faltando.push(f.fotoId);
        }
        return f;
      });
    });
    return { hidratadas, faltando };
  }
  const bytesDataUrl = src => Math.round(String(src || '').length * 0.75);
  function estimarEspaco(o) {
    o = o || {};
    const jsonBytes = +o.jsonBytes || 0, fotosBytes = +o.fotosBytes || 0;
    const total = jsonBytes + fotosBytes;
    const quota = +o.quota || 0, uso = +o.uso || 0;
    let percentual = null, nivel = 'ok';
    if (quota > 0) {
      percentual = Math.min(100, Math.round(100 * Math.max(uso, total) / quota));
      nivel = percentual >= 90 ? 'critico' : percentual >= 75 ? 'atencao' : 'ok';
    }
    /* O JSON continua no localStorage (~5 MB): mesmo com fotos fora,
       ele sozinho não pode encostar no teto. */
    if (jsonBytes >= 4 * 1024 * 1024) nivel = 'critico';
    else if (jsonBytes >= 3 * 1024 * 1024 && nivel === 'ok') nivel = 'atencao';
    if (o.modoFotos !== 'indexeddb' && total >= 4 * 1024 * 1024) nivel = 'critico';
    else if (o.modoFotos !== 'indexeddb' && total >= 3 * 1024 * 1024 && nivel === 'ok') nivel = 'atencao';
    return { jsonBytes, fotosBytes, total, quota, percentual, nivel,
      aviso: nivel === 'critico'
        ? 'Espaço quase cheio neste aparelho: exporte o backup e apague reports antigos com fotos.'
        : nivel === 'atencao'
          ? 'Espaço enchendo neste aparelho: vale exportar o backup em breve.'
          : '' };
  }

  /* ---------- v37: plantas/locais editáveis em todas as áreas ----------
     Adicionar/renomear/remover planta (ou Pátio/Berço/PQL, Local de
     recebimento) vale p/ qualquer setor — inclusive OCTG, cuja definição
     (Fábrica 06, SCON 1/2) pode ser ajustada. Remover só tira a
     planta da estrutura atual: reports/NCs antigos são registros à parte
     (nome já gravado) e nunca são apagados aqui. Planta com postos exige
     confirmação explícita, p/ não apagar postos/checklists sem aviso. */
  const chavePlanta = s => slug(s);
  function acharArea(estrutura, areaId) {
    return (estrutura || []).find(ar => ar && ar.id === areaId) || null;
  }
  function adicionarPlanta(estrutura, areaId, nome, gerarId) {
    const ar = acharArea(estrutura, areaId);
    if (!ar) return { ok: false, erro: 'Área não encontrada.' };
    const limpo = txt(nome);
    if (!limpo) return { ok: false, erro: 'Informe o nome da planta/local.' };
    ar.plantas = ar.plantas || [];
    const existente = ar.plantas.find(pl => pl && chavePlanta(pl.nome) === chavePlanta(limpo));
    if (existente) return { ok: true, planta: existente, existente: true };
    let id = slug(limpo);
    if (ar.plantas.some(pl => pl.id === id))
      id = id + '-' + String((gerarId ? gerarId() : Date.now().toString(36))).slice(0, 6);
    while (ar.plantas.some(pl => pl.id === id)) id = id + '-2';
    const planta = { id, nome: limpo, postos: [] };
    ar.plantas.push(planta);
    return { ok: true, planta, existente: false };
  }
  function renomearPlanta(estrutura, areaId, plantaId, novoNome) {
    const ar = acharArea(estrutura, areaId);
    if (!ar) return { ok: false, erro: 'Área não encontrada.' };
    const pl = (ar.plantas || []).find(x => x && x.id === plantaId);
    if (!pl) return { ok: false, erro: 'Planta/local não encontrado.' };
    const limpo = txt(novoNome);
    if (!limpo) return { ok: false, erro: 'Informe o novo nome.' };
    const conflito = (ar.plantas || []).find(x => x && x.id !== plantaId &&
      chavePlanta(x.nome) === chavePlanta(limpo));
    if (conflito) return { ok: false, erro: 'Já existe “' + conflito.nome + '” nesta área.' };
    const anterior = pl.nome;
    pl.nome = limpo; /* id estável: contexto, seções e reports antigos intactos */
    return { ok: true, planta: pl, anterior };
  }
  function infoRemocaoPlanta(estrutura, areaId, plantaId) {
    const ar = acharArea(estrutura, areaId);
    const pl = ar && (ar.plantas || []).find(x => x && x.id === plantaId);
    if (!ar || !pl) return null;
    const postos = pl.postos || [];
    return { area: ar, planta: pl, rotulo: rotuloPlanta(ar),
      totalPostos: postos.length,
      nomesPostos: postos.map(st => st && st.nome).filter(Boolean),
      totalItens: postos.reduce((n, st) => n + ((st && st.itens) || []).length, 0) };
  }
  function removerPlanta(estrutura, areaId, plantaId, opcoes) {
    const info = infoRemocaoPlanta(estrutura, areaId, plantaId);
    if (!info) return { ok: false, erro: 'Planta/local não encontrado.' };
    if (info.totalPostos && !(opcoes && opcoes.confirmarPostos))
      return { ok: false, precisaConfirmacao: true, info,
        erro: 'Esta planta/local tem ' + info.totalPostos + ' posto(s). Confirme para remover.' };
    info.area.plantas = info.area.plantas.filter(pl => pl.id !== plantaId);
    return { ok: true, info };
  }

  /* ---------- Pacote de estrutura oficial ----------
     Áreas/plantas/postos/checklists/tipos/seções p/ distribuir a estrutura
     oficial entre aparelhos. NUNCA leva reports, NCs nem usuários. */
  const PACOTE_ESTRUTURA_TIPO = 'dpv-estrutura-oficial';
  function sanitizarEstrutura(estrutura) {
    return (Array.isArray(estrutura) ? estrutura : []).filter(ar => ar && txt(ar.nome)).map(ar => ({
      id: txt(ar.id) || slug(ar.nome), nome: txt(ar.nome), supervisor: txt(ar.supervisor),
      ...(ar.octgV41 ? { octgV41: true } : {}),
      ...(ar.rotuloPlanta ? { rotuloPlanta: txt(ar.rotuloPlanta) } : {}),
      ...(ar.plantaManual ? { plantaManual: true } : {}),
      plantas: (ar.plantas || []).filter(pl => pl && txt(pl.nome)).map(pl => ({
        id: txt(pl.id) || slug(pl.nome), nome: txt(pl.nome),
        ...(pl.vernizV30 ? { vernizV30: true } : {}),
        postos: (pl.postos || []).filter(st => st && txt(st.nome)).map(st => ({
          id: txt(st.id) || slug(st.nome), nome: txt(st.nome),
          tipo: tipoPosto(st), semTubos: tipoPosto(st) === 'parametros', tipoEditado: true,
          itens: (st.itens || []).filter(it => it && txt(it.nome))
            .map(it => ({ nome: nomeItemAtual(it.nome), unidade: txt(it.unidade),
              ...(qtdMedicoesItem(it) ? { medicoes: qtdMedicoesItem(it) } : {}),
              ...faixaFields(it) }))
        }))
      }))
    }));
  }
  function pacoteEstrutura(db, meta) {
    meta = meta || {};
    return { tipo: PACOTE_ESTRUTURA_TIPO, versaoPacote: 1,
      exportadoEm: meta.exportadoEm || new Date().toISOString(),
      exportadoPor: txt(meta.exportadoPor), appVersao: txt(meta.appVersao),
      estrutura: sanitizarEstrutura(db && db.estrutura),
      secoesConfig: cloneJson((db && db.secoesConfig) || {}) };
  }
  function validarPacoteEstrutura(p) {
    if (!p || typeof p !== 'object') return { ok: false, erro: 'Arquivo inválido.' };
    if (p.tipo !== PACOTE_ESTRUTURA_TIPO)
      return { ok: false, erro: 'Este arquivo não é um pacote de estrutura do DPV.' };
    if (!Array.isArray(p.estrutura) || !p.estrutura.length)
      return { ok: false, erro: 'Pacote sem estrutura.' };
    return { ok: true };
  }
  const chaveNome = s => slug(s);
  const acharPorIdOuNome = (lista, ref) => (lista || []).find(x => x.id === ref.id) ||
    (lista || []).find(x => chaveNome(x.nome) === chaveNome(ref.nome)) || null;
  function analisarPacoteEstrutura(estruturaAtual, pacote, secoesAtual) {
    const v = validarPacoteEstrutura(pacote);
    if (!v.ok) return v;
    const atual = sanitizarEstrutura(estruturaAtual);
    const r = { ok: true, novasAreas: 0, novasPlantas: 0, novosPostos: 0, novosItens: 0,
      areasExistentes: 0, postosExistentes: 0, conflitos: [], secoesNovas: 0,
      totalAreas: 0, totalPlantas: 0, totalPostos: 0, totalItens: 0 };
    sanitizarEstrutura(pacote.estrutura).forEach(arP => {
      r.totalAreas++;
      const ar = acharPorIdOuNome(atual, arP);
      if (!ar) r.novasAreas++; else {
        r.areasExistentes++;
        if (arP.supervisor && ar.supervisor && arP.supervisor !== ar.supervisor)
          r.conflitos.push('Supervisor de ' + ar.nome + ': aparelho “' + ar.supervisor +
            '”, pacote “' + arP.supervisor + '” (mantido o do aparelho).');
      }
      arP.plantas.forEach(plP => {
        r.totalPlantas++;
        const pl = ar ? acharPorIdOuNome(ar.plantas, plP) : null;
        if (!pl) r.novasPlantas++;
        plP.postos.forEach(stP => {
          r.totalPostos++; r.totalItens += stP.itens.length;
          const st = pl ? acharPorIdOuNome(pl.postos, stP) : null;
          if (!st) { r.novosPostos++; r.novosItens += stP.itens.length; return; }
          r.postosExistentes++;
          if (tipoPosto(st) !== stP.tipo)
            r.conflitos.push('Tipo de ' + stP.nome + ': aparelho “' + tipoPosto(st) +
              '”, pacote “' + stP.tipo + '” (mantido o do aparelho).');
          const vistos = new Set(st.itens.map(it => chaveNome(it.nome)));
          stP.itens.forEach(it => {
            if (!vistos.has(chaveNome(it.nome))) { r.novosItens++; return; }
            const atual = st.itens.find(x => chaveNome(x.nome) === chaveNome(it.nome));
            if (atual && (textoFaixa(atual) !== textoFaixa(it)) && textoFaixa(atual) && textoFaixa(it))
              r.conflitos.push('Faixa de ' + stP.nome + ' · ' + it.nome + ': aparelho “' +
                textoFaixa(atual) + '”, pacote “' + textoFaixa(it) + '” (mantida a do aparelho).');
          });
        });
      });
    });
    const secAtual = secoesAtual || {};
    Object.entries(pacote.secoesConfig || {}).forEach(([k, o]) => {
      if (!o || typeof o !== 'object') return;
      Object.keys(o).forEach(id => {
        if (!secAtual[k] || typeof secAtual[k][id] !== 'boolean') r.secoesNovas++;
      });
    });
    return r;
  }
  /* Mescla sem duplicar e sem apagar nada do aparelho: o que já existe
     prevalece (nome, supervisor, tipo, itens); o pacote só acrescenta. */
  function mesclarPacoteEstrutura(estruturaAtual, pacote, secoesAtual) {
    const analise = analisarPacoteEstrutura(estruturaAtual, pacote, secoesAtual);
    if (!analise.ok) return analise;
    const estrutura = sanitizarEstrutura(estruturaAtual);
    const idUnico = (lista, base) => {
      let id = base || 'item', n = 2;
      while (lista.some(x => x.id === id)) id = base + '-' + (n++);
      return id;
    };
    sanitizarEstrutura(pacote.estrutura).forEach(arP => {
      let ar = acharPorIdOuNome(estrutura, arP);
      if (!ar) {
        ar = { id: idUnico(estrutura, arP.id), nome: arP.nome, supervisor: arP.supervisor, plantas: [] };
        if (arP.rotuloPlanta) ar.rotuloPlanta = arP.rotuloPlanta;
        if (arP.plantaManual) ar.plantaManual = true;
        if (arP.octgV41) ar.octgV41 = true;
        estrutura.push(ar);
      } else if (!ar.supervisor && arP.supervisor) ar.supervisor = arP.supervisor;
      ar.plantas = ar.plantas || [];
      arP.plantas.forEach(plP => {
        let pl = acharPorIdOuNome(ar.plantas, plP);
        if (!pl) { pl = { id: idUnico(ar.plantas, plP.id), nome: plP.nome, postos: [] };
          if (plP.vernizV30) pl.vernizV30 = true; ar.plantas.push(pl); }
        pl.postos = pl.postos || [];
        plP.postos.forEach(stP => {
          let st = acharPorIdOuNome(pl.postos, stP);
          if (!st) {
            st = { id: idUnico(pl.postos, stP.id), nome: stP.nome, tipo: stP.tipo,
              semTubos: stP.tipo === 'parametros', tipoEditado: true, itens: [] };
            pl.postos.push(st);
          }
          st.itens = mergeChecklist(st.itens, stP.itens, { atualizarFaixa: false }).itens;
        });
      });
    });
    const secoesConfig = cloneJson(secoesAtual || {});
    Object.entries(pacote.secoesConfig || {}).forEach(([k, o]) => {
      if (!o || typeof o !== 'object') return;
      secoesConfig[k] = secoesConfig[k] || {};
      Object.entries(o).forEach(([id, val]) => {
        if (typeof val === 'boolean' && typeof secoesConfig[k][id] !== 'boolean')
          secoesConfig[k][id] = val;
      });
    });
    return { ok: true, estrutura, secoesConfig, analise };
  }

  /* ---------- v35: rápidos da auditoria ---------- */
  /* Data local America/Sao_Paulo: turno da noite não nasce com data de amanhã
     (toISOString é UTC e vira o dia às 21h no Brasil). */
  function partesDataHoraLocal(quando, fuso) {
    const d = quando instanceof Date ? quando : new Date(quando == null ? Date.now() : quando);
    const dt = isNaN(d) ? new Date() : d;
    try {
      const partes = new Intl.DateTimeFormat('en-CA', {
        timeZone: fuso || 'America/Sao_Paulo', year: 'numeric', month: '2-digit',
        day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
        hourCycle: 'h23' }).formatToParts(dt);
      const m = {};
      partes.forEach(x => { m[x.type] = x.value; });
      if (m.year && m.month && m.day)
        return { ano: m.year, mes: m.month, dia: m.day,
          hora: String(m.hour || '00').padStart(2, '0'),
          minuto: String(m.minute || '00').padStart(2, '0'),
          segundo: String(m.second || '00').padStart(2, '0') };
    } catch (e) {}
    const z = n => String(n).padStart(2, '0');
    return { ano: String(dt.getFullYear()), mes: z(dt.getMonth() + 1),
      dia: z(dt.getDate()), hora: z(dt.getHours()), minuto: z(dt.getMinutes()),
      segundo: z(dt.getSeconds()) };
  }
  function dataLocalISO(quando, fuso) {
    const p = partesDataHoraLocal(quando, fuso);
    return p.ano + '-' + p.mes + '-' + p.dia;
  }
  function nomeArquivoBackup(quando, prefixo) {
    const p = partesDataHoraLocal(quando);
    return (prefixo || 'dpv-backup') + '-' + p.ano + '-' + p.mes + '-' + p.dia +
      '-' + p.hora + p.minuto + '.json';
  }
  /* Lembrete discreto de exportar backup: só com dados e a cada 7 dias. */
  function lembreteBackup(info) {
    const o = info || {};
    const total = (+o.reports || 0) + (+o.ncs || 0);
    if (!total) return { mostrar: false, dias: null, texto: '' };
    const agora = o.agora instanceof Date ? o.agora.getTime()
      : (o.agora ? new Date(o.agora).getTime() : Date.now());
    const ultimo = o.ultimoBackupEm ? new Date(o.ultimoBackupEm).getTime() : NaN;
    if (isNaN(ultimo))
      return { mostrar: true, dias: null,
        texto: 'Ainda não há backup exportado deste aparelho. Exporte um para não perder reports e NCs se trocar de celular.' };
    const dias = Math.floor((agora - ultimo) / 86400000);
    if (dias >= 7)
      return { mostrar: true, dias,
        texto: 'Último backup há ' + dias + ' dia(s). Vale exportar um novo em Sincronização.' };
    return { mostrar: false, dias, texto: '' };
  }
  /* Validade da calibração: vencida ou vencendo em até 30 dias avisa. */
  function statusCalibracao(inst, hojeISO) {
    const validade = txt(inst && (inst.calibracao || inst.validadeCalibracao));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(validade))
      return { nivel: 'sem_data', dias: null, validade: '', texto: '' };
    const hoje = /^\d{4}-\d{2}-\d{2}$/.test(txt(hojeISO)) ? txt(hojeISO) : dataLocalISO();
    const dias = Math.round((Date.parse(validade + 'T12:00:00Z') -
      Date.parse(hoje + 'T12:00:00Z')) / 86400000);
    const nome = txt(inst && inst.nome) || 'Instrumento';
    const cod = txt(inst && inst.codigo);
    const quem = nome + (cod ? ' ' + cod : '');
    if (dias < 0) return { nivel: 'vencida', dias, validade,
      texto: quem + ': calibração vencida há ' + Math.abs(dias) + ' dia(s) (' + dataBR(validade) + ').' };
    if (dias === 0) return { nivel: 'a_vencer', dias, validade,
      texto: quem + ': calibração vence hoje (' + dataBR(validade) + ').' };
    if (dias <= 30) return { nivel: 'a_vencer', dias, validade,
      texto: quem + ': calibração vence em ' + dias + ' dia(s) (' + dataBR(validade) + ').' };
    return { nivel: 'ok', dias, validade, texto: '' };
  }
  const avisosCalibracao = (instrumentos, hojeISO) =>
    (instrumentos || []).map(i => statusCalibracao(i, hojeISO))
      .filter(x => x.nivel === 'vencida' || x.nivel === 'a_vencer');
  /* Último contexto por usuário: valida contra a estrutura atual; se o
     posto/local sumiu, cai para o primeiro válido daquela área. */
  function resolverUltimoContexto(estrutura, ultimo) {
    const areas = estrutura || [];
    if (!areas.length) return { areaId: '', plantaId: '', postoId: '' };
    const ar = areas.find(a => ultimo && a.id === ultimo.areaId) || areas[0];
    const plantas = ar.plantas || [];
    const pl = plantas.find(p => ultimo && p.id === ultimo.plantaId) || plantas[0] || null;
    const postos = pl ? (pl.postos || []) : [];
    const st = postos.find(p => ultimo && p.id === ultimo.postoId) || postos[0] || null;
    return { areaId: ar.id, plantaId: pl ? pl.id : '', postoId: st ? st.id : '' };
  }
  /* Consulta: período/posto/verificador (além de área/busca na tela). */
  function filtrarReports(reports, filtros) {
    const f = filtros || {};
    const de = txt(f.de), ate = txt(f.ate), postoF = txt(f.posto),
      verificadorF = txt(f.verificador), areaF = txt(f.area);
    const out = [];
    (reports || []).forEach(r0 => {
      const r = normalizarReportTurno(r0);
      const data = txt(r.data);
      if (de && data < de) return;
      if (ate && data > ate) return;
      if (verificadorF && txt(r.verificador) !== verificadorF) return;
      if (!areaF && !postoF) { out.push(r); return; }
      const postos = r.postos.filter(postoR =>
        (!areaF || txt(postoR.area) === areaF) &&
        (!postoF || txt(postoR.posto) === postoF));
      if (postos.length) out.push(montarReportTurno(r, postos));
    });
    return out;
  }
  function filtrarNCs(ncs, filtros) {
    const f = filtros || {};
    const de = txt(f.de), ate = txt(f.ate), postoF = txt(f.posto), areaF = txt(f.area);
    return (ncs || []).filter(nc => {
      const data = txt(nc && nc.data);
      if (areaF && txt(nc.area) !== areaF) return false;
      if (de && data < de) return false;
      if (ate && data > ate) return false;
      if (postoF && txt(nc.posto) !== postoF) return false;
      return true;
    });
  }
  /* Lixeira recuperável: excluir move p/ db.lixeira; restaurar devolve;
     excluir definitivo só de dentro da lixeira. */
  function moverParaLixeira(db, tipo, id, quando) {
    if (!db || (tipo !== 'report' && tipo !== 'nc')) return null;
    const lista = tipo === 'report' ? (db.reports || []) : (db.ncs || []);
    const idx = lista.findIndex(x => x && x.id === id);
    if (idx < 0) return null;
    const item = lista.splice(idx, 1)[0];
    db.lixeira = db.lixeira || [];
    const registro = { id: tipo + ':' + item.id, tipo,
      excluidoEm: (quando instanceof Date ? quando : new Date(quando || Date.now())).toISOString(),
      item };
    db.lixeira = db.lixeira.filter(x => x.id !== registro.id);
    db.lixeira.unshift(registro);
    return registro;
  }
  function restaurarDaLixeira(db, registroId) {
    if (!db || !Array.isArray(db.lixeira)) return null;
    const idx = db.lixeira.findIndex(x => x && x.id === registroId);
    if (idx < 0) return null;
    const registro = db.lixeira.splice(idx, 1)[0];
    const lista = registro.tipo === 'nc' ? (db.ncs = db.ncs || [])
      : (db.reports = db.reports || []);
    if (!lista.some(x => x && x.id === registro.item.id)) lista.unshift(registro.item);
    return registro;
  }
  function excluirDefinitivoDaLixeira(db, registroId) {
    if (!db || !Array.isArray(db.lixeira)) return null;
    const idx = db.lixeira.findIndex(x => x && x.id === registroId);
    if (idx < 0) return null;
    return db.lixeira.splice(idx, 1)[0];
  }

  /* ---------- v38: report do TURNO com vários postos ----------
     O report é do turno, não do posto: dados comuns (data, horário,
     verificador, projeto/cliente/dimensões) ficam uma vez no turno; cada
     posto verificado guarda área/planta/posto, checklist/tubos ou
     parâmetros/recebimentos, matéria-prima, inspetores, instrumentos,
     Shift Leader, resumo/descrição/impactos/ocorrências/paradas/segurança/
     pendências, Registro no UIM, fotos e seções próprias.
     Report antigo (1 posto) migra como turno com 1 posto, sem apagar nada.
     O topo do turno espelha o 1º posto p/ compatibilidade de leitura. */
  const CAMPOS_TURNO = ['data', 'turno', 'turnoInicio', 'turnoFim',
    'verificador', 'projeto', 'cliente', 'dimensoes', 'salvoEm', 'sync'];
  const ehReportTurno = r => !!(r && Array.isArray(r.postos));
  function comumDoTurno(r) {
    const comum = {};
    CAMPOS_TURNO.forEach(k => { if (r && r[k] !== undefined) comum[k] = r[k]; });
    return comum;
  }
  function postoSemComuns(postoR) {
    const p = Object.assign({}, postoR || {});
    delete p.postos; delete p.ativo; delete p.geralTurno;
    CAMPOS_TURNO.forEach(k => delete p[k]);
    delete p.turnoId; delete p.postoIndice;
    return p;
  }
  function normalizarPostoReport(postoR, comum, indice, turnoId) {
    const p = postoSemComuns(postoR);
    p.uidPosto = txt(p.uidPosto) || ((turnoId || 'turno') + '-p' + (indice + 1));
    ['tubos', 'recebimentos', 'parametros', 'materiasPrimas', 'inspetores',
     'instrumentos', 'fotos'].forEach(k => { p[k] = Array.isArray(p[k]) ? p[k] : []; });
    /* v41: nomes atuais + cálculos (12 pontos / orvalho) em cópias, sem
       alterar o report original ao só gerar uma saída. */
    p.parametros = aplicarCalculosChecklist(p.parametros);
    p.tubos = p.tubos.map(t => Object.assign({}, t, {
      checklist: aplicarCalculosChecklist(t && t.checklist) }));
    p.secoesConcluidas = p.secoesConcluidas || {};
    p.registroUIM = normalizarRegistroUIM(p);
    return p;
  }
  function montarReportTurno(comum0, postos0) {
    const comum = comumDoTurno(comum0 || {});
    const id = txt(comum0 && comum0.id) || 'turno-sem-id';
    const postos = (postos0 || []).map((p, i) =>
      normalizarPostoReport(p, comum, i, id));
    const primeiro = postos[0] || {};
    return Object.assign({}, primeiro, comum, {
      id, tipoRegistro: 'turno', postos,
      geralTurno: normalizarGeralTurno(comum0 && comum0.geralTurno),
      ativo: Math.min(Math.max(0, +(comum0 && comum0.ativo) || 0),
        Math.max(0, postos.length - 1))
    });
  }
  function normalizarReportTurno(r) {
    if (!r || typeof r !== 'object') return r;
    if (ehReportTurno(r)) return montarReportTurno(r, r.postos);
    const postoR = Object.assign({}, r);
    delete postoR.consolidarIds;
    return montarReportTurno(r, [postoR]);
  }
  /* Postos "achatados" p/ saídas/análise: comuns do turno + dados do posto. */
  function expandirPostos(reports) {
    const out = [];
    (reports || []).forEach(r0 => {
      if (!r0) return;
      const r = normalizarReportTurno(r0), comum = comumDoTurno(r);
      r.postos.forEach((postoR, i) => out.push(Object.assign({}, comum, postoR, {
        id: postoR.uidPosto, turnoId: r.id, postoReportId: postoR.uidPosto,
        postoIndice: i, totalPostosTurno: r.postos.length
      })));
    });
    return out;
  }
  /* v39: saída do turno (todos) ou individual (um posto), sem alterar dados.
     selecao: 'todos' | índice | uidPosto. Retorna postos expandidos (cópias
     rasas com os comuns do turno); o report original não é modificado. */
  function selecionarPostosSaida(r, selecao) {
    const lista = expandirPostos([r].filter(Boolean));
    if (selecao === undefined || selecao === null || selecao === '' ||
        selecao === 'todos' || selecao === 'turno') return lista;
    if (typeof selecao === 'number' || /^\d+$/.test(String(selecao))) {
      const i = +selecao;
      return lista[i] ? [lista[i]] : [];
    }
    const achado = lista.filter(x => x.uidPosto === selecao || x.id === selecao);
    return achado.length ? [achado[0]] : [];
  }
  function modelosFlashTurno(r, opts) {
    opts = opts || {};
    const modelos = selecionarPostosSaida(r, opts.selecao).map(postoR => flashModel(postoR, {
      completo: opts.completo,
      ncs: typeof opts.ncsDoPosto === 'function' ? opts.ncsDoPosto(postoR)
        : (opts.ncs || [])
    }));
    const ehTurno = opts.selecao === undefined || opts.selecao === null ||
      opts.selecao === '' || opts.selecao === 'todos' || opts.selecao === 'turno';
    if (ehTurno && ehReportTurno(r) && (r.postos.length > 1 || opts.geral))
      modelos.unshift(modeloGeralTurno(r, { completo: opts.completo, ncs: opts.ncs }));
    return modelos;
  }
  function duplicarPostoReport(postoR, novoUid) {
    const copia = cloneJson(postoSemComuns(postoR || {})) || {};
    copia.uidPosto = txt(novoUid) || (txt(copia.uidPosto) + '-copia');
    copia.tubos = []; copia.recebimentos = []; copia.fotos = [];
    copia.parametros = (copia.parametros || []).map(c => ({
      nome: nomeItemAtual(c.nome), unidade: c.unidade || '', status: '', valor: '',
      ...(qtdMedicoesItem(c) ? { qtdMedicoes: qtdMedicoesItem(c),
        medicoes: Array(qtdMedicoesItem(c)).fill('') } : {}) }));
    ['resumo', 'descricao', 'impactos', 'ocorrencias', 'paradas',
     'seguranca', 'pendencias', 'dadosBrutos'].forEach(k => { copia[k] = ''; });
    copia.registroUIM = { status: '', observacao: '', descricao: '' };
    copia.secoesConcluidas = {};
    return copia;
  }

  /* ---------- v40: modo híbrido — Geral do turno ----------
     Cada posto continua detalhado (checklist/tubos/parâmetros, descrição,
     ocorrências etc. do posto). O Geral do turno compila automaticamente
     resumo, ocorrências, pendências, paradas, segurança, impactos,
     Registro no UIM e NCs de todos os postos. É editável: editar marca
     `editado` e a recompilação pede confirmação na tela, sem apagar o
     detalhe de nenhum posto. Report antigo sem geral compila na leitura. */
  const CAMPOS_GERAL = ['resumo', 'ocorrencias', 'pendencias', 'paradas',
    'seguranca', 'impactos', 'ncs'];
  function normalizarGeralTurno(g) {
    if (!g || typeof g !== 'object') return null;
    const out = { editado: !!g.editado, compiladoEm: txt(g.compiladoEm),
      registroUIM: normalizarRegistroUIM({ registroUIM: g.registroUIM }) };
    CAMPOS_GERAL.forEach(k => { out[k] = txt(g[k]); });
    return out;
  }
  const rotuloPostoSaida = r => [txt(r && r.planta), txt(r && r.posto)]
    .filter(Boolean).join(' / ') || txt(r && r.posto) || 'Posto';
  /* Junta um campo de texto de todos os postos: linhas reais com prefixo do
     posto (quando há mais de um), sem duplicar; preset "sem..." só entra se
     nenhum posto tiver registro real naquele campo. */
  function compilarCampoGeral(postos, campo) {
    const linhas = [], vistos = new Set();
    let temPreset = false;
    postos.forEach(r => {
      if (sectionVisible(r, 'resumo') === false) return;
      bullets(r[campo]).forEach(linha => {
        if (ehSemRegistro(linha)) { temPreset = true; return; }
        const texto = postos.length > 1 && !semAcento(linha).startsWith(semAcento(rotuloPostoSaida(r)))
          ? rotuloPostoSaida(r) + ': ' + linha : linha;
        const chave = semAcento(texto);
        if (!vistos.has(chave)) { vistos.add(chave); linhas.push(texto); }
      });
    });
    if (linhas.length) return linhas.join('\n');
    if (SEM_NO_TURNO[campo]) return SEM_NO_TURNO[campo];
    if (campo === 'pendencias') return 'Sem pendências.';
    return temPreset ? '' : '';
  }
  function linhaNCGeral(nc0) {
    const nc = normalizeNC(nc0);
    const numeros = ncTubosIncluidos(nc).map(t => txt(t.numero)).filter(Boolean);
    return 'Não conformidade' + (txt(nc.numero) ? ' ' + txt(nc.numero) : '') +
      ' (' + ncClassificacaoRotulo(nc) + ', ' + ncStatusRotulo(nc).toLowerCase() + ')' +
      (txt(nc.posto) ? ' — ' + [txt(nc.planta), txt(nc.posto)].filter(Boolean).join(' / ') : '') +
      (txt(nc.titulo) ? ' — ' + txt(nc.titulo) : txt(nc.item) ? ' — ' + txt(nc.item) : '') +
      (numeros.length ? ' — tubo(s) ' + numeros.join(', ') : '') +
      (txt(nc.disposicao) ? ': ' + txt(nc.disposicao) : '') + '.';
  }
  function compilarGeralTurno(r, ncs) {
    const postos = expandirPostos([normalizarReportTurno(r)].filter(Boolean));
    const listaNCs = (ncs || []).filter(Boolean);
    /* resumo do turno: síntese única, sem repetir o detalhe posto a posto */
    const tubos = [], params = [], recs = [];
    postos.forEach(p => {
      if (ehParametros(p)) params.push(...parametrosVisiveis(p));
      else tubos.push(...(p.tubos || []));
      recs.push(...(p.recebimentos || []));
    });
    const contagemSit = lista => {
      const por = {};
      lista.forEach(x => { por[x] = (por[x] || 0) + 1; });
      return Object.entries(por).map(([k, v]) => v + ' ' + String(k).toLowerCase()).join(', ');
    };
    const partes = ['Turno com ' + plural(postos.length, 'posto verificado', 'postos verificados') +
      (postos.length ? ' (' + postos.map(rotuloPostoSaida).join('; ') + ')' : '')];
    if (tubos.length) partes.push(plural(tubos.length, 'tubo', 'tubos') + ': ' +
      contagemSit(tubos.map(t => t.situacao || 'Sem situação')));
    if (params.length) partes.push(plural(params.length, 'parâmetro', 'parâmetros') + ': ' +
      contagemSit(params.map(c => c.status ? labelStatus(c.status) : 'Com valor')));
    if (recs.length) partes.push(plural(recs.length, 'recebimento', 'recebimentos') + ': ' +
      contagemSit(recs.map(x => x.resultado || 'Sem resultado')));
    if (listaNCs.length) partes.push(plural(listaNCs.length, 'não conformidade registrada',
      'não conformidades registradas'));
    const pendencias = compilarCampoGeral(postos, 'pendencias');
    const tubosPend = tubos.filter(t => t.situacao === 'Pendente');
    let pendFinal = pendencias;
    if (tubosPend.length && !pendencias.includes(tubosPend[0].numero)) {
      const linha = 'Tubos pendentes aguardando retorno: ' +
        tubosPend.map(t => txt(t.numero)).join(', ') + '.';
      pendFinal = ehSemRegistro(pendencias) ? linha : pendencias + '\n' + linha;
    }
    if (!ehSemRegistro(pendFinal)) partes.push('com pendências para o próximo turno');
    /* UIM do turno: pior situação manda; observação/descrição por posto */
    const regs = postos.map(p => ({ p, reg: normalizarRegistroUIM(p) }));
    const statusUIM = regs.some(x => x.reg.status === 'nao_registrado') ? 'nao_registrado'
      : regs.some(x => x.reg.status === 'registrado') ? 'registrado'
      : regs.length && regs.every(x => x.reg.status === 'nao_aplicavel') ? 'nao_aplicavel' : '';
    const juntarUIM = campo => {
      const linhas = [], vistos = new Set();
      regs.forEach(({ p, reg }) => {
        if (!txt(reg[campo])) return;
        const texto = postos.length > 1 ? rotuloPostoSaida(p) + ': ' + txt(reg[campo]) : txt(reg[campo]);
        if (!vistos.has(semAcento(texto))) { vistos.add(semAcento(texto)); linhas.push(texto); }
      });
      return linhas.join('\n');
    };
    return {
      resumo: partes.join('; ') + '.',
      ocorrencias: compilarCampoGeral(postos, 'ocorrencias'),
      pendencias: pendFinal,
      paradas: compilarCampoGeral(postos, 'paradas'),
      seguranca: compilarCampoGeral(postos, 'seguranca'),
      impactos: compilarCampoGeral(postos, 'impactos'),
      ncs: listaNCs.length ? listaNCs.map(linhaNCGeral).join('\n')
        : 'Sem não conformidades registradas neste turno.',
      registroUIM: { status: statusUIM, observacao: juntarUIM('observacao'),
        descricao: juntarUIM('descricao') },
      editado: false, compiladoEm: new Date().toISOString()
    };
  }
  /* Geral vigente: editado manualmente prevalece; senão compila do detalhe. */
  function geralTurnoDe(r, ncs) {
    const turno = normalizarReportTurno(r);
    const salvo = turno && turno.geralTurno;
    if (salvo && salvo.editado) return salvo;
    return compilarGeralTurno(turno, ncs);
  }
  /* Recompilar por cima de edição manual exige confirmação na tela. */
  function precisaConfirmarCompilacao(geral, compilado) {
    const g = normalizarGeralTurno(geral);
    if (!g || !g.editado) return false;
    const c = normalizarGeralTurno(compilado) || {};
    return CAMPOS_GERAL.some(k => txt(g[k]) !== txt(c[k])) ||
      JSON.stringify(g.registroUIM) !== JSON.stringify(c.registroUIM);
  }
  /* Modelo flash do Geral do turno (1ª parte da saída do turno). */
  function modeloGeralTurno(r, opts) {
    opts = opts || {};
    const turno = normalizarReportTurno(r);
    const postos = expandirPostos([turno]);
    const geral = geralTurnoDe(turno, opts.ncs);
    const comum = comumDoTurno(turno);
    const fake = Object.assign({}, comum, {
      area: '', planta: '', posto: 'Geral do turno', tipo: 'tubos',
      resumo: geral.resumo,
      descricao: 'Postos verificados neste turno: ' +
        postos.map((p, i) => (i + 1) + '. ' + rotuloPostoSaida(p)).join('; ') + '.',
      impactos: geral.impactos, ocorrencias: geral.ocorrencias,
      paradas: geral.paradas, seguranca: geral.seguranca,
      pendencias: geral.pendencias, registroUIM: geral.registroUIM,
      tubos: [], recebimentos: [], parametros: [], materiasPrimas: [],
      inspetores: [], instrumentos: [], fotos: [], secoesOcultas: []
    });
    const m = flashModel(fake, { completo: opts.completo, ncs: [] });
    m.geralTurno = true;
    m.resumoTitulo = 'RESUMO DO TURNO';
    m.descricaoTitulo = 'POSTOS VERIFICADOS NESTE TURNO';
    m.campos = m.campos.filter(([rotulo]) => !/^(Planta|Posto)/.test(rotulo));
    const idxDe = m.campos.findIndex(([rotulo]) => rotulo === 'De:');
    m.campos.splice(idxDe + 1, 0,
      ['Postos verificados:', postos.map(rotuloPostoSaida).join('; ')]);
    m.verificacoes = null;
    m.ocorrencias = bullets(geral.ocorrencias);
    m.ncsGerais = bullets(geral.ncs);
    if (m.ncsGerais.length && !/sem não conformidades/i.test(geral.ncs))
      m.ocorrencias = m.ocorrencias.concat(m.ncsGerais);
    return m;
  }
  /* Texto do Geral p/ e-mail/WhatsApp do turno. */
  function textoGeralTurno(r, whatsapp, ncs) {
    const turno = normalizarReportTurno(r);
    const postos = expandirPostos([turno]);
    const geral = geralTurnoDe(turno, ncs);
    const b = whatsapp ? '*' : '', L = [];
    L.push(b + 'Geral do turno' + b + ' — ' + (turno.data || '') + ' — ' + turnoLabel(turno));
    L.push(b + 'Postos verificados neste turno (' + postos.length + '):' + b + ' ' +
      postos.map(rotuloPostoSaida).join(', '));
    const sec = (titulo, texto) => { if (txt(texto)) L.push('', b + titulo + b, txt(texto)); };
    sec('Resumo do turno', geral.resumo);
    sec('Ocorrências', geral.ocorrencias);
    sec('Não conformidades', geral.ncs);
    sec('Impactos', geral.impactos);
    sec('Paradas', geral.paradas);
    sec('Segurança', geral.seguranca);
    sec('Pendências (passagem de turno)', geral.pendencias);
    const uim = registroUIMInfo({ registroUIM: geral.registroUIM });
    sec('Registro no UIM', uim.detalhe.replace(/^Registro no UIM:\s*/i, ''));
    if (uim.descricao) sec('Descrição p/ UIM', uim.descricao);
    return L.join('\n');
  }


  return { nomeItemAtual, ehEspessura12, qtdMedicoesItem, parseNumero, fmtNumero, resumoMedicoes, pontoOrvalhoC, ehPontoOrvalho, ehDeltaT, DELTA_T_MINIMO, deltaTC, itemTemperaturaTubo, temDeltaTAplicavel, faixaItem, temFaixa, textoFaixa, validarFaixa, alertaFaixaTexto, faixaFields, garantirDeltaT, aplicarCalculosChecklist, valorExibicao, linhasMedicoesCalculadas, CAMPOS_GERAL, normalizarGeralTurno, compilarGeralTurno, geralTurnoDe, precisaConfirmarCompilacao, modeloGeralTurno, textoGeralTurno, CAMPOS_TURNO, ehReportTurno, comumDoTurno, montarReportTurno, normalizarReportTurno, expandirPostos, selecionarPostosSaida, modelosFlashTurno, duplicarPostoReport, dataLocalISO, partesDataHoraLocal, nomeArquivoBackup, lembreteBackup, statusCalibracao, avisosCalibracao, resolverUltimoContexto, filtrarReports, filtrarNCs, moverParaLixeira, restaurarDaLixeira, excluirDefinitivoDaLixeira, seedStructure, migrarEstrutura, TIPOS_POSTO, tipoPosto, ehParametros, rotuloPlanta, ROTULOS_PLANTA, parseRawNotes, parseRawNotesGuided, validarBlocoBruto, previaSaida, previaTextoExato, CAMPOS_BRUTOS_GUIADOS, ncFromReport, validateNC, ncText, normalizeNC, ncModel, summarizeNCs, proximoNumeroNC, ensureNumeroNC, ncQuantidade, ncTubosIncluidos, ncClassificacaoRotulo, ncStatusRotulo, NC_CLASSIFICACOES, NC_DISPOSICOES, NC_NIVEIS, NC_DIMENSOES, slug, SITUACOES, SITUACOES_OPCOES, ehSituacaoPersonalizada, resolverSituacaoTubo, registrarSituacaoPersonalizada, situacoesPersonalizadasSugestoes, MP_REV06, SECOES, defaultSectionVisibility, resolveSectionVisibility, hiddenSections, sectionVisible, sectionState, sectionProgress, validateReport, summarize, reportText, csv, labelStatus, turnoLabel, registerProject, projectSuggestions, numeroCompleto, SEM_NO_TURNO, BOTOES_SEM_NO_TURNO, DESCRICOES_CAMPOS, aplicarSemNoTurno, gerarDescricaoPosto, REGISTRO_UIM_OPCOES, normalizarRegistroUIM, registroUIMInfo, resumoFrase, tubosPorSituacao, emailSubject, consolidatedText, emailHtml, flashModel, dataBR, REV06, parseChecklistText, itensDeLinhasPlanilha, mergeChecklist, extrairSharedStrings, extrairLinhasPlanilha, registrarFotos, coletarIdsFotos, extrairFotosParaPersistir, hidratarFotos, bytesDataUrl, estimarEspaco, PACOTE_ESTRUTURA_TIPO, pacoteEstrutura, validarPacoteEstrutura, analisarPacoteEstrutura, mesclarPacoteEstrutura, adicionarPlanta, renomearPlanta, infoRemocaoPlanta, removerPlanta, normalizarMateriaPrima, linhaTempoMateriaPrima, trocarLoteMateriaPrima, fmtDataHora, dataHoraValida };
});
