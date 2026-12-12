// Guarda as respostas no localStorage do navegador (funciona offline e sem servidor).

const CHAVE_RESPOSTAS = "inclusahealth.respostas.v1";

const Armazenamento = {
  listar() {
    try {
      const texto = localStorage.getItem(CHAVE_RESPOSTAS);
      // o nível é sempre recalculado: respostas gravadas antes dos cortes por escolaridade ficam certas
      return texto ? JSON.parse(texto).map(r => ({ ...r, nivel: classificarEscore(r.escore, r.escolaridade) })) : [];
    } catch (e) {
      console.error("Erro ao ler respostas", e);
      return [];
    }
  },

  salvarTodas(lista) {
    localStorage.setItem(CHAVE_RESPOSTAS, JSON.stringify(lista));
    document.dispatchEvent(new CustomEvent("dados-alterados"));
  },

  adicionar(resposta) {
    const lista = this.listar();
    lista.push(resposta);
    this.salvarTodas(lista);
  },

  adicionarVarias(novas) {
    // ignora ids repetidos (ex.: importar o mesmo CSV duas vezes)
    const lista = this.listar();
    const ids = new Set(lista.map(r => r.id));
    let incluidas = 0;
    for (const r of novas) {
      if (!ids.has(r.id)) {
        lista.push(r);
        ids.add(r.id);
        incluidas++;
      }
    }
    this.salvarTodas(lista);
    return incluidas;
  },

  removerSinteticos() {
    const lista = this.listar().filter(r => r.origem !== "sintetico");
    this.salvarTodas(lista);
  },

  apagarTudo() {
    this.salvarTodas([]);
  }
};

function gerarId() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return "r-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}
