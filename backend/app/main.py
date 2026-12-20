import os
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from jose import JWTError, jwt
from passlib.context import CryptContext
from typing import Optional

# Importações locais (Certifique-se que os arquivos existem)
from .database import SessionLocal, engine, Base
from .models import User

# Configurações de Segurança
SECRET_KEY = os.environ["SECRET_KEY"]
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 2

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")

app = FastAPI(title="API Qualidade do Ar")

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