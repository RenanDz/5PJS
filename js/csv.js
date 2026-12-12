// Exportar e importar CSV (separador ";" para abrir direto no Excel em português).

const COLUNAS_CSV = [
  "id", "origem", "criadoEm", "comunidade", "modo", "faixaEtaria", "genero", "racaCor",
  "escolaridade", "internet", "aparelho", "usaMeuSUS", "intro1", "intro2",
  "item1", "item2", "item3", "item4", "item5", "item6", "item7", "item8",
  "escore", "nivel", "barreiras"
];

function respostaParaLinha(r) {
  const valores = {
    ...r,
    barreiras: (r.barreiras || []).join("|")
  };
  (r.itens || []).forEach((v, i) => { valores["item" + (i + 1)] = v; });
  return COLUNAS_CSV.map(c => escaparCsv(valores[c] ?? "")).join(";");
}

function escaparCsv(valor) {
  const texto = String(valor);
  return /[;"\n\r]/.test(texto) ? '"' + texto.replace(/"/g, '""') + '"' : texto;
}

function gerarCsv(respostas) {
  // BOM no início para o Excel reconhecer os acentos (UTF-8)
  return "﻿" + [COLUNAS_CSV.join(";"), ...respostas.map(respostaParaLinha)].join("\r\n");
}

function baixarArquivo(nome, conteudo, tipo) {
  const blob = new Blob([conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Lê uma linha de CSV respeitando aspas
function separarLinha(linha, sep) {
  const campos = [];
  let atual = "", entreAspas = false;
  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i];
    if (entreAspas) {
      if (ch === '"' && linha[i + 1] === '"') { atual += '"'; i++; }
      else if (ch === '"') entreAspas = false;
      else atual += ch;
    } else if (ch === '"') entreAspas = true;
    else if (ch === sep) { campos.push(atual); atual = ""; }
    else atual += ch;
  }
  campos.push(atual);
  return campos;
}

// Devolve { respostas, erros }
function lerCsv(texto) {
  texto = texto.replace(/^﻿/, "");
  const linhas = texto.split(/\r?\n/).filter(l => l.trim() !== "");
  if (!linhas.length) return { respostas: [], erros: ["Arquivo vazio."] };

  const sep = linhas[0].includes(";") ? ";" : ",";
  const cabecalho = separarLinha(linhas[0], sep).map(c => c.trim());
  const faltando = ["id", "comunidade", "item1", "item8"].filter(c => !cabecalho.includes(c));
  if (faltando.length) return { respostas: [], erros: ["Colunas ausentes: " + faltando.join(", ")] };

  const idsValidos = new Set(COMUNIDADES.map(c => c.id));
  const respostas = [], erros = [];

  linhas.slice(1).forEach((linha, idx) => {
    const campos = separarLinha(linha, sep);
    const obj = {};
    cabecalho.forEach((c, i) => { obj[c] = campos[i] ?? ""; });

    const itens = [1, 2, 3, 4, 5, 6, 7, 8].map(n => Number(obj["item" + n]));
    const escore = calcularEscore(itens);
    if (escore == null) { erros.push(`Linha ${idx + 2}: itens do eHEALS inválidos.`); return; }
    if (!idsValidos.has(obj.comunidade)) { erros.push(`Linha ${idx + 2}: comunidade "${obj.comunidade}" desconhecida.`); return; }

    respostas.push({
      id: obj.id || gerarId(),
      origem: obj.origem === "sintetico" ? "sintetico" : "campo",
      criadoEm: obj.criadoEm || new Date().toISOString(),
      comunidade: obj.comunidade,
      modo: obj.modo,
      faixaEtaria: obj.faixaEtaria,
      genero: obj.genero,
      racaCor: obj.racaCor,
      escolaridade: obj.escolaridade,
      internet: obj.internet,
      aparelho: obj.aparelho,
      usaMeuSUS: obj.usaMeuSUS,
      intro1: Number(obj.intro1) || null,
      intro2: Number(obj.intro2) || null,
      itens,
      escore,
      nivel: classificarEscore(escore, obj.escolaridade), // recalcula, não confia no arquivo
      barreiras: obj.barreiras ? obj.barreiras.split("|").filter(Boolean) : []
    });
  });

  return { respostas, erros };
}
