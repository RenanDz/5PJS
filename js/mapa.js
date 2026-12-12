// Mapa com Leaflet: limite do bairro, favelas do SABREN e um círculo por comunidade.

const Mapa = (() => {
  let mapa = null;
  let camadaComunidades = null;

  // Paleta laranja -> azul (segura para daltonismo). Laranja = pior situação.
  const ESCALAS = {
    media: {
      titulo: "Escore médio eHEALS",
      classes: [
        { ate: 22, cor: "#b5470b", rotulo: "abaixo de 22" },
        { ate: 25, cor: "#e8a25c", rotulo: "22 a 24,9" },
        { ate: 28, cor: "#8fb3d9", rotulo: "25 a 27,9" },
        { ate: Infinity, cor: "#1d4e89", rotulo: "28 ou mais" }
      ],
      valor: c => c.media,
      formato: v => formatarNumero(v)
    },
    pctBaixo: {
      titulo: "% com letramento baixo",
      classes: [
        { ate: 0.20, cor: "#1d4e89", rotulo: "menos de 20%" },
        { ate: 0.35, cor: "#8fb3d9", rotulo: "20% a 34%" },
        { ate: 0.50, cor: "#e8a25c", rotulo: "35% a 49%" },
        { ate: Infinity, cor: "#b5470b", rotulo: "50% ou mais" }
      ],
      valor: c => c.pctBaixo,
      formato: v => formatarPct(v)
    },
    n: {
      titulo: "Número de respostas",
      classes: [{ ate: Infinity, cor: "#1f6f6b", rotulo: "tamanho = respostas" }],
      valor: c => c.n,
      formato: v => String(v)
    }
  };
  const COR_SEM_DADOS = "#9aa5a2";

  function corPara(escala, v) {
    if (v == null) return COR_SEM_DADOS;
    return escala.classes.find(c => v < c.ate).cor;
  }

  function criar() {
    if (mapa) return;
    // roda do mouse desligada para não prender a rolagem da página; zoom pelos botões ou pinça
    mapa = L.map("mapa", { zoomSnap: 0.5, scrollWheelZoom: false }).setView([-22.857, -43.246], 14);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; colaboradores do <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> | Limites: IPP/Data.Rio'
    }).addTo(mapa);

    const bairro = L.geoJSON(BAIRRO_MARE, {
      style: { color: "#123c3a", weight: 2.5, dashArray: "6 5", fill: false },
      interactive: false
    }).addTo(mapa);

    L.geoJSON(FAVELAS_MARE, {
      style: { color: "#6b5b3e", weight: 1, fillColor: "#c9b98f", fillOpacity: 0.28 },
      onEachFeature: (f, camada) => {
        camada.bindTooltip(`${f.properties.nome} (SABREN, ${f.properties.pop.toLocaleString("pt-BR")} moradores em 2022)`, { sticky: true });
      }
    }).addTo(mapa);

    camadaComunidades = L.layerGroup().addTo(mapa);

    // inclui Marcílio Dias, que fica fora do limite oficial do bairro
    const limites = bairro.getBounds();
    COMUNIDADES.forEach(c => limites.extend([c.lat, c.lng]));
    mapa.fitBounds(limites, { padding: [8, 8] });
  }

  function atualizar(respostas) {
    if (!mapa) return;
    const indicador = document.getElementById("indicador-mapa").value;
    const escala = ESCALAS[indicador];
    const resumo = resumoPorComunidade(respostas);
    const maxN = Math.max(1, ...resumo.map(c => c.n));

    camadaComunidades.clearLayers();
    resumo.forEach(c => {
      const temDados = c.n >= MIN_RESPOSTAS_COMUNIDADE;
      const valor = temDados ? escala.valor(c) : null;
      // comunidades ficam a uns 300 m umas das outras, então os círculos precisam ser pequenos
      const raio = 5 + 8 * Math.sqrt(c.n / maxN);

      const circulo = L.circleMarker([c.lat, c.lng], {
        radius: raio,
        color: "#ffffff",
        weight: 2,
        fillColor: corPara(escala, valor),
        fillOpacity: 0.9
      });

      circulo.bindTooltip(c.nome, { direction: "top", offset: [0, -raio] });
      circulo.bindPopup(`
        <div class="popup-comunidade">
          <h3>${c.nome}</h3>
          ${temDados ? `
          <table>
            <tr><td>Respostas</td><td><strong>${c.n}</strong></td></tr>
            <tr><td>Escore médio</td><td><strong>${formatarNumero(c.media)}</strong> (dp ${formatarNumero(c.dp)})</td></tr>
            <tr><td>Baixo</td><td>${formatarPct(c.pctBaixo)}</td></tr>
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
      <h3>${escala.titulo}</h3>
      ${escala.classes.map(c => `<div><i style="background:${c.cor}"></i>${c.rotulo}</div>`).join("")}
      <div><i style="background:${COR_SEM_DADOS}"></i>menos de ${MIN_RESPOSTAS_COMUNIDADE} respostas</div>`;
  }

  function aoMostrar(respostas) {
    criar();
    setTimeout(() => { mapa.invalidateSize(); atualizar(respostas); }, 50);
  }

  return { aoMostrar, atualizar };
})();
