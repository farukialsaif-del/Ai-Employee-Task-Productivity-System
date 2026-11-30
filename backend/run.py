import os

# Monkey-patch for eventlet in production (must be BEFORE all other imports)
if os.getenv('FLASK_ENV') == 'production':
    import eventlet
    eventlet.monkey_patch()

from app import create_app
from app.socket import socketio

app = create_app()

if __name__ == '__main__':
    port = int(os.getenv('PORT', 5000))
    env_mode = os.getenv('FLASK_ENV', 'development')
    debug_flag = os.getenv('FLASK_DEBUG', '0') == '1'
    
    print(f"[STARTING] Starting PROD-ADAPT Server on port {port} [{env_mode} mode]...")
    socketio.run(
        app,
        host='0.0.0.0',
        port=port,
        debug=debug_flag,
        use_reloader=False,
        allow_unsafe_werkzeug=True
    )
