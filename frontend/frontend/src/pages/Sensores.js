import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  Box, Typography, Card, CardContent, Container, Chip, Avatar,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TablePagination, TextField, InputAdornment, IconButton, Tooltip,
} from "@mui/material";
import SensorsIcon     from '@mui/icons-material/Sensors';
import SearchIcon      from '@mui/icons-material/Search';
import RefreshIcon     from '@mui/icons-material/Refresh';
import DownloadIcon    from '@mui/icons-material/Download';
import WifiIcon        from '@mui/icons-material/Wifi';
import WifiOffIcon     from '@mui/icons-material/WifiOff';
import ThermostatIcon  from '@mui/icons-material/Thermostat';
import AirIcon         from '@mui/icons-material/Air';
import WaterDropIcon   from '@mui/icons-material/WaterDrop';

// ── helpers ────────────────────────────────────────────────────────────────
function getAQIColor(aqi) {
  if (aqi <= 50)  return "#22c55e";
  if (aqi <= 100) return "#eab308";
  if (aqi <= 150) return "#f97316";
  return "#ef4444";
}
function getAQILabel(aqi) {
  if (aqi <= 50)  return "Boa";
  if (aqi <= 100) return "Moderada";
  if (aqi <= 150) return "Insalubre";
  return "Perigosa";
}

// Sensores cadastrados (adicione/remova conforme seu projeto)
const SENSORES_CONFIG = [
  { id: 1, nome: "Sensor 1", local: "Raspberry Pi Pico W", mac: "AA:BB:CC:DD:EE:01" },
  { id: 2, nome: "Sensor 2", local: "Raspberry Pi Pico W", mac: "AA:BB:CC:DD:EE:02" },
  { id: 3, nome: "Sensor 3", local: "ESP8266", mac: "AA:BB:CC:DD:EE:03" },
];

// ── componente principal ────────────────────────────────────────────────────
export default function Sensores() {
  const [leituras, setLeituras]     = useState([]);   // histórico da tabela
  const [snapshots, setSnapshots]   = useState({});   // último valor por sensor
  const [busca, setBusca]           = useState("");
  const [page, setPage]             = useState(0);
  const [rowsPerPage]               = useState(10);
  const [lastUpdate, setLastUpdate] = useState(null);

  // ── busca de dados do banco ──────────────────────────────────────────────
  useEffect(() => {
    async function fetchDadosDoBanco() {
      try {
        // ATENÇÃO: Substitua "/leituras" pela rota correta da sua API que retorna os dados do banco.
        // Espera-se que a API retorne um array de objetos, ex: [{ sensor_id: 1, qualidade_ar: 45, temperatura: 24, umidade: 60, timestamp: "..." }]
        const res = await axios.get("http://127.0.0.1:8001/leituras");
        const dadosDB = res.data; 

        // 1. Formatar os dados recebidos para o formato da tabela
        const leiturasFormatadas = dadosDB.map(item => {
          // Busca as configurações do sensor pelo ID (ou define um fallback)
          const config = SENSORES_CONFIG.find(s => s.id === item.sensor_id) || { nome: `Sensor ${item.sensor_id}`, local: "Desconhecido" };
          const dataHora = new Date(item.timestamp || Date.now()); // Usa o timestamp do banco ou o atual

          return {
            id: item.id || `${item.sensor_id}-${dataHora.getTime()}-${Math.random()}`,
            sensorId: item.sensor_id,
            nome: config.nome,
            local: config.local,
            horario: dataHora.toLocaleTimeString(),
            data: dataHora.toLocaleDateString(),
            aqi: item.qualidade_ar || 0,
            temp: item.temperatura || "--",
            umidade: item.umidade || "--",
            status: "online" // Você pode ajustar isso se o banco salvar o status de conexão
          };
        });

        // Ordena para que os mais recentes apareçam primeiro na tabela (opcional, dependendo de como a API retorna)
        leiturasFormatadas.sort((a, b) => new Date(`${b.data} ${b.horario}`) - new Date(`${a.data} ${a.horario}`));
        
        setLeituras(leiturasFormatadas);

        // 2. Extrair o último registro de cada sensor para atualizar os Cards superiores (Snapshots)
        const novosSnapshots = {};
        SENSORES_CONFIG.forEach(cfg => {
          // Pega a primeira ocorrência (a mais recente, já que ordenamos) daquele sensor
          const ultimaLeitura = leiturasFormatadas.find(l => l.sensorId === cfg.id);
          if (ultimaLeitura) {
            novosSnapshots[cfg.id] = ultimaLeitura;
          } else {
            // Se não tem leitura no banco, marca como offline/vazio
            novosSnapshots[cfg.id] = { aqi: 0, temp: "--", umidade: "--", status: "offline" };
          }
        });

        setSnapshots(novosSnapshots);
        setLastUpdate(new Date().toLocaleTimeString());

      } catch (error) {
        console.error("Erro ao buscar dados do banco de dados:", error);
        // Opcional: Marcar sensores como offline se a API cair
        const offlineSnapshots = {};
        SENSORES_CONFIG.forEach(cfg => {
           offlineSnapshots[cfg.id] = { ...snapshots[cfg.id], status: "offline" };
        });
        setSnapshots(offlineSnapshots);
      }
    }

    fetchDadosDoBanco(); // Chamada inicial
    const interval = setInterval(fetchDadosDoBanco, 10000); // Atualiza a cada 10 segundos para não sobrecarregar o banco
    return () => clearInterval(interval);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── filtro de busca ───────────────────────────────────────────────────────
  const leiturasFiltradas = leituras.filter(l =>
    l.nome.toLowerCase().includes(busca.toLowerCase()) ||
    l.local.toLowerCase().includes(busca.toLowerCase()) ||
    getAQILabel(l.aqi).toLowerCase().includes(busca.toLowerCase())
  );

  // ── exportar CSV ──────────────────────────────────────────────────────────
  function exportarCSV() {
    const header = "ID,Placa,Data,Horário,AQI,Qualidade,Temp (°C),Umidade (%),Status\n";
    const rows = leituras.map(l =>
      `${l.nome},${l.local},${l.data},${l.horario},${l.aqi},${getAQILabel(l.aqi)},${l.temp},${l.umidade},${l.status}`
    ).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = "historico_sensores.csv"; a.click();
  }

  // ── render ────────────────────────────────────────────────────────────────
  return (
    <Container maxWidth="lg">

      {/* Header */}
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 4 }}>
        <Box>
          <Typography variant="h4" gutterBottom>Sensores</Typography>
          <Typography variant="body1" sx={{ color: "#94a3b8" }}>
            Monitoramento em tempo real e histórico de leituras.
          </Typography>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {lastUpdate && (
            <Typography variant="caption" sx={{ color: "#475569" }}>
              Atualizado às {lastUpdate}
            </Typography>
          )}
          <Tooltip title="Atualizar Manualmente">
             <IconButton onClick={() => window.location.reload()} sx={{ color: "#00f2fe", border: "1px solid rgba(0,242,254,0.2)", borderRadius: "10px" }}>
              <RefreshIcon fontSize="small" />
             </IconButton>
          </Tooltip>
          <Tooltip title="Exportar CSV">
            <IconButton onClick={exportarCSV} sx={{ color: "#00f2fe", border: "1px solid rgba(0,242,254,0.2)", borderRadius: "10px" }}>
              <DownloadIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* ── Cards de status dos sensores ── */}
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 3, mb: 3 }}>
        {SENSORES_CONFIG.map(cfg => {
          const snap = snapshots[cfg.id];
          const online = snap?.status === "online";
          return (
            <Card key={cfg.id} sx={{
              borderRadius: "20px",
              border: `1px solid ${online ? "rgba(0,242,254,0.15)" : "rgba(239,68,68,0.15)"}`,
              background: "rgba(15,23,42,0.5)",
              transition: "all 0.3s",
              "&:hover": { border: `1px solid ${online ? "rgba(0,242,254,0.35)" : "rgba(239,68,68,0.35)"}` },
            }}>
              <CardContent sx={{ p: 3 }}>
                {/* Header do card */}
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 2 }}>
                  <Box>
                    <Typography variant="subtitle1" sx={{ color: "white", fontWeight: 600, fontSize: "0.95rem" }}>
                      {cfg.nome}
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#64748b" }}>{cfg.local}</Typography>
                  </Box>
                  <Chip
                    icon={online ? <WifiIcon sx={{ fontSize: "14px !important" }} /> : <WifiOffIcon sx={{ fontSize: "14px !important" }} />}
                    label={online ? "Online" : "Offline"}
                    size="small"
                    sx={{
                      bgcolor: online ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)",
                      color:   online ? "#22c55e" : "#ef4444",
                      border:  `1px solid ${online ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.3)"}`,
                      fontSize: "0.7rem",
                    }}
                  />
                </Box>

                {/* Métricas */}
                <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 1.5 }}>
                  {/* AQI */}
                  <Box sx={{ textAlign: "center", p: 1.5, borderRadius: "12px", bgcolor: "rgba(0,0,0,0.2)" }}>
                    <AirIcon sx={{ fontSize: 18, color: snap && snap.aqi !== undefined ? getAQIColor(snap.aqi) : "#475569", mb: 0.5 }} />
                    <Typography variant="h6" sx={{ color: snap && snap.aqi !== undefined ? getAQIColor(snap.aqi) : "#475569", fontWeight: 700, lineHeight: 1 }}>
                      {snap && snap.aqi !== undefined ? snap.aqi : "—"}
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#475569", fontSize: "0.65rem" }}>AQI</Typography>
                  </Box>
                  {/* Temp */}
                  <Box sx={{ textAlign: "center", p: 1.5, borderRadius: "12px", bgcolor: "rgba(0,0,0,0.2)" }}>
                    <ThermostatIcon sx={{ fontSize: 18, color: "#f97316", mb: 0.5 }} />
                    <Typography variant="h6" sx={{ color: "white", fontWeight: 700, lineHeight: 1 }}>
                      {snap ? snap.temp : "—"}
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#475569", fontSize: "0.65rem" }}>°C</Typography>
                  </Box>
                  {/* Umidade */}
                  <Box sx={{ textAlign: "center", p: 1.5, borderRadius: "12px", bgcolor: "rgba(0,0,0,0.2)" }}>
                    <WaterDropIcon sx={{ fontSize: 18, color: "#4facfe", mb: 0.5 }} />
                    <Typography variant="h6" sx={{ color: "white", fontWeight: 700, lineHeight: 1 }}>
                      {snap ? snap.umidade : "—"}
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#475569", fontSize: "0.65rem" }}>%</Typography>
                  </Box>
                </Box>

                {/* Qualidade label */}
                {snap && snap.aqi !== undefined && (
                  <Box sx={{ mt: 1.5, textAlign: "center" }}>
                    <Typography variant="caption" sx={{ color: getAQIColor(snap.aqi), fontWeight: 600 }}>
                      Qualidade: {getAQILabel(snap.aqi)}
                    </Typography>
                  </Box>
                )}
              </CardContent>
            </Card>
          );
        })}
      </Box>

      {/* ── Tabela de Histórico ── */}
      <Card sx={{ borderRadius: "20px", border: "1px solid rgba(255,255,255,0.05)", background: "rgba(15,23,42,0.3)", overflow: "hidden" }}>

        {/* Toolbar da tabela */}
        <Box sx={{ px: 3, py: 2.5, display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <SensorsIcon sx={{ color: "#00f2fe", fontSize: 20 }} />
            <Typography variant="h6" sx={{ color: "white" }}>Histórico de Leituras</Typography>
            <Chip label={`${leituras.length} registros`} size="small"
              sx={{ bgcolor: "rgba(0,242,254,0.1)", color: "#00f2fe", border: "1px solid rgba(0,242,254,0.2)", fontSize: "0.7rem" }} />
          </Box>
          <TextField
            size="small"
            placeholder="Buscar sensor ou qualidade..."
            value={busca}
            onChange={e => { setBusca(e.target.value); setPage(0); }}
            InputProps={{
              startAdornment: <InputAdornment position="start"><SearchIcon sx={{ color: "#475569", fontSize: 18 }} /></InputAdornment>,
            }}
            sx={{
              width: 260,
              "& .MuiOutlinedInput-root": {
                borderRadius: "12px",
                bgcolor: "rgba(0,0,0,0.3)",
                "& fieldset": { borderColor: "rgba(255,255,255,0.08)" },
                "&:hover fieldset": { borderColor: "rgba(0,242,254,0.3)" },
                "&.Mui-focused fieldset": { borderColor: "#00f2fe" },
              },
              "& input": { color: "white", fontSize: "0.85rem" },
            }}
          />
        </Box>

        {/* Tabela */}
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                {["ID", "Placa", "Data", "Horário", "AQI", "Qualidade", "Temp (°C)", "Umidade (%)", "Status"].map(col => (
                  <TableCell key={col} sx={{
                    color: "#64748b", fontWeight: 600, fontSize: "0.75rem",
                    borderBottom: "1px solid rgba(255,255,255,0.05)",
                    textTransform: "uppercase", letterSpacing: "0.05em",
                    py: 1.5, px: 2,
                  }}>
                    {col}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {leiturasFiltradas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} sx={{ textAlign: "center", py: 6, color: "#334155", border: "none" }}>
                    {leituras.length === 0 ? "Aguardando dados do banco..." : "Nenhum resultado encontrado."}
                  </TableCell>
                </TableRow>
              ) : (
                leiturasFiltradas
                  .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                  .map((row, idx) => (
                    <TableRow key={row.id} sx={{
                      bgcolor: idx % 2 === 0 ? "transparent" : "rgba(0,0,0,0.1)",
                      "&:hover": { bgcolor: "rgba(0,242,254,0.04)" },
                      transition: "background 0.15s",
                    }}>
                      <TableCell sx={{ color: "white", fontWeight: 500, py: 1.5, px: 2, border: "none", fontSize: "0.85rem" }}>
                        {row.nome}
                      </TableCell>
                      <TableCell sx={{ color: "#94a3b8", py: 1.5, px: 2, border: "none", fontSize: "0.82rem" }}>
                        {row.local}
                      </TableCell>
                      <TableCell sx={{ color: "#64748b", py: 1.5, px: 2, border: "none", fontSize: "0.82rem" }}>
                        {row.data}
                      </TableCell>
                      <TableCell sx={{ color: "#64748b", py: 1.5, px: 2, border: "none", fontSize: "0.82rem", fontFamily: "monospace" }}>
                        {row.horario}
                      </TableCell>
                      <TableCell sx={{ py: 1.5, px: 2, border: "none" }}>
                        <Typography sx={{ color: getAQIColor(row.aqi), fontWeight: 700, fontSize: "0.9rem" }}>
                          {row.aqi}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ py: 1.5, px: 2, border: "none" }}>
                        <Chip
                          label={getAQILabel(row.aqi)}
                          size="small"
                          sx={{
                            bgcolor: `${getAQIColor(row.aqi)}18`,
                            color: getAQIColor(row.aqi),
                            border: `1px solid ${getAQIColor(row.aqi)}40`,
                            fontSize: "0.7rem", height: 22,
                          }}
                        />
                      </TableCell>
                      <TableCell sx={{ color: "#f97316", py: 1.5, px: 2, border: "none", fontSize: "0.85rem" }}>
                        {row.temp}
                      </TableCell>
                      <TableCell sx={{ color: "#4facfe", py: 1.5, px: 2, border: "none", fontSize: "0.85rem" }}>
                        {row.umidade}
                      </TableCell>
                      <TableCell sx={{ py: 1.5, px: 2, border: "none" }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.8 }}>
                          <Box sx={{
                            width: 7, height: 7, borderRadius: "50%",
                            bgcolor: row.status === "online" ? "#22c55e" : "#ef4444",
                            boxShadow: row.status === "online" ? "0 0 6px #22c55e" : "none",
                          }} />
                          <Typography variant="caption" sx={{ color: row.status === "online" ? "#22c55e" : "#ef4444" }}>
                            {row.status === "online" ? "Online" : "Offline"}
                          </Typography>
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))
              )}
            </TableBody>
          </Table>
        </TableContainer>

        {/* Paginação */}
        <TablePagination
          component="div"
          count={leiturasFiltradas.length}
          page={page}
          onPageChange={(_, newPage) => setPage(newPage)}
          rowsPerPage={rowsPerPage}
          rowsPerPageOptions={[10]}
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
          sx={{
            color: "#64748b", borderTop: "1px solid rgba(255,255,255,0.05)",
            "& .MuiIconButton-root": { color: "#64748b" },
            "& .MuiIconButton-root.Mui-disabled": { color: "#1e293b" },
          }}
        />
      </Card>
    </Container>
  );
}