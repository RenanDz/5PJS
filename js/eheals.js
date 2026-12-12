// Instrumento eHEALS-Br e perguntas de perfil.
// Itens: Barros et al. (2022), Rev. Enf. Ref., conforme reproduzidos em Alves et al. (2026), Rev. Bras. Educ. Med., Quadro 1.
// Perguntas introdutórias: Mialhe et al. (2022), Rev. Bras. Enferm.
// Pontos de corte: Mialhe et al. (2023), Rev. Enferm. UERJ, Figura 1. Dependem da escolaridade:
// fundamental completo ou mais: baixo <= 24; moderado 25-32; alto 33-40
// fundamental incompleto: baixo <= 10; moderado 11-26; alto 27-40

const ESCALA_LIKERT = [
  { valor: 1, texto: "Discordo totalmente" },
  { valor: 2, texto: "Discordo em parte" },
  { valor: 3, texto: "Não tenho certeza" },
  { valor: 4, texto: "Concordo em parte" },
  { valor: 5, texto: "Concordo totalmente" }
];

const ITENS_EHEALS = [
  "Eu sei quais são os conteúdos sobre saúde disponíveis na internet.",
  "Eu sei onde encontrar conteúdos úteis sobre saúde na internet.",
  "Eu sei como encontrar conteúdos úteis sobre saúde na internet.",
  "Eu sei como usar a internet para responder às minhas dúvidas sobre saúde.",
  "Eu sei como usar a informação sobre saúde que encontro na internet para me ajudar.",
  "Eu consigo avaliar os conteúdos sobre saúde que encontro na internet.",
  "Eu sei diferenciar os conteúdos confiáveis dos de confiabilidade duvidosa entre os conteúdos sobre saúde da internet.",
  "Eu me sinto confiante para usar a informação da internet para tomar decisões sobre saúde."
];

// Não entram no escore
const PERGUNTAS_INTRO = [
  {
    campo: "intro1",
    texto: "O quanto você acha que a internet é útil para ajudar você a tomar decisões sobre a sua saúde?",
    opcoes: ["Nada útil", "Pouco útil", "Não tenho certeza", "Útil", "Muito útil"]
  },
  {
    campo: "intro2",
    texto: "O quanto é importante para você conseguir acessar informações/recursos de saúde disponíveis na internet?",
    opcoes: ["Nada importante", "Pouco importante", "Não tenho certeza", "Importante", "Muito importante"]
  }
];

const PERFIL = {
  faixaEtaria: {
    texto: "Qual a sua idade?",
    opcoes: { "18-29": "18 a 29 anos", "30-44": "30 a 44 anos", "45-59": "45 a 59 anos", "60+": "60 anos ou mais" }
  },
  genero: {
    texto: "Como você se identifica?",
    opcoes: { mulher: "Mulher", homem: "Homem", outro: "Outro", nr: "Prefiro não dizer" }
  },
  racaCor: {
    texto: "Qual a sua cor ou raça? (categorias do IBGE)",
    opcoes: { preta: "Preta", parda: "Parda", branca: "Branca", amarela: "Amarela", indigena: "Indígena", nr: "Prefiro não dizer" }
  },
  escolaridade: {
    texto: "Até onde você estudou?",
    opcoes: {
      fund_inc: "Não estudei ou fundamental incompleto",
      fund: "Fundamental completo",
      medio: "Ensino médio completo",
      superior: "Faculdade (completa ou não)"
    }
  },
  internet: {
    texto: "Como você costuma acessar a internet?",
    opcoes: {
      wifi: "Wi-Fi de casa",
      dados: "Só dados do celular (pacote)",
      compartilhada: "Wi-Fi de vizinho, trabalho ou lugar público",
      nao: "Não uso internet"
    }
  },
  aparelho: {
    texto: "Você tem celular?",
    opcoes: { proprio: "Sim, só meu", compartilhado: "Uso o de outra pessoa da casa", nenhum: "Não tenho" }
  },
  usaMeuSUS: {
    texto: "Você já usou o aplicativo Meu SUS Digital (antigo Conecte SUS)?",
    opcoes: { sim: "Sim, já usei", nao: "Conheço, mas nunca usei", nao_conhece: "Não conheço" }
  }
};

const BARREIRAS = {
  conexao: "Internet fraca ou que acaba",
  aparelho: "Celular velho ou sem espaço",
  app: "Não sei mexer nos aplicativos",
  leitura: "Texto difícil ou letra pequena",
  senha: "Não tenho ou esqueço a senha do gov.br",
  golpe: "Medo de golpe ou de passar meus dados",
  ajuda: "Preciso de alguém para me ajudar"
};

const MODO_COLETA = {
  sozinho: "Estou respondendo sozinho(a)",
  assistido: "Estou respondendo com ajuda de um agente comunitário"
};

function calcularEscore(itens) {
  if (!Array.isArray(itens) || itens.length !== 8 || itens.some(v => !(v >= 1 && v <= 5))) return null;
  return itens.reduce((soma, v) => soma + Number(v), 0);
}

const CORTES = {
  geral: { baixo: 24, moderado: 32 },
  fund_inc: { baixo: 10, moderado: 26 }
};

function cortesPara(escolaridade) {
  return escolaridade === "fund_inc" ? CORTES.fund_inc : CORTES.geral;
}

function classificarEscore(escore, escolaridade) {
  if (escore == null) return null;
  const c = cortesPara(escolaridade);
  if (escore <= c.baixo) return "baixo";
  if (escore <= c.moderado) return "moderado";
  return "alto";
}

const NIVEIS = {
  baixo: { nome: "Baixo", cor: "#b5470b" },
  moderado: { nome: "Moderado", cor: "#e2b84a" },
  alto: { nome: "Alto", cor: "#1d4e89" }
};

function nomeComunidade(id) {
  const c = COMUNIDADES.find(x => x.id === id);
  return c ? c.nome : id;
}
