/* Atendente virtual VIPLOC — responde dúvidas na hora, faz a triagem
   e passa o cliente para o WhatsApp da equipe com um resumo pronto.
   Não usa servidor nem IA externa: tudo roda no navegador do cliente.
   O cliente pode tocar nas opções ou digitar o número (1, 2, 3...). */
(function () {
  "use strict";
  // Não aparece na área administrativa.
  // Pasta do site (ex.: "/" ou "/viploc/"), a partir do endereço deste script.
  var BASE = ((document.currentScript && document.currentScript.src) || "/chat/").replace(/^https?:\/\/[^/]+/, "").replace(/chat\/viploc-chat\.js.*$/, "");
  if (location.pathname.indexOf(BASE + "admin") === 0 || location.hash.indexOf("#/admin") === 0) return;

  /* ---------- dados do site (vêm do próprio site) ---------- */
  function dados() {
    var d = window.__VIPLOC || {};
    return { cfg: d.cfg || {}, motos: d.motos || [], planos: d.planos || [], cadastrar: d.cadastrar };
  }
  function brl(v) {
    return v == null || !isFinite(v) ? "a consultar" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }
  function nomeMoto(m) { return (m.marca ? m.marca + " " : "") + m.modelo; }
  function disponiveis() {
    return dados().motos.filter(function (m) { return m.unidades && m.unidades.disponiveis > 0; });
  }
  function horarioDefinido(cfg) {
    return (cfg.horarios || []).filter(function (h) { return h && h.charAt(0) !== "["; });
  }
  function caucao(p) {
    var c = (p.condicoes || []).filter(function (x) { return /cau[cç][aã]o/i.test(x); })[0];
    return c ? c.replace(/^cau[cç][aã]o de /i, "") : "a consultar";
  }

  // texto em minúsculas, sem acento e sem pontuação, com espaço nas pontas
  function norm(t) {
    return " " + (t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim() + " ";
  }
  // lista de palavras -> busca por palavra inteira; "*" no fim = qualquer final (quebr* = quebrar, quebrou)
  function kw(arr) {
    var partes = arr.map(function (w) { return w.split("*").join("[a-z0-9]*"); });
    return new RegExp(" (?:" + partes.join("|") + ")(?= )");
  }
  function tem(t, lista) { return kw(lista).test(t); }

  var NUM = ["0️⃣", "1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣"];
  function numero(i) { return NUM[i] || i + "."; }

  /* ---------- estado da conversa ---------- */
  var estado = {
    aberto: false,
    iniciado: false,
    nome: null,       // se o cliente disser o nome, a gente guarda
    cpf: null,        // sempre pedido antes de passar para o WhatsApp
    telefone: null,   // WhatsApp com DDD, para a equipe ligar
    duvidas: [],      // perguntas que o cliente fez (vão no resumo)
    triagem: null,    // {passo, interesse, cnh, quando, erros}
    opcoes: [],       // opções da vez (para responder com número)
    semEntender: 0,   // respostas seguidas sem entender
    dicas: 0,         // quantas vezes mostramos a dica "digite o número"
  };

  /* ---------- montagem da interface ---------- */
  var raiz, painel, lista, form, campo, botao, digitando;

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  function montar() {
    raiz = el("div", "vlc");

    botao = el("button", "vlc-abrir");
    botao.type = "button";
    botao.setAttribute("aria-label", "Abrir o atendente virtual da VIPLOC");
    botao.setAttribute("aria-expanded", "false");
    botao.innerHTML =
      '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M12 3C6.5 3 2 6.9 2 11.7c0 2.4 1.1 4.6 3 6.2L4.3 21l3.6-1.8c1.2.4 2.6.6 4.1.6 5.5 0 10-3.9 10-8.7S17.5 3 12 3Zm-4 9.6a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6Zm4 0a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6Zm4 0a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6Z"/></svg>';
    var bolha = el("span", "vlc-bolha", "Dúvidas? Fale comigo");
    bolha.setAttribute("aria-hidden", "true");
    botao.appendChild(bolha);
    botao.addEventListener("click", alternar);

    painel = el("section", "vlc-painel");
    painel.setAttribute("role", "dialog");
    painel.setAttribute("aria-label", "Atendente virtual VIPLOC");
    painel.hidden = true;

    var topo = el("header", "vlc-topo");
    var avatar = el("span", "vlc-avatar");
    var img = el("img");
    img.src = BASE + "img/emblema.webp";
    img.alt = "";
    avatar.appendChild(img);
    var titulos = el("div", "vlc-titulos");
    titulos.appendChild(el("strong", null, "Atendente virtual VIPLOC"));
    titulos.appendChild(el("span", "vlc-online", "Online agora · responde na hora"));
    var fechar = el("button", "vlc-fechar");
    fechar.type = "button";
    fechar.setAttribute("aria-label", "Fechar o atendente virtual");
    fechar.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M6 6l12 12M18 6 6 18"/></svg>';
    fechar.addEventListener("click", alternar);
    topo.appendChild(avatar);
    topo.appendChild(titulos);
    topo.appendChild(fechar);

    lista = el("div", "vlc-lista");
    lista.setAttribute("role", "log");
    lista.setAttribute("aria-live", "polite");

    form = el("form", "vlc-form");
    campo = el("input", "vlc-campo");
    campo.type = "text";
    campo.placeholder = "Digite o número ou sua dúvida...";
    campo.setAttribute("aria-label", "Sua mensagem");
    campo.maxLength = 300;
    campo.autocomplete = "off";
    var enviar = el("button", "vlc-enviar");
    enviar.type = "submit";
    enviar.setAttribute("aria-label", "Enviar mensagem");
    enviar.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z"/></svg>';
    form.appendChild(campo);
    form.appendChild(enviar);
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var t = campo.value.trim();
      if (!t) return;
      campo.value = "";
      receber(t);
    });

    var rodape = el("p", "vlc-rodape", "Atendente automático. Para fechar negócio, você fala com a equipe VIPLOC.");

    painel.appendChild(topo);
    painel.appendChild(lista);
    painel.appendChild(form);
    painel.appendChild(rodape);

    raiz.appendChild(painel);
    raiz.appendChild(botao);
    document.body.appendChild(raiz);

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && estado.aberto) alternar();
    });

    setTimeout(function () { if (!estado.iniciado) raiz.classList.add("vlc-convite"); }, 2500);
    setTimeout(function () { raiz.classList.remove("vlc-convite"); }, 11000);
  }

  function alternar() {
    estado.aberto = !estado.aberto;
    painel.hidden = !estado.aberto;
    raiz.classList.toggle("vlc-aberto", estado.aberto);
    raiz.classList.remove("vlc-convite");
    botao.setAttribute("aria-expanded", String(estado.aberto));
    if (estado.aberto) {
      if (!estado.iniciado) { estado.iniciado = true; boasVindas(); }
      setTimeout(function () { campo.focus({ preventScroll: true }); }, 60);
    } else {
      botao.focus({ preventScroll: true });
    }
  }

  /* ---------- mensagens ---------- */
  function msgCliente(texto) {
    var b = el("div", "vlc-msg vlc-cliente");
    b.appendChild(el("p", null, texto));
    lista.appendChild(b);
    lista.scrollTop = lista.scrollHeight;
  }

  // linhas: strings ou arrays (viram lista); extras: [{tipo:'link'|'acao', texto, href|fn}]
  function msgBot(linhas, extras) {
    var b = el("div", "vlc-msg vlc-bot");
    (Array.isArray(linhas) ? linhas : [linhas]).forEach(function (l) {
      if (Array.isArray(l)) {
        var ul = el("ul");
        l.forEach(function (i) { ul.appendChild(el("li", null, i)); });
        b.appendChild(ul);
      } else {
        b.appendChild(el("p", null, l));
      }
    });
    (extras || []).forEach(function (x) {
      var a;
      if (x.tipo === "link") {
        // Só links http(s): um endereço "javascript:" salvo no painel não vira código.
        if (!/^https?:\/\//i.test(String(x.href || ""))) return;
        a = el("a", "vlc-cta", x.texto);
        a.href = x.href;
        a.target = "_blank";
        a.rel = "noopener";
      } else {
        a = el("button", "vlc-cta vlc-cta-site", x.texto);
        a.type = "button";
        a.addEventListener("click", x.fn);
      }
      b.appendChild(a);
    });
    lista.appendChild(b);
    lista.scrollTop = Math.min(lista.scrollHeight, b.offsetTop - 12);
    return b;
  }

  // pequeno "digitando..." antes de cada resposta
  var fila = Promise.resolve();
  function responder(fn) {
    fila = fila.then(function () {
      return new Promise(function (ok) {
        if (!digitando) {
          digitando = el("div", "vlc-msg vlc-bot vlc-digitando");
          digitando.setAttribute("aria-label", "Digitando");
          digitando.innerHTML = "<span></span><span></span><span></span>";
        }
        lista.appendChild(digitando);
        lista.scrollTop = lista.scrollHeight;
        setTimeout(function () {
          if (digitando.parentNode) digitando.parentNode.removeChild(digitando);
          try { fn(); } finally { ok(); }
        }, 550);
      });
    });
  }

  // opções numeradas dentro da última mensagem; tocar ou digitar o número
  function desativarOpcoes() {
    Array.prototype.forEach.call(lista.querySelectorAll(".vlc-opcao:not([disabled])"), function (b) {
      b.disabled = true;
    });
  }

  function opcoes(lista_) {
    desativarOpcoes();
    estado.opcoes = lista_ || [];
    if (!estado.opcoes.length) return;
    var ultima = lista.lastElementChild;
    var alvo = ultima && ultima.classList.contains("vlc-bot") && !ultima.classList.contains("vlc-digitando") ? ultima : msgBot([]);
    var grupo = el("div", "vlc-numeros");
    grupo.setAttribute("role", "group");
    grupo.setAttribute("aria-label", "Opções");
    estado.opcoes.forEach(function (o, i) {
      var b = el("button", "vlc-opcao");
      b.type = "button";
      b.appendChild(el("span", "vlc-num", numero(i + 1)));
      b.appendChild(el("span", "vlc-opcao-txt", o.texto));
      b.addEventListener("click", function () { escolher(i, true); });
      grupo.appendChild(b);
    });
    alvo.insertBefore(grupo, alvo.querySelector(".vlc-cta"));
    if (estado.dicas < 2) {
      estado.dicas++;
      alvo.insertBefore(el("p", "vlc-dica", "Digite o número ou toque na opção. 0 volta ao menu."), alvo.querySelector(".vlc-cta"));
    }
    lista.scrollTop = Math.min(lista.scrollHeight, alvo.offsetTop - 12);
  }

  function escolher(i, mostrarTexto) {
    var o = estado.opcoes[i];
    if (!o) return;
    desativarOpcoes();
    estado.opcoes = [];
    if (mostrarTexto) msgCliente((i + 1) + " - " + o.texto);
    o.fn();
  }

  function voltarMenu(texto) {
    responder(function () { msgBot(texto || "Certo! Sobre o que você quer saber?"); menu(); });
  }

  function pedirAtendente() { iniciarTriagem(); }

  var MENU = [
    { texto: "O que a VIPLOC oferece", fn: function () { responder(respOferecemos); } },
    { texto: "Motos disponíveis", fn: function () { responder(respMotos); } },
    { texto: "Planos e valores", fn: function () { responder(respPlanos); } },
    { texto: "Consulta SPC/Serasa?", fn: function () { responder(respSpc); } },
    { texto: "Caução e pagamento", fn: function () { responder(respCaucao); } },
    { texto: "Opção de compra e venda", fn: function () { responder(respCompra); } },
    { texto: "Vender minha moto", fn: function () { responder(respCompramos); } },
    { texto: "Motos à venda na OLX", fn: function () { responder(respOlx); } },
    { texto: "Endereço e horário", fn: function () { responder(respEndereco); } },
    { texto: "Falar com atendente", fn: function () { responder(pedirAtendente); } },
  ];
  function menu() { opcoes(MENU); }
  var OPC_MENU = { texto: "Voltar ao menu", fn: function () { voltarMenu(); } };
  var OPC_ATENDENTE = { texto: "Falar com atendente", fn: function () { responder(pedirAtendente); } };
  var OPC_ALUGAR = { texto: "Quero alugar", fn: function () { responder(pedirAtendente); } };
  var OPC_PLANOS = { texto: "Planos e valores", fn: function () { responder(respPlanos); } };
  var OPC_MOTOS = { texto: "Motos disponíveis", fn: function () { responder(respMotos); } };
  var OPC_OLX = { texto: "Motos à venda na OLX", fn: function () { responder(respOlx); } };
  var OPC_COMPRAR = { texto: "Quero comprar financiado", fn: function () { responder(function () { iniciarTriagem("Comprar moto financiada"); }); } };

  /* ---------- respostas ---------- */
  function boasVindas() {
    responder(function () {
      msgBot([
        "Olá! 👋 Sou o atendente virtual da VIPLOC Motos.",
        "Posso te contar tudo sobre locação de motos, planos, venda financiada, compra da sua moto e nossos anúncios na OLX. Quando quiser, te passo para a nossa equipe no WhatsApp.",
        "Como posso te ajudar?",
      ]);
      menu();
    });
  }

  function respMotos(intro) {
    var disp = disponiveis();
    if (!disp.length) {
      msgBot(["No momento todas as motos estão alugadas. 😕", "Posso te passar para a equipe, que te avisa assim que liberar uma."]);
      opcoes([OPC_ATENDENTE, OPC_MENU]);
      return;
    }
    msgBot(
      [typeof intro === "string" ? intro : "Estas são as motos disponíveis agora:",
        disp.map(function (m) {
          var u = m.unidades.disponiveis;
          return nomeMoto(m) + " — " + u + (u === 1 ? " disponível" : " disponíveis") + ", a partir de " + brl(m.precoSemanal) + "/semana";
        }),
        "Todas com opção de compra."],
      [
        { tipo: "acao", texto: "Ver fotos e vídeos da frota", fn: function () { irPara("frota-galeria"); } },
        { tipo: "acao", texto: "Ver calendário de disponibilidade", fn: function () { irPara("disponibilidade"); } },
      ]
    );
    opcoes([
      { texto: "Quero alugar", fn: function () { responder(function () { iniciarTriagem("Alugar moto 0 km"); }); } },
      OPC_PLANOS,
      OPC_MENU,
    ]);
  }

  // cliente perguntou por cor, modelo ou cilindrada que não temos
  function respModeloEspecifico(pedido) {
    var nomes = disponiveis().map(nomeMoto);
    msgBot([
      "No momento não temos " + pedido + " disponível. 😕",
      nomes.length ? "Hoje temos: " + nomes.join(" e ") + "." : "No momento todas as motos estão alugadas.",
      "Chegam motos novas e semi-novas com frequência, e a equipe pode te avisar quando chegar o que você procura.",
    ]);
    opcoes([
      { texto: "Quero ser avisado", fn: function () { responder(function () { iniciarTriagem("Aguardando " + pedido); }); } },
      OPC_MOTOS,
      OPC_MENU,
    ]);
  }

  function respPlanos(intro) {
    var d = dados();
    var linhas = [];
    if (typeof intro === "string") linhas.push(intro);
    linhas.push("Nossos planos são de locação semanal, com opção de compra:");
    linhas.push(d.planos.map(function (p) {
      return p.nome + ": a partir de " + brl(p.precoSemanal) + "/semana · caução " + caucao(p);
    }));
    linhas.push("Não consultamos SPC nem Serasa e parcelamos em até 12x no cartão de crédito.");
    msgBot(linhas, [{ tipo: "acao", texto: "Ver os planos no site", fn: function () { irPara("planos"); } }]);
    opcoes([OPC_ALUGAR, { texto: "Caução e pagamento", fn: function () { responder(respCaucao); } }, OPC_MENU]);
  }

  function respSpc() {
    msgBot([
      "Não! ✅ A VIPLOC não consulta SPC nem Serasa.",
      "Aprovamos negativados. A análise é feita direto com a nossa equipe, sem burocracia.",
    ]);
    opcoes([OPC_ALUGAR, OPC_PLANOS, OPC_MENU]);
  }

  function respCaucao() {
    msgBot([
      "A caução depende do plano:",
      dados().planos.map(function (p) { return p.nome + ": " + caucao(p); }),
      "A locação é paga por semana, e parcelamos em até 12x no cartão de crédito.",
      "As condições finais são confirmadas no atendimento.",
    ]);
    opcoes([OPC_ATENDENTE, OPC_PLANOS, OPC_MENU]);
  }

  function respPagamento() {
    msgBot([
      "Parcelamos em até 12x no cartão de crédito. 💳",
      "As outras formas de pagamento você confirma direto com a nossa equipe.",
    ]);
    opcoes([OPC_ATENDENTE, { texto: "Caução e pagamento", fn: function () { responder(respCaucao); } }, OPC_MENU]);
  }

  function respPagamentoDesconhecido() {
    msgBot([
      "Essa forma de pagamento eu não consigo te confirmar. 🤔",
      "O que posso garantir: parcelamos em até 12x no cartão de crédito. As outras formas você confirma com a equipe.",
    ]);
    opcoes([OPC_ATENDENTE, OPC_MENU]);
  }

  function respCompra() {
    msgBot([
      "Sim! Nossos planos de locação têm opção de compra da moto. 🏍️",
      "E se você quer comprar direto, a VIPLOC também faz venda financiada de motos.",
      "Valores e parcelas são passados pela equipe.",
    ]);
    opcoes([
      { texto: "Quero comprar financiado", fn: function () { responder(function () { iniciarTriagem("Comprar moto financiada"); }); } },
      OPC_ALUGAR,
      OPC_MENU,
    ]);
  }

  function respCompramos() {
    msgBot([
      "Sim! A VIPLOC compra sua moto. 🏍️",
      ["Agende uma visita para avaliação", "Traga a moto e o documento para avaliar na loja", "Negócio fechado, o pagamento é no PIX 💸"],
    ], [{ tipo: "acao", texto: "Ver no site", fn: function () { irPara("compramos"); } }]);
    opcoes([
      { texto: "Agendar visita para avaliação", fn: function () { responder(function () { iniciarTriagem(INTERESSE_VENDER); }); } },
      { texto: "Endereço e horário", fn: function () { responder(respEndereco); } },
      OPC_MENU,
    ]);
  }

  function respEndereco() {
    var d = dados();
    var h = horarioDefinido(d.cfg);
    var linhas = ["Estamos na " + (d.cfg.endereco || "nossa loja") + ", " + (d.cfg.cidade || "Fortaleza, CE") + "."];
    if (h.length) linhas.push(["Horário: " + h.join(" · ")]);
    else linhas.push("O horário de atendimento você confirma com a equipe pelo WhatsApp.");
    var ex = [{ tipo: "acao", texto: "Ver vídeo de como chegar", fn: function () { irPara("como-chegar"); } }];
    if (d.cfg.endereco) {
      ex.push({ tipo: "link", texto: "Abrir no Google Maps", href: "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(d.cfg.endereco + ", " + (d.cfg.cidade || "")) });
    }
    msgBot(linhas, ex);
    opcoes([OPC_ATENDENTE, OPC_MOTOS, OPC_MENU]);
  }

  function respDocumentos() {
    msgBot([
      "Para alugar, você precisa ter CNH na categoria A.",
      "A lista completa de documentos é passada pela equipe no atendimento, que é rapidinho. 😉",
    ]);
    opcoes([OPC_ATENDENTE, { texto: "Opção de compra e venda", fn: function () { responder(respCompra); } }, OPC_MENU]);
  }

  function respComoFunciona() {
    msgBot([
      "É simples, em 4 passos:",
      ["Escolha sua moto", "Escolha o plano semanal", "Preencha seus dados", "Continue pelo WhatsApp com a equipe VIPLOC"],
    ], [{ tipo: "acao", texto: "Abrir formulário de locação", fn: abrirFormulario }]);
    opcoes([OPC_ALUGAR, OPC_PLANOS, OPC_MENU]);
  }

  function respTrabalho() {
    respMotos("Nossas motos são ideais pra quem trabalha com entregas e aplicativos: econômicas, com pagamento semanal e opção de compra. 🛵 Disponíveis agora:");
  }

  function respContrato() {
    msgBot([
      "Essas condições (manutenção, seguro, viagens, multas e devolução) estão no contrato de locação.",
      "A nossa equipe explica tudo certinho antes de você assinar. 📄",
    ]);
    opcoes([OPC_ATENDENTE, OPC_MENU]);
  }

  function respDesconto() {
    var min = Math.min.apply(null, dados().planos.map(function (p) { return p.precoSemanal == null ? Infinity : p.precoSemanal; }));
    msgBot([
      "Condições especiais são vistas direto com a nossa equipe. 😉",
      isFinite(min) ? "Os valores partem de " + brl(min) + " por semana." : "Os valores são passados pela equipe.",
    ]);
    opcoes([OPC_ATENDENTE, OPC_PLANOS, OPC_MENU]);
  }

  function respConfianca() {
    var d = dados();
    var ex = [{ tipo: "acao", texto: "Ver clientes satisfeitos", fn: function () { irPara("clientes"); } }];
    if (d.cfg.instagram && /^https:\/\//.test(d.cfg.instagram)) ex.push({ tipo: "link", texto: "Abrir Instagram", href: d.cfg.instagram });
    msgBot([
      "Pode ficar tranquilo! A VIPLOC é uma loja física em Fortaleza, na " + (d.cfg.endereco || "nossa loja") + ".",
      "Você pode visitar a loja, ver os clientes que já alugaram com a gente aqui no site e nos acompanhar no Instagram" + (d.cfg.instagramUsuario ? " " + d.cfg.instagramUsuario : "") + ".",
      "E tudo é feito com contrato. 📄",
    ], ex);
    opcoes([{ texto: "Endereço e horário", fn: function () { responder(respEndereco); } }, OPC_ATENDENTE, OPC_MENU]);
  }

  function respRobo() {
    msgBot([
      "Sou o atendente virtual da VIPLOC, um assistente automático. 🤖",
      "Respondo as dúvidas mais comuns na hora e, quando você quiser, te passo para uma pessoa da nossa equipe.",
    ]);
    opcoes([OPC_ATENDENTE, OPC_MENU]);
  }

  function respSoMotos() {
    msgBot(["A VIPLOC trabalha só com motos. 🏍️", "Quer ver as motos disponíveis ou os planos?"]);
    opcoes([OPC_MOTOS, OPC_PLANOS, OPC_MENU]);
  }

  // Tudo o que a loja oferece, e o que não oferece.
  function respOferecemos() {
    var d = dados();
    var min = Math.min.apply(null, d.planos.map(function (p) { return p.precoSemanal == null ? Infinity : p.precoSemanal; }));
    msgBot([
      "Na VIPLOC você encontra: 🏍️",
      [
        "Locação semanal de motos, com opção de compra" + (isFinite(min) ? " (a partir de " + brl(min) + "/semana)" : ""),
        "Sem consulta ao SPC/Serasa",
        "Parcelamento em até 12x no cartão de crédito",
        "Venda de motos com financiamento facilitado",
        "Compramos sua moto: avaliação na loja e pagamento no PIX",
        "Anúncios de motos à venda na OLX",
        "Loja física em Fortaleza e atendimento pelo WhatsApp",
      ],
      "O que não fazemos:",
      [
        "Não alugamos carros, bicicletas ou outros veículos, só motos",
        "Não temos plano por dia, por mês ou por ano: a locação é semanal",
        "Não alugamos sem CNH categoria A",
      ],
    ]);
    opcoes([OPC_MOTOS, OPC_PLANOS, OPC_OLX, OPC_ATENDENTE, OPC_MENU]);
  }

  function respOlx() {
    var d = dados();
    var ex = [];
    if (d.cfg.olx && /^https:\/\//.test(d.cfg.olx)) ex.push({ tipo: "link", texto: "Ver anúncios na OLX", href: d.cfg.olx });
    ex.push({ tipo: "acao", texto: "Ver no site", fn: function () { irPara("olx"); } });
    msgBot([
      "Sim! A VIPLOC também anuncia motos à venda na OLX. 🛒",
      d.cfg.olx ? "Lá você vê as motos com fotos, preço e descrição. Gostou de alguma? A equipe te atende no WhatsApp ou na loja." : "Os anúncios na OLX entram no ar em breve. Enquanto isso, a equipe te passa as motos à venda pelo WhatsApp.",
      "Aceitamos sua moto na troca e facilitamos o pagamento.",
    ], ex);
    opcoes([OPC_COMPRAR, OPC_ATENDENTE, OPC_MENU]);
  }

  function respFotos() {
    msgBot("Temos fotos e vídeos reais das motos da nossa loja aqui no site. 📸", [
      { tipo: "acao", texto: "Ver fotos e vídeos da frota", fn: function () { irPara("frota-galeria"); } },
    ]);
    opcoes([OPC_MOTOS, OPC_ALUGAR, OPC_MENU]);
  }

  function respDisponibilidade() {
    msgBot([
      "No site tem o calendário de disponibilidade das motos. 📅",
      "No formulário de locação você escolhe a moto e as datas, e continua com a equipe pelo WhatsApp.",
    ], [
      { tipo: "acao", texto: "Ver calendário", fn: function () { irPara("disponibilidade"); } },
      { tipo: "acao", texto: "Abrir formulário de locação", fn: abrirFormulario },
    ]);
    opcoes([OPC_MOTOS, OPC_ATENDENTE, OPC_MENU]);
  }

  function respSemCnh() {
    msgBot([
      "Para alugar, é obrigatório ter CNH na categoria A. Sem ela, não conseguimos fazer a locação. 🚫",
      "Se você está tirando a CNH, a equipe pode te orientar. E a compra da moto com financiamento é outra opção.",
    ]);
    opcoes([OPC_COMPRAR, OPC_ATENDENTE, OPC_MENU]);
  }

  function naoEntendi() {
    estado.semEntender++;
    if (estado.semEntender >= 2) {
      msgBot(["Ainda não consegui entender. 😅", "Digite só o número de uma das opções abaixo:"]);
    } else {
      msgBot(["Hmm, essa eu não sei responder com certeza. 🤔", "Posso te passar para um atendente da VIPLOC, ou você escolhe um assunto:"]);
    }
    opcoes([OPC_ATENDENTE].concat(MENU.slice(0, MENU.length - 1)));
  }

  /* ---------- entender o que o cliente digitou ---------- */
  var CORES = ["azul", "branca", "branco", "cinza", "verde", "amarela", "amarelo", "prata", "rosa", "laranja", "roxa", "roxo", "marrom", "dourada", "preta", "preto", "vermelha", "vermelho"];
  var MODELOS = ["cg 125", "cg125", "cg 150", "cg150", "cg 160", "cg160", "cg", "fan", "titan", "pop", "biz", "factor", "fazer", "xre", "lander", "nmax", "pcx", "cb 300", "cb300", "cb", "twister", "hornet", "xj6", "ninja", "mt 03", "mt03", "crosser", "elite", "lead", "scooter", "eletrica", "bros", "start", "yamaha", "suzuki", "kawasaki", "bmw", "harley"];

  function intencao(texto) {
    var t = norm(texto);
    var palavras = t.trim().split(" ").filter(Boolean);
    var frota = norm(disponiveis().map(nomeMoto).join(" ").replace(/vermelha/gi, "vermelha vermelho").replace(/preta/gi, "preta preto"));
    var curto = palavras.length <= 3;

    if (!palavras.length) return naoEntendi;

    // conversa social
    if (/^ (k{2,}|(ha){2,}h?|(he){2,}|(hu){2,}|(rs)+|kk+a*|(ja){2,}|aff|lol|haha) $/.test(t))
      return function () { msgBot("😄 Em que posso te ajudar?"); menu(); };
    if (tem(t, ["lixo", "burro", "burra", "idiota", "merda", "porra", "bosta", "inutil", "pessimo", "horrivel", "vtnc", "fdp", "otario", "ridiculo", "palhacada"]))
      return function () { msgBot(["Sinto muito se não consegui ajudar como você esperava. 🙏", "Posso te passar agora para uma pessoa da nossa equipe."]); opcoes([OPC_ATENDENTE, OPC_MENU]); };
    if (tem(t, ["te amo", "lindo", "linda", "gato", "gata", "casa comigo", "namora*"]))
      return function () { msgBot("😄 Obrigado pelo carinho! Posso te ajudar com alguma dúvida sobre as motos?"); menu(); };
    if (tem(t, ["obrigad*", "valeu", "vlw", "brigad*", "agradec*"]))
      return function () { msgBot("Por nada! Se precisar de mais alguma coisa, é só chamar. 🏍️"); opcoes([OPC_MENU, OPC_ATENDENTE]); };
    if (tem(t, ["tchau", "ate mais", "ate logo", "falou", "flw", "bye", "adeus"]))
      return function () { msgBot("Até mais! 👋 Quando precisar, é só abrir o chat de novo."); opcoes([OPC_MENU]); };
    if (curto && /^ (ok|okay|blz|beleza|certo|entendi|ta|ta bom|show|top|legal|massa|sim|s|claro|pode ser|uhum|aham|ss|isso) $/.test(t))
      return function () { msgBot("Certo! 👍 Posso te ajudar com mais alguma coisa?"); menu(); };
    if (curto && /^ (nao|n|nada|nao obrigado|nao precisa|so isso|nn) $/.test(t))
      return function () { msgBot("Tudo bem! Se precisar, é só chamar. 😉"); opcoes([OPC_MENU, OPC_ATENDENTE]); };

    // cliente disse o nome
    var mNome = texto.match(/(?:meu nome (?:é|e)|me chamo|aqui (?:é|e) (?:o|a)|sou (?:o|a))\s+([A-Za-zÀ-ÿ' -]{2,60})/i);
    if (mNome) {
      var n = limparNome(mNome[1].split(/\s+e\s+|,|\.|!|\?/)[0]);
      if (n) {
        return function () { estado.nome = n; msgBot("Prazer, " + primeiroNome(n) + "! 😊 Em que posso te ajudar?"); menu(); };
      }
    }

    // sobre o atendente e confiança
    if (tem(t, ["robo", "bot", "maquina", "inteligencia artificial", "ia", "pessoa de verdade", "humano de verdade", "e gente", "voce e real", "vc e real", "chatbot", "automatico"]))
      return respRobo;
    if (tem(t, ["golpe*", "confiavel", "confiar", "fake", "falso", "falsa", "enganacao", "e real", "existe mesmo", "e verdade", "reclame aqui", "picareta", "seguro confiar", "e serio", "e confiavel"]))
      return respConfianca;

    // OLX e outros sites de anúncio
    if (tem(t, ["olx", "anuncio*", "classificado*", "marketplace", "mercado livre", "webmotors", "facebook marketplace"]))
      return respOlx;
    // tudo o que a loja oferece
    if (tem(t, ["o que voces fazem", "oque voces fazem", "o que vcs fazem", "o que voces oferecem", "o que vcs oferecem", "oferecem", "servico*", "trabalham com", "o que tem ai", "o que voces tem", "o que vcs tem", "o que e a viploc", "quem sao voces", "sobre a loja", "sobre voces"]))
      return respOferecemos;
    // sem CNH (não oferecemos)
    if (tem(t, ["sem cnh", "sem habilitacao", "sem carteira", "nao tenho cnh", "nao tenho habilitacao", "nao tenho carteira", "menor de idade", "nao sou habilitado", "nao sou habilitada"]))
      return respSemCnh;
    // fotos, vídeos e calendário
    if (tem(t, ["foto*", "video*", "imagem", "imagens", "ver a moto", "ver as motos"]))
      return respFotos;
    if (tem(t, ["calendario", "agenda*", "datas", "data de", "qual dia", "que dia", "disponibilidade"]))
      return respDisponibilidade;

    // atendente humano
    if (tem(t, ["atendente", "humano", "falar com", "whats*", "zap", "zapzap", "ligar", "telefone", "contato", "vendedor", "gerente", "atendimento"]))
      return pedirAtendente;

    // fora do ramo
    if (tem(t, ["carro*", "caminhao", "onibus", "van", "bicicleta*", "bike*", "patinete*", "ferrari", "lancha", "aviao", "helicoptero", "caminhonete", "pizza*", "comida", "lanche*", "hamburguer*", "celular*", "apartamento*", "emprego", "vaga de", "emprestimo", "empresta*", "consorcio", "casa propria", "imovel", "jet ski", "quadriciclo", "trator"]))
      return respSoMotos;

    // SPC / Serasa
    if (tem(t, ["spc", "serasa", "negativ*", "nome sujo", "sujo", "score", "restric*", "restrito", "consultam", "consulta o nome", "consultar meu nome", "credito ruim", "nome limpo", "scpc", "protesto"]))
      return respSpc;

    // regras do contrato
    if (tem(t, ["quebr*", "manutenc*", "conserto", "oficina", "seguro", "roub*", "furt*", "acident*", "batida", "bater", "multa*", "viaj*", "outro estado", "outra cidade", "interior", "km rodado", "quilometr*", "devolv*", "devoluc*", "contrato", "clausula*", "regra*", "revisao", "pneu*", "oleo", "gasolina", "combustivel", "rastreador", "bloqueio", "apreend*", "guincho"]))
      return respContrato;

    // desconto
    if (tem(t, ["desconto*", "promoc*", "promo", "mais barato", "abaixa*", "negocia*", "cupom", "baratinho", "faz por menos", "da pra fazer"]))
      return respDesconto;

    // forma de pagamento
    if (tem(t, ["bitcoin", "cripto*", "cheque", "fiado", "permuta", "troca por", "vale refeicao", "vale alimentacao", "picpay", "ticket"]))
      return respPagamentoDesconhecido;
    if (tem(t, ["boleto", "pix", "dinheiro", "debito", "credito", "cartao", "cartoes", "parcel*", "12x", "forma de pag*", "formas de pag*", "como pago", "como pagar", "pagar como", "a vista"]))
      return tem(t, ["caucao", "causao", "calcao", "calsao", "deposito", "garantia"]) ? respCaucao : respPagamento;

    // caução
    if (tem(t, ["caucao", "causao", "calcao", "calsao", "caucoes", "deposito", "garantia", "entrada"]))
      return respCaucao;

    // cliente quer vender a moto dele
    if (tem(t, ["vender minha", "vender a minha", "vendo minha", "vendo a minha", "quero vender", "queria vender", "compram moto*", "compra moto usada", "compram minha", "compra minha", "comprar minha", "compram usada*", "avaliac*", "avaliar", "avalia minha", "avaliam", "troco minha", "trocar minha", "minha moto"]) &&
      !tem(t, ["quebr*", "roub*", "multa*"]))
      return respCompramos;

    // compra e venda
    if (tem(t, ["comprar", "compro", "compra", "financ*", "quitar", "ficar com a moto", "ser dono", "dono da moto", "virar minha", "parcelas da moto"]) ||
      (tem(t, ["vend*"]) && (tem(t, ["moto", "motos", "cg", "bros", "honda", "start"]) || curto)))
      return respCompra;

    // endereço e horário
    if (tem(t, ["endereco", "onde fica", "onde voces", "onde e", "onde vcs", "localiza*", "chegar", "mapa", "loja", "horario*", "abre", "abrem", "fecha", "fecham", "funciona hoje", "funcionam", "sabado", "domingo", "feriado", "bairro", "rua", "ponto de referencia"]))
      return respEndereco;

    // documentos e CNH
    if (tem(t, ["document*", "cnh", "habilitac*", "carteira", "requisito*", "preciso ter", "rg", "cpf", "comprovante*", "idade", "maior de", "menor de", "anos pra", "anos para", "sem habilitacao", "sem cnh"]))
      return respDocumentos;

    // cor, cilindrada ou modelo
    var cor = CORES.filter(function (c) { return t.indexOf(" " + c + " ") !== -1; })[0];
    if (cor) {
      if (frota.indexOf(" " + cor + " ") !== -1) return function () { respMotos("Temos sim na cor " + cor + "! Veja:"); };
      return function () { respModeloEspecifico("moto na cor " + cor); };
    }
    var cil = t.match(/ (\d{2,4}) ?(?:cc|cilindr[a-z]*|cilindrada[s]?) /) || t.match(/ (?:cg|titan|fan|start|moto|motos|de) (\d{3,4}) /);
    if (cil) {
      if (frota.indexOf(" " + cil[1] + " ") !== -1) return function () { respMotos("Temos sim moto de " + cil[1] + " cilindradas! Veja:"); };
      return function () { respModeloEspecifico("moto de " + cil[1] + " cilindradas"); };
    }
    var mod = MODELOS.filter(function (m) { return t.indexOf(" " + m + " ") !== -1; })[0];
    if (mod) {
      if (frota.indexOf(" " + mod + " ") !== -1) return function () { respMotos("Temos sim! Veja as disponíveis:"); };
      var rot = mod.toUpperCase().replace(/^(CG|CB|MT)(\d)/, "$1 $2");
      return function () { respModeloEspecifico((/^(yamaha|suzuki|kawasaki|bmw|harley)$/.test(mod) ? "moto da " : "a ") + rot); };
    }

    // trabalho com app
    if (tem(t, ["ifood", "uber", "99", "99pop", "rappi", "loggi", "lalamove", "entrega*", "motoboy", "delivery", "aplicativo*", "app", "apps", "trabalhar", "trabalho", "corrida*", "mototaxi"]))
      return respTrabalho;

    // preço
    if (tem(t, ["grat*", "de graca", "free", "sem pagar", "0800"]))
      return function () { respPlanos("Não é de graça 😄, mas os valores cabem no bolso:"); };
    if (tem(t, ["mes", "mensal", "mensais", "mensalidade", "diaria", "diarias", "por dia", "ao dia", "anual", "por ano"]) && tem(t, ["quanto", "valor*", "preco*", "custa*", "plano*", "aluguel", "locacao", "pagar", "pago", "tem"]))
      return function () { respPlanos("Nossos planos são cobrados por semana (não temos plano diário, mensal ou anual)."); };
    if (tem(t, ["plano*", "preco*", "valor*", "quanto", "custa*", "semanal", "semana", "barato", "seminova*", "semi nova*", "semi novas", "0 km", "0km", "zero", "nova", "novas", "tabela", "caro"]))
      return respPlanos;

    // como funciona / alugar
    if (tem(t, ["como funciona", "como alugo", "como faco", "passo a passo", "processo", "alugar", "alugo", "aluga", "alugam", "locar", "locacao", "aluguel", "reserv*", "quero uma moto", "preciso de uma moto", "preciso de moto", "quero moto"]))
      return respComoFunciona;

    // disponibilidade geral
    if (tem(t, ["disponi*", "estoque", "quais motos", "que motos", "quais modelos", "modelos", "frota", "tem moto", "tem motos"]) || (palavras.length <= 2 && tem(t, ["moto", "motos"])))
      return respMotos;

    // saudação
    if (palavras.length <= 4 && tem(t, ["oi", "oii*", "ola", "bom dia", "boa tarde", "boa noite", "eai", "e ai", "opa", "salve", "hey", "hello", "alo", "oie"]))
      return function () { msgBot("Olá" + (estado.nome ? ", " + primeiroNome(estado.nome) : "") + "! Tudo bem? 😊 Em que posso te ajudar?"); menu(); };

    return naoEntendi;
  }

  function receber(texto) {
    msgCliente(texto);
    var t = norm(texto).trim();

    // "0" ou "menu" volta ao menu (e cancela a triagem)
    if (/^(0|00|menu|voltar|volta|inicio|cancelar|cancela|sair|recomecar)$/.test(t)) {
      estado.triagem = null;
      campoNormal();
      desativarOpcoes();
      estado.opcoes = [];
      voltarMenu("Voltamos ao menu principal. Escolha uma opção:");
      return;
    }

    // número de uma opção
    var mNum = t.match(/^(?:opcao |numero |n |a |o )?(\d{1,2})$/);
    if (mNum && !(estado.triagem && /^(nome|cpf|telefone|modelo)$/.test(estado.triagem.passo || ""))) {
      var i = parseInt(mNum[1], 10) - 1;
      if (estado.opcoes.length && i >= 0 && i < estado.opcoes.length) {
        escolher(i, false);
        return;
      }
      var ops = estado.opcoes.length ? estado.opcoes : MENU;
      responder(function () {
        msgBot("A opção " + mNum[1] + " não existe. 😅 Digite um número de 1 a " + ops.length + ", ou 0 para voltar ao menu.");
        opcoes(ops);
      });
      return;
    }

    // durante a triagem, o texto é resposta da etapa atual
    if (estado.triagem && estado.triagem.passo) {
      responder(function () { passoTriagem(texto); });
      return;
    }

    var fn = intencao(texto);
    if (fn !== naoEntendi) {
      estado.semEntender = 0;
      if (norm(texto).trim().split(" ").length > 2) estado.duvidas.push(texto);
    }
    responder(fn);
  }

  /* ---------- triagem (pré-atendimento) ---------- */
  var INTERESSE_VENDER = "Vender minha moto (avaliação)";
  var INTERESSES = ["Alugar moto 0 km", "Alugar moto semi-nova", "Comprar moto financiada", INTERESSE_VENDER, "Outra dúvida"];

  // CPF: só aceita se os dígitos verificadores baterem
  function cpfValido(bruto) {
    var c = (bruto || "").replace(/\D/g, "");
    if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return null;
    for (var k = 9; k < 11; k++) {
      var soma = 0;
      for (var i = 0; i < k; i++) soma += parseInt(c.charAt(i), 10) * (k + 1 - i);
      var dv = (soma * 10) % 11 % 10;
      if (dv !== parseInt(c.charAt(k), 10)) return null;
    }
    return c.slice(0, 3) + "." + c.slice(3, 6) + "." + c.slice(6, 9) + "-" + c.slice(9);
  }

  function pedirCpf() {
    estado.triagem.passo = "cpf";
    msgBot([
      (estado.nome ? primeiroNome(estado.nome) + ", agora" : "Agora") + " me informe o seu CPF, por favor. 🪪",
      "Ele fica guardado com segurança no cadastro da VIPLOC, só para o seu atendimento.",
    ]);
    opcoes([]);
    campo.placeholder = "000.000.000-00";
    campo.inputMode = "numeric";
    setTimeout(function () { campo.focus({ preventScroll: true }); }, 50);
  }

  // WhatsApp: 10 ou 11 dígitos com DDD (aceita +55 na frente)
  function telefoneValido(bruto) {
    var t = (bruto || "").replace(/\D/g, "");
    if ((t.length === 12 || t.length === 13) && t.slice(0, 2) === "55") t = t.slice(2);
    if (!/^[1-9][1-9]\d{8,9}$/.test(t)) return null;
    if (t.length === 11 && t.charAt(2) !== "9") return null;
    return t;
  }

  function pedirTelefone() {
    estado.triagem.passo = "telefone";
    msgBot("Qual é o seu WhatsApp com DDD? 📱 (ex.: 85 99999-9999)");
    opcoes([]);
    campo.placeholder = "(85) 99999-9999";
    campo.inputMode = "tel";
    setTimeout(function () { campo.focus({ preventScroll: true }); }, 50);
  }

  function pedirTexto(passo, pergunta, placeholder) {
    estado.triagem.passo = passo;
    msgBot(pergunta);
    opcoes([]);
    campo.placeholder = placeholder;
    campo.inputMode = "text";
    setTimeout(function () { campo.focus({ preventScroll: true }); }, 50);
  }

  function campoNormal() {
    campo.placeholder = "Digite o número ou sua dúvida...";
    campo.inputMode = "text";
  }
  var NAO_NOMES = kw(["sim", "nao", "ok", "oi", "ola", "quero", "alugar", "moto", "motos", "plano", "valor", "preco", "quanto", "teste", "testando", "nome", "sei la", "ninguem", "bom dia", "boa tarde", "boa noite", "obrigad*", "spc", "serasa", "cnh", "whats*", "atendente", "humano", "robo", "bot", "lixo", "voce", "vc", "seu", "sua", "qual", "como", "onde", "porque", "nada", "fulano", "ciclano", "beltrano", "anonimo", "x"]);

  function limparNome(bruto) {
    var n = (bruto || "").replace(/[^A-Za-zÀ-ÿ' -]/g, " ").replace(/\s+/g, " ").trim();
    var semAc = norm(n).trim().replace(/ /g, "");
    if (semAc.length < 2 || n.length > 40 || n.split(" ").length > 5) return null;
    if (NAO_NOMES.test(norm(n))) return null;
    if (/(.)\1\1/.test(semAc)) return null;                         // "aaaa", "kkkk"
    if (!/[aeiouy]/.test(semAc)) return null;                       // "sdfg"
    if (/^(.{1,3})\1+$/.test(semAc)) return null;                   // "asdasd", "hahaha"
    if (/[bcdfghjklmnpqrstvwxz]{4,}/.test(semAc)) return null;      // "asdfghjkl"
    return n.split(" ").map(function (p) { return p ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : p; }).join(" ");
  }

  function iniciarTriagem(interesse) {
    estado.triagem = { passo: null, interesse: typeof interesse === "string" ? interesse : null, erros: 0 };
    if (estado.nome) {
      msgBot("Ótimo, " + primeiroNome(estado.nome) + "! Vou te passar para a nossa equipe. Antes, umas perguntinhas rápidas pra agilizar. ⚡");
      seguirTriagem();
      return;
    }
    estado.triagem.passo = "nome";
    msgBot([
      "Ótimo! Vou te passar para a nossa equipe. Antes, umas perguntinhas rápidas pra agilizar seu atendimento. ⚡",
      "Qual é o seu nome completo?",
      "(Digite 0 a qualquer momento para voltar ao menu.)",
    ]);
    opcoes([]);
    campo.placeholder = "Digite seu nome...";
    setTimeout(function () { campo.focus({ preventScroll: true }); }, 50);
  }

  function seguirTriagem() {
    var tr = estado.triagem;
    if (!tr) return;
    if (!estado.nome) { tr.passo = "nome"; msgBot("Qual é o seu nome completo?"); opcoes([]); campo.placeholder = "Digite seu nome..."; return; }
    if (!estado.cpf) return pedirCpf();
    if (!estado.telefone) return pedirTelefone();
    campoNormal();
    if (!tr.interesse) return perguntar("interesse", (estado.nome ? primeiroNome(estado.nome) + ", o" : "O") + " que você procura?", INTERESSES);
    if (tr.interesse === INTERESSE_VENDER) {
      if (!tr.modelo) return pedirTexto("modelo", "Qual é o modelo e o ano da sua moto? (ex.: CG 160 Fan 2021)", "Modelo e ano da moto...");
      campoNormal();
      if (!tr.quando) return perguntar("quando", "Quando você pode trazer a moto para avaliação?", ["Hoje", "Nesta semana", "Na próxima semana"]);
      return finalizarTriagem();
    }
    if (!tr.cnh) return perguntar("cnh", "Você tem CNH categoria A?", ["Sim, tenho", "Ainda não", "Estou tirando"]);
    if (!tr.quando) return perguntar("quando", "E pra quando você precisa?", ["O quanto antes", "Nesta semana", "Só pesquisando"]);
    return finalizarTriagem();
  }

  function perguntar(passo, pergunta, alternativas) {
    var tr = estado.triagem;
    tr.passo = passo;
    msgBot(pergunta);
    opcoes(alternativas.map(function (o) {
      return { texto: o, fn: function () { tr[passo] = o; tr.passo = null; responder(seguirTriagem); } };
    }));
  }

  // resposta digitada durante a triagem
  function passoTriagem(resposta) {
    var tr = estado.triagem;
    var t = norm(resposta);
    if (tr.passo === "nome") {
      var nome = limparNome(resposta.replace(/^(meu nome (é|e)|me chamo|sou (o|a))\s+/i, ""));
      if (!nome) {
        tr.erros++;
        msgBot(tr.erros >= 2
          ? "Preciso do seu nome para a equipe te atender. 🙏 Digite seu nome (ex.: Maria Silva), ou 0 para voltar ao menu."
          : "Não entendi seu nome. 😅 Pode digitar seu nome? (ex.: Maria Silva)");
        return;
      }
      estado.nome = nome;
      tr.passo = null;
      tr.erros = 0;
      msgBot("Prazer, " + primeiroNome(nome) + "! 😊");
      seguirTriagem();
      return;
    }
    if (tr.passo === "cpf") {
      var cpf = cpfValido(resposta);
      if (cpf) {
        estado.cpf = cpf;
        tr.passo = null;
        tr.erros = 0;
        msgBot("CPF anotado. ✅");
        seguirTriagem();
        return;
      }
      if ((resposta.match(/\d/g) || []).length >= 6) {
        tr.erros++;
        msgBot(tr.erros >= 2
          ? "Esse CPF ainda não está certo. Confira os 11 números (ex.: 123.456.789-09), ou digite 0 para voltar ao menu."
          : "Esse CPF não parece válido. 🤔 Confira e digite os 11 números de novo.");
        return;
      }
    }
    if (tr.passo === "telefone") {
      var tel = telefoneValido(resposta);
      if (tel) {
        estado.telefone = tel;
        tr.passo = null;
        tr.erros = 0;
        msgBot("WhatsApp anotado. ✅");
        seguirTriagem();
        return;
      }
      if ((resposta.match(/\d/g) || []).length >= 6) {
        tr.erros++;
        msgBot(tr.erros >= 2
          ? "Esse número ainda não está certo. Digite o DDD + número (ex.: 85 99999-9999), ou 0 para voltar ao menu."
          : "Esse número não parece válido. 🤔 Confira o DDD e digite de novo.");
        return;
      }
    }
    if (tr.passo === "modelo") {
      var mod = resposta.replace(/\s+/g, " ").trim();
      var pareceMoto = /\d{2,4}|\b(cg|fan|titan|bros|biz|pop|factor|fazer|xre|lander|nmax|pcx|cb|twister|start|honda|yamaha|suzuki|crosser|lead|elite)\b/i.test(mod);
      if (pareceMoto || (mod.length >= 2 && /[a-z]/i.test(mod) && intencao(mod) === naoEntendi && limparNome(mod))) {
        tr.modelo = mod.slice(0, 80);
        tr.passo = null;
        seguirTriagem();
        return;
      }
    }

    var escolha = null;
    if (tr.passo === "cnh") {
      if (tem(t, ["tirando", "processo", "autoescola", "auto escola", "vou tirar", "tirar", "fazendo"])) escolha = "Estou tirando";
      else if (tem(t, ["nao", "ainda nao", "n tenho", "nunca", "nenhuma", "so b", "categoria b", "so carro"])) escolha = "Ainda não";
      else if (tem(t, ["sim", "tenho", "possuo", "ja tenho", "claro", "s", "ab", "categoria a", "a"])) escolha = "Sim, tenho";
    } else if (tr.passo === "quando") {
      var venda = tr.interesse === INTERESSE_VENDER;
      if (venda && tem(t, ["proxima", "que vem"])) escolha = "Na próxima semana";
      else if (tem(t, ["hoje", "agora", "urgente", "ja", "antes", "amanha", "logo", "rapido", "imediato"])) escolha = venda ? "Hoje" : "O quanto antes";
      else if (tem(t, ["semana", "dias", "segunda", "terca", "quarta", "quinta", "sexta", "sabado", "domingo"])) escolha = "Nesta semana";
      else if (tem(t, ["pesquis*", "olhando", "vendo", "depois", "mes que vem", "nao sei", "futuro", "talvez"])) escolha = "Só pesquisando";
    } else if (tr.passo === "interesse") {
      if (tem(t, ["vend*", "avalia*"])) escolha = INTERESSE_VENDER;
      else if (tem(t, ["financ*", "comprar", "compra", "compro"])) escolha = INTERESSES[2];
      else if (tem(t, ["semi*", "seminova", "usada", "bros"])) escolha = INTERESSES[1];
      else if (tem(t, ["0 km", "0km", "zero", "nova", "alugar", "aluguel", "locar", "start", "cg"])) escolha = INTERESSES[0];
      else if (tem(t, ["duvida", "outra", "outro"])) escolha = INTERESSES[4];
    }

    if (!escolha) {
      // se for uma pergunta que sabemos responder, responde e depois retoma
      var fn = intencao(resposta);
      if (fn !== pedirAtendente && /^resp/.test(fn.name || "")) {
        estado.duvidas.push(resposta);
        var passo = tr.passo;
        tr.passo = null;
        fn();
        responder(function () {
          if (!estado.triagem) return;
          msgBot("Voltando ao seu atendimento: 👇");
          tr.passo = passo;
          seguirTriagem();
        });
        return;
      }
      if (tr.passo === "cpf") { msgBot("Não entendi. 😅 Digite os 11 números do seu CPF, ou 0 para voltar ao menu."); return; }
      if (tr.passo === "telefone") { msgBot("Não entendi. 😅 Digite seu WhatsApp com DDD (ex.: 85 99999-9999), ou 0 para voltar ao menu."); return; }
      if (tr.passo === "modelo") { msgBot("Não entendi. 😅 Digite o modelo e o ano da moto (ex.: CG 160 Fan 2021), ou 0 para voltar ao menu."); return; }
      msgBot("Não entendi. 😅 Responda com o número de uma das opções, ou 0 para voltar ao menu.");
      var reabrir = tr.passo;
      tr.passo = null;
      tr[reabrir] = null;
      seguirTriagem();
      return;
    }
    tr[tr.passo] = escolha;
    tr.passo = null;
    seguirTriagem();
  }

  function finalizarTriagem() {
    var tr = estado.triagem;
    var d = dados();
    var linhas = [
      "Olá! Vim pelo site da VIPLOC e fiz o pré-atendimento com o atendente virtual.",
      "",
      "Nome: " + (estado.nome || "não informado"),
      "CPF: " + (estado.cpf || "não informado"),
      "WhatsApp: " + (estado.telefone ? "(" + estado.telefone.slice(0, 2) + ") " + estado.telefone.slice(2, -4) + "-" + estado.telefone.slice(-4) : "não informado"),
      "Interesse: " + (tr.interesse || "-"),
    ];
    if (tr.interesse === INTERESSE_VENDER) {
      linhas[0] = "Olá! Vim pelo site da VIPLOC e quero agendar uma visita para avaliação da minha moto.";
      linhas.push("Moto: " + (tr.modelo || "-"), "Quando posso levar: " + (tr.quando || "-"));
    } else {
      linhas.push("Tem CNH A: " + (tr.cnh || "-"), "Quando precisa: " + (tr.quando || "-"));
    }
    if (estado.duvidas.length) {
      linhas.push("", "Dúvidas que eu perguntei:");
      estado.duvidas.slice(-5).forEach(function (q) { linhas.push("- " + q.slice(0, 140)); });
    }
    // pré-cadastro no painel da VIPLOC (a equipe recebe um alerta para finalizar)
    try {
      if (d.cadastrar && estado.nome && estado.cpf && estado.telefone) {
        d.cadastrar({ nome: estado.nome, cpf: estado.cpf, telefone: estado.telefone, interesse: tr.interesse || "", resumo: linhas.slice(2).join("\n") });
      }
    } catch (e) { /* o atendimento pelo WhatsApp segue normalmente */ }
    var link = "https://wa.me/" + (d.cfg.whatsapp || "") + "?text=" + encodeURIComponent(linhas.join("\n"));
    var aviso = tr.interesse === INTERESSE_VENDER
      ? "Tudo certo! Seu pedido de avaliação está pronto. Fechando negócio, o pagamento é no PIX. 💸"
      : tr.cnh === "Ainda não"
      ? "Sem problema! A equipe te explica as opções, inclusive a venda financiada."
      : "Tudo certo! Sua solicitação está pronta.";
    estado.triagem = null;
    msgBot([
      aviso,
      "Toque no botão abaixo para continuar no WhatsApp com um atendente da VIPLOC. A mensagem já vai com o seu resumo, é só enviar. ✅",
    ], [{ tipo: "link", texto: "Continuar no WhatsApp", href: link }]);
    opcoes([{ texto: "Tirar outra dúvida", fn: function () { voltarMenu(); } }]);
  }

  function primeiroNome(n) {
    var p = (n || "").split(" ")[0];
    return p.charAt(0).toUpperCase() + p.slice(1);
  }

  /* ---------- ações no site ---------- */
  function irPara(id) {
    var alvo = document.getElementById(id);
    if (!alvo) return;
    if (window.matchMedia("(max-width: 639px)").matches && estado.aberto) alternar();
    var y = alvo.getBoundingClientRect().top + window.scrollY - 90;
    window.scrollTo({ top: y, behavior: "smooth" });
  }

  function abrirFormulario() {
    var a = window.__VIPLOC_acoes;
    if (a && typeof a.alugar === "function") {
      if (estado.aberto) alternar();
      a.alugar({});
    } else {
      irPara("motos");
    }
  }

  /* ---------- início ---------- */
  function iniciar() { if (!raiz) montar(); }
  if (window.__VIPLOC) iniciar();
  else {
    window.addEventListener("viploc:pronto", iniciar, { once: true });
    setTimeout(iniciar, 1500);
  }

  // usado só nos testes automáticos
  window.__VIPLOC_chat_teste = { intencao: intencao, limparNome: limparNome, cpfValido: cpfValido, telefoneValido: telefoneValido };
})();
