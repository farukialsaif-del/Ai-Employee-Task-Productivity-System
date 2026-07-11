from pymongo import MongoClient
from app.config import Config

# Establish connection to MongoDB
client = MongoClient(Config.MONGO_URI)

try:
    # Resolves database from URI, e.g., employee_productivity_system
    db = client.get_default_database()
except Exception:
    # Fallback to local default if no database is specified in the URI
    db = client["employee_productivity_system"]
