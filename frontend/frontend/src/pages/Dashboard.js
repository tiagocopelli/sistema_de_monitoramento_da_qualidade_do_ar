import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  Box, Typography, Card, CardContent, Container, Avatar, Chip
} from "@mui/material";
import LocationOnIcon from '@mui/icons-material/LocationOn';

import {
  Chart as ChartJS, LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip, Legend
} from "chart.js";
import { Line } from "react-chartjs-2";

import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip, Legend);

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl:       "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl:     "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

const pulsingIcon = L.divIcon({
  className: "",
  html: `
    <div style="position:relative;width:24px;height:24px;">
      <div style="position:absolute;inset:0;border-radius:50%;background:rgba(0,242,254,0.3);animation:pulse 2s ease-out infinite;"></div>
      <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:14px;height:14px;border-radius:50%;background:#00f2fe;border:2px solid white;box-shadow:0 0 12px #00f2fe;"></div>
    </div>
    <style>@keyframes pulse{0%{transform:scale(1);opacity:0.8}100%{transform:scale(3);opacity:0}}</style>
  `,
  iconSize: [24, 24], iconAnchor: [12, 12], popupAnchor: [0, -16],
});

const sensorLocations = [
  { id: 1, name: "Sensor 1", lat: -23.5436, lng: -47.4475, aqi: 0, status: "online" }, 
  { id: 2, name: "Sensor 2", lat: -23.5627, lng: -47.4557, aqi: 42, status: "offline" },
  { id: 3, name: "Sensor 3", lat: -23.5680, lng: -47.4557, aqi: 78, status: "offline" },
];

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

function MapStyler() {
  const map = useMap();
  useEffect(() => {
    map.getContainer().style.filter = "invert(100%) hue-rotate(180deg) brightness(0.85) contrast(0.9)";
    const s = document.createElement("style");
    s.textContent = `.leaflet-marker-pane,.leaflet-popup-pane{filter:invert(100%) hue-rotate(180deg);}`;
    document.head.appendChild(s);
    return () => document.head.removeChild(s);
  }, [map]);
  return null;
}

export default function Dashboard() {
  const [labels, setLabels]           = useState([]);
  const [dados, setDados]             = useState([]);
  const [ultimoValor, setUltimoValor] = useState(0);
  const [sensors, setSensors]         = useState(sensorLocations);
  const [ultimaSinc, setUltimaSinc]   = useState("--:--"); // 👈 Nova variável para o card de Sincronização

  useEffect(() => {
    function fetchDashboardData() {
      // 👇 Alterado para apontar para a sua API local do FastAPI
      axios.get("http://localhost:8001/leituras")
        .then(res => {
          const dadosDB = res.data;
          
          if (dadosDB && dadosDB.length > 0) {
            // Pega as 14 leituras mais recentes e inverte para o gráfico desenhar da esquerda (antigo) para a direita (novo)
            const ultimos14 = dadosDB.slice(0, 14).reverse();
            
            setLabels(ultimos14.map(item => {
              const dataObj = new Date(item.timestamp);
              return `${dataObj.getHours().toString().padStart(2, '0')}:${dataObj.getMinutes().toString().padStart(2, '0')}`;
            }));
            
            setDados(ultimos14.map(item => item.qualidade_ar));
            
            // O valor mais atual é o índice 0 da lista recebida
            const leituraAtual = dadosDB[0];
            setUltimoValor(leituraAtual.qualidade_ar);
            
            // Atualiza os dados do mapa
            setSensors(prev => prev.map(s => s.id === 1 ? { ...s, aqi: leituraAtual.qualidade_ar, status: "online" } : s));
            setUltimaSinc(new Date().toLocaleTimeString());
          }
        })
        .catch(err => {
          console.error("Erro ao buscar dados do dashboard:", err);
          // Marca o sensor 1 como offline caso a API caia
          setSensors(prev => prev.map(s => s.id === 1 ? { ...s, status: "offline" } : s));
        });
    }

    fetchDashboardData(); 
    const interval = setInterval(fetchDashboardData, 5000); 
    return () => clearInterval(interval);
  }, []);

  const chartData = {
    labels,
    datasets: [{
      label: "Índice de Qualidade (AQI)",
      data: dados,
      borderColor: "#00f2fe",
      backgroundColor: "rgba(0,242,254,0.1)",
      fill: true, tension: 0.4, pointRadius: 4, pointBackgroundColor: "#00f2fe",
    }],
  };

  return (
    <Container maxWidth="lg">
      {/* Header */}
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 4 }}>
        <Box>
          <Typography variant="h4" gutterBottom>Olá, Tiago</Typography>
          <Typography variant="body1" sx={{ color: "#94a3b8" }}>Aqui está o status atual do ar no seu setor.</Typography>
        </Box>
        <Avatar sx={{ bgcolor: "#00f2fe", color: "#0b0f19", fontWeight: "bold" }}>T</Avatar>
      </Box>

      {/* ROW 1: 3 Cards */}
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 3, mb: 3 }}>
        <Card sx={{
          borderRadius: "24px",
          background: "linear-gradient(135deg,rgba(0,242,254,0.1) 0%,rgba(79,172,254,0.1) 100%)",
          border: "1px solid rgba(0,242,254,0.2)", backdropFilter: "blur(20px)",
        }}>
          <CardContent sx={{ textAlign: "center", py: 4 }}>
            <Typography variant="h6" gutterBottom>Qualidade Atual</Typography>
            <Typography variant="h2" sx={{ color: "#00f2fe", fontWeight: 800 }}>{ultimoValor}</Typography>
            <Typography variant="body2" sx={{ color: "#00f2fe", mt: 1 }}>AQI Médio</Typography>
          </CardContent>
        </Card>

        <Card sx={{ borderRadius: "24px", border: "1px solid rgba(255,255,255,0.05)" }}>
          <CardContent sx={{ py: 4 }}>
            <Typography variant="h6" gutterBottom>Status do Sensor</Typography>
            <Box sx={{ display: "flex", alignItems: "center", mt: 2 }}>
              <Box sx={{ width: 12, height: 12, borderRadius: "50%", bgcolor: sensors[0].status === "online" ? "#22c55e" : "#ef4444", mr: 2, boxShadow: sensors[0].status === "online" ? "0 0 10px #22c55e" : "none" }} />
              <Typography variant="h5">Pico W {sensors[0].status === "online" ? "Online" : "Offline"}</Typography>
            </Box>
            <Typography variant="body2" sx={{ mt: 1, color: "#94a3b8" }}>{sensors[0].status === "online" ? "Sinal: Excelente (94%)" : "Sem conexão"}</Typography>
          </CardContent>
        </Card>

        <Card sx={{ borderRadius: "24px", border: "1px solid rgba(255,255,255,0.05)" }}>
          <CardContent sx={{ py: 4 }}>
            <Typography variant="h6" gutterBottom>Sincronização</Typography>
            <Typography variant="h5" sx={{ mt: 2 }}>{ultimaSinc}</Typography>
            <Typography variant="body2" sx={{ mt: 1, color: "#94a3b8" }}>A cada 5s</Typography>
          </CardContent>
        </Card>
      </Box>

      {/* ROW 2: Gráfico */}
      <Box sx={{ mb: 3 }}>
        <Card sx={{ borderRadius: "24px", p: 3, border: "1px solid rgba(255,255,255,0.05)", background: "rgba(15,23,42,0.3)" }}>
          <Typography variant="h6" sx={{ mb: 3 }}>Análise Temporal — Qualidade do Ar</Typography>
          <Box sx={{ height: 320 }}>
            <Line data={chartData} options={{
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { color: "#64748b" }, grid: { color: "rgba(255,255,255,0.05)" } },
                y: { ticks: { color: "#64748b" }, grid: { color: "rgba(255,255,255,0.05)" }, min: 0 },
              },
            }} />
          </Box>
        </Card>
      </Box>

      {/* ROW 3: Mapa */}
      <Box>
        <Card sx={{ borderRadius: "24px", border: "1px solid rgba(0,242,254,0.15)", background: "rgba(15,23,42,0.5)", overflow: "hidden" }}>
          <Box sx={{ px: 3, pt: 3, pb: 1.5, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <LocationOnIcon sx={{ color: "#00f2fe", fontSize: 20 }} />
              <Typography variant="h6">Localização dos Sensores</Typography>
            </Box>
            <Chip
              label={`${sensors.filter(s => s.status === "online").length}/${sensors.length} Online`}
              size="small"
              sx={{ bgcolor: "rgba(34,197,94,0.15)", color: "#22c55e", border: "1px solid rgba(34,197,94,0.3)", fontSize: "0.7rem" }}
            />
          </Box>
          <Box sx={{ mx: 2, mb: 2, borderRadius: "16px", overflow: "hidden", border: "1px solid rgba(0,242,254,0.1)" }}>
            <MapContainer center={[-23.5436, -47.4475]} zoom={13} style={{ height: "520px", width: "100%" }} scrollWheelZoom zoomControl>
              <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <MapStyler />
              {sensors.map(sensor => (
                <React.Fragment key={sensor.id}>
                  <Circle center={[sensor.lat, sensor.lng]} radius={300}
                    pathOptions={{ color: getAQIColor(sensor.aqi), fillColor: getAQIColor(sensor.aqi), fillOpacity: 0.15, weight: 1 }} />
                  <Marker position={[sensor.lat, sensor.lng]} icon={pulsingIcon}>
                    <Popup>
                      <strong>{sensor.name}</strong><br />
                      AQI: <strong style={{ color: getAQIColor(sensor.aqi) }}>{sensor.aqi}</strong> — {getAQILabel(sensor.aqi)}<br />
                      <span style={{ color: sensor.status === "online" ? "#22c55e" : "#ef4444" }}>
                        ● {sensor.status === "online" ? "Online" : "Offline"}
                      </span>
                    </Popup>
                  </Marker>
                </React.Fragment>
              ))}
            </MapContainer>
          </Box>
          <Box sx={{ px: 2, pb: 2, display: "flex", gap: 1, flexWrap: "wrap" }}>
            {sensors.map(sensor => (
              <Chip key={sensor.id} size="small"
                label={`${sensor.name.replace("Sensor ", "")} · AQI ${sensor.aqi}`}
                sx={{ bgcolor: `${getAQIColor(sensor.aqi)}18`, color: getAQIColor(sensor.aqi), border: `1px solid ${getAQIColor(sensor.aqi)}40`, fontSize: "0.68rem", opacity: sensor.status === "offline" ? 0.5 : 1 }}
              />
            ))}
          </Box>
        </Card>
      </Box>
    </Container>
  );
}