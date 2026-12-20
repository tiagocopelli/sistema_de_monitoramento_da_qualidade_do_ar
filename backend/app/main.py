import os
import random
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from jose import JWTError, jwt
from passlib.context import CryptContext
from typing import Optional

# Importações locais (Certifique-se que os arquivos existem)
from .database import SessionLocal, engine, Base
from .models import User, SensorData

from fastapi.middleware.cors import CORSMiddleware

# Configurações de Segurança
SECRET_KEY = os.environ["SECRET_KEY"]
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 2

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")

app = FastAPI(title="API Qualidade do Ar")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Em produção, coloque a URL exata do frontend
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Cria as tabelas no PostgreSQL ao iniciar
Base.metadata.create_all(bind=engine)

# ---------- DEPENDÊNCIAS ----------

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    """Valida o token JWT e retorna o usuário atual"""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Token inválido ou expirado",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    user = db.query(User).filter(User.email == email).first()
    if user is None:
        raise credentials_exception
    return user

# ---------- ROTAS PÚBLICAS ----------

@app.get("/")
def home():
    return {"msg": "API Qualidade do Ar funcionando 🚀"}

@app.post("/login")
def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    user = db.query(User).filter(User.email == form_data.username).first()

    if not user or not pwd_context.verify(form_data.password, user.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, 
            detail="E-mail ou senha incorretos"
        )

    # Criação do Token
    expire = datetime.utcnow() + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
    to_encode = {"sub": user.email, "exp": expire}
    token = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

    return {"access_token": token, "token_type": "bearer"}

# ---------- ROTAS PROTEGIDAS ----------

@app.get("/me")
def read_users_me(current_user: User = Depends(get_current_user)):
    """Retorna os dados do usuário logado"""
    return {
        "id": current_user.id,
        "email": current_user.email,
        "status": "Autenticado"
    }

@app.post("/enviar-leitura")
def post_sensor_data(
    temperatura: float, 
    umidade: float, 
    co2: float,
    current_user: User = Depends(get_current_user)
):
    """Exemplo de rota protegida para receber dados de sensores"""
    return {
        "usuario": current_user.email,
        "leitura": {
            "temp": temperatura,
            "hum": umidade,
            "co2": co2,
            "data": datetime.now()
        },
        "status": "Dados recebidos com segurança"
    }

@app.get("/leituras")
def get_leituras(db: Session = Depends(get_db)):
    """Retorna o histórico de leituras para o painel de Sensores"""
    
    # Busca as últimas 100 leituras no banco, ordenadas das mais recentes para as mais antigas
    leituras = db.query(SensorData).order_by(SensorData.timestamp.desc()).limit(100).all()
    
    resultado = []
    for l in leituras:
        resultado.append({
            "id": l.id,
            "sensor_id": 1, # Fixado como 1 temporariamente (Pico W)
            "qualidade_ar": l.qualidade_ar,
            "temperatura": l.temperatura,
            "umidade": l.umidade,
            "latitude": l.latitude,
            "longitude": l.longitude,
            "timestamp": l.timestamp.isoformat() if l.timestamp else None
        })
        
    return resultado

@app.get("/gerar-teste")
def gerar_dados_teste(db: Session = Depends(get_db)):
    """Gera 5 leituras falsas para testar o painel React"""
    
    for _ in range(5):
        nova_leitura = SensorData(
            temperatura=round(random.uniform(22.0, 32.0), 1),  # Temp entre 22.0 e 32.0
            umidade=round(random.uniform(40.0, 80.0), 1),      # Umidade entre 40.0 e 80.0
            qualidade_ar=random.randint(10, 120),              # AQI entre 10 e 120
            latitude=-23.5436,
            longitude=-47.4475
            # O campo 'timestamp' vai ser preenchido automaticamente pelo banco!
        )
        db.add(nova_leitura)
    
    db.commit() # Salva tudo no banco de dados de uma vez
    return {"msg": "✅ 5 leituras de teste foram gravadas com sucesso no banco de dados!"}