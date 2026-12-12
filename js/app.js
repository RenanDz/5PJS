// Navegação entre abas, filtro de origem, aba Dados e inicialização.

const VERSAO_APP = "1.1.0";

const App = (() => {
  let abaAtual = "inicio";
  let filtroOrigem = null;          // null = ainda no padrão automático
  let backupDesfazer = null;
  let timerToast = null;

  const $ = id => document.getElementById(id);

  // Padrão: se já existe coleta real, mostra só ela; senão, mostra tudo
  function origemAtual() {
    if (filtroOrigem) return filtroOrigem;
    return Armazenamento.listar().some(r => r.origem === "campo") ? "campo" : "todos";
  }

  function respostasFiltradas() {
    const todas = Armazenamento.listar();
    const origem = origemAtual();
    return origem === "todos" ? todas : todas.filter(r => r.origem === origem);
  }

  function sincronizarFiltros() {
    document.querySelectorAll("[data-filtro-origem]").forEach(s => { s.value = origemAtual(); });
  }

  function irPara(aba, { focar = true } = {}) {
    if (abaAtual === "responder" && aba !== "responder") Questionario.aoSair();
    abaAtual = aba;
    document.body.dataset.aba = aba;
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
    sincronizarFiltros();
    if (abaAtual === "mapa") Mapa.aoMostrar(respostasFiltradas(), origemAtual());
    if (abaAtual === "painel") Painel.render(respostasFiltradas(), origemAtual());
    if (abaAtual === "dados") renderDados();
  }

  function atualizarAvisos() {
    const todas = Armazenamento.listar();
    const sinteticos = todas.filter(r => r.origem === "sintetico").length;
    $("aviso-sintetico").hidden = sinteticos === 0;
    $("qtd-sinteticos").textContent = sinteticos;
    $("inicio-vazio").hidden = todas.length > 0;
  }

  // ---------- aviso flutuante ----------

  function toast(texto, acao) {
    const t = $("toast");
    t.innerHTML = `<span>${texto}</span>`;
    if (acao) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "toast-acao";
      b.textContent = acao.rotulo;
      b.addEventListener("click", () => { acao.executar(); esconderToast(); });
      t.appendChild(b);
    }
    t.hidden = false;
    clearTimeout(timerToast);
    timerToast = setTimeout(esconderToast, acao ? 10000 : 5000);
  }

  function esconderToast() {
    $("toast").hidden = true;
    backupDesfazer = null;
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
        <thead><tr><th>Data</th><th>Comunidade</th><th>Origem</th><th class="num">Nota</th><th>Nível</th></tr></thead>
        <tbody>${ultimas.map(r => `<tr>
          <td>${new Date(r.criadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</td>
          <td>${nomeComunidade(r.comunidade)}</td>
          <td>${r.origem === "sintetico" ? "Sintética" : "Coleta"}</td>
          <td class="num">${r.escore}</td>
          <td><span class="etiqueta nivel-${r.nivel}">${NIVEIS[r.nivel].nome}</span></td>
        </tr>`).join("")}</tbody>
      </table>` : `<p class="nota">Nenhuma resposta ainda.</p>`;
  }

  function carregarSintetico() {
    const incluidas = Armazenamento.adicionarVarias(gerarBaseSintetica());
    toast(incluidas ? `${incluidas} respostas sintéticas carregadas.` : "A base sintética já estava carregada.");
  }

  function exportar(soReal = false) {
    const lista = Armazenamento.listar().filter(r => !soReal || r.origem === "campo");
    if (!lista.length) return toast(soReal ? "Ainda não há respostas de coleta real." : "Não há respostas para exportar.");
    const data = new Date().toISOString().slice(0, 10);
    baixarArquivo(`inclusahealth-${soReal ? "coleta" : "respostas"}-${data}.csv`, gerarCsv(lista), "text/csv;charset=utf-8");
    toast(`${lista.length} respostas exportadas.`);
  }

  function importar(arquivo) {
    const leitor = new FileReader();
    leitor.onload = () => {
      const { respostas, erros } = lerCsv(String(leitor.result));
      const incluidas = respostas.length ? Armazenamento.adicionarVarias(respostas) : 0;
      let texto = `${incluidas} respostas importadas`;
      if (respostas.length > incluidas) texto += ` (${respostas.length - incluidas} já existiam)`;
      if (erros.length) texto += `. ${erros.length} linha(s) com problema: ${erros.slice(0, 2).join(" ")}`;
      toast(texto + ".");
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
  function fecharConfirmacao() {
    $("confirmacao").hidden = true;
    acaoPendente = null;
  }

  function apagarComDesfazer(filtro, mensagem) {
    const todas = Armazenamento.listar();
    backupDesfazer = todas;
    Armazenamento.salvarTodas(todas.filter(filtro));
    toast(mensagem, {
      rotulo: "Desfazer",
      executar: () => { if (backupDesfazer) Armazenamento.salvarTodas(backupDesfazer); }
    });
  }

  // ---------- status de conexão ----------

  function atualizarRede() {
    const el = $("status-rede");
    el.textContent = navigator.onLine ? "Online" : "Offline";
    el.title = navigator.onLine ? "" : "Sem internet. As respostas continuam sendo salvas no aparelho.";
    el.classList.toggle("offline", !navigator.onLine);
  }

  function iniciar() {
    $("versao-app").textContent = VERSAO_APP;

    document.querySelectorAll(".abas button").forEach(b => b.addEventListener("click", () => irPara(b.dataset.aba)));
    document.addEventListener("ir-para", e => irPara(e.detail));

    document.body.addEventListener("click", e => {
      const ir = e.target.closest("[data-ir]");
      if (ir) return irPara(ir.dataset.ir);
      const acao = e.target.closest("[data-acao]");
      if (!acao) return;
      const todas = Armazenamento.listar();
      const reais = todas.filter(r => r.origem === "campo").length;
      switch (acao.dataset.acao) {
        case "carregar-sintetico": carregarSintetico(); break;
        case "exportar": exportar(); break;
        case "exportar-real": exportar(true); break;
        case "apagar-sinteticos": {
          const n = todas.length - reais;
          if (!n) return toast("Não há respostas sintéticas.");
          pedirConfirmacao(`Apagar ${n} respostas sintéticas? As ${reais} de coleta real continuam.`, () =>
            apagarComDesfazer(r => r.origem !== "sintetico", `${n} respostas sintéticas apagadas.`));
          break;
        }
        case "apagar-tudo": {
          if (!todas.length) return toast("Não há respostas para apagar.");
          pedirConfirmacao(
            `Apagar ${todas.length} respostas deste aparelho${reais ? `, incluindo ${reais} de coleta real` : ""}? ` +
            (reais ? "Exporte o CSV antes, se ainda não exportou." : ""),
            () => apagarComDesfazer(() => false, `${todas.length} respostas apagadas.`));
          break;
        }
      }
    });

    $("confirmar-sim").addEventListener("click", () => {
      const acao = acaoPendente;
      fecharConfirmacao();
      if (acao) acao();
    });
    $("confirmar-nao").addEventListener("click", fecharConfirmacao);
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && !$("confirmacao").hidden) fecharConfirmacao();
      if (e.key === "Escape" && !$("confirmar-saida").hidden) $("confirmar-saida").hidden = true;
    });

    $("importar-csv").addEventListener("change", e => {
      if (e.target.files[0]) importar(e.target.files[0]);
      e.target.value = "";
    });

    $("indicador-mapa").addEventListener("change", () => Mapa.atualizar(respostasFiltradas(), origemAtual()));
    document.querySelectorAll("[data-filtro-origem]").forEach(s => s.addEventListener("change", () => {
      filtroOrigem = s.value;
      atualizarAbaAtual();
    }));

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
