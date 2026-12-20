import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  Box, Typography, Card, Container, Chip
} from "@mui/material";
import LocationOnIcon from '@mui/icons-material/LocationOn';
import WifiIcon       from '@mui/icons-material/WifiOff';

import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl:       "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl:     "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

function makePulsingIcon(color) {
  return L.divIcon({
    className: "",
    html: `
      <div style="position:relative;width:28px;height:28px;">
        <div style="position:absolute;inset:0;border-radius:50%;background:${color}44;animation:pulseMap 2s ease-out infinite;"></div>
        <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:16px;height:16px;border-radius:50%;background:${color};border:2px solid white;box-shadow:0 0 14px ${color};"></div>
      </div>
      <style>@keyframes pulseMap{0%{transform:scale(1);opacity:0.8}100%{transform:scale(3.5);opacity:0}}</style>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -18],
  });
}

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

const SENSORES_CONFIG = [
  { id: 1, nome: "Sensor Principal", local: "Setor A — Sala 01",  lat: -23.5505, lng: -46.6333, aqi: 0,  status: "online" },
  { id: 2, nome: "Sensor Norte",     local: "Setor B — Corredor", lat: -23.5350, lng: -46.6290, aqi: 42, status: "online" },
  { id: 3, nome: "Sensor Sul",       local: "Setor C — Depósito", lat: -23.5680, lng: -46.6400, aqi: 78, status: "offline" },
];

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

export default function Mapa() {
  const [sensors, setSensors] = useState(SENSORES_CONFIG);
  const [lastUpdate, setLastUpdate] = useState(null);

  useEffect(() => {
    function fetchSensor1() {
      axios.get("http://34.127.94.4:8082")
        .then(res => {
          const aqi = res.data.qualidade_ar || 0;
          setSensors(prev => prev.map(s => s.id === 1 ? { ...s, aqi, status: "online" } : s));
        })
        .catch(() => {
          setSensors(prev => prev.map(s => s.id === 1 ? { ...s, status: "offline" } : s));
        });
      setLastUpdate(new Date().toLocaleTimeString());
    }
    fetchSensor1();
    const interval = setInterval(fetchSensor1, 5000);
    return () => clearInterval(interval);
  }, []);

  const onlineCount = sensors.filter(s => s.status === "online").length;

  return (
    <Container maxWidth="lg">

      {/* Header */}
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 3 }}>
        <Box>
          <Typography variant="h4" gutterBottom>Mapa</Typography>
          <Typography variant="body1" sx={{ color: "#94a3b8" }}>
            Distribuição geográfica dos sensores de qualidade do ar.
          </Typography>
        </Box>
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 1 }}>
          <Chip
            label={`${onlineCount}/${sensors.length} sensores online`}
            size="small"
            sx={{
              bgcolor: "rgba(34,197,94,0.1)", color: "#22c55e",
              border: "1px solid rgba(34,197,94,0.3)", fontSize: "0.75rem",
            }}
          />
          {lastUpdate && (
            <Typography variant="caption" sx={{ color: "#475569" }}>
              Atualizado às {lastUpdate}
            </Typography>
          )}
        </Box>
      </Box>

      {/* Mapa principal */}
      <Card sx={{
        borderRadius: "24px",
        border: "1px solid rgba(0,242,254,0.15)",
        background: "rgba(15,23,42,0.5)",
        overflow: "hidden",
        mb: 3,
      }}>
        {/* Barra superior do mapa */}
        <Box sx={{ px: 3, py: 2, display: "flex", alignItems: "center", gap: 1, borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
          <LocationOnIcon sx={{ color: "#00f2fe", fontSize: 18 }} />
          <Typography variant="h6" sx={{ color: "white", fontSize: "0.95rem" }}>
            Localização dos Sensores
          </Typography>
          <Box sx={{ ml: "auto", display: "flex", gap: 1 }}>
            {/* Legenda de qualidade */}
            {[
              { label: "Boa",       color: "#22c55e" },
              { label: "Moderada",  color: "#eab308" },
              { label: "Insalubre", color: "#f97316" },
              { label: "Perigosa",  color: "#ef4444" },
            ].map(item => (
              <Box key={item.label} sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: item.color }} />
                <Typography variant="caption" sx={{ color: "#64748b", fontSize: "0.7rem" }}>{item.label}</Typography>
              </Box>
            ))}
          </Box>
        </Box>

        {/* Mapa */}
        <Box sx={{ position: "relative" }}>
          <MapContainer
            center={[-23.5505, -46.6333]}
            zoom={13}
            style={{ height: "600px", width: "100%" }}
            scrollWheelZoom
            zoomControl
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapStyler />
            {sensors.map(sensor => (
              <React.Fragment key={sensor.id}>
                <Circle
                  center={[sensor.lat, sensor.lng]}
                  radius={350}
                  pathOptions={{
                    color:       getAQIColor(sensor.aqi),
                    fillColor:   getAQIColor(sensor.aqi),
                    fillOpacity: sensor.status === "online" ? 0.18 : 0.06,
                    weight:      1.5,
                    dashArray:   sensor.status === "offline" ? "5,5" : null,
                  }}
                />
                <Marker
                  position={[sensor.lat, sensor.lng]}
                  icon={makePulsingIcon(sensor.status === "online" ? getAQIColor(sensor.aqi) : "#475569")}
                >
                  <Popup>
                    <Box sx={{ p: 0.5, minWidth: 160 }}>
                      <Typography sx={{ fontWeight: 700, color: "#0f172a", fontSize: "0.9rem", mb: 0.5 }}>
                        {sensor.nome}
                      </Typography>
                      <Typography sx={{ color: "#64748b", fontSize: "0.78rem", mb: 1 }}>
                        {sensor.local}
                      </Typography>
                      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                        <Typography sx={{ color: "#475569", fontSize: "0.8rem" }}>AQI</Typography>
                        <Typography sx={{ fontWeight: 700, color: getAQIColor(sensor.aqi), fontSize: "0.8rem" }}>
                          {sensor.aqi} — {getAQILabel(sensor.aqi)}
                        </Typography>
                      </Box>
                      <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                        <Typography sx={{ color: "#475569", fontSize: "0.8rem" }}>Status</Typography>
                        <Typography sx={{ color: sensor.status === "online" ? "#22c55e" : "#ef4444", fontSize: "0.8rem", fontWeight: 600 }}>
                          ● {sensor.status === "online" ? "Online" : "Offline"}
                        </Typography>
                      </Box>
                    </Box>
                  </Popup>
                </Marker>
              </React.Fragment>
            ))}
          </MapContainer>
        </Box>
      </Card>

      {/* Cards resumo dos sensores abaixo do mapa */}
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 2 }}>
        {sensors.map(sensor => {
          const online = sensor.status === "online";
          const color  = getAQIColor(sensor.aqi);
          return (
            <Card key={sensor.id} sx={{
              borderRadius: "16px",
              border: `1px solid ${online ? color + "30" : "rgba(255,255,255,0.05)"}`,
              background: "rgba(15,23,42,0.4)",
              p: 2,
              display: "flex",
              alignItems: "center",
              gap: 2,
            }}>
              {/* Indicador AQI */}
              <Box sx={{
                width: 48, height: 48, borderRadius: "14px",
                bgcolor: `${color}18`,
                border: `1px solid ${color}30`,
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
              }}>
                <Typography sx={{ color, fontWeight: 800, fontSize: "1rem" }}>{sensor.aqi}</Typography>
              </Box>

              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ color: "white", fontWeight: 600, fontSize: "0.85rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {sensor.nome}
                </Typography>
                <Typography sx={{ color: "#64748b", fontSize: "0.75rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {sensor.local}
                </Typography>
              </Box>

              <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 0.5, flexShrink: 0 }}>
                <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: online ? "#22c55e" : "#ef4444", boxShadow: online ? "0 0 6px #22c55e" : "none" }} />
                <Typography sx={{ color, fontSize: "0.7rem", fontWeight: 600 }}>{getAQILabel(sensor.aqi)}</Typography>
              </Box>
            </Card>
          );
        })}
      </Box>

    </Container>
  );
}