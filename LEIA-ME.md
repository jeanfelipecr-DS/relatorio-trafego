# Relatório de Tráfego (nome provisório)

Produto do Jean para gestor de tráfego: sobe o export da BM, escolhe campanhas e funil, salva o relatório do cliente em PDF ou em slides (.pptx editável).

- No ar: https://jeanfelipecr-ds.github.io/relatorio-trafego/ (GitHub Pages; push na `main` publica)
- Abrir no computador: duplo clique em `index.html` (`index.html#exemplo` já abre com dados fictícios).
- Testar o leitor e o tema: `node --test testes/*.test.js`
- `leitor.js` entende o arquivo; `app.js` é a tela e o relatório; `tema.js` cuida da marca (logo, cores e contraste); `slides.js` gera o .pptx; `exemplo.js` é um export fictício.

Decisões: o arquivo é lido no navegador e nunca enviado; um funil por objetivo, sem somar lead com compra;
alcance só aparece com uma campanha em uma única linha, porque não pode ser somado; coluna ausente é "não veio", nunca zero.
Evento próprio da conta (ex.: "Agendou") é resultado, com funil de conversão personalizada; nunca vira tráfego.
A função `modelo()` do `app.js` faz todas as contas e alimenta o PDF e os slides, para os dois nunca divergirem.
Marca: o padrão é a identidade do Jean. A agência troca em "Sua marca" (logo e duas cores), e isso vale na prévia, no PDF e nos slides.
Logo e cores da agência ficam no `localStorage` (`relatorio_marca`); nome e logo do cliente nunca são guardados.
O `tema.js` ajusta os tons para o texto continuar legível com qualquer cor, e põe placa atrás do logo só quando ele sumiria no fundo.
Verde e vermelho das metas não mudam com a marca, porque são status.
Os slides usam Century Gothic, que vem com o Office: a Plus Jakarta Sans não estaria na máquina do cliente.
Metas do funil (CTR 1%, conexão 50%, página 5%) são editáveis; em branco, a etiqueta some.
Tabela de anúncios mostra os 6 maiores e soma o resto em "Outros".
Export real de cliente não entra neste repositório.
