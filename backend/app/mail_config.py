import os
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

class MailConfig:
    def __init__(self, app=None):
        self.app = app

    def send(self, msg, override_smtp=None):
        """Sends an email message using configured SMTP settings or override settings."""
        try:
            from app.db import db
            doc = db.settings.find_one({'key': 'system_settings'}) or {}
            smtp_settings = doc.get('smtp', {})
            if override_smtp and isinstance(override_smtp, dict):
                smtp_settings = {**smtp_settings, **override_smtp}

            host = (smtp_settings.get('host') or os.getenv('SMTP_HOST', 'smtp.gmail.com')).strip()
            port = int(smtp_settings.get('port') or os.getenv('SMTP_PORT', 587))
            username = (smtp_settings.get('username') or os.getenv('SMTP_USERNAME', '')).strip()
            password = (smtp_settings.get('password') or os.getenv('SMTP_PASSWORD', '')).strip()
            sender = (smtp_settings.get('sender_email') or os.getenv('SMTP_FROM_EMAIL', username)).strip()
            use_tls = smtp_settings.get('use_tls', True)
            use_ssl = smtp_settings.get('use_ssl', False)

            recipients = msg.recipients if hasattr(msg, 'recipients') and msg.recipients else []
            subject = msg.subject if hasattr(msg, 'subject') else 'Notification'
            body = msg.body if hasattr(msg, 'body') else ''

            if not host:
                raise ValueError("SMTP Host server address is required.")

            if not recipients:
                raise ValueError("Recipient email address is required.")

            mime_msg = MIMEMultipart()
            mime_msg['From'] = sender or username or 'no-reply@company.com'
            mime_msg['To'] = ', '.join(recipients)
            mime_msg['Subject'] = subject
            mime_msg.attach(MIMEText(body, 'plain'))

            if use_ssl:
                server = smtplib.SMTP_SSL(host, port, timeout=10)
            else:
                server = smtplib.SMTP(host, port, timeout=10)
                if use_tls:
                    server.starttls()

            if username and password and 'your-' not in username and 'your-' not in password:
                server.login(username, password)
            
            server.sendmail(sender or username or 'no-reply@company.com', recipients, mime_msg.as_string())
            server.quit()
            print(f"[MAIL SUCCESS] Email sent to {recipients} via {host}:{port}")
            return True
        except Exception as e:
            print(f"[MAIL ERROR] Failed to send email via {host}:{port} - {e}")
            raise e

mail = MailConfig()
