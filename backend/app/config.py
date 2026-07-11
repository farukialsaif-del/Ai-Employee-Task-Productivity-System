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
