import argparse
from datetime import datetime, timedelta, timezone
from getpass import getpass

import bcrypt

from .database import Base, SessionLocal, engine
from .models import SensorData, User


def main():
    parser = argparse.ArgumentParser(description="Administração local")
    parser.add_argument("action", choices=["usuario", "demo"])
    args = parser.parse_args()
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        if args.action == "usuario":
            email = input("E-mail: ").strip()
            if "@" not in email:
                raise SystemExit("E-mail inválido")
            user = db.query(User).filter_by(email=email).first()
            if user and input("Redefinir a senha existente? [s/N] ").lower() != "s":
                return
            password = getpass("Senha (12 caracteres ou mais): ")
            if len(password) < 12 or len(password.encode()) > 72 or password != getpass("Confirme: "):
                raise SystemExit("Senhas diferentes ou fora do limite de 12 caracteres a 72 bytes")
            user = user or User(email=email)
            user.password = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
            db.add(user)
        else:
            if db.query(SensorData).first():
                raise SystemExit("A demonstração exige uma base sem leituras.")
            now = datetime.now(timezone.utc).replace(tzinfo=None)
            for i, value in enumerate([28, 35, 37, 33, 40, 49, 53, 61, 55, 41, 39, 42, 33, 31]):
                db.add(SensorData(temperatura=22 + i / 5, umidade=70 - i, qualidade_ar=value,
                                  latitude=-23.55, longitude=-47.45, timestamp=now-timedelta(minutes=13-i)))
        db.commit()
        print("Operação concluída.")


if __name__ == "__main__":
    main()
