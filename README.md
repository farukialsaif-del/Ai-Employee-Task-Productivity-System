# AI-Driven Real-Time Adaptive Employee Task & Productivity System

A modern, responsive, full-stack application built using a Flask REST API, React.js (Vite), and MongoDB. The system includes full JWT authentication, an Admin Module for staff and task management, and an interactive Employee Dashboard with real-time progress sliders and task acceptance flows.

---

## ⚡ Tech Stack
- **Frontend:** React.js (Vite), Axios, Lucide React, CSS Custom Properties (Theme system)
- **Backend:** Flask, PyMongo (MongoDB integration), PyJWT, Bcrypt (password security), Flask-CORS
- **Database:** MongoDB

---

## 📁 Project Structure
```
d:/College project/
├── backend/
│   ├── app/
│   │   ├── __init__.py          # Flask factory, seeding logic, CORS, blueprints
│   │   ├── config.py            # Environment configuration loader
│   │   ├── db.py                # MongoDB client setup
│   │   ├── routes/
│   │   │   ├── auth.py          # Register, Login, Password Reset, profile
│   │   │   ├── admin.py         # Admin-only Employee CRUD & Search
│   │   │   └── tasks.py         # Task CRUD, assignments, progress, status updates
│   │   └── utils/
│   │       └── auth_helpers.py  # Bcrypt hashing, JWT coding, route protection decorators
│   ├── run.py                   # App runner entrypoint
│   ├── requirements.txt         # Python dependencies
│   └── .env                     # Secrets (ports, MongoDB URI, JWT secret)
├── frontend/
│   ├── src/
│   │   ├── components/          # ProtectedRoute, AdminRoute, Navbar, Modals
│   │   ├── context/             # AuthContext (global state, auth APIs)
│   │   ├── pages/               # Login, Register, Dashboards, Password forms
│   │   ├── services/            # API Axios instance configuration
│   │   ├── App.jsx              # Application routing & layout shell
│   │   ├── index.css            # Premium dark glassmorphism styling theme
│   │   └── main.jsx             # React DOM mount loader
│   ├── package.json             # NPM dependencies & scripts
│   ├── vite.config.js           # Proxy configurations to routing
│   └── .env                     # Frontend configuration
└── README.md                    # Run instructions (this file)
```

---

## 🚀 How to Run the Project

### 1. Database Setup (MongoDB)
Ensure MongoDB is running locally on the default port:
```bash
mongodb://localhost:27017
```
If you are running MongoDB as a local service, it should already be active.

---

### 2. Backend Setup
1. Open a terminal and navigate to the `backend/` directory:
   ```bash
   cd backend
   ```
2. Create a Python Virtual Environment:
   ```bash
   python -m venv venv
   ```
3. Activate the Virtual Environment:
   - **Windows (PowerShell):**
     ```powershell
     .\venv\Scripts\Activate.ps1
     ```
   - **Windows (CMD):**
     ```cmd
     .\venv\Scripts\activate.bat
     ```
   - **macOS/Linux:**
     ```bash
     source venv/bin/activate
     ```
4. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
5. Run the server:
   ```bash
   python run.py
   ```
   The Flask API will start running at `http://localhost:5000`.

> [!NOTE]
> On the first startup, the database is automatically seeded with a default Administrator account if no admins exist:
> - **Email:** `admin@company.com`
> - **Password:** `admin123`

---

### 3. Frontend Setup
1. Open a second terminal and navigate to the `frontend/` directory:
   ```bash
   cd frontend
   ```
2. Install npm packages:
   ```bash
   npm install
   ```
3. Launch the Vite development server:
   ```bash
   npm run dev
   ```
   The application will start running at `http://localhost:5173`. Open this URL in your web browser.

---

## 🔒 Test Accounts
To inspect the role-based workflows:

1. **Admin Account (Auto-Seeded):**
   - **Email:** `admin@company.com`
   - **Password:** `admin123`
   - *Allows onboarding employees, creating and assigning tasks, checking system stats, editing, and deleting.*

2. **Employee Onboarding:**
   - Register a new account directly via the `/register` screen, select **Employee** as the role, and start managing assigned tasks.
   - Alternatively, log in as Admin and add an employee via the **Add Employee** modal form.

---

## ⚙️ Features Implemented
### 1. Scaffolding & Setup
- Clean folder separation.
- Automatic backend database seeding.
- Proxy forwarding configuration in Vite (`/api` -> `http://localhost:5000`).

### 2. Complete Authentication
- Register: Create account with custom role, department, and position.
- Login: Authenticate email/password.
- JWT: Stateless authorization token valid for 24 hours.
- Bcrypt: Password hashing.
- Forgot / Reset Password: Password recovery simulation (recovery URL prints directly in backend terminal console).
- Change Password: Secure password update from the Profile tab.
- Logout: Token destruction and state clearing.

### 3. Admin Module
- Dashboard overview showing Total Staff, Active Tasks, and Task Completion rates.
- Add Employee: Modal to add new employees.
- Edit Employee: Modal to edit employee metadata.
- Delete Employee: Clean deletion, which automatically unassigns their tasks.
- Search & Filter: Instant debounce searches on username, email, department, and position.
- View Employees: Elegant listing of staff.

### 4. Task Management
- Create Task: Assigne task title, description, employee, priority, and deadline.
- Edit/Delete Task: Full control over existing tasks.
- Assign Task: Choose from a dynamic dropdown of active employees.
- Deadlines & Priorities: Color-coded low/medium/high priority badges and dates.

### 5. Employee Dashboard
- Tabbed Interface: Active Tasks, Task History, Profile & Settings.
- Accept / Reject Tasks: Toggle status on assigned tasks. Rejecting prompts a reason dialog logged for admins.
- Update Progress: Smooth slider from 0% to 100% to save live task completion states.
- Complete Task: Mark task as finished with a single click.
- History: List of all past completed and rejected tasks.
- Profile View: Check department/position and change password instantly.
