import React from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
export default function MapView({ row }) {
  if (row.latitude == null || row.longitude == null)
    return <p>Última leitura sem localização.</p>;
  const center = [row.latitude, row.longitude];
  return (
    <MapContainer
      key={center.join()}
      center={center}
      zoom={13}
      scrollWheelZoom={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <CircleMarker
        center={center}
        radius={12}
        color="#03665d"
        fillColor="#28ffdb"
        fillOpacity={1}
      >
        <Popup>
          Sensor 1 · Índice {row.qualidade_ar}
          <br />
          {new Date(row.timestamp).toLocaleString("pt-BR")}
        </Popup>
      </CircleMarker>
    </MapContainer>
  );
}
