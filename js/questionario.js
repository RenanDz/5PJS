// Questionário em passos: uma pergunta por tela, botões grandes e opção de ouvir.
// Cuidados para o público (moradores com pouca prática no celular e agentes em campo):
// - só avança sozinho depois de um toque, nunca pelo teclado;
// - ignora toques logo depois de trocar de tela (evita responder a pergunta seguinte sem ler);
// - nada vem marcado de antemão; o rascunho fica salvo se o celular fechar o navegador.

const CHAVE_RASCUNHO = "inclusahealth.rascunho.v1";
const ESPERA_AVANCO_MS = 650;
const BLOQUEIO_TOQUE_MS = 450;

const ICONES = {
  som: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  parar: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5"/></svg>',
  check: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  salvo: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/></svg>'
};

// ---------- leitura em voz alta ----------

const Voz = (() => {
  let botaoAtivo = null;

  function vozPt() {
    if (!("speechSynthesis" in window)) return null;
    const vozes = speechSynthesis.getVoices();
    return vozes.find(v => /^pt[-_]BR/i.test(v.lang)) || vozes.find(v => /^pt/i.test(v.lang)) || null;
  }

  // Sem a API, ou com a lista de vozes carregada e nenhuma em português: indisponível.
  // Lista vazia quer dizer que ainda não carregou, então tenta mesmo assim.
  function disponivel() {
    if (!("speechSynthesis" in window)) return false;
    const vozes = speechSynthesis.getVoices();
    return vozes.length === 0 || !!vozPt();
  }

  function rotuloBotao(botao, falando) {
    const texto = botao.dataset.rotulo || "Ouvir";
    botao.innerHTML = falando ? `${ICONES.parar}<span>Parar</span>` : `${ICONES.som}<span>${texto}</span>`;
    botao.setAttribute("aria-pressed", falando ? "true" : "false");
  }

  function parar() {
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    if (botaoAtivo) rotuloBotao(botaoAtivo, false);
    botaoAtivo = null;
  }

  function falar(texto, botao) {
    if (botaoAtivo === botao) return parar();
    parar();
    if (!disponivel()) {
      botao.disabled = true;
      botao.innerHTML = `<span>Áudio indisponível neste aparelho</span>`;
      return;
    }
    const fala = new SpeechSynthesisUtterance(texto);
    const voz = vozPt();
    if (voz) fala.voice = voz;
    fala.lang = "pt-BR";
    fala.rate = 0.9;
    fala.onend = fala.onerror = () => { if (botaoAtivo === botao) parar(); };
    botaoAtivo = botao;
    rotuloBotao(botao, true);
    speechSynthesis.speak(fala);
  }

  function botaoHtml(alvo, rotulo) {
    return `<button type="button" class="btn-ouvir" data-ouvir="${alvo}" data-rotulo="${rotulo}" aria-pressed="false">${ICONES.som}<span>${rotulo}</span></button>`;
  }

  return { falar, parar, botaoHtml, disponivel };
})();

const Questionario = (() => {
  let passoAtual = 0;
  let rascunho = novoRascunho();
  let ultimaComunidade = null;
  let bloqueadoAte = 0;
  let ultimoToque = 0;
  let timerAvanco = null;

  function novoRascunho() {
    return { itens: new Array(8).fill(null), barreiras: [] };
  }

  const el = id => document.getElementById(id);

  function esc(t) {
    return String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  // ---------- montagem de HTML ----------

  function grupoRadio(campo, legenda, opcoes, valorAtual, { colunas = false, ajuda = "", destaque = null } = {}) {
    const itens = opcoes.map(([valor, texto]) => `
      <label class="opcao ${valor === destaque ? "opcao-anterior" : ""}">
        <input type="radio" name="${campo}" value="${esc(valor)}" ${String(valorAtual) === String(valor) ? "checked" : ""}>
        <span class="opcao-texto">${esc(texto)}${valor === destaque ? '<small>mesma da pessoa anterior</small>' : ""}</span>
      </label>`).join("");
    return `
      <fieldset data-obrigatorio="${campo}">
        <legend>${esc(legenda)}</legend>
        ${Voz.botaoHtml("pergunta", "Ouvir pergunta")}
        ${ajuda ? `<p class="ajuda">${esc(ajuda)}</p>` : ""}
        <div class="opcoes ${colunas ? "duas-colunas" : ""}">${itens}</div>
      </fieldset>`;
  }

  function grupoLikert(campo, legenda, rotulos, valorAtual, ajuda = "") {
    const itens = rotulos.map((texto, i) => `
      <label class="opcao">
        <input type="radio" name="${campo}" value="${i + 1}" ${Number(valorAtual) === i + 1 ? "checked" : ""}>
        <span class="valor-likert" aria-hidden="true">${i + 1}</span>
        <span class="opcao-texto">${esc(texto)}</span>
      </label>`).join("");
    return `
      <fieldset data-obrigatorio="${campo}">
        ${ajuda ? `<p class="contador-afirmacao">${esc(ajuda)}</p>` : ""}
        <legend>${esc(legenda)}</legend>
        ${Voz.botaoHtml("pergunta", "Ouvir pergunta")}
        <div class="opcoes">${itens}</div>
      </fieldset>`;
  }

  // ---------- passos ----------

  function comunidadesOrdenadas() {
    const lista = COMUNIDADES.slice().sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    if (ultimaComunidade) {
      const i = lista.findIndex(c => c.id === ultimaComunidade);
      if (i > 0) lista.unshift(lista.splice(i, 1)[0]);
    }
    return lista.map(c => [c.id, c.nome]);
  }

  function passoPerfil(campo) {
    return {
      id: campo,
      render: () => grupoRadio(campo, PERFIL[campo].texto, Object.entries(PERFIL[campo].opcoes), rascunho[campo]),
      ler: form => { rascunho[campo] = form[campo].value || null; },
      validar: () => !!rascunho[campo] || "Escolha uma opção."
    };
  }

  const PASSOS = [
    {
      id: "termo",
      render: () => `
        <h2 class="pergunta">Antes de começar</h2>
        ${Voz.botaoHtml("termo", "Ouvir o texto")}
        <div class="termo">
          <p>Esta pesquisa quer entender se os moradores da Maré conseguem encontrar e usar informação de saúde na internet.</p>
          <p><strong>Não vamos pedir</strong> seu nome, CPF, telefone ou endereço. Só a comunidade onde você mora.</p>
          <p>Você pode parar quando quiser, e não existe resposta certa ou errada.</p>
          <p>As respostas ficam guardadas neste aparelho e depois são juntadas, sem identificar ninguém, para fazer o mapa.</p>
        </div>
        <p class="ajuda">Versão de demonstração (projeto acadêmico). Numa pesquisa real, este texto é substituído pelo Termo de
        Consentimento aprovado pelo Comitê de Ética.</p>
        <fieldset data-obrigatorio="consentimento" class="fieldset-aceite">
          <legend class="sr-only">Aceite</legend>
          <label class="opcao">
            <input type="checkbox" name="consentimento" ${rascunho.consentimento ? "checked" : ""}>
            <span class="opcao-texto">Entendi e aceito participar</span>
          </label>
        </fieldset>`,
      ler: form => { rascunho.consentimento = form.consentimento.checked; },
      validar: () => rascunho.consentimento || "Para continuar, marque que aceita participar."
    },
    {
      id: "comunidade",
      render: () => grupoRadio(
        "comunidade", "Em qual comunidade da Maré você mora?", comunidadesOrdenadas(), rascunho.comunidade,
        { colunas: true, destaque: ultimaComunidade, ajuda: "Em ordem alfabética." }
      ),
      ler: form => { rascunho.comunidade = form.comunidade.value || null; },
      validar: () => !!rascunho.comunidade || "Escolha uma comunidade."
    },
    {
      id: "modo",
      render: () => grupoRadio("modo", "Como você está respondendo?", Object.entries(MODO_COLETA), rascunho.modo),
      ler: form => { rascunho.modo = form.modo.value || null; },
      validar: () => !!rascunho.modo || "Escolha uma opção."
    },
    ...["faixaEtaria", "genero", "racaCor", "escolaridade", "internet", "aparelho", "usaMeuSUS"].map(passoPerfil),
    ...PERGUNTAS_INTRO.map(p => ({
      id: p.campo,
      render: () => grupoLikert(p.campo, p.texto, p.opcoes, rascunho[p.campo]),
      ler: form => { rascunho[p.campo] = Number(form[p.campo].value) || null; },
      validar: () => !!rascunho[p.campo] || "Escolha uma opção."
    })),
    ...ITENS_EHEALS.map((texto, i) => ({
      id: "item" + (i + 1),
      render: () => grupoLikert(
        "item", texto, ESCALA_LIKERT.map(e => e.texto), rascunho.itens[i],
        `Afirmação ${i + 1} de 8 · o quanto você concorda?`
      ),
      ler: form => { rascunho.itens[i] = Number(form.item.value) || null; },
      validar: () => !!rascunho.itens[i] || "Escolha uma opção."
    })),
    {
      id: "barreiras",
      render: () => `
        <fieldset data-obrigatorio="barreiras">
          <legend>O que mais atrapalha você a usar a saúde pela internet?</legend>
          ${Voz.botaoHtml("pergunta", "Ouvir pergunta")}
          <p class="ajuda">Pode marcar mais de uma.</p>
          <div class="opcoes">
            ${Object.entries(BARREIRAS).map(([v, t]) => `
              <label class="opcao">
                <input type="checkbox" name="barreiras" value="${v}" ${rascunho.barreiras.includes(v) ? "checked" : ""}>
                <span class="opcao-texto">${esc(t)}</span>
              </label>`).join("")}
            <label class="opcao opcao-nenhuma">
              <input type="checkbox" name="barreiras" value="nenhuma" ${rascunho.barreiras.includes("nenhuma") ? "checked" : ""}>
              <span class="opcao-texto">Nenhuma dessas</span>
            </label>
          </div>
        </fieldset>`,
      ler: form => {
        rascunho.barreiras = [...form.querySelectorAll('input[name="barreiras"]:checked')].map(i => i.value);
      },
      validar: () => rascunho.barreiras.length > 0 || "Marque pelo menos uma opção, ou \"Nenhuma dessas\".",
      ultimo: true
    }
  ];

  // ---------- rascunho salvo ----------

  function salvarRascunho() {
    try { localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify({ passoAtual, rascunho, ultimaComunidade })); } catch (e) { /* sem espaço */ }
  }
  function apagarRascunho() { localStorage.removeItem(CHAVE_RASCUNHO); }
  function lerRascunho() {
    try { return JSON.parse(localStorage.getItem(CHAVE_RASCUNHO)); } catch (e) { return null; }
  }

  // ---------- controle ----------

  function atualizarProgresso(texto, fracao) {
    el("barra-progresso").style.width = Math.round(fracao * 100) + "%";
    el("passo-texto").textContent = texto;
  }

  function mostrarNavegacao(visivel) {
    el("navegacao-passo").hidden = !visivel;
  }

  function mostrarPasso() {
    Voz.parar();
    clearTimeout(timerAvanco);
    const passo = PASSOS[passoAtual];
    const card = el("passo");
    card.innerHTML = passo.render();
    card.classList.remove("entrando");
    void card.offsetWidth; // reinicia a animação
    card.classList.add("entrando");

    atualizarProgresso(`Tela ${passoAtual + 1} de ${PASSOS.length}`, passoAtual / PASSOS.length);
    mostrarNavegacao(true);
    el("btn-voltar").disabled = passoAtual === 0;
    el("btn-avancar").textContent = passo.ultimo ? "Concluir" : "Continuar";
    el("confirmar-saida").hidden = true;
    bloqueadoAte = Date.now() + BLOQUEIO_TOQUE_MS;

    const titulo = card.querySelector("legend:not(.sr-only), .pergunta");
    if (titulo) { titulo.setAttribute("tabindex", "-1"); titulo.focus({ preventScroll: true }); }
    window.scrollTo({ top: 0 });
  }

  function limparErros() {
    el("passo").querySelectorAll(".erro-passo").forEach(e => e.remove());
    el("passo").querySelectorAll("fieldset.com-erro").forEach(f => f.classList.remove("com-erro"));
  }

  function avancar() {
    clearTimeout(timerAvanco);
    const form = el("form-questionario");
    const passo = PASSOS[passoAtual];
    passo.ler(form);
    const ok = passo.validar();
    limparErros();
    if (ok !== true) {
      const grupo = el("passo").querySelector("fieldset[data-obrigatorio]") || el("passo");
      grupo.classList.add("com-erro");
      grupo.insertAdjacentHTML("beforeend", `<p class="erro-passo" role="alert">${esc(ok)}</p>`);
      grupo.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    if (passo.ultimo) return concluir();
    passoAtual++;
    salvarRascunho();
    mostrarPasso();
  }

  function voltar() {
    if (passoAtual === 0) return;
    PASSOS[passoAtual].ler(el("form-questionario"));
    passoAtual--;
    salvarRascunho();
    mostrarPasso();
  }

  // Avança sozinho só se a mudança veio de um toque/clique (não do teclado)
  function aoMudar(e) {
    const alvo = e.target;
    // "Nenhuma dessas" exclui as outras barreiras, e vice-versa
    if (alvo.name === "barreiras" && alvo.checked) {
      el("passo").querySelectorAll('input[name="barreiras"]').forEach(i => {
        if (alvo.value === "nenhuma" ? i.value !== "nenhuma" : i.value === "nenhuma") i.checked = false;
      });
    }
    if (alvo.type !== "radio") return;
    const grupos = el("passo").querySelectorAll("fieldset[data-obrigatorio]");
    const veioDeToque = Date.now() - ultimoToque < 800;
    if (grupos.length !== 1 || !veioDeToque) return;

    limparErros();
    const opcao = alvo.closest(".opcao");
    opcao.insertAdjacentHTML("beforeend", `<span class="marcado" aria-hidden="true">${ICONES.check}</span>`);
    clearTimeout(timerAvanco);
    timerAvanco = setTimeout(avancar, ESPERA_AVANCO_MS);
  }

  // Ignora toques logo depois que a tela trocou
  function aoClicar(e) {
    const ouvir = e.target.closest("[data-ouvir]");
    if (ouvir) return lerEmVozAlta(ouvir);
    if (e.target.closest(".opcao") && Date.now() < bloqueadoAte) e.preventDefault();
  }

  // pointerdown só acontece com dedo, caneta ou mouse (teclado não dispara)
  function aoTocar(e) {
    if (e.target.closest(".opcao") && Date.now() >= bloqueadoAte) ultimoToque = Date.now();
  }

  function lerEmVozAlta(botao) {
    let texto = "";
    const tipo = botao.dataset.ouvir;
    if (tipo === "pergunta") {
      const grupo = botao.closest("fieldset");
      const pergunta = grupo.querySelector("legend").textContent;
      const opcoes = [...grupo.querySelectorAll(".opcao-texto")].map(s => s.childNodes[0].textContent.trim());
      texto = pergunta + ". Opções: " + opcoes.join(". ") + ".";
    } else if (tipo === "termo") {
      texto = el("passo").querySelector(".termo").innerText + " Se concordar, marque: entendi e aceito participar.";
    } else if (tipo === "resultado") {
      texto = el("texto-resultado").innerText;
    }
    Voz.falar(texto, botao);
  }

  function concluir() {
    const escore = calcularEscore(rascunho.itens);
    const resposta = {
      id: gerarId(),
      origem: "campo",
      criadoEm: new Date().toISOString(),
      comunidade: rascunho.comunidade,
      modo: rascunho.modo,
      faixaEtaria: rascunho.faixaEtaria,
      genero: rascunho.genero,
      racaCor: rascunho.racaCor,
      escolaridade: rascunho.escolaridade,
      internet: rascunho.internet,
      aparelho: rascunho.aparelho,
      usaMeuSUS: rascunho.usaMeuSUS,
      intro1: rascunho.intro1,
      intro2: rascunho.intro2,
      itens: rascunho.itens.slice(),
      escore,
      nivel: classificarEscore(escore, rascunho.escolaridade),
      barreiras: rascunho.barreiras.filter(b => b !== "nenhuma")
    };
    Armazenamento.adicionar(resposta);
    ultimaComunidade = resposta.comunidade;
    apagarRascunho();
    mostrarResultado(resposta);
  }

  function respostasDeHoje() {
    const hoje = new Date().toDateString();
    return Armazenamento.listar().filter(r => r.origem === "campo" && new Date(r.criadoEm).toDateString() === hoje).length;
  }

  function mostrarResultado(r) {
    Voz.parar();
    const mensagens = {
      baixo: "Usar a saúde pela internet ainda é difícil para você, e isso é muito comum. Não é culpa sua: muitos serviços digitais foram feitos sem pensar em quem está começando agora. Você não precisa fazer isso sozinho(a).",
      moderado: "Você já se vira com a saúde pela internet, mas algumas partes ainda dão trabalho, principalmente saber em quem confiar.",
      alto: "Você se sente seguro(a) para buscar e usar informação de saúde na internet. Você pode ajudar vizinhos e familiares."
    };
    const hoje = respostasDeHoje();
    el("passo").innerHTML = `
      <h2 class="pergunta" tabindex="-1" id="titulo-resultado">Obrigado por participar!</h2>
      ${Voz.botaoHtml("resultado", "Ouvir")}
      <div id="texto-resultado">
        <p class="mensagem-resultado">${mensagens[r.nivel]}</p>
        <h3>Dicas</h3>
        <ul class="dicas">
          <li>Informação de saúde confiável: site do Ministério da Saúde (gov.br/saude) e o aplicativo Meu SUS Digital.</li>
          <li>Desconfie de mensagem que pede senha, código do gov.br ou pagamento para marcar consulta no SUS.</li>
          <li>Na dúvida, pergunte ao agente comunitário ou na Clínica da Família da sua área.</li>
        </ul>
        <p class="pontuacao">Pontuação no questionário: <strong>${r.escore} de 40</strong> (nível ${NIVEIS[r.nivel].nome.toLowerCase()}). É uma medida de pesquisa, não é diagnóstico.</p>
      </div>
      <p class="caixa-salvo" role="status">${ICONES.salvo}
        <span><strong>Resposta salva neste aparelho.</strong> Hoje: ${hoje} ${hoje === 1 ? "resposta" : "respostas"} de coleta.
        Lembre de exportar o CSV na aba Dados.</span>
      </p>
      <div class="grupo-botoes">
        <button type="button" class="botao primario" id="nova-resposta">Registrar outra pessoa</button>
        <button type="button" class="botao secundario" data-ir="mapa">Ver o mapa</button>
      </div>`;
    atualizarProgresso("Concluído", 1);
    mostrarNavegacao(false);
    el("titulo-resultado").focus();
    el("nova-resposta").addEventListener("click", reiniciar);
  }

  function mostrarRetomada(salvo) {
    el("passo").innerHTML = `
      <h2 class="pergunta" tabindex="-1" id="titulo-retomar">Tem uma resposta pela metade</h2>
      <p>O questionário foi interrompido na tela ${salvo.passoAtual + 1} de ${PASSOS.length}. Quer continuar de onde parou?</p>
      <div class="grupo-botoes">
        <button type="button" class="botao primario" id="retomar-sim">Continuar de onde parei</button>
        <button type="button" class="botao secundario" id="retomar-nao">Começar de novo</button>
      </div>`;
    atualizarProgresso(`Tela ${salvo.passoAtual + 1} de ${PASSOS.length}`, salvo.passoAtual / PASSOS.length);
    mostrarNavegacao(false);
    el("retomar-sim").addEventListener("click", () => {
      rascunho = { ...novoRascunho(), ...salvo.rascunho };
      ultimaComunidade = salvo.ultimaComunidade || null;
      passoAtual = Math.min(salvo.passoAtual, PASSOS.length - 1);
      mostrarPasso();
    });
    el("retomar-nao").addEventListener("click", reiniciar);
  }

  function reiniciar() {
    apagarRascunho();
    rascunho = novoRascunho();
    passoAtual = 0;
    mostrarPasso();
  }

  function pedirSaida() {
    el("confirmar-saida").hidden = false;
    el("sair-nao").focus();
  }

  function iniciar() {
    const form = el("form-questionario");
    form.addEventListener("submit", e => { e.preventDefault(); avancar(); });
    el("btn-voltar").addEventListener("click", voltar);
    el("btn-sair").addEventListener("click", pedirSaida);
    el("sair-nao").addEventListener("click", () => { el("confirmar-saida").hidden = true; });
    el("sair-sim").addEventListener("click", () => {
      el("confirmar-saida").hidden = true;
      reiniciar();
      document.dispatchEvent(new CustomEvent("ir-para", { detail: "inicio" }));
    });
    el("passo").addEventListener("click", aoClicar, true);
    el("passo").addEventListener("pointerdown", aoTocar);
    el("passo").addEventListener("change", aoMudar);

    const salvo = lerRascunho();
    if (salvo && salvo.passoAtual > 0) mostrarRetomada(salvo);
    else mostrarPasso();
  }

  // Ao sair da aba, para a voz
  function aoSair() { Voz.parar(); }

  return { iniciar, reiniciar, aoSair };
})();
