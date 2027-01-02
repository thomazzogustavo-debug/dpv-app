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
    ocorrencias: 'Sem ocorrências relevantes a registrar neste turno.',
    paradas: 'Sem paradas de planta/posto neste turno.',
    seguranca: 'Sem acidentes, quase acidentes ou riscos de segurança a registrar neste turno.'
  };
  /* Rótulos curtos dos botões (o texto inserido é o personalizado acima). */
  const BOTOES_SEM_NO_TURNO = {
    ocorrencias: 'Sem ocorrências',
    paradas: 'Sem paradas',
    seguranca: 'Sem ocorrências de segurança'
  };
  /* Frases genéricas da versão anterior: reconhecidas p/ não duplicar / atualizar. */
  const SEM_NO_TURNO_ANTIGO = {
    ocorrencias: 'Sem ocorrências no turno.',
    paradas: 'Sem paradas no turno.',
    seguranca: 'Sem ocorrências de segurança no turno.'
  };
  const DESCRICOES_CAMPOS = {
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
  /* v61: valor da inspeção com unidade, p/ relatório/PDF/e-mail/WhatsApp.
     Nas 12 medições o resumo já traz menor/maior/média com a unidade em
     cada número; valor digitado já com a unidade não duplica a unidade. */
  function valorComUnidade(c) {
    if (!c || ehNaoAplicavel(c)) return '';
    const resumo = resumoMedicoes(c);
    if (resumo) return resumo.texto;
    const valor = String(c.valor || '').trim();
    if (!valor) return '';
    const unidade = String(c.unidade || '').trim();
    if (!unidade || valor.toLowerCase().endsWith(unidade.toLowerCase())) return valor;
    return valor + ' ' + unidade;
  }
  /* v61/v73: valor curto da célula da matriz (a unidade vai no cabeçalho
     da coluna, entre parênteses; a célula leva só o número). Nas 12 medições a célula mostra a média; menor/maior/
     média completos ficam na tabela de medições calculadas e no detalhe. */
  function valorMatriz(c) {
    if (!c || ehNaoAplicavel(c)) return '';
    const resumo = resumoMedicoes(c);
    if (resumo) return 'méd. ' + resumo.mediaFmt;
    let valor = String(c.valor || '').trim();
    const unidade = String(c.unidade || '').trim();
    if (unidade && valor.toLowerCase().endsWith(' ' + unidade.toLowerCase()))
      valor = valor.slice(0, valor.length - unidade.length - 1).trim();
    return valor;
  }
  /* v72: nas tabelas/linhas de verificações e valores, a unidade vai
     entre parênteses logo após o nome da inspeção — "Tipagem (mm): 65" —
     e não repetida depois do valor. */
  function nomeInspecaoComUnidade(c) {
    const nome = nomeItemAtual(c && c.nome);
    const unidade = String((c && c.unidade) || '').trim();
    return nome + (unidade ? ' (' + unidade + ')' : '');
  }
  function valorSemUnidade(c) {
    if (!c || ehNaoAplicavel(c)) return '';
    const resumo = resumoMedicoes(Object.assign({}, c, { unidade: '' }));
    if (resumo) return resumo.texto;
    let valor = String(c.valor || '').trim();
    const unidade = String(c.unidade || '').trim();
    if (unidade && valor.toLowerCase().endsWith(' ' + unidade.toLowerCase()))
      valor = valor.slice(0, valor.length - unidade.length - 1).trim();
    else if (unidade && valor.toLowerCase().endsWith(unidade.toLowerCase()) &&
        valor.length > unidade.length && /\d/.test(valor[valor.length - unidade.length - 1] || ''))
      valor = valor.slice(0, valor.length - unidade.length).trim();
    return valor;
  }
  /* v61/v72: valores lançados num checklist, em texto corrido p/ detalhe e
     saídas de texto: "Luminosidade (lux): 800; FBE Tail (mm): 45". Item sem
     valor ou Não aplicável fica fora; status só quando não é conforme. */
  function valoresChecklistTexto(lista) {
    return aplicarCalculosChecklist(lista || [])
      .filter(c => !ehNaoAplicavel(c) && valorComUnidade(c))
      .map(c => nomeInspecaoComUnidade(c) + ': ' + valorSemUnidade(c) +
        (c.status && c.status !== 'conforme' ? ' (' + labelStatus(c.status) + ')' : ''))
      .join('; ');
  }
  /* v61: todas as linhas de valor das inspeções do posto (tubos ou
     parâmetros), p/ modelo do relatório e conferência nas saídas. */
  function linhasValoresInspecoes(r) {
    const linhas = [];
    const coletar = (origem, lista) => aplicarCalculosChecklist(lista || []).forEach(c => {
      if (ehNaoAplicavel(c) || !valorComUnidade(c)) return;
      const validacao = validarFaixa(c);
      linhas.push({ origem, nome: nomeItemAtual(c.nome), nomeComUnidade: nomeInspecaoComUnidade(c),
        valor: valorExibicao(c), valorSemUnidade: valorSemUnidade(c),
        valorComUnidade: valorComUnidade(c), valorMatriz: valorMatriz(c),
        unidade: String(c.unidade || '').trim(), status: c.status || '',
        statusLabel: c.status ? labelStatus(c.status) : '',
        faixa: textoFaixa(c), foraFaixa: !!(validacao && validacao.fora),
        alertaFaixa: validacao && validacao.fora ? validacao.alerta : '' });
    });
    if (ehParametros(r)) coletar('Parâmetros do posto', parametrosDe(r));
    else (r && r.tubos || []).forEach(t => coletar('Tubo ' + String(t.numero || ''), t.checklist));
    return linhas;
  }
  function linhasMedicoesCalculadas(r) {
    const linhas = [];
    const coletar = (origem, lista) => aplicarCalculosChecklist(lista || []).forEach(c => {
      if (ehNaoAplicavel(c)) return;
      const validacao = validarFaixa(c);
      if (resumoMedicoes(c) || ((ehPontoOrvalho(c.nome) || ehDeltaT(c.nome)) &&
          String(c.valor || '').trim()) || (validacao && validacao.fora))
        linhas.push({ origem, nome: c.nome, nomeComUnidade: nomeInspecaoComUnidade(c),
          valor: valorExibicao(c), valorSemUnidade: valorSemUnidade(c),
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
  const SITUACOES = ['Liberado', 'Pendente', 'Reprovado', 'Sucateado', 'Não acompanhado', 'Corte de Compressão', 'Retrabalhado'];
  /* v79: nomenclatura atual é só "Retrabalhado" (antes "Tubo retrabalhado").
     Todo item salvo com o nome antigo migra na leitura — tubo, vínculo de
     foto, NC, sugestões e saídas — sem apagar nem duplicar nada. */
  const nomeSituacaoAtual = situacao => {
    const v = String(situacao || '').trim().replace(/\s+/g, ' ');
    return v.toLocaleLowerCase('pt-BR') === 'tubo retrabalhado' ? 'Retrabalhado' : v;
  };
  const textoComSituacaoAtual = texto =>
    txt(texto).replace(/tubo retrabalhado/gi, 'Retrabalhado');
  /* v50: opção Outro na tela; o texto livre é a situação gravada/exibida. */
  const SITUACOES_OPCOES = SITUACOES.concat(['Outro']);
  /* v74/v77: situações que exigem motivo/disposição do tubo. Pendente e
     Não acompanhado entram junto de Reprovado/Sucateado — sem o porquê,
     a pendência/liberação não acompanhada não se explica. */
  const SITUACOES_EXIGEM_MOTIVO = ['Pendente', 'Não acompanhado', 'Reprovado', 'Sucateado'];
  const situacaoExigeMotivo = situacao =>
    SITUACOES_EXIGEM_MOTIVO.includes(nomeSituacaoAtual(situacao));
  const ehSituacaoPersonalizada = situacao => !!nomeSituacaoAtual(situacao) &&
    !SITUACOES.includes(nomeSituacaoAtual(situacao)) && nomeSituacaoAtual(situacao) !== 'Outro';
  /* v78: evidência vinculada — a foto aponta p/ inspeção, tubo e/ou
     situação (pendência antes × correção depois, retrabalhado etc.).
     O vínculo é texto legível gravado na foto; legenda continua livre. */
  const VINCULOS_FOTO_GERAIS = ['Geral do posto', 'Pendência — antes',
    'Correção da pendência — depois', 'Retrabalhado', 'Ocorrência',
    'Não conformidade', 'Parada', 'Segurança'];
  const fotoVinculo = f => textoComSituacaoAtual(f && (f.vinculo || f.associacao));
  function legendaFoto(f, i) {
    const vinculo = fotoVinculo(f), legenda = txt(f && f.legenda);
    const partes = ['Foto ' + (i + 1)];
    if (vinculo) partes.push(vinculo);
    if (legenda && legenda.toLocaleLowerCase('pt-BR') !== vinculo.toLocaleLowerCase('pt-BR'))
      partes.push(legenda);
    return partes.join(' — ');
  }
  const fotoEhGeral = f => { const v = fotoVinculo(f);
    return !v || v === 'Geral do posto'; };
  /* v78: relatório separa evidências gerais das vinculadas (rastreabilidade:
     o vínculo diz o motivo — inspeção/tubo/situação da foto). */
  function agruparFotos(fotos) {
    const gerais = [], vinculadas = [];
    (fotos || []).forEach(f => (fotoEhGeral(f) ? gerais : vinculadas).push(f));
    return { gerais, vinculadas };
  }
  function normalizarFoto(f) {
    if (typeof f === 'string') return { src: f, legenda: '', vinculo: '' };
    const o = { src: (f && (f.src || f.dataUrl)) || '',
      legenda: txt(f && f.legenda), vinculo: fotoVinculo(f) };
    if (f && f.fotoId) o.fotoId = String(f.fotoId);
    if (f && f.associacao) o.associacao = textoComSituacaoAtual(f.associacao);
    return o;
  }
  /* Opções de vínculo a partir do que já foi lançado neste posto:
     situações gerais, inspeções do checklist e tubos (com situação e,
     quando houver item pendente/não conforme, tubo + inspeção). */
  function vinculosFotoDisponiveis(r, itensPosto) {
    r = r || {};
    const out = [], vistos = new Set();
    const add = v => { const t = txt(v); if (t && !vistos.has(t)) { vistos.add(t); out.push(t); } };
    VINCULOS_FOTO_GERAIS.forEach(add);
    const nomesItens = [];
    (itensPosto || []).forEach(it => nomesItens.push(nomeItemAtual(it && it.nome)));
    (r.parametros || []).forEach(c => nomesItens.push(nomeItemAtual(c && c.nome)));
    (r.tubos || []).forEach(t => (t.checklist || []).forEach(c =>
      nomesItens.push(nomeItemAtual(c && c.nome))));
    [...new Set(nomesItens.filter(Boolean))].forEach(n => add('Inspeção: ' + n));
    (r.tubos || []).forEach(t => {
      const numero = txt(t.numero), sit = nomeSituacaoAtual(t.situacao);
      if (!numero) return;
      add('Tubo ' + numero + (sit ? ' — ' + sit : ''));
      (t.checklist || []).forEach(c => {
        if (c && (c.status === 'pendente' || c.status === 'nao_conforme'))
          add('Tubo ' + numero + (sit ? ' — ' + sit : '') +
            ' — Inspeção: ' + nomeItemAtual(c.nome) +
            ' (' + labelStatus(c.status) + ')');
      });
    });
    (r.recebimentos || []).forEach(x => {
      if (txt(x.produto)) add('Recebimento: ' + txt(x.produto) +
        (txt(x.resultado) ? ' — ' + txt(x.resultado) : ''));
    });
    return out;
  }
  function resolverSituacaoTubo(selecionada, textoLivre) {
    const sel = nomeSituacaoAtual(selecionada), livre = String(textoLivre || '').trim().replace(/\s+/g, ' ');
    if (sel !== 'Outro') return { ok: !!sel, situacao: sel, personalizada: ehSituacaoPersonalizada(sel),
      erro: sel ? '' : 'Selecione a situação do tubo.' };
    if (!livre) return { ok: false, situacao: 'Outro', personalizada: true,
      erro: 'Escreva a outra situação do tubo.' };
    const padrao = SITUACOES.find(x => x.toLocaleLowerCase('pt-BR') === nomeSituacaoAtual(livre).toLocaleLowerCase('pt-BR'));
    return { ok: true, situacao: padrao || livre, personalizada: !padrao, erro: '' };
  }
  function registrarSituacaoPersonalizada(lista, situacao) {
    const out = [], vistos = new Set();
    (Array.isArray(lista) ? lista : []).concat([situacao]).forEach(x => {
      const v = nomeSituacaoAtual(x), k = v.toLocaleLowerCase('pt-BR');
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
  /* v56: saída simples da matéria-prima — Produto | Lote | Fabricante |
     Data e hora, SEM coluna Troca. A linha principal é o lote inicial;
     cada troca entra como linha nova logo abaixo do produto, só quando
     houver: "↳ trocou em dd/mm/aaaa às HH:MM para lote Y". Posto só
     aparece quando a MP é específica dele. */
  const quandoSaidaLote = x => x && x.dataHora ? fmtDataHora(x.dataHora)
    : (x && x.hora ? x.hora : '');
  const quandoTrocaLote = x => {
    if (x && x.dataHora) { const f = fmtDataHora(x.dataHora).split(' ');
      return 'em ' + f[0] + ' às ' + f[1]; }
    return x && x.hora ? 'às ' + x.hora : '';
  };
  function materiaPrimaSaida(m0, postoNome) {
    const m = normalizarMateriaPrima(m0), hist = m.historicoLotes;
    const inicial = hist[0] || { lote: txt(m.lote), fabricante: txt(m.fabricante),
      dataHora: m.dataHoraInicio, hora: m.horaInicio };
    const trocas = hist.slice(1).map(x => '↳ trocou' +
      (quandoTrocaLote(x) ? ' ' + quandoTrocaLote(x) : '') +
      ' para lote ' + (x.lote || '—') +
      (txt(x.fabricante) && txt(x.fabricante) !== txt(inicial.fabricante)
        ? ' (' + txt(x.fabricante) + ')' : ''));
    const especificaPosto = m.escopo === 'posto';
    return { produto: txt(m.tipo), lote: txt(inicial.lote) || txt(m.lote),
      loteAtual: txt(m.lote), fabricante: txt(inicial.fabricante) || txt(m.fabricante),
      dataHora: quandoSaidaLote(inicial), trocas, troca: trocas.join('\n'),
      trocasLote: m.trocasLote,
      especificaPosto, posto: especificaPosto ? txt(postoNome) : '', obs: txt(m.obs) };
  }
  function materiasPrimasSaida(r) {
    return (sectionVisible(r, 'materiaPrima') ? (r.materiasPrimas || []) : [])
      .map(m => materiaPrimaSaida(m, r.posto));
  }
  /* Registro no UIM do report: só situação e observação (v52).
     Sem número/código e sem descrição p/ UIM; dados antigos continuam
     legíveis, mas esses campos removidos não voltam às telas/saídas. */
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
      observacao: txt(o.observacao || o.obs || r.uimObservacao)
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
        mp.map(m0 => { const m = materiaPrimaSaida(m0, r.posto);
          return [m.produto, m.lote ? 'lote ' + m.lote : '', m.fabricante, m.dataHora,
            (m.trocas || []).join('; '), m.posto]
            .filter(Boolean).join(' · '); }).filter(Boolean).join(', ') : '';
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
          if (situacaoExigeMotivo(t.situacao) && !txt(t.motivo))
            faltando.push('tubo ' + (txt(t.numero) || i + 1) + ' (' + nomeSituacaoAtual(t.situacao) + '): motivo/disposição é obrigatório');
          if (!txt(t.situacao) || txt(t.situacao) === 'Outro')
            faltando.push('tubo ' + (txt(t.numero) || i + 1) + ': escrever a outra situação'); });
        const por = {}; tubos.forEach(t => { const sit = nomeSituacaoAtual(t.situacao) || 'Sem situação'; por[sit] = (por[sit] || 0) + 1; });
        resumo = tubos.length ? plural(tubos.length, 'tubo', 'tubos') + ' · ' +
          Object.entries(por).map(([k, v]) => v + ' ' + k.toLowerCase()).join(', ') : '';
      }
    } else if (id === 'resumo') {
      if (!txt(r.resumo)) faltando.push('preencher o resumo do posto');
      const partes = [['resumo', r.resumo],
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
      if (situacaoExigeMotivo(t.situacao) && !String(t.motivo || '').trim())
        erros.push('Tubo ' + (t.numero || i + 1) + ' (' + nomeSituacaoAtual(t.situacao) + '): motivo/disposição é obrigatório.');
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
    /* v81: pendência de tubo conta só se continua aberta no turno
       (mesmo tubo Retrabalhado/Liberado depois baixa a pendência). */
    lista.forEach(rep => {
      const tubosTurno = expandirPostos([rep])
        .flatMap(p => ehParametros(p) ? [] : (p.tubos || []));
      s.pendencias += tubosPendentesAbertos(tubosTurno).length;
    });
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
      else (r.tubos || []).forEach(t => { s.tubos++; const sit = nomeSituacaoAtual(t.situacao) || 'Sem situação'; s.porSituacao[sit] = (s.porSituacao[sit] || 0) + 1; });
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
    /* v76: corpo do e-mail/WhatsApp enxuto — a linha do tubo leva só
       número, situação e motivo/disposição (Pendente e demais situações
       com motivo). Os valores das inspeções (FBE, luminosidade etc.)
       ficam no relatório/PDF (matriz e detalhe), sem poluir a mensagem. */
    return t.numero + ' — ' + nomeSituacaoAtual(t.situacao) +
      (txt(t.motivo) ? ' — Motivo/disposição: ' + txt(t.motivo) : '');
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

  /* v64: novo report pré-preenchido com o último report salvo — projeto,
     cliente, dimensões, Shift Leader e matérias-primas (gerais e as do
     posto), tudo editável na tela. Nada é travado: é só o ponto de partida
     para não redigitar o que continua igual de um turno para o outro. */
  function reportsPorRecencia(reports) {
    return (reports || []).filter(Boolean).map((r, i) => ({ r, i,
      salvo: Date.parse(r && r.salvoEm) || 0 }))
      .sort((a, b) => (b.salvo - a.salvo) || (a.i - b.i)).map(x => x.r);
  }
  function shiftLeaderSuggestions(shiftLeaders, reports) {
    const mapa = new Map();
    const juntar = nome => { const n = txt(nome);
      if (n && !mapa.has(chaveTexto(n))) mapa.set(chaveTexto(n), n); };
    (shiftLeaders || []).forEach(juntar);
    expandirPostos(reports || []).forEach(r => juntar(r.shiftLeader));
    return [...mapa.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }
  function ultimoPreenchimentoNovoReport(reports, opcoes) {
    const o = opcoes || {};
    const ordenados = reportsPorRecencia(reports).map(r => normalizarReportTurno(r));
    const resultado = { projeto: '', cliente: '', dimensoes: '',
      shiftLeader: '', materiasPrimas: [] };
    /* Projeto/cliente/dimensões: trio do report salvo mais recente que tem
       projeto; campo faltando completa do cadastro do mesmo projeto ou de
       report anterior do mesmo projeto — sem misturar cliente de outra obra. */
    const comProjeto = ordenados.find(r => txt(r.projeto));
    if (comProjeto) {
      resultado.projeto = txt(comProjeto.projeto);
      resultado.cliente = txt(comProjeto.cliente);
      resultado.dimensoes = txt(comProjeto.dimensoes);
      const fontes = [].concat(o.projetos || [], ordenados)
        .filter(x => x && chaveTexto(x.projeto) === chaveTexto(resultado.projeto));
      fontes.forEach(x => {
        if (!resultado.cliente) resultado.cliente = txt(x.cliente);
        if (!resultado.dimensoes) resultado.dimensoes = txt(x.dimensoes);
      });
    } else {
      const comCliente = ordenados.find(r => txt(r.cliente) || txt(r.dimensoes));
      if (comCliente) { resultado.cliente = txt(comCliente.cliente);
        resultado.dimensoes = txt(comCliente.dimensoes); }
      else { const cad = (o.projetos || []).filter(x => x && txt(x.projeto));
        if (cad.length) { const ultimo = cad[cad.length - 1];
          resultado.projeto = txt(ultimo.projeto);
          resultado.cliente = txt(ultimo.cliente);
          resultado.dimensoes = txt(ultimo.dimensoes); } }
    }
    const mesmoPosto = p => o.postoId && p.postoId === o.postoId &&
      (!o.plantaId || p.plantaId === o.plantaId) &&
      (!o.areaId || p.areaId === o.areaId);
    /* Shift Leader: do report salvo mais recente; dentro dele, o do posto
       atual se houver. Sem nenhum, o último nome já usado. */
    for (const r of ordenados) {
      const postos = expandirPostos([r]);
      const achado = postos.find(p => mesmoPosto(p) && txt(p.shiftLeader)) ||
        postos.find(p => txt(p.shiftLeader));
      if (achado) { resultado.shiftLeader = txt(achado.shiftLeader); break; }
    }
    if (!resultado.shiftLeader) {
      const nomes = (o.shiftLeaders || []).map(txt).filter(Boolean);
      if (nomes.length) resultado.shiftLeader = nomes[nomes.length - 1];
    }
    /* Matérias-primas: do report salvo mais recente com MP aproveitável —
       as gerais (de qualquer posto) e as específicas do posto atual.
       Específica de outro posto não vem junto. Produto repetido entre
       postos entra uma vez, preferindo a versão do posto atual. Clone
       normalizado: lote/fabricante/data-hora e troca de lote preservados. */
    for (const r of ordenados) {
      const postos = expandirPostos([r])
        .sort((a, b) => (mesmoPosto(b) ? 1 : 0) - (mesmoPosto(a) ? 1 : 0));
      const vistas = new Set(), lista = [];
      postos.forEach(p => (p.materiasPrimas || []).forEach(m0 => {
        const m = normalizarMateriaPrima(cloneJson(m0) || {});
        if (!txt(m.tipo)) return;
        if (m.escopo === 'posto' && !mesmoPosto(p)) return;
        const chave = chaveTexto(m.tipo) + '|' + (m.escopo === 'posto' ? 'posto' : 'geral');
        if (vistas.has(chave)) return;
        vistas.add(chave); lista.push(m);
      }));
      if (lista.length) { resultado.materiasPrimas = lista; break; }
    }
    if (!resultado.materiasPrimas.length && Array.isArray(o.materiasPrimas))
      resultado.materiasPrimas = o.materiasPrimas
        .map(m => normalizarMateriaPrima(cloneJson(m) || {}))
        .filter(m => txt(m.tipo));
    return resultado;
  }


  /* v86: editar/excluir itens cadastrados (Cadastros). As listas de escolha
     nascem de cadastros + reports antigos; sem um registro próprio, item
     excluído/editado renasceria do report antigo ao reabrir. Por isso:
     cadastrosExcluidos guarda as chaves tiradas das listas e
     cadastrosEditados guarda a versão corrigida (prevalece sobre a do
     report antigo). Reports/NCs salvos NÃO são tocados — continuam com o
     que foi lançado na época. Usar o item de novo num report novo reativa
     o cadastro (reativarCadastro). */
  const TIPOS_CADASTRO = ['projetos', 'shiftLeaders', 'materiasPrimas',
    'inspetores', 'instrumentos'];
  function chaveCadastro(tipo, item) {
    const x = item || {};
    if (tipo === 'projetos') {
      const projeto = txt(x.projeto);
      return projeto ? 'p|' + chaveTexto(projeto)
        : 'c|' + chaveTexto(x.cliente) + '|' + chaveTexto(x.dimensoes);
    }
    if (tipo === 'shiftLeaders')
      return chaveTexto(typeof x === 'string' ? x : x.nome);
    if (tipo === 'materiasPrimas') {
      const m = normalizarMateriaPrima(cloneJson(x) || {});
      return [txt(m.tipo), txt(m.lote), txt(m.fabricante), m.dataHoraInicio,
        m.horaInicio, m.escopo === 'posto' ? 'posto' : 'geral', txt(m.obs),
        JSON.stringify(m.historicoLotes || [])].map(chaveTexto).join('|');
    }
    if (tipo === 'inspetores')
      return chaveTexto(x.nome) + '|' + chaveTexto(x.matricula);
    if (tipo === 'instrumentos')
      return chaveTexto(x.nome) + '|' + chaveTexto(x.codigo);
    return '';
  }
  function limparCadastro(tipo, item) {
    const x = item || {};
    if (tipo === 'projetos') return { projeto: txt(x.projeto),
      cliente: txt(x.cliente), dimensoes: txt(x.dimensoes) };
    if (tipo === 'shiftLeaders')
      return txt(typeof x === 'string' ? x : x.nome);
    if (tipo === 'materiasPrimas') {
      const m = normalizarMateriaPrima(cloneJson(x) || {});
      m.tipo = txt(m.tipo); m.lote = txt(m.lote);
      m.fabricante = txt(m.fabricante); m.obs = txt(m.obs);
      m.escopo = m.escopo === 'posto' ? 'posto' : 'geral';
      delete m.rotulo;
      return m;
    }
    if (tipo === 'inspetores')
      return { nome: txt(x.nome), matricula: txt(x.matricula) };
    if (tipo === 'instrumentos') return { nome: txt(x.nome),
      codigo: txt(x.codigo), calibracao: txt(x.calibracao),
      situacao: txt(x.situacao) || 'Conforme' };
    return null;
  }
  function erroCadastro(tipo, item) {
    if (!TIPOS_CADASTRO.includes(tipo)) return 'Tipo de cadastro desconhecido.';
    const x = limparCadastro(tipo, item);
    if (tipo === 'projetos' && !x.projeto && !x.cliente && !x.dimensoes)
      return 'Informe ao menos projeto, cliente ou dimensões.';
    if (tipo === 'shiftLeaders' && !x) return 'Informe o nome do Shift Leader.';
    if (tipo === 'materiasPrimas' && !x.tipo) return 'Informe o produto.';
    if (tipo === 'inspetores' && !x.nome) return 'Informe o nome do inspetor.';
    if (tipo === 'instrumentos' && !x.nome) return 'Informe o nome do instrumento.';
    return '';
  }
  function normalizarCadastrosExcluidos(x) {
    const out = {};
    TIPOS_CADASTRO.forEach(t => {
      out[t] = [...new Set((x && Array.isArray(x[t]) ? x[t] : [])
        .map(v => String(v || '')).filter(Boolean))];
    });
    return out;
  }
  function normalizarCadastrosEditados(x) {
    const out = {};
    TIPOS_CADASTRO.forEach(t => {
      const vistos = new Set();
      out[t] = (x && Array.isArray(x[t]) ? x[t] : [])
        .map(item => limparCadastro(t, item))
        .filter(item => {
          if (erroCadastro(t, item)) return false;
          const chave = chaveCadastro(t, item);
          if (vistos.has(chave)) return false;
          vistos.add(chave); return true;
        });
    });
    return out;
  }
  function garantirGestaoCadastros(db) {
    db.cadastrosExcluidos = normalizarCadastrosExcluidos(db.cadastrosExcluidos);
    db.cadastrosEditados = normalizarCadastrosEditados(db.cadastrosEditados);
    return db;
  }
  /* Excluir = tirar das listas/chips de escolha. Reports antigos ficam
     exatamente como foram salvos. */
  function excluirCadastro(db, tipo, item) {
    if (!db || erroCadastro(tipo, item) && !chaveCadastro(tipo, item))
      return { ok: false, erro: 'Item não encontrado.' };
    garantirGestaoCadastros(db);
    const chave = chaveCadastro(tipo, item);
    if (!db.cadastrosExcluidos[tipo].includes(chave))
      db.cadastrosExcluidos[tipo].push(chave);
    db.cadastrosEditados[tipo] = db.cadastrosEditados[tipo]
      .filter(x => chaveCadastro(tipo, x) !== chave);
    if (Array.isArray(db[tipo]))
      db[tipo] = db[tipo].filter(x => chaveCadastro(tipo, x) !== chave);
    return { ok: true, chave };
  }
  /* Editar = a versão corrigida prevalece nas listas; a antiga (inclusive
     a que está em reports antigos) não volta como item separado. */
  function editarCadastro(db, tipo, antigo, novo) {
    const erro = erroCadastro(tipo, novo);
    if (!db || erro) return { ok: false, erro: erro || 'Item não encontrado.' };
    garantirGestaoCadastros(db);
    const item = limparCadastro(tipo, novo);
    const chaveAntiga = chaveCadastro(tipo, antigo);
    const chaveNova = chaveCadastro(tipo, item);
    db.cadastrosExcluidos[tipo] = db.cadastrosExcluidos[tipo]
      .filter(c => c !== chaveNova);
    if (chaveAntiga && chaveAntiga !== chaveNova &&
        !db.cadastrosExcluidos[tipo].includes(chaveAntiga))
      db.cadastrosExcluidos[tipo].push(chaveAntiga);
    db.cadastrosEditados[tipo] = [item].concat(db.cadastrosEditados[tipo]
      .filter(x => chaveCadastro(tipo, x) !== chaveAntiga &&
                   chaveCadastro(tipo, x) !== chaveNova));
    if (Array.isArray(db[tipo]))
      db[tipo] = [item].concat(db[tipo]
        .filter(x => chaveCadastro(tipo, x) !== chaveAntiga &&
                     chaveCadastro(tipo, x) !== chaveNova));
    return { ok: true, item, chaveAntiga, chaveNova };
  }
  /* Usou de novo (adicionou no report / salvou report com o item):
     volta a ficar cadastrado nas listas. */
  function reativarCadastro(db, tipo, item) {
    if (!db || !TIPOS_CADASTRO.includes(tipo)) return false;
    garantirGestaoCadastros(db);
    const chave = chaveCadastro(tipo, item);
    const antes = db.cadastrosExcluidos[tipo].length;
    db.cadastrosExcluidos[tipo] = db.cadastrosExcluidos[tipo]
      .filter(c => c !== chave);
    return db.cadastrosExcluidos[tipo].length !== antes;
  }
  function reativarCadastrosDoTurno(db, turno) {
    if (!db || !turno) return;
    reativarCadastro(db, 'projetos', turno);
    expandirPostos([turno]).forEach(p => {
      if (txt(p.shiftLeader)) reativarCadastro(db, 'shiftLeaders', p.shiftLeader);
      (p.materiasPrimas || []).forEach(m => reativarCadastro(db, 'materiasPrimas', m));
      (p.inspetores || []).forEach(i => reativarCadastro(db, 'inspetores', i));
      (p.instrumentos || []).forEach(i => reativarCadastro(db, 'instrumentos', i));
    });
  }

  /* v65: listas de dados salvos para o verificador ESCOLHER — nada entra
     sozinho no novo report. Reúne cadastros e reports antigos (inclusive
     o de ontem), mais recentes primeiro, sem duplicar. Em todos os temas
     vale o mesmo fluxo: escolher um cadastrado ou cadastrar um novo. */
  function opcoesDadosSalvos(dados) {
    const d = dados || {};
    /* v86: item excluído em Cadastros não volta das listas (nem pelo
       report antigo); item editado prevalece sobre a versão antiga. */
    const excluidosCad = normalizarCadastrosExcluidos(d.cadastrosExcluidos);
    const editadosCad = normalizarCadastrosEditados(d.cadastrosEditados);
    const chavesEditadas = {};
    TIPOS_CADASTRO.forEach(t => {
      chavesEditadas[t] = new Set(editadosCad[t].map(x => chaveCadastro(t, x)));
    });
    const foraDasListas = (tipo, item, fonte) => {
      const chave = chaveCadastro(tipo, item);
      return excluidosCad[tipo].includes(chave) ||
        (fonte !== 'editado' && chavesEditadas[tipo].has(chave));
    };
    const ordenados = reportsPorRecencia(d.reports || [])
      .map(r => normalizarReportTurno(r));
    const postos = ordenados.flatMap(r => expandirPostos([r]));
    const rotuloProjeto = x => [x.projeto, x.cliente, x.dimensoes]
      .map(txt).filter(Boolean).join(' · ');
    const projetosMap = new Map();
    const juntarProjeto = (x0, fonte) => {
      const x = { projeto: txt(x0 && x0.projeto), cliente: txt(x0 && x0.cliente),
        dimensoes: txt(x0 && x0.dimensoes) };
      if (!x.projeto && !x.cliente && !x.dimensoes) return;
      if (foraDasListas('projetos', x, fonte)) return;
      const chave = x.projeto ? 'p|' + chaveTexto(x.projeto)
        : 'c|' + chaveTexto(x.cliente) + '|' + chaveTexto(x.dimensoes);
      const atual = projetosMap.get(chave);
      if (!atual) projetosMap.set(chave, x);
      else { if (!atual.cliente) atual.cliente = x.cliente;
        if (!atual.dimensoes) atual.dimensoes = x.dimensoes; }
    };
    editadosCad.projetos.forEach(x => juntarProjeto(x, 'editado'));
    ordenados.forEach(x => juntarProjeto(x));
    [...(d.projetos || [])].reverse().forEach(x => juntarProjeto(x));
    const projetos = [...projetosMap.values()]
      .map(x => Object.assign({}, x, { rotulo: rotuloProjeto(x) }));

    const shiftMap = new Map();
    const juntarShift = (nome, fonte) => { const n = txt(nome);
      if (n && !foraDasListas('shiftLeaders', n, fonte) &&
          !shiftMap.has(chaveTexto(n))) shiftMap.set(chaveTexto(n), n); };
    editadosCad.shiftLeaders.forEach(n => juntarShift(n, 'editado'));
    postos.forEach(p => juntarShift(p.shiftLeader));
    [...(d.shiftLeaders || [])].reverse().forEach(n => juntarShift(n));

    /* v88: lote substituído/trocado sai das sugestões de preenchimento —
       só o lote atual de cada produto é oferecido nos cards/chips (e em
       Cadastros). O lote antigo continua no histórico geral: reports
       salvos e Consulta e Análise (summarize conta todos os lotes da
       linha do tempo) não são tocados.
       Como se sabe qual é o atual: a fonte mais recente define — item
       editado em Cadastros, matéria-prima recém-cadastrada que ainda não
       entrou em report salvo, e depois os reports do mais recente para o
       mais antigo (lotes do mesmo turno valem juntos; troca registrada
       na linha do tempo aposenta o lote anterior mesmo dentro do turno).
       Matéria-prima específica de posto é julgada por posto: lote de
       outro posto não aposenta o deste. Item excluído em Cadastros também
       define o lote atual, para o substituído não renascer no lugar dele. */
    const mpMap = new Map();
    const prepararMP = (m0, contexto) => {
      const m = normalizarMateriaPrima(cloneJson(m0) || {});
      m.tipo = txt(m.tipo); m.lote = txt(m.lote); m.fabricante = txt(m.fabricante);
      m.obs = txt(m.obs); m.escopo = m.escopo === 'posto' ? 'posto' : 'geral';
      if (!m.tipo) return null;
      return { m, contexto: contexto || '',
        grupo: chaveTexto(m.tipo) + '|' + m.escopo +
          (m.escopo === 'posto' ? '|' + (contexto || '') : ''),
        chave: [m.tipo, m.lote, m.fabricante, m.dataHoraInicio,
          m.horaInicio, m.escopo, m.obs,
          JSON.stringify(m.historicoLotes || [])].map(chaveTexto).join('|') };
    };
    const lotesAtuaisMP = new Map(); /* grupo -> Set de lotes vigentes */
    const juntarLoteMP = (lote, fonte) => {
      const cands = (lote || []).map(x => prepararMP(x.m0, x.contexto))
        .filter(Boolean);
      /* Lotes aposentados por troca registrada neste lote de fontes. */
      const aposentados = new Map();
      cands.forEach(c => {
        (c.m.historicoLotes || []).slice(0, -1).forEach(h => {
          if (!txt(h.lote)) return;
          if (!aposentados.has(c.grupo)) aposentados.set(c.grupo, new Set());
          aposentados.get(c.grupo).add(chaveTexto(h.lote));
        });
      });
      /* Grupo ainda sem lote vigente: este lote de fontes define. */
      cands.forEach(c => {
        if (!c.m.lote || lotesAtuaisMP.has(c.grupo)) return;
        if (!lotesAtuaisMP.has(c.grupo)) lotesAtuaisMP.set(c.grupo, new Set());
      });
      cands.forEach(c => {
        if (!c.m.lote) return;
        const vigentes = lotesAtuaisMP.get(c.grupo);
        if (!vigentes || vigentes.size) return;
        cands.filter(x => x.grupo === c.grupo && x.m.lote &&
          !(aposentados.get(c.grupo) || new Set()).has(chaveTexto(x.m.lote)))
          .forEach(x => vigentes.add(chaveTexto(x.m.lote)));
        /* Só havia lote aposentado neste turno (ex.: troca sem lote novo
           legível): ele continua vigente para não sumir a sugestão. */
        if (!vigentes.size) vigentes.add(chaveTexto(c.m.lote));
      });
      cands.forEach(c => {
        const vigentes = lotesAtuaisMP.get(c.grupo);
        if (c.m.lote && vigentes && !vigentes.has(chaveTexto(c.m.lote))) return;
        if (foraDasListas('materiasPrimas', c.m, fonte)) return;
        if (mpMap.has(c.chave)) return;
        c.m.rotulo = [c.m.tipo, c.m.lote ? 'lote ' + c.m.lote : '',
          c.m.fabricante,
          c.m.dataHoraInicio ? fmtDataHora(c.m.dataHoraInicio) : c.m.horaInicio,
          c.m.escopo === 'posto' ? 'só neste posto' : 'geral']
          .filter(Boolean).join(' · ');
        mpMap.set(c.chave, c.m);
      });
    };
    const contextoPostoMP = p => [p.areaId || p.area, p.plantaId || p.planta,
      p.postoId || p.posto].map(chaveTexto).join('|');
    const lotesDosReports = ordenados.map(r => expandirPostos([r])
      .flatMap(p => (p.materiasPrimas || [])
        .map(m0 => ({ m0, contexto: contextoPostoMP(p) }))));
    const chavesMPReports = new Set(lotesDosReports.flat()
      .map(x => { const c = prepararMP(x.m0, x.contexto); return c && c.chave; })
      .filter(Boolean));
    const chavesMPEditadas = new Set(editadosCad.materiasPrimas
      .map(m0 => { const c = prepararMP(m0); return c && c.chave; })
      .filter(Boolean));
    juntarLoteMP(editadosCad.materiasPrimas.map(m0 => ({ m0 })), 'editado');
    /* Recém-cadastrada (ainda fora de report salvo): é o lote vigente,
       mesmo que o report antigo ainda mostre o lote substituído. */
    (d.materiasPrimas || []).forEach(m0 => {
      const c = prepararMP(m0);
      if (c && !chavesMPReports.has(c.chave) && !chavesMPEditadas.has(c.chave))
        juntarLoteMP([{ m0 }]);
    });
    lotesDosReports.forEach(lote => juntarLoteMP(lote));
    (d.materiasPrimas || []).forEach(m0 => juntarLoteMP([{ m0 }]));

    const inspMap = new Map();
    const juntarInsp = (i0, fonte) => {
      const i = { nome: txt(i0 && i0.nome), matricula: txt(i0 && i0.matricula) };
      if (!i.nome || foraDasListas('inspetores', i, fonte)) return;
      const chave = chaveTexto(i.nome) + '|' + chaveTexto(i.matricula);
      if (!inspMap.has(chave))
        inspMap.set(chave, Object.assign({}, i,
          { rotulo: i.nome + (i.matricula ? ' · matrícula ' + i.matricula : '') }));
    };
    editadosCad.inspetores.forEach(i => juntarInsp(i, 'editado'));
    postos.forEach(p => (p.inspetores || []).forEach(i => juntarInsp(i)));
    [...(d.inspetores || [])].reverse().forEach(i => juntarInsp(i));

    const instMap = new Map();
    const juntarInst = (i0, fonte) => {
      const i = { nome: txt(i0 && i0.nome), codigo: txt(i0 && i0.codigo),
        calibracao: txt(i0 && i0.calibracao),
        situacao: txt(i0 && i0.situacao) || 'Conforme' };
      if (!i.nome || foraDasListas('instrumentos', i, fonte)) return;
      const chave = chaveTexto(i.nome) + '|' + chaveTexto(i.codigo);
      if (!instMap.has(chave))
        instMap.set(chave, Object.assign({}, i, { rotulo: [i.nome, i.codigo,
          i.calibracao ? 'calibração ' + dataBR(i.calibracao) : '', i.situacao]
          .filter(Boolean).join(' · ') }));
    };
    editadosCad.instrumentos.forEach(i => juntarInst(i, 'editado'));
    postos.forEach(p => (p.instrumentos || []).forEach(i => juntarInst(i)));
    [...(d.instrumentos || [])].reverse().forEach(i => juntarInst(i));

    const recebProdutos = new Map(), recebFornecedores = new Map();
    postos.forEach(p => (p.recebimentos || []).forEach(r => {
      const prod = txt(r && r.produto), forn = txt(r && r.fornecedor);
      if (prod && !recebProdutos.has(chaveTexto(prod))) recebProdutos.set(chaveTexto(prod), prod);
      if (forn && !recebFornecedores.has(chaveTexto(forn))) recebFornecedores.set(chaveTexto(forn), forn);
    }));
    /* Checklists já cadastrados em QUALQUER área/planta/posto do sistema. */
    const checklists = [];
    (d.estrutura || []).forEach(a => (a.plantas || []).forEach(pl =>
      (pl.postos || []).forEach(st => {
        const itens = (st.itens || []).filter(it => txt(it && it.nome));
        if (!itens.length) return;
        checklists.push({ areaId: a.id, plantaId: pl.id, postoId: st.id,
          area: a.nome, planta: pl.nome, posto: st.nome,
          itens: itens.map(it => Object.assign({}, cloneJson(it))),
          rotulo: a.nome + ' · ' + pl.nome + ' · ' + st.nome +
            ' (' + itens.length + (itens.length === 1 ? ' item' : ' itens') + ')' });
      })));
    return { projetos,
      clientes: [...new Set(projetos.map(x => x.cliente).filter(Boolean))],
      dimensoes: [...new Set(projetos.map(x => x.dimensoes).filter(Boolean))],
      shiftLeaders: [...shiftMap.values()],
      materiasPrimas: [...mpMap.values()],
      inspetores: [...inspMap.values()],
      instrumentos: [...instMap.values()], checklists,
      recebimentoProdutos: [...recebProdutos.values()],
      recebimentoFornecedores: [...recebFornecedores.values()] };
  }
  /* v64: matéria-prima pré-preenchida continua editável campo a campo,
     sem perder a linha do tempo: lote/fabricante editados são os atuais
     (última entrada); data e hora editada é a de início (primeira). */
  function atualizarMateriaPrimaEditada(m0, campo, valor) {
    const m = normalizarMateriaPrima(cloneJson(m0) || {});
    const v = txt(valor);
    if (campo === 'tipo') m.tipo = v;
    else if (campo === 'obs') m.obs = v;
    else if (campo === 'escopo') m.escopo = v === 'posto' ? 'posto' : 'geral';
    else if (campo === 'lote' || campo === 'fabricante') {
      m[campo] = v;
      if (!m.historicoLotes.length)
        m.historicoLotes = [entradaLote({ lote: m.lote, fabricante: m.fabricante,
          dataHora: m.dataHoraInicio, hora: m.horaInicio })];
      else m.historicoLotes[m.historicoLotes.length - 1][campo] = v;
    } else if (campo === 'dataHoraInicio') {
      m.dataHoraInicio = dataHoraValida(v) ? v.slice(0, 16) : '';
      m.horaInicio = m.dataHoraInicio ? m.dataHoraInicio.slice(11, 16) : '';
      if (!m.historicoLotes.length)
        m.historicoLotes = [entradaLote({ lote: m.lote, fabricante: m.fabricante,
          dataHora: m.dataHoraInicio, hora: m.horaInicio })];
      else { m.historicoLotes[0].dataHora = m.dataHoraInicio;
        m.historicoLotes[0].hora = m.horaInicio; }
    }
    return normalizarMateriaPrima(m);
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
    const mp = materiasPrimasSaida(r);
    if (mp.length) { const comPosto = mp.some(m => m.especificaPosto);
      L.push('', b + 'Matérias-primas' + b,
        b + 'Produto | Lote | Fabricante | Data e hora' + (comPosto ? ' | Posto' : '') + b);
      mp.forEach(m => { L.push('- ' + [m.produto + (m.obs ? ' — ' + m.obs : ''), m.lote,
        m.fabricante, m.dataHora]
        .concat(comPosto ? [m.posto] : []).join(' | '));
        (m.trocas || []).forEach(t => L.push('  ' + t)); }); }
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
      aplicarCalculosChecklist(parametrosDe(r)).filter(c => paramPreenchido(c) && !ehNaoAplicavel(c)).forEach(c => L.push('- ' + nomeInspecaoComUnidade(c) +
        (valorComUnidade(c) ? ': ' + valorSemUnidade(c) : '') +
        (textoFaixa(c) ? ' (' + textoFaixa(c) + ')' : '') +
        (c.status ? ' — ' + labelStatus(c.status) : '') +
        (alertaFaixaTexto(c) ? ' — ' + alertaFaixaTexto(c) : ''))); }
    if (sectionVisible(r, 'tubos') && !ehParametros(r) && (r.tubos || []).length) { L.push('', b + 'Tubos (' + r.tubos.length + ')' + b);
      SITUACOES.concat([...new Set(r.tubos.map(t => nomeSituacaoAtual(t.situacao) || 'Sem situação'))].filter(x => !SITUACOES.includes(x)))
        .forEach(sit => { const lista = r.tubos.filter(t => (nomeSituacaoAtual(t.situacao) || 'Sem situação') === sit);
          if (lista.length) { L.push(b + sit + ' (' + lista.length + '):' + b); lista.forEach(t => L.push('- ' + tubeLine(t))); } }); }
    if (sectionVisible(r, 'tubos') && (r.recebimentos || []).length) { L.push('', b + 'Recebimentos' + b); r.recebimentos.forEach(x => L.push('- ' + x.produto + (x.fornecedor ? ' | ' + x.fornecedor : '') + (x.lote ? ' | Lote ' + x.lote : '') + (x.quantidade ? ' | Qtd. ' + x.quantidade : '') + ' — ' + (x.resultado || '') + (x.motivo ? ' — Motivo: ' + x.motivo : ''))); }
    /* v76: sem valores de inspeção dos tubos no texto do e-mail/WhatsApp
       (só situação e motivo); valores completos ficam no relatório/PDF.
       Parâmetros do posto mantêm os valores, pois são o registro do posto. */
    if (sectionVisible(r, 'resumo')) { sec('Ocorrências', r.ocorrencias);
    sec('Paradas', r.paradas); sec('Segurança', r.seguranca);
    /* v81: pendência do tubo que terminou Retrabalhado/Liberado não vai
       no corpo do e-mail/WhatsApp (histórico segue na lista de tubos). */
    sec('Pendências (passagem de turno)',
      filtrarPendenciasResolvidas(r.pendencias, r.tubos)); }
    if (sectionVisible(r, 'uim')) {
      const uim = registroUIMInfo(r);
      sec('Registro no UIM', uim.detalhe.replace(/^Registro no UIM:\s*/i, ''));
    }
    if (sectionVisible(r, 'fotos') && (r.fotos || []).length) {
      const grupos = agruparFotos(r.fotos);
      L.push('', b + 'Fotos de evidência (' + r.fotos.length + ' no PDF)' + b);
      if (grupos.vinculadas.length) { L.push(b + 'Vinculadas (rastreabilidade):' + b);
        grupos.vinculadas.forEach(f => L.push('- ' + legendaFoto(f, r.fotos.indexOf(f)))); }
      if (grupos.gerais.length) { L.push(b + 'Gerais do posto:' + b);
        grupos.gerais.forEach(f => L.push('- ' + legendaFoto(f, r.fotos.indexOf(f)))); }
    }
    L.push('', 'DPV — Digitalização do Processo de Verificação, desenvolvido por Gustavo Thomazzo Garcia.');
    return L.join('\n');
  }
  function csv(reports) {
    const esc = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['data','turno','turno_inicio','turno_fim','area','planta','rotulo_planta','posto','tipo_posto','verificador','projeto','cliente','dimensoes','registro_uim','observacao_uim','tubo','situacao','motivo','parametro','valor','unidade','status_parametro','turno_id','posto_indice','medicoes_espessura','ponto_orvalho','delta_t','alertas_faixa','materias_primas','trocas_de_lote','fotos_evidencias']];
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
      const mpsCsv = materiasPrimasSaida(r);
      const rastreabilidade = mpsCsv.map(m => [[m.produto, m.lote, m.fabricante,
        m.dataHora, m.posto].filter(Boolean).join(' | ')]
        .concat(m.trocas || []).join(' | ')).join(' || ');
      const trocasCsv = mpsCsv.reduce((a, m) => a + m.trocasLote, 0);
      const fotosCsv = (r.fotos || []).map((f, i) => legendaFoto(f, i)).join(' | ');
      if (ehParametros(r)) parametrosDe(r).filter(paramPreenchido).forEach(c =>
        rows.push(base.concat(['', '', '', nomeItemAtual(c.nome), valorExibicao(c), c.unidade || '', c.status ? labelStatus(c.status) : '', r.turnoId || r.id || '', (r.postoIndice || 0) + 1, espessuras, orvalhos, deltas, alertas, rastreabilidade, trocasCsv, fotosCsv])));
      else (r.tubos || []).forEach(t => rows.push(base.concat([t.numero, nomeSituacaoAtual(t.situacao), t.motivo, '', '', '', '', r.turnoId || r.id || '', (r.postoIndice || 0) + 1,
        calculadas.filter(l => l.origem === 'Tubo ' + txt(t.numero) && ehEspessura12(l.nome)).map(l => l.nome + ': ' + l.valor).join(' | '),
        calculadas.filter(l => l.origem === 'Tubo ' + txt(t.numero) && ehPontoOrvalho(l.nome)).map(l => l.valor + (l.unidade ? ' ' + l.unidade : '')).join(' | '),
        calculadas.filter(l => l.origem === 'Tubo ' + txt(t.numero) && ehDeltaT(l.nome)).map(l => l.valor + (l.unidade ? ' ' + l.unidade : '') + (l.faixa ? ' (' + l.faixa + ')' : '')).join(' | '),
        calculadas.filter(l => l.origem === 'Tubo ' + txt(t.numero) && l.foraFaixa).map(l => l.nome + ': ' + l.alertaFaixa).join(' | '), rastreabilidade, trocasCsv, fotosCsv]))); });
    return rows.map(r => r.map(esc).join(';')).join('\n');
  }

  const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  /* ---------- v81: tubo repetido + pendência que baixa ----------
     O mesmo tubo pode ser lançado de novo no turno (ex.: Pendente e,
     depois do retrabalho, Retrabalhado). O histórico fica preservado —
     todos os lançamentos seguem na matriz/detalhe/CSV — mas a situação
     FINAL do tubo manda nas pendências: se o último lançamento é
     Retrabalhado ou Liberado, a pendência anterior sai da compilação
     do Geral (e das pendências do posto). Se voltar a Pendente depois,
     a pendência reabre. Número repetido é identificado e avisado na
     tela antes de adicionar, sem travar o lançamento legítimo. */
  const SITUACOES_RESOLVEM_PENDENCIA = ['Retrabalhado', 'Liberado'];
  const chaveNumeroTubo = numero => semAcento(numero).trim()
    .replace(/\s*-\s*/g, '-').replace(/\s+/g, ' ');
  function historicoTubosPorNumero(tubos) {
    const mapa = new Map();
    (tubos || []).forEach(t => {
      const chave = chaveNumeroTubo(t && t.numero);
      if (!chave) return;
      if (!mapa.has(chave)) mapa.set(chave,
        { chave, numero: txt(t.numero), lancamentos: [] });
      mapa.get(chave).lancamentos.push(Object.assign({}, t,
        { situacao: nomeSituacaoAtual(t.situacao) }));
    });
    mapa.forEach(h => {
      h.situacaoFinal = h.lancamentos[h.lancamentos.length - 1].situacao;
      h.tevePendente = h.lancamentos.some(t => t.situacao === 'Pendente');
      h.pendenciaResolvida = h.tevePendente &&
        SITUACOES_RESOLVEM_PENDENCIA.includes(h.situacaoFinal);
      h.repetido = h.lancamentos.length > 1;
    });
    return mapa;
  }
  /* Tubos repetidos no turno (mesmo número lançado mais de uma vez). */
  function tubosRepetidos(tubos) {
    return [...historicoTubosPorNumero(tubos).values()].filter(h => h.repetido)
      .map(h => ({ numero: h.numero, situacaoFinal: h.situacaoFinal,
        situacoes: h.lancamentos.map(t => t.situacao),
        pendenciaResolvida: h.pendenciaResolvida }));
  }
  /* Pendências ainda abertas: último lançamento Pendente, uma por tubo
     (vale o motivo do lançamento pendente mais recente). */
  function tubosPendentesAbertos(tubos) {
    const abertos = [];
    historicoTubosPorNumero(tubos).forEach(h => {
      if (h.situacaoFinal !== 'Pendente') return;
      const ultimo = [...h.lancamentos].reverse()
        .find(t => t.situacao === 'Pendente');
      if (ultimo) abertos.push(ultimo);
    });
    return abertos;
  }
  /* Pendências baixadas: tubo que foi Pendente e terminou Retrabalhado
     ou Liberado no mesmo turno. */
  function pendenciasResolvidasTubos(tubos) {
    return [...historicoTubosPorNumero(tubos).values()]
      .filter(h => h.pendenciaResolvida)
      .map(h => ({ numero: h.numero, situacaoFinal: h.situacaoFinal }));
  }
  /* Tira do texto de pendências as linhas do tubo cuja pendência baixou
     (linha que cita o número e fala em pendente/pendência), sem apagar
     linha que também cita outro tubo ainda pendente. */
  function filtrarPendenciasResolvidas(texto, tubos) {
    const resolvidas = pendenciasResolvidasTubos(tubos);
    if (!resolvidas.length || !txt(texto)) return txt(texto);
    const abertos = tubosPendentesAbertos(tubos)
      .map(t => chaveNumeroTubo(t.numero));
    const linhas = String(texto).split(/\r?\n/).filter(linha => {
      const l = semAcento(linha);
      if (!/pendent/.test(l)) return true;
      const citaResolvido = resolvidas.some(r =>
        l.includes(chaveNumeroTubo(r.numero)));
      if (!citaResolvido) return true;
      return abertos.some(chave => chave && l.includes(chave));
    });
    return linhas.join('\n').trim();
  }
  /* Aviso de tubo repetido ao lançar: identifica o lançamento anterior
     e o que acontece com a pendência. Vazio quando o número é novo. */
  function avisoTuboRepetido(numero, tubos, situacaoNova) {
    const chave = chaveNumeroTubo(numero);
    if (!chave) return '';
    const anteriores = (tubos || []).filter(t =>
      chaveNumeroTubo(t && t.numero) === chave);
    if (!anteriores.length) return '';
    const situacoes = anteriores.map(t => nomeSituacaoAtual(t.situacao));
    const ultima = situacoes[situacoes.length - 1];
    const nova = nomeSituacaoAtual(situacaoNova);
    let aviso = '⚠️ Tubo ' + txt(numero) + ' já lançado neste turno como ' +
      situacoes.join(' → ') + ' (repetido).';
    if (ultima === 'Pendente' && SITUACOES_RESOLVEM_PENDENCIA.includes(nova))
      aviso += ' Ao adicionar como ' + nova + ', a pendência dele sai da ' +
        'compilação do Geral — o histórico dos lançamentos fica preservado.';
    else if (nova && nova === ultima)
      aviso += ' Confira se não é lançamento duplicado; se for uma nova ' +
        'verificação do mesmo tubo, adicione e o histórico fica preservado.';
    else
      aviso += ' Se for uma nova verificação do mesmo tubo, adicione e o ' +
        'histórico fica preservado.';
    return aviso;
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
    const fotos = (Array.isArray(raw.fotos) ? raw.fotos : []).slice(0, 12)
      .map(f => { const o = normalizarFoto(f);
        o.associacao = txt(f && f.associacao) || o.vinculo; return o; })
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
      situacaoTubo: nomeSituacaoAtual(raw.situacaoTubo), resultadoItem: txt(raw.resultadoItem)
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
      situacaoTubo: nomeSituacaoAtual(tubo.situacao)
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
    if (nc.fotos.length) { const grupos = agruparFotos(nc.fotos);
      L.push(b + 'Fotos de evidência (' + nc.fotos.length + '):' + b);
      if (grupos.vinculadas.length) { L.push(b + 'Vinculadas (rastreabilidade):' + b);
        grupos.vinculadas.forEach(f => L.push('- ' + legendaFoto(f, nc.fotos.indexOf(f)))); }
      if (grupos.gerais.length) { L.push(b + 'Gerais:' + b);
        grupos.gerais.forEach(f => L.push('- ' + legendaFoto(f, nc.fotos.indexOf(f)))); } }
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
      fotos: nc.fotos.map((f, i) => ({ src: f.src, vinculo: fotoVinculo(f),
        legenda: legendaFoto(f, i) })),
      ...(() => { const g = agruparFotos(nc.fotos.map((f, i) => ({
        src: f.src, vinculo: fotoVinculo(f), legenda: legendaFoto(f, i) })));
        return { fotosGerais: g.gerais, fotosVinculadas: g.vinculadas }; })() };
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
    if (tubos.length) { const por = {}; tubos.forEach(t => { const sit = nomeSituacaoAtual(t.situacao) || 'Sem situação'; por[sit] = (por[sit] || 0) + 1; });
      partes.push(plural(tubos.length, 'tubo verificado', 'tubos verificados') + ': ' +
        Object.entries(por).map(([k, v]) => v + ' ' + (k === 'Corte de Compressão' ? 'CP' : k.toLowerCase())).join(', ')); }
    if (recs.length) { const por = {}; recs.forEach(x => por[x.resultado || 'Sem resultado'] = (por[x.resultado || 'Sem resultado'] || 0) + 1);
      partes.push(plural(recs.length, 'recebimento', 'recebimentos') + ': ' +
        Object.entries(por).map(([k, v]) => v + ' ' + k.toLowerCase()).join(', ')); }
    return partes.length ? partes.join('; ') + '.' : (ehParametros(r) ? 'Sem parâmetros lançados neste report.' : 'Sem tubos ou recebimentos lançados neste report.');
  }
  function tubosPorSituacao(r) {
    const tubos = (r && r.tubos) || [], grupos = [];
    SITUACOES.concat([...new Set(tubos.map(t => nomeSituacaoAtual(t.situacao) || 'Sem situação'))].filter(x => !SITUACOES.includes(x)))
      .forEach(sit => { const lista = tubos.filter(t => (nomeSituacaoAtual(t.situacao) || 'Sem situação') === sit)
          .map(t => Object.assign({}, t, { situacao: nomeSituacaoAtual(t.situacao) }));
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
    const td = (v, style) => '<td style="border:1px solid #d7dee5;padding:6px 8px;' + (style || '') + '">' + escHtml(v || '').replace(/\n/g, '<br>') + '</td>';
    /* v85: cabeçalho azul escuro com texto branco também no Outlook, que
       ignorava o color:#fff — bgcolor + background-color + <font color>
       + color:#ffffff !important reforçam o contraste em qualquer cliente. */
    const th = v => '<th bgcolor="#003366" style="border:1px solid #003366;background-color:#003366;color:#ffffff !important;padding:6px 8px;text-align:left"><font color="#ffffff"><b>' + escHtml(v) + '</b></font></th>';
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
      const mp = materiasPrimasSaida(r);
      if (mp.length) { const comPosto = mp.some(m => m.especificaPosto);
        H.push('<p style="margin:10px 0 4px"><b>Matérias-primas</b></p>' +
        '<table style="border-collapse:collapse;width:100%;max-width:760px"><tr>' + th('Produto') + th('Lote') + th('Fabricante') + th('Data e hora') + (comPosto ? th('Posto') : '') + '</tr>' +
        mp.map(m => '<tr>' + td(m.produto + (m.obs ? ' — ' + m.obs : '')) + td(m.lote) + td(m.fabricante) + td(m.dataHora) + (comPosto ? td(m.posto) : '') + '</tr>' +
          (m.trocas || []).map(t => '<tr><td colspan="' + (comPosto ? 5 : 4) +
            '" style="border:1px solid #d7dee5;padding:6px 8px 6px 22px;color:#52677a;font-style:italic">' +
            escHtml(t) + '</td></tr>').join('')).join('') + '</table>'); }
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
          .filter(c => paramPreenchido(c) && !ehNaoAplicavel(c)).map(c => nomeInspecaoComUnidade(c) +
          (valorComUnidade(c) ? ': ' + valorSemUnidade(c) : '') +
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
      /* v76: e-mail enxuto — tubo só com situação e motivo (tubeLine);
         valores das inspeções ficam no relatório/PDF. */
      if (sectionVisible(r, 'resumo')) { linha('Ocorrências', r.ocorrencias);
        linha('Paradas', r.paradas); linha('Segurança', r.seguranca);
        linha('Pendências (passagem de turno)',
          filtrarPendenciasResolvidas(r.pendencias, r.tubos)); }
      if (sectionVisible(r, 'uim')) {
        const uim = registroUIMInfo(r);
        linha('Registro no UIM', uim.detalhe.replace(/^Registro no UIM:\s*/i, ''));
      }
      if (sectionVisible(r, 'fotos') && (r.fotos || []).length) {
        const grupos = agruparFotos(r.fotos);
        const blocoFotos = (titulo, lista) => lista.length
          ? '<b>' + titulo + ':</b><br>' + lista.map(f =>
              '- ' + escHtml(legendaFoto(f, r.fotos.indexOf(f)))).join('<br>') : '';
        H.push('<p style="margin:10px 0 0"><b>Fotos de evidência (' + r.fotos.length +
          ' no PDF)</b>' +
          (grupos.vinculadas.length ? '<br>' + blocoFotos('Vinculadas (rastreabilidade)', grupos.vinculadas) : '') +
          (grupos.gerais.length ? '<br>' + blocoFotos('Gerais do posto', grupos.gerais) : '') + '</p>');
      }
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
        linhaG('Não conformidades', geral.ncs) +
        linhaG('Paradas', geral.paradas) + linhaG('Segurança', geral.seguranca) +
        linhaG('Pendências (passagem de turno)', geral.pendencias) +
        linhaG('Registro no UIM', uimG.detalhe.replace(/^Registro no UIM:\s*/i, '')) + '</div>';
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
     segurança, pendências, registro no UIM, fotos e assinatura ao final.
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
      ['sem pendencias', 'sem pendencias.', 'sem incidentes', 'sem incidentes.',
       'sem impactos no turno.', 'sem impactos a producao, qualidade ou liberacao dos tubos neste turno.'])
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
    'Retrabalhado': ['RETRABALHADOS', 'teal']
  };
  const ORDEM_GRUPOS = ['Liberado','Pendente','Reprovado','Sucateado','Corte de Compressão','Não acompanhado','Retrabalhado'];
  /* v57: CP e Outro (personalizada) iguais às outras situações na matriz:
     selo maiúsculo colorido na frente do tubo, linha mesclada no padrão
     Pendente/Não acompanhado e presença no detalhe. */
  const seloSituacaoTubo = sit => sit === 'Corte de Compressão' ? 'CP' : '';
  const corSituacaoTubo = sit => sit === 'Corte de Compressão' ? 'roxo'
    : ehSituacaoPersonalizada(sit) ? 'outra' : '';
  const sitMescladaMatriz = sit => sit === 'Pendente' || sit === 'Não acompanhado' ||
    sit === 'Corte de Compressão' || ehSituacaoPersonalizada(sit);
  const sitPlural = (sit, n) => {
    const mapa = { 'Liberado': 'liberado', 'Pendente': 'pendente', 'Reprovado': 'reprovado',
      'Sucateado': 'sucateado', 'Não acompanhado': 'não acompanhado',
      'Corte de Compressão': 'CP', 'Retrabalhado': 'retrabalhado' };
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
    const tubos = vis('tubos') && !ehParametros(r)
      ? (r.tubos || []).map(t => Object.assign({}, t, { situacao: nomeSituacaoAtual(t.situacao) })) : [];
    const recs = vis('tubos') ? (r.recebimentos || []) : [];
    /* v81: pendência aberta é a do tubo cuja situação final é Pendente;
       mesmo tubo Retrabalhado/Liberado depois baixa a pendência. */
    const pendentesTubos = tubosPendentesAbertos(tubos);
    const comOcorrencia = vis('resumo') && !ehSemRegistro(r.ocorrencias);
    const comPendencia = pendentesTubos.length > 0 || parametros.some(c => c.status === 'pendente') ||
      (vis('resumo') && !ehSemRegistro(filtrarPendenciasResolvidas(r.pendencias, tubos)));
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
    /* v61/v73: unidade do item no cabeçalho da matriz — "FBE (mm)",
       "FBE+AE (mm)" — em duas linhas (item / unidade); a célula leva só
       o número, sem unidade na frente nem depois dele. */
    const itens = itensVisiveis.map(nome => {
      const unidades = [...new Set(tubosCalc.flatMap(t => (t.checklist || [])
        .filter(c => txt(c.nome) === nome && !ehNaoAplicavel(c))
        .map(c => txt(c.unidade)).filter(Boolean)))];
      const abrev = abrevItem(nome, usadas);
      const unidade = unidades.join(' / ');
      return { nome, abrev, unidade,
        cabecalho: abrev + (unidade ? ' (' + unidade + ')' : '') };
    });
    const grupos = ORDEM_GRUPOS.concat([...new Set(tubos.map(t => t.situacao || 'Sem situação'))]
      .filter(x => !ORDEM_GRUPOS.includes(x)))
      .map(sit => {
        const lista = tubosCalc.filter(t => (t.situacao || 'Sem situação') === sit);
        if (!lista.length) return null;
        const [rotulo, cor] = GRUPO_TUBOS[sit] || [String(sit).toUpperCase(), 'outra'];
        return { situacao: sit, rotulo, cor, tubos: lista.map(t => ({
          numero: txt(t.numero), situacao: sit, motivo: txt(t.motivo),
          selo: seloSituacaoTubo(sit), seloCor: corSituacaoTubo(sit),
          mesclado: sitMescladaMatriz(sit)
            ? (sit === 'Corte de Compressão' ? 'CP — CORTE DE COMPRESSÃO'
              : String(sit).toUpperCase()) : '',
          celulas: itens.map(it => {
            const c = (t.checklist || []).find(x => txt(x.nome) === it.nome);
            /* v62: Não aplicável (e item sem registro neste tubo) vira traço
               cinza na matriz, sem espaço vazio; valor continua fora. */
            if (!c || ehNaoAplicavel(c))
              return { status: 'nao_aplicavel', naoAplicavel: true,
                semRegistro: !c, traco: '—', valor: '', valorMatriz: '',
                valorCompleto: '', unidade: '' };
            return { status: c.status || '', valor: valorExibicao(c),
                  valorMatriz: valorMatriz(c), valorCompleto: valorComUnidade(c),
                  unidade: txt(c.unidade),
                  faixa: textoFaixa(c), foraFaixa: !!alertaFaixaTexto(c),
                  alertaFaixa: alertaFaixaTexto(c) };
          })
        })) };
      }).filter(Boolean);
    const detalhe = [];
    tubosCalc.forEach(t => {
      /* v61: tubo de linha mesclada (Pendente/Não acompanhado/CP/Outro) não
         mostra a matriz célula a célula — os valores dele vão no detalhe. */
      const valoresTubo = valoresChecklistTexto(t.checklist);
      const sufixoValores = valoresTubo
        ? ' Valores das inspeções: ' + valoresTubo + '.' : '';
      if (t.situacao === 'Corte de Compressão' || ehSituacaoPersonalizada(t.situacao))
        detalhe.push({ tubo: txt(t.numero), item: '—', status: t.situacao,
          disposicao: (txt(t.motivo) || (t.situacao === 'Corte de Compressão'
            ? 'Tubo destinado ao corte de compressão (CP).'
            : 'Situação registrada pelo verificador.')) + sufixoValores });
      const excecoes = (t.checklist || []).filter(c =>
        c.status === 'nao_conforme' || c.status === 'pendente' || alertaFaixaTexto(c));
      if (excecoes.length) excecoes.forEach(c => detalhe.push({
        tubo: txt(t.numero), item: nomeInspecaoComUnidade(c),
        status: c.status && c.status !== 'conforme' ? labelStatus(c.status)
          : 'Fora da faixa (sugere Não conforme)',
        disposicao: [alertaFaixaTexto(c) || (valorComUnidade(c) ? 'Valor encontrado: ' + valorSemUnidade(c) +
          (textoFaixa(c) ? ' (' + textoFaixa(c) + ')' : '') : ''),
          txt(t.motivo)]
          .filter(Boolean).join(' — ') || '—'
      }));
      if (excecoes.length && sitMescladaMatriz(t.situacao) && valoresTubo &&
          t.situacao !== 'Corte de Compressão' && !ehSituacaoPersonalizada(t.situacao))
        detalhe.push({ tubo: txt(t.numero), item: 'Valores das inspeções',
          status: t.situacao, disposicao: valoresTubo + '.' });
      else if (!excecoes.length && t.situacao && t.situacao !== 'Liberado' &&
        t.situacao !== 'Corte de Compressão' && !ehSituacaoPersonalizada(t.situacao)) detalhe.push({
        tubo: txt(t.numero), item: '—', status: t.situacao,
        disposicao: (txt(t.motivo) ||
          (t.situacao === 'Não acompanhado' ? 'Liberação não acompanhada, sem inspeção.'
          : t.situacao === 'Pendente' ? 'Aguardando retorno ou definição.' : '—')) +
          (sitMescladaMatriz(t.situacao) ? sufixoValores : '')
      });
    });
    aplicarCalculosChecklist(parametros)
      .filter(c => c.status === 'nao_conforme' || c.status === 'pendente' || alertaFaixaTexto(c))
      .forEach(c => detalhe.push({ tubo: '—', item: nomeInspecaoComUnidade(c),
        status: c.status && c.status !== 'conforme' ? labelStatus(c.status)
          : 'Fora da faixa (sugere Não conforme)',
        disposicao: [alertaFaixaTexto(c) || (valorComUnidade(c) ? 'Valor encontrado: ' + valorSemUnidade(c) +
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
    const paradas = [];
    if (vis('resumo')) {
      if (!ehSemRegistro(r.paradas)) paradas.push(...bullets(r.paradas));
      if (!paradas.length) {
        const presets = [r.paradas].filter(v => txt(v) && ehSemRegistro(v));
        paradas.push(presets.length ? presets.map(v => txt(v)).join(' ')
          : 'Não preenchido.');
      }
    }
    const pendencias = vis('resumo')
      ? bullets(filtrarPendenciasResolvidas(r.pendencias, tubos)) : [];
    /* v74: tubo pendente entra nas pendências com o motivo/disposição
       (v81: só pendência aberta — resolvida pelo mesmo tubo sai). */
    pendentesTubos.forEach(t => {
      if (!pendencias.some(p => p.includes(txt(t.numero))))
        pendencias.push('Tubo ' + txt(t.numero) + ' pendente' +
          (txt(t.motivo) ? ' — Motivo/disposição: ' + txt(t.motivo) : '') + '.');
    });
    const fotos = (completo && vis('fotos') ? (r.fotos || []) : []).map((f, i) => ({
      src: typeof f === 'string' ? f : (f.src || f.dataUrl || ''),
      vinculo: fotoVinculo(f), legenda: legendaFoto(f, i)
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
      materiaPrima: vis('materiaPrima') ? materiasPrimasSaida(r) : [],
      verificacoes: vis('tubos') ? {
        posto: txt(r.posto), tipo: tipoPosto(r), itens, grupos, detalhe,
        /* v82: posto sem inspeções cadastradas (ex.: COFI) ou com todos os
           itens Não aplicável não tem matriz — mas os tubos verificados
           (liberados inclusive) aparecem em lista por situação. */
        semItensChecklist: !itens.length && tubos.length > 0,
        parametros: aplicarCalculosChecklist(parametros).filter(c => !ehNaoAplicavel(c))
          .map(c => ({ nome: nomeItemAtual(c.nome), nomeComUnidade: nomeInspecaoComUnidade(c),
          valor: valorExibicao(c), valorSemUnidade: valorSemUnidade(c),
          valorCompleto: valorComUnidade(c), valorMatriz: valorMatriz(c),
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
            contagem(tubos.map(t => nomeSituacaoAtual(t.situacao) || 'Sem situação')) + '.'
          : recs.length
            ? plural(recs.length, 'recebimento registrado', 'recebimentos registrados') + ': ' +
              contagem(recs.map(x => x.resultado || 'Sem resultado')) + '.'
            : 'Nenhum tubo ou recebimento registrado neste report.',
        medicoesCalculadas: linhasMedicoesCalculadas(r),
        valoresInspecoes: linhasValoresInspecoes(r),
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
      descricao: [], /* v52: só o Geral usa esta seção p/ listar os postos */
      ocorrencias, paradas,
      seguranca: vis('resumo') ? bullets(r.seguranca) : [],
      pendencias, registroUIM: uim, uimDetalhe: vis('uim') ? uim.detalhe : '',
      uimTom: uim.tom, uimStatus: uim.status,
      assinatura: txt(r.verificador), fotos,
      fotosGerais: agruparFotos(fotos).gerais,
      fotosVinculadas: agruparFotos(fotos).vinculadas,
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
  /* v72: unidade editada no lançamento vira cadastro do checklist do posto.
     Atualiza só o item daquele área/planta/posto (índice conferido pelo nome;
     se o índice não bater, procura pelo nome normalizado), inclusive limpar
     a unidade. Assim vale p/ próximo tubo, parâmetros e próximos reports,
     sem mexer em outro posto nem reescrever tubos/reports antigos. */
  function salvarUnidadeChecklistPosto(estrutura, areaId, plantaId, postoId, nome, unidade, indice) {
    const ar = (estrutura || []).find(a => a && a.id === areaId);
    const pl = ar && (ar.plantas || []).find(x => x && x.id === plantaId);
    const st = pl && (pl.postos || []).find(x => x && x.id === postoId);
    if (!st || !Array.isArray(st.itens)) return false;
    const chave = chaveItem(nomeItemAtual(nome));
    let item = Number.isInteger(indice) ? st.itens[indice] : null;
    if (!item || chaveItem(nomeItemAtual(item.nome)) !== chave)
      item = st.itens.find(it => it && chaveItem(nomeItemAtual(it.nome)) === chave);
    if (!item) return false;
    const nova = txt(unidade);
    if (txt(item.unidade) === nova) return false;
    item.unidade = nova;
    return true;
  }

  /* v86: editar/excluir item do checklist de um posto em Cadastros.
     Vale p/ próximos lançamentos daquele posto; tubos/reports antigos
     guardam a própria cópia do checklist e não são reescritos. Faixa de
     aceitação e nº de medições do item são preservados ao editar. */
  function postoDaEstrutura(estrutura, areaId, plantaId, postoId) {
    const ar = (estrutura || []).find(a => a && a.id === areaId);
    const pl = ar && (ar.plantas || []).find(x => x && x.id === plantaId);
    const st = pl && (pl.postos || []).find(x => x && x.id === postoId);
    return st ? { area: ar, planta: pl, posto: st } : null;
  }
  function editarItemChecklist(estrutura, areaId, plantaId, postoId, indice, novo) {
    const destino = postoDaEstrutura(estrutura, areaId, plantaId, postoId);
    if (!destino || !Array.isArray(destino.posto.itens))
      return { ok: false, erro: 'Posto não encontrado.' };
    const itens = destino.posto.itens;
    const item = itens[indice];
    if (!item) return { ok: false, erro: 'Item não encontrado.' };
    const nome = nomeItemAtual(txt(novo && novo.nome));
    if (!nome) return { ok: false, erro: 'Informe o nome da inspeção.' };
    const duplicado = itens.some((it, i) => i !== indice &&
      chaveItem(nomeItemAtual(it.nome)) === chaveItem(nome));
    if (duplicado)
      return { ok: false, erro: 'Já existe “' + nome + '” neste posto.' };
    item.nome = nome;
    item.unidade = txt(novo && novo.unidade);
    if (ehEspessura12(nome)) item.medicoes = 12;
    else if (item.medicoes && !qtdMedicoesItem(item)) delete item.medicoes;
    if (ehDeltaT(nome) && item.faixaMin === undefined)
      item.faixaMin = String(DELTA_T_MINIMO);
    return { ok: true, item, posto: destino.posto };
  }
  function excluirItemChecklist(estrutura, areaId, plantaId, postoId, indice) {
    const destino = postoDaEstrutura(estrutura, areaId, plantaId, postoId);
    if (!destino || !Array.isArray(destino.posto.itens) ||
        !destino.posto.itens[indice])
      return { ok: false, erro: 'Item não encontrado.' };
    const removido = destino.posto.itens.splice(indice, 1)[0];
    return { ok: true, removido, posto: destino.posto };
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
  function fotoComoObjeto(f) { return normalizarFoto(f); }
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
     Shift Leader, resumo/ocorrências/paradas/segurança/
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
    p.fotos = p.fotos.map(normalizarFoto).filter(f => f.src || f.fotoId);
    p.parametros = aplicarCalculosChecklist(p.parametros);
    p.tubos = p.tubos.map(t => Object.assign({}, t, {
      /* v79: situação salva com o nome antigo migra p/ "Retrabalhado" */
      situacao: nomeSituacaoAtual(t && t.situacao),
      checklist: aplicarCalculosChecklist(t && t.checklist) }));
    p.secoesConcluidas = p.secoesConcluidas || {};
    /* v52: campos removidos não voltam ao salvar/sair; report antigo abre
       normalmente e o restante fica legível. */
    delete p.descricao; delete p.dadosBrutos; delete p.descricaoUIM;
    delete p.impactos; /* v75: Impactos removido; report antigo legível */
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
    const ehTurno = opts.selecao === undefined || opts.selecao === null ||
      opts.selecao === '' || opts.selecao === 'todos' || opts.selecao === 'turno';
    const postosSaida = selecionarPostosSaida(r, opts.selecao);
    const modelos = postosSaida.map((postoR, i) => {
      const m = flashModel(postoR, {
        completo: opts.completo,
        ncs: typeof opts.ncsDoPosto === 'function' ? opts.ncsDoPosto(postoR)
          : (opts.ncs || [])
      });
      /* v55: no PDF do turno, cada posto entra como bloco detalhado depois
         da abertura — inclusive quando o turno tem um posto só. Ocorrências,
         paradas, segurança, pendências e UIM não repetem aqui:
         saem uma única vez no fechamento do turno. */
      if (ehTurno && ehReportTurno(r)) {
        m.detalhePostoTurno = true;
        m.continuaTurno = true;
        m.semFechamento = true;
        m.postoIndice = i;
        m.totalPostosTurno = postosSaida.length;
        m.postoNome = txt(postoR.posto) || 'Posto';
        m.postoTitulo = rotuloPostoSaida(postoR);
        m.shiftLeader = txt(postoR.shiftLeader);
        m.resumoTitulo = 'RESUMO DO POSTO';
      }
      return m;
    });
    /* v55: saída do turno sem duplicar — abertura (resumo + postos),
       detalhe de cada posto (verificações/MP/inspetores/fotos) e fechamento
       único no final (ocorrências/paradas/segurança/pendências/UIM). */
    if (ehTurno && ehReportTurno(r) && opts.geral !== false) {
      modelos.unshift(modeloGeralTurno(r, { completo: opts.completo, ncs: opts.ncs,
        parte: 'abertura' }));
      modelos.push(modeloGeralTurno(r, { completo: opts.completo, ncs: opts.ncs,
        parte: 'fechamento' }));
    }
    /* Assinatura só fecha o documento: no turno, não assina o Geral nem os
       postos intermediários. */
    if (ehTurno && modelos.length > 1)
      modelos.forEach((m, i) => { if (i < modelos.length - 1) m.assinatura = ''; });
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
    ['resumo', 'ocorrencias', 'paradas',
     'seguranca', 'pendencias'].forEach(k => { copia[k] = ''; });
    delete copia.descricao; delete copia.dadosBrutos; delete copia.descricaoUIM; delete copia.impactos;
    copia.registroUIM = { status: '', observacao: '' };
    copia.secoesConcluidas = {};
    return copia;
  }

  /* ---------- v40: modo híbrido — Geral do turno ----------
     Cada posto continua detalhado (checklist/tubos/parâmetros,
     ocorrências etc. do posto). O Geral do turno compila automaticamente
     resumo, ocorrências, pendências, paradas, segurança,
     Registro no UIM e NCs de todos os postos. É editável: editar marca
     `editado` e a recompilação pede confirmação na tela, sem apagar o
     detalhe de nenhum posto. Report antigo sem geral compila na leitura. */
  const CAMPOS_GERAL = ['resumo', 'ocorrencias', 'pendencias', 'paradas',
    'seguranca', 'ncs'];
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
      return Object.entries(por).map(([k, v]) => v + ' ' + (k === 'Corte de Compressão' ? 'CP' : String(k).toLowerCase())).join(', ');
    };
    const partes = ['Turno com ' + plural(postos.length, 'posto verificado', 'postos verificados') +
      (postos.length ? ' (' + postos.map(rotuloPostoSaida).join('; ') + ')' : '')];
    if (tubos.length) partes.push(plural(tubos.length, 'tubo', 'tubos') + ': ' +
      contagemSit(tubos.map(t => nomeSituacaoAtual(t.situacao) || 'Sem situação')));
    if (params.length) partes.push(plural(params.length, 'parâmetro', 'parâmetros') + ': ' +
      contagemSit(params.map(c => c.status ? labelStatus(c.status) : 'Com valor')));
    if (recs.length) partes.push(plural(recs.length, 'recebimento', 'recebimentos') + ': ' +
      contagemSit(recs.map(x => x.resultado || 'Sem resultado')));
    if (listaNCs.length) partes.push(plural(listaNCs.length, 'não conformidade registrada',
      'não conformidades registradas'));
    /* v81: a situação final do mesmo tubo manda — Pendente que depois
       foi Retrabalhado/Liberado (em qualquer posto do turno) sai das
       pendências compiladas; o histórico segue no detalhe dos postos. */
    const pendencias = filtrarPendenciasResolvidas(
      compilarCampoGeral(postos, 'pendencias'), tubos);
    const tubosPend = tubosPendentesAbertos(tubos);
    let pendFinal = pendencias;
    /* v74: pendências do Geral levam número + motivo/disposição de cada tubo. */
    tubosPend.forEach(t => {
      if (pendFinal.includes(txt(t.numero))) return;
      const linha = 'Tubo ' + txt(t.numero) + ' pendente' +
        (txt(t.motivo) ? ' — Motivo/disposição: ' + txt(t.motivo) : '') + '.';
      pendFinal = ehSemRegistro(pendFinal) ? linha : pendFinal + '\n' + linha;
    });
    if (!txt(pendFinal)) pendFinal = 'Sem pendências.';
    if (!ehSemRegistro(pendFinal)) partes.push('com pendências para o próximo turno');
    /* UIM do turno: pior situação manda; observação por posto */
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
      ncs: listaNCs.length ? listaNCs.map(linhaNCGeral).join('\n')
        : 'Sem não conformidades registradas neste turno.',
      registroUIM: { status: statusUIM, observacao: juntarUIM('observacao') },
      editado: false, compiladoEm: new Date().toISOString()
    };
  }
  /* Geral vigente: editado manualmente prevalece; senão compila do detalhe.
     v81: mesmo no Geral editado/compilado antes, a linha de pendência do
     tubo que terminou Retrabalhado/Liberado baixa — o resto da edição
     manual fica como o verificador deixou. */
  function geralTurnoDe(r, ncs) {
    const turno = normalizarReportTurno(r);
    const salvo = turno && turno.geralTurno;
    if (salvo && salvo.editado) {
      const tubos = expandirPostos([turno])
        .flatMap(p => ehParametros(p) ? [] : (p.tubos || []));
      const pendencias = filtrarPendenciasResolvidas(salvo.pendencias, tubos);
      if (pendencias === txt(salvo.pendencias)) return salvo;
      return Object.assign({}, salvo,
        { pendencias: txt(pendencias) ? pendencias : 'Sem pendências.' });
    }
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
      ocorrencias: geral.ocorrencias,
      paradas: geral.paradas, seguranca: geral.seguranca,
      pendencias: geral.pendencias, registroUIM: geral.registroUIM,
      tubos: [], recebimentos: [], parametros: [], materiasPrimas: [],
      inspetores: [], instrumentos: [], fotos: [], secoesOcultas: []
    });
    const m = flashModel(fake, { completo: opts.completo, ncs: [] });
    m.descricao = opts.parte === 'fechamento' ? [] :
      ['Postos verificados neste turno: ' +
      postos.map((p, i) => (i + 1) + '. ' + rotuloPostoSaida(p)).join('; ') + '.'];
    m.geralTurno = true;
    /* v55: o Geral vira duas partes no PDF do turno — abertura só com
       resumo/postos e fechamento só com ocorrências/paradas/segurança/
       pendências/UIM, para nada sair duplicado com o detalhe dos postos. */
    if (opts.parte === 'abertura') {
      m.aberturaTurno = true;
      m.semFechamento = true;
    } else if (opts.parte === 'fechamento') {
      m.fechamentoTurno = true;
      m.continuaTurno = true;
      m.somenteFechamento = true;
      m.resumo = '';
      m.descricao = [];
      m.materiaPrima = [];
      m.inspetores = [];
      m.instrumentos = [];
      m.fotos = []; m.fotosGerais = []; m.fotosVinculadas = [];
      m.fotosTotal = 0;
    }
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
    sec('Paradas', geral.paradas);
    sec('Segurança', geral.seguranca);
    sec('Pendências (passagem de turno)', geral.pendencias);
    const uim = registroUIMInfo({ registroUIM: geral.registroUIM });
    sec('Registro no UIM', uim.detalhe.replace(/^Registro no UIM:\s*/i, ''));
    return L.join('\n');
  }


  return { nomeItemAtual, ehEspessura12, qtdMedicoesItem, parseNumero, fmtNumero, resumoMedicoes, pontoOrvalhoC, ehPontoOrvalho, ehDeltaT, DELTA_T_MINIMO, deltaTC, itemTemperaturaTubo, temDeltaTAplicavel, faixaItem, temFaixa, textoFaixa, validarFaixa, alertaFaixaTexto, faixaFields, garantirDeltaT, aplicarCalculosChecklist, valorExibicao, valorComUnidade, valorMatriz, nomeInspecaoComUnidade, valorSemUnidade, valoresChecklistTexto, linhasValoresInspecoes, linhasMedicoesCalculadas, CAMPOS_GERAL, normalizarGeralTurno, compilarGeralTurno, geralTurnoDe, precisaConfirmarCompilacao, modeloGeralTurno, textoGeralTurno, CAMPOS_TURNO, ehReportTurno, comumDoTurno, montarReportTurno, normalizarReportTurno, expandirPostos, selecionarPostosSaida, modelosFlashTurno, duplicarPostoReport, dataLocalISO, partesDataHoraLocal, nomeArquivoBackup, lembreteBackup, statusCalibracao, avisosCalibracao, resolverUltimoContexto, filtrarReports, filtrarNCs, moverParaLixeira, restaurarDaLixeira, excluirDefinitivoDaLixeira, seedStructure, migrarEstrutura, TIPOS_POSTO, tipoPosto, ehParametros, rotuloPlanta, ROTULOS_PLANTA, previaSaida, previaTextoExato, ncFromReport, validateNC, ncText, normalizeNC, ncModel, summarizeNCs, proximoNumeroNC, ensureNumeroNC, ncQuantidade, ncTubosIncluidos, ncClassificacaoRotulo, ncStatusRotulo, NC_CLASSIFICACOES, NC_DISPOSICOES, NC_NIVEIS, NC_DIMENSOES, slug, SITUACOES, SITUACOES_OPCOES, nomeSituacaoAtual, textoComSituacaoAtual, SITUACOES_EXIGEM_MOTIVO, situacaoExigeMotivo, ehSituacaoPersonalizada, seloSituacaoTubo, corSituacaoTubo, sitMescladaMatriz, resolverSituacaoTubo, registrarSituacaoPersonalizada, situacoesPersonalizadasSugestoes, MP_REV06, SECOES, defaultSectionVisibility, resolveSectionVisibility, hiddenSections, sectionVisible, sectionState, sectionProgress, validateReport, summarize, reportText, csv, labelStatus, turnoLabel, registerProject, projectSuggestions, reportsPorRecencia, shiftLeaderSuggestions, ultimoPreenchimentoNovoReport, opcoesDadosSalvos, TIPOS_CADASTRO, chaveCadastro, limparCadastro, normalizarCadastrosExcluidos, normalizarCadastrosEditados, excluirCadastro, editarCadastro, reativarCadastro, reativarCadastrosDoTurno, editarItemChecklist, excluirItemChecklist, atualizarMateriaPrimaEditada, numeroCompleto, SITUACOES_RESOLVEM_PENDENCIA, chaveNumeroTubo, historicoTubosPorNumero, tubosRepetidos, tubosPendentesAbertos, pendenciasResolvidasTubos, filtrarPendenciasResolvidas, avisoTuboRepetido, SEM_NO_TURNO, BOTOES_SEM_NO_TURNO, DESCRICOES_CAMPOS, aplicarSemNoTurno, REGISTRO_UIM_OPCOES, normalizarRegistroUIM, registroUIMInfo, resumoFrase, tubosPorSituacao, emailSubject, consolidatedText, emailHtml, flashModel, dataBR, REV06, parseChecklistText, itensDeLinhasPlanilha, mergeChecklist, salvarUnidadeChecklistPosto, extrairSharedStrings, extrairLinhasPlanilha, registrarFotos, coletarIdsFotos, VINCULOS_FOTO_GERAIS, fotoVinculo, legendaFoto, normalizarFoto, vinculosFotoDisponiveis, fotoEhGeral, agruparFotos, extrairFotosParaPersistir, hidratarFotos, bytesDataUrl, estimarEspaco, PACOTE_ESTRUTURA_TIPO, pacoteEstrutura, validarPacoteEstrutura, analisarPacoteEstrutura, mesclarPacoteEstrutura, adicionarPlanta, renomearPlanta, infoRemocaoPlanta, removerPlanta, normalizarMateriaPrima, linhaTempoMateriaPrima, trocarLoteMateriaPrima, materiaPrimaSaida, materiasPrimasSaida, fmtDataHora, dataHoraValida };
});
