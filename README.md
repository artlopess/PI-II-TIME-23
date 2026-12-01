<!-- Arthur Lopes Santos Silva - Documentação do projeto (README) -->

#  PI - II - TIME 23
## Sistema de Acompanhamento de Demandas de Desenvolvimento

---

##  Informações do Projeto

| Campo | Informação |
|-------|-----------|
|  **Projeto** | Sistema de Acompanhamento de Demandas de Desenvolvimento |
|  **Componente Curricular** | Projeto Integrador II |
|  **Curso** | Engenharia de Software |
|  **Semestre/Ano** | 2º Semestre de 2026 |
|  **Professora Orientadora** | Profa. Dra. Renata Arantes |

---

##  Integrantes

| Nome | RA |
|------|----|
| Arthur Lopes Santos Silva | 26010221 |
| Gabriel Augusto Jorge | 26010868 |
| Leonardo Antunes de Souza | 26004615 |
| Pedro Osti Cruz | 26011726 |
| Pedro Businari Kawamoto | 26007360 |

---

## 📋 Sobre o projeto

O sistema tem como objetivo simular uma ferramenta de gestão utilizada por equipes de tecnologia para organizar e acompanhar **demandas de desenvolvimento** — como tarefas, defeitos (bugs), melhorias e atividades de documentação — ao longo de um ou mais projetos de software.
 
Cada demanda cadastrada no sistema possui informações como título, descrição, tipo, prioridade, status, projeto associado, responsável, datas de criação e atualização, além de um prazo de finalização. As demandas podem ser criadas, visualizadas, filtradas, atualizadas e canceladas, seguindo um fluxo de trabalho (workflow) que vai desde a abertura até a conclusão ou cancelamento.

---

## ⚙️ Como executar

Pré-requisitos: **Node.js LTS** e um **Oracle** acessível (o driver `oracledb` usa modo *thin*, sem precisar de Instant Client).

0. Crie o usuário do sistema no Oracle. No SQL Developer, conecte como `system` usando o **nome do serviço** do banco plugável (ex.: `orclpdb`, não SID) e rode:

   ```sql
   CREATE USER fluxo IDENTIFIED BY "Fluxo@2026";
   GRANT CONNECT, RESOURCE, CREATE VIEW TO fluxo;
   ALTER USER fluxo QUOTA UNLIMITED ON USERS;
   ```

   Não é preciso criar as tabelas à mão: o passo 3 (`npm run seed`) cria tudo.

1. Instale as dependências do backend:

   ```bash
   cd backend
   npm install
   ```

2. Copie o modelo de variáveis de ambiente e preencha com os dados do seu Oracle:

   ```bash
   copy .env.example .env        # Windows
   # cp .env.example .env        # Linux/Mac
   ```

   | Variável | Descrição |
   |----------|-----------|
   | `DB_USUARIO` | Usuário Oracle dono das tabelas (precisa ter `CREATE TABLE` para o seed) |
   | `DB_SENHA` | Senha desse usuário |
   | `DB_CONEXAO` | `host:porta/nome_do_serviço`, ex.: `localhost:1521/orclpdb` |
   | `JWT_SEGREDO` | **Obrigatório**: segredo usado para assinar os tokens JWT (sem ele a API não inicia; não há valor padrão) |
   | `CORS_ORIGENS` | Origens do frontend autorizadas a chamar a API, separadas por vírgulas. A porta do Live Server **precisa** estar nesta lista (ex.: se ele abrir em `5501`, inclua `http://127.0.0.1:5501`); senão o login mostra "Não foi possível conectar ao servidor". Depois de mudar o `.env`, reinicie a API |

3. Crie as tabelas e carregue os dados iniciais:

   ```bash
   npm run seed
   ```

   O seed é **destrutivo**: ele apaga e recria `projetos`, `usuarios`, `usuario_projetos`, `demandas`, `comentarios` e `historico` usando os scripts em `backend/database/`. Ao final, mostra a quantidade de registros de cada tabela.

4. Inicie a API (ela só abre a porta 3000 após conectar ao Oracle):

   ```bash
   npm run dev
   ```

5. Abra as telas em `frontend/pages/` com um servidor estático. No VS Code, use o botão **Go Live** e copie a URL que ele abrir (a porta aparece na barra de status, por exemplo `5500` ou `3001`). Exemplos, conforme a raiz configurada do Live Server:
   - `http://127.0.0.1:3001/frontend/pages/login.html`
   - `http://127.0.0.1:3001/pages/login.html`

   Depois do login, troque `login.html` por `detalhes.html?id=3` nessa mesma URL. **Não** digite `http://frontend/...`: `frontend` é uma pasta, não um endereço de servidor — use sempre `localhost` ou `127.0.0.1`.

### Logins de teste

Todos os usuários criados pelo seed usam a senha **`Senha@1234`**.

| Perfil | E-mail |
|--------|--------|
| Administrador | `gabriel_augusto@fluxo.com` |
| Administrador | `pedro_businari@fluxo.com` |
| Líder de Projeto | `leonardo_souza@fluxo.com` |
| Membro da Equipe | `arthur_lopes@fluxo.com` |
| Membro da Equipe | `pedro_osti@fluxo.com` |

### Problemas comuns

| Erro | Solução |
|------|---------|
| `ORA-01017` no seed | Senha do `.env` diferente da senha do usuário `fluxo` no Oracle |
| `ORA-12505` ou `NJS-503` | Oracle desligado ou conexão por SID: ligue os serviços `OracleServiceORCL` e o listener e use o nome do serviço (`orclpdb`) |
| "Não foi possível conectar ao servidor" no login | API desligada (`npm run dev`) ou porta do Live Server fora do `CORS_ORIGENS` |

### Segurança da API

- `JWT_SEGREDO` deve ser definido no `.env`: a API falha na subida se ele estiver vazio (não há segredo fixo no código).
- O CORS só responde às origens listadas em `CORS_ORIGENS` (padrão: `localhost`/`127.0.0.1` nas portas 3001 e 5500). Outras origens recebem `403`.
- `POST /login` aceita no máximo **5 tentativas por IP a cada 15 minutos**; depois disso responde `429` com `Retry-After`. Um login correto zera o contador.
- Comentários têm no máximo **500 caracteres** (validado pela API e pelo formulário).

