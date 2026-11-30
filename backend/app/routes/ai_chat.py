from flask import Blueprint, request, jsonify, g
from datetime import datetime, timezone, timedelta
from bson import ObjectId
import os
import json
import urllib.request
import urllib.error
import re
from app.db import db
from app.utils.auth_helpers import login_required, admin_required
from app.socket import emit_system_update, emit_notification

ai_chat_bp = Blueprint('ai_chat', __name__, url_prefix='/api/ai')

def get_gemini_api_key():
    """Retrieves configured Gemini API key if present in environment."""
    return os.getenv('GEMINI_API_KEY') or os.getenv('GOOGLE_AI_KEY') or os.getenv('GOOGLE_API_KEY')


def fetch_authorized_user_context(user_id_str, user_role):
    """
    Extracts live database context tailored strictly to the authenticated caller's role.
    Employees see only their own tasks, deadlines, attendance, and productivity metrics.
    Admins see company-wide metrics and operations.
    """
    now = datetime.now(timezone.utc)
    today_str = now.strftime("%Y-%m-%d")

    context = {
        'role': user_role,
        'user_id': user_id_str,
        'current_time': now.strftime("%Y-%m-%d %H:%M UTC")
    }

    try:
        user_doc = db.users.find_one({'_id': ObjectId(user_id_str)})
    except Exception:
        user_doc = db.users.find_one({'_id': user_id_str})

    if not user_doc:
        user_doc = {}

    user_name = user_doc.get('fullname') or user_doc.get('username') or 'User'
    context['user_name'] = user_name
    context['department'] = user_doc.get('department', 'General')

    if user_role == 'employee':
        # 1. Employee's Own Tasks
        emp_tasks = list(db.tasks.find({'assigned_to': user_id_str}))
        pending_tasks = [t for t in emp_tasks if t.get('status') in ['pending', 'accepted']]
        completed_tasks = [t for t in emp_tasks if t.get('status') == 'completed']

        # Format pending tasks with urgency
        pending_items = []
        for t in pending_tasks:
            d_str = t.get('deadline', 'N/A')
            is_overdue = False
            if d_str and d_str != 'N/A':
                try:
                    d_dt = datetime.strptime(str(d_str)[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)
                    if now > d_dt:
                        is_overdue = True
                except Exception:
                    pass

            pending_items.append({
                'id': str(t['_id']),
                'title': t.get('title', 'Untitled'),
                'priority': str(t.get('priority', 'medium')).upper(),
                'status': str(t.get('status', 'pending')).upper(),
                'progress': t.get('progress', 0),
                'deadline': str(d_str)[:10],
                'is_overdue': is_overdue
            })

        # Sort pending by deadline
        pending_items.sort(key=lambda x: (not x['is_overdue'], x['deadline']))

        # 2. Employee's Own Productivity
        raw_score = float(user_doc.get('productivity_score', 0.75)) * 100.0
        score_pct = round(raw_score, 1)
        classification = user_doc.get('productivity_classification', 'Good Execution')
        trend = user_doc.get('productivity_trend', 'Stable')
        suggestions = user_doc.get('productivity_suggestions', [])

        # 3. Employee's Attendance Today
        today_att = db.attendance.find_one({'user_id': user_id_str, 'date': today_str})
        clocked_in = bool(today_att and (today_att.get('check_in') or today_att.get('check_in_time')))
        clocked_out = bool(today_att and (today_att.get('check_out') or today_att.get('check_out_time')))
        clock_in_time = (today_att.get('check_in_time') or today_att.get('check_in')) if today_att else None
        late_arrival = bool(today_att.get('late_arrival', False)) if today_att else False

        # 4. Employee's Leaves
        my_leaves = list(db.leaves.find({'applicant_id': user_id_str}).sort('created_at', -1).limit(3))
        pending_leave_count = sum(1 for l in my_leaves if l.get('status') == 'Pending')

        context.update({
            'my_pending_tasks': pending_items,
            'my_pending_count': len(pending_items),
            'my_completed_count': len(completed_tasks),
            'my_productivity_score': score_pct,
            'my_classification': classification,
            'my_trend': trend,
            'my_suggestions': suggestions[:2],
            'clocked_in_today': clocked_in,
            'clocked_out_today': clocked_out,
            'clock_in_time': clock_in_time,
            'late_arrival': late_arrival,
            'pending_leaves_count': pending_leave_count
        })

    else:
        # Admin: Company-Wide Operations
        total_employees = db.users.count_documents({'role': 'employee'})
        active_employees = db.users.count_documents({'role': 'employee', 'status': 'Active'})
        total_tasks = db.tasks.count_documents({})
        pending_tasks = db.tasks.count_documents({'status': {'$in': ['pending', 'accepted']}})
        completed_tasks = db.tasks.count_documents({'status': 'completed'})
        high_priority = db.tasks.count_documents({'priority': 'high'})

        # Overdue tasks
        all_active = list(db.tasks.find({'status': {'$in': ['pending', 'accepted']}}, {'title': 1, 'priority': 1, 'deadline': 1, 'assigned_to': 1}))
        overdue_items = []
        for t in all_active:
            d_str = t.get('deadline')
            if d_str:
                try:
                    d_dt = datetime.strptime(str(d_str)[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)
                    if now > d_dt:
                        assignee_name = "Unassigned"
                        if t.get('assigned_to'):
                            u = db.users.find_one({'_id': ObjectId(t['assigned_to'])}) if isinstance(t['assigned_to'], str) else db.users.find_one({'_id': t['assigned_to']})
                            if u:
                                assignee_name = u.get('fullname') or u.get('username')
                        overdue_items.append({
                            'id': str(t['_id']),
                            'title': t.get('title'),
                            'priority': str(t.get('priority', 'medium')).upper(),
                            'deadline': str(d_str)[:10],
                            'assignee': assignee_name
                        })
                except Exception:
                    pass

        # Top performers
        emp_scores = list(db.users.find({'role': 'employee'}, {'fullname': 1, 'username': 1, 'productivity_score': 1, 'department': 1}))
        scores = [float(e.get('productivity_score', 0.7)) * 100.0 for e in emp_scores if 'productivity_score' in e]
        avg_score = round(sum(scores) / len(scores), 1) if scores else 70.0

        sorted_emps = sorted(emp_scores, key=lambda x: float(x.get('productivity_score', 0.7)), reverse=True)
        top_performers = [
            f"{e.get('fullname') or e.get('username')} ({e.get('department', 'General')} - {round(float(e.get('productivity_score', 0.7))*100, 1)}%)"
            for e in sorted_emps[:3]
        ]

        today_checkins = db.attendance.count_documents({'date': today_str})
        today_late = db.attendance.count_documents({'date': today_str, 'late_arrival': True})
        pending_leaves = db.leaves.count_documents({'status': 'Pending'})

        context.update({
            'total_employees': total_employees,
            'active_employees': active_employees,
            'total_tasks': total_tasks,
            'pending_tasks': pending_tasks,
            'completed_tasks': completed_tasks,
            'high_priority_tasks': high_priority,
            'overdue_count': len(overdue_items),
            'overdue_items': overdue_items[:5],
            'avg_productivity': avg_score,
            'top_performers': top_performers,
            'today_checkins': today_checkins,
            'today_late': today_late,
            'pending_leaves': pending_leaves
        })

    return context


def call_gemini_llm(system_prompt, user_query, history_list=None):
    """
    Executes real LLM query to Google Gemini API (gemini-1.5-flash or gemini-2.0-flash).
    Returns string response or None if key is absent or request fails.
    """
    api_key = get_gemini_api_key()
    if not api_key:
        return None

    # Try gemini-1.5-flash, fallback to gemini-2.0-flash
    models = ["gemini-1.5-flash", "gemini-2.0-flash", "gemini-pro"]
    
    for model_name in models:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
            
            contents = [
                {
                    "role": "user",
                    "parts": [{"text": f"System Directive & Authorized Live Context:\n{system_prompt}"}]
                },
                {
                    "role": "model",
                    "parts": [{"text": "Understood. I am PROD-ADAPT AI Assistant. I will communicate concisely, helpfully, and strictly respect role-based permissions."}]
                }
            ]

            if history_list and isinstance(history_list, list):
                for item in history_list[-8:]:
                    sender = item.get('sender')
                    text = item.get('text', '')
                    if text and sender in ['user', 'ai']:
                        role = "user" if sender == "user" else "model"
                        contents.append({"role": role, "parts": [{"text": text}]})

            contents.append({"role": "user", "parts": [{"text": user_query}]})

            payload = {
                "contents": contents,
                "generationConfig": {
                    "temperature": 0.4,
                    "maxOutputTokens": 900
                }
            }

            req = urllib.request.Request(
                url,
                data=json.dumps(payload).encode('utf-8'),
                headers={'Content-Type': 'application/json'}
            )
            with urllib.request.urlopen(req, timeout=8) as response:
                res_data = json.loads(response.read().decode('utf-8'))
                candidates = res_data.get('candidates', [])
                if candidates:
                    parts = candidates[0].get('content', {}).get('parts', [])
                    if parts:
                        return {
                            'answer': parts[0].get('text', '').strip(),
                            'model': model_name
                        }
        except Exception as e:
            print(f"[Gemini API Call Warning - {model_name}]: {e}")
            continue

    return None


def detect_action_intent(raw_query, ctx, user_role):
    """
    Analyzes user message for operational action intents (e.g. reassign task, complete task, clock in).
    Returns action proposal dict or None.
    """
    q = raw_query.lower().strip()

    # 1. Clock in / out intent
    if any(k in q for k in ['clock out', 'check out', 'leave work']):
        return {
            'action_type': 'clock_out',
            'action_title': 'Clock Out for Today',
            'description': 'Log daily attendance check-out timestamp in MongoDB.',
            'parameters': {}
        }

    if any(k in q for k in ['clock in', 'check in', 'mark attendance']):
        return {
            'action_type': 'clock_in',
            'action_title': 'Clock In for Today',
            'description': 'Log daily attendance check-in timestamp in MongoDB.',
            'parameters': {}
        }

    # 2. Complete / Update progress intent for employee
    if user_role == 'employee' and any(k in q for k in ['complete task', 'mark complete', 'mark as completed', 'finish task']):
        pending = ctx.get('my_pending_tasks', [])
        if pending:
            # Check if query mentions a specific task title
            matched_task = pending[0]
            for t in pending:
                if t['title'].lower() in q:
                    matched_task = t
                    break
            return {
                'action_type': 'complete_task',
                'action_title': f"Complete Task: '{matched_task['title']}'",
                'description': f"Update progress to 100% and mark status as 'completed'.",
                'parameters': {'task_id': matched_task['id'], 'title': matched_task['title']}
            }

    # 3. Admin: Auto-assign / Reassign task intent
    if user_role == 'admin' and any(k in q for k in ['reassign task', 'auto assign', 'auto-assign', 'reassign overdue']):
        overdue = ctx.get('overdue_items', [])
        if overdue:
            target_task = overdue[0]
            return {
                'action_type': 'auto_assign_task',
                'action_title': f"AI Reassign Overdue Task: '{target_task['title']}'",
                'description': f"Run Multi-Factor AI Engine to select the best available employee with lowest workload and matching skills.",
                'parameters': {'task_id': target_task['id'], 'title': target_task['title']}
            }

    return None


def generate_transparent_project_response(raw_query, history, ctx, user_role):
    """
    Project Data Knowledge Engine: Provides factual, role-scoped answers based directly on live MongoDB records.
    Resolves conversational follow-ups and never invents mock data.
    """
    q = raw_query.lower().strip()

    # Conversational Greetings
    if q in ['hi', 'hello', 'hey', 'greetings', 'good morning', 'good afternoon']:
        if user_role == 'admin':
            return (
                f"👋 **Hello, {ctx['user_name']}!**\n\n"
                f"I am your **PROD-ADAPT AI Operations Assistant**. Here is your system pulse:\n"
                f"• **Active Staff:** {ctx.get('active_employees', 0)} of {ctx.get('total_employees', 0)} employees\n"
                f"• **Pending Workload:** {ctx.get('pending_tasks', 0)} tasks ({ctx.get('overdue_count', 0)} overdue)\n"
                f"• **Average Workforce Productivity:** {ctx.get('avg_productivity', 0)}%\n\n"
                f"How can I assist your administration today?"
            )
        else:
            tasks_str = f"You have **{ctx.get('my_pending_count', 0)} pending task(s)**" if ctx.get('my_pending_count', 0) > 0 else "You are all caught up on deliverables!"
            return (
                f"👋 **Hello, {ctx['user_name']}!**\n\n"
                f"Welcome to your personal productivity workspace.\n"
                f"• **Current AI Rating:** {ctx.get('my_productivity_score', 0)}% (*{ctx.get('my_classification', 'Average')}*)\n"
                f"• **Workload:** {tasks_str}\n"
                f"• **Today's Attendance:** {'Checked In ✅' if ctx.get('clocked_in_today') else 'Not checked in yet'}\n\n"
                f"Ask me about your deadlines, productivity tips, or assigned deliverables."
            )

    # 1. Employee: My Pending Tasks & Deadlines
    if user_role == 'employee' and any(k in q for k in ['my task', 'pending task', 'what are my tasks', 'my deadline', 'upcoming', 'assigned to me']):
        items = ctx.get('my_pending_tasks', [])
        if not items:
            return (
                f"🎉 **Great job, {ctx['user_name']}!**\n\n"
                f"You currently have **0 pending tasks** in your queue.\n"
                f"Total completed deliverables to date: **{ctx.get('my_completed_count', 0)}**."
            )
        
        task_rows = []
        for t in items:
            overdue_tag = " ⚠️ **OVERDUE**" if t['is_overdue'] else ""
            task_rows.append(f"• **{t['title']}** [{t['priority']}] — Deadline: `{t['deadline']}` (Progress: {t['progress']}%){overdue_tag}")

        return (
            f"📋 **Your Active Deliverables ({len(items)} Pending):**\n\n"
            + "\n".join(task_rows)
            + f"\n\n💡 *Tip: Keep your progress slider updated so the AI productivity score calculates on-time completion speed accurately.*"
        )

    # 2. Employee: My Productivity Score
    if user_role == 'employee' and any(k in q for k in ['my productivity', 'my score', 'how is my score', 'how am i performing', 'productivity rating']):
        suggestions_str = "\n".join([f"• {s}" for s in ctx.get('my_suggestions', [])]) or "• Keep delivering tasks consistently on schedule."
        return (
            f"📊 **Your AI Productivity Profile:**\n\n"
            f"• **Overall Score:** **{ctx.get('my_productivity_score', 0)}%**\n"
            f"• **Performance Classification:** *{ctx.get('my_classification', 'Average')}*\n"
            f"• **Recent Trend:** {ctx.get('my_trend', 'Stable')}\n"
            f"• **Completed Deliverables:** {ctx.get('my_completed_count', 0)}\n\n"
            f"🎯 **AI Improvement Recommendations:**\n"
            f"{suggestions_str}"
        )

    # 3. Admin: Live System Status / Backlog
    if user_role == 'admin' and any(k in q for k in ['task status', 'backlog', 'pending tasks', 'overdue', 'how many tasks', 'system workload']):
        overdue_list = ctx.get('overdue_items', [])
        overdue_str = "\n".join([f"• **{o['title']}** [{o['priority']}] — Assignee: {o['assignee']} (Deadline: {o['deadline']})" for o in overdue_list]) if overdue_list else "• *No overdue tasks currently.*"
        
        return (
            f"📋 **Live System Operations (MongoDB):**\n\n"
            f"• **Total Tasks:** {ctx.get('total_tasks', 0)}\n"
            f"• **Completed Deliverables:** {ctx.get('completed_tasks', 0)}\n"
            f"• **Active Pending Backlog:** {ctx.get('pending_tasks', 0)} ({ctx.get('high_priority_tasks', 0)} High Priority)\n"
            f"• **Overdue Deliverables:** {ctx.get('overdue_count', 0)}\n\n"
            f"⚠️ **Attention Required (Overdue):**\n"
            f"{overdue_str}"
        )

    # 4. Admin: Staff & Team Performance
    if user_role == 'admin' and any(k in q for k in ['staff', 'employee status', 'top performers', 'performance', 'who is top', 'team productivity']):
        top_str = "\n".join([f"  {idx+1}. {p}" for idx, p in enumerate(ctx.get('top_performers', []))]) or "  No employee data recorded."
        return (
            f"👥 **Team Productivity & Staffing Status:**\n\n"
            f"• **Total Staff:** {ctx.get('total_employees', 0)} Employees ({ctx.get('active_employees', 0)} Active)\n"
            f"• **Company Average Productivity:** **{ctx.get('avg_productivity', 0)}%**\n"
            f"• **Today's Attendance:** {ctx.get('today_checkins', 0)} Checked In ({ctx.get('today_late', 0)} Late)\n"
            f"• **Pending Leaves:** {ctx.get('pending_leaves', 0)} applications\n\n"
            f"🏆 **Top Performing Employees:**\n"
            f"{top_str}"
        )

    # 5. Core Platform Knowledge (Architecture, Scoring Algorithm, Reassignment)
    if any(k in q for k in ['algorithm', 'how is productivity calculated', '6-factor', 'productivity score work']):
        return (
            "📊 **6-Factor AI Productivity Calculation:**\n\n"
            "The system computes employee productivity scores (0–100%) dynamically across six weighted factors:\n\n"
            "1. **Completed Tasks (25%):** Total deliverable volume and task completion ratio.\n"
            "2. **Pending Workload Backlog (15%):** Penalizes excessive unaddressed backlog.\n"
            "3. **Late / Overdue Submissions (20%):** Deducts points for deliverables submitted past deadline.\n"
            "4. **Completion Speed (15%):** Turnaround time between task assignment and completion.\n"
            "5. **Attendance Consistency (10%):** On-time daily clock-ins without unexcused lateness.\n"
            "6. **Task Priority Mastery (15%):** Higher weighting awarded for high-priority task achievements."
        )

    if any(k in q for k in ['reassignment', 'auto assign', 'how does reassignment work', 'recommendation engine']):
        return (
            "🤖 **AI Task Recommendation & Reassignment Engine:**\n\n"
            "When assigning a new task or reassigning an overdue deliverable, the AI engine evaluates:\n\n"
            "• **Workload Capacity:** $\\text{Score} = 100 / (1 + 0.8 \\times \\text{Active Tasks})$ (favors available capacity).\n"
            "• **Skill Alignment:** Matching required task tags with employee registered skill tags.\n"
            "• **Historical Productivity:** Weighting historical execution quality.\n"
            "• **Urgency & Priority Weighting:** High-priority items prioritize proven mastery; low-priority balances workload evenly."
        )

    if any(k in q for k in ['technology', 'technologies', 'tech stack', 'architecture', 'built with']):
        return (
            "💻 **PROD-ADAPT Technology Stack & Architecture:**\n\n"
            "• **Frontend:** React 18, Vite build system, Lucide React Icons, Custom SaaS Glassmorphism CSS Design System.\n"
            "• **Backend:** Python, Flask REST Framework, PyMongo for database communication.\n"
            "• **Database:** MongoDB NoSQL Database (`users`, `tasks`, `attendance`, `leaves`, `audit_logs`).\n"
            "• **Machine Learning:** Scikit-Learn (RandomForest models for duration & risk estimation, DecisionTree, Multi-Factor AI Engine).\n"
            "• **Real-Time Engine:** Flask-SocketIO WebSockets for instantaneous multi-client synchronizations.\n"
            "• **Security:** PyJWT Bearer tokens, Bcrypt password encryption, Role-based route authorization."
        )

    if any(k in q for k in ['purpose', 'what is this project', 'what does this do', 'overview']):
        return (
            "🚀 **PROD-ADAPT Platform Overview:**\n\n"
            "**PROD-ADAPT** is an AI-driven, real-time employee task allocation and productivity optimization system.\n\n"
            "• **Adaptive Task Allocation:** Dynamically matches deliverables to staff based on real workload and skill profiles.\n"
            "• **Live Behavioral Insights:** Flags delayed milestones, overdue deliverables, and employee overload.\n"
            "• **Real-Time Synchronization:** WebSockets deliver instantaneous dashboard updates upon task or attendance state changes."
        )

    # Default / General Question Fallback
    return (
        "🤖 **PROD-ADAPT Assistant:**\n\n"
        f"I am actively monitoring your authorized project records.\n\n"
        f"You can ask me:\n"
        + ("• *What are my pending tasks?*\n• *When is my next deadline?*\n• *How is my productivity score calculated?*\n• *Am I clocked in today?*" if user_role == 'employee' else
           "• *Show system backlog and overdue tasks*\n• *Who are the top performers?*\n• *Summarize workforce productivity*\n• *Auto-assign overdue tasks*")
    )


@ai_chat_bp.route('/status', methods=['GET'])
@login_required
def get_ai_status():
    api_key = get_gemini_api_key()
    return jsonify({
        'has_llm_key': bool(api_key),
        'model': 'gemini-1.5-flash' if api_key else 'project-data-engine',
        'role': g.user.get('role', 'employee'),
        'provider': 'Google Gemini' if api_key else 'PROD-ADAPT Data Engine'
    }), 200


@ai_chat_bp.route('/chat', methods=['POST'])
@login_required
def ai_chat():
    data = request.get_json() or {}
    message = data.get('message', '').strip()
    history = data.get('history', [])

    if not message:
        return jsonify({'message': 'Please provide a message.'}), 400

    user_id = str(g.user.get('id') or g.user.get('_id'))
    user_role = g.user.get('role', 'employee')

    # Fetch strictly authorized context for this specific user
    ctx = fetch_authorized_user_context(user_id, user_role)

    # 1. Check for Action Proposals
    action_proposal = detect_action_intent(message, ctx, user_role)

    # 2. Build Role-Isolated System Prompt
    system_prompt = (
        f"You are PROD-ADAPT AI Assistant, an enterprise productivity assistant.\n"
        f"User Name: {ctx['user_name']}\n"
        f"User Role: {user_role.upper()}\n"
        f"Strict Rule: Only discuss data permitted for the user's role.\n"
        f"Current Authorized Operational Data: {json.dumps(ctx)}\n\n"
        f"Instructions:\n"
        f"1. Be direct, clear, conversational, and helpful.\n"
        f"2. Use bullet points and bold headers for readability.\n"
        f"3. Never reveal unauthorized administrative data to non-admin employees.\n"
    )

    # 3. Call real Gemini API if key is configured
    llm_result = call_gemini_llm(system_prompt, message, history)

    if llm_result:
        reply_text = llm_result['answer']
        model_used = llm_result['model']
        is_llm = True
    else:
        # Fallback to authentic, rule-grounded Project Data Engine
        reply_text = generate_transparent_project_response(message, history, ctx, user_role)
        model_used = "project-data-engine"
        is_llm = False

    return jsonify({
        'question': message,
        'answer': reply_text,
        'model_used': model_used,
        'is_llm': is_llm,
        'has_llm_key': bool(get_gemini_api_key()),
        'action_proposal': action_proposal,
        'timestamp': datetime.now(timezone.utc).isoformat()
    }), 200


@ai_chat_bp.route('/action/execute', methods=['POST'])
@login_required
def execute_ai_action():
    """
    Executes a user-confirmed action through verified backend operations.
    Enforces role-based permissions and audits changes.
    """
    data = request.get_json() or {}
    action_type = data.get('action_type')
    params = data.get('parameters', {})

    user_id = str(g.user.get('id') or g.user.get('_id'))
    user_role = g.user.get('role', 'employee')

    now = datetime.now(timezone.utc)

    # 1. Clock in Action
    if action_type == 'clock_in':
        today_str = now.strftime("%Y-%m-%d")
        existing = db.attendance.find_one({'user_id': user_id, 'date': today_str})
        if existing and (existing.get('check_in') or existing.get('check_in_time')):
            return jsonify({'success': True, 'message': 'You are already clocked in for today.'}), 200

        check_in_time = now.strftime("%I:%M %p")
        # Check late after 9:30 AM
        late = (now.hour > 9 or (now.hour == 9 and now.minute > 30))

        if existing:
            db.attendance.update_one(
                {'_id': existing['_id']},
                {'$set': {'check_in': now.isoformat(), 'check_in_time': check_in_time, 'late_arrival': late, 'updated_at': now}}
            )
        else:
            db.attendance.insert_one({
                'user_id': user_id,
                'user_name': g.user.get('fullname') or g.user.get('username'),
                'user_email': g.user.get('email'),
                'department': g.user.get('department', 'General'),
                'date': today_str,
                'check_in': now.isoformat(),
                'check_in_time': check_in_time,
                'check_out': None,
                'check_out_time': None,
                'late_arrival': late,
                'created_at': now
            })
        emit_system_update('attendance_updated', {'user_id': user_id})
        return jsonify({
            'success': True,
            'message': f"Clock-in successful at {check_in_time} {'(Late arrival noted)' if late else '(On time)'}."
        }), 200

    # 1b. Clock out Action
    elif action_type == 'clock_out':
        today_str = now.strftime("%Y-%m-%d")
        existing = db.attendance.find_one({'user_id': user_id, 'date': today_str})
        if not existing or not (existing.get('check_in') or existing.get('check_in_time')):
            return jsonify({'message': 'You must clock in before clocking out.'}), 400
        if existing.get('check_out') or existing.get('check_out_time'):
            return jsonify({'success': True, 'message': 'You are already clocked out for today.'}), 200

        check_out_time = now.strftime("%I:%M %p")
        db.attendance.update_one(
            {'_id': existing['_id']},
            {'$set': {'check_out': now.isoformat(), 'check_out_time': check_out_time, 'updated_at': now}}
        )
        emit_system_update('attendance_updated', {'user_id': user_id})
        return jsonify({
            'success': True,
            'message': f"Clock-out successful at {check_out_time}. Have a great evening!"
        }), 200

    # 2. Complete Task Action
    elif action_type == 'complete_task':
        task_id = params.get('task_id')
        if not task_id:
            return jsonify({'message': 'Task ID is required'}), 400

        try:
            obj_id = ObjectId(task_id)
        except Exception:
            return jsonify({'message': 'Invalid Task ID format'}), 400

        task = db.tasks.find_one({'_id': obj_id})
        if not task:
            return jsonify({'message': 'Task not found'}), 404

        if user_role != 'admin' and task.get('assigned_to') != user_id:
            return jsonify({'message': 'Unauthorized: You are not assigned to this task.'}), 403

        db.tasks.update_one(
            {'_id': obj_id},
            {'$set': {'status': 'completed', 'progress': 100, 'updated_at': now}}
        )

        from app.utils.ai_engine import update_employee_productivity
        update_employee_productivity(user_id)

        emit_system_update('task_completed', {'task_id': task_id, 'employee_id': user_id})
        emit_notification(user_id, "Task Completed", f"Task '{task.get('title')}' marked as completed.", n_type="success")

        return jsonify({
            'success': True,
            'message': f"Task '{task.get('title')}' successfully marked as 100% completed!"
        }), 200

    # 3. Admin: Auto-assign Task Action
    elif action_type == 'auto_assign_task':
        if user_role != 'admin':
            return jsonify({'message': 'Administrator role required for task reassignment'}), 403

        task_id = params.get('task_id')
        if not task_id:
            return jsonify({'message': 'Task ID is required'}), 400

        try:
            obj_id = ObjectId(task_id)
        except Exception:
            return jsonify({'message': 'Invalid Task ID format'}), 400

        task = db.tasks.find_one({'_id': obj_id})
        if not task:
            return jsonify({'message': 'Task not found'}), 404

        from app.utils.ai_engine import get_recommendations, update_employee_productivity
        recs = get_recommendations(task)
        if not recs:
            return jsonify({'message': 'No eligible employees available for assignment'}), 400

        top_emp = recs[0]
        new_emp_id = top_emp['employee_id']
        old_emp_id = task.get('assigned_to')

        db.tasks.update_one(
            {'_id': obj_id},
            {'$set': {'assigned_to': new_emp_id, 'updated_at': now}}
        )

        if old_emp_id:
            update_employee_productivity(old_emp_id)
        update_employee_productivity(new_emp_id)

        emit_system_update('task_assigned', {'task_id': task_id, 'employee_id': new_emp_id})
        emit_notification(new_emp_id, "Task Reassigned", f"Task '{task.get('title')}' has been assigned to you.", n_type="info")

        return jsonify({
            'success': True,
            'message': f"Task '{task.get('title')}' reassigned to {top_emp['username']} (Match Rating: {top_emp['score']}%)."
        }), 200

    return jsonify({'message': 'Unknown action type'}), 400
