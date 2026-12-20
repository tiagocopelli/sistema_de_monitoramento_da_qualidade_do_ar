import os
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, FastAPI, HTTPException
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy.orm import Session

from .database import Base, engine, get_db
from .models import SensorData, User

SECRET = os.environ["SECRET_KEY"]
if len(SECRET.encode()) < 32:
    raise RuntimeError("Gere uma SECRET_KEY de pelo menos 32 bytes.")
oauth = OAuth2PasswordBearer(tokenUrl="login")


@asynccontextmanager
async def lifespan(app):
    Base.metadata.create_all(engine)
    yield


app = FastAPI(title="Monitoramento da qualidade do ar", lifespan=lifespan)


def denied():
    return HTTPException(401, "Credenciais inválidas ou expiradas", headers={"WWW-Authenticate": "Bearer"})


def current_user(token: str = Depends(oauth), db: Session = Depends(get_db)):
    try:
        claims = jwt.decode(token, SECRET, algorithms=["HS256"], options={"require": ["exp", "sub"]})
    except jwt.InvalidTokenError:
        raise denied() from None
    user = db.query(User).filter_by(email=claims["sub"]).first()
    if not user:
        raise denied()
    return user


@app.get("/")
def home():
    return {"status": "ok"}


@app.post("/login")
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter_by(email=form.username.strip()).first()
    password = form.password.encode()
    if not user or len(password) > 72 or not bcrypt.checkpw(password, user.password.encode()):
        raise denied()
    expiry = datetime.now(timezone.utc) + timedelta(minutes=30)
    token = jwt.encode({"sub": user.email, "exp": expiry}, SECRET, algorithm="HS256")
    return {"access_token": token, "token_type": "bearer"}


@app.get("/me")
def me(user: User = Depends(current_user)):
    return {"id": user.id, "email": user.email, "status": "Autenticado"}


class Leitura(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    temperatura: float = Field(ge=-273.15, le=1000)
    umidade: float = Field(ge=0, le=100)
    qualidade_ar: float = Field(ge=0, le=500)
    latitude: float | None = Field(None, ge=-90, le=90)
    longitude: float | None = Field(None, ge=-180, le=180)

    @model_validator(mode="after")
    def coordenadas(self):
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("Informe as duas coordenadas ou nenhuma")
        return self


def serialize(row):
    return {
        "id": row.id, "sensor_id": 1, "temperatura": row.temperatura,
        "umidade": row.umidade, "qualidade_ar": row.qualidade_ar,
        "latitude": row.latitude, "longitude": row.longitude,
        "timestamp": row.timestamp.replace(tzinfo=timezone.utc).isoformat(),
    }


@app.post("/enviar-leitura", status_code=201, dependencies=[Depends(current_user)])
def enviar(data: Leitura, db: Session = Depends(get_db)):
    row = SensorData(**data.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return serialize(row)


@app.get("/leituras", dependencies=[Depends(current_user)])
def leituras(db: Session = Depends(get_db)):
    rows = db.query(SensorData).order_by(SensorData.timestamp.desc(), SensorData.id.desc()).limit(100)
    return [serialize(row) for row in rows]
