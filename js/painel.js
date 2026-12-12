// Painel: indicadores gerais, tabelas por comunidade e perfil, barreiras e Moran global.

const Painel = (() => {

  function barras(itens, { formato = formatarPct, max = 1 } = {}) {
    return `<div class="barras">${itens.map(i => `
      <div class="barra-linha">
        <span>${i.rotulo}</span>
        <div class="barra-fundo" role="img" aria-label="${i.rotulo}: ${formato(i.valor)}">
          <div class="barra-cheia" style="width:${Math.max(0, Math.min(100, (i.valor / max) * 100))}%;${i.cor ? "background:" + i.cor : ""}"></div>
        </div>
        <span class="barra-valor">${formato(i.valor)}</span>
      </div>`).join("")}</div>`;
  }

  function empilhada(resumo) {
    const partes = [
      ["baixo", resumo.pctBaixo], ["moderado", resumo.pctModerado], ["alto", resumo.pctAlto]
    ];
    return `
      <div class="empilhada" role="img" aria-label="Baixo ${formatarPct(resumo.pctBaixo)}, moderado ${formatarPct(resumo.pctModerado)}, alto ${formatarPct(resumo.pctAlto)}">
        ${partes.map(([nivel, p]) => p > 0 ? `<div style="width:${p * 100}%;background:${NIVEIS[nivel].cor};${nivel === "moderado" ? "color:#1b1f1e" : ""}">${p >= 0.08 ? formatarPct(p) : ""}</div>` : "").join("")}
      </div>
      <div class="nota">${Object.values(NIVEIS).map(n => `<span class="etiqueta" style="background:${n.cor};${n.nome === "Moderado" ? "color:#1b1f1e" : ""}">${n.nome} ${n.faixa}</span>`).join(" ")}</div>`;
  }

  function mediaPorGrupo(respostas, campo, rotulos) {
    const grupos = agruparPor(respostas, campo);
    return Object.entries(rotulos)
      .map(([chave, rotulo]) => ({ rotulo, valor: media((grupos[chave] || []).map(r => r.escore)), n: (grupos[chave] || []).length }))
      .filter(i => i.n > 0)
      .map(i => ({ ...i, rotulo: `${i.rotulo} (n=${i.n})` }));
  }

  function render(respostas) {
    const alvo = document.getElementById("painel-conteudo");
    if (!respostas.length) {
      alvo.innerHTML = `<div class="caixa-dica">Sem respostas para este filtro. Use a aba <strong>Responder</strong> ou carregue a base sintética na aba <strong>Dados</strong>.</div>`;
      return;
    }

    const geral = resumir(respostas);
    const porComunidade = resumoPorComunidade(respostas).sort((a, b) => (a.media ?? 99) - (b.media ?? 99));
    const moran = moranComPermutacao(resumoPorComunidade(respostas));
    const assistidas = proporcao(respostas, r => r.modo === "assistido");
    const usaram = proporcao(respostas, r => r.usaMeuSUS === "sim");

    const contagemBarreiras = Object.entries(BARREIRAS)
      .map(([chave, rotulo]) => ({ rotulo, valor: proporcao(respostas, r => (r.barreiras || []).includes(chave)) }))
      .sort((a, b) => b.valor - a.valor);

    alvo.innerHTML = `
      <div class="kpis">
        <div class="kpi"><span>Respostas</span><strong>${geral.n}</strong><small>${formatarPct(assistidas)} com agente comunitário</small></div>
        <div class="kpi"><span>Escore médio (8 a 40)</span><strong>${formatarNumero(geral.media)}</strong><small>desvio-padrão ${formatarNumero(geral.dp)}</small></div>
        <div class="kpi"><span>Letramento baixo</span><strong>${formatarPct(geral.pctBaixo)}</strong><small>escore até 24</small></div>
        <div class="kpi"><span>Já usaram o Meu SUS Digital</span><strong>${formatarPct(usaram)}</strong><small>autodeclarado</small></div>
      </div>

      <div class="grade-painel">
        <section class="bloco">
          <h2>Distribuição por nível</h2>
          ${empilhada(geral)}
        </section>

        <section class="bloco">
          <h2>Autocorrelação espacial (Moran global)</h2>
          ${moran ? `
            <p class="moran-resultado">I = <strong>${formatarNumero(moran.I, 3)}</strong>
              &nbsp; pseudo p = <strong>${formatarNumero(moran.p, 3)}</strong></p>
            <p class="nota">
              ${moran.comunidades} comunidades com ${MIN_RESPOSTAS_COMUNIDADE} ou mais respostas; vizinhança pelos ${moran.k} vizinhos
              mais próximos; ${moran.permutacoes} permutações. Valor esperado sem padrão espacial: ${formatarNumero(moran.esperado, 3)}.
              ${moran.p < 0.05
                ? (moran.I > 0
                    ? "Comunidades vizinhas tendem a ter escores parecidos (agrupamento espacial)."
                    : "Comunidades vizinhas tendem a ter escores diferentes (padrão de dispersão).")
                : "Não há evidência de padrão espacial ao nível de 5%."}
            </p>` : `<p class="nota">São necessárias pelo menos 6 comunidades com ${MIN_RESPOSTAS_COMUNIDADE} respostas cada.</p>`}
        </section>

        <section class="bloco">
          <h2>Escore médio por escolaridade</h2>
          ${barras(mediaPorGrupo(respostas, "escolaridade", PERFIL.escolaridade.opcoes), { formato: v => formatarNumero(v), max: 40 })}
        </section>

        <section class="bloco">
          <h2>Escore médio por idade</h2>
          ${barras(mediaPorGrupo(respostas, "faixaEtaria", PERFIL.faixaEtaria.opcoes), { formato: v => formatarNumero(v), max: 40 })}
        </section>

        <section class="bloco">
          <h2>Escore médio por acesso à internet</h2>
          ${barras(mediaPorGrupo(respostas, "internet", PERFIL.internet.opcoes), { formato: v => formatarNumero(v), max: 40 })}
        </section>

        <section class="bloco">
          <h2>Barreiras mais citadas</h2>
          ${barras(contagemBarreiras)}
        </section>
      </div>

      <h2>Resultado por comunidade</h2>
      <p class="nota">Ordenado do menor para o maior escore médio. Versão em tabela do mapa.</p>
      <div class="tabela-rolagem">
        <table class="tabela">
          <thead><tr>
            <th>Comunidade</th><th class="num">Respostas</th><th class="num">Escore médio</th>
            <th class="num">Baixo</th><th class="num">Moderado</th><th class="num">Alto</th>
          </tr></thead>
          <tbody>
            ${porComunidade.map(c => `<tr>
              <td>${c.nome}</td>
              <td class="num">${c.n}</td>
              <td class="num">${c.n >= MIN_RESPOSTAS_COMUNIDADE ? formatarNumero(c.media) : "–"}</td>
              <td class="num">${c.n >= MIN_RESPOSTAS_COMUNIDADE ? formatarPct(c.pctBaixo) : "–"}</td>
              <td class="num">${c.n >= MIN_RESPOSTAS_COMUNIDADE ? formatarPct(c.pctModerado) : "–"}</td>
              <td class="num">${c.n >= MIN_RESPOSTAS_COMUNIDADE ? formatarPct(c.pctAlto) : "–"}</td>
            </tr>`).join("")}
          </tbody>
        </table>
      </div>`;
  }

  return { render };
})();
