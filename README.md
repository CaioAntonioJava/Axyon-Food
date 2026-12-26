# Axyon Food

Sistema de pedidos para restaurantes. A branch `main` contém a aplicação web responsiva e a API em Java. O [protótipo em Node.js e SQLite](https://github.com/CaioAntonioJava/Axyon-Food/tree/prototype) permanece na branch `prototype`.

## Executar a demonstração

Instale Docker com Compose e Node.js 24. Na raiz do repositório, execute o primeiro comando apenas se ainda não houver um arquivo `.env`.

```sh
node scripts/setup.mjs
docker compose up -d --build
docker compose ps
```

O script cria credenciais aleatórias sem sobrescrever arquivos existentes. O primeiro build baixa as imagens, compila o Java 21, executa os testes e gera o frontend Next.js. O Spring Boot aplica as migrações Flyway no MySQL 8.4. Aguarde a inicialização da API antes de entrar.

- [Painel](http://127.0.0.1:3000/) para balcão, cozinha, entregas e histórico.
- [Swagger UI](http://127.0.0.1:8080/swagger-ui/index.html) e [contrato OpenAPI](http://127.0.0.1:8080/v3/api-docs).

| Estabelecimento | Login | Cardápio |
| --- | --- | --- |
| Sabor da Casa | `loja@axyon.test` | [/sabor-da-casa](http://127.0.0.1:3000/sabor-da-casa) |
| Café Central | `cafe@axyon.test` | [/cafe-central](http://127.0.0.1:3000/cafe-central) |

As duas contas de demonstração usam o valor de `DEMO_PASSWORD` do arquivo local `.env` na criação do banco. Guarde esse arquivo fora do Git. Mudar as variáveis depois da primeira inicialização não redefine as senhas já gravadas no volume.

1. Abra um cardápio e escolha os itens, a modalidade e o horário. Use dados fictícios.
2. Confirme o pedido e mantenha o link privado de acompanhamento aberto.
3. Em outra aba, entre no painel da mesma loja e avance o pedido até a retirada ou entrega.
4. Em **Configurações**, ajuste o limite de pedidos por intervalo ou pause a loja. Os pedidos do balcão e do cliente usam as mesmas vagas.

Use `docker compose logs -f backend` para acompanhar a inicialização e `docker compose down` para encerrar os serviços mantendo o volume do MySQL. O SQLite anterior fica fora da nova aplicação.

## Configurar uma nova loja

Na tela de entrada, clique em **Cadastrar restaurante**. O cadastro cria um titular e uma loja com cardápio vazio. Use um e-mail exclusivo e uma senha de pelo menos 12 caracteres, limitada a 72 bytes. O link deve ter entre 3 e 70 caracteres, com letras minúsculas, números e hífens. A loja pode mudar de nome sem alterar o link.

1. Em **Cardápio**, cadastre o primeiro produto. Digite uma categoria nova ou escolha uma existente. Um item disponível aparece no cardápio público na próxima atualização.
2. Use **Compartilhar** para copiar o link ou abrir o QR Code. Desmarcar a disponibilidade ao editar um item permite retirá-lo da venda temporariamente. A exclusão é definitiva e preserva os itens dos pedidos já registrados.
3. Em **Configurações**, ajuste o nome, a taxa de entrega em reais, o limite por intervalo ou a pausa da loja.
4. Em **Equipe**, crie acessos individuais e escolha o perfil. Alterações de perfil, senha ou status encerram as sessões anteriores na próxima requisição. A suspensão é reversível.

| Perfil | Acesso |
| --- | --- |
| Titular | Gerencia dados da loja, equipe e produtos, além de toda a operação |
| Balcão | Opera pedidos, cancelamentos, cozinha, entregas e histórico |
| Cozinha | Vê preparo e prontos, itens, horários e observações. Pode marcar pedidos em preparo como prontos |

O cadastro é aberto na demonstração. Cada e-mail pertence a apenas uma loja. As contas existentes antes da migração V2 recebem o perfil de titular. Após atualizar a aplicação, entre novamente. O arquivo `.env.example` lista somente as variáveis necessárias. O script de configuração gera os valores para o `.env` local.

## Personalizar o cardápio

Em **Configurações**, escolha a cor, envie o logo e escreva uma apresentação da loja. Em **Cardápio**, abra um produto para definir os itens abaixo.

- **Foto** — envie uma imagem JPG, PNG ou WebP de até 8 MB. O navegador reduz a imagem e a converte em JPEG com fundo branco. A API reprocessa e armazena a imagem no MySQL. Use somente material destinado ao cardápio público.
- **Tamanhos** — configure até oito opções. Pelo menos uma delas deve ter acréscimo zero. Para vender dois tamanhos do mesmo produto, selecione cada versão separadamente no carrinho.
- **Adicionais** — defina até doze opções e o limite de escolhas por unidade. Os valores são somados ao preço do tamanho.
- **Combo** — inclua ao menos duas unidades de produtos individuais da mesma loja. A composição é fixa, usa as versões base dos componentes e tem preço próprio. Um componente pausado tira o combo da venda temporariamente. Remova o componente dos combos antes de excluí-lo.

O servidor recalcula o preço das opções. O pedido guarda cada variação em uma linha com os nomes, a composição e o preço unitário vigentes na venda.

## Organização

O backend em `backend/` é um monólito modular Spring Boot com Spring Data JPA e Hibernate. Os módulos compartilham uma aplicação e um banco de dados.

| Pacote | Responsabilidade |
| --- | --- |
| `identity` | Contas, BCrypt, login, cookie HTTP-only com JWT e autorização do painel |
| `restaurants` | Identificação, capacidade, pausa e frete de cada estabelecimento |
| `catalog` | Produtos e preços de cada estabelecimento |
| `orders` | Reservas, cálculo do total, etapas de preparo, expedição, histórico e acompanhamento |

A API em `/api/v1` usa o identificador do restaurante do JWT para as operações administrativas. O cardápio público resolve o estabelecimento pelo slug. Cada acompanhamento usa um token aleatório. Requisições de escrita exigem o cabeçalho `X-Axyon: 1` e os formulários usam JSON.

Os valores monetários são inteiros em centavos. Os instantes são milissegundos Unix exibidos no fuso de São Paulo. A criação de pedidos bloqueia a linha do restaurante dentro de uma transação, verifica as vagas e consulta os preços daquele cardápio. Cada item guarda uma cópia do nome e do preço. O cancelamento libera a vaga.

O frontend em `frontend/` usa Next.js, React e TypeScript. A aplicação encaminha `/api` para o backend. Para desenvolver com recarga automática, mantenha somente MySQL e backend ativos no Compose e execute `npm ci` e `npm run dev` dentro de `frontend/`.

## Verificação

- `docker compose build backend` executa o Maven com `verify` em Java 21. Os testes de integração usam H2 em modo MySQL.
- `docker compose build frontend` gera a versão de produção do Next.js.
- Com os serviços locais ativos, use os comandos abaixo na raiz. O teste visual requer Google Chrome. Os testes de ponta a ponta deixam pedidos fictícios no histórico. O teste de concorrência altera temporariamente a capacidade do Café Central e a restaura no fim.

```sh
npm ci --prefix frontend
npm run check --prefix frontend
npm run smoke --prefix frontend
node frontend/tests/mysql.mjs
```

Para testar cadastros com dados temporários, use o Compose com suporte a `!override` e as imagens já construídas acima. A instância de teste guarda o MySQL em memória e usa portas separadas. Execute na raiz e aguarde a API iniciar antes dos testes.

```powershell
docker compose -p axyon-food-tests -f docker-compose.yml -f compose.test.yml up -d --no-build --wait
$env:ISOLATED_TESTS = "1"
npm run smoke --prefix frontend
node frontend/tests/mysql.mjs
node frontend/tests/management.mjs
node frontend/tests/custom-menu.mjs
Remove-Item Env:ISOLATED_TESTS
docker compose -p axyon-food-tests -f docker-compose.yml -f compose.test.yml down
```

## Escopo atual

O Compose é voltado ao desenvolvimento local. As portas HTTP estão restritas ao computador, o QR Code usa o endereço local e o MySQL fica na rede interna. O ambiente usa cookies para HTTP local, dados fictícios e documentação aberta. Não exponha essa configuração à internet.

Antes de pilotos reais, faltam verificação de e-mail, recuperação de conta, regras de atendimento por loja, proteção contra abuso, HTTPS, backups e operação de produção. Pagamentos são combinados na entrega ou retirada. Assinaturas, administração central da Axyon e aplicativo nativo React Native ficam para etapas posteriores.
