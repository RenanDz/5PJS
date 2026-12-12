// Painel: indicadores gerais, distribuição por nível, Moran em linguagem simples, barras e tabela.

const Painel = (() => {
  const NOTA_MIN = 8, NOTA_MAX = 40;
  let ordem = { campo: "media", asc: true };
  let ultimaLista = [];

  const posicao = v => ((v - NOTA_MIN) / (NOTA_MAX - NOTA_MIN)) * 100;

  // Barras na escala real da nota (8 a 40). Por escolaridade, cada barra ganha a cor do nível e as
  // linhas dos cortes daquela escolaridade; nos outros recortes as pessoas têm cortes diferentes, então a barra fica neutra.
  function barrasNota(itens, porEscolaridade) {
    return `
      <div class="barras">
        ${itens.map(i => {
          const nivel = porEscolaridade ? classificarEscore(Math.round(i.valor), i.chave) : null;
          const c = cortesPara(i.chave);
          return `
          <div class="barra-linha">
            <span class="barra-rotulo">${i.rotulo} <small>n=${i.n}</small></span>
            <div class="barra-fundo" role="img" aria-label="${i.rotulo}: nota média ${formatarNumero(i.valor)}${nivel ? `, nível ${NIVEIS[nivel].nome.toLowerCase()} para essa escolaridade` : ""}">
              <div class="barra-cheia${nivel ? ` nivel-${nivel}` : ""}" style="width:${posicao(i.valor)}%"></div>
              ${porEscolaridade ? `<span class="corte" style="left:${posicao(c.baixo + 0.5)}%"></span>
              <span class="corte" style="left:${posicao(c.moderado + 0.5)}%"></span>` : ""}
            </div>
            <span class="barra-valor">${formatarNumero(i.valor)}</span>
          </div>`;
        }).join("")}
      </div>
      <p class="nota escala-nota">${porEscolaridade
        ? "Escala de 8 a 40. Linhas: limites entre baixo, moderado e alto para cada escolaridade (Mialhe et al., 2023)."
        : "Escala de 8 a 40."}</p>`;
  }

  function barrasPct(itens) {
    return `<div class="barras">${itens.map(i => `
      <div class="barra-linha">
        <span class="barra-rotulo">${i.rotulo}</span>
        <div class="barra-fundo" role="img" aria-label="${i.rotulo}: ${formatarPct(i.valor)}">
          <div class="barra-cheia" style="width:${(i.valor || 0) * 100}%"></div>
        </div>
        <span class="barra-valor">${formatarPct(i.valor)}</span>
      </div>`).join("")}</div>`;
  }

  function empilhada(resumo) {
    const partes = [["baixo", resumo.pctBaixo], ["moderado", resumo.pctModerado], ["alto", resumo.pctAlto]];
    return `
      <div class="empilhada" role="img" aria-label="Baixo ${formatarPct(resumo.pctBaixo)}, moderado ${formatarPct(resumo.pctModerado)}, alto ${formatarPct(resumo.pctAlto)}">
        ${partes.map(([nivel, p]) => p > 0 ? `<div class="nivel-${nivel}" style="width:${p * 100}%">${p >= 0.08 ? formatarPct(p) : ""}</div>` : "").join("")}
      </div>
      <div class="legenda-niveis">${Object.entries(NIVEIS).map(([k, n]) => `<span><i class="nivel-${k}"></i>${n.nome}</span>`).join("")}</div>
      <p class="nota escala-nota">Cada pessoa é classificada pelos cortes da sua escolaridade (Mialhe et al., 2023).
        <button type="button" class="link-botao" data-ir="sobre">Ver os cortes</button></p>`;
  }

  function mediaPorGrupo(respostas, campo, rotulos) {
    const grupos = agruparPor(respostas, campo);
    return Object.entries(rotulos)
      .map(([chave, rotulo]) => ({ chave, rotulo, valor: media((grupos[chave] || []).map(r => r.escore)), n: (grupos[chave] || []).length }))
      .filter(i => i.n > 0);
  }

  function blocoMoran(moran, porComunidade) {
    if (!moran) {
      return `<p class="nota">São necessárias pelo menos 6 comunidades com ${MIN_RESPOSTAS_COMUNIDADE} respostas cada para esta análise.</p>`;
    }
    const piores = porComunidade.filter(c => c.n >= MIN_RESPOSTAS_COMUNIDADE)
      .sort((a, b) => a.media - b.media).slice(0, 3).map(c => c.nome);
    let frase;
    if (moran.p < 0.05 && moran.I > 0) {
      frase = `Comunidades vizinhas têm resultados parecidos: a dificuldade se concentra numa parte da Maré. As menores notas estão em ${piores.join(", ")}.`;
    } else if (moran.p < 0.05) {
      frase = "Comunidades vizinhas tendem a ter resultados diferentes entre si (padrão alternado no território).";
    } else {
      frase = "Não há sinal de que a dificuldade se concentre numa parte da Maré: comunidades vizinhas não se parecem mais do que o acaso explicaria.";
    }
    return `
      <p class="frase-analise">${frase}</p>
      <details class="detalhes">
        <summary>Detalhes da análise</summary>
        <p>Índice de Moran global: I = ${formatarNumero(moran.I, 3)}; pseudo p = ${formatarNumero(moran.p, 3)}
          (valor esperado sem padrão: ${formatarNumero(moran.esperado, 3)}).</p>
        <p>${moran.comunidades} comunidades com ${MIN_RESPOSTAS_COMUNIDADE} ou mais respostas; cada uma comparada com as
          ${moran.k} mais próximas; significância por ${moran.permutacoes} permutações.
          <button type="button" class="link-botao" data-ir="sobre">O que é isso?</button></p>
      </details>`;
  }

  function linhasTabela(lista) {
    const val = (c, campo) => (c.n >= MIN_RESPOSTAS_COMUNIDADE || campo === "n" || campo === "nome") ? c[campo] : null;
    const ordenada = lista.slice().sort((a, b) => {
      const va = val(a, ordem.campo), vb = val(b, ordem.campo);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      const cmp = typeof va === "string" ? va.localeCompare(vb, "pt-BR") : va - vb;
      return ordem.asc ? cmp : -cmp;
    });
    return ordenada.map(c => {
      const ok = c.n >= MIN_RESPOSTAS_COMUNIDADE;
      return `<tr>
        <td>${c.nome}</td>
        <td class="num">${c.n}</td>
        <td class="num">${ok ? formatarNumero(c.media) : "–"}</td>
        <td class="num">${ok ? formatarPct(c.pctBaixo) : '<span class="nota">poucas respostas</span>'}</td>
        <td class="num">${ok ? formatarPct(c.pctAlto) : "–"}</td>
      </tr>`;
    }).join("");
  }

  function cabecalho(campo, texto, num) {
    const ativo = ordem.campo === campo;
    const aria = ativo ? (ordem.asc ? "ascending" : "descending") : "none";
    return `<th class="${num ? "num" : ""}" aria-sort="${aria}">
      <button type="button" class="ordenar" data-ordenar="${campo}">${texto}${ativo ? seta(ordem.asc) : ""}</button></th>`;
  }

  function seta(asc) {
    return `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="${asc ? "M7 14l5-5 5 5" : "M7 10l5 5 5-5"}"/></svg>`;
  }

  function tabela() {
    return `
      <table class="tabela">
        <thead><tr>
          ${cabecalho("nome", "Comunidade")}
          ${cabecalho("n", "Respostas", true)}
          ${cabecalho("media", "Nota média", true)}
          ${cabecalho("pctBaixo", "% baixo", true)}
          ${cabecalho("pctAlto", "% alto", true)}
        </tr></thead>
        <tbody>${linhasTabela(ultimaLista)}</tbody>
      </table>`;
  }

  function render(respostas, origem) {
    const alvo = document.getElementById("painel-conteudo");
    if (!respostas.length) {
      alvo.innerHTML = `<div class="caixa-dica">${origem === "campo"
        ? 'Ainda não há respostas de coleta real. Troque a origem para "Todos" para ver a base sintética, ou use a aba <strong>Responder</strong>.'
        : "Sem respostas para este filtro. Use a aba <strong>Responder</strong> ou carregue a base sintética na aba <strong>Dados</strong>."}</div>`;
      return;
    }

    const geral = resumir(respostas);
    ultimaLista = resumoPorComunidade(respostas);
    const moran = moranComPermutacao(ultimaLista);
    const assistidas = proporcao(respostas, r => r.modo === "assistido");
    const usaram = proporcao(respostas, r => r.usaMeuSUS === "sim");
    const reais = respostas.filter(r => r.origem === "campo").length;

    const contagemBarreiras = Object.entries(BARREIRAS)
      .map(([chave, rotulo]) => ({ chave, rotulo, valor: proporcao(respostas, r => (r.barreiras || []).includes(chave)) }))
      .sort((a, b) => b.valor - a.valor);

    alvo.innerHTML = `
      <p class="nota origem-painel">Mostrando ${respostas.length} respostas: ${reais} de coleta real e ${respostas.length - reais} sintéticas.</p>
      <div class="kpis">
        <div class="kpi"><span>Respostas</span><strong>${geral.n}</strong><small>${formatarPct(assistidas)} com agente comunitário</small></div>
        <div class="kpi"><span>Nota média</span><strong>${formatarNumero(geral.media)}</strong><small>de 40</small></div>
        <div class="kpi"><span>Letramento baixo</span><strong>${formatarPct(geral.pctBaixo)}</strong><small>pelo corte da escolaridade</small></div>
        <div class="kpi"><span>Já usaram o Meu SUS Digital</span><strong>${formatarPct(usaram)}</strong><small>autodeclarado</small></div>
      </div>

      <div class="grade-painel">
        <section class="bloco bloco-largo">
          <h2>O território importa?</h2>
          ${blocoMoran(moran, ultimaLista)}
        </section>

        <section class="bloco">
          <h2>Nível de letramento</h2>
          ${empilhada(geral)}
        </section>

        <section class="bloco">
          <h2>Nota média por escolaridade</h2>
          ${barrasNota(mediaPorGrupo(respostas, "escolaridade", PERFIL.escolaridade.opcoes), true)}
        </section>

        <section class="bloco">
          <h2>Nota média por idade</h2>
          ${barrasNota(mediaPorGrupo(respostas, "faixaEtaria", PERFIL.faixaEtaria.opcoes))}
        </section>

        <section class="bloco">
          <h2>Nota média por acesso à internet</h2>
          ${barrasNota(mediaPorGrupo(respostas, "internet", PERFIL.internet.opcoes))}
        </section>

        <section class="bloco">
          <h2>Barreiras mais citadas</h2>
          ${barrasPct(contagemBarreiras)}
        </section>
      </div>

      <h2>Resultado por comunidade</h2>
      <p class="nota">Toque no cabeçalho para ordenar. É a versão em tabela do mapa.</p>
      <div class="tabela-rolagem" id="tabela-comunidades">${tabela()}</div>`;

    alvo.querySelector("#tabela-comunidades").addEventListener("click", e => {
      const b = e.target.closest("[data-ordenar]");
      if (!b) return;
      const campo = b.dataset.ordenar;
      ordem = { campo, asc: ordem.campo === campo ? !ordem.asc : campo === "nome" || campo === "media" };
      e.currentTarget.innerHTML = tabela();
      e.currentTarget.querySelector(`[data-ordenar="${campo}"]`).focus();
    });
  }

  return { render };
})();
