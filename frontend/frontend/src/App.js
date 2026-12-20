import React from "react";
import { BrowserRouter, Routes, Route, useLocation, useNavigate } from "react-router-dom";
import {
  Box, Drawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText,
  Typography, CssBaseline, ThemeProvider, createTheme, Avatar
} from "@mui/material";
import DashboardIcon from '@mui/icons-material/Dashboard';
import SensorsIcon   from '@mui/icons-material/Sensors';
import MapIcon        from '@mui/icons-material/Map';
import SettingsIcon   from '@mui/icons-material/Settings';
import AirIcon        from '@mui/icons-material/Air';

import Dashboard from "./pages/Dashboard";
import Sensores  from "./pages/Sensores";
import Mapa      from "./pages/Mapa";

const drawerWidth = 260;

export const darkTheme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: "#00f2fe" },
    secondary: { main: "#4facfe" },
    background: { default: "#0b0f19", paper: "rgba(30,41,59,0.7)" },
  },
  typography: {
    fontFamily: "'Inter', sans-serif",
    h4: { fontWeight: 700, letterSpacing: "-0.5px" },
    h6: { fontWeight: 500, color: "#94a3b8" },
  },
});

const menuItems = [
  { text: "Dashboard",    icon: <DashboardIcon />, path: "/" },
  { text: "Sensores",     icon: <SensorsIcon />,   path: "/sensores" },
  { text: "Mapa",         icon: <MapIcon />,        path: "/mapa" },
  { text: "Configurações",icon: <SettingsIcon />,   path: "/configuracoes" },
];

function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <Drawer variant="permanent" sx={{
      width: drawerWidth, flexShrink: 0,
      [`& .MuiDrawer-paper`]: {
        width: drawerWidth, boxSizing: "border-box",
        background: "rgba(15,23,42,0.9)", backdropFilter: "blur(10px)",
        borderRight: "1px solid rgba(255,255,255,0.05)",
        display: "flex", flexDirection: "column",
      },
    }}>
      {/* Logo */}
      <Box sx={{ display: "flex", alignItems: "center", px: 3, py: 3 }}>
        <AirIcon sx={{ color: "#00f2fe", mr: 1, fontSize: 30 }} />
        <Typography variant="h6" sx={{ color: "white", fontWeight: "bold" }}>Monitor</Typography>
      </Box>

      {/* Menu */}
      <List sx={{ px: 2, flexGrow: 1 }}>
        {menuItems.map(item => {
          const active = location.pathname === item.path;
          return (
            <ListItem key={item.text} disablePadding sx={{ mb: 1 }}>
              <ListItemButton
                onClick={() => navigate(item.path)}
                sx={{
                  borderRadius: "12px",
                  bgcolor: active ? "rgba(0,242,254,0.1)" : "transparent",
                  border: active ? "1px solid rgba(0,242,254,0.2)" : "1px solid transparent",
                  "&:hover": { bgcolor: "rgba(0,242,254,0.08)" },
                  transition: "all 0.2s",
                }}
              >
                <ListItemIcon sx={{ color: active ? "#00f2fe" : "#64748b", minWidth: 40 }}>
                  {item.icon}
                </ListItemIcon>
                <ListItemText
                  primary={item.text}
                  sx={{
                    "& .MuiListItemText-primary": {
                      color: active ? "#00f2fe" : "#94a3b8",
                      fontWeight: active ? 600 : 400,
                      fontSize: "0.9rem",
                    }
                  }}
                />
                {active && (
                  <Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "#00f2fe", boxShadow: "0 0 8px #00f2fe" }} />
                )}
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>

      {/* User info */}
      <Box sx={{ px: 3, py: 3, borderTop: "1px solid rgba(255,255,255,0.05)" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <Avatar sx={{ bgcolor: "#00f2fe", color: "#0b0f19", fontWeight: "bold", width: 36, height: 36, fontSize: "0.9rem" }}>T</Avatar>
          <Box>
            <Typography variant="body2" sx={{ color: "white", fontWeight: 600 }}>Tiago</Typography>
            <Typography variant="caption" sx={{ color: "#64748b" }}>Administrador</Typography>
          </Box>
        </Box>
      </Box>
    </Drawer>
  );
}

function PlaceholderPage({ title }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", height: "60vh", flexDirection: "column", gap: 2 }}>
      <Typography variant="h4" sx={{ color: "#334155" }}>{title}</Typography>
      <Typography variant="body2" sx={{ color: "#1e3a5f" }}>Em desenvolvimento...</Typography>
    </Box>
  );
}

function Layout() {
  return (
    <Box sx={{ display: "flex", minHeight: "100vh", background: "linear-gradient(135deg,#0b0f19 0%,#1e293b 100%)" }}>
      <Sidebar />
      <Box component="main" sx={{ flexGrow: 1, p: 4, overflow: "auto" }}>
        <Routes>
          <Route path="/"              element={<Dashboard />} />
          <Route path="/sensores"      element={<Sensores />} />
          <Route path="/mapa"          element={<Mapa />} />
          <Route path="/configuracoes" element={<PlaceholderPage title="Configurações" />} />
        </Routes>
      </Box>
    </Box>
  );
}

export default function App() {
  return (
    <ThemeProvider theme={darkTheme}>
      <CssBaseline />
      <BrowserRouter>
        <Layout />
      </BrowserRouter>
    </ThemeProvider>
  );
}