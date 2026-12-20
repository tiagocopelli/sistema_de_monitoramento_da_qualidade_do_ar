import os
import secrets
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
import pytest
from fastapi.testclient import TestClient

# Nunca usar a base da aplicação em testes.
os.environ["DATABASE_URL"] = os.getenv("TEST_DATABASE_URL", "sqlite:///./air-test.sqlite")
os.environ["SECRET_KEY"] = secrets.token_hex(32)
from app.database import SessionLocal
from app.main import app
from app.models import User


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as api:
        yield api


def test_privacidade(client):
    for path in ["/me", "/leituras"]:
        assert client.get(path).status_code == 401
    assert client.post("/enviar-leitura", json={}).status_code == 401
    for path in ["/create-user", "/gerar-teste"]:
        assert client.get(path).status_code == 404


def test_fluxo(client):
    email = secrets.token_hex(8) + "@example.org"
    password = secrets.token_hex(16)
    with SessionLocal() as db:
        db.add(User(email=email, password=bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()))
        db.commit()
    assert client.post("/login", data={"username": email, "password": "x"}).status_code == 401
    login = client.post("/login", data={"username": email, "password": password})
    auth = {"Authorization": "Bearer " + login.json()["access_token"]}
    assert client.get("/me", headers=auth).json()["email"] == email
    data = dict(temperatura=25, umidade=65, qualidade_ar=34, latitude=0, longitude=0)
    for bad in [dict(umidade=101), dict(latitude=91), dict(longitude=None), dict(qualidade_ar=-1)]:
        assert client.post("/enviar-leitura", json=data | bad, headers=auth).status_code == 422
    res = client.post("/enviar-leitura", json=data, headers=auth)
    assert res.status_code == 201
    assert client.get("/leituras", headers=auth).json()[0] == res.json()
    expired = jwt.encode({"sub": email, "exp": datetime.now(timezone.utc)-timedelta(minutes=1)},
                         os.environ["SECRET_KEY"], algorithm="HS256")
    assert client.get("/me", headers={"Authorization": "Bearer " + expired}).status_code == 401
