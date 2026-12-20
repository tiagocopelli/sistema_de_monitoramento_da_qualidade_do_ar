import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "chart.js/auto";
import { Line } from "react-chartjs-2";
import "./style.css";

const MapView = React.lazy(() => import("./MapView"));
const date = (row) => new Date(row.timestamp).toLocaleString("pt-BR");
const tabs = ["Visão geral", "Sensores", "Mapa"];
const brand = (
  <strong>
    <b>◉</b> Monitor do Ar
  </strong>
);

function Login({ onLogin, expired }) {
  const [error, setError] = useState(
    expired ? "Sessão expirada. Entre novamente." : "",
  );
  async function submit(event) {
    event.preventDefault();
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        body: new URLSearchParams(new FormData(event.currentTarget)),
      });
      if (!response.ok)
        return setError(
          response.status === 401
            ? "E-mail ou senha inválidos."
            : "API indisponível.",
        );
      onLogin((await response.json()).access_token);
    } catch {
      setError("Sem conexão com a API.");
    }
  }
  return (
    <main className="login">
      <form onSubmit={submit}>
        {brand}
        <h1>Acessar painel</h1>
        <label>
          E-mail
          <input
            type="email"
            autoComplete="username"
            required
            name="username"
          />
        </label>
        <label>
          Senha
          <input
            type="password"
            autoComplete="current-password"
            required
            name="password"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="active">Entrar</button>
      </form>
    </main>
  );
}

function History({ rows }) {
  const [query, search] = useState("");
  const [page, setPage] = useState(0);
  const data = rows.filter((row) =>
    [date(row), row.temperatura, row.umidade, row.qualidade_ar]
      .join(" ")
      .includes(query),
  );
  const current = Math.min(page, Math.max(0, Math.ceil(data.length / 10) - 1));
  function download() {
    const csv = [
      "data_utc;temperatura_c;umidade_pct;indice;latitude;longitude",
      ...data.map((r) =>
        [
          r.timestamp,
          r.temperatura,
          r.umidade,
          r.qualidade_ar,
          r.latitude,
          r.longitude,
        ].join(";"),
      ),
    ];
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([csv.join("\r\n")], { type: "text/csv" }),
    );
    link.download = "leituras.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <section>
      <header>
        <input
          aria-label="Filtrar leituras"
          placeholder="Filtrar por data ou valor"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            setPage(0);
          }}
        />
        <button disabled={!data.length} onClick={download}>
          Exportar CSV
        </button>
      </header>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Data local</th>
              <th>Índice</th>
              <th>Temp.</th>
              <th>Umidade</th>
            </tr>
          </thead>
          <tbody>
            {data.slice(current * 10, current * 10 + 10).map((r) => (
              <tr key={r.id}>
                <td>{date(r)}</td>
                <td>{r.qualidade_ar}</td>
                <td>{r.temperatura} °C</td>
                <td>{r.umidade}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <header>
        <button disabled={!current} onClick={() => setPage(current - 1)}>
          Anterior
        </button>
        {data.length} leituras
        <button
          disabled={(current + 1) * 10 >= data.length}
          onClick={() => setPage(current + 1)}
        >
          Próxima
        </button>
      </header>
    </section>
  );
}

function Overview({ rows }) {
  const series = rows.slice(0, 14).reverse();
  const last = rows[0];
  return (
    <>
      <div className="metrics">
        {[
          ["Índice informado", last.qualidade_ar],
          ["Temperatura", last.temperatura + " °C"],
          ["Umidade", last.umidade + "%"],
        ].map(([label, value]) => (
          <section key={label}>
            {label}
            <h1>{value}</h1>
          </section>
        ))}
      </div>
      <section>
        <h2>Histórico do índice</h2>
        <div className="chart">
          <Line
            data={{
              labels: series.map((r) =>
                new Date(r.timestamp).toLocaleTimeString("pt-BR"),
              ),
              datasets: [
                {
                  label: "Índice",
                  data: series.map((r) => r.qualidade_ar),
                  borderColor: "#53e5c5",
                  backgroundColor: "#53e5c518",
                  fill: true,
                  tension: 0.25,
                },
              ],
            }}
            options={{
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { color: "#b1c6d9", maxTicksLimit: 7 } },
                y: { beginAtZero: true, ticks: { color: "#b1c6d9" } },
              },
            }}
          />
        </div>
      </section>
      <p>
        O índice é fornecido pela fonte de dados. Sem classificação oficial de
        qualidade do ar.
      </p>
    </>
  );
}

function Panel({ token, logout }) {
  const [tab, select] = useState(0);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(false);
  const [reload, refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function sync() {
      try {
        const res = await fetch("/api/leituras", {
          headers: { Authorization: "Bearer " + token },
          signal: controller.signal,
        });
        if (res.status === 401) return logout(true);
        if (!res.ok) throw Error();
        setRows(await res.json());
        setError(false);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
      if (!controller.signal.aborted) timer = setTimeout(sync, 5000);
    }
    sync();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [token, reload, logout]);
  const last = rows?.[0];
  return (
    <main>
      <header>
        {brand}
        <button onClick={() => logout(false)}>Sair</button>
      </header>
      <nav>
        {tabs.map((title, i) => (
          <button
            key={title}
            className={i === tab ? "active" : ""}
            onClick={() => select(i)}
          >
            {title}
          </button>
        ))}
      </nav>
      <header>
        <h1>{tabs[tab]}</h1>
        <button onClick={() => refresh(reload + 1)}>Atualizar</button>
      </header>
      {error && (
        <p role="alert">
          Falha na atualização. As leituras podem estar desatualizadas.
        </p>
      )}
      {last ? (
        <>
          <p>Sensor 1 · Última leitura em {date(last)}</p>
          {tab === 0 ? (
            <Overview rows={rows} />
          ) : tab === 1 ? (
            <History rows={rows} />
          ) : (
            <React.Suspense fallback="Carregando mapa…">
              <MapView row={last} />
            </React.Suspense>
          )}
        </>
      ) : (
        <p>
          {rows
            ? "Nenhuma leitura cadastrada."
            : !error && "Buscando leituras…"}
        </p>
      )}
    </main>
  );
}

function App() {
  const [token, login] = useState("");
  const [expired, setExpired] = useState(false);
  function logout(timeout) {
    setExpired(timeout);
    login("");
  }
  return token ? (
    <Panel token={token} logout={logout} />
  ) : (
    <Login onLogin={login} expired={expired} />
  );
}

createRoot(document.getElementById("root")).render(<App />);
