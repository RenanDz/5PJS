// Questionário em passos: uma pergunta por tela, botões grandes e opção de ouvir.

const Questionario = (() => {
  let passoAtual = 0;
  let rascunho = novoRascunho();
  let ultimaComunidade = null;
  let ultimoModo = null;

  function novoRascunho() {
    return { itens: new Array(8).fill(null), barreiras: [] };
  }

  // ---------- montagem de HTML ----------

  function esc(t) {
    return String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function grupoRadio(campo, legenda, opcoes, valorAtual, { colunas = false, ajuda = "" } = {}) {
    const itens = Object.entries(opcoes).map(([valor, texto]) => `
      <label class="opcao">
        <input type="radio" name="${campo}" value="${esc(valor)}" ${String(valorAtual) === String(valor) ? "checked" : ""}>
        <span>${esc(texto)}</span>
      </label>`).join("");
    return `
      <fieldset data-obrigatorio="${campo}">
        <legend>${esc(legenda)}</legend>
        <button type="button" class="btn-ouvir" data-ouvir>🔊 Ouvir pergunta</button>
        ${ajuda ? `<p class="ajuda">${esc(ajuda)}</p>` : ""}
        <div class="opcoes ${colunas ? "duas-colunas" : ""}">${itens}</div>
      </fieldset>`;
  }

  function grupoLikert(campo, legenda, rotulos, valorAtual, ajuda = "") {
    const itens = rotulos.map((texto, i) => `
      <label class="opcao">
        <input type="radio" name="${campo}" value="${i + 1}" ${Number(valorAtual) === i + 1 ? "checked" : ""}>
        <span class="valor-likert" aria-hidden="true">${i + 1}</span>
        <span>${esc(texto)}</span>
      </label>`).join("");
    return `
      <fieldset data-obrigatorio="${campo}">
        <legend>${esc(legenda)}</legend>
        <button type="button" class="btn-ouvir" data-ouvir>🔊 Ouvir pergunta</button>
        ${ajuda ? `<p class="ajuda">${esc(ajuda)}</p>` : ""}
        <div class="opcoes">${itens}</div>
      </fieldset>`;
  }

  // ---------- definição dos passos ----------

  const PASSOS = [
    {
      id: "termo",
      render: () => `
        <h2 class="pergunta">Antes de começar</h2>
        <div class="termo">
          <p>Esta pesquisa quer entender se os moradores da Maré conseguem encontrar e usar informação de saúde na internet.</p>
          <p><strong>Não vamos pedir</strong> seu nome, CPF, telefone ou endereço. Só a comunidade onde você mora.</p>
          <p>Você pode parar quando quiser, e não existe resposta certa ou errada.</p>
          <p>As respostas ficam guardadas neste aparelho e depois são juntadas, sem identificar ninguém, para fazer o mapa.</p>
          <p class="ajuda">Versão de demonstração (MVP acadêmico). Numa pesquisa real, este texto é substituído pelo Termo de
          Consentimento aprovado pelo Comitê de Ética.</p>
        </div>
        <label class="opcao" style="margin-top:1rem">
          <input type="checkbox" name="consentimento" ${rascunho.consentimento ? "checked" : ""}>
          <span>Entendi e aceito participar</span>
        </label>`,
      ler: form => { rascunho.consentimento = form.consentimento.checked; },
      validar: () => rascunho.consentimento || "Para continuar, marque que aceita participar."
    },
    {
      id: "comunidade",
      render: () => grupoRadio(
        "comunidade", "Em qual comunidade da Maré você mora?",
        Object.fromEntries(COMUNIDADES.map(c => [c.id, c.nome])),
        rascunho.comunidade ?? ultimaComunidade, { colunas: true }
      ),
      ler: form => { rascunho.comunidade = form.comunidade.value || null; },
      validar: () => !!rascunho.comunidade || "Escolha uma comunidade."
    },
    {
      id: "modo",
      render: () => grupoRadio("modo", "Como você está respondendo?", MODO_COLETA, rascunho.modo ?? ultimoModo),
      ler: form => { rascunho.modo = form.modo.value || null; },
      validar: () => !!rascunho.modo || "Escolha uma opção."
    },
    perguntaPerfil(["faixaEtaria", "genero"]),
    perguntaPerfil(["racaCor", "escolaridade"]),
    perguntaPerfil(["internet", "aparelho"]),
    perguntaPerfil(["usaMeuSUS"]),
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
        `Afirmação ${i + 1} de 8. O quanto você concorda?`
      ),
      ler: form => { rascunho.itens[i] = Number(form.item.value) || null; },
      validar: () => !!rascunho.itens[i] || "Escolha uma opção."
    })),
    {
      id: "barreiras",
      render: () => `
        <fieldset>
          <legend>O que mais atrapalha você a usar a saúde pelo celular?</legend>
          <button type="button" class="btn-ouvir" data-ouvir>🔊 Ouvir pergunta</button>
          <p class="ajuda">Pode marcar mais de uma, ou nenhuma.</p>
          <div class="opcoes">
            ${Object.entries(BARREIRAS).map(([v, t]) => `
              <label class="opcao">
                <input type="checkbox" name="barreiras" value="${v}" ${rascunho.barreiras.includes(v) ? "checked" : ""}>
                <span>${esc(t)}</span>
              </label>`).join("")}
          </div>
        </fieldset>`,
      ler: form => {
        rascunho.barreiras = [...form.querySelectorAll('input[name="barreiras"]:checked')].map(i => i.value);
      },
      validar: () => true,
      ultimo: true
    }
  ];

  function perguntaPerfil(campos) {
    return {
      id: campos.join("-"),
      render: () => campos.map(c => grupoRadio(c, PERFIL[c].texto, PERFIL[c].opcoes, rascunho[c])).join(""),
      ler: form => { campos.forEach(c => { rascunho[c] = form[c].value || null; }); },
      validar: () => campos.every(c => rascunho[c]) || "Responda todas as perguntas desta tela."
    };
  }

  // ---------- controle ----------

  const el = id => document.getElementById(id);

  function mostrarPasso() {
    const passo = PASSOS[passoAtual];
    el("passo").innerHTML = passo.render();
    el("barra-progresso").style.width = Math.round((passoAtual / PASSOS.length) * 100) + "%";
    el("passo-texto").textContent = `Tela ${passoAtual + 1} de ${PASSOS.length}`;
    el("btn-voltar").disabled = passoAtual === 0;
    el("btn-voltar").hidden = false;
    el("btn-avancar").textContent = passo.ultimo ? "Concluir" : "Continuar";
    el("btn-avancar").hidden = false;

    // avança sozinho ao escolher uma opção, se a tela tem uma pergunta só de rádio
    const grupos = el("passo").querySelectorAll("fieldset[data-obrigatorio]");
    if (grupos.length === 1 && grupos[0].querySelector('input[type="radio"]')) {
      grupos[0].addEventListener("change", () => setTimeout(avancar, 220), { once: true });
    }
    const primeiro = el("passo").querySelector("legend, .pergunta");
    if (primeiro) { primeiro.setAttribute("tabindex", "-1"); primeiro.focus({ preventScroll: true }); }
    window.scrollTo({ top: 0 });
  }

  function avancar() {
    const form = el("form-questionario");
    const passo = PASSOS[passoAtual];
    passo.ler(form);
    const ok = passo.validar();
    el("passo").querySelector(".erro-passo")?.remove();
    if (ok !== true) {
      el("passo").insertAdjacentHTML("beforeend", `<p class="erro-passo" role="alert">${esc(ok)}</p>`);
      return;
    }
    if (passo.ultimo) return concluir();
    passoAtual++;
    mostrarPasso();
  }

  function voltar() {
    if (passoAtual === 0) return;
    PASSOS[passoAtual].ler(el("form-questionario"));
    passoAtual--;
    mostrarPasso();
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
      nivel: classificarEscore(escore),
      barreiras: rascunho.barreiras.slice()
    };
    Armazenamento.adicionar(resposta);
    ultimaComunidade = resposta.comunidade;
    ultimoModo = resposta.modo;
    mostrarResultado(resposta);
  }

  function mostrarResultado(r) {
    const nivel = NIVEIS[r.nivel];
    const mensagens = {
      baixo: "Usar a saúde pela internet ainda é difícil para você, e isso é comum. Não é culpa sua: muitos serviços digitais foram feitos sem pensar em quem está começando agora.",
      moderado: "Você já se vira com a saúde pela internet, mas algumas partes ainda dão trabalho, principalmente saber em quem confiar.",
      alto: "Você se sente seguro(a) para buscar e usar informação de saúde na internet. Você pode ajudar vizinhos e familiares."
    };
    el("passo").innerHTML = `
      <h2 class="pergunta" tabindex="-1" id="titulo-resultado">Obrigado por participar!</h2>
      <div class="resultado-escore">
        <div class="circulo-escore nivel-${r.nivel}" aria-hidden="true">
          <div>${r.escore}<small>de 40</small></div>
        </div>
        <div>
          <p><strong>Seu resultado: ${r.escore} pontos, nível ${nivel.nome.toLowerCase()}.</strong></p>
          <p>${mensagens[r.nivel]}</p>
        </div>
      </div>
      <h3>Dicas</h3>
      <ul class="dicas">
        <li>Informação de saúde confiável: site do Ministério da Saúde (gov.br/saude) e o aplicativo Meu SUS Digital.</li>
        <li>Desconfie de mensagem que pede senha, código do gov.br ou pagamento para marcar consulta no SUS.</li>
        <li>Na dúvida, pergunte ao agente comunitário ou na Clínica da Família da sua área.</li>
      </ul>
      <p class="ajuda">Este resultado é só uma medida de pesquisa, não é diagnóstico.</p>
      <div class="grupo-botoes">
        <button type="button" class="botao primario" id="nova-resposta">Registrar outra pessoa</button>
        <button type="button" class="botao secundario" data-ir="mapa">Ver o mapa</button>
      </div>`;
    el("barra-progresso").style.width = "100%";
    el("passo-texto").textContent = "Concluído";
    el("btn-voltar").hidden = true;
    el("btn-avancar").hidden = true;
    el("titulo-resultado").focus();
    el("nova-resposta").addEventListener("click", reiniciar);
  }

  function reiniciar() {
    rascunho = novoRascunho();
    passoAtual = 0;
    mostrarPasso();
  }

  // ---------- leitura em voz alta ----------

  function ouvir(botao) {
    if (!("speechSynthesis" in window)) {
      botao.textContent = "Áudio indisponível";
      return;
    }
    const grupo = botao.closest("fieldset");
    const pergunta = grupo.querySelector("legend").textContent;
    const opcoes = [...grupo.querySelectorAll(".opcao span:last-child")].map(s => s.textContent.trim());
    const fala = new SpeechSynthesisUtterance(pergunta + ". Opções: " + opcoes.join(". ") + ".");
    fala.lang = "pt-BR";
    fala.rate = 0.9;
    speechSynthesis.cancel();
    speechSynthesis.speak(fala);
  }

  function iniciar() {
    const form = el("form-questionario");
    form.addEventListener("submit", e => { e.preventDefault(); avancar(); });
    el("btn-voltar").addEventListener("click", voltar);
    el("passo").addEventListener("click", e => {
      const b = e.target.closest("[data-ouvir]");
      if (b) ouvir(b);
    });
    mostrarPasso();
  }

  return { iniciar, reiniciar };
})();
