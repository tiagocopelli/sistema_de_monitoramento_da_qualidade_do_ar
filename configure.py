"""Cria as variáveis locais do Compose sem exibir nem substituir segredos."""
import secrets
from pathlib import Path

path = Path(__file__).resolve().with_name(".env")
with path.open("x", encoding="utf-8") as file:
    path.chmod(0o600)
    for name in ["POSTGRES_PASSWORD", "SECRET_KEY"]:
        file.write(f"{name}={secrets.token_hex(32)}\n")
print("Configuração local criada.")
