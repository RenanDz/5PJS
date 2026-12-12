// Navegação entre abas, aba Dados e inicialização.

const VERSAO_APP = "1.0.1";

const App = (() => {
  let abaAtual = "inicio";

  const $ = id => document.getElementById(id);

  function respostasFiltradas() {
    const todas = Armazenamento.listar();
    const filtro = $("filtro-origem").value;
    return filtro === "todos" ? todas : todas.filter(r => r.origem === filtro);
  }

  function irPara(aba, { focar = true } = {}) {
    abaAtual = aba;
    document.querySelectorAll(".aba").forEach(s => { s.hidden = s.id !== "aba-" + aba; });
    document.querySelectorAll(".abas button").forEach(b => {
      if (b.dataset.aba === aba) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    if (history.replaceState) history.replaceState(null, "", "#" + aba);
    atualizarAbaAtual();
    if (focar) {
      const titulo = document.querySelector("#aba-" + aba + " h1");
      if (titulo) { titulo.setAttribute("tabindex", "-1"); titulo.focus({ preventScroll: true }); }
      window.scrollTo({ top: 0 });
    }
  }

  function atualizarAbaAtual() {
    if (abaAtual === "mapa") Mapa.aoMostrar(respostasFiltradas());
    if (abaAtual === "painel") Painel.render(respostasFiltradas());
    if (abaAtual === "dados") renderDados();
  }

  function atualizarAvisos() {
    const todas = Armazenamento.listar();
    const sinteticos = todas.filter(r => r.origem === "sintetico").length;
    $("aviso-sintetico").hidden = sinteticos === 0;
    $("qtd-sinteticos").textContent = sinteticos;
    $("inicio-vazio").hidden = todas.length > 0;
  }

  // ---------- aba Dados ----------

  function renderDados() {
    const todas = Armazenamento.listar();
    const campo = todas.filter(r => r.origem === "campo").length;
    $("resumo-dados").innerHTML = `
      <span>Total: <strong>${todas.length}</strong></span>
      <span>Coleta real: <strong>${campo}</strong></span>
      <span>Sintéticas: <strong>${todas.length - campo}</strong></span>`;

    const ultimas = todas.slice().sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)).slice(0, 15);
    $("tabela-ultimas").innerHTML = ultimas.length ? `
      <table class="tabela">
        <thead><tr><th>Data</th><th>Comunidade</th><th>Origem</th><th class="num">Escore</th><th>Nível</th></tr></thead>
        <tbody>${ultimas.map(r => `<tr>
          <td>${new Date(r.criadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</td>
          <td>${nomeComunidade(r.comunidade)}</td>
          <td>${r.origem === "sintetico" ? "Sintética" : "Coleta"}</td>
          <td class="num">${r.escore}</td>
          <td><span class="etiqueta" style="background:${NIVEIS[r.nivel].cor};${r.nivel === "moderado" ? "color:#1b1f1e" : ""}">${NIVEIS[r.nivel].nome}</span></td>
        </tr>`).join("")}</tbody>
      </table>` : `<p class="nota">Nenhuma resposta ainda.</p>`;
  }

  function mensagem(texto) {
    $("msg-dados").textContent = texto;
  }

  function carregarSintetico() {
    const incluidas = Armazenamento.adicionarVarias(gerarBaseSintetica());
    mensagem(incluidas ? `${incluidas} respostas sintéticas carregadas.` : "A base sintética já estava carregada.");
  }

  function exportar() {
    const todas = Armazenamento.listar();
    if (!todas.length) return mensagem("Não há respostas para exportar.");
    const data = new Date().toISOString().slice(0, 10);
    baixarArquivo(`inclusahealth-respostas-${data}.csv`, gerarCsv(todas), "text/csv;charset=utf-8");
    mensagem(`${todas.length} respostas exportadas.`);
  }

  function importar(arquivo) {
    const leitor = new FileReader();
    leitor.onload = () => {
      const { respostas, erros } = lerCsv(String(leitor.result));
      const incluidas = respostas.length ? Armazenamento.adicionarVarias(respostas) : 0;
      let texto = `${incluidas} respostas importadas`;
      if (respostas.length > incluidas) texto += ` (${respostas.length - incluidas} já existiam)`;
      if (erros.length) texto += `. ${erros.length} linha(s) com problema: ${erros.slice(0, 3).join(" ")}`;
      mensagem(texto + ".");
    };
    leitor.readAsText(arquivo, "utf-8");
  }

  let acaoPendente = null;
  function pedirConfirmacao(texto, acao) {
    acaoPendente = acao;
    $("confirmacao-texto").textContent = texto;
    $("confirmacao").hidden = false;
    $("confirmar-nao").focus();
  }

  // ---------- status de conexão ----------

  function atualizarRede() {
    const el = $("status-rede");
    el.textContent = navigator.onLine ? "Online" : "Offline: respostas salvas no aparelho";
    el.classList.toggle("offline", !navigator.onLine);
  }

  function iniciar() {
    $("versao-app").textContent = VERSAO_APP;

    document.querySelectorAll(".abas button").forEach(b => b.addEventListener("click", () => irPara(b.dataset.aba)));

    document.body.addEventListener("click", e => {
      const ir = e.target.closest("[data-ir]");
      if (ir) return irPara(ir.dataset.ir);
      const acao = e.target.closest("[data-acao]");
      if (!acao) return;
      switch (acao.dataset.acao) {
        case "carregar-sintetico": carregarSintetico(); break;
        case "exportar": exportar(); break;
        case "apagar-sinteticos":
          pedirConfirmacao("Apagar todas as respostas sintéticas? As respostas de coleta real continuam.", () => {
            Armazenamento.removerSinteticos(); mensagem("Respostas sintéticas apagadas.");
          });
          break;
        case "apagar-tudo":
          pedirConfirmacao("Apagar TODAS as respostas deste aparelho? Exporte o CSV antes, se precisar.", () => {
            Armazenamento.apagarTudo(); mensagem("Todas as respostas foram apagadas.");
          });
          break;
      }
    });

    $("confirmar-sim").addEventListener("click", () => {
      $("confirmacao").hidden = true;
      if (acaoPendente) acaoPendente();
      acaoPendente = null;
    });
    $("confirmar-nao").addEventListener("click", () => { $("confirmacao").hidden = true; acaoPendente = null; });

    $("importar-csv").addEventListener("change", e => {
      if (e.target.files[0]) importar(e.target.files[0]);
      e.target.value = "";
    });

    $("indicador-mapa").addEventListener("change", () => Mapa.atualizar(respostasFiltradas()));
    $("filtro-origem").addEventListener("change", atualizarAbaAtual);

    document.addEventListener("dados-alterados", () => { atualizarAvisos(); atualizarAbaAtual(); });
    window.addEventListener("online", atualizarRede);
    window.addEventListener("offline", atualizarRede);

    atualizarRede();
    atualizarAvisos();
    Questionario.iniciar();

    const abaInicial = location.hash.replace("#", "");
    irPara(document.getElementById("aba-" + abaInicial) ? abaInicial : "inicio", { focar: false });

    // modo offline só funciona servido por http(s), não abrindo o arquivo direto
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("sw.js").catch(err => console.warn("Service worker não registrado", err));
    }
  }

  return { iniciar };
})();

document.addEventListener("DOMContentLoaded", App.iniciar);
