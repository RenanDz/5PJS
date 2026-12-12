// Gera uma base SINTÉTICA para demonstrar o sistema (não é coleta real).
// Semente fixa: toda vez que carregar, sai a mesma base.
//
// Hipóteses usadas só para a simulação ficar plausível:
// - idade mais alta, menos escolaridade e falta de internet em casa reduzem o escore;
// - existe um efeito de território (gradiente norte-sul dentro da Maré), para que o
//   Índice de Moran tenha algo a detectar. É uma suposição da simulação, não um achado.

const SEMENTE_SINTETICA = 20261212;

const EFEITO_COMUNIDADE = {
  marcilio: -1.0, ramos: 1.5, roquete: 1.0, uniao: 2.0, rubensvaz: 0.5, holanda: 0.0,
  parquemare: 0.5, novamare: -1.5, baixa: -0.5, timbau: 1.0, bento: -2.0, conjpinheiros: -2.5,
  vilapinheiro: -1.5, salsa: -3.5, vilajoao: -2.5, esperanca: -3.0
};

function gerarBaseSintetica() {
  const rnd = criarAleatorio(SEMENTE_SINTETICA);

  const normal = (m = 0, dp = 1) => {
    const u = 1 - rnd(), v = rnd();
    return m + dp * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const sortear = pesos => {
    const total = Object.values(pesos).reduce((a, b) => a + b, 0);
    let x = rnd() * total;
    for (const [chave, peso] of Object.entries(pesos)) {
      x -= peso;
      if (x <= 0) return chave;
    }
    return Object.keys(pesos)[0];
  };

  const efeitoIdade = { "18-29": 3, "30-44": 1, "45-59": -2, "60+": -6 };
  const efeitoEscola = { fund_inc: -4, fund: -1.5, medio: 1, superior: 4 };
  const efeitoInternet = { wifi: 1.5, dados: 0, compartilhada: -1, nao: -6 };

  const inicio = new Date("2026-11-03T09:00:00-03:00").getTime();
  const fim = new Date("2026-11-28T17:00:00-03:00").getTime();

  const respostas = [];
  let contador = 0;

  for (const com of COMUNIDADES) {
    const quantidade = 15 + Math.floor(rnd() * 14);

    for (let i = 0; i < quantidade; i++) {
      contador++;
      const faixaEtaria = sortear({ "18-29": 27, "30-44": 30, "45-59": 25, "60+": 18 });

      const pesosEscola = faixaEtaria === "60+"
        ? { fund_inc: 55, fund: 20, medio: 20, superior: 5 }
        : faixaEtaria === "45-59"
          ? { fund_inc: 35, fund: 25, medio: 32, superior: 8 }
          : { fund_inc: 15, fund: 20, medio: 50, superior: 15 };
      const escolaridade = sortear(pesosEscola);

      const internet = faixaEtaria === "60+"
        ? sortear({ wifi: 30, dados: 30, compartilhada: 10, nao: 30 })
        : sortear({ wifi: 42, dados: 40, compartilhada: 12, nao: 6 });

      const aparelho = internet === "nao"
        ? sortear({ proprio: 20, compartilhado: 40, nenhum: 40 })
        : sortear({ proprio: 85, compartilhado: 15, nenhum: 0 });

      // escore latente (8 a 40)
      const latente = 27 + (EFEITO_COMUNIDADE[com.id] || 0) + efeitoIdade[faixaEtaria]
        + efeitoEscola[escolaridade] + efeitoInternet[internet] + normal(0, 4);

      const itens = [];
      for (let k = 0; k < 8; k++) {
        const v = Math.round(latente / 8 + normal(0, 0.6));
        itens.push(Math.min(5, Math.max(1, v)));
      }
      const escore = calcularEscore(itens);

      // quanto menor o escore, mais barreiras citadas
      const chanceBarreira = Math.min(0.85, Math.max(0.05, (40 - escore) / 40));
      const barreiras = Object.keys(BARREIRAS).filter(() => rnd() < chanceBarreira * 0.6);
      if (internet === "nao" && !barreiras.includes("conexao")) barreiras.push("conexao");

      const usaMeuSUS = escore >= 30
        ? sortear({ sim: 60, nao: 30, nao_conhece: 10 })
        : sortear({ sim: 20, nao: 40, nao_conhece: 40 });

      const intro1 = Math.min(5, Math.max(1, Math.round(3.4 + normal(0, 1))));
      const intro2 = Math.min(5, Math.max(1, Math.round(3.9 + normal(0, 0.9))));

      respostas.push({
        id: "sint-" + String(contador).padStart(4, "0"),
        origem: "sintetico",
        criadoEm: new Date(inicio + rnd() * (fim - inicio)).toISOString(),
        comunidade: com.id,
        modo: rnd() < 0.6 ? "assistido" : "sozinho",
        faixaEtaria,
        genero: sortear({ mulher: 54, homem: 43, outro: 1, nr: 2 }),
        racaCor: sortear({ preta: 30, parda: 47, branca: 20, amarela: 1, indigena: 1, nr: 1 }),
        escolaridade,
        internet,
        aparelho,
        usaMeuSUS,
        intro1,
        intro2,
        itens,
        escore,
        nivel: classificarEscore(escore, escolaridade),
        barreiras
      });
    }
  }
  return respostas;
}
