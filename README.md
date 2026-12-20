# Monitoramento da qualidade do ar

Aplicação para registrar e visualizar temperatura, umidade e um índice de qualidade do ar. A API em FastAPI grava as medições no PostgreSQL. O painel em React consulta o histórico a cada cinco segundos e permite filtrar leituras, exportar um CSV e localizar a estação no mapa.

**Escopo do protótipo** — Uma estação por instalação. O projeto foi pensado para integração com Raspberry Pi Pico W e sensores ambientais. Este repositório contém o painel e a API. O firmware e a calibração dos sensores ficam fora desta versão.

## Arquitetura

```mermaid
flowchart LR
  A[Cliente de coleta] -->|POST com JWT| B[FastAPI]
  B <-->|SQLAlchemy| C[(PostgreSQL)]
  D[React] -->|Consulta autenticada| E[Nginx]
  E -->|/api/| B
  D -->|Mapa| F[OpenStreetMap]
```

## Executar localmente

Instale Python 3 e Docker com Compose v2. Na raiz do projeto, execute os comandos abaixo. No Windows, se necessário, use `py` no lugar de `python`.

```sh
python configure.py
docker compose up --build -d --wait
docker compose exec api python -m app.admin usuario
```

O primeiro comando gera um arquivo local `.env` com valores aleatórios e recusa sobrescrever um arquivo existente. Execute-o apenas na configuração inicial. O último comando solicita o e-mail e a senha no terminal e também permite redefinir uma senha.

Abra [o painel](http://127.0.0.1:8080) e entre com o usuário criado. Para testar sem hardware, execute o comando abaixo em uma instalação de demonstração sem leituras.

```sh
docker compose exec api python -m app.admin demo
```

São gravadas 14 medições simuladas. Use um banco separado para dados reais. A visão geral mostra as 14 últimas medições, a aba Sensores exibe até 100 registros e exporta a seleção filtrada. O mapa usa as coordenadas da última leitura e exige internet para carregar a base cartográfica do OpenStreetMap.

Para parar, use `docker compose down`. O volume do PostgreSQL permanece disponível na próxima inicialização.

## Enviar uma leitura

Em [Swagger UI](http://127.0.0.1:8001/docs), clique em **Authorize**, use o e-mail no campo **username** e informe a senha. Execute `POST /enviar-leitura` com este exemplo de JSON.

```json
{
  "temperatura": 24.6,
  "umidade": 58,
  "qualidade_ar": 37,
  "latitude": -23.55,
  "longitude": -47.45
}
```

A temperatura é informada em °C e a umidade em porcentagem de 0 a 100. O índice de 0 a 500 deve ser calculado pelo cliente. Ele não representa concentração de CO₂ nem certifica a qualidade do ar. Latitude e longitude são opcionais e devem ser enviadas juntas. O servidor registra a hora em UTC.

| Método | Rota | Função |
| --- | --- | --- |
| GET | `/` | Verificar se a API responde |
| POST | `/login` | Enviar formulário com username e password e receber JWT válido por 30 minutos |
| GET | `/me` | Consultar a conta autenticada |
| POST | `/enviar-leitura` | Validar e persistir uma medição |
| GET | `/leituras` | Obter as 100 medições mais recentes |

As três últimas rotas exigem `Authorization: Bearer <token>`. As contas compartilham a mesma estação. O painel mantém o token em memória e solicita novo login ao recarregar a página.

## Desenvolvimento e testes

Em `backend/`, use Python 3.12 com ambiente virtual ativo.

```sh
python -m pip install -r requirements.txt -r requirements-test.txt
python -m pytest -q
```

Os testes usam SQLite por padrão. Para testar com PostgreSQL, defina `TEST_DATABASE_URL` apontando para um banco exclusivo de testes. Para iniciar a API sem Compose, defina `DATABASE_URL` e `SECRET_KEY` no ambiente ou em `backend/.env`, crie a conta com `python -m app.admin usuario` e execute `uvicorn app.main:app --port 8001`.

Em `frontend/`, use Node.js 24.

```sh
npm ci
npm run build
npm run dev
```

O Vite encaminha as requisições de `/api` para a API local na porta 8001. O fluxo de integração no GitHub Actions compila os contêineres e verifica o painel, o proxy e a API com PostgreSQL.

## Implantação

O Compose publica as portas somente na máquina local. Para acesso externo, configure HTTPS, controle de acesso e limites de requisições. Mantenha credenciais e coordenadas privadas fora do Git. Use uma chave JWT aleatória de pelo menos 32 bytes e uma senha de banco exclusiva por ambiente.
