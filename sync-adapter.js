/* DPV — camada de sincronização central (preparada, DESLIGADA por padrão).
 *
 * Interface que qualquer backend futuro deve implementar:
 *   adapter.push(reports)  -> Promise<{ok, enviados, erro?}>
 *   adapter.pull(desdeISO) -> Promise<{ok, reports, erro?}>
 *   adapter.status()       -> {configurado, descricao}
 *
 * Regra do Gustavo/TI: NENHUM dado real sai do aparelho para nuvem externa
 * sem alinhamento prévio com gestão/TI sobre onde a base central pode ficar
 * (servidor da qualidade ou nuvem aprovada). Por isso o adapter padrão é o
 * LocalOnlyAdapter: ele só enfileira localmente e responde "não configurado".
 * Para ligar no futuro: implementar HttpSyncAdapter apontando para o endpoint
 * aprovado, com login por verificador e aprovação de cadastro, e trocar
 * DPVSync.adapter — o restante do app não muda.
 */
(function (root) {
  'use strict';
  const LocalOnlyAdapter = {
    nome: 'local',
    status() { return { configurado: false, descricao: 'Somente neste aparelho. Sincronização central aguardando alinhamento com gestão/TI.' }; },
    push() { return Promise.resolve({ ok: false, enviados: 0, erro: 'Sincronização central ainda não configurada.' }); },
    pull() { return Promise.resolve({ ok: false, reports: [], erro: 'Sincronização central ainda não configurada.' }); }
  };
  // Esqueleto documentado (não usado): endpoint interno aprovado pela TI.
  function HttpSyncAdapter(endpoint, getToken) {
    return {
      nome: 'http',
      status() { return { configurado: !!endpoint, descricao: endpoint || 'sem endpoint' }; },
      push(reports) {
        return fetch(endpoint + '/reports', { method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + getToken() },
          body: JSON.stringify({ reports }) }).then(r => r.json());
      },
      pull(desde) {
        return fetch(endpoint + '/reports?desde=' + encodeURIComponent(desde || ''),
          { headers: { 'Authorization': 'Bearer ' + getToken() } }).then(r => r.json());
      }
    };
  }
  root.DPVSync = { adapter: LocalOnlyAdapter, LocalOnlyAdapter, HttpSyncAdapter };
})(typeof self !== 'undefined' ? self : this);
