# InclusaHealth-Geo

Sistema de mapeamento participativo e diagnóstico do letramento digital em saúde nas periferias cariocas.
MVP com recorte no **Complexo da Maré** (Rio de Janeiro).

**Aplicação no ar:** https://renandz.github.io/5PJS/

Projeto da disciplina de Projeto de Sistemas (5º período de Análise e Desenvolvimento de Sistemas).
Autores: Renan Dias e Augusto Macedo.

## O que o sistema faz

- **Questionário** com a eHEALS-Br (8 itens, escore de 8 a 40), perfil socioeconômico, acesso à internet e barreiras.
  Uma pergunta por tela, botões grandes e leitura em voz alta, pensado para quem tem pouca familiaridade com o celular.
  Pode ser respondido sozinho ou com ajuda de um agente comunitário (coleta assistida).
- **Mapa** das 16 comunidades da Maré, com o escore médio, a porcentagem de letramento baixo ou o número de respostas.
- **Painel** com indicadores gerais, médias por escolaridade, idade e acesso à internet, barreiras mais citadas
  e o Índice de Moran global (autocorrelação espacial, com teste de permutação).
- **Funciona sem internet**: as respostas ficam no navegador e são exportadas/importadas em CSV para juntar a coleta
  de vários aparelhos. Nenhum dado vai para servidor.

## Como rodar

Não precisa instalar nada.

- **Online:** abra o link acima.
- **Do arquivo .zip:** descompacte e abra `index.html` no navegador. Tudo funciona, menos o mapa de fundo
  (que vem da internet) e o modo offline do service worker, que só funciona servido por `http(s)`.
- **Servidor local** (para testar o modo offline):
  ```
  python -m http.server 8000
  ```
  e acesse `http://localhost:8000`.

Para ver o mapa e o painel funcionando sem coletar, vá em **Dados > Carregar base sintética**.

## Dados sintéticos

A base de demonstração (345 respostas) é gerada por `js/sintetico.js` com semente fixa, então é sempre a mesma.
Ela simula efeitos plausíveis de idade, escolaridade, acesso à internet e um gradiente norte-sul entre as comunidades.
**Não é coleta real** e não deve ser lida como resultado sobre a Maré. O app mostra um aviso sempre que há dados
sintéticos carregados e o painel permite filtrar por origem.

## Instrumento

| | Fonte |
|---|---|
| Itens da eHEALS-Br | Barros et al. (2022), *Revista de Enfermagem Referência*, conforme Quadro 1 de Alves et al. (2026) |
| Perguntas introdutórias (não pontuadas) | Mialhe et al. (2022), *Revista Brasileira de Enfermagem* |
| Classificação (baixo ≤ 24, moderado 25 a 32, alto 33 a 40) | Mialhe et al. (2023), *Revista de Enfermagem UERJ* |

## Dados geográficos

| Camada | Fonte |
|---|---|
| Limite do bairro Maré | Instituto Pereira Passos (IPP), Data.Rio, Limite de Bairros |
| Favelas (polígonos com 500 moradores ou mais) | IPP, SABREN, Limites de Favelas 2022 |
| Centro das comunidades | Centróide do polígono SABREN; para os conjuntos habitacionais (Nova Maré, Bento Ribeiro Dantas, Conjunto Pinheiros, Salsa e Merengue, Vila do João e Conjunto Esperança), ponto do OpenStreetMap |
| Mapa de fundo | © colaboradores do OpenStreetMap |

Os dados ficam em `data/geo.js` (embutidos em JavaScript para o app abrir direto do arquivo, sem servidor).

## Estrutura

```
index.html              página única com as abas
css/style.css           estilos (mobile primeiro, WCAG 2.1 AA)
js/eheals.js            instrumento, perfil, barreiras e classificação
js/armazenamento.js     respostas no localStorage
js/questionario.js      questionário em passos e leitura em voz alta
js/estatistica.js       médias, proporções e Índice de Moran
js/sintetico.js         gerador da base sintética
js/csv.js               exportar e importar CSV
js/mapa.js              mapa (Leaflet)
js/painel.js            painel de indicadores
js/app.js               navegação e aba Dados
sw.js                   service worker (modo offline)
data/geo.js             limites do bairro, favelas e comunidades
vendor/leaflet/         Leaflet 1.9.4 (BSD-2-Clause)
```

## Privacidade

Não são coletados nome, documento, telefone nem localização do aparelho. O único dado territorial é a comunidade
escolhida. Em uma coleta real, o questionário só pode ser aplicado após aprovação em Comitê de Ética em Pesquisa
e com Termo de Consentimento Livre e Esclarecido.
