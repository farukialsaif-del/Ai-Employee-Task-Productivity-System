import os
import logging
from urllib.parse import quote_plus, unquote_plus
from dotenv import load_dotenv
load_dotenv()
from pymongo import MongoClient, ASCENDING, DESCENDING

def _normalize_mongo_uri(uri):
    """Safely URL-encodes username/password in mongodb(+srv) URIs if they contain unencoded '@' or special chars."""
    if not uri or "://" not in uri or "@" not in uri:
        return uri
    try:
        scheme, rest = uri.split("://", 1)
        if "/" in rest:
            authority, path_and_query = rest.split("/", 1)
            suffix = "/" + path_and_query
        else:
            authority = rest
            suffix = ""
        if "@" in authority:
            userinfo, host = authority.rsplit("@", 1)
            if ":" in userinfo:
                user, pwd = userinfo.split(":", 1)
                safe_user = quote_plus(unquote_plus(user))
                safe_pwd = quote_plus(unquote_plus(pwd))
                return f"{scheme}://{safe_user}:{safe_pwd}@{host}{suffix}"
    except Exception:
        pass
    return uri

MONGO_URI = _normalize_mongo_uri(
    os.getenv('MONGO_URI', 'mongodb://localhost:27017/employee_productivity_system')
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger('database')

# Connection Pooling & MongoDB Atlas Support
client = MongoClient(
    MONGO_URI,
    maxPoolSize=50,
    minPoolSize=5,
    serverSelectionTimeoutMS=5000,
    retryWrites=True
)

try:
    db = client.get_default_database()
except Exception:
    db = client["employee_productivity_system"]

def initialize_database_indexes():
    """Initializes MongoDB collection indexes for production query performance optimization."""
    try:
        # Users collection indexes
        db.users.create_index([('email', ASCENDING)], unique=True, sparse=True)
        db.users.create_index([('emp_id', ASCENDING)], sparse=True)
        db.users.create_index([('department', ASCENDING)])
        db.users.create_index([('role', ASCENDING)])

        # Tasks collection indexes
        db.tasks.create_index([('assigned_to', ASCENDING)])
        db.tasks.create_index([('status', ASCENDING)])
        db.tasks.create_index([('priority', ASCENDING)])
        db.tasks.create_index([('created_at', DESCENDING)])

        # Attendance collection indexes
        db.attendance.create_index([('user_id', ASCENDING), ('date', ASCENDING)])
        db.attendance.create_index([('date', DESCENDING)])

        # Leaves collection indexes
        db.leaves.create_index([('applicant_id', ASCENDING)])
        db.leaves.create_index([('status', ASCENDING)])

        # Audit logs collection indexes
        db.audit_logs.create_index([('timestamp', DESCENDING)])

        logger.info("MongoDB database indexes successfully initialized!")
    except Exception as e:
        logger.warning(f"Failed to initialize database indexes: {e}")

# Run index initialization
initialize_database_indexes()
