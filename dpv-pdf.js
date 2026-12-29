/* DPV — gerador de PDF do Flash Report (vetorial, sem chamadas externas).
   Reproduz o padrão do PDF de referência do assistente de Flash Report:
   faixa colorida, cabeçalho, quadro inicial, cartões de status, seções
   numeradas, tabelas, matriz de verificações, fotos, assinatura ao final, rodapé com
   crédito discreto e "Página X de Y". Gerar o arquivo no aparelho evita a
   URL/data que a impressão do navegador coloca no PDF. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DPVPdf = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /* Larguras Helvetica/Arial (métricas compatíveis), bytes cp1252 32..255. */
  const WIDTHS = {"r":[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,750,556,750,222,556,333,1000,556,556,333,1000,667,333,1000,750,611,750,750,222,222,333,333,350,556,1000,333,1000,500,333,944,750,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,0,737,552,400,549,333,333,333,576,537,333,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,549,611,556,556,556,556,500,556,500],"b":[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,750,556,750,278,556,500,1000,556,556,333,1000,667,333,1000,750,611,750,750,278,278,500,500,350,556,1000,333,1000,556,333,944,750,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,0,737,552,400,549,333,333,333,576,556,333,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,549,611,611,611,611,611,556,611,556],"i":[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,750,556,750,222,556,333,1000,556,556,333,1000,667,333,1000,750,611,750,750,222,222,333,333,350,556,1000,333,1000,500,333,944,750,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,0,737,552,400,549,333,333,333,576,537,333,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,549,611,556,556,556,556,500,556,500],"bi":[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,750,556,750,278,556,500,1000,556,556,333,1000,667,333,1000,750,611,750,750,278,278,500,500,350,556,1000,333,1000,556,333,944,750,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,0,737,552,400,549,333,333,333,576,556,333,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,549,611,611,611,611,611,556,611,556]};
  const CP1252 = { '€':0x80,'‚':0x82,'ƒ':0x83,'„':0x84,'…':0x85,'†':0x86,'‡':0x87,
    'ˆ':0x88,'‰':0x89,'Š':0x8A,'‹':0x8B,'Œ':0x8C,'Ž':0x8E,'‘':0x91,'’':0x92,
    '“':0x93,'”':0x94,'•':0x95,'–':0x96,'—':0x97,'˜':0x98,'™':0x99,'š':0x9A,'⚠':0x21,'Δ':0x44,
    '›':0x9B,'→':0x3E,'↳':0x3E,'œ':0x9C,'ž':0x9E,'Ÿ':0x9F,'✓':0x76,'✔':0x76,'✗':0x78,'✕':0x78 };
  const byteOf = ch => CP1252[ch] !== undefined ? CP1252[ch]
    : (ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) <= 255 ? ch.charCodeAt(0) : 0x3F);
  const FONTKEY = { regular:'r', bold:'b', italic:'i', bolditalic:'bi' };
  function measure(text, font, size) {
    const w = WIDTHS[FONTKEY[font] || 'r'];
    let total = 0;
    for (const ch of String(text == null ? '' : text)) {
      const b = byteOf(ch);
      total += (b >= 32 ? (w[b - 32] || 556) : 278);
    }
    return total * size / 1000;
  }
  const CORES = {
    navy:'#0b3d66', azul2:'#003366', azul:'#000099', teal:'#006b6b',
    verde:'#009900', verdeEscuro:'#006633', magenta:'#cc0066', roxo:'#660066',
    vermelho:'#c1270b', laranja:'#f59a00', marrom:'#8a5a00', cinza:'#666666',
    cinzaAzul:'#52677a', preto:'#16202a', fundo:'#f2f6fa', zebra:'#eef3f8',
    borda:'#cbd6e2', linha:'#b9c7d4', branco:'#ffffff'
  };
  const tomCor = tom => ({ verde:CORES.verdeEscuro, vermelho:CORES.vermelho,
    marrom:CORES.marrom, cinza:CORES.cinzaAzul, preto:'#333333',
    roxo:CORES.roxo, teal:CORES.teal, outra:'#7b341e' })[tom] || CORES.navy;
  const PW = 595.28, PH = 841.89, MX = 48, CW = PW - MX * 2;
  const BOTTOM = 776, TOP_NEXT = 78;

  function wrap(text, font, size, maxW) {
    const linhas = [];
    String(text == null ? '' : text).split(/\r?\n/).forEach(par => {
      const palavras = par.split(/\s+/).filter(Boolean);
      if (!palavras.length) { linhas.push(''); return; }
      let atual = '';
      palavras.forEach(palavra => {
        let p = palavra;
        while (measure(p, font, size) > maxW && p.length > 1) {
          let corte = p.length - 1;
          while (corte > 1 && measure(p.slice(0, corte), font, size) > maxW) corte--;
          if (atual) { linhas.push(atual); atual = ''; }
          linhas.push(p.slice(0, corte)); p = p.slice(corte);
        }
        const teste = atual ? atual + ' ' + p : p;
        if (measure(teste, font, size) <= maxW || !atual) atual = teste;
        else { linhas.push(atual); atual = p; }
      });
      if (atual) linhas.push(atual);
    });
    return linhas.length ? linhas : [''];
  }

  function layout(models) {
    const pages = [];
    let page = null, y = 0, modelo = null;
    const op = o => page.ops.push(o);
    const stripe = yy => {
      const seg = [[CORES.verde,.30],[CORES.verdeEscuro,.15],[CORES.azul,.20],
        [CORES.azul2,.18],[CORES.magenta,.17]];
      let x = MX;
      seg.forEach(([cor, frac]) => { const w = CW * frac;
        op({ t:'rect', x, y:yy, w, h:3.2, fill:cor }); x += w; });
    };
    function novaPagina(primeira) {
      page = { ops: [], modelo };
      pages.push(page);
      if (primeira) {
        stripe(40);
        const ehNc = modelo.tipo === 'nc';
        op({ t:'text', x:MX, y:52, str:ehNc ? 'NÃO CONFORMIDADE' : 'FLASH REPORT',
          font:'bold', size:ehNc ? 25 : 29, color:CORES.navy });
        op({ t:'text', x:MX, y:86,
          str:ehNc ? (modelo.subtitulo || 'DPV — Digitalização do Processo de Verificação')
            : 'Verificação e Controle',
          font:'bold', size:ehNc ? 11.5 : 15, color:CORES.teal });
        const turno = modelo.turno || '';
        if (ehNc && modelo.numero)
          op({ t:'text', x:MX + CW - measure(modelo.numero, 'bold', 13), y:52,
            str:modelo.numero, font:'bold', size:13, color:CORES.vermelho });
        else op({ t:'text', x:MX + CW - measure(turno, 'bold', 12.5), y:60, str:turno,
          font:'bold', size:12.5, color:CORES.verdeEscuro });
        const data = ehNc ? [modelo.data, turno].filter(Boolean).join(' · ')
          : (modelo.data || '');
        op({ t:'text', x:MX + CW - measure(data, 'regular', ehNc ? 11 : 12), y:80, str:data,
          font:'regular', size:ehNc ? 11 : 12, color:CORES.cinza });
        op({ t:'line', x:MX, y:108, x2:MX + CW, color:CORES.linha, w:.7 });
        y = 120;
      } else {
        stripe(40);
        op({ t:'text', x:MX, y:50,
          str:modelo.tipo === 'nc'
            ? 'NÃO CONFORMIDADE' + (modelo.numero ? ' ' + modelo.numero : '') + ' — Verificação e Controle'
            : 'FLASH REPORT — Verificação e Controle',
          font:'bold', size:10.5, color:CORES.navy });
        const dir = [modelo.data, modelo.turno].filter(Boolean).join(' · ');
        op({ t:'text', x:MX + CW - measure(dir, 'regular', 10), y:50, str:dir,
          font:'regular', size:10, color:CORES.cinza });
        y = TOP_NEXT;
      }
    }
    const ensure = h => { if (y + h > BOTTOM) novaPagina(false); };
    function texto(str, x, yy, font, size, color, tw) {
      op({ t:'text', x, y:yy, str:String(str == null ? '' : str), font, size, color, tw: tw || 0 });
    }
    function paragrafo(str, opts) {
      opts = opts || {};
      const size = opts.size || 10.5, lh = opts.lh || 15, font = opts.font || 'regular';
      const x = opts.x !== undefined ? opts.x : MX, w = opts.w || (CW - (x - MX));
      const linhas = wrap(str, font, size, w);
      linhas.forEach((linha, i) => {
        ensure(lh);
        let tw = 0;
        if (opts.justify && i < linhas.length - 1 && linha.includes(' ')) {
          const espacos = linha.split(' ').length - 1;
          tw = Math.min(6, Math.max(0, (w - measure(linha, font, size)) / espacos));
        }
        texto(linha, x, y, font, size, opts.color || CORES.preto, tw);
        y += lh;
      });
      y += opts.after || 0;
    }
    function bullets(lista, cor) {
      (lista && lista.length ? lista : ['Não preenchido.']).forEach(item => {
        const linhas = wrap(item, 'regular', 10.5, CW - 18);
        linhas.forEach((linha, i) => {
          ensure(15);
          if (i === 0) op({ t:'circle', x:MX + 4, y:y + 7, r:3, fill:cor });
          let tw = 0;
          if (i < linhas.length - 1 && linha.includes(' ')) {
            const espacos = linha.split(' ').length - 1;
            tw = Math.min(6, Math.max(0, (CW - 18 - measure(linha, 'regular', 10.5)) / espacos));
          }
          texto(linha, MX + 18, y, 'regular', 10.5, CORES.preto, tw);
          y += 15;
        });
        y += 3;
      });
      y += 5;
    }
    function secao(numero, titulo, cor, extra) {
      ensure(64 + (extra || 0));
      y += 8;
      op({ t:'rect', x:MX, y, w:23, h:23, fill:cor });
      texto(numero, MX + (23 - measure(numero, 'bold', 11.5)) / 2, y + 6,
        'bold', 11.5, CORES.branco);
      texto(titulo, MX + 32, y + 5, 'bold', 13, CORES.navy);
      y += 29;
      op({ t:'line', x:MX, y, x2:MX + CW, color:CORES.linha, w:.7 });
      y += 9;
    }
    function tabela(colunas, linhas, opts) {
      opts = opts || {};
      const headerCor = opts.headerCor || CORES.teal;
      const headerSize = opts.headerSize || 9.5;
      /* v73: cabeçalho em duas linhas quando há subrótulo (matriz:
         item / (unidade)) — a faixa do cabeçalho cresce p/ caber. */
      const headerH = colunas.some(c => c.subrotulo) ? 34 : 23;
      const desenhaHeader = () => {
        ensure(headerH + 1);
        let x = MX;
        op({ t:'rect', x:MX, y, w:CW, h:headerH, fill:headerCor });
        colunas.forEach(c => {
          /* v62: cabeçalho encolhe p/ caber na coluna (FBE+AE/CHANF sem
             sobrepor o vizinho), nunca estoura a célula. */
          let hs = headerSize;
          while (hs > 6 && measure(c.rotulo, 'bold', hs) > c.w - 5) hs -= .2;
          const tw = measure(c.rotulo, 'bold', hs);
          const yRotulo = c.subrotulo ? y + 5 : y + (headerH - hs) / 2 - 1;
          texto(c.rotulo, c.centro ? x + (c.w - tw) / 2 : x + 7, yRotulo,
            'bold', hs, CORES.branco);
          if (c.subrotulo) {
            let ss = 7.4;
            while (ss > 5.6 && measure(c.subrotulo, 'bold', ss) > c.w - 4) ss -= .2;
            const sw = measure(c.subrotulo, 'bold', ss);
            texto(c.subrotulo, c.centro ? x + (c.w - sw) / 2 : x + 7,
              y + 5 + hs + 2.5, 'bold', ss, CORES.branco);
          }
          x += c.w;
        });
        y += headerH;
      };
      desenhaHeader();
      let zebra = 0;
      linhas.forEach((linha, idx) => {
        if (linha.trocaLinha) {
          const linhasTroca = wrap(linha.trocaLinha, 'italic', 9.5, CW - 36);
          const hTroca = Math.max(20, linhasTroca.length * 12 + 9);
          if (y + hTroca > BOTTOM) { novaPagina(false); desenhaHeader(); }
          op({ t:'rect', x:MX, y, w:CW, h:hTroca, fill:'#f7fafc' });
          linhasTroca.forEach((lt, li) =>
            texto(lt, MX + 22, y + 5 + li * 12, 'italic', 9.5, CORES.cinzaAzul));
          y += hTroca;
          return;
        }
        if (linha.grupo) { zebra = 0;
          if (y + 22 > BOTTOM) { novaPagina(false); desenhaHeader(); }
          op({ t:'rect', x:MX, y, w:CW, h:22, fill:CORES.zebra });
          op({ t:'rect', x:MX, y, w:5, h:22, fill:tomCor(linha.cor) });
          texto(linha.grupo, MX + 14, y + 5.5, 'bold', 10, tomCor(linha.cor));
          y += 22;
          return;
        }
        const celulas = linha.celulas.map((cel, ci) => {
          const c = colunas[ci];
          /* v63 (opção B): célula da matriz = ícone pequeno + valor ao lado,
             na mesma linha (unidade no cabeçalho da coluna), sem empilhar. A fonte do
             valor encolhe só o necessário p/ o conjunto caber na coluna. */
          if (cel && typeof cel === 'object' && (cel.icone || cel.valorMatriz)) {
            const valor = cel.valorMatriz || '';
            const iconeW = cel.icone && cel.icone !== 'nao_aplicavel' ? 12 : 0;
            let valorSize = 8.4;
            while (valor && valorSize > 6 &&
                   measure(valor, 'bold', valorSize) > Math.max(10, c.w - iconeW - 2))
              valorSize -= .2;
            return { icone: cel.icone || '', valorMatriz: valor, valorSize };
          }
          if (cel && typeof cel === 'object' && cel.mesclado) return { mesclado: cel.mesclado };
          const ehObj = cel && typeof cel === 'object';
          const textoCel = ehObj ? cel.texto : cel;
          const seloW = ehObj && cel.selo ? measure(cel.selo, 'bold', 8) + 18 : 0;
          return { linhas: wrap(textoCel || '', (ehObj && cel.bold) ? 'bold' : 'regular',
              9.5, Math.max(24, c.w - 14 - seloW)),
            bold: !!(ehObj && cel.bold), color: (ehObj && cel.color) || CORES.preto,
            selo: ehObj ? cel.selo : '', seloCor: ehObj ? cel.seloCor : '', seloW };
        });
        const mesclado = celulas.find(c => c.mesclado);
        const nLinhas = Math.max(1, ...celulas.map(c => c.linhas ? c.linhas.length : 1));
        const hValor = celulas.some(c => c.valorMatriz) ? 22 : 0;
        const h = Math.max(20, nLinhas * 12 + 9, hValor);
        if (y + h > BOTTOM) { novaPagina(false); desenhaHeader(); }
        if (zebra % 2 === 1) op({ t:'rect', x:MX, y, w:CW, h, fill:CORES.zebra });
        zebra++;
        let x = MX;
        colunas.forEach((c, ci) => {
          if (!mesclado || ci <= 1) op({ t:'line', x, y, x2:x, y2:y + h, color:'#dbe4ee', w:.5 });
          const cel = celulas[ci];
          if (cel.icone || cel.valorMatriz) {
            /* v63: ícone pequeno à esquerda e valor à direita, centrados
               como um conjunto na mesma linha. Sem valor, ícone normal
               centrado; Não aplicável segue só com o traço cinza. */
            const temValor = !!cel.valorMatriz;
            const r = temValor ? 5 : 7;
            const valorW = temValor ? measure(cel.valorMatriz, 'bold', cel.valorSize) : 0;
            const iconeW = cel.icone && cel.icone !== 'nao_aplicavel' ? r * 2 : 0;
            const gap = iconeW && temValor ? 2 : 0;
            const grupoX = x + Math.max(1, (c.w - iconeW - gap - valorW) / 2);
            const cx = cel.icone === 'nao_aplicavel' ? x + c.w / 2 : grupoX + r;
            const cy = y + h / 2;
            if (cel.icone === 'conforme') {
              op({ t:'circle', x:cx, y:cy, r, fill:CORES.verdeEscuro });
              const k = r / 7;
              op({ t:'path', pts:[[cx-3.6*k,cy+.4*k],[cx-1.2*k,cy+2.8*k],[cx+3.8*k,cy-2.8*k]],
                color:CORES.branco, w:temValor ? 1.3 : 1.8 });
            } else if (cel.icone === 'nao_conforme') {
              op({ t:'circle', x:cx, y:cy, r, fill:CORES.vermelho });
              const d = temValor ? 2.1 : 3;
              op({ t:'path', pts:[[cx-d,cy-d],[cx+d,cy+d]], color:CORES.branco, w:temValor ? 1.3 : 1.8 });
              op({ t:'path', pts:[[cx+d,cy-d],[cx-d,cy+d]], color:CORES.branco, w:temValor ? 1.3 : 1.8 });
            } else if (cel.icone === 'pendente') {
              op({ t:'circle', x:cx, y:cy, r, fill:CORES.laranja });
              const ps = temValor ? 7.5 : 10;
              texto('!', cx - measure('!', 'bold', ps) / 2, cy - ps / 2, 'bold', ps, CORES.branco);
            } else if (cel.icone === 'nao_aplicavel') {
              /* v62/v63: traço cinza, sem círculo, p/ Não aplicável. */
              texto('—', cx - measure('—', 'bold', 11) / 2, cy - 5.5, 'bold', 11, CORES.cinzaAzul);
            } else if (cel.icone) {
              op({ t:'circle', x:cx, y:cy, r, fill:'#e2e8f0' });
              texto('—', cx - measure('—', 'bold', 9) / 2, cy - 4.5, 'bold', 9, CORES.cinzaAzul);
            }
            if (temValor)
              texto(cel.valorMatriz, grupoX + iconeW + gap,
                cy - cel.valorSize / 2, 'bold', cel.valorSize, CORES.preto);
          } else if (cel.mesclado) {
            texto(cel.mesclado, x + 7, y + (h - 12) / 2 + 1, 'bold', 9.5,
              linha.corMesclado || CORES.marrom);
          } else if (!mesclado || ci === 0) {
            let dx = 0;
            if (cel.selo) {
              const pw = cel.seloW - 6;
              op({ t:'rect', x:x + 5, y:y + 3, w:pw, h:14, fill:tomCor(cel.seloCor) });
              texto(cel.selo, x + 5 + (pw - measure(cel.selo, 'bold', 8)) / 2,
                y + 6, 'bold', 8, CORES.branco);
              dx = cel.seloW;
            }
            cel.linhas.forEach((l, li) => {
              const tw = measure(l, cel.bold ? 'bold' : 'regular', 9.5);
              texto(l, c.centro ? x + (c.w - tw) / 2 : x + 7 + dx, y + 5 + li * 12,
                cel.bold ? 'bold' : 'regular', 9.5, cel.color);
            });
          }
          x += c.w;
        });
        y += h;
        op({ t:'line', x:MX, y, x2:MX + CW, color:'#dbe4ee', w:.5 });
      });
      y += 8;
    }

    let numeroSecao = 1;
    const secaoNumerada = (titulo, cor, extra) =>
      secao(String(numeroSecao++), titulo, cor, extra);
    /* v78: evidências separadas — vinculadas (rastreabilidade: vínculo =
       motivo da foto) × gerais do posto; legenda quebra em linhas. */
    function gradeFotos(lista, reservaFinal) {
      const gap = 12, wFoto = (CW - gap) / 2, hFoto = wFoto * 0.72;
      for (let i = 0; i < lista.length; i += 2) {
        const par = [lista[i], lista[i + 1]].filter(Boolean);
        const legendas = par.map(f => wrap(f.legenda, 'bold', 9.5, wFoto - 4).slice(0, 3));
        const hLeg = Math.max(...legendas.map(l => l.length)) * 12 + 12;
        ensure(hFoto + hLeg + (i + 2 >= lista.length ? (reservaFinal || 0) : 0));
        par.forEach((foto, k) => {
          const x = MX + k * (wFoto + gap);
          op({ t:'image', x, y, w:wFoto, h:hFoto, src:foto.src });
          op({ t:'rect', x, y, w:wFoto, h:hFoto, stroke:CORES.borda, sw:.7 });
          legendas[k].forEach((linha, li) =>
            texto(linha, x + Math.max(0, (wFoto - measure(linha, 'bold', 9.5)) / 2),
              y + hFoto + 7 + li * 12, 'bold', 9.5, CORES.preto));
        });
        y += hFoto + hLeg;
      }
    }
    function fotosAgrupadas(m, reservaFinal) {
      const vinculadas = m.fotosVinculadas ||
        (m.fotos || []).filter(f => f.vinculo && f.vinculo !== 'Geral do posto');
      const gerais = m.fotosGerais ||
        (m.fotos || []).filter(f => !f.vinculo || f.vinculo === 'Geral do posto');
      const subtitulo = titulo => { ensure(230); y += 4;
        texto(titulo, MX, y, 'bold', 10.5, CORES.teal); y += 18; };
      if (vinculadas.length) {
        subtitulo('VINCULADAS — RASTREABILIDADE (INSPEÇÃO / TUBO / SITUAÇÃO)');
        gradeFotos(vinculadas, gerais.length ? 0 : reservaFinal);
      }
      if (gerais.length) {
        subtitulo('GERAIS DO POSTO');
        gradeFotos(gerais, reservaFinal);
      }
    }
    models.forEach((m, indiceModelo) => {
      modelo = m;
      /* v54: bloco detalhado do posto segue no mesmo documento, logo depois
         do Geral — sem repetir cabeçalho/quadro/cartões nem deixar página
         quase vazia entre o Geral e o detalhe. */
      const continuaTurno = indiceModelo > 0 && !!(m.detalhePostoTurno || m.continuaTurno);
      if (!continuaTurno) novaPagina(true);
      /* quadro inicial */
      if (!continuaTurno) {
      const linhasQuadro = m.campos.map(([rotulo, valor]) => ({
        rotulo, linhas: wrap(valor, 'regular', 10.5, CW - 170) }));
      const hQuadro = linhasQuadro.reduce((s, l) => s + Math.max(15, l.linhas.length * 14), 0) + 20;
      ensure(hQuadro);
      op({ t:'rect', x:MX, y, w:CW, h:hQuadro, fill:CORES.fundo, stroke:CORES.borda, sw:.7 });
      let qy = y + 11;
      linhasQuadro.forEach(l => {
        texto(l.rotulo, MX + 14, qy, 'bold', 10.5, CORES.navy);
        l.linhas.forEach((linha, i) => texto(linha, MX + 158, qy + i * 14,
          'regular', 10.5, CORES.preto));
        qy += Math.max(15, l.linhas.length * 14);
      });
      y += hQuadro + 12;
      /* cartões de status */
      if (m.status.length) {
        ensure(64);
        const gap = 10, wCard = (CW - gap * (m.status.length - 1)) / m.status.length;
        m.status.forEach((s, i) => {
          const x = MX + i * (wCard + gap);
          op({ t:'rect', x, y, w:wCard, h:52, fill:CORES.fundo, stroke:CORES.borda, sw:.7 });
          op({ t:'rect', x, y, w:wCard, h:5, fill:tomCor(s.tom) });
          texto(s.rotulo, x + 12, y + 14, 'bold', 8.5, CORES.cinza);
          let tam = 12.5;
          while (tam > 9.5 && measure(s.valor, 'bold', tam) > wCard - 24) tam -= .5;
          const linhas = wrap(s.valor, 'bold', tam, wCard - 24).slice(0, 2);
          linhas.forEach((l, li) => texto(l, x + 12, y + 28 + li * 13,
            'bold', tam, tomCor(s.tom)));
        });
        y += 64;
      }
      }
      if (m.tipo === 'nc') {
        let nSec = 1;
        secao(String(nSec++), 'DESCRIÇÃO DO EVENTO', CORES.vermelho);
        if (m.descricao) paragrafo(m.descricao, { justify:true, after:6 });
        else bullets(['[descrever o evento]'], CORES.vermelho);
        if (m.requisito) {
          secao(String(nSec++), 'REQUISITO VIOLADO E REFERÊNCIA', CORES.azul2);
          paragrafo(m.requisito, { justify:true, after:6 });
        }
        secao(String(nSec++), 'TUBO(S) AFETADO(S) — QUANTIDADE ' + m.quantidade, CORES.teal);
        if (!m.tubos.length) bullets(['Nenhum tubo afetado registrado.'], CORES.teal);
        else tabela([
          { rotulo:'Número do tubo', w:240 },
          { rotulo:'Localização / PQL', w:CW - 240 }
        ], m.tubos.map(t => ({ celulas: [t.numero, t.localizacao] })),
          { headerCor: CORES.teal });
        secao(String(nSec++), 'DISPOSIÇÃO E AÇÃO IMEDIATA', CORES.navy);
        const disp = [];
        if (m.disposicao) disp.push('Disposição: ' + m.disposicao);
        if (m.acaoImediata) disp.push('Ação imediata: ' + m.acaoImediata);
        if (m.responsavel) disp.push('Responsável: ' + m.responsavel);
        disp.push('Status: ' + m.statusRotulo + '.');
        ensure(18 + disp.length * 18);
        bullets(disp, CORES.verdeEscuro);
        if (m.assinatura) {
          ensure(80); y += 16;
          op({ t:'line', x:MX, y, x2:MX + 220, color:CORES.navy, w:.9 });
          texto(m.assinatura, MX, y + 8, 'bold', 11, CORES.preto);
          texto('Verificação e Controle', MX, y + 24, 'regular', 10.5, CORES.cinza);
          y += 48;
        }
        if (m.fotos.length) {
          secao(String(nSec++), 'FOTOS DE EVIDÊNCIA', CORES.magenta, 215);
          fotosAgrupadas(m, 0);
        }
        return;
      }
      if (!m.somenteFechamento && m.resumo) {
        if (m.detalhePostoTurno) {
          secaoNumerada('DETALHE DO POSTO ' + ((m.postoIndice || 0) + 1) + ' DE ' +
            (m.totalPostosTurno || 1) + ' — ' + String(m.postoNome || 'POSTO').toUpperCase(),
            CORES.teal);
          paragrafo((m.postoTitulo || m.postoNome || 'Posto') +
            (m.shiftLeader ? ' · Shift Leader: ' + m.shiftLeader : '') +
            ' — verificações realizadas (matriz e detalhe), matéria-prima, ' +
            'inspetores e instrumentos deste posto.', { after:6 });
        }
        secaoNumerada(m.resumoTitulo || 'RESUMO', CORES.navy);
        paragrafo(m.resumo, { justify:true, after:6 });
      }
      if (!m.somenteFechamento && m.materiaPrima.length) {
        secaoNumerada('MATÉRIA-PRIMA', CORES.teal);
        const comPosto = m.materiaPrima.some(mp => mp.especificaPosto);
        /* v56: sem coluna Troca — troca é linha nova abaixo do produto,
           só quando houver. */
        const colunas = [
          { rotulo:'Produto', w:comPosto ? 132 : 168 }, { rotulo:'Lote', w:96 },
          { rotulo:'Fabricante', w:comPosto ? 104 : 133 },
          { rotulo:'Data e hora', w:comPosto ? 88 : CW - 397 }
        ];
        if (comPosto) colunas.push({ rotulo:'Posto', w:CW - 420 });
        const linhasMP = [];
        m.materiaPrima.forEach(mp => {
          linhasMP.push({ celulas: [
            mp.produto + (mp.obs ? ' — ' + mp.obs : ''), mp.lote, mp.fabricante,
            mp.dataHora || ''
          ].concat(comPosto ? [mp.posto || ''] : []) });
          (mp.trocas || []).forEach(t => linhasMP.push({ trocaLinha: t }));
        });
        tabela(colunas, linhasMP);
      }
      if (!m.somenteFechamento && m.verificacoes) {
        const v = m.verificacoes;
        secaoNumerada('VERIFICAÇÕES REALIZADAS' + (v.posto ? ' — ' + v.posto.toUpperCase() : ''),
          CORES.teal, v.itens.length ? 150 : 30);
        paragrafo(v.linha, { font:'bold', after:8 });
        if (v.itens.length) {
          const legenda = v.itens.map(i => i.abrev + ' = ' + i.nome +
            (i.unidade ? ' (' + i.unidade + ')' : '')).join(' · ');
          const linhasLeg = wrap(legenda, 'regular', 9, CW - 24);
          const hLeg = 34 + linhasLeg.length * 12 + 43;
          ensure(hLeg + 30);
          op({ t:'rect', x:MX, y, w:CW, h:hLeg, fill:CORES.fundo, stroke:CORES.borda, sw:.7 });
          let lx = MX + 14;
          [['conforme','Conforme',CORES.verdeEscuro],['nao_conforme','Não conforme',CORES.vermelho],
           ['pendente','Pendente',CORES.laranja],['nao_aplicavel','Não aplicável',CORES.cinzaAzul]]
          .forEach(([icone, rotulo, cor]) => {
            const cx = lx + 7, cy = y + 17;
            if (icone === 'conforme') { op({ t:'circle', x:cx, y:cy, r:7, fill:cor });
              op({ t:'path', pts:[[cx-3.6,cy+.4],[cx-1.2,cy+2.8],[cx+3.8,cy-2.8]], color:CORES.branco, w:1.8 }); }
            else if (icone === 'nao_conforme') { op({ t:'circle', x:cx, y:cy, r:7, fill:cor });
              op({ t:'path', pts:[[cx-3,cy-3],[cx+3,cy+3]], color:CORES.branco, w:1.8 });
              op({ t:'path', pts:[[cx+3,cy-3],[cx-3,cy+3]], color:CORES.branco, w:1.8 }); }
            else if (icone === 'pendente') { op({ t:'circle', x:cx, y:cy, r:7, fill:cor });
              texto('!', cx - measure('!', 'bold', 10) / 2, cy - 5, 'bold', 10, CORES.branco); }
            else texto('—', cx - measure('—', 'bold', 11) / 2, cy - 5.5, 'bold', 11, cor);
            texto(rotulo, lx + 19, y + 12, 'bold', 9.5, CORES.preto);
            lx += 19 + measure(rotulo, 'bold', 9.5) + 26;
          });
          let ly = y + 32;
          linhasLeg.forEach(l => { texto(l, MX + 14, ly, 'regular', 9, CORES.cinza); ly += 12; });
          texto('Valor lançado aparece ao lado do ícone; a unidade vai no cabeçalho da coluna.',
            MX + 14, ly + 2, 'bold', 9, CORES.teal);
          texto('PENDENTE = aguardando retorno ou definição; descrição completa no detalhe.',
            MX + 14, ly + 15, 'bold', 9, CORES.marrom);
          texto('NÃO ACOMPANHADO = liberação não acompanhada, sem inspeção.',
            MX + 14, ly + 28, 'bold', 9, CORES.cinzaAzul);
          y += hLeg + 10;
          const wTubo = 112, wItem = (CW - wTubo) / v.itens.length;
          const linhasMatriz = [];
          v.grupos.forEach(g => {
            linhasMatriz.push({ grupo: g.rotulo + ' (' + g.tubos.length + ')', cor: g.cor });
            g.tubos.forEach(t => linhasMatriz.push({
              corMesclado: tomCor(g.cor),
              celulas: [{ texto:t.numero, bold:true, selo:t.selo, seloCor:t.seloCor }].concat(t.mesclado
                ? [{ mesclado:t.mesclado }].concat(v.itens.slice(1).map(() => ''))
                : t.celulas.map(c => c.naoAplicavel
                    ? { icone: 'nao_aplicavel', valorMatriz: '' }
                    : (c.status || c.valorMatriz
                      ? { icone: c.status || '', valorMatriz: c.valorMatriz || '' } : '')))
            }));
          });
          tabela([{ rotulo:'TUBO', w:wTubo }].concat(
            v.itens.map(i => ({ rotulo:i.abrev, w:wItem, centro:true,
              subrotulo: i.unidade ? '(' + i.unidade + ')' : '' }))),
            linhasMatriz, { headerCor: CORES.teal, headerSize: 8.2 });
        }
        /* v82: sem inspeções cadastradas não há matriz, mas os tubos
           verificados aparecem em lista por situação (liberados inclusive). */
        else if (v.grupos && v.grupos.length) {
          ensure(70);
          texto('TUBOS VERIFICADOS', MX, y + 2, 'bold', 11.5, CORES.navy);
          y += 22;
          const linhasLista = [];
          v.grupos.forEach(g => {
            linhasLista.push({ grupo: g.rotulo + ' (' + g.tubos.length + ')', cor: g.cor });
            g.tubos.forEach(t => linhasLista.push({ celulas: [
              { texto:t.numero, bold:true, selo:t.selo, seloCor:t.seloCor },
              { texto:t.situacao, bold:true, color: tomCor(g.cor) },
              t.motivo || '—' ] }));
          });
          tabela([
            { rotulo:'Tubo', w:150 }, { rotulo:'Situação', w:140 },
            { rotulo:'Motivo / disposição', w:CW - 290 }
          ], linhasLista, { headerCor: CORES.teal });
        }
        if (v.tipo === 'parametros' && v.parametros && v.parametros.length) {
          tabela([
            { rotulo:'Parâmetro', w:280 }, { rotulo:'Valor', w:110 },
            { rotulo:'Status', w:CW - 390 }
          ], v.parametros.map(c => ({ celulas: [
            (c.nomeComUnidade || c.nome) + (c.faixa ? ' (' + c.faixa + ')' : ''),
            c.alertaFaixa || (c.valorSemUnidade !== undefined ? c.valorSemUnidade : c.valor),
            { texto:c.statusLabel || '', bold:!!c.status,
              color: c.status === 'conforme' ? CORES.verdeEscuro
                : c.status === 'nao_conforme' ? CORES.vermelho
                : c.status === 'pendente' ? CORES.marrom : CORES.cinza } ] })),
            { headerCor: CORES.teal });
        }
        if (v.recebimentos.length) {
          tabela([
            { rotulo:'Produto / insumo', w:150 }, { rotulo:'Fornecedor', w:105 },
            { rotulo:'Lote', w:75 }, { rotulo:'Qtd.', w:55 },
            { rotulo:'Resultado', w:64 }, { rotulo:'Motivo', w:CW - 449 }
          ], v.recebimentos.map(x => ({ celulas: [
            x.produto + (x.certificado ? ' — cert. ' + x.certificado : ''),
            x.fornecedor, x.lote, x.quantidade,
            { texto:x.resultado, bold:true,
              color: x.resultado === 'Liberado' ? CORES.verdeEscuro
                : x.resultado === 'Bloqueado' ? CORES.vermelho : CORES.marrom },
            x.motivo ] })), { headerCor: CORES.teal });
        }
        if ((v.medicoesCalculadas || []).length) {
          ensure(70);
          texto('MEDIÇÕES CALCULADAS', MX, y + 2, 'bold', 11.5, CORES.navy);
          y += 22;
          tabela([
            { rotulo:'Origem', w:105 }, { rotulo:'Item', w:150 },
            { rotulo:'Resultado', w:CW - 350 }, { rotulo:'Status', w:95 }
          ], v.medicoesCalculadas.map(l => ({ celulas: [
            l.origem, (l.nomeComUnidade || l.nome) + (l.faixa ? ' (' + l.faixa + ')' : ''),
            l.alertaFaixa || (l.valorSemUnidade !== undefined ? l.valorSemUnidade : l.valor),
            { texto:l.statusLabel || '', bold:!!l.status,
              color: l.status === 'conforme' ? CORES.verdeEscuro
                : l.status === 'nao_conforme' ? CORES.vermelho
                : l.status === 'pendente' ? CORES.marrom : CORES.cinza } ] })),
            { headerCor: CORES.teal });
        }
        if (v.detalhe.length) {
          ensure(70);
          texto('DETALHE — PENDENTES, NÃO CONFORMES, NÃO ACOMPANHADOS, CP E OUTRAS',
            MX, y + 2, 'bold', 11.5, CORES.navy);
          y += 22;
          tabela([
            { rotulo:(v.tipo === 'parametros' ? 'Posto' : 'Tubo'), w:105 }, { rotulo:'Item', w:112 },
            { rotulo:'Status', w:118 }, { rotulo:'Disposição / motivo / observação', w:CW - 335 }
          ], v.detalhe.map(d => ({ celulas: [
            d.tubo, d.item,
            { texto:d.status, bold:true,
              color: d.status === 'Corte de Compressão' ? CORES.roxo
                : d.status === 'Retrabalhado' ? CORES.teal
                : !['Liberado','Pendente','Reprovado','Sucateado','Não acompanhado','Retrabalhado'].includes(d.status) && !/conforme|faixa/i.test(d.status) ? '#7b341e'
                : /pendente/i.test(d.status) ? CORES.marrom
                : /não acompanhado/i.test(d.status) ? CORES.cinzaAzul : CORES.vermelho },
            { texto:d.disposicao,
              color: d.status === 'Corte de Compressão' ? CORES.roxo
                : d.status === 'Retrabalhado' ? CORES.teal
                : /pendente/i.test(d.status) ? CORES.marrom
                : /não acompanhado/i.test(d.status) ? CORES.cinzaAzul : CORES.preto } ] })),
            { headerCor: CORES.navy });
        }
      }
      if (!m.somenteFechamento && ((m.inspetores || []).length || (m.instrumentos || []).length)) {
        secaoNumerada('INSPETORES E INSTRUMENTOS DO POSTO', CORES.teal);
        if ((m.inspetores || []).length) {
          texto('INSPETORES', MX, y + 2, 'bold', 11.5, CORES.navy); y += 22;
          tabela([
            { rotulo:'Nome', w:330 }, { rotulo:'Matrícula', w:CW - 330 }
          ], m.inspetores.map(i => ({ celulas: [
            typeof i === 'string' ? i : (i.nome || ''),
            typeof i === 'string' ? '' : (i.matricula || '') ] })),
            { headerCor: CORES.teal });
        }
        if ((m.instrumentos || []).length) {
          if ((m.inspetores || []).length) y += 10;
          texto('INSTRUMENTOS', MX, y + 2, 'bold', 11.5, CORES.navy); y += 22;
          tabela([
            { rotulo:'Nome', w:205 }, { rotulo:'Código', w:90 },
            { rotulo:'Validade da calibração', w:125 }, { rotulo:'Status', w:CW - 420 }
          ], m.instrumentos.map(i => ({ celulas: [
            typeof i === 'string' ? i : (i.nome || ''),
            typeof i === 'string' ? '' : (i.codigo || ''),
            typeof i === 'string' ? '' : (i.validadeCalibracao || ''),
            typeof i === 'string' ? '' : { texto:i.status || '', bold:!!i.status,
              color: /não conforme/i.test(i.status || '') ? CORES.vermelho
                : /conforme/i.test(i.status || '') ? CORES.verdeEscuro : CORES.cinza } ] })),
            { headerCor: CORES.teal });
        }
      }
      if (!m.somenteFechamento && m.descricao.length) {
        secaoNumerada(m.descricaoTitulo || 'POSTOS VERIFICADOS NESTE TURNO', CORES.navy);
        m.descricao.forEach(linha => paragrafo(linha, { justify:true, after:3 }));
        y += 4;
      }
      /* v55: fechamento uma única vez no PDF do turno (abertura e detalhe
         dos postos vêm com semFechamento). */
      if (!m.semFechamento) {
      secaoNumerada('OCORRÊNCIAS / NÃO CONFORMIDADES', CORES.vermelho);
      bullets(m.ocorrencias, CORES.vermelho);
      secaoNumerada('PARADAS', CORES.laranja);
      bullets(m.paradas, CORES.laranja);
      secaoNumerada('SEGURANÇA', CORES.verdeEscuro);
      bullets(m.seguranca, CORES.verdeEscuro);
      secaoNumerada('PENDÊNCIAS / PASSAGEM DE TURNO', CORES.roxo);
      bullets(m.pendencias.length ? m.pendencias : ['Sem pendências.'], CORES.roxo);
      }
      if (!m.semFechamento && m.uimDetalhe) {
        secaoNumerada('REGISTRO NO UIM', CORES.azul);
        const corUIM = tomCor(m.uimTom);
        const simboloUIM = m.uimStatus === 'registrado' ? '✓'
          : m.uimStatus === 'nao_aplicavel' ? '—' : '!';
        ensure(30);
        op({ t:'circle', x:MX + 8, y:y + 8, r:8,
          fill: m.uimStatus === 'nao_aplicavel' ? '#e2e8f0' : corUIM });
        texto(simboloUIM, MX + 8 - measure(simboloUIM, 'bold', 11) / 2, y + 2.5,
          'bold', 11, m.uimStatus === 'nao_aplicavel' ? CORES.cinzaAzul : CORES.branco);
        paragrafo(m.uimDetalhe, { x:MX + 24, font:'bold', color:corUIM, after:4 });
        y += 8;
      }
      if (m.fotos.length) {
        secaoNumerada('FOTOS DE EVIDÊNCIA', CORES.magenta,
          215 + (m.assinatura && m.fotos.length <= 2 ? 80 : 0));
        fotosAgrupadas(m, m.assinatura ? 80 : 0);
      }
      if (m.assinatura) {
        ensure(80);
        y += 16;
        op({ t:'line', x:MX, y, x2:MX + 235, color:CORES.navy, w:.9 });
        texto(m.assinatura, MX, y + 8, 'bold', 11, CORES.preto);
        texto('Verificação e Controle', MX, y + 24, 'regular', 10.5, CORES.cinza);
        y += 48;
      }
    });
    /* rodapé em todas as páginas, com paginação */
    pages.forEach((pg, i) => {
      const salvo = page; page = pg;
      stripe(790);
      texto(pg.modelo && pg.modelo.tipo === 'nc'
        ? 'Não conformidade ' + (pg.modelo.numero || '') +
          ' — Verificação e Controle · DPV de Gustavo Thomazzo Garcia'
        : 'Flash Report — Verificação e Controle · DPV criado e desenvolvido por Gustavo Thomazzo Garcia',
        MX, 798, 'regular', 8.5, CORES.cinza);
      const pag = 'Página ' + (i + 1) + ' de ' + pages.length;
      texto(pag, MX + CW - measure(pag, 'regular', 8.5), 798, 'regular', 8.5, CORES.cinza);
      page = salvo;
    });
    return pages;
  }

  const hexRgb = hex => {
    const n = parseInt(hex.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
      .map(v => v.toFixed(3)).join(' ');
  };
  const escPdf = str => String(str == null ? '' : str)
    .replace(/[\\()]/g, c => '\\' + c)
    .split('').map(ch => String.fromCharCode(byteOf(ch))).join('');
  function jpegInfo(dataUrl) {
    const m = String(dataUrl || '').match(/^data:image\/jpe?g;base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return null;
    let bin;
    try { bin = typeof atob === 'function' ? atob(m[1])
      : Buffer.from(m[1], 'base64').toString('binary'); } catch (e) { return null; }
    if (bin.length < 4 || bin.charCodeAt(0) !== 0xFF || bin.charCodeAt(1) !== 0xD8) return null;
    let i = 2, w = 0, h = 0;
    while (i < bin.length - 9) {
      if (bin.charCodeAt(i) !== 0xFF) { i++; continue; }
      const marker = bin.charCodeAt(i + 1);
      const len = (bin.charCodeAt(i + 2) << 8) + bin.charCodeAt(i + 3);
      if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
        h = (bin.charCodeAt(i + 5) << 8) + bin.charCodeAt(i + 6);
        w = (bin.charCodeAt(i + 7) << 8) + bin.charCodeAt(i + 8);
        break;
      }
      i += 2 + len;
    }
    return { bin, w: w || 800, h: h || 600 };
  }
  function buildPdf(models) {
    const pages = layout(models);
    const imagens = [];
    const imgId = src => {
      let img = imagens.find(x => x.src === src);
      if (!img) { img = { src, info: jpegInfo(src), nome: 'Im' + (imagens.length + 1) };
        imagens.push(img); }
      return img;
    };
    pages.forEach(pg => pg.ops.forEach(o => { if (o.t === 'image') o.img = imgId(o.src); }));
    const objetos = [];
    const addObj = conteudo => { objetos.push(conteudo); return objetos.length; };
    /* 1 catálogo, 2 páginas (preenchidos no fim), 3-6 fontes */
    addObj(''); addObj('');
    const fontes = { regular:'Helvetica', bold:'Helvetica-Bold',
      italic:'Helvetica-Oblique', bolditalic:'Helvetica-BoldOblique' };
    const fonteId = {};
    Object.entries(fontes).forEach(([k, nome]) => {
      fonteId[k] = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /' + nome +
        ' /Encoding /WinAnsiEncoding >>');
    });
    imagens.forEach(img => {
      img.obj = img.info
        ? addObj({ dict: '<< /Type /XObject /Subtype /Image /Width ' + img.info.w +
            ' /Height ' + img.info.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8' +
            ' /Filter /DCTDecode /Length ' + img.info.bin.length + ' >>',
            stream: img.info.bin })
        : null;
    });
    const Y = yy => (PH - yy).toFixed(2);
    const pageIds = pages.map(pg => {
      const S = [];
      pg.ops.forEach(o => {
        if (o.t === 'rect') {
          if (o.fill) S.push(hexRgb(o.fill) + ' rg');
          if (o.stroke) S.push(hexRgb(o.stroke) + ' RG ' + (o.sw || .7) + ' w');
          S.push(o.x.toFixed(2) + ' ' + Y(o.y + o.h) + ' ' + o.w.toFixed(2) + ' ' +
            o.h.toFixed(2) + ' re ' + (o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S'));
        } else if (o.t === 'line') {
          S.push(hexRgb(o.color) + ' RG ' + (o.w || .7) + ' w ' + o.x.toFixed(2) + ' ' +
            Y(o.y) + ' m ' + (o.x2 !== undefined ? o.x2 : o.x).toFixed(2) + ' ' +
            Y(o.y2 !== undefined ? o.y2 : o.y) + ' l S');
        } else if (o.t === 'circle') {
          const k = 0.5523 * o.r, cx = o.x, cy = PH - o.y;
          S.push(hexRgb(o.fill) + ' rg ' +
            (cx - o.r).toFixed(2) + ' ' + cy.toFixed(2) + ' m ' +
            (cx - o.r).toFixed(2) + ' ' + (cy + k).toFixed(2) + ' ' +
            (cx - k).toFixed(2) + ' ' + (cy + o.r).toFixed(2) + ' ' + cx.toFixed(2) + ' ' + (cy + o.r).toFixed(2) + ' c ' +
            (cx + k).toFixed(2) + ' ' + (cy + o.r).toFixed(2) + ' ' +
            (cx + o.r).toFixed(2) + ' ' + (cy + k).toFixed(2) + ' ' + (cx + o.r).toFixed(2) + ' ' + cy.toFixed(2) + ' c ' +
            (cx + o.r).toFixed(2) + ' ' + (cy - k).toFixed(2) + ' ' +
            (cx + k).toFixed(2) + ' ' + (cy - o.r).toFixed(2) + ' ' + cx.toFixed(2) + ' ' + (cy - o.r).toFixed(2) + ' c ' +
            (cx - k).toFixed(2) + ' ' + (cy - o.r).toFixed(2) + ' ' +
            (cx - o.r).toFixed(2) + ' ' + (cy - k).toFixed(2) + ' ' + (cx - o.r).toFixed(2) + ' ' + cy.toFixed(2) + ' c f');
        } else if (o.t === 'path') {
          S.push(hexRgb(o.color) + ' RG ' + (o.w || 1.5) + ' w 1 J 1 j ' +
            o.pts.map((p, i) => p[0].toFixed(2) + ' ' + Y(p[1]) + (i ? ' l' : ' m')).join(' ') + ' S');
        } else if (o.t === 'text') {
          S.push('BT /F' + fonteId[o.font] + ' ' + o.size + ' Tf ' + hexRgb(o.color) +
            ' rg ' + (o.tw ? o.tw.toFixed(2) + ' Tw ' : '0 Tw ') +
            o.x.toFixed(2) + ' ' + Y(o.y + o.size * 0.82) + ' Td (' + escPdf(o.str) + ') Tj ET');
        } else if (o.t === 'image' && o.img && o.img.obj) {
          const iw = o.img.info.w, ih = o.img.info.h;
          const escala = Math.max(o.w / iw, o.h / ih);
          const dw = iw * escala, dh = ih * escala;
          const dx = o.x + (o.w - dw) / 2, dyTop = o.y + (o.h - dh) / 2;
          S.push('q ' + o.x.toFixed(2) + ' ' + Y(o.y + o.h) + ' ' + o.w.toFixed(2) + ' ' +
            o.h.toFixed(2) + ' re W n ' + dw.toFixed(2) + ' 0 0 ' + dh.toFixed(2) + ' ' +
            dx.toFixed(2) + ' ' + Y(dyTop + dh) + ' cm /' + o.img.nome + ' Do Q');
        }
      });
      const conteudo = S.join('\n');
      const contentId = addObj({ dict: '<< /Length ' + conteudo.length + ' >>', stream: conteudo });
      const xobj = imagens.filter(i => i.obj)
        .map(i => '/' + i.nome + ' ' + i.obj + ' 0 R').join(' ');
      return addObj('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + ']' +
        ' /Resources << /Font << ' +
        Object.entries(fonteId).map(([k, id]) => '/F' + id + ' ' + id + ' 0 R').join(' ') +
        ' >>' + (xobj ? ' /XObject << ' + xobj + ' >>' : '') + ' >>' +
        ' /Contents ' + contentId + ' 0 R >>');
    });
    const m0 = models[0] || {};
    const infoId = addObj('<< /Title (' + escPdf(m0.tipo === 'nc'
      ? 'Não conformidade ' + (m0.numero || '') + ' — Verificação e Controle — ' +
        (m0.data || '') + ' — ' + (m0.turno || '')
      : 'Flash Report — Verificação e Controle — ' +
        (m0.data || '') + ' — ' + (m0.turno || '')) + ')' +
      ' /Creator (DPV — Digitalização do Processo de Verificação)' +
      ' /Author (Gustavo Thomazzo Garcia) >>');
    objetos[0] = '<< /Type /Catalog /Pages 2 0 R >>';
    objetos[1] = '<< /Type /Pages /Kids [' + pageIds.map(id => id + ' 0 R').join(' ') +
      '] /Count ' + pageIds.length + ' >>';
    let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
    const offsets = [0];
    objetos.forEach((obj, i) => {
      offsets.push(pdf.length);
      if (obj && typeof obj === 'object')
        pdf += (i + 1) + ' 0 obj\n' + obj.dict + '\nstream\n' + obj.stream + '\nendstream\nendobj\n';
      else pdf += (i + 1) + ' 0 obj\n' + obj + '\nendobj\n';
    });
    const xref = pdf.length;
    pdf += 'xref\n0 ' + (objetos.length + 1) + '\n0000000000 65535 f \n';
    for (let i = 1; i <= objetos.length; i++)
      pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    pdf += 'trailer\n<< /Size ' + (objetos.length + 1) + ' /Root 1 0 R /Info ' +
      infoId + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF';
    const bytes = new Uint8Array(pdf.length);
    for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xFF;
    return bytes;
  }
  return { buildPdf, layout, measure, wrap, CORES };
});
