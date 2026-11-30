import os
from dotenv import load_dotenv

# Load environmental variables from .env file
load_dotenv()

class Config:
    PORT = int(os.getenv("PORT", 5000))
    MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/employee_productivity_system")
    JWT_SECRET = os.getenv("JWT_SECRET", "supersecretkeychangeinproduction")
    FLASK_ENV = os.getenv("FLASK_ENV", "development")
    DEBUG = FLASK_ENV == "development"

    # Google OAuth Settings
    GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")

    # CORS — comma-separated list of allowed frontend origins, or '*' for flexible local/preview development
    _raw_origins = os.getenv("ALLOWED_ORIGINS", "").strip()
    if not _raw_origins or _raw_origins == "*":
        ALLOWED_ORIGINS = "*"
    else:
        ALLOWED_ORIGINS = [o.strip() for o in _raw_origins.split(",") if o.strip() and o.strip() != "*"] or "*"

