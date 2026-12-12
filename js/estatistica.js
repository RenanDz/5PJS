// Estatísticas descritivas e Índice de Moran global (autocorrelação espacial).

const MIN_RESPOSTAS_COMUNIDADE = 5;

function media(valores) {
  return valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : null;
}

function desvioPadrao(valores) {
  if (valores.length < 2) return null;
  const m = media(valores);
  return Math.sqrt(valores.reduce((s, v) => s + (v - m) ** 2, 0) / (valores.length - 1));
}

function proporcao(lista, condicao) {
  return lista.length ? lista.filter(condicao).length / lista.length : null;
}

// Resumo de um grupo de respostas
function resumir(respostas) {
  const escores = respostas.map(r => r.escore).filter(v => v != null);
  return {
    n: escores.length,
    media: media(escores),
    dp: desvioPadrao(escores),
    pctBaixo: proporcao(respostas, r => r.nivel === "baixo"),
    pctModerado: proporcao(respostas, r => r.nivel === "moderado"),
    pctAlto: proporcao(respostas, r => r.nivel === "alto")
  };
}

function agruparPor(respostas, campo) {
  const grupos = {};
  for (const r of respostas) {
    const chave = r[campo] ?? "sem";
    (grupos[chave] = grupos[chave] || []).push(r);
  }
  return grupos;
}

function resumoPorComunidade(respostas) {
  const grupos = agruparPor(respostas, "comunidade");
  return COMUNIDADES.map(c => ({ ...c, ...resumir(grupos[c.id] || []) }));
}

// Distância aproximada em km entre dois pontos (haversine)
function distanciaKm(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Matriz de vizinhança: k vizinhos mais próximos, padronizada por linha
function matrizKVizinhos(pontos, k) {
  return pontos.map((p, i) => {
    const distancias = pontos
      .map((q, j) => ({ j, d: i === j ? Infinity : distanciaKm(p, q) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, k);
    const linha = new Array(pontos.length).fill(0);
    distancias.forEach(({ j }) => { linha[j] = 1 / k; });
    return linha;
  });
}

function indiceMoran(valores, pesos) {
  const n = valores.length;
  const m = media(valores);
  const z = valores.map(v => v - m);
  let num = 0, somaPesos = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      num += pesos[i][j] * z[i] * z[j];
      somaPesos += pesos[i][j];
    }
  }
  const den = z.reduce((s, v) => s + v * v, 0);
  return den === 0 ? 0 : (n / somaPesos) * (num / den);
}

// Gerador pseudoaleatório com semente (mulberry32), para resultados reproduzíveis
function criarAleatorio(semente) {
  let a = semente >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Moran global com teste de permutação (pseudo p-valor)
function moranComPermutacao(comunidadesResumo, k = 4, permutacoes = 999) {
  const validas = comunidadesResumo.filter(c => c.n >= MIN_RESPOSTAS_COMUNIDADE);
  if (validas.length < 6) return null;

  const valores = validas.map(c => c.media);
  const pesos = matrizKVizinhos(validas, Math.min(k, validas.length - 1));
  const observado = indiceMoran(valores, pesos);

  const aleatorio = criarAleatorio(2026);
  let maioresOuIguais = 0;
  const copia = valores.slice();
  for (let p = 0; p < permutacoes; p++) {
    for (let i = copia.length - 1; i > 0; i--) {
      const j = Math.floor(aleatorio() * (i + 1));
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    if (indiceMoran(copia, pesos) >= observado) maioresOuIguais++;
  }

  return {
    I: observado,
    esperado: -1 / (validas.length - 1),
    p: (maioresOuIguais + 1) / (permutacoes + 1),
    comunidades: validas.length,
    k: Math.min(k, validas.length - 1),
    permutacoes
  };
}

function formatarNumero(v, casas = 1) {
  return v == null || Number.isNaN(v) ? "–" : v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

function formatarPct(v) {
  return v == null ? "–" : Math.round(v * 100) + "%";
}
