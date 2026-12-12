// Mapa com Leaflet: limite do bairro, favelas do SABREN e um círculo com nome por comunidade.

const Mapa = (() => {
  let mapa = null;
  let camadaComunidades = null;

  // O nível (baixo, moderado, alto) é de cada pessoa, com o corte da escolaridade dela (Mialhe et al., 2023).
  // Por isso a média da comunidade não recebe nível: aparece numa escala própria, de um tom só.
  const ESCALAS = {
    // um tom só de laranja: quanto mais escuro, mais gente com letramento baixo
    pctBaixo: {
      titulo: "% com letramento baixo",
      classes: [
        { ate: 0.25, cor: "#f6d3b5", rotulo: "menos de 25%" },
        { ate: 0.40, cor: "#e9a06a", rotulo: "25% a 39%" },
        { ate: 0.55, cor: "#d0702f", rotulo: "40% a 54%" },
        { ate: Infinity, cor: "#9c3a08", rotulo: "55% ou mais" }
      ],
      valor: c => c.pctBaixo
    },
    // um tom só de verde: quanto mais escuro, maior a nota média
    media: {
      titulo: "Nota média (eHEALS, 8 a 40)",
      classes: [
        { ate: 20, cor: "#d3e8e5", rotulo: "menos de 20" },
        { ate: 25, cor: "#8fc6bf", rotulo: "20 a 24,9" },
        { ate: 30, cor: "#3f8f87", rotulo: "25 a 29,9" },
        { ate: Infinity, cor: "#17534e", rotulo: "30 ou mais" }
      ],
      valor: c => c.media
    },
    n: {
      titulo: "Número de respostas",
      classes: [{ ate: Infinity, cor: "#1f6f6b", rotulo: "tamanho = respostas" }],
      valor: c => c.n
    }
  };
  const COR_SEM_DADOS = "#a3adab";

  // lado do nome de cada comunidade, escolhido olhando o mapa para os rótulos não se sobreporem
  const LADO_ROTULO = {
    marcilio: "left", ramos: "left", roquete: "right", uniao: "left", rubensvaz: "right", holanda: "left",
    parquemare: "right", novamare: "left", baixa: "right", timbau: "left", bento: "left", conjpinheiros: "left",
    vilapinheiro: "right", salsa: "right", vilajoao: "left", esperanca: "left"
  };

  function corPara(escala, v) {
    if (v == null) return COR_SEM_DADOS;
    return escala.classes.find(c => v < c.ate).cor;
  }

  function criar() {
    if (mapa) return;
    // roda do mouse desligada para não prender a rolagem da página; zoom pelos botões ou pinça
    mapa = L.map("mapa", { zoomSnap: 0.25, scrollWheelZoom: false }).setView([-22.857, -43.246], 14);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; colaboradores do <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> | Limites: IPP/Data.Rio'
    }).addTo(mapa);

    const bairro = L.geoJSON(BAIRRO_MARE, {
      style: { color: "#123c3a", weight: 2.5, dashArray: "6 5", fill: false },
      interactive: false
    }).addTo(mapa);

    L.geoJSON(FAVELAS_MARE, {
      style: { color: "#6b5b3e", weight: 1, fillColor: "#c9b98f", fillOpacity: 0.3 },
      onEachFeature: (f, camada) => {
        camada.bindTooltip(`${f.properties.nome} (cadastro da Prefeitura, ${f.properties.pop.toLocaleString("pt-BR")} moradores em 2022)`, { sticky: true });
      }
    }).addTo(mapa);

    camadaComunidades = L.layerGroup().addTo(mapa);

    // enquadra o bairro; Marcílio Dias, ao norte, aparece ao afastar o zoom
    mapa.fitBounds(bairro.getBounds(), { padding: [12, 12] });
  }

  function atualizar(respostas, origem) {
    if (!mapa) return;
    const indicador = document.getElementById("indicador-mapa").value;
    const escala = ESCALAS[indicador];
    const resumo = resumoPorComunidade(respostas);
    const maxN = Math.max(1, ...resumo.map(c => c.n));
    const comDados = resumo.filter(c => c.n >= MIN_RESPOSTAS_COMUNIDADE).length;

    const vazio = document.getElementById("mapa-vazio");
    if (comDados === 0) {
      vazio.hidden = false;
      vazio.innerHTML = origem === "campo"
        ? `Ainda não há ${MIN_RESPOSTAS_COMUNIDADE} respostas de coleta real em nenhuma comunidade. Troque a origem para "Todos" ou <button type="button" class="link-botao" data-ir="responder">registre respostas</button>.`
        : `Ainda não há ${MIN_RESPOSTAS_COMUNIDADE} respostas em nenhuma comunidade. <button type="button" class="link-botao" data-ir="responder">Registre respostas</button> ou carregue a base sintética na aba Dados.`;
    } else {
      vazio.hidden = true;
    }

    camadaComunidades.clearLayers();
    resumo.forEach(c => {
      const temDados = c.n >= MIN_RESPOSTAS_COMUNIDADE;
      const valor = temDados ? escala.valor(c) : null;
      const raio = 6 + 8 * Math.sqrt(c.n / maxN);

      const circulo = L.circleMarker([c.lat, c.lng], {
        radius: raio,
        color: "#ffffff",
        weight: 2,
        fillColor: corPara(escala, valor),
        fillOpacity: 0.95
      });

      // nome fixo ao lado do círculo
      const lado = LADO_ROTULO[c.id] || "right";
      circulo.bindTooltip(c.nome, {
        permanent: true,
        direction: lado,
        offset: [lado === "right" ? raio : -raio, 0],
        className: "rotulo-comunidade"
      });
      circulo.bindPopup(`
        <div class="popup-comunidade">
          <strong class="popup-titulo">${c.nome}</strong>
          ${temDados ? `
          <table>
            <tr><td>Respostas</td><td><strong>${c.n}</strong></td></tr>
            <tr><td>Nota média</td><td><strong>${formatarNumero(c.media)}</strong> de 40</td></tr>
            <tr><td>Letramento baixo</td><td>${formatarPct(c.pctBaixo)}</td></tr>
            <tr><td>Moderado</td><td>${formatarPct(c.pctModerado)}</td></tr>
            <tr><td>Alto</td><td>${formatarPct(c.pctAlto)}</td></tr>
          </table>` : `<p>${c.n} resposta(s). São precisas pelo menos ${MIN_RESPOSTAS_COMUNIDADE} para mostrar o resultado.</p>`}
          <small>Localização: ${c.fonte}</small>
        </div>`);
      camadaComunidades.addLayer(circulo);
    });

    desenharLegenda(escala);
  }

  function desenharLegenda(escala) {
    document.getElementById("legenda").innerHTML = `
      <p class="legenda-titulo">${escala.titulo}</p>
      ${escala.classes.map(c => `<div><i style="background:${c.cor}"></i>${c.rotulo}</div>`).join("")}
      <div><i style="background:${COR_SEM_DADOS}"></i>menos de ${MIN_RESPOSTAS_COMUNIDADE} respostas</div>`;
  }

  function aoMostrar(respostas, origem) {
    criar();
    setTimeout(() => { mapa.invalidateSize(); atualizar(respostas, origem); }, 50);
  }

  return { aoMostrar, atualizar };
})();
